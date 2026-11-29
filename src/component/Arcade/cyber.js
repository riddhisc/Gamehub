// Cyber Siege: a side-view neon-city action game. Pick a character, hold the street through the waves, beat the boss.

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- the three runners ---------- */
const CHARS = {
  kai: {
    name: "KAI", role: "Street Samurai", hp: 125, speed: 340, weapon: "katana", special: "BLADE STORM", cd: 0.32,
    desc: "Fast and deadly up close. The katana cuts enemies and deflects bullets back at them.",
    stats: { power: 4, speed: 5, tough: 3 },
    style: { skin: "#d9a98c", coat: "#1a1030", coat2: "#2b1a52", pants: "#0d0a1a", hair: "#ff2bd6", hairStyle: "spikes", visor: "#26ffcb", accent: "#26ffcb" },
  },
  vex: {
    name: "VEX", role: "Netrunner", hp: 95, speed: 310, weapon: "pistol", special: "OVERLOAD", cd: 0.17,
    desc: "Rapid data-bolts and a hack that stuns the whole street and chains lightning through them.",
    stats: { power: 3, speed: 4, tough: 2 },
    style: { skin: "#e8c4a8", coat: "#0e2a3a", coat2: "#14465c", pants: "#091820", hair: "#5cc8ff", hairStyle: "bob", visor: "#ff2bd6", accent: "#5cc8ff" },
  },
  riot: {
    name: "RIOT", role: "Heavy Solo", hp: 170, speed: 255, weapon: "rifle", special: "GRENADE", cd: 0.24,
    desc: "Slow, tough and hard-hitting. A heavy rifle and explosive grenades clear any crowd.",
    stats: { power: 5, speed: 2, tough: 5 },
    style: { skin: "#a97c64", coat: "#2a2418", coat2: "#4a3d1c", pants: "#14110a", hair: "#ffe600", hairStyle: "shaved", visor: "#ff8a00", accent: "#ffe600" },
  },
};
export const characters = Object.entries(CHARS).map(([id, c]) => ({ id, name: c.name, role: c.role, desc: c.desc, special: c.special, stats: c.stats }));

const CFG = {
  easy: { hp: 0.75, dmg: 0.7, spd: 0.9, hpMul: 1.15 },
  medium: { hp: 1, dmg: 1, spd: 1, hpMul: 1 },
  hard: { hp: 1.3, dmg: 1.3, spd: 1.1, hpMul: 1 },
};
const ENEMY_STYLE = {
  grunt: { skin: "#c49a82", coat: "#2b2f3a", coat2: "#3d4352", pants: "#14161c", hair: "#222", hairStyle: "helmet", visor: "#ff2d4f", accent: "#ff2d4f" },
  blade: { skin: "#c49a82", coat: "#3a1030", coat2: "#5c1a4c", pants: "#190a1a", hair: "#ffe600", hairStyle: "mohawk", visor: "#ff2bd6", accent: "#ff2bd6" },
  heavy: { skin: "#8d6a58", coat: "#33261a", coat2: "#5a4026", pants: "#1a120a", hair: "#222", hairStyle: "helmet", visor: "#ff8a00", accent: "#ff8a00" },
};
const DROP_COL = { H: "#7dff6b", R: "#ffe600", S: "#26ffcb", E: "#5cc8ff" };
const BRANDS = ["NEURO-X", "SYNTHCOLA", "KIROSHI", "ARASAKA·N", "RAMEN 24", "HYPER BAR"];
const BCOL = ["#ff2bd6", "#26ffcb", "#ffe600", "#5cc8ff", "#ff4f6b", "#b074ff"];

function mulberry(seed) { let a = seed; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function newGame(level, w, h, ch = "kai") {
  const c = CFG[level] || CFG.medium;
  const g = {
    w, h, c, level, ch, t: 0, sc: 1, gy: 0, started: false, state: "play",
    p: null, input: { l: 0, r: 0, fire: 0, mx: 0 }, aim: { x: w * 0.7, y: h * 0.5 }, tp: { move: null, aim: false },
    enemies: [], queue: [], pb: [], eb: [], parts: [], drops: [], zaps: [], slashes: [], gr: [], rings: [], bg: null, cars: [],
    wave: 0, waveWait: 0.8, score: 0, kills: 0, chain: 0, chainT: 0, sp: 0.3, flash: 0, flashCol: "255,255,255", shake: 0, banner: { text: "", t: 0 }, boss: null,
  };
  layout(g);
  g.p = makePlayer(g);
  g.rain = Array.from({ length: 140 }, () => ({ x: Math.random() * w, y: Math.random() * h, l: rnd(10, 26), v: rnd(700, 1100) }));
  return g;
}
function makePlayer(g) {
  const def = CHARS[g.ch], hp = Math.round(def.hp * g.c.hpMul);
  return { x: g.w * 0.3, y: g.gy, vx: 0, vy: 0, face: 1, hp, max: hp, inv: 0, dash: 0, dcd: 0, cd: 0, rapid: 0, shield: 0, air: false, atk: 0, swing: 0, storm: 0, trail: [] };
}
function layout(g) {
  g.sc = clamp(g.h / 720, 0.6, 2.2);
  g.gy = g.h * 0.84;
  const r = mulberry(7);
  const far = [], mid = [];
  for (let x = -40, i = 0; x < g.w * 1.3 + 100; i++) { const bw = (60 + r() * 90) * g.sc; far.push({ x, w: bw, h: (0.18 + r() * 0.3) * g.h, seed: r() }); x += bw + r() * 12 * g.sc; }
  for (let x = -60, i = 0; x < g.w * 1.3 + 140; i++) { const bw = (120 + r() * 150) * g.sc; mid.push({ x, w: bw, h: (0.3 + r() * 0.4) * g.h, seed: r(), col: BCOL[i % BCOL.length], brand: i % 3 === 0 ? BRANDS[i % BRANDS.length] : null }); x += bw + (20 + r() * 40) * g.sc; }
  g.bg = { far, mid };
  g.cars = Array.from({ length: 6 }, (_, i) => ({ x: r() * g.w, y: g.h * (0.12 + r() * 0.3), v: (60 + r() * 120) * (r() < 0.5 ? -1 : 1) * g.sc, col: BCOL[i], s: 0.6 + r() * 0.8 }));
}
export function resize(g, w, h) {
  g.w = w; g.h = h;
  layout(g);
  g.p.y = g.p.air ? Math.min(g.p.y, g.gy) : g.gy;
  g.p.x = clamp(g.p.x, 30, w - 30);
}
export function setChar(g, id) {
  if (!CHARS[id]) return;
  g.ch = id;
  g.p = makePlayer(g);
}
export function idle(g, dt) { g.t += dt; rainStep(g, dt); carsStep(g, dt); }
export const result = (g) => [["Wave", g.wave], ["Kills", g.kills]];

/* ---------- input ---------- */
export function key(g, k, down, repeat) {
  const m = { a: "l", A: "l", ArrowLeft: "l", d: "r", D: "r", ArrowRight: "r" };
  if (m[k]) g.input[m[k]] = down ? 1 : 0;
  else if (down && !repeat && (k === "w" || k === "W" || k === "ArrowUp" || k === " ")) jump(g);
  else if (down && !repeat && k === "Shift") dash(g);
  else if (down && !repeat && (k === "q" || k === "Q" || k === "e" || k === "E")) special(g);
}
export function pointer(g, x, y, phase, type) {
  if (type === "mouse") {
    g.aim.x = x; g.aim.y = y;
    if (phase === "down") g.input.fire = 1;
    if (phase === "up") g.input.fire = 0;
    return;
  }
  const left = x < g.w * 0.5;
  if (phase === "down") {
    if (left) g.tp.move = { ox: x, oy: y, t: g.t };
    else { g.tp.aim = true; g.aim.x = x; g.aim.y = y; g.input.fire = 1; }
  } else if (phase === "move") {
    if (g.tp.aim && !left) { g.aim.x = x; g.aim.y = y; }
    else if (g.tp.move && left) {
      const dx = x - g.tp.move.ox;
      g.input.mx = Math.abs(dx) > 14 ? clamp(dx / 70, -1, 1) : 0;
      if (g.tp.move.oy - y > 60) { jump(g); g.tp.move.oy = y; }
    }
  } else if (phase === "up") {
    if (g.tp.aim && !left) { g.tp.aim = false; g.input.fire = 0; }
    else { if (g.tp.move && g.t - g.tp.move.t < 0.2 && !g.input.mx) dash(g); g.tp.move = null; g.input.mx = 0; }
  }
}
function jump(g) { const p = g.p; if (!p.air) { p.vy = -860 * g.sc; p.air = true; } }
function dash(g) {
  const p = g.p;
  if (p.dcd > 0) return;
  const d = g.input.r - g.input.l + g.input.mx;
  p.face2 = d ? Math.sign(d) : p.face;
  p.dash = 0.18; p.dcd = 1.0; p.inv = Math.max(p.inv, 0.28);
}

/* ---------- effects and helpers ---------- */
function burst(g, x, y, col, n, speed = 220, life = 0.5) {
  for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = rnd(0.3, 1) * speed * g.sc; g.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60 * g.sc, life: rnd(0.4, 1) * life, max: life, col, r: rnd(1.5, 3.5) * g.sc, sq: Math.random() < 0.4 }); }
}
function rainStep(g, dt) {
  for (const r of g.rain) { r.y += r.v * g.sc * dt; r.x -= r.v * 0.15 * g.sc * dt; if (r.y > g.h || r.x < -20) { r.y = -r.l; r.x = Math.random() * (g.w + 200); } }
}
function carsStep(g, dt) {
  for (const c of g.cars) { c.x += c.v * dt; if (c.x > g.w + 120) c.x = -120; if (c.x < -120) c.x = g.w + 120; }
}
const SIZE = { grunt: [15, 108], blade: [14, 104], heavy: [22, 142], drone: [20, 20], boss: [70, 230] };
const bodyOf = (g, e) => { const [hw, eh] = SIZE[e.type]; const s = g.sc; return e.type === "drone" ? { x0: e.x - hw * s, x1: e.x + hw * s, y0: e.y - hw * s, y1: e.y + hw * s } : { x0: e.x - hw * s, x1: e.x + hw * s, y0: e.y - eh * s, y1: e.y }; };
const inBox = (b, x, y) => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1;
const chest = (g) => g.p.y - 62 * g.sc;

function hurt(g, dmg) {
  const p = g.p;
  if (p.inv > 0 || p.dash > 0 || p.storm > 0) return;
  if (p.shield > 0) { p.shield--; p.inv = 0.8; burst(g, p.x, p.y - 60 * g.sc, "#26ffcb", 14); return; }
  p.hp -= dmg * g.c.dmg;
  p.inv = 0.7; g.shake = 0.5; g.flash = 0.3; g.flashCol = "255,40,80";
  burst(g, p.x, p.y - 60 * g.sc, "#ff2d4f", 12, 260);
  if (p.hp <= 0) { p.hp = 0; g.state = "over"; }
}
function ebullet(g, x, y, ang, speed, r = 5, dmg = 12) {
  g.eb.push({ x, y, vx: Math.cos(ang) * speed * g.sc * g.c.spd, vy: Math.sin(ang) * speed * g.sc * g.c.spd, r: r * g.sc, dmg });
}
function damage(g, e, d, kx = 0) {
  e.hp -= d; e.hit = 0.1; e.vx += kx * g.sc;
  g.sp = Math.min(1, g.sp + 0.012 * d);
  burst(g, e.x, e.type === "drone" ? e.y : e.y - 60 * g.sc, e.type === "boss" ? "#ffb067" : "#ff2bd6", 3, 140, 0.25);
}
function killEnemy(g, e) {
  g.kills++; g.chain++; g.chainT = 2.2;
  const pts = { grunt: 120, blade: 100, heavy: 400, drone: 150, boss: 5000 }[e.type];
  g.score += pts * Math.min(5, 1 + Math.floor(g.chain / 4));
  g.sp = Math.min(1, g.sp + (e.type === "boss" ? 1 : 0.07));
  burst(g, e.x, e.type === "drone" ? e.y : e.y - 60 * g.sc, e.type === "drone" ? "#ffe600" : "#26ffcb", e.type === "boss" ? 70 : 18, e.type === "boss" ? 460 : 260, e.type === "boss" ? 1.1 : 0.6);
  g.shake = Math.max(g.shake, e.type === "heavy" || e.type === "boss" ? 0.45 : 0.1);
  if (Math.random() < (e.type === "boss" ? 1 : 0.13)) g.drops.push({ x: e.x, y: g.gy, t: "HRSE"[Math.floor(Math.random() * 4)], life: 10, bob: 0 });
  if (e.type === "boss") { g.boss = null; g.flash = 0.7; g.flashCol = "255,255,255"; g.eb = []; g.banner = { text: "MECH-9 DOWN", t: 2.2 }; g.p.hp = Math.min(g.p.max, g.p.hp + 45); }
}

/* ---------- the player's attacks ---------- */
function attack(g) {
  const p = g.p, def = CHARS[g.ch], s = g.sc;
  const hx = p.x, hy = p.y - 70 * s;
  const ang = Math.atan2(g.aim.y - hy, g.aim.x - hx);
  p.cd = (p.rapid > 0 ? 0.55 : 1) * def.cd;
  if (g.ch === "kai") {
    p.atk = 0.18; p.swing = -p.swing || 1;
    g.slashes.push({ x: hx, y: hy, a: ang, t: 0.18, dir: p.swing });
    const R = 150 * s;
    for (const e of g.enemies) {
      const b = bodyOf(g, e), ex = (b.x0 + b.x1) / 2, ey = (b.y0 + b.y1) / 2;
      const d = Math.hypot(ex - hx, ey - hy);
      if (d < R + (b.x1 - b.x0) / 2 && Math.abs(angDiff(Math.atan2(ey - hy, ex - hx), ang)) < 1.25) damage(g, e, 2.5, Math.cos(ang) * 260);
    }
    for (const q of g.eb) {
      if (Math.hypot(q.x - hx, q.y - hy) < R && Math.abs(angDiff(Math.atan2(q.y - hy, q.x - hx), ang)) < 1.45) {
        const sp = Math.hypot(q.vx, q.vy) * 1.3;
        g.pb.push({ x: q.x, y: q.y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, dmg: 2, life: 1, col: "#26ffcb" });
        q.dead = true; burst(g, q.x, q.y, "#26ffcb", 6, 160, 0.3);
      }
    }
  } else if (g.ch === "vex") {
    g.pb.push({ x: hx + Math.cos(ang) * 30 * s, y: hy + Math.sin(ang) * 30 * s, vx: Math.cos(ang) * 1150 * s, vy: Math.sin(ang) * 1150 * s, dmg: 1, life: 0.9, col: "#5cc8ff", home: true });
    p.atk = 0.08;
  } else {
    for (const d of [-0.05, 0.05]) g.pb.push({ x: hx + Math.cos(ang) * 44 * s, y: hy + Math.sin(ang) * 44 * s, vx: Math.cos(ang + d) * 1050 * s, vy: Math.sin(ang + d) * 1050 * s, dmg: 2, life: 0.9, col: "#ffcf3a", kb: 140 });
    p.atk = 0.1;
    g.shake = Math.max(g.shake, 0.08);
    p.vx -= Math.cos(ang) * 40 * s;
  }
}
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };

function special(g) {
  if (g.sp < 1) return;
  g.sp = 0;
  const p = g.p, s = g.sc;
  if (g.ch === "kai") {
    p.storm = 0.6; p.inv = Math.max(p.inv, 0.7);
    g.rings.push({ x: p.x, y: p.y - 60 * s, r: 0, max: 280 * s, t: 0.5, col: "#26ffcb" });
    for (const e of g.enemies) { const b = bodyOf(g, e); if (Math.hypot((b.x0 + b.x1) / 2 - p.x, (b.y0 + b.y1) / 2 - (p.y - 60 * s)) < 290 * s) damage(g, e, 6, Math.sign(e.x - p.x) * 500); }
    for (const q of g.eb) if (Math.hypot(q.x - p.x, q.y - p.y) < 300 * s) q.dead = true;
  } else if (g.ch === "vex") {
    g.flash = 0.5; g.flashCol = "92,200,255";
    const near = [...g.enemies].sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x)).slice(0, 6);
    g.enemies.forEach((e) => (e.stun = 2.5));
    near.forEach((e) => { g.zaps.push({ x0: p.x, y0: p.y - 90 * s, x1: e.x, y1: e.type === "drone" ? e.y : e.y - 60 * s, t: 0.45 }); damage(g, e, 4); });
    g.eb = [];
  } else {
    const ang = Math.atan2(g.aim.y - (p.y - 70 * s), g.aim.x - p.x);
    g.gr.push({ x: p.x, y: p.y - 70 * s, vx: Math.cos(ang) * 780 * s, vy: Math.sin(ang) * 780 * s - 200 * s });
  }
}
function explode(g, x, y) {
  const R = 210 * g.sc;
  g.rings.push({ x, y, r: 0, max: R, t: 0.4, col: "#ffcf3a" });
  burst(g, x, y, "#ffcf3a", 36, 420, 0.7); burst(g, x, y, "#ff4f2b", 24, 300, 0.7);
  g.shake = 0.8; g.flash = 0.3; g.flashCol = "255,200,80";
  for (const e of g.enemies) { const b = bodyOf(g, e); if (Math.hypot((b.x0 + b.x1) / 2 - x, (b.y0 + b.y1) / 2 - y) < R + 30 * g.sc) damage(g, e, 7, Math.sign(e.x - x) * 400); }
}

/* ---------- waves ---------- */
function startWave(g) {
  g.wave++;
  const n = g.wave;
  g.queue = [];
  if (n % 5 === 0) {
    g.banner = { text: "MECH-9 INBOUND", t: 2.4 };
    g.queue.push({ t: 0.5, type: "boss" });
    for (let i = 0; i < 3; i++) g.queue.push({ t: 3 + i * 1.5, type: "grunt" });
    return;
  }
  g.banner = { text: `WAVE ${n}`, t: 1.8 };
  const count = Math.min(34, 5 + n * 2);
  let t = 0.3;
  for (let i = 0; i < count; i++) {
    const r = Math.random();
    let type = r < 0.55 ? "grunt" : "blade";
    if (n >= 2 && r > 0.78) type = "drone";
    if (n >= 4 && r > 0.92) type = "heavy";
    g.queue.push({ t, type });
    t += rnd(0.5, 1.1) / (1 + n * 0.03);
  }
}
function spawn(g, type) {
  const side = Math.random() < 0.5 ? -1 : 1, s = g.sc, c = g.c;
  const base = { grunt: 3, blade: 2, heavy: 14, drone: 2, boss: 1 }[type];
  const hp = type === "boss" ? Math.round((160 + (g.wave / 5 - 1) * 120) * c.hp) : Math.max(1, Math.ceil(base * c.hp * (1 + g.wave * 0.04)));
  const e = { type, x: side < 0 ? -50 * s : g.w + 50 * s, y: type === "drone" ? g.h * 0.3 + rnd(-30, 30) * s : g.gy, hp, max: hp, vx: 0, t: 0, hit: 0, cd: rnd(0.8, 1.6), st: 0, stun: 0, face: -side, ph: rnd(0, TAU), ang: 0 };
  if (type === "boss") { e.x = g.w + 120 * s; e.face = -1; g.boss = e; e.cd2 = 3; }
  g.enemies.push(e);
}

/* ---------- one step ---------- */
export function update(g, dt) {
  const s = g.sc, p = g.p, def = CHARS[g.ch];
  g.t += dt;
  rainStep(g, dt); carsStep(g, dt);
  g.chainT -= dt; if (g.chainT <= 0) g.chain = 0;

  // player
  p.inv = Math.max(0, p.inv - dt); p.dcd = Math.max(0, p.dcd - dt); p.rapid = Math.max(0, p.rapid - dt);
  p.atk = Math.max(0, p.atk - dt); p.storm = Math.max(0, p.storm - dt);
  const dirIn = clamp(g.input.r - g.input.l + g.input.mx, -1, 1);
  if (p.dash > 0) { p.dash -= dt; p.vx = (p.face2 || 1) * 900 * s; p.trail.push({ x: p.x, y: p.y, f: p.face, a: 0.5 }); }
  else p.vx += (dirIn * def.speed * s - p.vx) * Math.min(1, dt * 12);
  p.x += p.vx * dt;
  p.x = clamp(p.x, 30 * s, g.w - 30 * s);
  if (p.air) { p.vy += 2300 * s * dt; p.y += p.vy * dt; if (p.y >= g.gy) { p.y = g.gy; p.vy = 0; p.air = false; } }
  p.face = g.aim.x >= p.x ? 1 : -1;
  p.trail.forEach((q) => (q.a -= dt * 2.4));
  p.trail = p.trail.filter((q) => q.a > 0);
  p.cd -= dt;
  if (g.input.fire && p.cd <= 0) attack(g);
  if (p.storm > 0 && Math.floor(p.storm * 30) % 3 === 0) { for (const e of g.enemies) { const b = bodyOf(g, e); if (Math.hypot((b.x0 + b.x1) / 2 - p.x, (b.y0 + b.y1) / 2 - (p.y - 60 * s)) < 190 * s && !e.sh) { damage(g, e, 1.2); } } }

  // waves
  if (!g.boss && !g.queue.length && !g.enemies.length) { g.waveWait -= dt; if (g.waveWait <= 0) { startWave(g); g.waveWait = 1.6; } }
  if (g.queue.length) { g.queue.forEach((q) => (q.t -= dt)); while (g.queue.length && g.queue[0].t <= 0) spawn(g, g.queue.shift().type); }

  // enemies
  const sp = g.c.spd;
  for (const e of g.enemies) {
    e.t += dt; e.hit = Math.max(0, e.hit - dt); e.stun = Math.max(0, e.stun - dt);
    const dx = p.x - e.x, adx = Math.abs(dx);
    if (e.stun <= 0) e.face = dx >= 0 ? 1 : -1;
    e.x += e.vx * dt; e.vx *= Math.pow(0.02, dt);
    if (e.stun > 0) continue;
    e.cd -= dt;
    if (e.type === "grunt") {
      const want = 330 * s;
      if (adx > want + 40 * s) e.x += e.face * 120 * s * sp * dt; else if (adx < want - 90 * s) e.x -= e.face * 100 * s * sp * dt;
      e.moving = adx > want + 40 * s || adx < want - 90 * s;
      if (e.cd <= 0 && adx < 700 * s) { ebullet(g, e.x + e.face * 36 * s, e.y - 70 * s, Math.atan2(chest(g) - (e.y - 70 * s), p.x - e.x), 540, 5, 11); e.cd = rnd(1.3, 2.1) / sp; e.flashT = 0.1; burst(g, e.x + e.face * 36 * s, e.y - 70 * s, "#ff2d4f", 3, 90, 0.15); }
    } else if (e.type === "blade") {
      e.moving = adx > 70 * s;
      if (adx > 70 * s) e.x += e.face * 250 * s * sp * dt;
      else if (e.cd <= 0) { e.st = 0.28; e.cd = 1.1; }
      if (e.st > 0) { e.st -= dt; if (e.st <= 0 && Math.abs(p.x - e.x) < 95 * s && Math.abs(p.y - e.y) < 70 * s) hurt(g, 14); }
    } else if (e.type === "heavy") {
      const want = 380 * s;
      e.moving = adx > want;
      if (adx > want) e.x += e.face * 70 * s * sp * dt;
      if (e.cd <= 0 && adx < 750 * s) { e.burst = 3; e.cd = 2.6 / sp; e.bt = 0; }
      if (e.burst > 0) { e.bt -= dt; if (e.bt <= 0) { ebullet(g, e.x + e.face * 50 * s, e.y - 90 * s, Math.atan2(chest(g) - (e.y - 90 * s), p.x - e.x), 500, 6, 10); e.burst--; e.bt = 0.14; } }
    } else if (e.type === "drone") {
      const ty = g.gy - 230 * s + Math.sin(e.t * 2 + e.ph) * 24 * s;
      e.x += (p.x + Math.sin(e.t * 0.8 + e.ph) * 260 * s - e.x) * Math.min(1, dt * 1.4);
      e.y += (ty - e.y) * Math.min(1, dt * 2);
      if (e.cd <= 0) { ebullet(g, e.x, e.y + 14 * s, Math.atan2(chest(g) - e.y, p.x - e.x), 480, 5, 10); e.cd = rnd(1.3, 2.2) / sp; }
    } else {
      // MECH-9
      const frac = e.hp / e.max, ph = frac > 0.66 ? 0 : frac > 0.33 ? 1 : 2;
      const tx = g.w * 0.72 + Math.sin(e.t * 0.5) * g.w * 0.12;
      e.x += (tx - e.x) * Math.min(1, dt * 0.8);
      e.moving = Math.abs(tx - e.x) > 8;
      if (e.cd <= 0) {
        const px = e.x - 70 * s, py = e.y - 170 * s;
        if (ph === 0) { for (let i = -1; i <= 1; i++) ebullet(g, px, py, Math.atan2(chest(g) - py, p.x - px) + i * 0.18, 360, 7, 14); e.cd = 1.8; }
        else if (ph === 1) { for (let i = 0; i < 4; i++) ebullet(g, px, py, Math.atan2(chest(g) - py, p.x - px) + rnd(-0.12, 0.12), 520, 6, 12); e.cd = 0.9; }
        else { e.ang += 0.4; ebullet(g, px, py, Math.atan2(chest(g) - py, p.x - px) + Math.sin(e.ang) * 0.35, 560, 6, 12); e.cd = 0.1; }
      }
      e.cd2 -= dt;
      if (e.cd2 <= 0) { g.eb.push({ x: e.x - 60 * s, y: g.gy - 14 * s, vx: -520 * s, vy: 0, r: 16 * s, dmg: 18, wave: true }); if (ph > 0) g.eb.push({ x: e.x - 60 * s, y: g.gy - 14 * s, vx: 520 * s, vy: 0, r: 16 * s, dmg: 18, wave: true }); e.cd2 = 3.6; g.shake = 0.6; }
    }
    e.x = clamp(e.x, -120 * s, g.w + 160 * s);
    if (e.type === "blade" && e.st <= 0 && adx < 40 * s && Math.abs(p.y - e.y) < 60 * s) hurt(g, 6);
  }

  // bullets
  for (const q of g.pb) {
    if (q.home) { let best = null, bd = 1e9; for (const e of g.enemies) { const b = bodyOf(g, e), d = Math.hypot((b.x0 + b.x1) / 2 - q.x, (b.y0 + b.y1) / 2 - q.y); if (d < bd) { bd = d; best = b; } } if (best && bd < 520 * s) { const sp2 = Math.hypot(q.vx, q.vy), a = Math.atan2(q.vy, q.vx), want = Math.atan2((best.y0 + best.y1) / 2 - q.y, (best.x0 + best.x1) / 2 - q.x), na = a + clamp(angDiff(want, a), -5 * dt, 5 * dt); q.vx = Math.cos(na) * sp2; q.vy = Math.sin(na) * sp2; } }
    q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt;
    for (const e of g.enemies) {
      if (e.hp > 0 && q.life > 0 && inBox(bodyOf(g, e), q.x, q.y)) { damage(g, e, q.dmg, Math.sign(q.vx) * (q.kb || 0)); q.life = 0; break; }
    }
  }
  g.pb = g.pb.filter((q) => q.life > 0 && q.x > -20 && q.x < g.w + 20 && q.y > -20 && q.y < g.h + 20);
  for (const e of g.enemies) if (e.hp <= 0) killEnemy(g, e);
  g.enemies = g.enemies.filter((e) => e.hp > 0);
  for (const q of g.eb) {
    q.x += q.vx * dt; q.y += q.vy * dt;
    const hw = 14 * s;
    const hit = q.wave ? Math.abs(q.x - p.x) < q.r + hw && p.y > g.gy - 36 * s : q.x > p.x - hw && q.x < p.x + hw && q.y > p.y - 108 * s && q.y < p.y;
    if (hit) { q.dead = true; hurt(g, q.dmg); }
  }
  g.eb = g.eb.filter((q) => !q.dead && q.x > -60 && q.x < g.w + 60 && q.y > -40 && q.y < g.h + 40);
  for (const gr of g.gr) { gr.vy += 1500 * s * dt; gr.x += gr.vx * dt; gr.y += gr.vy * dt; const hitE = g.enemies.some((e) => inBox(bodyOf(g, e), gr.x, gr.y)); if (gr.y >= g.gy || hitE) { gr.dead = true; explode(g, gr.x, Math.min(gr.y, g.gy - 20 * s)); } }
  g.gr = g.gr.filter((gr) => !gr.dead);

  // drops
  for (const d of g.drops) {
    d.life -= dt; d.bob += dt;
    if (Math.abs(d.x - p.x) < 34 * s && p.y > g.gy - 80 * s) {
      d.life = 0;
      if (d.t === "H") p.hp = Math.min(p.max, p.hp + 35); else if (d.t === "R") p.rapid = 10; else if (d.t === "S") p.shield = Math.min(2, p.shield + 1); else g.sp = Math.min(1, g.sp + 0.5);
      burst(g, d.x, g.gy - 20 * s, DROP_COL[d.t], 10, 180, 0.4);
    }
  }
  g.drops = g.drops.filter((d) => d.life > 0);

  for (const q of g.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 700 * s * dt; q.life -= dt; q.vx *= 0.98; }
  g.parts = g.parts.filter((q) => q.life > 0);
  for (const a of ["slashes", "zaps", "rings"]) { g[a].forEach((q) => (q.t -= dt)); g[a] = g[a].filter((q) => q.t > 0); }
  g.rings.forEach((r) => (r.r = r.max * (1 - clamp(r.t / 0.5, 0, 1))));
  g.shake = Math.max(0, g.shake - dt * 1.8); g.flash = Math.max(0, g.flash - dt * 1.8); g.banner.t = Math.max(0, g.banner.t - dt);
}

/* ---------- drawing a person ---------- */
function human(ctx, o) {
  const { x, y, s, face, t, st, weapon } = o;
  const c = (col) => (o.hit ? "#ffffff" : col);
  const moving = o.moving ? 1 : 0;
  const bob = moving ? Math.abs(Math.sin(t * 11)) * 3 * s : Math.sin(t * 2) * 1.2 * s;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = o.alpha ?? 1;
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath(); ctx.ellipse(0, 0, 28 * s, 6 * s, 0, 0, TAU); ctx.fill();
  ctx.scale(face, 1);
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  const hipY = -48 * s - bob;
  // legs
  for (const side of [1, -1]) {
    const ph = t * 11 + (side > 0 ? 0 : Math.PI);
    const fx = o.air ? side * 8 * s : Math.sin(ph) * 17 * s * moving + side * 4 * s, fy = o.air ? -10 * s : -Math.max(0, -Math.cos(ph)) * 9 * s * moving;
    const kx = fx * 0.4 + 6 * s, ky = hipY * 0.45 + fy * 0.5 + 6 * s * (o.air ? -1 : 0);
    ctx.strokeStyle = c(st.pants); ctx.lineWidth = 11 * s;
    ctx.beginPath(); ctx.moveTo(0, hipY); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
    ctx.strokeStyle = st.accent; ctx.lineWidth = 2 * s; ctx.globalAlpha = (o.alpha ?? 1) * 0.8;
    ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke(); ctx.globalAlpha = o.alpha ?? 1;
    ctx.fillStyle = c("#0a0a12"); ctx.fillRect(fx - 3 * s, fy - 5 * s, 15 * s, 6 * s);
  }
  // coat tail
  const flap = Math.sin(t * 8) * 5 * s * (moving + 0.3);
  ctx.fillStyle = c(st.coat2);
  ctx.beginPath(); ctx.moveTo(-10 * s, -92 * s - bob); ctx.lineTo(-24 * s - flap, -22 * s); ctx.lineTo(8 * s, -30 * s); ctx.lineTo(10 * s, -60 * s); ctx.closePath(); ctx.fill();
  // back arm
  ctx.strokeStyle = c(st.coat); ctx.lineWidth = 8 * s;
  ctx.beginPath(); ctx.moveTo(-7 * s, -90 * s - bob); ctx.lineTo(-13 * s - moving * Math.sin(t * 11) * 6 * s, -66 * s); ctx.stroke();
  // torso
  ctx.fillStyle = c(st.coat);
  ctx.beginPath(); ctx.moveTo(-14 * s, -94 * s - bob); ctx.lineTo(14 * s, -94 * s - bob); ctx.lineTo(10 * s, -50 * s - bob); ctx.lineTo(-10 * s, -50 * s - bob); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = st.accent; ctx.lineWidth = 2 * s;
  ctx.beginPath(); ctx.moveTo(2 * s, -92 * s - bob); ctx.lineTo(1 * s, -52 * s - bob); ctx.stroke();
  ctx.fillStyle = c(st.coat2); ctx.fillRect(-14 * s, -96 * s - bob, 28 * s, 6 * s);
  // head
  const hy = -108 * s - bob;
  ctx.fillStyle = c(st.skin); ctx.beginPath(); ctx.arc(3 * s, hy, 9 * s, 0, TAU); ctx.fill();
  const hs = st.hairStyle;
  ctx.fillStyle = c(st.hair);
  if (hs === "spikes") { for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(3 * s + i * 4 * s - 3 * s, hy - 6 * s); ctx.lineTo(3 * s + i * 4 * s + 6 * s * 0.2, hy - 20 * s + Math.abs(i) * 3 * s); ctx.lineTo(3 * s + i * 4 * s + 3 * s, hy - 6 * s); ctx.fill(); } }
  else if (hs === "mohawk") { ctx.beginPath(); ctx.moveTo(-3 * s, hy - 5 * s); ctx.lineTo(0, hy - 22 * s); ctx.lineTo(10 * s, hy - 6 * s); ctx.fill(); }
  else if (hs === "bob") { ctx.beginPath(); ctx.arc(3 * s, hy - 1 * s, 10.5 * s, Math.PI * 0.95, Math.PI * 2.05); ctx.lineTo(10 * s, hy + 10 * s); ctx.lineTo(-8 * s, hy + 12 * s); ctx.lineTo(-8 * s, hy); ctx.fill(); }
  else if (hs === "shaved") { ctx.beginPath(); ctx.arc(3 * s, hy - 2 * s, 9.5 * s, Math.PI * 1.05, Math.PI * 1.95); ctx.fill(); }
  else if (hs === "helmet") { ctx.fillStyle = c("#1d2029"); ctx.beginPath(); ctx.arc(3 * s, hy - 1 * s, 11 * s, Math.PI, TAU); ctx.lineTo(14 * s, hy + 4 * s); ctx.lineTo(-8 * s, hy + 4 * s); ctx.fill(); }
  // visor glow
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = st.visor; ctx.globalAlpha = (o.alpha ?? 1) * 0.95;
  ctx.fillRect(3 * s, hy - 3 * s, 11 * s, 4 * s);
  ctx.globalAlpha = (o.alpha ?? 1) * 0.3; ctx.fillRect(1 * s, hy - 6 * s, 16 * s, 10 * s);
  ctx.globalAlpha = o.alpha ?? 1; ctx.globalCompositeOperation = "source-over";
  // front arm and weapon
  const a = o.aim ?? 0, sh = { x: 7 * s, y: -90 * s - bob };
  const rest = weapon === "katana" && !o.atk;
  const handA = rest ? 0.9 : a;
  const reach = weapon === "rifle" ? 24 * s : 22 * s;
  const hand = { x: sh.x + Math.cos(handA) * reach, y: sh.y + Math.sin(handA) * reach };
  const elbow = { x: (sh.x + hand.x) / 2 + Math.sin(handA) * 3 * s, y: (sh.y + hand.y) / 2 - Math.cos(handA) * 3 * s + 4 * s };
  ctx.strokeStyle = c(st.coat2); ctx.lineWidth = 8 * s;
  ctx.beginPath(); ctx.moveTo(sh.x, sh.y); ctx.lineTo(elbow.x, elbow.y); ctx.stroke();
  ctx.strokeStyle = c(o.cyberArm ? "#2a3550" : st.coat2);
  ctx.beginPath(); ctx.moveTo(elbow.x, elbow.y); ctx.lineTo(hand.x, hand.y); ctx.stroke();
  ctx.strokeStyle = st.accent; ctx.lineWidth = 2 * s;
  ctx.beginPath(); ctx.moveTo(elbow.x, elbow.y); ctx.lineTo(hand.x, hand.y); ctx.stroke();
  if (weapon) {
    ctx.save(); ctx.translate(hand.x, hand.y); ctx.rotate(weapon === "katana" ? a + (o.swing || 0) : a);
    if (weapon === "katana") {
      ctx.fillStyle = "#15101f"; ctx.fillRect(-4 * s, -2.5 * s, 12 * s, 5 * s);
      ctx.globalCompositeOperation = "lighter"; ctx.strokeStyle = "#9bffe8"; ctx.lineWidth = 3 * s;
      ctx.beginPath(); ctx.moveTo(8 * s, 0); ctx.lineTo(62 * s, 0); ctx.stroke();
      ctx.strokeStyle = "rgba(38,255,203,0.35)"; ctx.lineWidth = 8 * s; ctx.beginPath(); ctx.moveTo(8 * s, 0); ctx.lineTo(62 * s, 0); ctx.stroke(); ctx.globalCompositeOperation = "source-over";
    } else {
      const len = weapon === "rifle" ? 40 : 17;
      ctx.fillStyle = c("#0c0d16"); ctx.fillRect(-6 * s, -4 * s, len * s, (weapon === "rifle" ? 8 : 6) * s);
      ctx.fillStyle = st.accent; ctx.fillRect(2 * s, -1.5 * s, (len - 14) * s, 2.5 * s);
      if (weapon === "rifle") { ctx.fillStyle = c("#0c0d16"); ctx.fillRect(8 * s, 3 * s, 10 * s, 8 * s); }
    }
    ctx.restore();
  }
  ctx.restore();
}

function drone(ctx, g, e, t) {
  const s = g.sc;
  ctx.save(); ctx.translate(e.x, e.y); ctx.scale(e.face, 1);
  ctx.fillStyle = e.hit > 0 ? "#fff" : "#1a1226"; ctx.strokeStyle = "#ffe600"; ctx.lineWidth = 2.5 * s;
  ctx.beginPath(); ctx.ellipse(0, 0, 20 * s, 11 * s, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = "#ff2bd6"; ctx.beginPath(); ctx.moveTo(-26 * s, -10 * s); ctx.lineTo(26 * s, -10 * s); ctx.stroke();
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = "#ff2d4f"; ctx.beginPath(); ctx.arc(10 * s, 0, 5 * s, 0, TAU); ctx.fill();
  ctx.fillStyle = `rgba(255,230,0,${0.3 + 0.2 * Math.sin(t * 40)})`; ctx.fillRect(-30 * s, -13 * s, 60 * s, 5 * s);
  ctx.restore();
}

function mech(ctx, g, e, t) {
  const s = g.sc * 1.0, bob = e.moving ? Math.sin(t * 5) * 4 * s : 0, hit = e.hit > 0;
  const body = hit ? "#fff" : "#1b1626", trim = "#ff2d4f";
  ctx.save(); ctx.translate(e.x, e.y); ctx.scale(-1, 1);
  for (const side of [1, -1]) {
    const ph = t * 3 + (side > 0 ? 0 : Math.PI), sw = e.moving ? Math.sin(ph) * 22 * s : 0;
    ctx.strokeStyle = hit ? "#fff" : "#2a2238"; ctx.lineWidth = 22 * s; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(side * 28 * s, -112 * s); ctx.lineTo(side * 40 * s + sw, -62 * s); ctx.lineTo(side * 34 * s + sw * 1.5, -6 * s); ctx.stroke();
    ctx.fillStyle = body; ctx.fillRect(side * 34 * s + sw * 1.5 - 24 * s, -12 * s, 48 * s, 12 * s);
  }
  ctx.fillStyle = body; ctx.strokeStyle = trim; ctx.lineWidth = 4 * s;
  ctx.beginPath(); ctx.moveTo(-70 * s, -110 * s - bob); ctx.lineTo(70 * s, -110 * s - bob); ctx.lineTo(60 * s, -200 * s - bob); ctx.lineTo(-60 * s, -200 * s - bob); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillRect(-92 * s, -190 * s - bob, 30 * s, 60 * s); ctx.strokeRect(-92 * s, -190 * s - bob, 30 * s, 60 * s);
  ctx.fillStyle = hit ? "#fff" : "#2a2238"; ctx.fillRect(-120 * s, -176 * s - bob, 40 * s, 12 * s);
  ctx.fillRect(34 * s, -226 * s - bob, 36 * s, 28 * s);
  ctx.globalCompositeOperation = "lighter";
  const pulse = 0.6 + 0.4 * Math.sin(t * 6);
  const core = ctx.createRadialGradient(0, -150 * s - bob, 0, 0, -150 * s - bob, 40 * s);
  core.addColorStop(0, `rgba(255,230,0,${pulse})`); core.addColorStop(1, "rgba(255,45,79,0)");
  ctx.fillStyle = core; ctx.beginPath(); ctx.arc(0, -150 * s - bob, 40 * s, 0, TAU); ctx.fill();
  ctx.fillStyle = "#ff2d4f"; ctx.fillRect(40 * s, -216 * s - bob, 24 * s, 6 * s);
  ctx.restore();
}

/* ---------- the city ---------- */
function city(ctx, g, t, px) {
  const { w, h, sc: s } = g;
  const sky = ctx.createLinearGradient(0, 0, 0, g.gy);
  sky.addColorStop(0, "#050316"); sky.addColorStop(0.55, "#1a0838"); sky.addColorStop(1, "#5a1458");
  ctx.fillStyle = sky; ctx.fillRect(-30, -30, w + 60, g.gy + 31);
  const mr = Math.min(w, h) * 0.12;
  const mg = ctx.createRadialGradient(w * 0.78, h * 0.2, 0, w * 0.78, h * 0.2, mr * 3);
  mg.addColorStop(0, "rgba(255,120,200,0.55)"); mg.addColorStop(1, "rgba(255,120,200,0)");
  ctx.fillStyle = mg; ctx.fillRect(0, 0, w, g.gy);
  ctx.fillStyle = "#ffb3e6"; ctx.beginPath(); ctx.arc(w * 0.78, h * 0.2, mr, 0, TAU); ctx.fill();
  // far skyline
  const ox1 = -px * 0.02 * w, ox2 = -px * 0.06 * w;
  for (const b of g.bg.far) {
    const x = b.x + ox1, top = g.gy - b.h;
    ctx.fillStyle = "#14082c"; ctx.fillRect(x, top, b.w, b.h);
    ctx.fillStyle = "rgba(255,200,255,0.35)";
    for (let wy = top + 8 * s, k = 0; wy < g.gy - 20 * s; wy += 14 * s, k++) for (let wx = x + 6 * s, j = 0; wx < x + b.w - 8 * s; wx += 12 * s, j++) if (((k * 7 + j * 13 + Math.floor(b.seed * 97)) % 5) < 2) ctx.fillRect(wx, wy, 4 * s, 5 * s);
  }
  // flying cars
  ctx.globalCompositeOperation = "lighter";
  for (const c of g.cars) {
    ctx.fillStyle = c.col; ctx.fillRect(c.x, c.y, 16 * s * c.s, 4 * s * c.s);
    ctx.globalAlpha = 0.35; ctx.fillRect(c.x - Math.sign(c.v) * 70 * s * c.s, c.y + 1 * s, 70 * s * c.s * Math.sign(c.v) * -1 * -1, 2 * s * c.s); ctx.globalAlpha = 1;
  }
  ctx.globalCompositeOperation = "source-over";
  // fog band
  const fog = ctx.createLinearGradient(0, g.gy - h * 0.25, 0, g.gy);
  fog.addColorStop(0, "rgba(180,60,200,0)"); fog.addColorStop(1, "rgba(180,60,200,0.28)");
  ctx.fillStyle = fog; ctx.fillRect(0, g.gy - h * 0.25, w, h * 0.25);
  // mid towers with billboards
  for (const b of g.bg.mid) {
    const x = b.x + ox2, top = g.gy - b.h;
    ctx.fillStyle = "#0b0520"; ctx.fillRect(x, top, b.w, b.h);
    ctx.strokeStyle = b.col; ctx.lineWidth = 2 * s; ctx.globalAlpha = 0.7; ctx.strokeRect(x, top, b.w, b.h); ctx.globalAlpha = 1;
    ctx.fillStyle = "rgba(255,230,160,0.45)";
    for (let wy = top + 14 * s, k = 0; wy < g.gy - 30 * s; wy += 22 * s, k++) for (let wx = x + 10 * s, j = 0; wx < x + b.w - 12 * s; wx += 20 * s, j++) if (((k * 5 + j * 11 + Math.floor(b.seed * 53)) % 4) < 1) ctx.fillRect(wx, wy, 8 * s, 10 * s);
    if (b.brand) {
      const bw = b.w * 0.8, bh = 46 * s, bx = x + b.w * 0.1, by = top + b.h * 0.25;
      ctx.fillStyle = "rgba(0,0,0,0.7)"; ctx.fillRect(bx, by, bw, bh);
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = b.col; ctx.lineWidth = 3 * s; ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = b.col; ctx.globalAlpha = 0.65 + 0.35 * Math.sin(t * 3 + b.seed * 20);
      ctx.font = `${Math.round(26 * s)}px Impact, "Arial Black", sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(b.brand, bx + bw / 2, by + bh / 2 + 2 * s);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    }
  }
  // wet street
  const road = ctx.createLinearGradient(0, g.gy, 0, h);
  road.addColorStop(0, "#1a0f33"); road.addColorStop(1, "#08040f");
  ctx.fillStyle = road; ctx.fillRect(-30, g.gy, w + 60, h - g.gy + 30);
  ctx.fillStyle = "#ff2bd6"; ctx.fillRect(0, g.gy, w, 3 * s);
  ctx.globalCompositeOperation = "lighter";
  for (const b of g.bg.mid) { const x = b.x + ox2 + b.w / 2, gr = ctx.createLinearGradient(0, g.gy, 0, g.gy + (h - g.gy) * 0.8); gr.addColorStop(0, "rgba(255,255,255,0.10)"); gr.addColorStop(1, "rgba(255,255,255,0)"); ctx.fillStyle = gr; ctx.globalAlpha = 0.5; ctx.fillRect(x - 20 * s, g.gy, 40 * s, (h - g.gy) * 0.8); }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = "rgba(255,230,0,0.35)"; ctx.lineWidth = 3 * s; ctx.setLineDash([40 * s, 30 * s]);
  ctx.beginPath(); ctx.moveTo(0, g.gy + (h - g.gy) * 0.55); ctx.lineTo(w, g.gy + (h - g.gy) * 0.55); ctx.stroke(); ctx.setLineDash([]);
}

export function draw(ctx, g, t) {
  const { w, h, sc: s, p } = g;
  ctx.save();
  if (g.shake > 0) ctx.translate((Math.random() - 0.5) * 16 * g.shake, (Math.random() - 0.5) * 16 * g.shake);
  city(ctx, g, t, (p.x - w / 2) / w);

  if (!g.started) {
    const def = CHARS[g.ch];
    human(ctx, { x: w * 0.5, y: g.gy, s: s * 1.4, face: 1, t, st: def.style, weapon: def.weapon, aim: -0.2, moving: false, air: false, cyberArm: true });
    finish(ctx, g, t);
    ctx.restore();
    return;
  }
  for (const d of g.drops) {
    const col = DROP_COL[d.t], y = g.gy - 30 * s + Math.sin(d.bob * 4) * 4 * s;
    ctx.strokeStyle = col; ctx.fillStyle = "rgba(0,0,0,0.65)"; ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.arc(d.x, y, 14 * s, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = col; ctx.font = `${Math.round(15 * s)}px Impact, Arial Black, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(d.t, d.x, y + 1);
  }
  for (const e of g.enemies) {
    if (e.type === "drone") drone(ctx, g, e, t);
    else if (e.type === "boss") mech(ctx, g, e, t);
    else {
      const sc2 = e.type === "heavy" ? 1.28 : 0.95;
      human(ctx, { x: e.x, y: e.y, s: s * sc2, face: e.face, t: e.t + e.ph, st: ENEMY_STYLE[e.type], weapon: e.type === "blade" ? "katana" : e.type === "heavy" ? "rifle" : "pistol", aim: e.type === "blade" ? 0.3 : -0.05, atk: e.type === "blade" && e.st > 0, swing: e.type === "blade" && e.st > 0 ? 1.2 : 0, moving: e.moving && e.stun <= 0, hit: e.hit > 0 || e.stun > 0 && Math.floor(t * 20) % 2 });
    }
    if (e.type !== "boss") { const b = bodyOf(g, e); ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(b.x0, b.y0 - 10 * s, b.x1 - b.x0, 4 * s); ctx.fillStyle = "#ff2bd6"; ctx.fillRect(b.x0, b.y0 - 10 * s, (b.x1 - b.x0) * clamp(e.hp / e.max, 0, 1), 4 * s); }
  }
  // the player
  const def = CHARS[g.ch];
  ctx.globalCompositeOperation = "lighter";
  for (const q of p.trail) { ctx.globalAlpha = q.a * 0.6; ctx.fillStyle = def.style.accent; ctx.fillRect(q.x - 14 * s, q.y - 108 * s, 28 * s, 100 * s); }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  if (!(p.inv > 0 && p.dash <= 0 && Math.floor(t * 20) % 2)) {
    const aimA = Math.atan2(g.aim.y - (p.y - 85 * s), (g.aim.x - p.x) * p.face);
    human(ctx, { x: p.x, y: p.y, s: s * 0.95, face: p.face, t, st: def.style, weapon: def.weapon, aim: clamp(aimA, -1.4, 1.4), atk: p.atk > 0, swing: def.weapon === "katana" ? (p.swing > 0 ? -1 : 1) * (p.atk / 0.18 - 0.5) * 2.4 : 0, moving: Math.abs(p.vx) > 40 && !p.air, air: p.air, cyberArm: true });
    if (p.shield > 0) { ctx.strokeStyle = `rgba(125,255,230,${0.5 + 0.3 * Math.sin(t * 8)})`; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.ellipse(p.x, p.y - 56 * s, 38 * s, 66 * s, 0, 0, TAU); ctx.stroke(); }
  }
  // attacks and effects
  ctx.globalCompositeOperation = "lighter";
  for (const sl of g.slashes) { ctx.strokeStyle = `rgba(155,255,232,${sl.t / 0.18})`; ctx.lineWidth = 10 * s; ctx.beginPath(); ctx.arc(sl.x, sl.y, 110 * s, sl.a - 1.1, sl.a + 1.1); ctx.stroke(); }
  for (const q of g.pb) { ctx.strokeStyle = q.col; ctx.lineWidth = 3.5 * s; ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x - q.vx * 0.02, q.y - q.vy * 0.02); ctx.stroke(); }
  for (const q of g.eb) {
    if (q.wave) { const gr = ctx.createLinearGradient(0, g.gy - 60 * s, 0, g.gy); gr.addColorStop(0, "rgba(255,45,79,0)"); gr.addColorStop(1, "rgba(255,45,79,0.9)"); ctx.fillStyle = gr; ctx.fillRect(q.x - q.r, g.gy - 60 * s, q.r * 2, 60 * s); }
    else { ctx.fillStyle = "rgba(255,40,100,0.9)"; ctx.beginPath(); ctx.arc(q.x, q.y, q.r * 1.4, 0, TAU); ctx.fill(); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(q.x, q.y, q.r * 0.55, 0, TAU); ctx.fill(); }
  }
  for (const gr of g.gr) { ctx.fillStyle = "#ffcf3a"; ctx.beginPath(); ctx.arc(gr.x, gr.y, 8 * s, 0, TAU); ctx.fill(); }
  for (const z of g.zaps) { ctx.strokeStyle = `rgba(92,200,255,${z.t / 0.45})`; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.moveTo(z.x0, z.y0); const n = 6; for (let i = 1; i < n; i++) ctx.lineTo(z.x0 + ((z.x1 - z.x0) * i) / n + rnd(-14, 14) * s, z.y0 + ((z.y1 - z.y0) * i) / n + rnd(-14, 14) * s); ctx.lineTo(z.x1, z.y1); ctx.stroke(); }
  for (const r of g.rings) { ctx.strokeStyle = r.col; ctx.globalAlpha = clamp(r.t / 0.4, 0, 1); ctx.lineWidth = 8 * s; ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
  for (const q of g.parts) { ctx.globalAlpha = clamp(q.life / q.max, 0, 1); ctx.fillStyle = q.col; if (q.sq) ctx.fillRect(q.x, q.y, q.r * 1.6, q.r * 1.6); else { ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, TAU); ctx.fill(); } }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  finish(ctx, g, t);
  ctx.restore();
  hud(ctx, g, t);
}

function finish(ctx, g, t) {
  const { w, h } = g;
  ctx.globalCompositeOperation = "lighter";
  ctx.strokeStyle = "rgba(160,200,255,0.22)"; ctx.lineWidth = 1.2; ctx.beginPath();
  for (const r of g.rain) { ctx.moveTo(r.x, r.y); ctx.lineTo(r.x + r.l * 0.15, r.y - r.l); }
  ctx.stroke(); ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "rgba(0,0,0,0.1)"; for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
  const v = ctx.createRadialGradient(w / 2, h / 2, h * 0.4, w / 2, h / 2, Math.max(w, h) * 0.75);
  v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.5)");
  ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
  if (g.flash > 0) { ctx.fillStyle = `rgba(${g.flashCol},${g.flash * 0.45})`; ctx.fillRect(-20, -20, w + 40, h + 40); }
}

function hud(ctx, g, t) {
  const f = g.sc, p = g.p, def = CHARS[g.ch];
  const font = (px) => `${Math.round(px * f)}px Impact, "Arial Black", sans-serif`;
  ctx.textBaseline = "top"; ctx.textAlign = "center"; ctx.fillStyle = "#fff"; ctx.font = font(32);
  ctx.fillText(String(g.score).replace(/\B(?=(\d{3})+(?!\d))/g, ","), g.w / 2, 14 * f);
  const mult = Math.min(5, 1 + Math.floor(g.chain / 4));
  ctx.fillStyle = "#26ffcb"; ctx.font = font(15); ctx.fillText(`WAVE ${g.wave}${mult > 1 ? `    x${mult} CHAIN` : ""}`, g.w / 2, 52 * f);
  const bx = 18 * f, by = g.h - 70 * f, bw = 270 * f;
  ctx.textAlign = "left"; ctx.fillStyle = def.style.accent; ctx.font = font(18); ctx.fillText(`${def.name}  ·  ${def.role.toUpperCase()}`, bx, by - 30 * f);
  ctx.fillStyle = "rgba(0,0,0,0.65)"; ctx.fillRect(bx - 3, by - 3, bw + 6, 18 * f + 6);
  ctx.fillStyle = p.hp / p.max > 0.3 ? "#26ffcb" : "#ff2d4f"; ctx.fillRect(bx, by, bw * clamp(p.hp / p.max, 0, 1), 18 * f);
  ctx.fillStyle = "rgba(0,0,0,0.65)"; ctx.fillRect(bx - 3, by + 24 * f - 3, bw + 6, 10 * f + 6);
  ctx.fillStyle = g.sp >= 1 ? `rgba(255,43,214,${0.7 + 0.3 * Math.sin(t * 8)})` : "#7a3a78"; ctx.fillRect(bx, by + 24 * f, bw * g.sp, 10 * f);
  ctx.font = font(13); ctx.fillStyle = g.sp >= 1 ? "#ff2bd6" : "#9aa4b2"; ctx.fillText(g.sp >= 1 ? `${def.special} READY  [Q]` : def.special, bx + bw + 14 * f, by + 22 * f);
  ctx.textAlign = "right"; ctx.fillStyle = p.dcd > 0 ? "#9aa4b2" : "#ffe600"; ctx.font = font(16);
  ctx.fillText(p.dcd > 0 ? `DASH ${p.dcd.toFixed(1)}s` : "DASH READY  [SHIFT]", g.w - 18 * f, g.h - 44 * f);
  const mods = [p.rapid > 0 && `RAPID ${Math.ceil(p.rapid)}s`, p.shield > 0 && `SHIELD x${p.shield}`].filter(Boolean).join("   ");
  if (mods) { ctx.fillStyle = "#26ffcb"; ctx.font = font(14); ctx.fillText(mods, g.w - 18 * f, g.h - 68 * f); }
  if (g.boss) { const bw2 = Math.min(g.w * 0.5, 520 * f), x = g.w / 2 - bw2 / 2, y = 84 * f; ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(x - 3, y - 3, bw2 + 6, 14 * f + 6); ctx.fillStyle = "#ff2d4f"; ctx.fillRect(x, y, bw2 * clamp(g.boss.hp / g.boss.max, 0, 1), 14 * f); ctx.fillStyle = "#fff"; ctx.font = font(12); ctx.textAlign = "center"; ctx.fillText("MECH-9", g.w / 2, y + 18 * f); }
  if (g.banner.t > 0) { ctx.globalAlpha = clamp(g.banner.t, 0, 1); ctx.textAlign = "center"; ctx.fillStyle = "#ff2bd6"; ctx.font = font(54); ctx.fillText(g.banner.text, g.w / 2, g.h * 0.28); ctx.globalAlpha = 1; }
  const a = g.aim; ctx.strokeStyle = "#ff2bd6"; ctx.lineWidth = 2 * f; ctx.beginPath(); ctx.arc(a.x, a.y, 11 * f, 0, TAU);
  ctx.moveTo(a.x - 20 * f, a.y); ctx.lineTo(a.x - 6 * f, a.y); ctx.moveTo(a.x + 6 * f, a.y); ctx.lineTo(a.x + 20 * f, a.y); ctx.moveTo(a.x, a.y - 20 * f); ctx.lineTo(a.x, a.y - 6 * f); ctx.moveTo(a.x, a.y + 6 * f); ctx.lineTo(a.x, a.y + 20 * f); ctx.stroke();
}

/* ---------- character card portraits ---------- */
export function portrait(ctx, w, h, id, t, on) {
  const def = CHARS[id];
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#150a2e"); g.addColorStop(1, on ? "#4a1560" : "#1a0e30");
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const r = ctx.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h * 0.45, w * 0.7);
  r.addColorStop(0, `${def.style.accent}55`); r.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = r; ctx.fillRect(0, 0, w, h);
  const s = h / 150;
  human(ctx, { x: w / 2 - 6, y: h - 12, s, face: 1, t, st: def.style, weapon: def.weapon, aim: -0.15, moving: false, cyberArm: true });
}
