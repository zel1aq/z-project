/* ================= 湖中八幕：把設定演出來（2026-12-23 Claude Code） ================= */
/* 使用者：「希望能將背景設定都用上（光語言、寄生物、不同派系）」。
   原本展場只有派系標籤和瞬間換型態，看不到葉胞搬家、各派在做什麼、光在說什麼。這裡做三件事：
   1. 八幕：寄生、保皇黨、共和黨、守冰派、模仿者、捕食、融合、老死。演員是湖裡真的水母，結果走 rules.js 的 infect／eat／fuse／老死分裂。
   2. 光語言：各派口號和情境字真的用身體閃出來、叫出來（字根照交接檔 2026-11-18 定案），畫面上不翻譯。
   3. 零葉圍攻（機制設計.md 第 11 題已定，原本只有玩家版 zero.js 有）：零葉纏住十六葉或共和黨滿 6 秒，拿 32 段變回一葉。
   葉胞畫成四點一組（一片葉片的 a、b、c、d 四段），沿觸手從一隻流進另一隻。
   要放在所有腳本最後載入。全域名稱以 LO／lo 開頭。操作：N 或「下一幕」；網址 ?scene=1～8 直接看某一幕。 */

var LO = { on: false, S: null, idx: 0, turn: 0, st: [], sT: 0, el: {}, last: 0, grow: [] };

/* ---- 1. 小工具 ---- */
function loC(j) { return SEEN.get(j.id); }
function loSee(j) { const c = loC(j); if (c) return c.p; const q = toXY(j.s, j.w); return [q[0], q[1], j.z]; }
function loPut(j, p) {
  const q = toSW(p[0], p[1]); j.s = q[0]; j.w = q[1]; j.z = j.z0 = p[2];
  j._ps = j.s; j._pw = j.w; j._pz = j.z; j._pph = j.ph; j.v = j.vz = j.om = 0;
  const c = loC(j); if (c) { c.p[0] = p[0]; c.p[1] = p[1]; c.p[2] = p[2]; c.crA = null; c.crB = null; c.hs = [0, 0, 1]; c.vis = 1; }
}
function loFree(j) { return !j.me && !j.king && !j.guard && !j.prince && j.st !== 'dead' && j.st !== 'shell' && !j._lo; }
/* 找一隻符合的；湖裡剛好沒有時，拿別隻來改（總數不變） */
function loFind(st, n, fac) {
  const L = SIM.JEL.filter(loFree), ok = j => j.st === st && (st !== 'leaf' || j.n === n) && (!fac || j.fac === fac);
  let j = L.filter(ok).sort((a, b) => (b.age || 0) - (a.age || 0))[0];
  if (!j) {
    j = L.filter(x => x.st === 'leaf' && x.n === n)[0] || L.filter(x => x.st === 'leaf' && x.n === 1)[0] || L.filter(x => x.st === 'primal')[0];
    if (!j) return null;
    if (st === 'leaf') { SIM.setLeaf(j, n || 1); if (fac) j.fac = fac; }
    else if (st === 'zero') { if (j.st !== 'leaf') SIM.setLeaf(j, 1); j.st = 'zero'; j.n = 0; j.k = 1; if (fac) j.fac = fac; j.lastHurt = SIM.T; }
    else return null;
  }
  j._lo = true; return j;
}
/* 這一點附近有沒有岩柱、垂冰或地標（COV 是 cover.js、bioHit 是 biomes.js） */
function loBlocked(s, w, z, m) {
  if (typeof bioHit === 'function' && bioHit(s, w, z, m)) return true;
  if (typeof COV !== 'undefined' && COV.bins) for (let b = Math.floor(s / 10) - 1, e = b + 2; b <= e; b++) for (const o of COV.bins[b] || []) if (z > o.z0 - 900 && z < o.z1 + 900 && Math.hypot(s - o.s, w - o.w) < o.r + m) return true;
  return false;
}
/* 在某一區找一塊夠深、鏡頭前面沒有東西擋住的水。鏡頭在南側（s 較大）往北看 */
function loSpot(z, up, dist) {
  const D = dist / U; let keep = null;
  for (let t = 0; t < 260; t++) {
    const q = SIM.randomSpot(z), zi = exIceAt(q[0], q[1]), zb = exBedAt(q[0], q[1]);
    if (zi - zb < 6200) continue;
    const pz = up ? zi - 1250 : Math.max(zb + 2800, zi - 3600);
    let ok = true;
    for (let i = -2; i <= 5 && ok; i++) { const s = q[0] + D * i / 4.4, hw = 0.5 + 0.62 * Math.max(0.35, D - D * i / 4.4); for (let k = -2; k <= 2 && ok; k++) { const w = q[1] + hw * k / 2; if (i < 5 && Math.abs(k) < 2 && !exPointInLakeSafe(s, w, 0.6) || loBlocked(s, w, pz, 0.45)) ok = false; } }
    const p = toXY(q[0], q[1]); if (ok) return [p[0], p[1], pz];
    if (!keep && !loBlocked(q[0], q[1], pz, 1.2)) keep = [p[0], p[1], pz];
  }
  if (keep) return keep;
  const c = OBS.c; return [c[0], c[1], c[2]];
}
function loEase(u) { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }

/* ---- 2. 旁白與光語言 ---- */
(function() {
  const css = document.createElement('style');
  css.textContent = `
  #loCap{position:fixed;left:clamp(24px,3vw,64px);bottom:clamp(28px,5vh,64px);max-width:min(620px,70vw);z-index:11;pointer-events:none;opacity:0;transition:opacity .8s;text-shadow:0 0 14px #020610,0 0 4px #020610}
  #loCap.on{opacity:1}
  #loCap b{display:block;font:500 clamp(21px,1.75vw,36px)/1.35 var(--serif);letter-spacing:.1em;color:#f2f8ff}
  #loCap p{margin:.45em 0 0;font:400 clamp(15px,1.15vw,24px)/1.75 var(--sans);letter-spacing:.05em;color:rgba(218,233,252,.92);transition:opacity .5s}
  body.loon #exTag,#exLL{display:none}
  @media (max-width:1100px){#loCap{bottom:92px}}
  @media (max-width:640px){#loCap{left:16px;bottom:112px;max-width:calc(100vw - 32px)}}`;
  document.head.appendChild(css);
  const cap = document.createElement('div'); cap.id = 'loCap'; cap.innerHTML = '<b></b><p></p>';
  document.body.appendChild(cap);
  LO.el = { cap, b: cap.firstChild, p: cap.lastChild };
})();
function loText(t) {
  const p = LO.el.p; if (p.textContent === t) return;
  p.style.opacity = '0'; clearTimeout(LO.tt);
  LO.tt = setTimeout(() => { p.textContent = t; p.style.opacity = '1'; }, p.textContent ? 420 : 0);
}
/* 指定要說的字根；說出來只有身體的閃光和聲音，不翻成文字（2026-12-23 使用者：不要讓光語言變中文） */
var loSlogan0 = sdSloganOf; sdSloganOf = function(j) { return j && j._loW ? j._loW : loSlogan0(j); };
function loSay(j, words) {
  if (!j || j.st !== 'leaf') return;
  j.dark = false; j._loW = words; SD.fullLockUntil = 0;
  sdSpeakFull(j, 0.42); j._loW = null;
}
/* 左下角原本的「一葉 · ◉◉ ●· 「去天」」也不顯示 */
var loBeat0 = window.exOnLightBeat; window.exOnLightBeat = function(j, m) { loBeat0(j, m && m.line ? Object.assign({}, m, { line: '' }) : m); };

/* ---- 3. 葉胞搬家（2026-12-24 使用者：那串光點很詭異，刪掉）----
   改成身體自己的光：給的那隻葉片一亮，光沿著口腕和觸手往下跑到末端；接著對方的觸手從末端亮起，光往上跑進身體，葉片跟著亮。重複幾次。
   只有國王進食的浮游生物（food）還是畫成細小的點 */
function loFlow(a, b, dur, n, food) { LO.st.push({ a, b, t: 0, dur, n: n || 16, food: !!food, r: Array.from({ length: n || 16 }, () => [Math.random(), Math.random(), Math.random()]), hit: 0 }); }
function loDraw(dt, VP, eye) {
  if (!LO.st.length || !P.jet) return;
  const D = LO.pd = LO.pd || [], E = LO.pe = LO.pe || []; D.length = E.length = 0;
  for (let q = LO.st.length - 1; q >= 0; q--) {
    const s = LO.st[q];
    if (!s.food) continue;
    const A = Array.isArray(s.a) ? s.a : loSee(s.a), B = loSee(s.b), kb = (loC(s.b) || { k: 1 }).k || 1, ka = Array.isArray(s.a) ? 0 : (loC(s.a) || { k: 1 }).k || 1;
    const dx = B[0] - A[0], dy = B[1] - A[1], dl = Math.hypot(dx, dy) || 1, nx = -dy / dl, ny = dx / dl;
    for (let i = 0; i < s.n; i++) {
      const r = s.r[i], tr = 2.0 + r[0] * 0.6, u0 = (s.t - (i + r[1] * 0.8) / s.n * s.dur) / tr; if (u0 <= 0 || u0 >= 1) continue;
      const u = loEase(u0), v = 1 - u, sag = s.food ? 60 : 170 * Math.max(ka, 0.9) * 1.5 + 90 * r[2], w = Math.sin(u * 3.1416);
      const side = (r[1] - 0.5) * 190 * w + 26 * Math.sin(s.t * 1.7 + i * 2.1) * w, lift = (r[2] - 0.5) * 150 * w;
      const x = A[0] * v + B[0] * u + nx * side, y = A[1] * v + B[1] * u + ny * side, z = A[2] * v + B[2] * u - sag * w + lift + 34 * kb * u;
      const br = Math.min(1, u0 * 7) * Math.min(1, (1 - u0) * 6);
      if (s.food) { D.push(x, y, z, 12000 + 6000 * r[0]); E.push(0.7 * br, 0.55, 0, 0); continue; }
      D.push(x, y, z, 52000); E.push(0.26 * br, 0.75, 0, 0);
      const sp = s.t * 1.5 + i, rr = 27 + 6 * r[0];
      for (let k = 0; k < 4; k++) { const a = sp + k * 1.5708; D.push(x + Math.cos(a) * rr * nx, y + Math.cos(a) * rr * ny, z + Math.sin(a) * rr, 13500); E.push(1.35 * br, 0.10, 0, 0); }
      if (u0 > 0.86) s.hit = 1;
    }
    if (s.hit && s.b.st) { s.hit = 0; s.b._exLeafFl = Math.max(s.b._exLeafFl || 0, 0.55); }
  }
  const cnt = D.length >> 2; if (!cnt) return;
  if (!LO.bD) { LO.bD = gl.createBuffer(); LO.bE = gl.createBuffer(); }
  gl.bindBuffer(gl.ARRAY_BUFFER, LO.bD); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(D), gl.DYNAMIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, LO.bE); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(E), gl.DYNAMIC_DRAW);
  const o = P.jet; gl.useProgram(o.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
  gl.uniformMatrix4fv(o.u.uVP, false, VP); gl.uniform3fv(o.u.uEye, eye); gl.uniform1f(o.u.uPix, FB.H * 0.0018); gl.uniform1f(o.u.uDim, 1);
  attr(o.a.aD, LO.bD, 4); attr(o.a.aE, LO.bE, 4); gl.drawArrays(gl.POINTS, 0, cnt); off(o);
}
var loRings0 = exDrawLightRings; exDrawLightRings = function(dt, VP, eye) { loRings0(dt, VP, eye); loPulse(dt); loDraw(dt, VP, eye); };
function loPulse(dt) {
  for (const j of LO.pj || []) j._pu = null; LO.pj = [];
  for (const s of LO.st) {
    if (s.food || Array.isArray(s.a)) continue;
    const T = 1.9, n = Math.max(2, Math.round(s.dur / 1.3)), k = Math.min(n - 1, Math.floor(s.t / 1.3)), u = (s.t - k * 1.3) / T, put = (j, x, v) => { if (!j._pu || j._pu[1] < v) j._pu = [x, v]; LO.pj.push(j); };
    for (let w = Math.max(0, k - 1); w <= k; w++) {   /* 前一道還沒進到對方，下一道已經出發 */
      const p = (s.t - w * 1.3) / T; if (p < 0 || p > 1.25) continue;
      if (s.k !== k && w === k) { s.k = k; s.a._exLeafFl = Math.max(s.a._exLeafFl || 0, 0.75); }
      if (p < 0.55) put(s.a, p / 0.5, Math.min(1, p * 9) * 1.15); if (p > 0.45 && p < 1.05) put(s.b, 1 - (p - 0.45) / 0.55, Math.min(1, (p - 0.45) * 9) * 1.3);
      if (p > 0.98 && s.h !== w) { s.h = w; s.b._exLeafFl = Math.max(s.b._exLeafFl || 0, 0.95); }
    }
  }
}
function loBurst(j, kind) { window.exOnLightBeat(j, { lv: 1.15, leaf: -1, kind: kind || 'fuse', line: '' }); }
/* 換了階層的身體慢慢長到新的大小，不要一格就變大 */
function loGrow(j, from) { LO.grow.push({ j, from, t: 0 }); }

/* ---- 4. 八幕 ---- */
/* 演員的位置用「離場景中心多遠」寫：x 是畫面左右，y 是前後，z 是上下 */
var LO_SC = [
  { id: '寄生', title: '那個地方', zone: 1, dist: 2700, dur: 30,   /* 簡報的謎底在這一幕揭曉（2026-12-24 使用者） */
    cast(S) { S.a = loFind('leaf', 1); S.b = loFind('primal', 0); return S.a && S.b; },
    pos(S) { return [[S.a, -1150, 0, 120], [S.b, 760, 0, 0]]; },
    at: [
      [0, S => loText('原絲水母從來沒有離開過這座湖。')],
      [2.5, S => { S.go(S.a, -560, 0, 90); S.go(S.b, 540, 0, -20); }],
      [6, S => { loText('有東西順著觸手，住進牠的身體。'); loFlow(S.a, S.b, 4.2, 30); }],
      [10.6, S => { S.b.fac = S.a.fac; SIM.infect(S.a, S.b); loBurst(S.b); loText('牠長出葉片，開始發光，也開始記得一個沒去過的地方。'); }],
      [12.6, S => loSay(S.b, [1])],
      [17, S => { loText('去過那裡的不是水母，是住進來的這個。'); loBurst(S.b, 'head'); }],
      [22, S => { LO.told = true; LO.el.b.textContent = '葉胞(Folio)'; loText('牠原本住在海裡，靠住進別人的身體活下去。'); loBurst(S.a, 'head'); loBurst(S.b, 'head'); }]] },
  { id: '保皇黨', title: 'Kinguard', fort: true, dist: 3500, pitch: 0.02, dur: 22,
    cast(S) { S.k = SIM.KING; if (!S.k || !loC(S.k)) return false; return true; },
    at: [
      [0, S => { loText('記憶集中給國王，堡壘周圍的食物也先給牠。'); S.eat(); }],
      [1.6, S => loSay(S.k, [9, 12])],
      [5.5, S => S.eat()],
      [8, S => { loText('牠們想穿過冰層，到上面的世界。'); loSay(S.k, [9, 12]); }],
      [11, S => S.eat()], [16, S => S.eat()]] },
  { id: '共和黨', title: 'Republican', zone: 3, dist: 4500, dur: 23,
    cast(S) { S.a = loFind('leaf', 16, 'repub'); S.z = [0, 1, 2, 3].map(() => loFind('zero', 0, 'repub')); return S.a && S.z.every(x => x); },
    pos(S) { return [[S.a, 0, 0, 200], [S.z[0], -2300, -200, -250], [S.z[1], -1900, 500, 420], [S.z[2], 2200, -300, -100], [S.z[3], 1900, 450, 520]]; },
    at: [
      [0, S => loText('記憶屬於全體，十六葉只能當一陣子。')],
      [1.2, S => loSay(S.a, [1, 2])],
      [2, S => { S.go(S.z[0], -960, -200, -260); S.go(S.z[1], -820, 420, 260); S.go(S.z[2], 960, -200, -180); S.go(S.z[3], 820, 420, 320); }],
      [7, S => loText('失去葉片的零葉水母纏上來，牠不掙開。')],
      [8.5, S => S.z.forEach((z, i) => S.later(i * 550, () => loFlow(S.a, z, 3.4, 18)))],
      [13, S => S.z.forEach((z, i) => S.later(i * 550, () => { if (z.st !== 'zero') return; loRegain(S.a, z); loBurst(z); }))],
      [15, S => loText('葉片還給牠們，四隻又亮了。')],
      [18.6, S => [S.a].concat(S.z).forEach(j => loBurst(j, 'head'))]] },
  { id: '守冰派', title: 'Iceguard', zone: 4, up: true, dist: 3300, pitch: -0.26, dur: 21,
    cast(S) { S.a = loFind('leaf', 4, 'ice'); S.f = [0, 1, 2, 3].map(() => loFind('leaf', 1, 'ice')); return S.a && S.f.every(x => x); },
    pos(S) { return [[S.a, 0, 0, -500], [S.f[0], -1150, 250, -900], [S.f[1], -620, 760, -650], [S.f[2], 700, 620, -800], [S.f[3], 1250, 150, -950]]; },
    at: [
      [0, S => { loText('牠們守在冰底下，不讓誰打破它。'); S.go(S.a, 0, 0, 130); S.go(S.f[0], -1000, 250, -230); S.go(S.f[1], -540, 700, 60); S.go(S.f[2], 620, 580, -40); S.go(S.f[3], 1080, 150, -280); }],
      [2.5, S => loSay(S.a, [7, 12])],
      [7, S => loText('由最年長的帶頭。身體會死，牠們想靠記憶傳承，讓靈魂永遠留在湖裡。')],
      [13.5, S => S.f.forEach((j, i) => S.later(i * 420, () => loBurst(j, 'head')))]] },
  { id: '模仿者', title: 'Copycat', zone: 5, dist: 3300, dur: 26,
    cast(S) { S.a = loFind('leaf', 4, 'copy'); S.b = loFind('leaf', 4, 'royal'); S.c = loFind('leaf', 1, 'royal'); return S.a && S.b && S.c; },
    pos(S) { return [[S.a, 760, 0, 120], [S.b, -1500, 0, 160], [S.c, -2150, 150, -330]]; },
    at: [
      [0, S => loText('牠沒有自己的派系，借用 Kinguard 的口號混進去。')],
      [1, S => { loSay(S.a, [9, 12]); S.go(S.b, -480, 0, 130); S.go(S.c, -1330, 150, -330); }],
      [10.8, S => { loText('光可以學，身體學不來，靠近就看得出來。'); loSay(S.b, [7, 6]); }],
      [19.6, S => { loText('被認出來了。牠熄掉光，離開。'); S.a.dark = true; S.a.darkT = 14; S.dark = S.a; S.go(S.a, 3600, 900, -900, 0.55); }]] },
  { id: '捕食', title: '葉多吃葉少', zone: 2, dist: 2900, dur: 21,
    cast(S) { S.a = loFind('leaf', 4); S.b = loFind('leaf', 1); return S.a && S.b; },
    pos(S) { return [[S.a, -1700, 0, 260], [S.b, 520, 0, -60]]; },
    at: [
      [0, S => { loText('四葉靠近，一葉一直閃光示警。'); loSay(S.b, [15]); }],
      [1.5, S => S.go(S.a, -330, 0, 200)],
      [9, S => { loText('葉胞(Folio)換了宿主。'); loFlow(S.b, S.a, 3.6, 30); }],
      [13, S => { S.a.empty = Math.max(S.a.empty, SIM.needEmpty(S.a, S.b)); SIM.eat(S.a, S.b); loBurst(S.a); }],
      [14, S => loText('被吃的沒有死，不過牠失去葉片，慢慢忘了自己是誰。')]] },
  { id: '融合', title: '融合', zone: 1, dist: 4700, dur: 25,
    cast(S) { S.a = loFind('leaf', 4); if (!S.a) return false; S.f = [0, 1, 2].map(() => loFind('leaf', 4, S.a.fac)); return S.f.every(x => x); },
    pos(S) { return [[S.a, 0, 0, 240], [S.f[0], -1650, 100, 0], [S.f[1], 1650, 0, 60], [S.f[2], 250, 1500, -200]]; },
    at: [
      [0, S => { loText('四隻同階的聚在一起，只會留下一隻。'); loSay(S.a, [10, 2]); }],
      [3, S => { S.go(S.f[0], -1080, 60, 40); S.go(S.f[1], 1080, 0, 70); S.go(S.f[2], 420, 1050, -120); }],
      [10.6, S => { loText('同步閃三次，表示同意。'); for (let r = 0; r < 3; r++) S.later(r * 560, () => [S.a].concat(S.f).forEach(j => loBurst(j))); sdFuseSound(S.a); }],
      [13, S => S.f.forEach(j => loFlow(j, S.a, 3.2, 20))],
      [17, S => { S.a.E = 1; S.f.forEach(j => j.E = 0.8); S.mute = true; const k0 = SIM.JEL.length; SIM.fuse([S.a].concat(S.f)); S.mute = false; loGrow(S.a, 1.634 / 2.619); loBurst(S.a);
        S.go(S.f[0], -1650, -150, -420, 0.2); S.go(S.f[1], 1650, -150, -380, 0.2); S.go(S.f[2], 900, 1500, -700, 0.2);
        SIM.JEL.slice(k0).forEach((c, i) => { loGrow(c, 0.25); S.add(c, [-2050, 2050, -1300, 1500][i % 4], [900, 900, 2000, 2000][i % 4], [350, 450, 720, 660][i % 4]); });
        loText('贏的長成十六葉，拿走全部葉片。輸的三隻變成零葉。'); }]] },
  { id: '老死', title: '老死', zone: 2, dist: 3000, dur: 24,
    cast(S) { S.a = loFind('leaf', 4); return !!S.a; },
    pos(S) { return [[S.a, 0, 0, 200]]; },
    at: [
      [0, S => loText('原絲水母不會老。長了葉片以後，能量都拿去長大，身體就會老。')],
      [6.5, S => { loBurst(S.a); S.a.fuseCd = 9; const k0 = SIM.JEL.length; S.end = S.a; S.a.life = 0; S.k0 = k0; }],
      [6.9, S => { const kids = SIM.JEL.filter(c => c.st === 'leaf' && c.n === 1 && c.age < 1.2 && Math.hypot(c.s - S.a.s, c.w - S.a.w) < 1.4).slice(0, 4); S.kids = kids;
        kids.forEach((c, i) => { c._lo = true; loGrow(c, 0.45); S.add(c, [-760, 760, -330, 380][i], [0, 80, 520, 560][i], [260, 330, 560, 80][i]); });
        loText('四葉老死，分成四隻一葉，沒有一隻覺得自己是牠。'); }],
      [16, S => (S.kids || []).forEach((j, i) => S.later(i * 380, () => loBurst(j, 'head')))]] }
];
/* 融合的三聲和聲只在發聲處放一次（閃光由四隻一起閃） */
var loFuse0 = sdFuse; sdFuse = function(j) { if (LO.S && LO.S.mute) return; loFuse0(j); };
function sdFuseSound(j) { loFuse0(j); }

/* 零葉拿回葉片：接住 32 段（8 節 × 4），從對方葉片裡扣掉；十六葉一節 64 段、四葉一節 16 段 */
function loRegain(a, z) {
  a.frac = (a.frac || 0) - 32 / (4 * a.n); while (a.frac < 0 && a.nodes > 1) { a.frac += 1; a.nodes--; a.empty++; }
  if (a.frac < 0) a.frac = 0;
  SIM.setLeaf(z, 1); z.nodes = 8; z.empty = 0; z.E = Math.max(0.55, z.E); z.fl = 1; z.fuseCd = 30; if (SIM.EV) SIM.EV.regain++;
}
/* 平常的湖裡也會自己發生：零葉貼住十六葉或共和黨滿 6 秒 */
function loSiege(dt) {
  LO.sT += dt; if (LO.sT < 0.5) return; const h = LO.sT; LO.sT = 0;
  const L = SIM.JEL, Z = L.filter(j => j.st === 'zero' && !j._lo && !j.me); if (!Z.length) return;
  const A = L.filter(j => j.st === 'leaf' && !j._lo && j.nodes > 3 && (j.n === 16 || j.fac === 'repub' && j.n === 4));
  for (const z of Z) {
    let near = null; for (const a of A) if (Math.abs(a.z - z.z) < 1300 && Math.hypot(a.s - z.s, a.w - z.w) < SIM.touchD(a, z) * 0.6 && a.nodes > 3) { near = a; break; }
    if (!near) { z._loT = 0; continue; }
    if (!z._loT && loC(z) && loC(z).d < 12000) loFlow(near, z, 4.5, 12);
    z._loT = (z._loT || 0) + h; if (z._loT >= 6) { z._loT = 0; loRegain(near, z); if (loC(z) && loC(z).d < 14000) loBurst(z); }
  }
}

/* 各派都看得到（2026-12-24）：北端食物最多，放著跑兩三百年全湖就幾乎只剩保皇。設定全湖約 6000 隻，這裡只逐隻算一百多隻，
   所以某一派太少時，讓鏡頭外一隻保皇離開、換一隻從遠處遷進那一派的地盤。總數不變，不動畫面裡的、國王、護衛和正在演的 */
var LO_HOME = { repub: [3, 0.20], ice: [4, 0.18], copy: [5, 0.11] };
function loBalance(first) {
  const L = SIM.JEL.filter(j => j.st === 'leaf' && !j.me), N = L.length, n = {}; if (N < 12) return false;
  for (const j of L) n[j.fac] = (n[j.fac] || 0) + 1;
  let f = null, lack = 0; for (const k in LO_HOME) { const d = LO_HOME[k][1] - (n[k] || 0) / N; if (d > lack) { lack = d; f = k; } }
  if (!f || lack < 0.02) return false;
  const top = Object.keys(n).sort((a, b) => n[b] - n[a])[0], C = L.filter(j => j.fac === top && loFree(j) && !(j.goal && j.goal.sl != null) && (first || !loC(j) || loC(j).d > 15000)); if (!C.length) return false;
  const j = C[Math.floor(Math.random() * C.length)], q = SIM.randomSpot(LO_HOME[f][0]), p = toXY(q[0], q[1]); if (!first && EYEW && Math.hypot(p[0] - EYEW[0], p[1] - EYEW[1]) < 14000) return false;
  j.fac = f; j.g = SIM.randGene(); if (typeof exEnrichGene === 'function') exEnrichGene(j.g); j._psy = null; j._fear = 0;
  j.home = LO_HOME[f][0]; j.homeS = q[0]; j.homeW = q[1]; j.goal = j.tgt = null; loPut(j, [p[0], p[1], Math.max(exBedAt(q[0], q[1]) + 2200, exIceAt(q[0], q[1]) - 900 - Math.random() * 2600)]);
  const c = loC(j); if (c) { c.crVk = null; c.crVn = null; c.crVp = null; }
  return true;
}

/* ---- 5. 開演與收場 ---- */
function loCan() { return typeof ICV === 'undefined' || ICV.mode === 'off'; }
function loStart(i) {
  loEnd(); if (!EX.ready || !loCan()) return false;
  const D = LO_SC[i], S = { D, t: 0, i: 0, hold: new Map(), q: [], P: null };
  LO.idx = (i + 1) % LO_SC.length;
  if (!D.cast(S)) { SIM.JEL.forEach(j => { if (j._lo) j._lo = false; }); return false; }
  if (D.fort) { const fc = toXY(SIM.FORT.s, SIM.FORT.w); const k = loSee(S.k); S.P = [k[0], k[1], k[2] + 60]; S.yaw = -0.40; }
  else { S.P = loSpot(D.zone, D.up, D.dist); S.yaw = -1.5708; }
  S.w = (x, y, z) => [S.P[0] + x, S.P[1] + y, S.P[2] + z];
  S.go = (j, x, y, z, v) => S.hold.set(j, { p: S.w(x, y, z), v: v || 0.3 });
  S.later = (ms, f) => S.q.push([S.t + ms / 1000, f]);
  S.add = (j, x, y, z) => { j._lo = true; S.go(j, x, y, z); };
  S.eat = () => { for (const y of [-900, 0, 800]) loFlow([S.P[0] + 2700 + Math.random() * 500, S.P[1] + y, S.P[2] + 500 + Math.random() * 500], S.k, 4.6, 14, true); };
  if (!D.fort) {
    /* 場地先清空，免得別隻穿過演員 */
    const q = toSW(S.P[0], S.P[1]);
    for (const j of SIM.JEL) if (loFree(j) && Math.hypot(j.s - q[0], j.w - q[1]) < 2.6) { const a = Math.atan2(j.w - q[1], j.s - q[0]), s = q[0] + Math.cos(a) * 4.2, w = q[1] + Math.sin(a) * 4.2; if (inLake(s, w)) { const p = toXY(s, w); loPut(j, [p[0], p[1], j.z]); } }
    for (const [j, x, y, z] of D.pos(S)) { j.dark = false; j.disguise = 0; j.alarm = 0; j.infCd = j.eatCd = j.fuseCd = 9; j.safe = true; loPut(j, S.w(x, y, z)); S.go(j, x, y, z); }
  }
  LO.S = S; LO.st.length = 0;
  S.C = D.fort ? S.P : [S.P[0], S.P[1], S.P[2] + 210];
  EX.shot = LO.shot = { k: 'lore', j: null, p: S.C, hold: D.dur + 1, dist: D.dist };
  OBS.c = S.C.slice(); OBS.g = S.C.slice(); EX.safeEye = null;
  EX.yaw = EX.tYaw = S.yaw - 0.12; EX.pitch = EX.tPitch = D.pitch == null ? -0.05 : D.pitch; EX.dist = EX.tDist = D.dist * (D.fort ? 1 : 1.12);
  if (typeof exCutFade === 'function') exCutFade();
  SD.soloT = SD.farT = 99;
  LO.el.b.textContent = D.title; LO.el.p.textContent = ''; LO.el.cap.classList.add('on'); document.body.classList.add('loon');
  return true;
}
function loEnd() {
  const S = LO.S; if (!S) return; LO.S = null; LO.shot = null;
  for (const j of SIM.JEL) if (j._lo) { j._lo = false; j.safe = false; j.goal = null; j.gT = 1; j.tT = 0.4; j.infCd = 12; j.eatCd = 10; j.fuseCd = Math.max(j.fuseCd, 25); }
  LO.el.cap.classList.remove('on'); document.body.classList.remove('loon');
  SD.soloT = 1.5; SD.farT = 5;
}
function loStep(dt) {
  for (let i = LO.grow.length - 1; i >= 0; i--) { const g = LO.grow[i], c = loC(g.j); g.t += dt / 2.4; if (c) c.sc = g.from + (1 - g.from) * loEase(g.t); if (g.t >= 1) { if (c) c.sc = 1; LO.grow.splice(i, 1); } }
  for (let i = LO.st.length - 1; i >= 0; i--) if ((LO.st[i].t += dt) > LO.st[i].dur + 2.6) LO.st.splice(i, 1);
  const S = LO.S; if (!S) return;
  if (EX.shot !== LO.shot || !loCan() || EX.spdIdx > 0) { loEnd(); if (EX.shot && EX.shot.k === 'lore') EX.shot.hold = 0; return; }
  S.t += dt; EX.cd = Math.max(EX.cd, 1.2);
  while (S.i < S.D.at.length && S.D.at[S.i][0] <= S.t) S.D.at[S.i++][1](S);
  /* 路過的不會在這時候吃掉或感染演員 */
  const oq = toSW(S.P[0], S.P[1]);
  if (!S.D.fort) for (const j of SIM.JEL) if (!j._lo && j.st === 'leaf' && Math.abs(j.s - oq[0]) < 5 && Math.abs(j.w - oq[1]) < 5) { j.eatCd = Math.max(j.eatCd, 1); j.infCd = Math.max(j.infCd, 1); j.fuseCd = Math.max(j.fuseCd, 1); }
  S.q = S.q.filter(e => e[0] > S.t || (e[1](), false));
  for (const [j, h] of S.hold) {
    if (j.st === 'dead') { S.hold.delete(j); continue; }
    const q = toSW(h.p[0], h.p[1]), ds = q[0] - j.s, dw = q[1] - j.w, d = Math.hypot(ds, dw);
    h.k = Math.min(1, (h.k || 0) + dt * 0.7);   /* 慢慢起步 */
    if (d > 1e-4) { const m = Math.min(1, Math.min(h.v, d * 1.5) * h.k * dt / d); j.s += ds * m; j.w += dw * m; }
    if (d > 0.12) { let a = Math.atan2(dw, ds) - j.th; a = Math.atan2(Math.sin(a), Math.cos(a)); j.th += a * Math.min(1, dt * 1.1); }
    j.z += Math.max(-260, Math.min(260, (h.p[2] - j.z) * 0.8)) * dt * h.k;
    j.v *= Math.exp(-dt * 5); j.vz *= Math.exp(-dt * 3);
    j.tgt = null; j.flee = false; j.tT = 1; j.goal = { k: 'lore', p: null, z: h.p[2], t: 9 }; j.safe = true; j.wait = 0;
    j.E = Math.max(j.E, 0.66); if (S.end !== j) j.life = Math.max(j.life, 40); if (S.dark !== j) j.dark = false;
    j.infCd = j.eatCd = j.fuseCd = j.birthCd = 9; j.next = Math.max(j.next, 4); j.reply = -1; j.cool = 9;
  }
}
var loWorld0 = exStepWorld; exStepWorld = function(dt) { loWorld0(dt); if (!EX.ready) return; if (!LO.b0) { LO.b0 = true; for (let i = 0; i < 60 && loBalance(true); i++); } LO.bT = (LO.bT || 0) + dt; if (LO.bT > 3) { LO.bT = 0; loBalance(false); } loStep(dt); loSiege(dt * (EX.spds[EX.spdIdx] || 1)); };
var loCam0 = exStepCam; exStepCam = function(dt, now) {
  loCam0(dt, now); const S = LO.S; if (!S || !EX.auto) return;
  EX.tYaw = S.yaw - 0.12 + (S.D.fort ? 0.2 : 0.30) * loEase(S.t / S.D.dur); EX.tPitch = (S.D.pitch == null ? -0.05 : S.D.pitch) + 0.02 * Math.sin(now * 0.3); EX.tDist = S.D.dist;
};
/* 自動導演：一個原本的鏡頭，接兩幕 */
var loDir0 = exNextDirectorShot; exNextDirectorShot = function() {
  if (!LO.boot) { LO.boot = true; const n = parseInt(new URLSearchParams(location.search).get('scene'), 10); if (n >= 1 && n <= LO_SC.length) { LO.idx = n - 1; LO.turn = 1; } }
  const t = LO.turn++; loEnd();
  if (t % 3 && EX.auto && EX.spdIdx === 0 && loCan()) for (let k = 0; k < 3; k++) if (loStart(LO.idx)) return;
  loDir0();
};
function loNext() { exTouch(); if (!loCan()) return; EX.auto = true; EX.spdIdx = 0; exSyncBtns(); LO.turn = 2;
  if (!LO.told && !(LO.S && LO.S.D.id === '寄生')) LO.idx = 0;   /* 謎底還沒播完過，就先播謎底 */
  for (let k = 0; k < 3; k++) if (loStart(LO.idx)) return; }
var loReset0 = exSoftReset; exSoftReset = function() { loEnd(); LO.turn = 0; LO.idx = 0; LO.told = false; LO.st.length = 0; loReset0(); };
(function() {
  const bar = document.getElementById('exBar'); if (!bar) return;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'exBtn'; b.id = 'loBtn'; b.textContent = '下一幕'; b.title = '那個地方、Kinguard、Republican、Iceguard、Copycat、捕食、融合、老死（鍵盤 N）';
  const a = document.getElementById('exAutoBtn'); bar.insertBefore(b, a ? a.nextSibling : null);
  b.addEventListener('click', e => { e.stopPropagation(); loNext(); });
  addEventListener('keydown', e => { if (e.code === 'KeyN' && !e.ctrlKey && !e.metaKey && !e.altKey) loNext(); });
})();
/* 族群面板多一行：各派現在有幾隻 */
var loStats0 = exRenderStats; exRenderStats = function() {
  loStats0(); if (!EX.statsOpen) return; const f = { royal: 0, repub: 0, ice: 0, copy: 0 };
  for (const j of SIM.JEL) if (j.st === 'leaf' && !j.me && f[j.fac] != null) f[j.fac]++;
  const el = document.querySelector('#exStats .sub'); if (el) el.insertAdjacentHTML('afterbegin', `Kinguard ${f.royal} · Republican ${f.repub}<br>Iceguard ${f.ice} · Copycat ${f.copy}<br>`);
};
