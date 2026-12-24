/* ================= 看一生（2026-12-24 Claude Code） =================
   使用者：「一生應該是從出生到死亡的過程，可以放融合、升階等等」。
   跟著同一隻水母看完一生：兩隻原絲生下牠 → 被碰到長出葉片（一葉）→ 進食長大 → 四隻一葉融合升階成四葉
   → 四隻四葉融合升階成十六葉 → 變老 → 裂成十六隻小水母。大約 80 秒。
   每一步都呼叫 rules.js 真正的規則（infect、fuse、老死分裂），不是另外做的動畫。
   接在 lore.js 後面載入，借用「下一幕」的演員、鏡頭和字幕；拿掉這一行就沒有這一幕。全域名稱以 LF／lf 開頭 */
var LF = { stages: ['出生', '一葉', '四葉', '十六葉', '老死'], el: null };

(function() {
  const css = document.createElement('style');
  css.textContent = `
  #lfLine{position:fixed;left:50%;top:clamp(20px,3.4vh,44px);transform:translateX(-50%);z-index:11;display:flex;align-items:flex-start;pointer-events:none;opacity:0;transition:opacity .9s;font:300 clamp(13px,1vw,20px)/1 var(--sans);letter-spacing:.14em;text-shadow:0 0 12px #020610}
  #lfLine.on{opacity:1}
  #lfLine span{position:relative;width:clamp(64px,8vw,150px);text-align:center;padding-top:1.35em;color:rgba(170,198,236,.42);transition:color 1s}
  #lfLine span::before{content:"";position:absolute;left:50%;top:.18em;width:.46em;height:.46em;margin-left:-.23em;border-radius:50%;background:rgba(150,186,236,.38);transition:background 1s,box-shadow 1s}
  #lfLine span::after{content:"";position:absolute;right:50%;top:.39em;width:calc(100% - 1.2em);margin-right:.6em;height:1px;background:rgba(150,186,236,.22);transition:background 1s}
  #lfLine span:first-child::after{display:none}
  #lfLine span.past{color:rgba(190,214,246,.66)}#lfLine span.past::before,#lfLine span.past::after,#lfLine span.now::after{background:rgba(176,208,250,.72)}
  #lfLine span.now{color:#f4f9ff}#lfLine span.now::before{background:#f4f9ff;box-shadow:0 0 12px 3px rgba(142,192,255,.75)}
  @media (max-width:640px){#lfLine{top:52px;font-size:11px;letter-spacing:.04em}}`;
  document.head.appendChild(css);
  const d = document.createElement('div'); d.id = 'lfLine'; d.innerHTML = LF.stages.map(s => `<span>${s}</span>`).join(''); document.body.appendChild(d); LF.el = d;
})();
function lfStage(k, S) { S.stage = k; LO.el.b.textContent = LF.stages[k]; [...LF.el.children].forEach((e, i) => { e.className = i < k ? 'past' : i === k ? 'now' : ''; }); }

/* 主角的大小：一段一段慢慢長，升階時從原本的大小長到新的大小 */
function lfSize(S, from, to, dur) { S.sz = { from, to, dur, t: S.t }; }
function lfFlash(S, L) { for (let r = 0; r < 3; r++) S.later(r * 560, () => L.forEach(j => loBurst(j))); sdFuseSound(S.a); }
/* 從畫面外游進來：先放到鏡頭看不到的地方，再往目標游 */
function lfEnter(S, j, from, to, v) { S.gone = (S.gone || []).filter(g => g.j !== j); loPut(j, S.w(...from)); S.go(j, ...to, v || 0.5); }
/* 演完的游出畫面，出了畫面就送到湖的另一頭，鏡頭拉遠也不會又看到 */
function lfFar(S) { if (S.off) return S.off; for (const y of [24000, -24000, 19000, -19000]) { const q = toSW(S.P[0], S.P[1] + y); if (inLake(q[0], q[1])) return S.off = y; } return S.off = 24000; }
function lfHide(S, j) { const p = S.w(0, lfFar(S), 300); loPut(j, [p[0] + (Math.random() - 0.5) * 1500, p[1] + (Math.random() - 0.5) * 1500, p[2]]); S.hold.delete(j); j._lo = false; j.goal = null; }
function lfLeave(S, j, x, y, z, v) { S.go(j, x, y, z, v || 0.5); (S.gone = S.gone || []).push({ j, t: S.t }); }
/* 融合：主角一定留下來；輸的三隻變零葉，和生下的四隻一起慢慢游走 */
function lfFuse(S, L, ratio) {
  S.a.E = 1; L.forEach(j => { j.E = 0.8; }); S.mute = true; const k0 = SIM.JEL.length; SIM.fuse([S.a].concat(L)); S.mute = false;
  lfSize(S, ratio, 1, 4.5); loBurst(S.a); const R = S.a.n === 16 ? 1.9 : 1;
  L.forEach((j, i) => lfLeave(S, j, [-3000, 3000, 2600][i] * R, [700, 700, 1900][i] * R, [-620, -560, 700][i] * R, 0.42 * R));
  SIM.JEL.slice(k0).forEach(c => { c._lo = true; lfHide(S, c); });   /* 融合還會生下四隻，這一幕只跟主角，讓牠們在別處長大 */
}
/* 湖裡已經很滿時，先讓畫面外的幾隻離開，才有位子給出生和分裂的 */
function lfRoom(n) {
  let need = SIM.JEL.length + n - (SIM.PAR.MAXPOP || 200); if (need <= 0) return;
  const L = SIM.JEL.filter(j => loFree(j) && (!loC(j) || loC(j).d > 14000)).sort((a, b) => (a.n || 0) - (b.n || 0));
  for (const j of L) { if (need-- <= 0) break; const i = SIM.JEL.indexOf(j); if (i >= 0) SIM.JEL.splice(i, 1); }
}

LO_SC.push({ id: '一生', title: '出生', zone: 3, dist: 4700, dur: 82,
  cast(S) {
    S.D = Object.assign({}, S.D); lfRoom(30);
    const P = SIM.JEL.filter(j => loFree(j) && j.st === 'primal'); if (P.length < 3) return false;
    S.a = P[0]; S.p = [P[1], P[2]]; for (const j of [S.a, ...S.p]) j._lo = true;
    S.b = loFind('leaf', 1); if (!S.b) return false; const f = S.b.fac;
    S.f1 = [0, 1, 2].map(() => loFind('leaf', 1, f)); S.f2 = [0, 1, 2].map(() => loFind('leaf', 4, f));
    if (![...S.f1, ...S.f2].every(x => x)) return false;
    /* 新生的那隻：基因是兩隻親代混合出來的 */
    S.a.fac = null; S.a.age = 0; S.a.g = Object.assign({}, S.a.g); for (const k in S.a.g) { const q = S.p[Math.random() < 0.5 ? 0 : 1].g; if (typeof q[k] === 'number') S.a.g[k] = q[k]; } S.a.nodes = 8; S.a.empty = 2;
    return true;
  },
  pos(S) { const y = lfFar(S); return [[S.a, 0, -120, 90], [S.p[0], -400, 90, 210], [S.p[1], 410, 130, 170], [S.b, 0, y, 300], ...S.f1.map((j, i) => [j, i * 700 - 700, y, 200]), ...S.f2.map((j, i) => [j, i * 900 - 900, y, 500])]; },
  at: [
    [0, S => { S.D.dist = 1150; EX.dist = EX.tDist = 1500; LF.el.classList.add('on'); lfStage(0, S); lfSize(S, 0.30, 0.55, 9); loText('兩隻原絲水母生下牠。這時候還沒有葉片，也不會發光。'); }],
    [6.5, S => { S.D.dist = 1500; lfLeave(S, S.p[0], -2600, 900, 620, 0.40); lfLeave(S, S.p[1], 2600, 900, 560, 0.40); lfEnter(S, S.b, [1900, 500, 240], [500, 20, 120], 0.42); }],
    [11, S => { loText('有一天，牠被碰了一下。'); loFlow(S.b, S.a, 3.4, 24); }],
    [15.2, S => { S.a.fac = S.b.fac; SIM.infect(S.b, S.a); S.a.fac = S.b.fac; loBurst(S.a); lfStage(1, S); lfSize(S, 0.55, 0.74, 5); loText('長出第一片葉片，變成星葉水母。從這時候開始，牠會發光，也會記東西。'); }],
    [17.2, S => loSay(S.a, [1])],
    [18.5, S => lfLeave(S, S.b, 2700, 700, 420, 0.42)],
    [21.5, S => { loText('牠吃東西，慢慢長大。'); lfSize(S, 0.74, 1, 7); for (const [x, y] of [[1300, -200], [-1200, 300]]) loFlow(S.w(x, y, 420), S.a, 3.6, 12, true); }],
    [24.2, S => { for (const [x, y] of [[-1300, -100], [1100, 500]]) loFlow(S.w(x, y, 300), S.a, 3.2, 12, true); }],
    [25.5, S => { S.D.dist = 2350; lfEnter(S, S.f1[0], [-2700, 400, 200], [-720, 40, 60], 0.52); lfEnter(S, S.f1[1], [2700, 400, 240], [730, 20, 90], 0.52); lfEnter(S, S.f1[2], [-2500, 1500, 520], [60, 760, 330], 0.60); }],
    [28, S => loText('牠遇到另外三隻一葉，靠在一起，閃三次光。')],
    [31.4, S => lfFlash(S, [S.a, ...S.f1])],
    [33.6, S => S.f1.forEach(j => loFlow(j, S.a, 3.0, 18))],
    [37, S => { lfFuse(S, S.f1, 1 / 1.634); lfStage(2, S); loText('融合以後，牠升階成四葉。另外三隻的葉片沒了，變成零葉。'); }],
    [42.5, S => { S.D.dist = 3700; lfEnter(S, S.f2[0], [-4300, 700, 240], [-1200, 60, 40], 0.76); lfEnter(S, S.f2[1], [4300, 700, 280], [1200, 30, 80], 0.76); lfEnter(S, S.f2[2], [4100, 2200, 800], [120, 1300, 520], 0.92); }],
    [45, S => loText('後來牠又遇到三隻四葉，再融合一次。')],
    [48.6, S => lfFlash(S, [S.a, ...S.f2])],
    [50.8, S => S.f2.forEach(j => loFlow(j, S.a, 3.0, 20))],
    [54.2, S => { lfFuse(S, S.f2, 1.634 / 2.619); S.D.dist = 3900; lfStage(3, S); loText('牠升階成十六葉。這是牠一生最大的時候。'); }],
    [57.5, S => loSay(S.a, [9, 12])],
    [64, S => { S.old = S.t; lfStage(4, S); loText('能量都拿去長大，沒有剩的可以修補身體，牠開始變老了。'); }],
    [70.5, S => { loBurst(S.a); S.k0 = SIM.JEL.length; S.end = S.a; S.a.life = 0; }],
    [70.9, S => {
      const p0 = [S.a.s, S.a.w], K = SIM.JEL.filter(c => c !== S.a && c.st === 'leaf' && c.n === 1 && !c._lo && c.age < 1.6 && Math.hypot(c.s - p0[0], c.w - p0[1]) < 1.3).slice(0, 16); S.kids = K; S.D.dist = 3000;
      K.forEach((c, i) => { const a = i * 2.39996, r = 330 + 260 * Math.sqrt(i); loGrow(c, 0.34); S.add(c, Math.cos(a) * r * 1.35, Math.sin(a) * r * 0.55, 190 + Math.sin(a * 1.7 + i) * 470); });
      loText('身體撐不住了，裂成十六隻小水母，每一隻帶走一片葉片。'); }],
    [76, S => { loText('牠們又從一葉開始。'); (S.kids || []).forEach((j, i) => S.later(i * 170, () => loBurst(j, 'head'))); }]
  ] });
var LF_I = LO_SC.length - 1;

var lfStep0 = loStep; loStep = function(dt) {
  lfStep0(dt); const S = LO.S, on = !!(S && S.D.id === '一生'); if (!on) { if (LF.el.classList.contains('on')) LF.el.classList.remove('on'); return; }
  const c = loC(S.a), z = S.sz; if (c && z && S.a.st !== 'dead') c.sc = z.from + (z.to - z.from) * loEase((S.t - z.t) / z.dur);
  /* 變老：光慢慢暗下去，也不再閃 */
  if (S.old && S.a.st === 'leaf') { const u = Math.min(1, (S.t - S.old) / 5); S.a._exDark = 0.62 * u; S.a._exFl *= 1 - 0.5 * u; S.a._exLeafFl = (S.a._exLeafFl || 0) * (1 - 0.35 * u); if (c) c.vis = Math.min(c.vis, 1 - 0.52 * u); }
  /* 出了畫面的送走 */
  if (S.gone && S.gone.length) S.gone = S.gone.filter(g => { const q = loC(g.j); if (!q || g.j.st === 'dead') return false; const e = q.p, w = LASTVP ? LASTVP[3] * e[0] + LASTVP[7] * e[1] + LASTVP[11] * e[2] + LASTVP[15] : 1, x = LASTVP ? (LASTVP[0] * e[0] + LASTVP[4] * e[1] + LASTVP[8] * e[2] + LASTVP[12]) / w : 9; if (S.t - g.t > 1.5 && (Math.abs(x) > 1.16 || w < 0 || S.t - g.t > 9)) { lfHide(S, g.j); return false; } return true; });
};
/* 主角永遠用最細的模型畫，剛出生很小的時候也看得清楚 */
if (typeof crPickLod === 'function') { var lfLod0 = crPickLod; crPickLod = function(kids) { const S = LO.S, a = S && S.D.id === '一生' ? S.a : null, k = a && kids.find(q => q.c.j === a); if (!k) return lfLod0(kids); const d = k.d; k.d = Math.min(d, 420 * Math.max(0.3, k.s)); lfLod0([k].concat(kids.filter(q => q !== k))); k.d = d; }; }
function lfPlay() { exTouch(); if (!loCan()) return; EX.auto = true; EX.spdIdx = 0; exSyncBtns(); LO.turn = 2; for (let k = 0; k < 3; k++) if (loStart(LF_I)) return; }
(function() {
  const bar = document.getElementById('exBar'), a = document.getElementById('loBtn'); if (!bar || !a) return;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'exBtn'; b.id = 'lfBtn'; b.textContent = '看一生'; b.title = '跟著同一隻水母，從出生看到死亡，大約 80 秒（鍵盤 G）';
  bar.insertBefore(b, a.nextSibling); b.addEventListener('click', e => { e.stopPropagation(); lfPlay(); });
  addEventListener('keydown', e => { if (e.code === 'KeyG' && !e.ctrlKey && !e.metaKey && !e.altKey) lfPlay(); });
})();
