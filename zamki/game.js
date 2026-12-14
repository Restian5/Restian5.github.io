/* Dwa Zamki — bitwa 1v1 / 2v2 z wieżami i jednostkami.
   Projekt, zasady, grafika i kod własne.                                */
(function(){
"use strict";

/* ====================== WYMIARY ====================== */
var FW = 1280, FH = 560, UIH = 180;
var LANE_Y = [170, 400];
var CASTLE = { w:90, h:210, lx:30, rx:FW-120, y:FH/2-105 };
var SPAWN_X = [CASTLE.lx + CASTLE.w + 10, CASTLE.rx - 10];
var MID = FW/2;

/* ====================== DANE ====================== */
/* jednostki: koszt, hp, obrażenia, zasięg, prędkość, tempo ataku,
   premia (typ przeciw któremu bije mocniej), mnożnik, obrażenia w zamek */
var UNITS = [
  { id:0, name:'Piechur',  key:'1', cost:45,  hp:120, dmg:14, rng:26,  sp:72, as:0.85, bonus:-1, mul:1,   cas:1,   col:'#cfd6e4', sz:13 },
  { id:1, name:'Łucznik',  key:'2', cost:70,  hp:70,  dmg:13, rng:150, sp:66, as:1.00, bonus:4,  mul:1.6, cas:0.6, col:'#9fe0a0', sz:12 },
  { id:2, name:'Włócznik', key:'3', cost:85,  hp:150, dmg:16, rng:40,  sp:62, as:0.95, bonus:3,  mul:2.4, cas:0.8, col:'#f0cf7a', sz:14 },
  { id:3, name:'Jeździec', key:'4', cost:130, hp:230, dmg:22, rng:28,  sp:124, as:0.75, bonus:1,  mul:2.0, cas:1.2, col:'#e39a6a', sz:16 },
  { id:4, name:'Taran',    key:'5', cost:240, hp:620, dmg:18, rng:34,  sp:44, as:1.30, bonus:-1, mul:1,   cas:4.5, col:'#b58cd8', sz:21 }
];
/* wieże: koszt, obrażenia, zasięg, tempo, typ pocisku, spowolnienie, obszar */
var TOWERS = [
  { id:0, name:'Łucznia', key:'Q', cost:90,  dmg:18, rng:146, as:0.80, splash:0,  slow:0,   col:'#8fd4a0' },
  { id:1, name:'Balista', key:'W', cost:170, dmg:58, rng:196, as:1.70, splash:0,  slow:0,   col:'#d8b06a' },
  { id:2, name:'Ogień',   key:'E', cost:210, dmg:30, rng:120, as:1.10, splash:46, slow:0,   col:'#e2795a' },
  { id:3, name:'Mróz',    key:'R', cost:150, dmg:13, rng:136, as:0.90, splash:34, slow:0.45,col:'#7fc7e8' }
];
var TOWER_LV = 3;                     /* poziomy 1..3 */
var CASTLE_HP = 3600;
var START_GOLD = 200;
var BASE_INCOME = 8;                  /* złota na sekundę */
var INC_STEP = 7, INC_MAX = 8;
var incCost = function(lv){ return 140 + lv * 110; };
var upCost  = function(t, lv){ return Math.round(TOWERS[t].cost * (0.7 + lv * 0.35)); };

var cv = document.getElementById('cv');
var ctx = cv.getContext('2d');

var MODE = null;            /* 'host' | 'client' | 'ai' */
var peer = null, conns = [], hostConn = null;
var myIndex = 0;            /* 0..3 */
var G = null;

/* ====================== POLA POD WIEŻE ====================== */
function buildSlots(){
  var out = [], id = 0, side, lane, i;
  var xsL = [285, 475], xsR = [FW-285-60, FW-475-60];
  for (side=0; side<2; side++){
    var xs = side === 0 ? xsL : xsR;
    for (lane=0; lane<2; lane++){
      for (i=0;i<2;i++){
        var dy = (i % 2 === 0) ? -86 : 86;
        out.push({ id:id++, side:side, lane:lane, x:xs[i], y:LANE_Y[lane] + dy });
      }
    }
  }
  return out;
}
var SLOTS = buildSlots();

/* ====================== STAN ====================== */
function mkPlayer(i){
  return { i:i, team:i % 2, gold:START_GOLD, inc:0, name:'Gracz ' + (i+1), joined:false };
}
function newGame(players){
  return {
    t:0, over:false, winner:-1,
    p:[mkPlayer(0), mkPlayer(1), mkPlayer(2), mkPlayer(3)],
    players: players || 2,
    hp:[CASTLE_HP, CASTLE_HP],
    u:[], proj:[], fx:[], towers:{},          /* towers[slotId] = {t, lv, cd, side} */
    ev:[], nextId:1, aiCd:2, aiTowerCd:3
  };
}
function teamIncome(g, team){
  var s = 0;
  for (var i=0;i<4;i++) if (g.p[i].team === team) s += BASE_INCOME + g.p[i].inc * INC_STEP;
  return s;
}

/* ====================== JEDNOSTKI ====================== */
function spawnUnit(team, lane, type, owner){
  var d = UNITS[type];
  var n = G.u.length;
  G.u.push({
    id: G.nextId++, team:team, lane:lane, type:type, owner:owner,
    x: SPAWN_X[team], y: LANE_Y[lane] + ((n % 5) - 2) * 9,
    hp: d.hp, max: d.hp, cd: Math.random()*0.3, slow:0, hitT:0, walk:Math.random()*10
  });
}
function dirOf(team){ return team === 0 ? 1 : -1; }

function enemyCastleX(team){ return team === 0 ? CASTLE.rx : CASTLE.lx + CASTLE.w; }

function nearestTarget(u){
  /* najbliższy wróg w tej samej alejce, przed nami */
  var best = null, bd = 1e9, dir = dirOf(u.team), i;
  for (i=0;i<G.u.length;i++){
    var o = G.u[i];
    if (o.team === u.team || o.lane !== u.lane || o.hp <= 0) continue;
    var dx = (o.x - u.x) * dir;
    if (dx < -14) continue;                       /* już za nami */
    var d = Math.abs(o.x - u.x) + Math.abs(o.y - u.y) * 0.3;
    if (d < bd){ bd = d; best = o; }
  }
  return best ? { kind:'u', o:best, d:bd } : null;
}
function towerTargetFor(u){
  /* jednostki biją wieże stojące na drodze tylko gdy są blisko alejki */
  var best = null, bd = 1e9;
  for (var k in G.towers){
    var tw = G.towers[k];
    if (tw.side === u.team) continue;
    var s = SLOTS[tw.slot];
    if (s.lane !== u.lane) continue;
    var d = Math.hypot(s.x - u.x, s.y - u.y);
    if (d < bd){ bd = d; best = tw; }
  }
  return best ? { kind:'t', o:best, d:bd } : null;
}
function dmgOf(u, targetType){
  var d = UNITS[u.type];
  var m = (d.bonus >= 0 && targetType === d.bonus) ? d.mul : 1;
  return d.dmg * m;
}

function stepUnits(dt){
  var i, u;
  for (i = G.u.length - 1; i >= 0; i--){
    u = G.u[i];
    if (u.hp <= 0){
      G.fx.push({ x:u.x, y:u.y, t:0, life:0.4, col:UNITS[u.type].col });
      /* złoto za zabicie dla drużyny przeciwnej */
      var bounty = Math.round(UNITS[u.type].cost * 0.35);
      for (var q=0;q<4;q++) if (G.p[q].team !== u.team) G.p[q].gold += bounty / 2;
      G.u.splice(i, 1);
      continue;
    }
    if (u.hitT > 0) u.hitT -= dt;
    if (u.slow > 0) u.slow -= dt;
    u.cd -= dt;

    var d = UNITS[u.type], dir = dirOf(u.team);
    var tgt = nearestTarget(u);

    /* zamek przeciwnika */
    var cx = enemyCastleX(u.team);
    var distCastle = (cx - u.x) * dir;

    if (tgt && tgt.d <= d.rng){
      if (u.cd <= 0){
        u.cd = d.as;
        var dm = dmgOf(u, tgt.o.type);
        if (d.rng > 60) shootProj(u.x, u.y, tgt.o, dm, d.col, u.team);
        else { tgt.o.hp -= dm; tgt.o.hitT = 0.12; }
      }
    } else if (distCastle <= 6){
      if (u.cd <= 0){
        u.cd = d.as;
        var side = 1 - u.team;
        G.hp[side] -= d.dmg * d.cas;
        G.fx.push({ x:cx, y:u.y, t:0, life:0.3, col:'#ff8a5a' });
        if (G.hp[side] <= 0 && !G.over){
          G.hp[side] = 0; G.over = true; G.winner = u.team;
        }
      }
    } else {
      var sp = d.sp * (u.slow > 0 ? 0.55 : 1);
      u.x += dir * sp * dt;
      u.walk += sp * dt;
      /* delikatne rozsuwanie, żeby się nie nakładały */
      for (var j=0;j<G.u.length;j++){
        var o = G.u[j];
        if (o === u || o.lane !== u.lane) continue;
        var dx = o.x - u.x, dy = o.y - u.y;
        if (Math.abs(dx) < 12 && Math.abs(dy) < 16){
          u.y -= (dy > 0 ? 1 : -1) * 22 * dt;
        }
      }
      var ly = LANE_Y[u.lane];
      if (u.y < ly - 46) u.y = ly - 46;
      if (u.y > ly + 46) u.y = ly + 46;
    }
  }
}

function shootProj(x, y, target, dmg, col, team){
  G.proj.push({ x:x, y:y, tx:target, dmg:dmg, col:col, team:team, sp:430, splash:0, slow:0 });
}
function stepProjectiles(dt){
  for (var i = G.proj.length - 1; i >= 0; i--){
    var p = G.proj[i];
    var t = p.tx;
    if (!t || t.hp <= 0){ G.proj.splice(i, 1); continue; }
    var dx = t.x - p.x, dy = t.y - p.y, d = Math.hypot(dx, dy) || 1;
    var mv = p.sp * dt;
    if (d <= mv){
      t.hp -= p.dmg; t.hitT = 0.12;
      if (p.slow) t.slow = p.slow;
      if (p.splash){
        for (var j=0;j<G.u.length;j++){
          var o = G.u[j];
          if (o === t || o.team === p.team) continue;
          if (Math.hypot(o.x - t.x, o.y - t.y) <= p.splash){ o.hp -= p.dmg * 0.6; o.hitT = 0.12;
            if (p.slow) o.slow = p.slow; }
        }
        G.fx.push({ x:t.x, y:t.y, t:0, life:0.3, col:p.col, r:p.splash });
      }
      G.proj.splice(i, 1);
    } else {
      p.x += dx/d * mv; p.y += dy/d * mv;
    }
  }
}

/* ====================== WIEŻE ====================== */
function removeTower(tw){
  G.fx.push({ x:SLOTS[tw.slot].x, y:SLOTS[tw.slot].y, t:0, life:0.5, col:'#999', r:30 });
  delete G.towers[tw.slot];
}
function stepTowers(dt){
  for (var k in G.towers){
    var tw = G.towers[k], d = TOWERS[tw.t], s = SLOTS[tw.slot];
    var lvl = tw.lv;
    var rng = d.rng * (1 + (lvl-1) * 0.12);
    var dmg = d.dmg * (1 + (lvl-1) * 0.75);
    tw.cd -= dt;
    if (tw.cd > 0) continue;
    var best = null, bd = 1e9;
    for (var i=0;i<G.u.length;i++){
      var u = G.u[i];
      if (u.team === tw.side || u.hp <= 0) continue;
      var dist = Math.hypot(u.x - s.x, u.y - s.y);
      if (dist <= rng && dist < bd){ bd = dist; best = u; }
    }
    if (!best) continue;
    tw.cd = d.as;
    /* taran to maszyna oblężnicza — ostrzał wież robi mu o połowę mniej */
    var dm = dmg * (best.type === 4 ? 0.5 : 1);
    G.proj.push({ x:s.x, y:s.y, tx:best, dmg:dm, col:d.col, team:tw.side,
                  sp:520, splash:d.splash, slow:d.slow });
    tw.flash = 0.1;
  }
}

/* ====================== ROZKAZY GRACZY ====================== */
function canAfford(pi, cost){ return G.p[pi].gold >= cost; }

function cmdUnit(pi, lane, type){
  if (G.over) return;
  var p = G.p[pi], d = UNITS[type];
  if (!d || lane < 0 || lane > 1) return;
  if (!canAfford(pi, d.cost)) return;
  p.gold -= d.cost;
  spawnUnit(p.team, lane, type, pi);
}
function cmdTower(pi, slotId, type){
  if (G.over) return;
  var p = G.p[pi], s = SLOTS[slotId], d = TOWERS[type];
  if (!s || !d) return;
  if (s.side !== p.team) return;            /* tylko na swojej połowie */
  if (G.towers[slotId]) return;
  if (!canAfford(pi, d.cost)) return;
  p.gold -= d.cost;
  G.towers[slotId] = { slot:slotId, t:type, lv:1, cd:0, side:p.team, hp:260, max:260, flash:0 };
}
function cmdUpgrade(pi, slotId){
  if (G.over) return;
  var p = G.p[pi], tw = G.towers[slotId];
  if (!tw || tw.side !== p.team || tw.lv >= TOWER_LV) return;
  var c = upCost(tw.t, tw.lv);
  if (!canAfford(pi, c)) return;
  p.gold -= c;
  tw.lv++;
  tw.max = 260 + (tw.lv-1) * 170; tw.hp = tw.max;
}
function cmdSell(pi, slotId){
  if (G.over) return;
  var p = G.p[pi], tw = G.towers[slotId];
  if (!tw || tw.side !== p.team) return;
  var back = Math.round(TOWERS[tw.t].cost * 0.5 * tw.lv);
  p.gold += back;
  delete G.towers[slotId];
}
function cmdIncome(pi){
  if (G.over) return;
  var p = G.p[pi];
  if (p.inc >= INC_MAX) return;
  var c = incCost(p.inc);
  if (!canAfford(pi, c)) return;
  p.gold -= c; p.inc++;
}
function applyCmd(pi, c){
  if (c.k === 'u') cmdUnit(pi, c.lane, c.type);
  else if (c.k === 't') cmdTower(pi, c.slot, c.type);
  else if (c.k === 'g') cmdUpgrade(pi, c.slot);
  else if (c.k === 's') cmdSell(pi, c.slot);
  else if (c.k === 'i') cmdIncome(pi);
}

/* ====================== PRZECIWNIK KOMPUTEROWY ====================== */
function aiTurn(dt){
  var ai = G.p[1];                       /* komputer gra jako gracz 2, drużyna 1 */
  G.aiCd -= dt; G.aiTowerCd -= dt;

  /* ekonomia na starcie, potem wojsko */
  if (ai.inc < 4 && ai.gold >= incCost(ai.inc) + 120 && G.t < 150){ cmdIncome(1); return; }

  /* ile wież chce mieć na tym etapie partii */
  var mineN = 0;
  for (var mk in G.towers) if (G.towers[mk].side === 1) mineN++;
  var wantTowers = G.t < 40 ? 2 : (G.t < 100 ? 4 : 6);

  if (G.aiTowerCd <= 0){
    /* ulepsz istniejącą albo postaw nową */
    var mine = [];
    for (var k in G.towers) if (G.towers[k].side === 1) mine.push(G.towers[k]);
    if (mine.length >= wantTowers && Math.random() < 0.75){
      var pick = mine[(Math.random()*mine.length)|0];
      cmdUpgrade(1, pick.slot);
    } else {
      var free = SLOTS.filter(function(s){ return s.side === 1 && !G.towers[s.id]; });
      if (free.length){
        var s = free[(Math.random()*free.length)|0];
        var want = G.t < 60 ? 0 : [0,1,2,3][(Math.random()*4)|0];
        cmdTower(1, s.id, want);
      }
    }
    /* udało się wydać? daj dłuższą przerwę, jak nie — spróbuj zaraz znowu */
    G.aiTowerCd = (mineN < wantTowers) ? (ai.gold < 90 ? 1.2 : 2.5) : (6 + Math.random() * 5);
  }
  var reserve = (mineN < wantTowers) ? 230 : 0;
  if (G.aiCd <= 0 && ai.gold > reserve){
    G.aiCd = 1.4 + Math.random() * 1.6;
    /* dobierz jednostkę pod to, co ma przeciwnik */
    var enemyCount = [0,0,0,0,0], i;
    for (i=0;i<G.u.length;i++) if (G.u[i].team === 0) enemyCount[G.u[i].type]++;
    var want2 = 0;
    if (enemyCount[3] >= 2) want2 = 2;              /* dużo jeźdźców → włócznicy */
    else if (enemyCount[4] >= 1) want2 = 2;         /* tarany → włócznicy */
    else if (enemyCount[1] >= 3) want2 = 3;         /* dużo łuczników → jeźdźcy */
    else want2 = [0,0,1,1,2,3][(Math.random()*6)|0];
    if (G.t > 100 && ai.gold > 600 && Math.random() < 0.3) want2 = 4;
    var lane = Math.random() < 0.5 ? 0 : 1;
    cmdUnit(1, lane, want2);
  }
}

/* ====================== GŁÓWNY KROK ====================== */
function step(dt){
  if (G.over){ G.t += dt; stepProjectiles(dt); stepFx(dt); return; }
  G.t += dt;
  for (var i=0;i<4;i++){
    var p = G.p[i];
    if (i < G.players || (MODE === 'ai' && i === 1))
      p.gold += (BASE_INCOME + p.inc * INC_STEP) * dt;
  }
  stepUnits(dt);
  stepTowers(dt);
  stepProjectiles(dt);
  stepFx(dt);
  if (MODE === 'ai') aiTurn(dt);
  for (var k in G.towers) if (G.towers[k].flash > 0) G.towers[k].flash -= dt;
}
function stepFx(dt){
  for (var i = G.fx.length - 1; i >= 0; i--){
    G.fx[i].t += dt;
    if (G.fx[i].t >= G.fx[i].life) G.fx.splice(i, 1);
  }
}

/* ====================== SIEĆ ====================== */
function R(v){ return Math.round(v); }
function sendAll(o){
  for (var i=0;i<conns.length;i++){
    var c = conns[i];
    if (c && c.open){ try { c.send(o); } catch(e){} }
  }
}
function packState(){
  var o = { t:'s', hp:[R(G.hp[0]), R(G.hp[1])], over:G.over, win:G.winner,
            tm:+G.t.toFixed(1), players:G.players,
            g:[], inc:[], u:[], pr:[], tw:[], fx:[] };
  for (var i=0;i<4;i++){ o.g.push(R(G.p[i].gold)); o.inc.push(G.p[i].inc); }
  for (i=0;i<G.u.length;i++){
    var u = G.u[i];
    o.u.push([R(u.x), R(u.y), u.team, u.type, R(u.hp), u.max, R(u.walk), u.slow>0?1:0, u.hitT>0?1:0]);
  }
  for (i=0;i<G.proj.length;i++) o.pr.push([R(G.proj[i].x), R(G.proj[i].y), G.proj[i].col]);
  for (var k in G.towers){
    var tw = G.towers[k];
    o.tw.push([tw.slot, tw.t, tw.lv, tw.side, R(tw.hp), tw.max, tw.flash>0?1:0]);
  }
  for (i=0;i<G.fx.length;i++) o.fx.push([R(G.fx[i].x), R(G.fx[i].y), +G.fx[i].t.toFixed(2),
                                         G.fx[i].life, G.fx[i].col, G.fx[i].r||0]);
  return o;
}
function applyState(s){
  if (!G) G = newGame(s.players);
  G.hp = s.hp; G.over = s.over; G.winner = s.win; G.t = s.tm; G.players = s.players;
  for (var i=0;i<4;i++){ G.p[i].gold = s.g[i]; G.p[i].inc = s.inc[i]; }
  G.u = s.u.map(function(a){
    return { x:a[0], y:a[1], team:a[2], type:a[3], hp:a[4], max:a[5], walk:a[6],
             slow:a[7]?1:0, hitT:a[8]?1:0 };
  });
  G.proj = s.pr.map(function(a){ return { x:a[0], y:a[1], col:a[2] }; });
  G.towers = {};
  for (i=0;i<s.tw.length;i++){
    var a = s.tw[i];
    G.towers[a[0]] = { slot:a[0], t:a[1], lv:a[2], side:a[3], hp:a[4], max:a[5], flash:a[6]?0.1:0 };
  }
  G.fx = s.fx.map(function(a){ return { x:a[0], y:a[1], t:a[2], life:a[3], col:a[4], r:a[5] }; });
}
function order(c){
  if (MODE === 'client'){ if (hostConn && hostConn.open){ try { hostConn.send({ t:'c', c:c }); } catch(e){} } }
  else applyCmd(myIndex, c);
}

/* ====================== STEROWANIE ====================== */
var sel = { tower:-1, lane:0 };
var mouse = { x:0, y:0, overSlot:-1 };

function canvasPoint(ev){
  var r = cv.getBoundingClientRect();
  return { x:(ev.clientX - r.left) * (cv.width / r.width),
           y:(ev.clientY - r.top) * (cv.height / r.height) };
}
function slotAt(x, y){
  for (var i=0;i<SLOTS.length;i++){
    var s = SLOTS[i];
    if (Math.abs(x - s.x) <= 28 && Math.abs(y - s.y) <= 28) return s.id;
  }
  return -1;
}
cv.addEventListener('mousemove', function(ev){
  var p = canvasPoint(ev); mouse.x = p.x; mouse.y = p.y;
  mouse.overSlot = p.y < FH ? slotAt(p.x, p.y) : -1;
});
cv.addEventListener('contextmenu', function(e){ e.preventDefault(); });
cv.addEventListener('mousedown', function(ev){
  if (!G || !MODE) return;
  var p = canvasPoint(ev);
  if (p.y < FH){
    var id = slotAt(p.x, p.y);
    if (id < 0) return;
    var myTeam = G.p[myIndex].team;
    if (SLOTS[id].side !== myTeam) return;
    if (G.towers[id]){
      if (ev.button === 2 || ev.shiftKey) order({ k:'s', slot:id });
      else order({ k:'g', slot:id });
    } else if (sel.tower >= 0){
      order({ k:'t', slot:id, type:sel.tower });
    }
    return;
  }
  uiClick(p.x, p.y, ev.shiftKey);
});
window.addEventListener('keydown', function(e){
  if (!G || !MODE) return;
  var k = e.code;
  if (k === 'Tab'){ e.preventDefault(); sel.lane = 1 - sel.lane; return; }
  if (k === 'Escape'){ sel.tower = -1; return; }
  if (k === 'KeyI'){ order({ k:'i' }); return; }
  var ui = ['Digit1','Digit2','Digit3','Digit4','Digit5'].indexOf(k);
  if (ui >= 0){ order({ k:'u', lane: e.shiftKey ? 1 - sel.lane : sel.lane, type:ui }); return; }
  var ti = ['KeyQ','KeyW','KeyE','KeyR'].indexOf(k);
  if (ti >= 0){ sel.tower = sel.tower === ti ? -1 : ti; return; }
});

/* przyciski na dolnym pasku */
function uiButtons(){
  var out = [], i;
  for (i=0;i<UNITS.length;i++) out.push({ kind:'u', i:i, x:300 + i*104, y:FH+28, w:96, h:72 });
  for (i=0;i<TOWERS.length;i++) out.push({ kind:'t', i:i, x:840 + i*104, y:FH+28, w:96, h:72 });
  out.push({ kind:'inc', x:40, y:FH+92, w:200, h:44 });
  out.push({ kind:'lane', x:40, y:FH+28, w:200, h:44 });
  return out;
}
var BTN = uiButtons();
function uiClick(x, y, shift){
  for (var i=0;i<BTN.length;i++){
    var b = BTN[i];
    if (x < b.x || x > b.x + b.w || y < b.y || y > b.y + b.h) continue;
    if (b.kind === 'u') order({ k:'u', lane: shift ? 1 - sel.lane : sel.lane, type:b.i });
    else if (b.kind === 't') sel.tower = sel.tower === b.i ? -1 : b.i;
    else if (b.kind === 'inc') order({ k:'i' });
    else if (b.kind === 'lane') sel.lane = 1 - sel.lane;
    return;
  }
}

/* ====================== MENU ====================== */
var $ = function(id){ return document.getElementById(id); };
function setStatus(t){ $('status').textContent = t || ''; }
function show(id){ ['home','hostView','joinView'].forEach(function(v){ $(v).classList.toggle('hide', v !== id); }); }
function hideMenu(){ $('menu').style.display = 'none'; }
function randCode(){
  var A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = '';
  for (var i=0;i<5;i++) s += A[(Math.random()*A.length)|0];
  return s;
}
var PREFIX = 'dwazamki-v1-';
var wantPlayers = 2;

function hostStart(n){
  wantPlayers = n;
  var code = randCode();
  show('hostView');
  $('roomCode').textContent = code;
  $('lobbyInfo').textContent = n === 2 ? 'Czekam na 1 gracza…' : 'Czekam na 3 graczy…';
  setStatus('Łączę z brokerem…');
  peer = new Peer(PREFIX + code, { debug:1 });
  peer.on('open', function(){ setStatus('Kod gotowy. Podaj go reszcie.'); });
  peer.on('error', function(err){ setStatus('Błąd: ' + err.type); });
  peer.on('connection', function(c){
    if (conns.length >= wantPlayers - 1){ try { c.close(); } catch(e){} return; }
    conns.push(c);
    var slot = conns.length;                 /* 1..3 */
    c.on('open', function(){
      try { c.send({ t:'hello', idx:slot, players:wantPlayers }); } catch(e){}
      $('lobbyInfo').textContent = 'Podłączonych: ' + (conns.length + 1) + '/' + wantPlayers;
      if (conns.length === wantPlayers - 1){
        MODE = 'host'; myIndex = 0;
        G = newGame(wantPlayers);
        hideMenu();
      }
    });
    c.on('data', function(d){
      if (d && d.t === 'c' && G){
        var pi = conns.indexOf(c) + 1;
        applyCmd(pi, d.c);
      }
    });
    c.on('close', function(){ location.reload(); });
  });
}
$('bHost2').onclick = function(){ hostStart(2); };
$('bHost4').onclick = function(){ hostStart(4); };
$('bJoinView').onclick = function(){ show('joinView'); setStatus(''); $('codeIn').focus(); };
$('bCopy').onclick = function(){
  var c = $('roomCode').textContent;
  if (navigator.clipboard) navigator.clipboard.writeText(c).then(
    function(){ setStatus('Skopiowano kod.'); }, function(){ setStatus('Przepisz kod ręcznie.'); });
};
$('bBack1').onclick = $('bBack2').onclick = function(){
  if (peer){ try{ peer.destroy(); }catch(e){} peer = null; }
  conns = []; show('home'); setStatus('');
};
$('codeIn').addEventListener('keydown', function(e){ if (e.key === 'Enter'){ e.preventDefault(); $('bJoin').click(); } });
$('bJoin').onclick = function(){
  var code = ($('codeIn').value || '').trim().toUpperCase();
  if (code.length !== 5){ setStatus('Kod ma 5 znaków.'); return; }
  setStatus('Łączę…');
  peer = new Peer(null, { debug:1 });
  peer.on('open', function(){
    hostConn = peer.connect(PREFIX + code, { reliable:false });
    hostConn.on('data', function(d){
      if (!d) return;
      if (d.t === 'hello'){ MODE = 'client'; myIndex = d.idx; G = newGame(d.players); hideMenu(); }
      else if (d.t === 's') applyState(d);
    });
    hostConn.on('close', function(){ location.reload(); });
    setTimeout(function(){ if (MODE !== 'client') setStatus('Brak odpowiedzi — sprawdź kod.'); }, 9000);
  });
  peer.on('error', function(err){ setStatus('Błąd połączenia: ' + err.type); });
};
$('bAI').onclick = function(){ MODE = 'ai'; myIndex = 0; G = newGame(2); hideMenu(); };

/* ====================== GRAFIKA ====================== */
var TEAMC = ['#5aa9f0', '#e2695a'];
var TEAMD = ['#2a5c8a', '#8a3328'];

function rr(x, y, w, h, r, col){
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(x+r, y); ctx.arcTo(x+w, y, x+w, y+h, r); ctx.arcTo(x+w, y+h, x, y+h, r);
  ctx.arcTo(x, y+h, x, y, r); ctx.arcTo(x, y, x+w, y, r); ctx.closePath(); ctx.fill();
}
function drawField(){
  ctx.fillStyle = '#121722'; ctx.fillRect(0, 0, FW, FH);
  /* alejki */
  for (var l=0; l<2; l++){
    var y = LANE_Y[l];
    ctx.fillStyle = '#1a2130';
    ctx.fillRect(0, y - 52, FW, 104);
    ctx.strokeStyle = '#232c3e'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, y - 52); ctx.lineTo(FW, y - 52);
    ctx.moveTo(0, y + 52); ctx.lineTo(FW, y + 52); ctx.stroke();
  }
  /* środek */
  ctx.setLineDash([10, 10]);
  ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(MID, 0); ctx.lineTo(MID, FH); ctx.stroke();
  ctx.setLineDash([]);
}
function drawCastle(team){
  var x = team === 0 ? CASTLE.lx : CASTLE.rx, y = CASTLE.y;
  var frac = Math.max(0, G.hp[team] / CASTLE_HP);
  rr(x, y, CASTLE.w, CASTLE.h, 8, '#2c3545');
  rr(x + 6, y + 6, CASTLE.w - 12, CASTLE.h - 12, 6, '#3a4557');
  /* blanki */
  for (var i=0;i<4;i++) ctx.fillRect(x + 6 + i*20, y - 10, 13, 14);
  ctx.fillStyle = '#2c3545';
  for (i=0;i<4;i++) ctx.fillRect(x + 6 + i*20, y - 10, 13, 14);
  /* sztandar drużyny */
  rr(x + CASTLE.w/2 - 14, y + 40, 28, 70, 4, TEAMD[team]);
  rr(x + CASTLE.w/2 - 10, y + 44, 20, 62 * frac, 3, TEAMC[team]);
  /* pasek życia */
  ctx.fillStyle = 'rgba(0,0,0,.6)';
  ctx.fillRect(x - 4, y + CASTLE.h + 8, CASTLE.w + 8, 10);
  ctx.fillStyle = TEAMC[team];
  ctx.fillRect(x - 4, y + CASTLE.h + 8, (CASTLE.w + 8) * frac, 10);
}
function drawSlots(){
  var myTeam = G.p[myIndex] ? G.p[myIndex].team : 0;
  for (var i=0;i<SLOTS.length;i++){
    var s = SLOTS[i];
    if (G.towers[s.id]) continue;
    var mine = s.side === myTeam;
    var hot = mouse.overSlot === s.id && mine && sel.tower >= 0;
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = hot ? '#f0cf7a' : (mine ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.07)');
    ctx.lineWidth = 2;
    ctx.strokeRect(s.x - 22, s.y - 22, 44, 44);
    ctx.setLineDash([]);
    if (hot){
      var d = TOWERS[sel.tower];
      ctx.strokeStyle = 'rgba(240,207,122,.35)';
      ctx.beginPath(); ctx.arc(s.x, s.y, d.rng, 0, 6.2832); ctx.stroke();
    }
  }
}
function drawTowers(){
  for (var k in G.towers){
    var tw = G.towers[k], s = SLOTS[tw.slot], d = TOWERS[tw.t];
    var c = TEAMC[tw.side];
    rr(s.x - 20, s.y - 20, 40, 40, 6, TEAMD[tw.side]);
    rr(s.x - 15, s.y - 15, 30, 30, 5, d.col);
    ctx.fillStyle = '#10141d';
    ctx.font = 'bold 13px ui-sans-serif, system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(d.name.charAt(0), s.x, s.y + 5);
    /* poziom */
    for (var i=0;i<tw.lv;i++) ctx.fillRect(s.x - 12 + i*9, s.y + 17, 6, 4);
    ctx.fillStyle = c; ctx.fillRect(s.x - 12, s.y + 17, 0, 0);
    if (tw.flash > 0){
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.strokeRect(s.x - 21, s.y - 21, 42, 42);
    }
  }
}
function drawUnit(u){
  var d = UNITS[u.type], c = u.hitT > 0 ? '#ffffff' : TEAMC[u.team];
  var bob = Math.sin(u.walk * 0.22) * 2;
  var x = u.x, y = u.y + bob, s = d.sz;
  /* korpus — kształt zależny od typu */
  ctx.fillStyle = TEAMD[u.team];
  ctx.beginPath();
  if (u.type === 0){ ctx.arc(x, y, s, 0, 6.2832); }
  else if (u.type === 1){ ctx.moveTo(x, y-s); ctx.lineTo(x+s, y+s); ctx.lineTo(x-s, y+s); ctx.closePath(); }
  else if (u.type === 2){ ctx.moveTo(x, y-s); ctx.lineTo(x+s, y); ctx.lineTo(x, y+s); ctx.lineTo(x-s, y); ctx.closePath(); }
  else if (u.type === 3){ ctx.ellipse(x, y, s*1.25, s*0.8, 0, 0, 6.2832); }
  else { ctx.rect(x-s, y-s, s*2, s*2); }
  ctx.fill();
  ctx.fillStyle = c;
  ctx.beginPath();
  var i2 = s - 4;
  if (u.type === 0){ ctx.arc(x, y, i2, 0, 6.2832); }
  else if (u.type === 1){ ctx.moveTo(x, y-i2); ctx.lineTo(x+i2, y+i2); ctx.lineTo(x-i2, y+i2); ctx.closePath(); }
  else if (u.type === 2){ ctx.moveTo(x, y-i2); ctx.lineTo(x+i2, y); ctx.lineTo(x, y+i2); ctx.lineTo(x-i2, y); ctx.closePath(); }
  else if (u.type === 3){ ctx.ellipse(x, y, i2*1.25, i2*0.8, 0, 0, 6.2832); }
  else { ctx.rect(x-i2, y-i2, i2*2, i2*2); }
  ctx.fill();
  if (u.slow > 0){
    ctx.strokeStyle = '#7fc7e8'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, s + 3, 0, 6.2832); ctx.stroke();
  }
  if (u.hp < u.max){
    ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(x - s, y - s - 9, s*2, 4);
    ctx.fillStyle = '#9fe0a0'; ctx.fillRect(x - s, y - s - 9, s*2 * (u.hp/u.max), 4);
  }
}
function drawFx(){
  for (var i=0;i<G.fx.length;i++){
    var f = G.fx[i], k = f.t / f.life;
    ctx.globalAlpha = 1 - k;
    ctx.fillStyle = f.col || '#fff';
    var r = (f.r || 16) * (0.4 + k);
    ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, 6.2832); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/* ====================== PASEK SKLEPU ====================== */
function drawBar(){
  var me = G.p[myIndex], myTeam = me.team;
  ctx.fillStyle = '#0e121b'; ctx.fillRect(0, FH, FW, UIH);
  ctx.fillStyle = '#1d2534'; ctx.fillRect(0, FH, FW, 2);

  /* złoto i dochód */
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f0cf7a'; ctx.font = 'bold 26px ui-sans-serif, system-ui';
  ctx.fillText(Math.floor(me.gold) + ' zł', 40, FH + 22);

  var b, i;
  for (i=0;i<BTN.length;i++){
    b = BTN[i];
    if (b.kind === 'lane'){
      rr(b.x, b.y, b.w, b.h, 8, '#1a2130');
      ctx.fillStyle = '#cfd6e4'; ctx.font = '13px ui-sans-serif, system-ui';
      ctx.fillText('Alejka: ' + (sel.lane === 0 ? 'GÓRNA' : 'DOLNA') + '   [Tab]', b.x + 12, b.y + 27);
    } else if (b.kind === 'inc'){
      var full = me.inc >= INC_MAX;
      rr(b.x, b.y, b.w, b.h, 8, full ? '#1a2130' : (me.gold >= incCost(me.inc) ? '#28354a' : '#1a2130'));
      ctx.fillStyle = full ? '#6b768c' : '#cfd6e4'; ctx.font = '13px ui-sans-serif, system-ui';
      ctx.fillText(full ? 'Dochód maks.' : 'Dochód +' + INC_STEP + '  (' + incCost(me.inc) + ')',
                   b.x + 12, b.y + 20);
      ctx.fillStyle = '#8591ab'; ctx.font = '11px ui-sans-serif, system-ui';
      ctx.fillText('teraz ' + (BASE_INCOME + me.inc*INC_STEP) + ' zł/s   [I]', b.x + 12, b.y + 36);
    } else if (b.kind === 'u'){
      var d = UNITS[b.i], can = me.gold >= d.cost;
      rr(b.x, b.y, b.w, b.h, 8, can ? '#28354a' : '#1a2130');
      ctx.fillStyle = can ? d.col : '#5a6478';
      ctx.font = 'bold 13px ui-sans-serif, system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(d.name, b.x + b.w/2, b.y + 24);
      ctx.fillStyle = can ? '#f0cf7a' : '#5a6478'; ctx.font = '12px ui-sans-serif, system-ui';
      ctx.fillText(d.cost + ' zł', b.x + b.w/2, b.y + 44);
      ctx.fillStyle = '#6b768c'; ctx.font = '11px ui-sans-serif, system-ui';
      ctx.fillText('[' + d.key + ']', b.x + b.w/2, b.y + 62);
      ctx.textAlign = 'left';
    } else if (b.kind === 't'){
      var td = TOWERS[b.i], can2 = me.gold >= td.cost, on = sel.tower === b.i;
      rr(b.x, b.y, b.w, b.h, 8, on ? '#3d4a63' : (can2 ? '#28354a' : '#1a2130'));
      if (on){ ctx.strokeStyle = '#f0cf7a'; ctx.lineWidth = 2; ctx.strokeRect(b.x, b.y, b.w, b.h); }
      ctx.fillStyle = can2 ? td.col : '#5a6478';
      ctx.font = 'bold 13px ui-sans-serif, system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(td.name, b.x + b.w/2, b.y + 24);
      ctx.fillStyle = can2 ? '#f0cf7a' : '#5a6478'; ctx.font = '12px ui-sans-serif, system-ui';
      ctx.fillText(td.cost + ' zł', b.x + b.w/2, b.y + 44);
      ctx.fillStyle = '#6b768c'; ctx.font = '11px ui-sans-serif, system-ui';
      ctx.fillText('[' + td.key + ']', b.x + b.w/2, b.y + 62);
      ctx.textAlign = 'left';
    }
  }
  ctx.fillStyle = '#6b768c'; ctx.font = '11px ui-sans-serif, system-ui';
  ctx.fillText('Shift + jednostka = druga alejka   ·   klik w pole = wieża   ·   klik w wieżę = ulepsz   ·   Shift/prawy = sprzedaj',
               300, FH + 118);
  ctx.fillStyle = TEAMC[myTeam];
  ctx.font = 'bold 12px ui-sans-serif, system-ui';
  ctx.fillText('Twoja strona: ' + (myTeam === 0 ? 'LEWA' : 'PRAWA') +
               (G.players > 2 ? '   (gracz ' + (myIndex+1) + ')' : ''), 40, FH + 160);
}
function drawTop(){
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8591ab'; ctx.font = '13px ui-sans-serif, system-ui';
  ctx.fillText(Math.floor(G.t / 60) + ':' + ('0' + Math.floor(G.t % 60)).slice(-2), MID, 24);
  ctx.textAlign = 'left';
}
function drawEnd(){
  if (!G.over) return;
  ctx.fillStyle = 'rgba(8,10,16,.86)'; ctx.fillRect(0, 0, FW, FH);
  var mine = G.p[myIndex] ? G.p[myIndex].team : 0;
  var win = G.winner === mine;
  ctx.textAlign = 'center';
  ctx.fillStyle = win ? '#9fe0a0' : '#e2695a';
  ctx.font = 'bold 56px ui-sans-serif, system-ui';
  ctx.fillText(win ? 'ZWYCIĘSTWO' : 'PORAŻKA', MID, FH/2 - 10);
  ctx.fillStyle = '#cfd6e4'; ctx.font = '18px ui-sans-serif, system-ui';
  ctx.fillText('Zamek ' + (G.winner === 0 ? 'prawy' : 'lewy') + ' padł po ' +
               Math.floor(G.t/60) + ' min ' + Math.floor(G.t%60) + ' s', MID, FH/2 + 30);
  ctx.fillStyle = '#8591ab'; ctx.font = '15px ui-sans-serif, system-ui';
  ctx.fillText(MODE === 'client' ? 'Nową partię zaczyna host (F5)' : 'Odśwież stronę (F5), żeby zagrać jeszcze raz', MID, FH/2 + 62);
  ctx.textAlign = 'left';
}
function draw(){
  ctx.fillStyle = '#080a10'; ctx.fillRect(0, 0, cv.width, cv.height);
  if (!G){ return; }
  drawField();
  drawSlots();
  drawCastle(0); drawCastle(1);
  drawTowers();
  var i;
  for (i=0;i<G.u.length;i++) drawUnit(G.u[i]);
  for (i=0;i<G.proj.length;i++){
    var p = G.proj[i];
    ctx.fillStyle = p.col || '#fff';
    ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, 6.2832); ctx.fill();
  }
  drawFx();
  drawTop();
  drawEnd();
  drawBar();
}

/* ====================== PĘTLA ====================== */
var last = performance.now(), netAcc = 0;
function loop(now){
  var dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if ((MODE === 'host' || MODE === 'ai') && G){
    step(dt);
    if (MODE === 'host'){
      netAcc += dt;
      if (netAcc >= 1/20){ netAcc = 0; sendAll(packState()); }
    }
  } else if (MODE === 'client' && G){
    for (var i = G.fx.length - 1; i >= 0; i--){
      G.fx[i].t += dt;
      if (G.fx[i].t >= G.fx[i].life) G.fx.splice(i, 1);
    }
  }
  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.__war = { get G(){ return G; }, set G(v){ G = v; },
                 set MODE(v){ MODE = v; }, get MODE(){ return MODE; },
                 newGame:newGame, applyCmd:applyCmd, step:step, SLOTS:SLOTS,
                 UNITS:UNITS, TOWERS:TOWERS, spawnUnit:spawnUnit };
})();
