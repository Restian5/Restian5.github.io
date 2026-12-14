/* Dwa Zamki — bitwa 1v1 / 2v2 z wieżami, jednostkami i drzewkiem ulepszeń.
   Zasady, grafika i kod własne.                                           */
(function(){
"use strict";

/* ====================== WYMIARY ====================== */
var FW = 1280, FH = 560, UIH = 210;
var PATH_PTS = [
  [120,280],[215,280],[300,112],[420,88],[520,178],[560,330],[640,462],
  [762,472],[852,358],[882,198],[962,100],[1082,132],[1142,280],[1168,280]
];
var CASTLE = { w:96, h:216, lx:26, rx:FW-122, y:FH/2-108 };
var MID = FW/2;

/* ---------- trasa: wygładzenie i próbkowanie ---------- */
var PATH = null, PATH_LEN = 0;
function catmull(p0, p1, p2, p3, t){
  var t2 = t*t, t3 = t2*t;
  return [
    0.5*((2*p1[0]) + (-p0[0]+p2[0])*t + (2*p0[0]-5*p1[0]+4*p2[0]-p3[0])*t2 + (-p0[0]+3*p1[0]-3*p2[0]+p3[0])*t3),
    0.5*((2*p1[1]) + (-p0[1]+p2[1])*t + (2*p0[1]-5*p1[1]+4*p2[1]-p3[1])*t2 + (-p0[1]+3*p1[1]-3*p2[1]+p3[1])*t3)
  ];
}
function buildPath(){
  var pts = PATH_PTS, out = [], i, t;
  for (i=0; i<pts.length-1; i++){
    var p0 = pts[Math.max(0, i-1)], p1 = pts[i], p2 = pts[i+1], p3 = pts[Math.min(pts.length-1, i+2)];
    for (t=0; t<1; t += 1/22) out.push(catmull(p0, p1, p2, p3, t));
  }
  out.push(pts[pts.length-1].slice());
  /* długość skumulowana + styczne */
  var acc = 0;
  for (i=0;i<out.length;i++){
    var a = out[i], b = out[Math.min(out.length-1, i+1)], c = out[Math.max(0, i-1)];
    a[2] = acc;                                   /* dystans od startu */
    a[3] = Math.atan2(b[1]-c[1], b[0]-c[0]);      /* kąt stycznej */
    if (i < out.length-1) acc += Math.hypot(b[0]-a[0], b[1]-a[1]);
  }
  PATH_LEN = acc;
  return out;
}
PATH = buildPath();

/* punkt na trasie w odległości s od startu */
function atPath(sDist){
  var lo = 0, hi = PATH.length - 1;
  if (sDist <= 0) return PATH[0];
  if (sDist >= PATH_LEN) return PATH[hi];
  while (lo < hi - 1){
    var mid = (lo + hi) >> 1;
    if (PATH[mid][2] <= sDist) lo = mid; else hi = mid;
  }
  var a = PATH[lo], b = PATH[hi];
  var seg = b[2] - a[2] || 1, f = (sDist - a[2]) / seg;
  return [a[0] + (b[0]-a[0])*f, a[1] + (b[1]-a[1])*f, sDist, a[3]];
}
function pathXY(sDist, off){
  var p = atPath(sDist);
  var n = p[3] + Math.PI/2;
  return { x: p[0] + Math.cos(n) * off, y: p[1] + Math.sin(n) * off, ang: p[3] };
}

/* ====================== JEDNOSTKI ====================== */
/* tech: poziom koszar wymagany do kupna */
var UNITS = [
  { id:0, name:'Piechur',  key:'1', cost:45,  hp:130, dmg:14, rng:26,  sp:72,  as:0.85, bonus:-1, mul:1,   cas:1,   tech:0, col:'#cfd6e4' },
  { id:1, name:'Łucznik',  key:'2', cost:70,  hp:76,  dmg:13, rng:150, sp:66,  as:1.00, bonus:4,  mul:1.6, cas:0.6, tech:0, col:'#9fe0a0' },
  { id:2, name:'Włócznik', key:'3', cost:85,  hp:160, dmg:16, rng:40,  sp:62,  as:0.95, bonus:3,  mul:2.4, cas:0.8, tech:1, col:'#f0cf7a' },
  { id:3, name:'Jeździec', key:'4', cost:130, hp:240, dmg:22, rng:28,  sp:124, as:0.75, bonus:1,  mul:2.0, cas:1.2, tech:2, col:'#e39a6a' },
  { id:4, name:'Taran',    key:'5', cost:240, hp:640, dmg:18, rng:34,  sp:44,  as:1.30, bonus:-1, mul:1,   cas:4.5, tech:3, col:'#b58cd8' }
];
/* ====================== WIEŻE ====================== */
var TOWERS = [
  { id:0, name:'Łucznia', key:'Q', cost:90,  dmg:18, rng:146, as:0.80, splash:0,  slow:0,    tech:0, col:'#8fd4a0' },
  { id:1, name:'Balista', key:'W', cost:170, dmg:58, rng:196, as:1.70, splash:0,  slow:0,    tech:1, col:'#d8b06a' },
  { id:2, name:'Ogień',   key:'E', cost:210, dmg:30, rng:120, as:1.10, splash:46, slow:0,    tech:2, col:'#e2795a' },
  { id:3, name:'Mróz',    key:'R', cost:150, dmg:13, rng:136, as:0.90, splash:34, slow:0.45, tech:3, col:'#7fc7e8' }
];
var TOWER_LV = 3;

/* ====================== DRZEWKO ====================== */
/* cztery gałęzie po trzy poziomy; każdy poziom wymaga poprzedniego */
var TECH = [
  { id:0, key:'bar',    name:'Koszary',  col:'#e0b45a',
    desc:['Werbunek włóczników', 'Werbunek jeźdźców', 'Werbunek taranów'],
    cost:[160, 300, 520] },
  { id:1, key:'forge',  name:'Kuźnia',   col:'#e2795a',
    desc:['Jednostki +15% obrażeń', 'Jednostki +30% obrażeń', 'Jednostki +50% obrażeń i +10% życia'],
    cost:[200, 380, 620] },
  { id:2, key:'work',   name:'Warsztat', col:'#7fc7e8',
    desc:['Budowa balist', 'Budowa wież ognia', 'Budowa wież mrozu, wieże +12% zasięgu'],
    cost:[180, 340, 560] },
  { id:3, key:'market', name:'Targ',     col:'#8fd4a0',
    desc:['Dochód +6/s', 'Dochód +12/s, jednostki tańsze o 8%', 'Dochód +20/s, jednostki tańsze o 15%'],
    cost:[150, 320, 560] }
];
function techLv(p, branch){ return p.tech[branch]; }
function unitCostFor(p, type){
  var m = [1, 1, 0.92, 0.85][p.tech[3]];
  return Math.round(UNITS[type].cost * m);
}
function dmgMulFor(p){ return [1, 1.15, 1.30, 1.50][p.tech[1]]; }
function hpMulFor(p){ return p.tech[1] >= 3 ? 1.10 : 1; }
function rangeMulFor(p){ return p.tech[2] >= 3 ? 1.12 : 1; }
function incomeOf(p){ return BASE_INCOME + p.inc * INC_STEP + [0, 6, 12, 20][p.tech[3]]; }

var CASTLE_HP = 3600;
var START_GOLD = 200;
var BASE_INCOME = 8;
var INC_STEP = 7, INC_MAX = 8;
var incCost = function(lv){ return 140 + lv * 110; };
var upCost  = function(t, lv){ return Math.round(TOWERS[t].cost * (0.7 + lv * 0.35)); };

var cv = document.getElementById('cv');
var ctx = cv.getContext('2d');

var MODE = null;
var peer = null, conns = [], hostConn = null;
var myIndex = 0;
var G = null;

/* ====================== POLA POD WIEŻE ====================== */
function buildSlots(){
  /* pola rozstawione wzdłuż trasy, naprzemiennie po obu jej stronach */
  var fr = [0.11, 0.21, 0.31, 0.41, 0.59, 0.69, 0.79, 0.89];
  var sideOff = [-80, 80, -80, 80, 80, -80, 80, -80];
  var out = [];
  for (var i=0;i<fr.length;i++){
    var p = pathXY(PATH_LEN * fr[i], sideOff[i]);
    out.push({ id:i, side: fr[i] < 0.5 ? 0 : 1,
               x: Math.max(40, Math.min(FW-40, p.x)),
               y: Math.max(40, Math.min(FH-40, p.y)) });
  }
  return out;
}
var SLOTS = buildSlots();

/* ====================== STAN ====================== */
function mkPlayer(i){
  return { i:i, team:i % 2, gold:START_GOLD, inc:0, tech:[0,0,0,0] };
}
function newGame(players){
  return {
    t:0, over:false, winner:-1,
    p:[mkPlayer(0), mkPlayer(1), mkPlayer(2), mkPlayer(3)],
    players: players || 2,
    hp:[CASTLE_HP, CASTLE_HP],
    u:[], proj:[], fx:[], dmgN:[], towers:{},
    nextId:1, aiCd:2, aiTowerCd:3, aiTechCd:6
  };
}

/* ====================== JEDNOSTKI ====================== */
function spawnUnit(team, type, owner){
  var d = UNITS[type], p = G.p[owner] || G.p[team];
  var hp = Math.round(d.hp * hpMulFor(p));
  var n = G.u.length;
  var s0 = team === 0 ? 0 : PATH_LEN;
  var off = ((n % 5) - 2) * 9;
  var pos = pathXY(s0, off);
  G.u.push({
    id: G.nextId++, team:team, type:type, owner:owner,
    s: s0, off: off, x: pos.x, y: pos.y, face: team === 0 ? 1 : -1,
    hp: hp, max: hp, dmgMul: dmgMulFor(p),
    cd: Math.random()*0.3, slow:0, hitT:0, walk:Math.random()*10, atk:0
  });
}
function dirOf(team){ return team === 0 ? 1 : -1; }
function nearestTarget(u){
  /* dystans liczony wzdłuż trasy — wszyscy idą tą samą drogą */
  var best = null, bd = 1e9, dir = dirOf(u.team), i;
  for (i=0;i<G.u.length;i++){
    var o = G.u[i];
    if (o.team === u.team || o.hp <= 0) continue;
    var ds = (o.s - u.s) * dir;
    if (ds < -16) continue;
    if (ds < bd){ bd = ds; best = o; }
  }
  return best ? { o:best, d:Math.max(0, bd) } : null;
}
function dmgOf(u, targetType){
  var d = UNITS[u.type];
  var m = (d.bonus >= 0 && targetType === d.bonus) ? d.mul : 1;
  return d.dmg * m * (u.dmgMul || 1);
}

function stepUnits(dt){
  var i, u;
  for (i = G.u.length - 1; i >= 0; i--){
    u = G.u[i];
    if (u.hp <= 0){
      G.fx.push({ k:'die', x:u.x, y:u.y, t:0, life:0.45, team:u.team, type:u.type });
      var bounty = Math.round(UNITS[u.type].cost * 0.35);
      for (var q=0;q<4;q++) if (G.p[q].team !== u.team) G.p[q].gold += bounty / 2;
      G.u.splice(i, 1);
      continue;
    }
    if (u.hitT > 0) u.hitT -= dt;
    if (u.slow > 0) u.slow -= dt;
    if (u.atk > 0) u.atk -= dt;
    u.cd -= dt;

    var d = UNITS[u.type], dir = dirOf(u.team);
    var tgt = nearestTarget(u);
    var distCastle = u.team === 0 ? (PATH_LEN - u.s) : u.s;

    if (tgt && tgt.d <= d.rng){
      if (u.cd <= 0){
        u.cd = d.as; u.atk = 0.22;
        var dm = dmgOf(u, tgt.o.type);
        if (d.rng > 60) shootArrow(u, tgt.o, dm);
        else { tgt.o.hp -= dm; tgt.o.hitT = 0.14; hitSpark(tgt.o.x, tgt.o.y); dmgNum(tgt.o.x, tgt.o.y, dm); }
      }
    } else if (distCastle <= 6){
      if (u.cd <= 0){
        u.cd = d.as; u.atk = 0.3;
        var side = 1 - u.team;
        var cd2 = d.dmg * d.cas * (u.dmgMul || 1);
        G.hp[side] -= cd2;
        G.fx.push({ k:'spark', x:u.x + dir*14, y:u.y - 6, t:0, life:0.3, col:'#ffb45a' });
        if (G.hp[side] <= 0 && !G.over){ G.hp[side] = 0; G.over = true; G.winner = u.team; }
      }
    } else {
      var sp = d.sp * (u.slow > 0 ? 0.55 : 1);
      u.s += dir * sp * dt;
      if (u.s < 0) u.s = 0;
      if (u.s > PATH_LEN) u.s = PATH_LEN;
      u.walk += sp * dt;
      /* rozsuwanie w poprzek drogi, żeby się nie nakładali */
      for (var j=0;j<G.u.length;j++){
        var o = G.u[j];
        if (o === u) continue;
        if (Math.abs(o.s - u.s) < 13 && Math.abs(o.off - u.off) < 15)
          u.off -= (o.off > u.off ? 1 : -1) * 24 * dt;
      }
      if (u.off < -40) u.off = -40;
      if (u.off > 40) u.off = 40;
    }
    /* pozycja na planszy wynika z miejsca na trasie */
    var pos = pathXY(u.s, u.off);
    u.x = pos.x; u.y = pos.y;
    u.face = Math.cos(pos.ang) * dir >= 0 ? 1 : -1;
  }
}
function hitSpark(x, y){ G.fx.push({ k:'spark', x:x, y:y, t:0, life:0.22, col:'#ffe9a8' }); }
function dmgNum(x, y, v){ G.dmgN.push({ x:x + (Math.random()*14-7), y:y - 16, v:Math.round(v), t:0 }); }

function shootArrow(u, target, dmg){
  G.proj.push({ k:'arrow', x:u.x, y:u.y - 8, tx:target, dmg:dmg, team:u.team,
                sp:430, splash:0, slow:0, col:'#e8dcc0', ang:0 });
}
function stepProjectiles(dt){
  for (var i = G.proj.length - 1; i >= 0; i--){
    var p = G.proj[i], t = p.tx;
    if (!t || t.hp <= 0){ G.proj.splice(i, 1); continue; }
    var dx = t.x - p.x, dy = (t.y - 8) - p.y, d = Math.hypot(dx, dy) || 1;
    p.ang = Math.atan2(dy, dx);
    var mv = p.sp * dt;
    if (d <= mv){
      t.hp -= p.dmg; t.hitT = 0.14;
      dmgNum(t.x, t.y, p.dmg);
      if (p.slow) t.slow = p.slow;
      if (p.splash){
        for (var j=0;j<G.u.length;j++){
          var o = G.u[j];
          if (o === t || o.team === p.team) continue;
          if (Math.hypot(o.x - t.x, o.y - t.y) <= p.splash){
            o.hp -= p.dmg * 0.6; o.hitT = 0.14;
            if (p.slow) o.slow = p.slow;
          }
        }
        G.fx.push({ k:'blast', x:t.x, y:t.y, t:0, life:0.34, col:p.col, r:p.splash });
      } else hitSpark(t.x, t.y);
      G.proj.splice(i, 1);
    } else { p.x += dx/d * mv; p.y += dy/d * mv; }
  }
}

/* ====================== WIEŻE ====================== */
function stepTowers(dt){
  for (var k in G.towers){
    var tw = G.towers[k], d = TOWERS[tw.t], s = SLOTS[tw.slot];
    var own = G.p[tw.owner] || G.p[tw.side];
    var rng = d.rng * (1 + (tw.lv-1) * 0.12) * rangeMulFor(own);
    var dmg = d.dmg * (1 + (tw.lv-1) * 0.75);
    if (tw.flash > 0) tw.flash -= dt;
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
    tw.cd = d.as; tw.flash = 0.16;
    var dm = dmg * (best.type === 4 ? 0.5 : 1);
    G.proj.push({ k:['bolt','spear','fire','ice'][tw.t], x:s.x, y:s.y - 20, tx:best,
                  dmg:dm, team:tw.side, sp:520, splash:d.splash, slow:d.slow, col:d.col, ang:0 });
  }
}

/* ====================== ROZKAZY ====================== */
function canAfford(pi, c){ return G.p[pi].gold >= c; }
function cmdUnit(pi, type){
  if (G.over) return;
  var p = G.p[pi], d = UNITS[type];
  if (!d) return;
  if (p.tech[0] < d.tech) return;                 /* zablokowane w koszarach */
  var c = unitCostFor(p, type);
  if (!canAfford(pi, c)) return;
  p.gold -= c;
  spawnUnit(p.team, type, pi);
}
function cmdTower(pi, slotId, type){
  if (G.over) return;
  var p = G.p[pi], s = SLOTS[slotId], d = TOWERS[type];
  if (!s || !d || s.side !== p.team || G.towers[slotId]) return;
  if (p.tech[2] < d.tech) return;                 /* zablokowane w warsztacie */
  if (!canAfford(pi, d.cost)) return;
  p.gold -= d.cost;
  G.towers[slotId] = { slot:slotId, t:type, lv:1, cd:0, side:p.team, owner:pi, flash:0 };
}
function cmdUpgrade(pi, slotId){
  if (G.over) return;
  var p = G.p[pi], tw = G.towers[slotId];
  if (!tw || tw.side !== p.team || tw.lv >= TOWER_LV) return;
  var c = upCost(tw.t, tw.lv);
  if (!canAfford(pi, c)) return;
  p.gold -= c; tw.lv++;
}
function cmdSell(pi, slotId){
  if (G.over) return;
  var p = G.p[pi], tw = G.towers[slotId];
  if (!tw || tw.side !== p.team) return;
  p.gold += Math.round(TOWERS[tw.t].cost * 0.5 * tw.lv);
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
function cmdTech(pi, branch){
  if (G.over) return;
  var p = G.p[pi], b = TECH[branch];
  if (!b || p.tech[branch] >= 3) return;
  var c = b.cost[p.tech[branch]];
  if (!canAfford(pi, c)) return;
  p.gold -= c; p.tech[branch]++;
  G.fx.push({ k:'tech', x:0, y:0, t:0, life:0.6, team:p.team });
}
function applyCmd(pi, c){
  if (c.k === 'u') cmdUnit(pi, c.type);
  else if (c.k === 't') cmdTower(pi, c.slot, c.type);
  else if (c.k === 'g') cmdUpgrade(pi, c.slot);
  else if (c.k === 's') cmdSell(pi, c.slot);
  else if (c.k === 'i') cmdIncome(pi);
  else if (c.k === 'h') cmdTech(pi, c.b);
}

/* ====================== KOMPUTER ====================== */
function aiTurn(dt){
  var ai = G.p[1];
  G.aiCd -= dt; G.aiTowerCd -= dt; G.aiTechCd -= dt;

  var mineN = 0, k;
  for (k in G.towers) if (G.towers[k].side === 1) mineN++;
  var wantTowers = G.t < 40 ? 2 : (G.t < 100 ? 3 : 4);

  /* drzewko: najpierw targ i koszary, potem reszta */
  if (G.aiTechCd <= 0){
    var order = G.t < 70 ? [3, 0, 2, 1] : [0, 1, 2, 3];
    for (var oi=0; oi<order.length; oi++){
      var br = order[oi];
      if (ai.tech[br] >= 3) continue;
      var c = TECH[br].cost[ai.tech[br]];
      if (ai.gold >= c + 140){ cmdTech(1, br); G.aiTechCd = 7 + Math.random()*5; return; }
    }
    G.aiTechCd = 3;
  }
  if (ai.inc < 4 && ai.gold >= incCost(ai.inc) + 160 && G.t < 150){ cmdIncome(1); return; }

  if (G.aiTowerCd <= 0){
    var mine = [];
    for (k in G.towers) if (G.towers[k].side === 1) mine.push(G.towers[k]);
    if (mine.length >= wantTowers && Math.random() < 0.75){
      cmdUpgrade(1, mine[(Math.random()*mine.length)|0].slot);
    } else {
      var free = SLOTS.filter(function(s){ return s.side === 1 && !G.towers[s.id]; });
      if (free.length){
        var s = free[(Math.random()*free.length)|0];
        var allowed = TOWERS.filter(function(t){ return ai.tech[2] >= t.tech; });
        var want = allowed[(Math.random()*allowed.length)|0];
        cmdTower(1, s.id, want.id);
      }
    }
    G.aiTowerCd = (mineN < wantTowers) ? (ai.gold < 90 ? 1.2 : 2.5) : (6 + Math.random() * 5);
  }
  var reserve = (mineN < wantTowers) ? 230 : 0;
  if (G.aiCd <= 0 && ai.gold > reserve){
    G.aiCd = 1.4 + Math.random() * 1.6;
    var cnt = [0,0,0,0,0], i;
    for (i=0;i<G.u.length;i++) if (G.u[i].team === 0) cnt[G.u[i].type]++;
    var want2 = 0;
    if ((cnt[3] >= 2 || cnt[4] >= 1) && ai.tech[0] >= 1) want2 = 2;
    else if (cnt[1] >= 3 && ai.tech[0] >= 2) want2 = 3;
    else want2 = [0,0,1,1,2,3][(Math.random()*6)|0];
    if (G.t > 110 && ai.gold > 700 && ai.tech[0] >= 3 && Math.random() < 0.35) want2 = 4;
    while (want2 > 0 && ai.tech[0] < UNITS[want2].tech) want2--;
    cmdUnit(1, want2);
  }
}

/* ====================== KROK ====================== */
function step(dt){
  if (G.over){ G.t += dt; stepProjectiles(dt); stepFx(dt); return; }
  G.t += dt;
  for (var i=0;i<4;i++){
    var p = G.p[i];
    if (i < G.players || (MODE === 'ai' && i === 1)) p.gold += incomeOf(p) * dt;
  }
  stepUnits(dt);
  stepTowers(dt);
  stepProjectiles(dt);
  stepFx(dt);
  if (MODE === 'ai') aiTurn(dt);
}
function stepFx(dt){
  var i;
  for (i = G.fx.length - 1; i >= 0; i--){
    G.fx[i].t += dt;
    if (G.fx[i].t >= G.fx[i].life) G.fx.splice(i, 1);
  }
  for (i = G.dmgN.length - 1; i >= 0; i--){
    G.dmgN[i].t += dt; G.dmgN[i].y -= 26 * dt;
    if (G.dmgN[i].t >= 0.8) G.dmgN.splice(i, 1);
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
            g:[], inc:[], th:[], u:[], pr:[], tw:[], fx:[], dn:[] };
  for (var i=0;i<4;i++){ o.g.push(R(G.p[i].gold)); o.inc.push(G.p[i].inc); o.th.push(G.p[i].tech.slice()); }
  for (i=0;i<G.u.length;i++){
    var u = G.u[i];
    o.u.push([R(u.x), R(u.y), u.team, u.type, R(u.hp), u.max, R(u.walk),
              u.slow>0?1:0, u.hitT>0?1:0, u.atk>0?1:0, u.face]);
  }
  for (i=0;i<G.proj.length;i++){
    var p = G.proj[i];
    o.pr.push([R(p.x), R(p.y), p.k, +p.ang.toFixed(2), p.col]);
  }
  for (var k in G.towers){
    var tw = G.towers[k];
    o.tw.push([tw.slot, tw.t, tw.lv, tw.side, tw.flash>0?1:0]);
  }
  for (i=0;i<G.fx.length;i++){
    var f = G.fx[i];
    o.fx.push([R(f.x), R(f.y), +f.t.toFixed(2), f.life, f.k, f.col||'', f.r||0, f.team||0, f.type||0]);
  }
  for (i=0;i<G.dmgN.length;i++) o.dn.push([R(G.dmgN[i].x), R(G.dmgN[i].y), G.dmgN[i].v, +G.dmgN[i].t.toFixed(2)]);
  return o;
}
function applyState(s){
  if (!G) G = newGame(s.players);
  G.hp = s.hp; G.over = s.over; G.winner = s.win; G.t = s.tm; G.players = s.players;
  for (var i=0;i<4;i++){ G.p[i].gold = s.g[i]; G.p[i].inc = s.inc[i]; G.p[i].tech = s.th[i]; }
  G.u = s.u.map(function(a){
    return { x:a[0], y:a[1], team:a[2], type:a[3], hp:a[4], max:a[5], walk:a[6],
             slow:a[7]?1:0, hitT:a[8]?1:0, atk:a[9]?1:0, face:a[10] };
  });
  G.proj = s.pr.map(function(a){ return { x:a[0], y:a[1], k:a[2], ang:a[3], col:a[4] }; });
  G.towers = {};
  for (i=0;i<s.tw.length;i++){
    var a = s.tw[i];
    G.towers[a[0]] = { slot:a[0], t:a[1], lv:a[2], side:a[3], owner:a[3], flash:a[4]?0.1:0 };
  }
  G.fx = s.fx.map(function(a){
    return { x:a[0], y:a[1], t:a[2], life:a[3], k:a[4], col:a[5], r:a[6], team:a[7], type:a[8] };
  });
  G.dmgN = s.dn.map(function(a){ return { x:a[0], y:a[1], v:a[2], t:a[3] }; });
}
function order(c){
  if (MODE === 'client'){ if (hostConn && hostConn.open){ try { hostConn.send({ t:'c', c:c }); } catch(e){} } }
  else applyCmd(myIndex, c);
}

/* ====================== STEROWANIE ====================== */
var sel = { tower:-1, techOpen:false, hover:null };
var mouse = { x:0, y:0, overSlot:-1 };

function canvasPoint(ev){
  var r = cv.getBoundingClientRect();
  return { x:(ev.clientX - r.left) * (cv.width / r.width),
           y:(ev.clientY - r.top) * (cv.height / r.height) };
}
function slotAt(x, y){
  for (var i=0;i<SLOTS.length;i++){
    var s = SLOTS[i];
    if (Math.abs(x - s.x) <= 30 && Math.abs(y - s.y) <= 30) return s.id;
  }
  return -1;
}
cv.addEventListener('mousemove', function(ev){
  var p = canvasPoint(ev); mouse.x = p.x; mouse.y = p.y;
  mouse.overSlot = p.y < FH ? slotAt(p.x, p.y) : -1;
  sel.hover = hitUi(p.x, p.y);
});
cv.addEventListener('contextmenu', function(e){ e.preventDefault(); });
cv.addEventListener('mousedown', function(ev){
  if (!G || !MODE) return;
  var p = canvasPoint(ev);
  if (sel.techOpen){
    var node = techNodeAt(p.x, p.y);
    if (node) order({ k:'h', b:node.b });
    else if (!insideTechPanel(p.x, p.y)) sel.techOpen = false;
    return;
  }
  if (p.y < FH){
    var id = slotAt(p.x, p.y);
    if (id < 0) return;
    if (SLOTS[id].side !== G.p[myIndex].team) return;
    if (G.towers[id]){
      if (ev.button === 2 || ev.shiftKey) order({ k:'s', slot:id });
      else order({ k:'g', slot:id });
    } else if (sel.tower >= 0) order({ k:'t', slot:id, type:sel.tower });
    return;
  }
  uiClick(p.x, p.y, ev.shiftKey);
});
window.addEventListener('keydown', function(e){
  if (!G || !MODE) return;
  var k = e.code;
  if (k === 'KeyT'){ sel.techOpen = !sel.techOpen; return; }
  if (k === 'Escape'){ if (sel.techOpen) sel.techOpen = false; else sel.tower = -1; return; }
  if (k === 'KeyI'){ order({ k:'i' }); return; }
  var ui = ['Digit1','Digit2','Digit3','Digit4','Digit5'].indexOf(k);
  if (ui >= 0){ order({ k:'u', type:ui }); return; }
  var ti = ['KeyQ','KeyW','KeyE','KeyR'].indexOf(k);
  if (ti >= 0){ sel.tower = sel.tower === ti ? -1 : ti; return; }
});

/* układ dolnego paska */
var BAR = { y:FH, unitX:296, towX:836, cardW:100, cardH:88, cardY:FH+34 };
function uiButtons(){
  var out = [], i;
  for (i=0;i<UNITS.length;i++) out.push({ kind:'u', i:i, x:BAR.unitX + i*106, y:BAR.cardY, w:BAR.cardW, h:BAR.cardH });
  for (i=0;i<TOWERS.length;i++) out.push({ kind:'t', i:i, x:BAR.towX + i*106, y:BAR.cardY, w:BAR.cardW, h:BAR.cardH });
  out.push({ kind:'inc',  x:30, y:FH+82, w:230, h:46 });
  out.push({ kind:'tech', x:30, y:FH+136, w:230, h:46 });
  return out;
}
var BTN = uiButtons();
function hitUi(x, y){
  for (var i=0;i<BTN.length;i++){
    var b = BTN[i];
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
  }
  return null;
}
function uiClick(x, y, shift){
  var b = hitUi(x, y);
  if (!b) return;
  if (b.kind === 'u') order({ k:'u', type:b.i });
  else if (b.kind === 't') sel.tower = sel.tower === b.i ? -1 : b.i;
  else if (b.kind === 'inc') order({ k:'i' });
  else if (b.kind === 'tech') sel.techOpen = !sel.techOpen;
}

/* panel drzewka */
var TP = { x:160, y:48, w:960, h:450 };
function insideTechPanel(x, y){ return x >= TP.x && x <= TP.x+TP.w && y >= TP.y && y <= TP.y+TP.h; }
function techNodeRect(b, lv){
  var colW = TP.w / 4;
  return { x: TP.x + b*colW + 26, y: TP.y + 112 + lv*104, w: colW - 52, h: 88 };
}
function techNodeAt(x, y){
  for (var b=0;b<4;b++){
    for (var lv=0; lv<3; lv++){
      var r = techNodeRect(b, lv);
      if (x >= r.x && x <= r.x+r.w && y >= r.y && y <= r.y+r.h){
        if (G.p[myIndex].tech[b] === lv) return { b:b, lv:lv };
        return null;
      }
    }
  }
  return null;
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
var PREFIX = 'dwazamki-v2-';
var wantPlayers = 2;
function hostStart(n){
  wantPlayers = n;
  var code = randCode();
  show('hostView'); $('roomCode').textContent = code;
  $('lobbyInfo').textContent = n === 2 ? 'Czekam na 1 gracza…' : 'Czekam na 3 graczy…';
  setStatus('Łączę z brokerem…');
  peer = new Peer(PREFIX + code, { debug:1 });
  peer.on('open', function(){ setStatus('Kod gotowy. Podaj go reszcie.'); });
  peer.on('error', function(err){ setStatus('Błąd: ' + err.type); });
  peer.on('connection', function(c){
    if (conns.length >= wantPlayers - 1){ try { c.close(); } catch(e){} return; }
    conns.push(c);
    var slot = conns.length;
    c.on('open', function(){
      try { c.send({ t:'hello', idx:slot, players:wantPlayers }); } catch(e){}
      $('lobbyInfo').textContent = 'Podłączonych: ' + (conns.length + 1) + '/' + wantPlayers;
      if (conns.length === wantPlayers - 1){ MODE='host'; myIndex=0; G=newGame(wantPlayers); hideMenu(); }
    });
    c.on('data', function(d){
      if (d && d.t === 'c' && G) applyCmd(conns.indexOf(c) + 1, d.c);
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
      if (d.t === 'hello'){ MODE='client'; myIndex=d.idx; G=newGame(d.players); hideMenu(); }
      else if (d.t === 's') applyState(d);
    });
    hostConn.on('close', function(){ location.reload(); });
    setTimeout(function(){ if (MODE !== 'client') setStatus('Brak odpowiedzi — sprawdź kod.'); }, 9000);
  });
  peer.on('error', function(err){ setStatus('Błąd połączenia: ' + err.type); });
};
$('bAI').onclick = function(){ MODE='ai'; myIndex=0; G=newGame(2); hideMenu(); };

/* ====================== GRAFIKA — PODSTAWY ====================== */
var TEAM = [
  { main:'#4a8fe0', dark:'#245a9c', light:'#8cc0f5' },
  { main:'#d9553f', dark:'#9a2f1f', light:'#f59a85' }
];
var SKIN = '#d9a877', SKIN_D = '#b07f52';
var STEEL = '#b9c2cf', STEEL_D = '#7a8697';
var WOOD = '#8a6239', WOOD_D = '#5e411f';
var STONE = '#8d8f96', STONE_D = '#63656c', STONE_L = '#a9abb2';

function seeded(n){ var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
function rr(x, y, w, h, r, col){
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(x+r, y); ctx.arcTo(x+w, y, x+w, y+h, r); ctx.arcTo(x+w, y+h, x, y+h, r);
  ctx.arcTo(x, y+h, x, y, r); ctx.arcTo(x, y, x+w, y, r); ctx.closePath(); ctx.fill();
}
function shadow(x, y, w, h){
  ctx.fillStyle = 'rgba(0,0,0,.26)';
  ctx.beginPath(); ctx.ellipse(x, y, w, h, 0, 0, 6.2832); ctx.fill();
}

/* ====================== TEREN ====================== */
var DECOR = null;
/* przybliżona odległość punktu od trasy */
function distToPath(x, y){
  var best = 1e9;
  for (var i=0;i<PATH.length;i+=2){
    var dx = PATH[i][0] - x, dy = PATH[i][1] - y;
    var d = dx*dx + dy*dy;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}
function makeDecor(){
  var out = [], i;
  for (i=0;i<90;i++){
    var x = seeded(i*3+1) * FW, y = seeded(i*7+5) * FH;
    var nearLane = distToPath(x, y) < 82;
    var nearSlot = SLOTS.some(function(s){ return Math.abs(s.x-x) < 48 && Math.abs(s.y-y) < 48; });
    var nearCastle = x < CASTLE.lx + CASTLE.w + 24 || x > CASTLE.rx - 24;
    if (nearLane || nearSlot || nearCastle) continue;
    out.push({ x:x, y:y, k: seeded(i*11+3) < 0.62 ? 'tree' : 'rock', s: 0.75 + seeded(i*13+9) * 0.6 });
  }
  return out;
}
function drawTree(x, y, s){
  shadow(x, y + 2, 11*s, 4*s);
  ctx.fillStyle = WOOD_D; ctx.fillRect(x - 2*s, y - 12*s, 4*s, 13*s);
  ctx.fillStyle = '#2f5d2c';
  ctx.beginPath(); ctx.ellipse(x, y - 20*s, 13*s, 14*s, 0, 0, 6.2832); ctx.fill();
  ctx.fillStyle = '#3d7a37';
  ctx.beginPath(); ctx.ellipse(x - 3*s, y - 23*s, 9*s, 9*s, 0, 0, 6.2832); ctx.fill();
  ctx.fillStyle = '#4e9444';
  ctx.beginPath(); ctx.ellipse(x - 5*s, y - 26*s, 5*s, 5*s, 0, 0, 6.2832); ctx.fill();
}
function drawRock(x, y, s){
  shadow(x, y + 1, 12*s, 4*s);
  ctx.fillStyle = STONE_D;
  ctx.beginPath(); ctx.ellipse(x, y - 4*s, 11*s, 8*s, 0, 0, 6.2832); ctx.fill();
  ctx.fillStyle = STONE;
  ctx.beginPath(); ctx.ellipse(x - 2*s, y - 6*s, 7*s, 5*s, 0, 0, 6.2832); ctx.fill();
}
function drawTerrain(){
  var g = ctx.createLinearGradient(0, 0, 0, FH);
  g.addColorStop(0, '#3e6b39'); g.addColorStop(0.5, '#47793f'); g.addColorStop(1, '#3a6436');
  ctx.fillStyle = g; ctx.fillRect(0, 0, FW, FH);

  /* kępki trawy */
  ctx.fillStyle = 'rgba(255,255,255,.05)';
  for (var i=0;i<260;i++){
    var x = seeded(i*5+2) * FW, y = seeded(i*9+4) * FH;
    ctx.fillRect(x, y, 3, 2);
  }
  /* kręta droga */
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  function tracePath(){
    ctx.beginPath();
    ctx.moveTo(PATH[0][0], PATH[0][1]);
    for (var i=1;i<PATH.length;i++) ctx.lineTo(PATH[i][0], PATH[i][1]);
  }
  tracePath(); ctx.strokeStyle = 'rgba(28,38,22,.45)'; ctx.lineWidth = 112; ctx.stroke();
  tracePath(); ctx.strokeStyle = '#6a5739'; ctx.lineWidth = 104; ctx.stroke();
  tracePath(); ctx.strokeStyle = '#7a6544'; ctx.lineWidth = 92;  ctx.stroke();
  tracePath(); ctx.strokeStyle = 'rgba(140,118,80,.35)'; ctx.lineWidth = 42; ctx.stroke();
  /* kamyki na drodze */
  for (var s2=0; s2<150; s2++){
    var sp3 = seeded(s2*17+5) * PATH_LEN;
    var so = (seeded(s2*23+11) - 0.5) * 92;
    var pp = pathXY(sp3, so);
    ctx.fillStyle = seeded(s2*29+7) < 0.5 ? 'rgba(0,0,0,.14)' : 'rgba(255,255,255,.08)';
    ctx.fillRect(pp.x, pp.y, 4, 3);
  }
  /* kamienne obrzeże */
  for (var e2=0; e2<78; e2++){
    var ep = (e2 / 78) * PATH_LEN;
    for (var sgn=-1; sgn<=1; sgn+=2){
      var q = pathXY(ep, sgn * 54);
      ctx.fillStyle = 'rgba(90,96,88,.5)';
      ctx.beginPath(); ctx.ellipse(q.x, q.y, 5, 3.4, 0, 0, 6.2832); ctx.fill();
    }
  }
  if (!DECOR) DECOR = makeDecor();
  for (i=0;i<DECOR.length;i++){
    var d = DECOR[i];
    if (d.k === 'tree') drawTree(d.x, d.y, d.s); else drawRock(d.x, d.y, d.s);
  }
  /* znacznik połowy trasy */
  var hp2 = pathXY(PATH_LEN * 0.5, 0);
  for (var sgn2=-1; sgn2<=1; sgn2+=2){
    var q2 = pathXY(PATH_LEN * 0.5, sgn2 * 56);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(q2.x - 3, q2.y - 2, 7, 28);
    ctx.fillStyle = WOOD; ctx.fillRect(q2.x - 4, q2.y - 6, 7, 28);
    ctx.fillStyle = WOOD_D; ctx.fillRect(q2.x - 4, q2.y - 6, 7, 5);
  }
  ctx.save();
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 2;
  ctx.beginPath();
  var a3 = pathXY(PATH_LEN*0.5, -52), b3 = pathXY(PATH_LEN*0.5, 52);
  ctx.moveTo(a3.x, a3.y); ctx.lineTo(b3.x, b3.y); ctx.stroke();
  ctx.restore();
  /* winieta */
  var vg = ctx.createRadialGradient(MID, FH/2, FH*0.35, MID, FH/2, FH*0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.38)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, FW, FH);
}

/* ====================== ZAMEK ====================== */
function drawCastle(team){
  var x = team === 0 ? CASTLE.lx : CASTLE.rx, y = CASTLE.y, w = CASTLE.w, h = CASTLE.h;
  var T = TEAM[team], frac = Math.max(0, G.hp[team] / CASTLE_HP);
  shadow(x + w/2, y + h + 6, w*0.62, 12);

  /* baszty boczne */
  for (var b=0;b<2;b++){
    var bx = x + (b ? w - 24 : 0), by = y - 26;
    rr(bx, by, 24, h + 26, 3, STONE_D);
    rr(bx + 2, by + 2, 20, h + 22, 3, STONE);
    for (var c=0;c<3;c++) ctx.fillStyle = STONE_D, ctx.fillRect(bx + 2 + c*8, by - 8, 6, 10);
    /* dach */
    ctx.fillStyle = T.dark;
    ctx.beginPath(); ctx.moveTo(bx - 4, by - 8); ctx.lineTo(bx + 12, by - 34);
    ctx.lineTo(bx + 28, by - 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = T.main;
    ctx.beginPath(); ctx.moveTo(bx - 1, by - 10); ctx.lineTo(bx + 12, by - 31);
    ctx.lineTo(bx + 18, by - 10); ctx.closePath(); ctx.fill();
  }
  /* mur główny */
  rr(x + 18, y, w - 36, h, 3, STONE_D);
  rr(x + 20, y + 2, w - 40, h - 4, 3, STONE);
  for (var r2=0; r2 < Math.floor((h-8)/16); r2++){
    for (var c2=0; c2<3; c2++){
      var off = (r2 % 2) ? 9 : 0;
      ctx.fillStyle = (r2 + c2) % 2 ? STONE_L : STONE;
      ctx.fillRect(x + 22 + off + c2*18, y + 5 + r2*16, 16, 13);
    }
  }
  /* blanki */
  for (var k2=0;k2<3;k2++){
    ctx.fillStyle = STONE_D; ctx.fillRect(x + 20 + k2*20, y - 10, 14, 12);
    ctx.fillStyle = STONE;   ctx.fillRect(x + 22 + k2*20, y - 8, 10, 10);
  }
  /* brama od strony pola */
  var gx = team === 0 ? x + w - 30 : x + 12;
  ctx.fillStyle = '#2a2018';
  ctx.beginPath();
  ctx.moveTo(gx, y + h - 6); ctx.lineTo(gx, y + h - 46);
  ctx.arc(gx + 9, y + h - 46, 9, Math.PI, 0); ctx.lineTo(gx + 18, y + h - 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = WOOD_D;
  for (var gb=0; gb<3; gb++) ctx.fillRect(gx + 2 + gb*6, y + h - 42, 4, 36);

  /* chorągiew */
  var fx2 = x + w/2, fy = y - 46;
  ctx.fillStyle = WOOD_D; ctx.fillRect(fx2 - 1, fy, 3, 48);
  var wave = Math.sin(G.t * 3) * 4;
  ctx.fillStyle = T.main;
  ctx.beginPath(); ctx.moveTo(fx2 + 2, fy + 2);
  ctx.quadraticCurveTo(fx2 + 20, fy + 8 + wave, fx2 + 34, fy + 4);
  ctx.lineTo(fx2 + 34, fy + 22); ctx.quadraticCurveTo(fx2 + 20, fy + 26 + wave, fx2 + 2, fy + 20);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = T.light; ctx.fillRect(fx2 + 8, fy + 8, 7, 7);

  /* pęknięcia przy utracie życia */
  if (frac < 0.66){
    ctx.strokeStyle = 'rgba(20,16,12,.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + 30, y + 20); ctx.lineTo(x + 44, y + 70); ctx.lineTo(x + 34, y + 110); ctx.stroke();
  }
  if (frac < 0.33){
    ctx.strokeStyle = 'rgba(20,16,12,.6)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x + 62, y + 6); ctx.lineTo(x + 52, y + 64); ctx.lineTo(x + 68, y + 130); ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x + 20, y + h - 40, w - 40, 34);
  }
  /* pasek życia */
  var bw = w + 16, bx2 = x - 8, by2 = y + h + 14;
  rr(bx2 - 2, by2 - 2, bw + 4, 14, 3, 'rgba(0,0,0,.55)');
  rr(bx2, by2, bw * frac, 10, 2, frac > 0.3 ? T.main : '#e05545');
  ctx.fillStyle = '#fff'; ctx.font = 'bold 11px ui-sans-serif, system-ui';
  ctx.textAlign = 'center';
  ctx.fillText(Math.max(0, Math.round(G.hp[team])), x + w/2, by2 + 9);
  ctx.textAlign = 'left';
}

/* ====================== JEDNOSTKI ====================== */
function unitFlip(u){ return u.face || (u.team === 0 ? 1 : -1); }

function drawSoldierBase(T, legPhase, bodyW, bodyH){
  /* nogi */
  var sw = Math.sin(legPhase) * 3;
  ctx.fillStyle = '#4a3a2a';
  ctx.fillRect(-5, -6, 4, 7 + sw);
  ctx.fillRect(1, -6, 4, 7 - sw);
  /* tułów */
  ctx.fillStyle = T.dark;
  ctx.fillRect(-bodyW/2, -6 - bodyH, bodyW, bodyH);
  ctx.fillStyle = T.main;
  ctx.fillRect(-bodyW/2 + 1, -5 - bodyH, bodyW - 2, bodyH - 2);
  /* pas */
  ctx.fillStyle = '#4a3a2a'; ctx.fillRect(-bodyW/2, -8, bodyW, 3);
}
function drawHead(helmetCol){
  ctx.fillStyle = SKIN_D;
  ctx.beginPath(); ctx.arc(0, -22, 5.2, 0, 6.2832); ctx.fill();
  ctx.fillStyle = SKIN;
  ctx.beginPath(); ctx.arc(-0.6, -22.6, 4.4, 0, 6.2832); ctx.fill();
  if (helmetCol){
    ctx.fillStyle = helmetCol;
    ctx.beginPath(); ctx.arc(0, -23.4, 5.4, Math.PI, 0); ctx.fill();
    ctx.fillRect(-5.4, -24, 10.8, 2.4);
  }
}
function drawUnit(u){
  var T = TEAM[u.team], f = unitFlip(u);
  var legPhase = u.walk * 0.33;
  var swing = u.atk > 0 ? (1 - u.atk / 0.3) : 0;
  shadow(u.x, u.y + 3, u.type === 4 ? 25 : (u.type === 3 ? 21 : 13), u.type === 4 ? 8 : 5);

  ctx.save();
  ctx.translate(u.x, u.y);
  ctx.scale(f * 1.28, 1.28);

  if (u.type === 0){                                   /* piechur */
    drawSoldierBase(T, legPhase, 13, 14);
    drawHead(STEEL);
    ctx.fillStyle = STEEL_D; ctx.fillRect(4, -20 - swing*4, 3, 14);   /* miecz */
    ctx.fillStyle = STEEL;   ctx.fillRect(4.5, -19 - swing*4, 2, 12);
    ctx.fillStyle = T.light;                                           /* tarcza */
    ctx.beginPath(); ctx.ellipse(-7, -14, 5, 7, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = T.dark;
    ctx.beginPath(); ctx.ellipse(-7, -14, 2.4, 3.4, 0, 0, 6.2832); ctx.fill();
  } else if (u.type === 1){                            /* łucznik */
    drawSoldierBase(T, legPhase, 11, 13);
    drawHead(null);
    ctx.fillStyle = '#3f6b3a';                                         /* kaptur */
    ctx.beginPath(); ctx.arc(0, -23, 5.6, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = WOOD; ctx.lineWidth = 2;                         /* łuk */
    ctx.beginPath(); ctx.arc(6, -15, 8, -1.1, 1.1); ctx.stroke();
    ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(10, -22); ctx.lineTo(4 + swing*3, -15); ctx.lineTo(10, -8); ctx.stroke();
    ctx.fillStyle = WOOD_D; ctx.fillRect(-9, -20, 3, 9);               /* kołczan */
  } else if (u.type === 2){                            /* włócznik */
    drawSoldierBase(T, legPhase, 13, 15);
    drawHead(STEEL);
    ctx.strokeStyle = WOOD; ctx.lineWidth = 2.4;                       /* włócznia */
    ctx.beginPath(); ctx.moveTo(-3, -4); ctx.lineTo(16 + swing*7, -24); ctx.stroke();
    ctx.fillStyle = STEEL;
    ctx.beginPath(); ctx.moveTo(16 + swing*7, -24); ctx.lineTo(22 + swing*7, -29);
    ctx.lineTo(18 + swing*7, -21); ctx.closePath(); ctx.fill();
    ctx.fillStyle = T.light;
    ctx.beginPath(); ctx.moveTo(-10, -20); ctx.lineTo(-4, -18); ctx.lineTo(-4, -8);
    ctx.lineTo(-10, -5); ctx.closePath(); ctx.fill();
  } else if (u.type === 3){                            /* jeździec */
    var gal = Math.sin(u.walk * 0.4) * 2;
    ctx.fillStyle = '#5a4030';                                         /* nogi konia */
    ctx.fillRect(-10, -8, 3.5, 9 + gal); ctx.fillRect(6, -8, 3.5, 9 - gal);
    ctx.fillRect(-4, -8, 3, 9 - gal);    ctx.fillRect(2, -8, 3, 9 + gal);
    ctx.fillStyle = '#6b4a35';                                         /* tułów konia */
    ctx.beginPath(); ctx.ellipse(-1, -14, 12, 7, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#7d5840';
    ctx.beginPath(); ctx.ellipse(8, -19, 5, 4.5, 0.4, 0, 6.2832); ctx.fill();  /* łeb */
    ctx.fillStyle = '#3a291c'; ctx.fillRect(-13, -20, 4, 9);                   /* ogon */
    ctx.fillStyle = T.dark;                                                    /* czaprak */
    ctx.fillRect(-9, -17, 11, 7);
    /* jeździec */
    ctx.fillStyle = T.main; ctx.fillRect(-5, -31, 10, 13);
    ctx.fillStyle = T.dark; ctx.fillRect(-5, -31, 10, 3);
    ctx.save(); ctx.translate(0, -8); drawHead(STEEL); ctx.restore();
    ctx.strokeStyle = WOOD; ctx.lineWidth = 2.6;                               /* kopia */
    ctx.beginPath(); ctx.moveTo(-6, -24); ctx.lineTo(20 + swing*6, -20); ctx.stroke();
    ctx.fillStyle = STEEL;
    ctx.beginPath(); ctx.moveTo(20 + swing*6, -20); ctx.lineTo(27 + swing*6, -19);
    ctx.lineTo(20 + swing*6, -17); ctx.closePath(); ctx.fill();
  } else {                                             /* taran */
    var roll = (u.walk * 0.2) % 6.2832;
    ctx.fillStyle = WOOD_D;                                            /* rama */
    ctx.fillRect(-20, -26, 40, 6);
    ctx.fillStyle = WOOD; ctx.fillRect(-18, -24, 36, 3);
    ctx.fillStyle = '#6b5436';                                         /* belka */
    ctx.beginPath(); ctx.ellipse(2, -14, 19, 6.5, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#7d6342';
    ctx.beginPath(); ctx.ellipse(0, -16, 17, 4.5, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = STEEL_D;                                           /* okucie */
    ctx.beginPath(); ctx.ellipse(19 + swing*5, -15, 5, 6.5, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = STEEL;
    ctx.beginPath(); ctx.ellipse(18 + swing*5, -16, 3.4, 4.6, 0, 0, 6.2832); ctx.fill();
    for (var wI=0; wI<2; wI++){                                        /* koła */
      var wx = -13 + wI*24;
      ctx.fillStyle = WOOD_D;
      ctx.beginPath(); ctx.arc(wx, -5, 7, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = WOOD; ctx.lineWidth = 2;
      ctx.beginPath();
      for (var sp2=0; sp2<3; sp2++){
        var a2 = roll + sp2 * 2.094;
        ctx.moveTo(wx, -5); ctx.lineTo(wx + Math.cos(a2)*6, -5 + Math.sin(a2)*6);
      }
      ctx.stroke();
    }
    ctx.fillStyle = T.main; ctx.fillRect(-24, -24, 7, 12);             /* popychacz */
    ctx.fillStyle = T.dark; ctx.fillRect(-24, -24, 7, 3);
  }

  if (u.hitT > 0){
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    ctx.fillRect(-28, -40, 56, 48);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();

  if (u.slow > 0){
    ctx.strokeStyle = 'rgba(127,199,232,.85)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(u.x, u.y - 2, 19, 10, 0, 0, 6.2832); ctx.stroke();
  }
  if (u.hp < u.max){
    var w = u.type === 4 ? 44 : 30, top = u.type === 4 ? -44 : (u.type === 3 ? -50 : -42);
    ctx.fillStyle = 'rgba(0,0,0,.62)'; ctx.fillRect(u.x - w/2 - 1, u.y + top - 1, w + 2, 6);
    ctx.fillStyle = u.hp / u.max > 0.35 ? '#7ddc7d' : '#e05545';
    ctx.fillRect(u.x - w/2, u.y + top, w * (u.hp / u.max), 4);
  }
}

/* ====================== WIEŻE ====================== */
function drawTowerSlot(s, mine){
  var hot = mouse.overSlot === s.id && mine && sel.tower >= 0;
  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = hot ? '#ffd87a' : (mine ? 'rgba(255,255,255,.3)' : 'rgba(255,255,255,.1)');
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(s.x, s.y + 6, 26, 14, 0, 0, 6.2832); ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  if (mine){
    ctx.fillStyle = hot ? 'rgba(255,216,122,.18)' : 'rgba(255,255,255,.06)';
    ctx.beginPath(); ctx.ellipse(s.x, s.y + 6, 24, 12, 0, 0, 6.2832); ctx.fill();
  }
  if (hot){
    var d = TOWERS[sel.tower];
    ctx.strokeStyle = 'rgba(255,216,122,.4)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(s.x, s.y, d.rng, 0, 6.2832); ctx.stroke();
  }
}
function drawTower(tw){
  var s = SLOTS[tw.slot], d = TOWERS[tw.t], T = TEAM[tw.side];
  var rec = tw.flash > 0 ? (tw.flash / 0.16) * 3 : 0;
  shadow(s.x, s.y + 8, 24, 9);
  /* podstawa */
  rr(s.x - 20, s.y - 6, 40, 20, 4, STONE_D);
  rr(s.x - 18, s.y - 8, 36, 18, 4, STONE);
  for (var i=0;i<3;i++){ ctx.fillStyle = i % 2 ? STONE_L : STONE; ctx.fillRect(s.x - 16 + i*11, s.y - 5, 9, 6); }
  /* trzon */
  rr(s.x - 13, s.y - 30, 26, 26, 3, STONE_D);
  rr(s.x - 11, s.y - 29, 22, 24, 3, STONE);
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(s.x - 11, s.y - 18, 22, 2);

  ctx.save();
  ctx.translate(s.x, s.y - 30 + rec);
  if (tw.t === 0){                     /* łucznia */
    ctx.fillStyle = WOOD_D; ctx.fillRect(-14, -8, 28, 5);
    ctx.fillStyle = WOOD;   ctx.fillRect(-12, -9, 24, 4);
    ctx.fillStyle = T.main; ctx.fillRect(-4, -20, 8, 12);
    ctx.fillStyle = SKIN;   ctx.beginPath(); ctx.arc(0, -23, 4, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = WOOD_D; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(8, -15, 7, -1.1, 1.1); ctx.stroke();
  } else if (tw.t === 1){              /* balista */
    ctx.fillStyle = WOOD_D; ctx.fillRect(-15, -10, 30, 6);
    ctx.strokeStyle = WOOD; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-13, -20); ctx.lineTo(13, -20); ctx.stroke();
    ctx.strokeStyle = '#d8d0b8'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-13, -20); ctx.lineTo(0, -14 + rec*2); ctx.lineTo(13, -20); ctx.stroke();
    ctx.fillStyle = STEEL_D; ctx.fillRect(-2, -26, 4, 14);
  } else if (tw.t === 2){              /* ogień */
    ctx.fillStyle = STONE_D; ctx.fillRect(-10, -12, 20, 8);
    ctx.fillStyle = '#3a2a1a'; ctx.fillRect(-8, -16, 16, 6);
    var fl = Math.sin(G.t * 9) * 3;
    ctx.fillStyle = '#e2795a';
    ctx.beginPath(); ctx.ellipse(0, -22 - fl*0.3, 8, 10 + fl, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#ffb45a';
    ctx.beginPath(); ctx.ellipse(0, -21 - fl*0.3, 5, 7 + fl*0.7, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.ellipse(0, -20, 2.4, 4, 0, 0, 6.2832); ctx.fill();
  } else {                             /* mróz */
    ctx.fillStyle = STONE_D; ctx.fillRect(-9, -12, 18, 8);
    var gl = 0.6 + Math.sin(G.t * 3) * 0.2;
    ctx.fillStyle = 'rgba(127,199,232,' + gl.toFixed(2) + ')';
    ctx.beginPath(); ctx.arc(0, -22, 13, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#9fe0f5';
    ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(7, -22); ctx.lineTo(0, -12);
    ctx.lineTo(-7, -22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8faff';
    ctx.beginPath(); ctx.moveTo(0, -31); ctx.lineTo(4, -22); ctx.lineTo(0, -15);
    ctx.lineTo(-4, -22); ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  /* proporczyk z poziomem */
  ctx.fillStyle = WOOD_D; ctx.fillRect(s.x + 12, s.y - 44, 2, 18);
  ctx.fillStyle = T.main;
  ctx.beginPath(); ctx.moveTo(s.x + 14, s.y - 44); ctx.lineTo(s.x + 28, s.y - 40);
  ctx.lineTo(s.x + 14, s.y - 36); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 9px ui-sans-serif, system-ui';
  ctx.textAlign = 'left'; ctx.fillText(String(tw.lv), s.x + 16, s.y - 38);
}

/* ====================== POCISKI I EFEKTY ====================== */
function drawProjectiles(){
  for (var i=0;i<G.proj.length;i++){
    var p = G.proj[i];
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang || 0);
    if (p.k === 'arrow'){
      ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(7, 0); ctx.stroke();
      ctx.fillStyle = STEEL;
      ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(2, -2.6); ctx.lineTo(2, 2.6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#c8b89a'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(-6, -3); ctx.moveTo(-9, 0); ctx.lineTo(-6, 3); ctx.stroke();
    } else if (p.k === 'bolt' || p.k === 'spear'){
      ctx.fillStyle = WOOD_D; ctx.fillRect(-12, -2, 20, 4);
      ctx.fillStyle = STEEL;
      ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(0, -4); ctx.lineTo(0, 4); ctx.closePath(); ctx.fill();
    } else if (p.k === 'fire'){
      ctx.fillStyle = 'rgba(226,121,90,.45)';
      ctx.beginPath(); ctx.arc(0, 0, 10, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#ffb45a';
      ctx.beginPath(); ctx.arc(0, 0, 6, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath(); ctx.arc(0, 0, 3, 0, 6.2832); ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(127,199,232,.4)';
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#cdeeff';
      ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(0, -5); ctx.lineTo(-6, 0); ctx.lineTo(0, 5);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
}
function drawFx(){
  for (var i=0;i<G.fx.length;i++){
    var f = G.fx[i], k = f.t / f.life;
    if (f.k === 'spark'){
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = f.col || '#ffe9a8'; ctx.lineWidth = 2;
      for (var a=0;a<5;a++){
        var ang = a * 1.2566 + k * 2, r0 = 3 + k * 10;
        ctx.beginPath();
        ctx.moveTo(f.x + Math.cos(ang)*r0, f.y + Math.sin(ang)*r0);
        ctx.lineTo(f.x + Math.cos(ang)*(r0+4), f.y + Math.sin(ang)*(r0+4));
        ctx.stroke();
      }
    } else if (f.k === 'blast'){
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = f.col || '#fff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(f.x, f.y, (f.r || 30) * (0.3 + k), 0, 6.2832); ctx.stroke();
      ctx.fillStyle = f.col || '#fff'; ctx.globalAlpha = (1 - k) * 0.25;
      ctx.beginPath(); ctx.arc(f.x, f.y, (f.r || 30) * (0.3 + k), 0, 6.2832); ctx.fill();
    } else if (f.k === 'die'){
      ctx.globalAlpha = 1 - k;
      ctx.fillStyle = 'rgba(70,60,50,.8)';
      for (var pI=0; pI<6; pI++){
        var pa = pI * 1.047, pr = k * 18;
        ctx.beginPath();
        ctx.arc(f.x + Math.cos(pa)*pr, f.y - 6 + Math.sin(pa)*pr*0.6 - k*8, 4 * (1-k), 0, 6.2832);
        ctx.fill();
      }
      ctx.fillStyle = TEAM[f.team || 0].dark;
      ctx.fillRect(f.x - 4 + k*10, f.y - 2 + k*4, 7, 3);
    }
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  for (i=0;i<G.dmgN.length;i++){
    var dn = G.dmgN[i];
    ctx.globalAlpha = Math.max(0, 1 - dn.t / 0.8);
    ctx.fillStyle = '#1a1208'; ctx.font = 'bold 13px ui-sans-serif, system-ui';
    ctx.fillText(dn.v, dn.x + 1, dn.y + 1);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(dn.v, dn.x, dn.y);
  }
  ctx.globalAlpha = 1; ctx.textAlign = 'left';
}

/* ====================== IKONY DO UI ====================== */
function iconUnit(type, x, y, s){
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  var T = TEAM[G.p[myIndex] ? G.p[myIndex].team : 0];
  if (type === 0){
    ctx.fillStyle = T.main; ctx.fillRect(-5, -8, 10, 11);
    ctx.fillStyle = STEEL; ctx.fillRect(6, -12, 2.5, 13);
    ctx.fillStyle = T.light; ctx.beginPath(); ctx.ellipse(-7, -3, 4, 5.5, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = SKIN; ctx.beginPath(); ctx.arc(0, -12, 4, 0, 6.2832); ctx.fill();
    ctx.fillStyle = STEEL; ctx.beginPath(); ctx.arc(0, -13, 4.2, Math.PI, 0); ctx.fill();
  } else if (type === 1){
    ctx.fillStyle = T.main; ctx.fillRect(-4, -8, 9, 11);
    ctx.fillStyle = SKIN; ctx.beginPath(); ctx.arc(0, -12, 4, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#3f6b3a'; ctx.beginPath(); ctx.arc(0, -13, 4.4, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = WOOD; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(7, -4, 7, -1.1, 1.1); ctx.stroke();
  } else if (type === 2){
    ctx.fillStyle = T.main; ctx.fillRect(-5, -8, 10, 11);
    ctx.fillStyle = SKIN; ctx.beginPath(); ctx.arc(0, -12, 4, 0, 6.2832); ctx.fill();
    ctx.fillStyle = STEEL; ctx.beginPath(); ctx.arc(0, -13, 4.2, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = WOOD; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-2, 4); ctx.lineTo(10, -14); ctx.stroke();
    ctx.fillStyle = STEEL; ctx.beginPath(); ctx.moveTo(10, -14); ctx.lineTo(14, -18);
    ctx.lineTo(12, -11); ctx.closePath(); ctx.fill();
  } else if (type === 3){
    ctx.fillStyle = '#6b4a35'; ctx.beginPath(); ctx.ellipse(-1, -2, 10, 5.5, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#7d5840'; ctx.beginPath(); ctx.ellipse(7, -7, 4, 3.6, 0.4, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#5a4030'; ctx.fillRect(-7, 3, 3, 6); ctx.fillRect(4, 3, 3, 6);
    ctx.fillStyle = T.main; ctx.fillRect(-4, -16, 8, 10);
    ctx.fillStyle = SKIN; ctx.beginPath(); ctx.arc(0, -19, 3.6, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = WOOD; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-5, -12); ctx.lineTo(14, -9); ctx.stroke();
  } else {
    ctx.fillStyle = WOOD_D; ctx.fillRect(-14, -14, 28, 4);
    ctx.fillStyle = '#6b5436'; ctx.beginPath(); ctx.ellipse(0, -4, 14, 5, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = STEEL; ctx.beginPath(); ctx.ellipse(13, -4, 4, 5, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = WOOD_D;
    ctx.beginPath(); ctx.arc(-8, 5, 5, 0, 6.2832); ctx.fill();
    ctx.beginPath(); ctx.arc(8, 5, 5, 0, 6.2832); ctx.fill();
  }
  ctx.restore();
}
function iconTower(type, x, y, s){
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = STONE_D; ctx.fillRect(-11, 2, 22, 8);
  ctx.fillStyle = STONE; ctx.fillRect(-8, -8, 16, 11);
  if (type === 0){
    ctx.fillStyle = WOOD; ctx.fillRect(-9, -11, 18, 3);
    ctx.strokeStyle = WOOD_D; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(4, -17, 6, -1.1, 1.1); ctx.stroke();
    ctx.fillStyle = SKIN; ctx.beginPath(); ctx.arc(-2, -18, 3.4, 0, 6.2832); ctx.fill();
  } else if (type === 1){
    ctx.strokeStyle = WOOD; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-11, -17); ctx.lineTo(11, -17); ctx.stroke();
    ctx.strokeStyle = '#d8d0b8'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-11, -17); ctx.lineTo(0, -12); ctx.lineTo(11, -17); ctx.stroke();
    ctx.fillStyle = STEEL_D; ctx.fillRect(-2, -22, 4, 12);
  } else if (type === 2){
    ctx.fillStyle = '#3a2a1a'; ctx.fillRect(-7, -12, 14, 5);
    ctx.fillStyle = '#e2795a'; ctx.beginPath(); ctx.ellipse(0, -18, 7, 8, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#ffb45a'; ctx.beginPath(); ctx.ellipse(0, -17, 4, 5.5, 0, 0, 6.2832); ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(127,199,232,.55)'; ctx.beginPath(); ctx.arc(0, -16, 11, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#9fe0f5';
    ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(6, -16); ctx.lineTo(0, -7); ctx.lineTo(-6, -16);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
function iconTech(branch, x, y, s){
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  var c = TECH[branch].col;
  if (branch === 0){                                  /* koszary */
    ctx.fillStyle = WOOD_D; ctx.fillRect(-12, -6, 24, 14);
    ctx.fillStyle = WOOD; ctx.fillRect(-10, -4, 20, 11);
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-14, -6); ctx.lineTo(0, -16); ctx.lineTo(14, -6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2a2018'; ctx.fillRect(-3, 0, 6, 8);
  } else if (branch === 1){                           /* kuźnia */
    ctx.fillStyle = STONE_D; ctx.fillRect(-12, 2, 24, 7);
    ctx.fillStyle = STEEL_D; ctx.fillRect(-9, -4, 10, 7);
    ctx.fillStyle = WOOD; ctx.fillRect(-1, -6, 12, 3);
    ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(-4, -10, 6, 5, 0, 0, 6.2832); ctx.fill();
  } else if (branch === 2){                           /* warsztat */
    ctx.fillStyle = WOOD_D; ctx.fillRect(-13, -2, 26, 11);
    ctx.strokeStyle = c; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-10, -8); ctx.lineTo(10, -8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-10, -8); ctx.lineTo(0, -3); ctx.lineTo(10, -8); ctx.stroke();
    ctx.fillStyle = STEEL; ctx.fillRect(-2, -14, 4, 9);
  } else {                                            /* targ */
    ctx.fillStyle = WOOD_D; ctx.fillRect(-12, -2, 24, 10);
    for (var i=0;i<3;i++){
      ctx.fillStyle = i % 2 ? c : '#f2f2f2';
      ctx.fillRect(-13 + i*9, -10, 9, 8);
    }
    ctx.fillStyle = '#f0cf7a'; ctx.beginPath(); ctx.arc(0, 4, 4, 0, 6.2832); ctx.fill();
  }
  ctx.restore();
}

/* ====================== DOLNY PASEK ====================== */
function card(b, title, cost, locked, selected, canBuy, lockTxt){
  var bg = locked ? '#1a1f2b' : (selected ? '#3a4a66' : (canBuy ? '#28344a' : '#1e2534'));
  rr(b.x, b.y, b.w, b.h, 9, '#0c1018');
  rr(b.x + 1, b.y + 1, b.w - 2, b.h - 2, 8, bg);
  if (selected){ ctx.strokeStyle = '#ffd87a'; ctx.lineWidth = 2; ctx.strokeRect(b.x+1, b.y+1, b.w-2, b.h-2); }
  if (sel.hover === b && !locked){ ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(b.x+1, b.y+1, b.w-2, b.h-2); }
  ctx.textAlign = 'center';
  ctx.fillStyle = locked ? '#5b667c' : '#e8edf7';
  ctx.font = 'bold 12px ui-sans-serif, system-ui';
  ctx.fillText(title, b.x + b.w/2, b.y + 15);
  if (locked){
    ctx.fillStyle = '#7b879c'; ctx.font = '10px ui-sans-serif, system-ui';
    ctx.fillText(lockTxt, b.x + b.w/2, b.y + b.h - 10);
  } else {
    ctx.fillStyle = canBuy ? '#f0cf7a' : '#6f7a90';
    ctx.font = 'bold 12px ui-sans-serif, system-ui';
    ctx.fillText(cost + ' zł', b.x + b.w/2, b.y + b.h - 9);
  }
  ctx.textAlign = 'left';
}
function drawBar(){
  var me = G.p[myIndex];
  ctx.fillStyle = '#121725'; ctx.fillRect(0, FH, FW, UIH);
  ctx.fillStyle = '#2a3447'; ctx.fillRect(0, FH, FW, 3);

  /* złoto */
  ctx.fillStyle = '#f0cf7a';
  ctx.beginPath(); ctx.arc(46, FH + 20, 11, 0, 6.2832); ctx.fill();
  ctx.fillStyle = '#c7a347';
  ctx.beginPath(); ctx.arc(46, FH + 20, 7, 0, 6.2832); ctx.fill();
  ctx.fillStyle = '#f0cf7a'; ctx.font = 'bold 25px ui-sans-serif, system-ui';
  ctx.fillText(Math.floor(me.gold), 66, FH + 29);
  ctx.fillStyle = '#8591ab'; ctx.font = '12px ui-sans-serif, system-ui';
  ctx.fillText('+' + incomeOf(me) + '/s', 170, FH + 29);

  var i, b;
  for (i=0;i<BTN.length;i++){
    b = BTN[i];
    if (b.kind === 'u'){
      var d = UNITS[b.i], lock = me.tech[0] < d.tech;
      var c = unitCostFor(me, b.i);
      card(b, d.name, c, lock, false, me.gold >= c, 'Koszary ' + d.tech);
      if (!lock) iconUnit(b.i, b.x + b.w/2, b.y + 54, 1.05);
      ctx.fillStyle = '#5b667c'; ctx.font = '10px ui-sans-serif, system-ui';
      ctx.textAlign = 'right'; ctx.fillText(d.key, b.x + b.w - 7, b.y + 15); ctx.textAlign = 'left';
    } else if (b.kind === 't'){
      var td = TOWERS[b.i], lock2 = me.tech[2] < td.tech;
      card(b, td.name, td.cost, lock2, sel.tower === b.i, me.gold >= td.cost, 'Warsztat ' + td.tech);
      if (!lock2) iconTower(b.i, b.x + b.w/2, b.y + 56, 1.05);
      ctx.fillStyle = '#5b667c'; ctx.font = '10px ui-sans-serif, system-ui';
      ctx.textAlign = 'right'; ctx.fillText(td.key, b.x + b.w - 7, b.y + 15); ctx.textAlign = 'left';
    } else if (b.kind === 'inc'){
      var full = me.inc >= INC_MAX, cc = incCost(me.inc);
      rr(b.x, b.y, b.w, b.h, 8, full ? '#1a1f2b' : (me.gold >= cc ? '#28344a' : '#1e2534'));
      ctx.fillStyle = full ? '#5b667c' : '#cfd6e4'; ctx.font = 'bold 13px ui-sans-serif, system-ui';
      ctx.fillText(full ? 'Dochód maksymalny' : 'Dochód +' + INC_STEP + '/s', b.x + 12, b.y + 19);
      ctx.fillStyle = full ? '#4a5466' : '#f0cf7a'; ctx.font = '12px ui-sans-serif, system-ui';
      ctx.fillText(full ? '—' : cc + ' zł   [I]', b.x + 12, b.y + 36);
      /* pasek poziomów */
      for (var q=0;q<INC_MAX;q++){
        ctx.fillStyle = q < me.inc ? '#f0cf7a' : '#39455c';
        ctx.fillRect(b.x + 150 + q*9, b.y + 28, 6, 8);
      }
    } else if (b.kind === 'tech'){
      rr(b.x, b.y, b.w, b.h, 8, sel.techOpen ? '#3a4a66' : '#28344a');
      ctx.strokeStyle = '#ffd87a'; ctx.lineWidth = 1.5; ctx.strokeRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = '#ffd87a'; ctx.font = 'bold 14px ui-sans-serif, system-ui';
      ctx.fillText('Drzewko ulepszeń', b.x + 12, b.y + 20);
      ctx.fillStyle = '#9fb0cc'; ctx.font = '11px ui-sans-serif, system-ui';
      ctx.fillText('[T]   ' + me.tech.join(' / '), b.x + 12, b.y + 36);
    }
  }
  ctx.fillStyle = '#5b667c'; ctx.font = '11px ui-sans-serif, system-ui';
  ctx.fillText('klik w pole przy trasie = wieża    ·    klik w swoją wieżę = ulepszenie    ·    Shift / prawy przycisk = sprzedaż    ·    [T] drzewko',
               BAR.unitX, FH + 142);
  var T = TEAM[me.team];
  ctx.fillStyle = T.main; ctx.font = 'bold 12px ui-sans-serif, system-ui';
  ctx.fillText('Twoja strona: ' + (me.team === 0 ? 'LEWA' : 'PRAWA') +
               (G.players > 2 ? '   ·   gracz ' + (myIndex+1) : ''), BAR.unitX, FH + 164);
}

/* ====================== PANEL DRZEWKA ====================== */
function drawTechPanel(){
  var me = G.p[myIndex];
  ctx.fillStyle = 'rgba(6,8,14,.72)'; ctx.fillRect(0, 0, FW, FH);
  rr(TP.x - 3, TP.y - 3, TP.w + 6, TP.h + 6, 14, '#0a0d15');
  rr(TP.x, TP.y, TP.w, TP.h, 12, '#161c2a');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd87a'; ctx.font = 'bold 22px ui-sans-serif, system-ui';
  ctx.fillText('DRZEWKO ULEPSZEŃ', TP.x + TP.w/2, TP.y + 34);
  ctx.fillStyle = '#8591ab'; ctx.font = '12px ui-sans-serif, system-ui';
  ctx.fillText('każdy poziom wymaga poprzedniego   ·   [T] lub Esc zamyka', TP.x + TP.w/2, TP.y + 54);

  var colW = TP.w / 4;
  for (var b=0;b<4;b++){
    var br = TECH[b], lv = me.tech[b];
    var cx = TP.x + b*colW + colW/2;
    iconTech(b, cx - 54, TP.y + 80, 0.9);
    ctx.fillStyle = br.col; ctx.font = 'bold 16px ui-sans-serif, system-ui';
    ctx.textAlign = 'left';
    ctx.fillText(br.name, cx - 34, TP.y + 85);
    ctx.fillStyle = '#6f7a90'; ctx.font = '11px ui-sans-serif, system-ui';
    ctx.fillText('poziom ' + lv + ' / 3', cx - 34, TP.y + 99);
    ctx.textAlign = 'center';

    for (var l=0;l<3;l++){
      var r = techNodeRect(b, l);
      var bought = lv > l, avail = lv === l, cost = br.cost[l];
      var afford = me.gold >= cost;
      /* linia łącząca */
      if (l > 0){
        ctx.strokeStyle = bought ? br.col : '#2a3346'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(r.x + r.w/2, r.y - 16); ctx.lineTo(r.x + r.w/2, r.y); ctx.stroke();
      }
      rr(r.x, r.y, r.w, r.h, 9, '#0c1018');
      rr(r.x + 1, r.y + 1, r.w - 2, r.h - 2, 8,
         bought ? '#243a2c' : (avail ? (afford ? '#28344a' : '#1e2534') : '#161b26'));
      if (bought){ ctx.strokeStyle = br.col; ctx.lineWidth = 2; ctx.strokeRect(r.x+1, r.y+1, r.w-2, r.h-2); }
      if (avail && afford){ ctx.strokeStyle = '#ffd87a'; ctx.lineWidth = 2; ctx.strokeRect(r.x+1, r.y+1, r.w-2, r.h-2); }

      ctx.fillStyle = bought ? '#9fe0a0' : (avail ? '#e8edf7' : '#4f5a6e');
      ctx.font = 'bold 12px ui-sans-serif, system-ui';
      ctx.fillText('Poziom ' + (l+1), r.x + r.w/2, r.y + 19);
      ctx.fillStyle = bought ? '#7fb98a' : (avail ? '#aab6cc' : '#454f61');
      ctx.font = '11px ui-sans-serif, system-ui';
      wrapText(br.desc[l], r.x + r.w/2, r.y + 38, r.w - 16, 13);
      if (bought){
        ctx.fillStyle = '#9fe0a0'; ctx.font = 'bold 11px ui-sans-serif, system-ui';
        ctx.fillText('KUPIONE', r.x + r.w/2, r.y + r.h - 9);
      } else {
        ctx.fillStyle = avail ? (afford ? '#f0cf7a' : '#6f7a90') : '#3d4556';
        ctx.font = 'bold 12px ui-sans-serif, system-ui';
        ctx.fillText(cost + ' zł', r.x + r.w/2, r.y + r.h - 9);
      }
    }
  }
  ctx.textAlign = 'left';
}
function wrapText(txt, cx, y, maxW, lh){
  var words = txt.split(' '), line = '', lines = [];
  for (var i=0;i<words.length;i++){
    var t = line ? line + ' ' + words[i] : words[i];
    if (ctx.measureText(t).width > maxW && line){ lines.push(line); line = words[i]; }
    else line = t;
  }
  if (line) lines.push(line);
  for (i=0;i<lines.length && i<3;i++) ctx.fillText(lines[i], cx, y + i*lh);
}

/* ====================== SKŁADANIE SCENY ====================== */
function drawTopBar(){
  var m = Math.floor(G.t / 60), s = ('0' + Math.floor(G.t % 60)).slice(-2);
  rr(MID - 44, 8, 88, 26, 8, 'rgba(8,10,16,.55)');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#cfd6e4'; ctx.font = 'bold 15px ui-sans-serif, system-ui';
  ctx.fillText(m + ':' + s, MID, 26);
  ctx.textAlign = 'left';
}
function drawEnd(){
  if (!G.over) return;
  ctx.fillStyle = 'rgba(6,8,14,.88)'; ctx.fillRect(0, 0, FW, FH);
  var mine = G.p[myIndex] ? G.p[myIndex].team : 0, win = G.winner === mine;
  ctx.textAlign = 'center';
  ctx.fillStyle = win ? '#9fe0a0' : '#e05545';
  ctx.font = 'bold 58px ui-sans-serif, system-ui';
  ctx.fillText(win ? 'ZWYCIĘSTWO' : 'PORAŻKA', MID, FH/2 - 14);
  ctx.fillStyle = '#cfd6e4'; ctx.font = '18px ui-sans-serif, system-ui';
  ctx.fillText('Zamek ' + (G.winner === 0 ? 'prawy' : 'lewy') + ' padł po ' +
               Math.floor(G.t/60) + ' min ' + Math.floor(G.t%60) + ' s', MID, FH/2 + 26);
  ctx.fillStyle = '#8591ab'; ctx.font = '15px ui-sans-serif, system-ui';
  ctx.fillText(MODE === 'client' ? 'Nową partię zaczyna host (F5)' : 'Odśwież stronę (F5), żeby zagrać jeszcze raz', MID, FH/2 + 56);
  ctx.textAlign = 'left';
}
function draw(){
  ctx.fillStyle = '#070910'; ctx.fillRect(0, 0, cv.width, cv.height);
  if (!G) return;
  drawTerrain();

  var myTeam = G.p[myIndex] ? G.p[myIndex].team : 0;
  var i;
  for (i=0;i<SLOTS.length;i++) if (!G.towers[SLOTS[i].id]) drawTowerSlot(SLOTS[i], SLOTS[i].side === myTeam);

  drawCastle(0); drawCastle(1);

  /* sortowanie po y, żeby bliżsi zasłaniali dalszych */
  var order2 = [];
  for (i=0;i<G.u.length;i++) order2.push({ y:G.u[i].y, f:G.u[i], kind:'u' });
  for (var k in G.towers) order2.push({ y:SLOTS[G.towers[k].slot].y, f:G.towers[k], kind:'t' });
  order2.sort(function(a, b){ return a.y - b.y; });
  for (i=0;i<order2.length;i++){
    if (order2[i].kind === 'u') drawUnit(order2[i].f); else drawTower(order2[i].f);
  }

  drawProjectiles();
  drawFx();
  drawTopBar();
  drawEnd();
  drawBar();
  if (sel.techOpen) drawTechPanel();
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
    G.t += dt;
    stepFx(dt);
  }
  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.__war = { get G(){ return G; }, set G(v){ G = v; },
                 set MODE(v){ MODE = v; }, get MODE(){ return MODE; },
                 newGame:newGame, applyCmd:applyCmd, step:step, SLOTS:SLOTS,
                 UNITS:UNITS, TOWERS:TOWERS, TECH:TECH, spawnUnit:spawnUnit,
                 sel:sel };
})();
