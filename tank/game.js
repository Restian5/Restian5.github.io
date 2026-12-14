/* Tank Brigade — gra czołgowa w stylu klasycznych strzelanek arcade.
   Plansze, grafika i kod własnego projektu.                           */
(function(){
"use strict";

/* ====================== STAŁE ====================== */
var CELL = 24, GW = 26, GH = 26;
var FW = CELL * GW, FH = CELL * GH;       /* 624 x 624 */
var PANEL = 128;
var TANK = 48, BUL = 8, SNAP = 8;

var EMPTY=0, BRICK=1, STEEL=2, WATER=3, TREE=4, ICE=5, BASE=6, DEAD=7;

var STAGES = 35;
var PER_STAGE = 20;
var BONUS_INDEX = [3, 10, 17];

/* typy wrogów: prędkość, szybkość pocisku, hp, punkty, nazwa */
var ETYPE = [
  { sp:58,  bs:260, hp:1, pts:100, name:'lekki'  },
  { sp:108, bs:260, hp:1, pts:200, name:'szybki' },
  { sp:62,  bs:420, hp:1, pts:300, name:'działo' },
  { sp:56,  bs:260, hp:4, pts:400, name:'ciężki' }
];
/* bonusy */
var P_HELM=0, P_FREEZE=1, P_SHOVEL=2, P_STAR=3, P_BOMB=4, P_LIFE=5;
var PNAME = ['hełm','stop','łopata','gwiazda','granat','czołg'];

var cv = document.getElementById('cv');
var ctx = cv.getContext('2d');
ctx.imageSmoothingEnabled = false;

var MODE = null, conn = null, peer = null, myIndex = 0;
var G = null;

/* ====================== SIATKA ====================== */
function idx(cx, cy){ return cy * GW + cx; }
function inGrid(cx, cy){ return cx >= 0 && cy >= 0 && cx < GW && cy < GH; }
function tileAt(cx, cy){ return inGrid(cx, cy) ? G.tiles[idx(cx, cy)] : STEEL; }
function setTile(cx, cy, v){
  if (!inGrid(cx, cy)) return;
  G.tiles[idx(cx, cy)] = v;
  G.tev.push([cx, cy, v]);
}

var BASE_CX = 12, BASE_CY = 24;              /* baza: 2x2 kafle */
function stampBase(ringType){
  var x, y;
  for (y = BASE_CY; y < BASE_CY + 2; y++)
    for (x = BASE_CX; x < BASE_CX + 2; x++)
      G.tiles[idx(x, y)] = G.baseDead ? DEAD : BASE;
  var ring = [[11,23],[12,23],[13,23],[14,23],[11,24],[14,24],[11,25],[14,25]];
  for (var i=0;i<ring.length;i++) G.tiles[idx(ring[i][0], ring[i][1])] = ringType;
}

var SPAWN_P = [[8, 24], [16, 24]];
var SPAWN_E = [[0, 0], [12, 0], [24, 0]];

function loadStage(n){
  var L = window.LEVELS, base = ((n - 1) % STAGES) * 13;
  G.tiles = new Uint8Array(GW * GH);
  var map = { '.':EMPTY, 'B':BRICK, 'S':STEEL, 'W':WATER, 'T':TREE, 'I':ICE };
  for (var by=0; by<13; by++){
    var row = L[base + by];
    for (var bx=0; bx<13; bx++){
      var t = map[row.charAt(bx)] || EMPTY;
      if (!t) continue;
      for (var dy=0; dy<2; dy++)
        for (var dx=0; dx<2; dx++)
          G.tiles[idx(bx*2+dx, by*2+dy)] = t;
    }
  }
  /* miejsca startowe zawsze wolne */
  var clear = SPAWN_P.concat(SPAWN_E);
  for (var i=0;i<clear.length;i++)
    for (var y=0;y<2;y++)
      for (var x=0;x<2;x++)
        G.tiles[idx(Math.min(GW-1, clear[i][0]+x), Math.min(GH-1, clear[i][1]+y))] = EMPTY;
  G.baseDead = false;
  stampBase(BRICK);
  G.tev.length = 0;
}

/* czy prostokąt w pikselach koliduje z kaflem blokującym czołgi */
function solidForTank(t){ return t === BRICK || t === STEEL || t === WATER || t === BASE || t === DEAD; }
function rectHitsTiles(x, y, w, h, test){
  var c0 = Math.floor(x / CELL), c1 = Math.floor((x + w - 1) / CELL);
  var r0 = Math.floor(y / CELL), r1 = Math.floor((y + h - 1) / CELL);
  for (var r=r0; r<=r1; r++)
    for (var c=c0; c<=c1; c++)
      if (test(tileAt(c, r))) return true;
  return false;
}
function onIce(tk){
  var cx = Math.floor((tk.x + TANK/2) / CELL), cy = Math.floor((tk.y + TANK/2) / CELL);
  return tileAt(cx, cy) === ICE;
}

/* ====================== STAN ====================== */
function mkPlayer(i){
  return { kind:'p', i:i, x:SPAWN_P[i][0]*CELL, y:SPAWN_P[i][1]*CELL, dir:0,
           star:0, lives:3, shield:3, cd:0, alive:true, respawn:0,
           moving:false, tread:0, score:0, slide:0, sdir:0 };
}
function newGame(stage){
  var g = { tiles:new Uint8Array(GW*GH), tev:[], p:[mkPlayer(0), mkPlayer(1)],
            e:[], b:[], fx:[], pw:null, pwT:0,
            stage:stage||1, left:PER_STAGE, spawned:0, spawnCd:0, spawnSlot:0,
            freeze:0, shovel:0, baseDead:false,
            state:'intro', stateT:1.8, over:false, t:0, flash:0 };
  return g;
}
function stageComp(n){
  /* skład fali rośnie z numerem etapu */
  var out = [], i, hard = Math.min(0.55, 0.04 * n);
  for (i=0;i<PER_STAGE;i++){
    var r = Math.random();
    if (r < hard * 0.5) out.push(3);
    else if (r < hard) out.push(2);
    else if (r < hard + 0.25) out.push(1);
    else out.push(0);
  }
  return out;
}
function maxOnField(){ return G.stage >= 26 ? 6 : (G.stage >= 11 ? 5 : 4); }

function startStage(n){
  G = newGame(n);
  loadStage(n);
  G.queue = stageComp(n);
  G.state = 'intro'; G.stateT = 1.8;
}
function keepPlayers(oldP){
  for (var i=0;i<2;i++){
    G.p[i].lives = oldP[i].lives;
    G.p[i].score = oldP[i].score;
    G.p[i].star  = Math.min(oldP[i].star, 1);
  }
}

/* ====================== CZOŁGI ====================== */
var DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];

function tankRect(tk){ return { x:tk.x, y:tk.y, w:TANK, h:TANK }; }
function tanksOverlap(a, b){
  return a.x < b.x + TANK && a.x + TANK > b.x && a.y < b.y + TANK && a.y + TANK > b.y;
}
function allTanks(){
  var out = [], i;
  for (i=0;i<2;i++) if (G.p[i].alive) out.push(G.p[i]);
  for (i=0;i<G.e.length;i++) out.push(G.e[i]);
  return out;
}
function blocked(tk, nx, ny){
  if (nx < 0 || ny < 0 || nx + TANK > FW || ny + TANK > FH) return true;
  if (rectHitsTiles(nx, ny, TANK, TANK, solidForTank)) return true;
  var all = allTanks();
  for (var i=0;i<all.length;i++){
    var o = all[i];
    if (o === tk) continue;
    if (nx < o.x + TANK && nx + TANK > o.x && ny < o.y + TANK && ny + TANK > o.y) return true;
  }
  return false;
}
function moveTank(tk, dir, dist){
  if (tk.dir !== dir){
    tk.dir = dir;
    /* wyrównanie do siatki ułatwia wjazd w korytarz */
    if (dir === 0 || dir === 2) tk.x = Math.round(tk.x / SNAP) * SNAP;
    else                        tk.y = Math.round(tk.y / SNAP) * SNAP;
  }
  var step = Math.max(1, Math.ceil(dist));
  var moved = 0;
  while (moved < dist){
    var s = Math.min(1, dist - moved);
    var nx = tk.x + DX[dir] * s, ny = tk.y + DY[dir] * s;
    if (blocked(tk, nx, ny)) return moved > 0;
    tk.x = nx; tk.y = ny; moved += s;
  }
  return true;
}

function bulletSpeedFor(tk){
  if (tk.kind === 'p') return tk.star >= 1 ? 420 : 300;
  return ETYPE[tk.type].bs;
}
function maxBullets(tk){ return tk.kind === 'p' && tk.star >= 2 ? 2 : 1; }
function ownBullets(tk){
  var n = 0;
  for (var i=0;i<G.b.length;i++) if (G.b[i].src === tk) n++;
  return n;
}
function shoot(tk){
  if (tk.cd > 0 || ownBullets(tk) >= maxBullets(tk)) return;
  tk.cd = tk.kind === 'p' ? 0.22 : 0.5;
  var cx = tk.x + TANK/2 + DX[tk.dir] * (TANK/2), cy = tk.y + TANK/2 + DY[tk.dir] * (TANK/2);
  G.b.push({ x:cx - BUL/2, y:cy - BUL/2, dir:tk.dir, sp:bulletSpeedFor(tk),
             src:tk, friendly: tk.kind === 'p',
             steel: tk.kind === 'p' && tk.star >= 3 });
  if (tk.kind === 'p') sfx('shot');
}

/* ====================== POCISKI ====================== */
function breakWall(b, bx, by){
  /* niszczy kafle na szerokości pocisku powiększonej o pół kafla */
  var wide = 12;
  var x0, x1, y0, y1;
  if (b.dir === 0 || b.dir === 2){ x0 = bx - wide; x1 = bx + BUL + wide; y0 = by; y1 = by + BUL; }
  else                           { x0 = bx; x1 = bx + BUL; y0 = by - wide; y1 = by + BUL + wide; }
  var c0 = Math.floor(x0 / CELL), c1 = Math.floor((x1 - 1) / CELL);
  var r0 = Math.floor(y0 / CELL), r1 = Math.floor((y1 - 1) / CELL);
  var hit = false, any = false;
  for (var r=r0; r<=r1; r++){
    for (var c=c0; c<=c1; c++){
      var t = tileAt(c, r);
      if (t === BRICK){ setTile(c, r, EMPTY); hit = true; any = true; }
      else if (t === STEEL){ any = true; if (b.steel){ setTile(c, r, EMPTY); hit = true; } }
      else if (t === BASE){ killBase(); any = true; }
    }
  }
  return any;
}
function killBase(){
  if (G.baseDead) return;
  G.baseDead = true;
  for (var y=BASE_CY; y<BASE_CY+2; y++)
    for (var x=BASE_CX; x<BASE_CX+2; x++) setTile(x, y, DEAD);
  boom(BASE_CX*CELL + CELL, BASE_CY*CELL + CELL, 1);
  sfx('boom');
  G.state = 'gameover'; G.stateT = 4; G.over = true;
}
function boom(x, y, big){
  G.fx.push({ x:x, y:y, t:0, life: big ? 0.6 : 0.35, big: big ? 1 : 0 });
  G.ev = G.ev || [];
}
function stepBullets(dt){
  for (var i = G.b.length - 1; i >= 0; i--){
    var b = G.b[i], gone = false;
    var steps = Math.ceil(b.sp * dt / 4);
    var per = (b.sp * dt) / steps;
    for (var s=0; s<steps && !gone; s++){
      b.x += DX[b.dir] * per; b.y += DY[b.dir] * per;
      if (b.x < 0 || b.y < 0 || b.x + BUL > FW || b.y + BUL > FH){
        boom(b.x + BUL/2, b.y + BUL/2, 0); gone = true; break;
      }
      if (breakWall(b, b.x, b.y)){ boom(b.x + BUL/2, b.y + BUL/2, 0); gone = true; break; }
      /* trafienia czołgów */
      var all = allTanks();
      for (var k=0;k<all.length;k++){
        var tk = all[k];
        if (tk === b.src) continue;
        if (b.friendly && tk.kind === 'p') continue;          /* bez ognia do kolegi */
        if (!b.friendly && tk.kind !== 'p') continue;         /* wrogowie się nie ranią */
        if (b.x < tk.x + TANK && b.x + BUL > tk.x && b.y < tk.y + TANK && b.y + BUL > tk.y){
          hitTank(tk, b);
          gone = true; break;
        }
      }
      if (gone) break;
      /* pocisk kontra pocisk */
      for (var j = G.b.length - 1; j >= 0; j--){
        var o = G.b[j];
        if (o === b || o.friendly === b.friendly) continue;
        if (b.x < o.x + BUL && b.x + BUL > o.x && b.y < o.y + BUL && b.y + BUL > o.y){
          G.b.splice(j, 1);
          gone = true; break;
        }
      }
    }
    if (gone){ var at = G.b.indexOf(b); if (at >= 0) G.b.splice(at, 1); }
  }
}

/* ====================== TRAFIENIA ====================== */
function hitTank(tk, b){
  if (tk.kind === 'p'){
    if (tk.shield > 0) return;
    tk.alive = false; tk.respawn = 1.4;
    tk.lives--;
    tk.star = 0;
    boom(tk.x + TANK/2, tk.y + TANK/2, 1);
    sfx('boom');
    return;
  }
  if (tk.flash){                       /* czołg z bonusem */
    dropPower();
    tk.flash = 0;
  }
  tk.hp--;
  if (tk.hp > 0){ tk.hitT = 0.15; return; }
  var owner = b.src && b.src.kind === 'p' ? b.src : null;
  if (owner) owner.score += ETYPE[tk.type].pts;
  boom(tk.x + TANK/2, tk.y + TANK/2, 1);
  sfx('boom');
  var at = G.e.indexOf(tk);
  if (at >= 0) G.e.splice(at, 1);
  G.left--;
  if (G.left <= 0 && G.state === 'play'){ G.state = 'clear'; G.stateT = 2.6; }
}

/* ====================== BONUSY ====================== */
function dropPower(){
  var tries = 0, cx, cy;
  do {
    cx = 1 + ((Math.random() * (GW - 4)) | 0);
    cy = 1 + ((Math.random() * (GH - 6)) | 0);
    tries++;
  } while (tries < 40 && rectHitsTiles(cx*CELL, cy*CELL, CELL*2, CELL*2,
            function(t){ return t === STEEL || t === WATER || t === BASE; }));
  G.pw = { x:cx*CELL, y:cy*CELL, k:(Math.random()*6)|0 };
  G.pwT = 22;
}
function takePower(p){
  var k = G.pw.k;
  G.pw = null;
  p.score += 500;
  if (k === P_HELM)  p.shield = 10;
  else if (k === P_FREEZE) G.freeze = 9;
  else if (k === P_SHOVEL){ G.shovel = 16; stampBase(STEEL); pushBaseTiles(STEEL); }
  else if (k === P_STAR)   p.star = Math.min(3, p.star + 1);
  else if (k === P_BOMB){
    for (var i = G.e.length - 1; i >= 0; i--){
      boom(G.e[i].x + TANK/2, G.e[i].y + TANK/2, 1);
      p.score += ETYPE[G.e[i].type].pts;
      G.e.splice(i, 1);
      G.left--;
    }
    if (G.left <= 0 && G.state === 'play'){ G.state = 'clear'; G.stateT = 2.6; }
  }
  else if (k === P_LIFE) p.lives++;
  G.flash = 0.25;
  sfx('power');
}
function pushBaseTiles(type){
  var ring = [[11,23],[12,23],[13,23],[14,23],[11,24],[14,24],[11,25],[14,25]];
  for (var i=0;i<ring.length;i++) G.tev.push([ring[i][0], ring[i][1], type]);
}

/* ====================== WROGOWIE ====================== */
function spawnEnemy(){
  if (G.spawned >= PER_STAGE || G.e.length >= maxOnField()) return;
  var slot = SPAWN_E[G.spawnSlot % 3];
  G.spawnSlot++;
  var px = slot[0]*CELL, py = slot[1]*CELL;
  var probe = { x:px, y:py };
  var all = allTanks();
  for (var i=0;i<all.length;i++) if (tanksOverlap(probe, all[i])) return;
  var type = G.queue[G.spawned];
  var e = { kind:'e', type:type, x:px, y:py, dir:2, hp:ETYPE[type].hp, hitT:0,
            cd:0.4 + Math.random(), think:0, tread:0, moving:true, born:1,
            flash: BONUS_INDEX.indexOf(G.spawned) >= 0 ? 1 : 0 };
  G.e.push(e);
  G.spawned++;
}
function enemyThink(e, dt){
  e.think -= dt;
  if (e.think > 0) return;
  e.think = 0.4 + Math.random() * 1.4;
  /* cel: baza albo najbliższy gracz */
  var tx = BASE_CX*CELL + CELL, ty = BASE_CY*CELL + CELL;
  var best = null, bd = 1e9;
  for (var i=0;i<2;i++){
    var p = G.p[i];
    if (!p.alive) continue;
    var d = Math.abs(p.x - e.x) + Math.abs(p.y - e.y);
    if (d < bd){ bd = d; best = p; }
  }
  if (best && Math.random() < 0.45){ tx = best.x + TANK/2; ty = best.y + TANK/2; }
  var ex = e.x + TANK/2, ey = e.y + TANK/2;
  var want;
  if (Math.random() < 0.25){
    want = (Math.random() * 4) | 0;                   /* losowy ruch */
  } else if (Math.abs(tx - ex) > Math.abs(ty - ey)){
    want = tx > ex ? 1 : 3;
  } else {
    want = ty > ey ? 2 : 0;
  }
  e.want = want;
}
function stepEnemies(dt){
  if (G.freeze > 0){ G.freeze -= dt; return; }
  for (var i=0;i<G.e.length;i++){
    var e = G.e[i], d = ETYPE[e.type];
    if (e.born > 0){ e.born -= dt; continue; }
    if (e.hitT > 0) e.hitT -= dt;
    enemyThink(e, dt);
    var dir = (e.want === undefined) ? e.dir : e.want;
    var dist = d.sp * dt;
    var ok = moveTank(e, dir, dist);
    if (!ok){
      /* zablokowany — spróbuj w bok */
      var alt = [(dir+1)%4, (dir+3)%4, (dir+2)%4];
      for (var k=0;k<alt.length;k++){
        if (moveTank(e, alt[k], dist)){ e.want = alt[k]; break; }
      }
      e.think = 0.1;
    }
    e.tread += dist;
    e.cd -= dt;
    if (e.cd <= 0){
      e.cd = 0.5 + Math.random() * 1.6;
      shoot(e);
    }
  }
}

/* ====================== GRACZE ====================== */
function stepPlayer(p, inp, dt){
  if (p.cd > 0) p.cd -= dt;
  if (p.shield > 0) p.shield -= dt;
  if (!p.alive){
    p.respawn -= dt;
    if (p.respawn <= 0 && p.lives > 0 && !G.over){
      var sp = SPAWN_P[p.i];
      p.x = sp[0]*CELL; p.y = sp[1]*CELL; p.dir = 0;
      p.alive = true; p.shield = 3; p.slide = 0;
    }
    return;
  }
  var dir = -1;
  if (inp.up) dir = 0; else if (inp.right) dir = 1;
  else if (inp.down) dir = 2; else if (inp.left) dir = 3;

  var speed = 96 + p.star * 6;
  p.moving = false;
  if (dir >= 0){
    moveTank(p, dir, speed * dt);
    p.moving = true;
    p.tread += speed * dt;
    if (onIce(p)){ p.slide = 0.45; p.sdir = dir; }
  } else if (p.slide > 0 && onIce(p)){
    p.slide -= dt;
    moveTank(p, p.sdir, speed * 0.75 * dt);
    p.moving = true; p.tread += speed * 0.5 * dt;
  } else {
    p.slide = 0;
  }
  if (inp.fire) shoot(p);

  if (G.pw && p.x < G.pw.x + CELL*2 && p.x + TANK > G.pw.x &&
      p.y < G.pw.y + CELL*2 && p.y + TANK > G.pw.y) takePower(p);
}

/* ====================== PĘTLA SYMULACJI ====================== */
function step(dt, in0, in1){
  G.t += dt;
  if (G.flash > 0) G.flash -= dt;
  for (var i = G.fx.length - 1; i >= 0; i--){
    G.fx[i].t += dt;
    if (G.fx[i].t >= G.fx[i].life) G.fx.splice(i, 1);
  }
  if (G.shovel > 0){
    G.shovel -= dt;
    if (G.shovel <= 0 && !G.baseDead){ stampBase(BRICK); pushBaseTiles(BRICK); }
  }
  if (G.pw){ G.pwT -= dt; if (G.pwT <= 0) G.pw = null; }

  if (G.state === 'intro'){
    G.stateT -= dt;
    if (G.stateT <= 0) G.state = 'play';
    return;
  }
  if (G.state === 'clear'){
    G.stateT -= dt;
    if (G.stateT <= 0){
      var old = [ { lives:G.p[0].lives, score:G.p[0].score, star:G.p[0].star },
                  { lives:G.p[1].lives, score:G.p[1].score, star:G.p[1].star } ];
      var next = G.stage + 1;
      startStage(next);
      keepPlayers(old);
    }
    return;
  }
  if (G.state === 'gameover'){
    G.stateT -= dt;
    stepBullets(dt);
    return;
  }

  stepPlayer(G.p[0], in0, dt);
  stepPlayer(G.p[1], in1, dt);
  stepEnemies(dt);
  stepBullets(dt);

  G.spawnCd -= dt;
  if (G.spawnCd <= 0){
    G.spawnCd = Math.max(1.1, 3.2 - G.stage * 0.05);
    spawnEnemy();
  }

  if (!G.over){
    var out = G.p[0].lives <= 0 && !G.p[0].alive && G.p[1].lives <= 0 && !G.p[1].alive;
    if (out){ G.state = 'gameover'; G.stateT = 4; G.over = true; }
  }
}

/* ====================== DŹWIĘK ====================== */
var AC = null;
function sfx(kind){
  if (MODE === 'client' && kind === 'shot') { /* i tak gramy lokalnie */ }
  try {
    if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
    var o = AC.createOscillator(), g = AC.createGain(), now = AC.currentTime;
    if (kind === 'shot'){ o.type='square'; o.frequency.setValueAtTime(420, now);
      o.frequency.exponentialRampToValueAtTime(120, now+0.08); g.gain.setValueAtTime(0.05, now);
      g.gain.exponentialRampToValueAtTime(0.001, now+0.09); o.connect(g); g.connect(AC.destination);
      o.start(now); o.stop(now+0.1); }
    else if (kind === 'boom'){ o.type='sawtooth'; o.frequency.setValueAtTime(180, now);
      o.frequency.exponentialRampToValueAtTime(40, now+0.3); g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.001, now+0.32); o.connect(g); g.connect(AC.destination);
      o.start(now); o.stop(now+0.33); }
    else if (kind === 'power'){ o.type='triangle'; o.frequency.setValueAtTime(520, now);
      o.frequency.setValueAtTime(780, now+0.08); o.frequency.setValueAtTime(1040, now+0.16);
      g.gain.setValueAtTime(0.07, now); g.gain.exponentialRampToValueAtTime(0.001, now+0.3);
      o.connect(g); g.connect(AC.destination); o.start(now); o.stop(now+0.31); }
  } catch(err){}
}

/* ====================== WEJŚCIE ====================== */
var keys = {};
window.addEventListener('keydown', function(e){
  keys[e.code] = true;
  if (['Space','Enter','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].indexOf(e.code) >= 0) e.preventDefault();
  if (e.code === 'KeyR' && G && G.over && MODE !== 'client'){
    var s = (MODE === 'local' || MODE === 'host') ? 1 : 1;
    startStage(s);
  }
});
window.addEventListener('keyup', function(e){ keys[e.code] = false; });

function inpWASD(){
  return { up:!!keys.KeyW, down:!!keys.KeyS, left:!!keys.KeyA, right:!!keys.KeyD, fire:!!keys.Space };
}
function inpArrows(){
  return { up:!!keys.ArrowUp, down:!!keys.ArrowDown, left:!!keys.ArrowLeft,
           right:!!keys.ArrowRight, fire:!!(keys.Enter || keys.ShiftRight) };
}
function inpBoth(){
  return { up:!!(keys.KeyW||keys.ArrowUp), down:!!(keys.KeyS||keys.ArrowDown),
           left:!!(keys.KeyA||keys.ArrowLeft), right:!!(keys.KeyD||keys.ArrowRight),
           fire:!!(keys.Space||keys.Enter) };
}
var NOINP = { up:false, down:false, left:false, right:false, fire:false };
var remoteInput = NOINP;

/* ====================== SIEĆ ====================== */
function send(o){ if (conn && conn.open){ try { conn.send(o); } catch(err){} } }
function R(v){ return Math.round(v); }

function packState(full){
  var o = { t:'s', st:G.stage, lf:G.left, sc:[G.p[0].score, G.p[1].score], state:G.state,
            sT:+G.stateT.toFixed(2), fz:G.freeze > 0 ? 1 : 0,
            p:[], e:[], b:[], fx:[], pw:null, tev:G.tev.slice() };
  for (var i=0;i<2;i++){
    var p = G.p[i];
    o.p.push([R(p.x), R(p.y), p.dir, p.star, p.lives, p.alive?1:0,
              p.shield > 0 ? 1 : 0, R(p.tread)]);
  }
  for (i=0;i<G.e.length;i++){
    var e = G.e[i];
    o.e.push([R(e.x), R(e.y), e.dir, e.type, e.hp, e.flash?1:0, R(e.tread), e.born>0?1:0]);
  }
  for (i=0;i<G.b.length;i++) o.b.push([R(G.b[i].x), R(G.b[i].y), G.b[i].dir]);
  for (i=0;i<G.fx.length;i++) o.fx.push([R(G.fx[i].x), R(G.fx[i].y), +G.fx[i].t.toFixed(2), G.fx[i].big, G.fx[i].life]);
  if (G.pw) o.pw = [G.pw.x, G.pw.y, G.pw.k];
  if (full) o.tiles = Array.prototype.slice.call(G.tiles);
  G.tev.length = 0;
  return o;
}
function applyState(s){
  if (!G) G = newGame(s.st);
  G.stage = s.st; G.left = s.lf; G.state = s.state; G.stateT = s.sT;
  G.freeze = s.fz ? 1 : 0;
  if (s.tiles) G.tiles = new Uint8Array(s.tiles);
  if (s.tev) for (var i=0;i<s.tev.length;i++){
    var tv = s.tev[i];
    if (inGrid(tv[0], tv[1])) G.tiles[idx(tv[0], tv[1])] = tv[2];
  }
  for (i=0;i<2;i++){
    var a = s.p[i], p = G.p[i];
    p.x=a[0]; p.y=a[1]; p.dir=a[2]; p.star=a[3]; p.lives=a[4];
    p.alive=!!a[5]; p.shield=a[6]?1:0; p.tread=a[7]; p.score=s.sc[i];
  }
  G.e = s.e.map(function(a){
    return { kind:'e', x:a[0], y:a[1], dir:a[2], type:a[3], hp:a[4],
             flash:a[5], tread:a[6], born:a[7] ? 1 : 0, hitT:0 };
  });
  G.b = s.b.map(function(a){ return { x:a[0], y:a[1], dir:a[2] }; });
  G.fx = s.fx.map(function(a){ return { x:a[0], y:a[1], t:a[2], big:a[3], life:a[4] }; });
  G.pw = s.pw ? { x:s.pw[0], y:s.pw[1], k:s.pw[2] } : null;
  G.over = (G.state === 'gameover');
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
var PREFIX = 'tankbrigade-v1-';
var needFull = false;

$('bHost').onclick = function(){
  var code = randCode();
  show('hostView'); $('roomCode').textContent = code;
  setStatus('Łączę z brokerem…');
  peer = new Peer(PREFIX + code, { debug:1 });
  peer.on('open', function(){ setStatus('Czekam na kolegę…'); });
  peer.on('error', function(err){ setStatus('Błąd: ' + err.type); });
  peer.on('connection', function(c){
    conn = c;
    conn.on('open', function(){ MODE='host'; myIndex=0; startStage(1); needFull=true; hideMenu(); });
    conn.on('data', function(d){ if (d && d.t === 'i') remoteInput = d; });
    conn.on('close', function(){ location.reload(); });
  });
};
$('bCopy').onclick = function(){
  var c = $('roomCode').textContent;
  if (navigator.clipboard) navigator.clipboard.writeText(c).then(
    function(){ setStatus('Skopiowano kod.'); }, function(){ setStatus('Przepisz kod ręcznie.'); });
};
$('bJoinView').onclick = function(){ show('joinView'); setStatus(''); $('codeIn').focus(); };
$('bBack1').onclick = $('bBack2').onclick = function(){
  if (peer){ try{ peer.destroy(); }catch(e){} peer = null; }
  show('home'); setStatus('');
};
$('codeIn').addEventListener('keydown', function(e){ if (e.key === 'Enter'){ e.preventDefault(); $('bJoin').click(); } });
$('bJoin').onclick = function(){
  var code = ($('codeIn').value || '').trim().toUpperCase();
  if (code.length !== 5){ setStatus('Kod ma 5 znaków.'); return; }
  setStatus('Łączę…');
  peer = new Peer(null, { debug:1 });
  peer.on('open', function(){
    conn = peer.connect(PREFIX + code, { reliable:false });
    conn.on('open', function(){ MODE='client'; myIndex=1; hideMenu(); });
    conn.on('data', function(d){ if (d && d.t === 's') applyState(d); });
    conn.on('close', function(){ location.reload(); });
    setTimeout(function(){ if (MODE !== 'client') setStatus('Brak odpowiedzi — sprawdź kod.'); }, 9000);
  });
  peer.on('error', function(err){ setStatus('Błąd połączenia: ' + err.type); });
};
$('bLocal').onclick = function(){ MODE='local'; myIndex=0; startStage(1); hideMenu(); };
$('bSolo').onclick  = function(){ MODE='solo';  myIndex=0; startStage(1); hideMenu();
                                  G.p[1].alive = false; G.p[1].lives = 0; G.p[1].respawn = 1e9; };

/* ====================== GRAFIKA ====================== */
var COL = {
  bg:'#000000', field:'#0a0a0a', panel:'#6b6b6b', panelTx:'#101010',
  brick:'#9c4a24', brick2:'#c9683a', brickL:'#5e2a12',
  steel:'#b9c0c7', steel2:'#7d858d',
  water:'#1d4fa0', water2:'#3a78cc',
  tree:'#1f6b2a', tree2:'#2f9c3d',
  ice:'#c9e4f5', ice2:'#9cc6e0',
  p1:'#e8c84a', p1d:'#a08a1e', p2:'#6ad46a', p2d:'#2f8a3a',
  e0:'#c8c8c8', e1:'#8fd0ff', e2:'#ffb24a', e3:'#e46a6a',
  bullet:'#f4f4f4'
};

function px(x, y, w, h, c){ ctx.fillStyle = c; ctx.fillRect(x|0, y|0, w|0, h|0); }

function drawTiles(layer){
  for (var cy=0; cy<GH; cy++){
    for (var cx=0; cx<GW; cx++){
      var t = G.tiles[idx(cx, cy)];
      if (t === EMPTY) continue;
      if (layer === 'top' && t !== TREE) continue;
      if (layer === 'bottom' && t === TREE) continue;
      var x = cx*CELL, y = cy*CELL;
      if (t === BRICK){
        px(x, y, CELL, CELL, COL.brickL);
        for (var r=0; r<3; r++){
          var off = (r % 2) ? 0 : CELL/4;
          for (var c=0; c<3; c++){
            var bx = x + ((off + c*CELL/2) % CELL);
            px(bx + 1, y + r*8 + 1, CELL/2 - 2, 6, r % 2 ? COL.brick : COL.brick2);
          }
        }
      } else if (t === STEEL){
        px(x, y, CELL, CELL, COL.steel2);
        px(x+2, y+2, CELL/2-3, CELL/2-3, COL.steel);
        px(x+CELL/2+1, y+2, CELL/2-3, CELL/2-3, COL.steel);
        px(x+2, y+CELL/2+1, CELL/2-3, CELL/2-3, COL.steel);
        px(x+CELL/2+1, y+CELL/2+1, CELL/2-3, CELL/2-3, COL.steel);
      } else if (t === WATER){
        px(x, y, CELL, CELL, COL.water);
        var ph = Math.sin(G.t * 2.4 + cx * 0.6 + cy * 0.4) * 4;
        px(x + 2, y + 6 + ph, CELL - 4, 3, COL.water2);
        px(x + 4, y + 15 - ph, CELL - 10, 2, COL.water2);
      } else if (t === ICE){
        px(x, y, CELL, CELL, COL.ice);
        px(x + 3, y + 3, 7, 2, COL.ice2);
        px(x + 13, y + 11, 8, 2, COL.ice2);
        px(x + 5, y + 17, 5, 2, COL.ice2);
      } else if (t === TREE){
        px(x, y, CELL, CELL, COL.tree);
        px(x+2, y+2, 6, 6, COL.tree2);
        px(x+13, y+5, 7, 7, COL.tree2);
        px(x+5, y+14, 8, 7, COL.tree2);
      } else if (t === BASE || t === DEAD){
        drawBaseCell(cx, cy, t === DEAD);
      }
    }
  }
}
/* godło bazy — własny projekt: tarcza z gwiazdą */
function drawBaseCell(cx, cy, dead){
  var x = cx*CELL, y = cy*CELL;
  var lx = cx - BASE_CX, ly = cy - BASE_CY;      /* 0..1 */
  px(x, y, CELL, CELL, dead ? '#3a3a3a' : '#2b2b2b');
  var body = dead ? '#6a6a6a' : '#d8d8d8';
  var mark = dead ? '#8a8a8a' : '#e8c84a';
  if (ly === 0){
    px(x + (lx ? 0 : 4), y + 6, CELL - 4, CELL - 6, body);
    if (lx === 0) px(x + 10, y + 12, 10, 8, mark); else px(x, y + 12, 8, 8, mark);
  } else {
    px(x + (lx ? 0 : 4), y, CELL - 4, CELL - 8, body);
    if (lx === 0) px(x + 12, y, 8, 6, mark); else px(x, y, 6, 6, mark);
    px(x + (lx ? 0 : 6), y + CELL - 10, CELL - 6, 4, dead ? '#4a4a4a' : '#8a8a8a');
  }
}

/* czołg rysowany kodem — własny kształt */
function drawTank(tk, isPlayer){
  var base, dark;
  if (isPlayer){
    base = tk.i === 0 ? COL.p1 : COL.p2;
    dark = tk.i === 0 ? COL.p1d : COL.p2d;
  } else {
    base = [COL.e0, COL.e1, COL.e2, COL.e3][tk.type];
    dark = '#4a4a4a';
    if (tk.flash && (G.t * 8 % 2 < 1)) base = '#ffffff';
    if (tk.type === 3 && tk.hp < 4) base = ['#7a5a3a','#a07a4a','#c89a5a','#e46a6a'][Math.max(0, tk.hp-1)];
    if (tk.hitT > 0) base = '#ffffff';
  }
  var x = tk.x, y = tk.y, d = tk.dir;
  var tread = (Math.floor(tk.tread / 6) % 2) === 0;

  ctx.save();
  ctx.translate(x + TANK/2, y + TANK/2);
  ctx.rotate(d * Math.PI / 2);
  ctx.translate(-TANK/2, -TANK/2);

  /* gąsienice */
  px(2, 4, 10, 40, dark);
  px(36, 4, 10, 40, dark);
  for (var i=0;i<5;i++){
    var ty = 6 + i*8 + (tread ? 0 : 4);
    px(3, ty, 8, 3, base);
    px(37, ty, 8, 3, base);
  }
  /* kadłub */
  px(12, 10, 24, 30, base);
  px(14, 14, 20, 22, dark);
  px(16, 16, 16, 18, base);
  /* lufa */
  px(21, 0, 6, 16, dark);
  px(22, 1, 4, 14, base);
  ctx.restore();

  if (isPlayer && tk.shield > 0){
    var s = (G.t * 14 % 2 < 1) ? '#9fe8ff' : '#ffffff';
    ctx.strokeStyle = s; ctx.lineWidth = 2;
    ctx.strokeRect(x - 1, y - 1, TANK + 2, TANK + 2);
    ctx.strokeRect(x + 3, y + 3, TANK - 6, TANK - 6);
  }
}
function drawPower(){
  if (!G.pw) return;
  if (G.pwT < 6 && (G.t * 6 % 2 < 1)) return;
  var x = G.pw.x, y = G.pw.y, s = CELL*2;
  px(x, y, s, s, '#101010');
  px(x+2, y+2, s-4, s-4, '#f0f0f0');
  px(x+5, y+5, s-10, s-10, '#101010');
  var k = G.pw.k, c = '#e8c84a';
  if (k === P_HELM){ px(x+10, y+14, 28, 14, '#9fe8ff'); px(x+14, y+10, 20, 8, '#9fe8ff'); }
  else if (k === P_FREEZE){ px(x+12, y+12, 8, 24, '#9fe8ff'); px(x+28, y+12, 8, 24, '#9fe8ff'); }
  else if (k === P_SHOVEL){ px(x+20, y+8, 8, 20, '#c0a080'); px(x+14, y+26, 20, 14, '#b9c0c7'); }
  else if (k === P_STAR){
    px(x+20, y+8, 8, 32, c); px(x+10, y+18, 28, 8, c);
    px(x+14, y+12, 20, 8, c); px(x+14, y+26, 20, 8, c);
  }
  else if (k === P_BOMB){ px(x+14, y+16, 20, 20, '#2a2a2a'); px(x+26, y+8, 5, 10, '#e46a6a'); }
  else if (k === P_LIFE){ px(x+12, y+18, 24, 14, '#6ad46a'); px(x+18, y+10, 12, 10, '#6ad46a'); }
}
function drawBullets(){
  for (var i=0;i<G.b.length;i++){
    var b = G.b[i];
    px(b.x, b.y, BUL, BUL, COL.bullet);
    px(b.x+2, b.y+2, BUL-4, BUL-4, '#9a9a9a');
  }
}
function drawFx(){
  for (var i=0;i<G.fx.length;i++){
    var f = G.fx[i], k = f.t / f.life, r = (f.big ? 34 : 16) * (k < 0.5 ? k*2 : 2-k*2);
    var cols = ['#ffffff','#ffd24a','#ff7a2a','#c03010'];
    var c = cols[Math.min(3, Math.floor(k * 4))];
    px(f.x - r, f.y - r/2, r*2, r, c);
    px(f.x - r/2, f.y - r, r, r*2, c);
  }
}

/* panel boczny */
function drawPanel(){
  var X = FW;
  px(X, 0, PANEL, FH, COL.panel);
  ctx.fillStyle = COL.panelTx;
  ctx.font = 'bold 15px ui-monospace, monospace';
  ctx.textAlign = 'left';

  /* pozostali wrogowie — po jednej ikonie na czołg */
  var left = G.left, cols = 4;
  for (var i=0;i<left;i++){
    var cx = X + 14 + (i % cols) * 22, cy = 16 + Math.floor(i / cols) * 20;
    px(cx, cy, 14, 14, COL.panelTx);
    px(cx+2, cy+2, 10, 10, '#d8d8d8');
    px(cx+5, cy, 4, 6, COL.panelTx);
  }

  var baseY = 16 + Math.ceil(PER_STAGE / cols) * 20 + 18;
  for (var pi=0; pi<2; pi++){
    var p = G.p[pi];
    var y = baseY + pi * 74;
    ctx.fillStyle = COL.panelTx;
    ctx.fillText((pi === 0 ? 'I' : 'II') + 'P', X + 12, y);
    ctx.font = '13px ui-monospace, monospace';
    ctx.fillText(String(p.score), X + 12, y + 18);
    /* życia */
    px(X + 12, y + 26, 14, 14, COL.panelTx);
    px(X + 14, y + 28, 10, 10, pi === 0 ? COL.p1 : COL.p2);
    ctx.fillText('x' + Math.max(0, p.lives), X + 32, y + 38);
    /* gwiazdki */
    for (var s=0; s<p.star; s++){
      var sx = X + 12 + s * 14, sy = y + 46;
      px(sx + 4, sy, 3, 12, COL.panelTx);
      px(sx, sy + 4, 11, 3, COL.panelTx);
    }
    ctx.font = 'bold 15px ui-monospace, monospace';
  }

  /* numer etapu */
  var fy = FH - 70;
  px(X + 14, fy, 44, 40, '#2b2b2b');
  px(X + 18, fy + 4, 36, 32, '#d8d8d8');
  ctx.fillStyle = '#101010';
  ctx.font = 'bold 20px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(G.stage), X + 36, fy + 28);
  ctx.font = '11px ui-monospace, monospace';
  ctx.fillText('ETAP', X + 36, fy + 50);
  ctx.textAlign = 'left';

  if (G.freeze > 0){
    ctx.fillStyle = '#1d4fa0'; ctx.font = 'bold 12px ui-monospace, monospace';
    ctx.fillText('STOP ' + Math.ceil(G.freeze), X + 12, FH - 86);
  }
  if (G.shovel > 0){
    ctx.fillStyle = '#7d858d'; ctx.font = 'bold 12px ui-monospace, monospace';
    ctx.fillText('MUR ' + Math.ceil(G.shovel), X + 70, FH - 86);
  }
}

function overlay(txt, sub, col){
  ctx.fillStyle = 'rgba(0,0,0,.82)';
  ctx.fillRect(0, 0, FW, FH);
  ctx.textAlign = 'center';
  ctx.fillStyle = col || '#f0f0f0';
  ctx.font = 'bold 40px ui-monospace, monospace';
  ctx.fillText(txt, FW/2, FH/2 - 10);
  if (sub){
    ctx.fillStyle = '#b8b8b8';
    ctx.font = '16px ui-monospace, monospace';
    ctx.fillText(sub, FW/2, FH/2 + 28);
  }
  ctx.textAlign = 'left';
}

function draw(){
  px(0, 0, FW + PANEL, FH, COL.bg);
  if (!G) return;
  px(0, 0, FW, FH, COL.field);

  drawTiles('bottom');
  drawPower();
  var i;
  for (i=0;i<G.e.length;i++){
    var e = G.e[i];
    if (e.born > 0){
      /* animacja pojawienia */
      var r = 8 + 14 * Math.abs(Math.sin(G.t * 14));
      px(e.x + TANK/2 - r, e.y + TANK/2 - 3, r*2, 6, '#ffffff');
      px(e.x + TANK/2 - 3, e.y + TANK/2 - r, 6, r*2, '#ffffff');
      continue;
    }
    drawTank(e, false);
  }
  for (i=0;i<2;i++){
    var p = G.p[i];
    if (!p.alive) continue;
    if (MODE === 'solo' && i === 1) continue;
    drawTank(p, true);
  }
  drawBullets();
  drawTiles('top');
  drawFx();

  if (G.flash > 0){ ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(0, 0, FW, FH); }

  if (G.state === 'intro')      overlay('ETAP ' + G.stage, 'przygotuj się', '#e8c84a');
  else if (G.state === 'clear') overlay('ETAP ZALICZONY', 'I P ' + G.p[0].score +
                                        (MODE === 'solo' ? '' : '   II P ' + G.p[1].score), '#6ad46a');
  else if (G.state === 'gameover')
    overlay(G.baseDead ? 'BAZA ZNISZCZONA' : 'KONIEC GRY',
            MODE === 'client' ? 'host wciska R' : 'wciśnij R, żeby zagrać od nowa', '#e46a6a');

  drawPanel();
}

/* ====================== PĘTLA ====================== */
var last = performance.now(), netAcc = 0, fullAcc = 0;
function loop(now){
  var dt = Math.min((now - last) / 1000, 0.05);
  last = now;

  if (MODE === 'host' && G){
    step(dt, inpWASD(), remoteInput);
    netAcc += dt; fullAcc += dt;
    if (netAcc >= 1/30){
      netAcc = 0;
      var full = needFull || fullAcc >= 2;
      if (full) fullAcc = 0;
      needFull = false;
      send(packState(full));
    }
  } else if ((MODE === 'local' || MODE === 'solo') && G){
    step(dt, MODE === 'solo' ? inpBoth() : inpWASD(), MODE === 'solo' ? NOINP : inpArrows());
  } else if (MODE === 'client'){
    send({ t:'i', up:!!(keys.KeyW||keys.ArrowUp), down:!!(keys.KeyS||keys.ArrowDown),
           left:!!(keys.KeyA||keys.ArrowLeft), right:!!(keys.KeyD||keys.ArrowRight),
           fire:!!(keys.Space||keys.Enter) });
    if (G){
      G.t += dt;
      for (var i = G.fx.length - 1; i >= 0; i--){
        G.fx[i].t += dt;
        if (G.fx[i].t >= G.fx[i].life) G.fx.splice(i, 1);
      }
    }
  }

  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.__tank = { get G(){ return G; }, startStage: startStage,
                  set MODE(v){ MODE = v; }, get MODE(){ return MODE; },
                  loadStage: loadStage, K: keys };
})();
