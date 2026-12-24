/* ================= 點一下湊近，再點一次就變成牠（2026-12-24 Claude Code） =================
   使用者：「點一隻水母可以湊近牠（已經有了），再點一次可以 WASD 控制，很像之前的遊戲，挑幾個合適的功能加進去」。
   從遊戲版挑了五樣：游動與衝刺、發光叫同伴（來＝9 1）、融合升階、碰到原絲讓牠長葉片、吃葉片比自己少的。
   全部走 rules.js 的 infect／eat／fuse。沒人按鍵 40 秒會自己回到自動導演，展場不會卡住。
   接在 life.js 後面載入；拿掉這一行就沒有這個功能。全域名稱以 DR／dr 開頭 */
var DR = { j: null, key: {}, v: [0, 0, 0], idle: 0, pull: [], q: [], busy: 0, t: 0, el: null };

(function() {
  const css = document.createElement('style');
  css.textContent = `
  #drHud{position:fixed;left:clamp(24px,3vw,64px);bottom:clamp(28px,5vh,64px);z-index:12;pointer-events:none;opacity:0;transition:opacity .5s;text-shadow:0 0 14px #020610,0 0 4px #020610;max-width:min(1180px,62vw)}
  #drHud.on{opacity:1}
  #drHud b{display:block;font:500 clamp(20px,1.6vw,34px)/1.35 var(--serif);letter-spacing:.08em;color:#f2f8ff}
  #drHud p{margin:.5em 0 0;font:300 clamp(13px,1vw,20px)/1.9 var(--sans);letter-spacing:.04em;color:rgba(206,226,250,.86)}
  #drHud i{font-style:normal;color:#f4f9ff;border:1px solid rgba(190,216,250,.4);border-radius:3px;padding:.08em .45em;margin:0 .35em 0 .9em}#drHud i:first-child{margin-left:0}
  #drNote{position:fixed;left:50%;top:clamp(24px,4vh,52px);transform:translateX(-50%);z-index:12;pointer-events:none;opacity:0;transition:opacity .45s;font:300 clamp(15px,1.2vw,25px)/1.6 var(--sans);letter-spacing:.08em;color:rgba(232,243,255,.95);text-shadow:0 0 14px #020610,0 0 4px #020610;white-space:nowrap}
  body.dron #exTag,body.dron #loCap{display:none}`;
  document.head.appendChild(css);
  const h = document.createElement('div'); h.id = 'drHud'; h.innerHTML = '<b></b><p></p>'; document.body.appendChild(h);
  const n = document.createElement('div'); n.id = 'drNote'; document.body.appendChild(n); DR.el = { h, b: h.firstChild, p: h.lastChild, n };
})();
function drNote(t, sec) { DR.el.n.textContent = t; DR.el.n.style.opacity = '1'; clearTimeout(DR.nt); DR.nt = setTimeout(() => { DR.el.n.style.opacity = '0'; }, (sec || 3.2) * 1000); }
var DR_NAME = { 1: '一葉', 4: '四葉', 16: '十六葉' };
function drHud() {
  const j = DR.j; if (!j) return; const k = j.st + j.n; if (DR.hk === k) return; DR.hk = k;
  DR.el.b.textContent = '你現在是' + (j.st === 'leaf' ? DR_NAME[j.n] + '的星葉水母' : j.st === 'zero' ? '零葉水母' : '原絲水母');
  const base = '<i>滑鼠</i>看方向<i>W A S D</i>游<i>空白</i>上<i>Z</i>下<i>Shift</i>衝刺';
  DR.el.p.innerHTML = base + (j.st === 'leaf' ? '<i>E</i>發光叫同伴' + (j.n < 16 ? '<i>F</i>融合升階' : '') : '') + '<i>Esc</i>離開<br>' +
    (j.st === 'leaf' ? '碰原絲水母，牠會長出葉片' + (j.n > 1 ? '。碰葉片比你少的，會吃掉牠' : '') : j.st === 'primal' ? '你還不會發光。去碰一隻發光的水母' : '你的葉片沒了，不會發光。去碰十六葉，可以拿回一片');
}
function drStart(j) {
  if (!j || j.st === 'dead' || j.st === 'shell' || !loCan()) return; if (j.king || j.guard) { drNote('國王和護衛要留在堡壘，選別隻試試'); return; }
  loEnd(); DR.j = j; DR.v = [0, 0, 0]; DR.key = {}; DR.idle = 0; DR.mx = null; DR.pull = []; DR.q = []; DR.busy = 0; DR.hk = ''; DR.vz = j.z; j.dark = false; EX.spdIdx = 0;
  EX.shot = DR.shot = { k: 'follow', j, p: null, hold: 999, dist: drDist(j) }; EX.tDist = DR.shot.dist; EX.auto = false; exSyncBtns(); document.body.classList.add('dron'); DR.el.h.classList.add('on'); drHud(); drNote('現在換你游');
}
function drDist(j) { return 1250 * Math.pow(j.k || 1, 0.8) + 250; }
function drEnd(auto) {
  const j = DR.j; if (!j) return; DR.j = null; j.safe = false; j.goal = null; j.gT = 1; for (const p of DR.pull) { p.j.goal = null; p.j._lo = false; p.j.safe = false; } DR.pull = []; DR.q = [];
  document.body.classList.remove('dron'); DR.el.h.classList.remove('on'); if (auto) { EX.auto = true; exSyncBtns(); exNextDirectorShot(); } else EX.manualUntil = performance.now() / 1000 + 12;
}
function drP(j) { const c = loC(j); return c ? c.p : loSee(j); }
function drD(a, b) { const p = drP(a), q = drP(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); }
function drLater(s, f) { DR.q.push([DR.t + s, f]); }
function drMates(r) { const j = DR.j; return SIM.JEL.filter(b => b !== j && b.st === 'leaf' && b.n === j.n && !b.king && !b.guard && !b.prince && drD(j, b) < r).sort((a, b) => drD(j, a) - drD(j, b)); }
/* E：發光說「來」，附近同階的游過來；太遠的從畫面外游進來 */
function drCall() {
  const j = DR.j; if (j.st !== 'leaf') { drNote('沒有葉片，不會發光'); return; } if (DR.busy) return;
  loSay(j, [9, 1]); if (j.n === 16) { drNote('你發光說：來'); return; }
  const L = SIM.JEL.filter(b => b !== j && loFree(b) && b.st === 'leaf' && b.n === j.n && !DR.pull.some(p => p.j === b)).sort((a, b) => drD(j, a) - drD(j, b)).slice(0, Math.max(0, 3 - DR.pull.length)), p = drP(j), R = 820 * j.k;
  const e = EYEW || [p[0], p[1] - 1, p[2]], fw = Math.atan2(p[1] - e[1], p[0] - e[0]);
  const wet = (a, d) => { const w = toSW(p[0] + Math.cos(a) * d, p[1] + Math.sin(a) * d); return inLake(w[0], w[1]); };
  L.forEach((b, i) => { const a0 = fw + [0.95, -0.95, 0.1][(DR.pull.length) % 3]; let a = a0, d = 3600 * Math.sqrt(j.k);
    /* 靠岸時那個方向可能是陸地，換方向、再換近一點，一定找得到水裡的位置 */
    find: for (const m of [1, 0.7, 0.45]) for (const o of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 1.9, -1.9, 2.5, -2.5, 3.1]) if (wet(a0 + o, d * m) && wet(a0 + o, R) && !DR.pull.some(q => Math.abs(Math.atan2(Math.sin(q.a - a0 - o), Math.cos(q.a - a0 - o))) < 0.35)) { a = a0 + o; d *= m; break find; }
    if (drD(j, b) > 3600 * Math.sqrt(j.k)) loPut(b, [p[0] + Math.cos(a) * d, p[1] + Math.sin(a) * d, p[2] + (i - 1) * 260]); b._lo = true; b.dark = false; DR.pull.push({ j: b, a, R, t: 26 }); });
  drNote(L.length || DR.pull.length ? '你發光說：來。同階的游過來了' : '附近沒有同階的水母');
}
/* F：旁邊有三隻同階的就融合，你留下來 */
function drFuse() {
  const j = DR.j; if (DR.busy) return; if (j.st !== 'leaf') { drNote('沒有葉片，不能融合'); return; } if (j.n >= 16) { drNote('你已經是十六葉，不能再升階了'); return; }
  const M = drMates(1900 * Math.sqrt(j.k)).slice(0, 3); if (M.length < 3) { drNote(DR.pull.length >= 3 ? '牠們還在游過來，等一下再按 F' : '還差 ' + (3 - M.length) + ' 隻同階的，按 E 叫牠們過來'); return; }
  DR.busy = 1; drNote('閃三次光，表示同意', 3); const p = drP(j), R = 640 * j.k; DR.pull = DR.pull.filter(q => M.includes(q.j)); M.forEach((b, i) => { b._lo = true; let q = DR.pull.find(x => x.j === b); if (!q) DR.pull.push(q = { j: b, a: Math.atan2(drP(b)[1] - p[1], drP(b)[0] - p[0]) }); q.R = R; q.t = 20; });
  for (let r = 0; r < 3; r++) drLater(0.9 + r * 0.56, () => [j, ...M].forEach(b => loBurst(b))); drLater(2.7, () => M.forEach(b => loFlow(b, j, 2.4, 16)));
  drLater(5.4, () => { DR.busy = 0; const N = M.filter(b => b.st === 'leaf' && b.n === j.n); if (N.length < 3 || j.st !== 'leaf') return; const n0 = j.n, k0 = j.k; j.E = 1; N.forEach(b => { b.E = 0.8; }); SIM.fuse([j].concat(N)); if (j.n === n0) return; loGrow(j, k0 / j.k); for (const q of DR.pull) { q.j._lo = false; q.j.goal = null; } DR.pull = []; drHud(); DR.shot.dist = drDist(j); EX.tDist = DR.shot.dist; drNote('你升階成' + DR_NAME[j.n] + '。另外三隻變成零葉', 4.5); });
}
/* 碰到別隻 */
function drTouch() {
  const j = DR.j; if (DR.busy) return; let best = null, bd = 1e9;
  const can = b => j.st === 'leaf' ? b.st === 'primal' || (b.st === 'leaf' && b.n < j.n && !b.guard && !b.king) : j.st === 'primal' ? b.st === 'leaf' : j.st === 'zero' && b.st === 'leaf' && b.n === 16;
  for (const b of SIM.JEL) { if (b === j || !can(b) || DR.pull.some(p => p.j === b) || Math.abs(b.s - j.s) > 2 || Math.abs(b.w - j.w) > 2) continue; const d = drD(j, b) - 250 * ((j.k || 1) + (b.k || 1)); if (d < 130 && d < bd) { bd = d; best = b; } }
  if (!best) return; const b = best;
  if (j.st === 'leaf' && b.st === 'primal') { DR.busy = 1; b._lo = true; b.safe = true; loFlow(j, b, 2.0, 14); drNote('光順著觸手過去了'); drLater(2.5, () => { DR.busy = 0; b._lo = false; b.safe = false; if (b.st !== 'primal' || j.st !== 'leaf') return; j.E = Math.max(j.E, 0.8); b.fac = j.fac; SIM.infect(j, b); b.fac = j.fac; loBurst(b); drNote('牠長出葉片，變成星葉水母了', 4); }); }
  else if (j.st === 'primal' && b.st === 'leaf') { DR.busy = 1; loFlow(b, j, 2.2, 16); drNote('牠碰到你了'); drLater(2.7, () => { DR.busy = 0; if (j.st !== 'primal' || b.st !== 'leaf') return; j.fac = b.fac; SIM.infect(b, j); j.fac = b.fac; loBurst(j); drHud(); drNote('你長出第一片葉片，開始會發光了', 4.5); }); }
  else if (j.st === 'zero' && b.st === 'leaf' && b.n === 16) { DR.busy = 1; loFlow(b, j, 2.6, 16); drNote('你纏住十六葉了'); drLater(3.1, () => { DR.busy = 0; if (j.st !== 'zero' || b.st !== 'leaf') return; SIM.setLeaf(j, 1); j.E = 1; b.nodes = Math.max(1, b.nodes - 0.5); b.empty = (b.empty || 0) + 0.5; loBurst(j); drNote('你拿回一片葉片，又會發光了', 4.5); }); }
  else if (j.st === 'leaf' && b.st === 'leaf' && j.n > b.n && !b.guard && !b.king) { DR.busy = 1; b._lo = true; loFlow(b, j, 1.8, 16); drLater(2.2, () => { b._lo = false; drLater(1.2, () => { DR.busy = 0; }); if (b.st !== 'leaf' || j.st !== 'leaf' || j.n <= b.n) return; j.empty = Math.max(j.empty, SIM.needEmpty(j, b)); SIM.eat(j, b); loBurst(j); drNote('你拿走牠的葉片，牠變成零葉了', 4); }); }
}
/* 每一步：按鍵 → 方向（照鏡頭看的方向）→ 一縮一放地往前游 */
var drWorld0 = exStepWorld; exStepWorld = function(dt) {
  const j = DR.j; if (!j || !EX.ready) { drWorld0(dt); return; }
  if (j.st === 'dead' || EX.shot !== DR.shot || EX.auto || !loCan() || LO.S) { drEnd(false); drWorld0(dt); return; }
  const K = DR.key, p = drP(j), e = EYEW || [p[0], p[1] - 1, p[2]], fx = p[0] - e[0], fy = p[1] - e[1], fl = Math.hypot(fx, fy) || 1, fz = (p[2] - e[2]) / (Math.hypot(fl, p[2] - e[2]) || 1), a = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0), b = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0), u = (K.Space ? 1 : 0) - (K.KeyZ ? 1 : 0), run = K.ShiftLeft || K.ShiftRight, mv = !!(a || b || u);
  DR.t += dt; DR.idle = mv ? 0 : DR.idle + dt; if (DR.idle > 40) { drEnd(true); drWorld0(dt); return; }
  EX.manualUntil = performance.now() / 1000 + 25; DR.shot.hold = 999; EX.idleT = Math.min(EX.idleT, 5);   /* 按鍵盤也算有人在玩，不讓展場 30 秒的自動導演搶走畫面 */
  for (const o of SIM.JEL) if (o !== j && o.st === 'leaf' && Math.abs(o.s - j.s) < 4 && Math.abs(o.w - j.w) < 4) o.eatCd = Math.max(o.eatCd, 0.5);   /* 玩的時候不會被吃掉 */
  const l = Math.hypot(a, b, u) || 1, vx = (fx / fl * a + fy / fl * b) / l, vy = (fy / fl * a - fx / fl * b) / l, sp = (run ? 1.05 : 0.58) / Math.pow(j.k || 1, 0.25) * (0.72 + 0.62 * Math.max(0, j._c || 0)), kk = 1 - Math.exp(-dt * (mv ? 3.2 : 1.6));
  DR.v[0] += (-vy * sp - DR.v[0]) * kk; DR.v[1] += (vx * sp - DR.v[1]) * kk; DR.v[2] += ((u / l + a * (Math.abs(fz) > 0.12 ? fz * 1.5 : 0)) * sp * 1150 - DR.v[2]) * kk; drLook(dt);
  const h = Math.hypot(DR.v[0], DR.v[1]); if (h > 0.03) { const th = Math.atan2(DR.v[1], DR.v[0]); let d = th - j.th; d = Math.atan2(Math.sin(d), Math.cos(d)); j.th += d * Math.min(1, dt * 7); }
  j.v = h; j.tgt = null; j.flee = false; j.tT = 1; j.safe = true; j.wait = mv ? 0 : Math.min(j.wait, 0.6); j.rate = Math.max(0.42, Math.min(j.rate || 0.5, 0.62)) ; if (run && mv) j.ph += dt * 0.35;
  j.goal = { k: 'drive', p: null, z: j.z, t: 9 }; j.E = Math.max(j.E, 0.75); j.life = Math.max(j.life, 60); j.fuseCd = j.eatCd = j.infCd = 9; j.dark = false; const z0 = j.z, s0 = j.s, w0 = j.w;
  drWorld0(dt); if (!DR.j) return;
  /* 位置照我們算的走，不讓原本的行為把牠帶走；岸邊和岩石照原本的擋法 */
  const ns = s0 + DR.v[0] * dt, nw = w0 + DR.v[1] * dt; if (inLake(ns, nw)) { j.s = ns; j.w = nw; if (typeof cvCollideNPC === 'function') cvCollideNPC(j); } else { j.s = s0; j.w = w0; DR.v[0] *= 0.3; DR.v[1] *= 0.3; }
  j.z = Math.max(exBedAt(j.s, j.w) + 420 * (j.k || 1), Math.min(exIceAt(j.s, j.w) - 380 * (j.k || 1), z0 + DR.v[2] * dt));
  /* 叫來的同伴圍在旁邊 */
  for (const q of DR.pull) { q.t -= dt; const b2 = q.j; if (b2.st !== 'leaf') { q.t = 0; continue; } const t = [p[0] + Math.cos(q.a) * q.R, p[1] + Math.sin(q.a) * q.R], w = toSW(t[0], t[1]), ds = w[0] - b2.s, dw = w[1] - b2.w, d = Math.hypot(ds, dw), v = Math.min(1.35, d * 1.5); if (d > 1e-3) { b2.s += ds / d * v * dt; b2.w += dw / d * v * dt; let g = Math.atan2(dw, ds) - b2.th; g = Math.atan2(Math.sin(g), Math.cos(g)); if (d > 0.1) b2.th += g * Math.min(1, dt * 2); } b2.z += Math.max(-520, Math.min(520, (j.z - b2.z) * 1.1)) * dt; b2.v *= Math.exp(-dt * 5); b2.tgt = null; b2.goal = { k: 'drive', p: null, z: b2.z, t: 9 }; b2.safe = true; b2.wait = 0; b2.life = Math.max(b2.life, 40); b2.fuseCd = b2.eatCd = b2.infCd = 9; }
  DR.pull = DR.pull.filter(q => { if (q.t > 0) return true; q.j._lo = false; q.j.safe = false; q.j.goal = null; return false; });
  DR.q = DR.q.filter(q => q[0] > DR.t || (q[1](), false)); drTouch(); drHud();
};

/* 游標到哪，鏡頭就看到哪（2026-12-24 使用者）。不用按著拖；游標停在左右邊緣會繼續轉。按 W 就往看的方向游，往上看就往上游 */
addEventListener('pointermove', e => {
  if (!DR.j || (typeof MP !== 'undefined' && MP.on)) { DR.mx = null; return; }
  EX.px = e.clientX; EX.py = e.clientY; DR.bar = !!(e.target.closest && e.target.closest('#exBar,#exStats'));   /* 蓋掉原本「按著拖才轉」的方向 */
  if (DR.mx != null) { EX.tYaw -= (e.clientX - DR.mx) / innerWidth * 5.2; EX.tPitch = Math.max(-0.95, Math.min(0.95, EX.tPitch + (e.clientY - DR.my) / innerHeight * 2.2)); }
  DR.mx = e.clientX; DR.my = e.clientY; DR.idle = 0;
}, true);
document.documentElement.addEventListener('mouseleave', () => { DR.mx = null; });
function drLook(dt) { if (DR.mx == null || DR.bar) return; const x = DR.mx / innerWidth, k = x < 0.12 ? (x / 0.12 - 1) : x > 0.88 ? (x - 0.88) / 0.12 : 0; EX.tYaw -= k * 1.5 * dt; }

/* 點擊：第一下湊近，同一隻再點一下就換你操控 */
var drPick0 = exClickPick; exClickPick = function(mx, my) {
  const sh = EX.shot, j = sh && sh.k === 'follow' && !EX.auto ? sh.j : null, c = j && loC(j);
  if (c && LASTVP) { const M = LASTVP, p = c.p, w = M[3] * p[0] + M[7] * p[1] + M[11] * p[2] + M[15], x = ((M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12]) / w * 0.5 + 0.5) * innerWidth, y = (1 - ((M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13]) / w * 0.5 + 0.5)) * innerHeight, r = Math.max(90, 330 * (c.k || 1) / Math.max(w, 1) * innerHeight * 1.28);
    if (w > 0 && Math.hypot(x - mx, y - my) < r) { if (DR.j !== j) drStart(j); return; } }
  drPick0(mx, my); if (EX.shot !== sh && EX.shot.k === 'follow') { if (DR.j) drEnd(false); if (loCan()) drNote('再點牠一次，就能自己游', 4); }
};
addEventListener('keydown', e => {
  if (!DR.j || e.ctrlKey || e.metaKey || e.altKey) return;
  if (!/^(Key[WASDZEF]|Space|Shift(Left|Right)|Arrow(Up|Down|Left|Right)|Escape)$/.test(e.code)) return;
  e.preventDefault(); e.stopImmediatePropagation(); DR.idle = 0; if (e.code === 'Escape') { drEnd(false); drNote('換回觀看'); return; }
  if (!e.repeat) { if (e.code === 'KeyE') drCall(); if (e.code === 'KeyF') drFuse(); } DR.key[e.code] = true;
}, true);
addEventListener('keyup', e => { DR.key[e.code] = false; }, true); addEventListener('blur', () => { DR.key = {}; });
