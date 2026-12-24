// ================= IceCore 冰淵冠水母（Haeckelia-Frond）展場版：真實刺絲胞動物解剖＋原版 n 單位＋三級 LOD（2026-12-22 v24） =================
// 外型與解剖照 prototype/haeckel_b2_refined.html（使用者定型）移植到 M3 的 WebGL 管線：
//   傘（v20 定案：黃金拉梅超橢圓外膜＋180° 黃金對數螺線四瓣、平行法向等距雙層內膜）
//   → 內部（v24 定案，全部長在同一套曲面上）：單一連續的消化循環腔（焊在內傘壁 → 四葉囊底 → 四稜垂管 → 十字口唇），
//     生殖腺直接長在囊壁，16→32→64 輻管全程貼著內傘壁，四條口溝一路貫通成大口腕主脈，懸韌導管連到 n 的上下八面體
//   → 16 條主觸手由內環管長出、在底唇膨大成基鞘再漸細；96 條細絲直接從封口底唇長出。下方口柱是 S3（可用 ?sub=S1 切換）。
// 材質（2026-12-22 v34，藍銀）：外膜是霧面，把後面的形狀打散變柔、表面啞光有細顆粒（crGelShader）；內膜是乳白有肉的身體，帶少數柔的輻管。
//   裡面的 n 是發光粒子（crParticles、crPtShader）：近景時先隔著霧暈開，再疊一層較淡的亮芯，所以霧面底下仍看得清楚。近景照螢幕實際像素畫（crHiRes）。
// n 單位只用使用者原版的修正版 n：creature_n.js 由 prototype/mesh/n_*leaf_v2.wasm 逐片減面（八面體與葉片的形狀、位置、編號不變），
// 沒載入時退回 sketch.js 的 GEOS[1/4/16]。不自造替代核心。
// 原絲：沒有八面體、沒有葉片、沒有口腕；零葉與空殼：只留八面體；有葉：八面體＋1／4／16 片葉片，照 exOnLightBeat 逐葉點亮。
// 座標：本檔的形狀都用「原型座標」（y 朝上），畫的時候由矩陣轉成 M3 的 z 朝上。
// 原型的外傘半徑是 302（舊版 208）。整隻乘 CR.SC＝208/302 等比縮回舊版的世界大小，n 與外傘的比例不變，碰撞、間距、堡壘空間都不用重調。
// 全域名稱皆以 CR／cr 開頭。

var CR = {
  ready: false, on: true, err: '',
  sub: (typeof location !== 'undefined' && /[?&]sub=S1/i.test(location.search)) ? 'S1' : 'S3',
  lod: [],            /* 0 近景標本級、1 中景、2 遠景 */
  tissueP: [], nP: null, strandP: null, beadP: null, dotP: null, ptP: null, gelP: null, n: {}, nFar: {}, nHero: {},
  maxHero: 3, maxMid: 22, foc: 1000,   /* 近景 3 隻、中景到第 16 隻，第 17 隻起退成發光點與淡輪廓 */
  SC: 208 / 302,
  mats: [], matId: {},
  st: { hero: 0, mid: 0, far: 0, tri: 0 }
};

/* ---- 1. 材質表（底透、邊亮、肉厚等數值照原型 v24；頂點用編號查表，整隻軟組織一次畫完） ----
   kind：0 外膜、1 內膜、2 器官膜片、3 管。deep 是光走很長的組織後剩下的顏色，scatter 是被燈照到的散射色，一律紅 ≤ 綠 ≤ 藍 */
function crMat(name, o) {
  CR.matId[name] = CR.mats.length;
  const c = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
  CR.mats.push({ deep: c(o.deep), scatter: c(o.scatter), rim: o.rim, base: o.base, flesh: o.flesh || 0, breath: o.breath || 0.016,
    wave: o.wave || 0, eU: o.eU || 0, eV: o.eV || 0, tip: o.tip ? 1 : 0, cell: o.cell === undefined ? 0.20 : o.cell,
    flow: o.flow || 0, win: o.win || 0, kind: o.kind === undefined ? 2 : o.kind, sway: o.sway || 0 });
}
crMat('outer',   { kind: 0, deep: 0x2f5cb8, scatter: 0xc4dcff, rim: 0.62, base: 0.034, breath: 0.025, cell: 0.22, tip: 1, win: 0.78 });
crMat('inner',   { kind: 1, deep: 0x3463c0, scatter: 0xc8deff, rim: 0.5, base: 0.036, flesh: 0.03, breath: 0.025, cell: 0.26, win: 0.68 });
crMat('vessel',  { kind: 3, deep: 0x5478ba, scatter: 0xd0e2ff, rim: 0, base: 0.045, flesh: 0.03, breath: 0.025, flow: 0.58, cell: 0.06, win: 0.84 });
crMat('capil',   { kind: 3, deep: 0x4c70b4, scatter: 0xc4daff, rim: 0, base: 0.03, flesh: 0.02, breath: 0.025, flow: 0.46, cell: 0.05, win: 0.82 });
crMat('rhop',    { deep: 0x6a90d0, scatter: 0xe0ecff, rim: 0.4, base: 0.3, flesh: 0.3, breath: 0.025 });
crMat('stat',    { deep: 0xa8c8f4, scatter: 0xf0f7ff, rim: 0.6, base: 0.9, flesh: 1.0, breath: 0.025, cell: 0 });
crMat('tent',    { kind: 3, deep: 0x3f6ac0, scatter: 0xc6dcff, rim: 0, base: 0.15, flesh: 0.1, breath: 0.025, flow: 0.34, cell: 0.16, tip: 1, sway: 1 });
crMat('gastro',  { deep: 0x3c62ac, scatter: 0xbcd6ff, rim: 0.42, base: 0.042, flesh: 0.04, breath: 0.018, eV: 0.62, tip: 1, cell: 0.18, win: 0.76 });
crMat('gonad',   { deep: 0x587ec4, scatter: 0xdcebff, rim: 0.4, base: 0.15, flesh: 0.22, breath: 0.018, wave: 2.6, eU: 0.88, cell: 0.26, win: 0.40 });
crMat('gonadIn', { deep: 0x6488cc, scatter: 0xe6f1ff, rim: 0.4, base: 0.18, flesh: 0.26, breath: 0.018, wave: 1.8, eU: 0.92, cell: 0.20, win: 0.40 });
crMat('canal',   { kind: 3, deep: 0x5a80c6, scatter: 0xdae9ff, rim: 0, base: 0.18, flesh: 0.14, breath: 0.018, flow: 0.68, cell: 0.05, win: 0.55 });
crMat('sub',     { deep: 0x4268b4, scatter: 0xc8deff, rim: 0.46, base: 0.1, flesh: 0.08, breath: 0.015, eU: 0.88, tip: 1, cell: 0.24 });
crMat('core',    { kind: 3, deep: 0x5a80c8, scatter: 0xe0edff, rim: 0, base: 0.24, flesh: 0.18, breath: 0.015, flow: 0.72, cell: 0.05 });
crMat('midrib',  { kind: 3, deep: 0x587cc2, scatter: 0xdceaff, rim: 0, base: 0.2, flesh: 0.16, flow: 0.72, cell: 0.05, win: 0.62 });
crMat('curtO',   { deep: 0x3560bc, scatter: 0xc6dcff, rim: 0.36, base: 0.13, flesh: 0.1, wave: 8.2, eU: 1.00, tip: 1, cell: 0.28 });
crMat('curtI',   { deep: 0x426fc8, scatter: 0xd6e6ff, rim: 0.38, base: 0.17, flesh: 0.14, wave: 5.5, eU: 1.00, tip: 1, cell: 0.22 });
crMat('velar',   { deep: 0x3a68c8, scatter: 0xd2e6ff, rim: 0.48, base: 0.095, flesh: 0.06, breath: 0.025, wave: 3.4, eV: 0.72, tip: 1, cell: 0.22 });

/* ---- 2. 幾何工具（一隻的軟組織全部併進同一組緩衝） ---- */
function crLerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
function crNorm(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
function crCross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function crSt(e0, e1, x) { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); }

function crBuilder(q) {
  const B = { q, v: [], f: [], late: [], nv: 0, range: {}, mark0: 0 };
  /* 格點取樣不夠密時，把太細的皺褶收掉，中遠景才不會變成鋸齒 */
  B.lp = (freq, seg) => 1 - crSt(1.15, 2.3, freq / Math.max(seg, 1));
  /* lateRow：這一列以後的面先不送出，等 B.flush() */
  B.grid = (pts, uvs, nu, nv, mat, closed, lateRow) => {
    const st = nu + 1, N = new Float32Array(pts.length), base = B.nv, id = CR.matId[mat];
    const tri = (out, i0, i1, i2) => {
      const A = i0 * 3, E = i1 * 3, F = i2 * 3;
      const ux = pts[E] - pts[A], uy = pts[E + 1] - pts[A + 1], uz = pts[E + 2] - pts[A + 2];
      const vx = pts[F] - pts[A], vy = pts[F + 1] - pts[A + 1], vz = pts[F + 2] - pts[A + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      N[A] += nx; N[A + 1] += ny; N[A + 2] += nz;
      N[E] += nx; N[E + 1] += ny; N[E + 2] += nz;
      N[F] += nx; N[F + 1] += ny; N[F + 2] += nz;
      out.push(base + i0, base + i1, base + i2);
    };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = j * st + i, b = a + 1, c = a + st, d = c + 1, out = lateRow && j >= lateRow ? B.late : B.f;
      tri(out, a, b, c); tri(out, b, d, c);   /* 朝外繞（原型是朝內的） */
    }
    if (closed) for (let j = 0; j <= nv; j++) {   /* 一圈的頭尾接縫共用法線，看不到縫 */
      const a = (j * st) * 3, b = (j * st + nu) * 3;
      for (let k = 0; k < 3; k++) { const s = N[a + k] + N[b + k]; N[a + k] = s; N[b + k] = s; }
    }
    for (let i = 0; i < pts.length / 3; i++) {
      const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1;
      B.v.push(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2], N[i * 3] / l, N[i * 3 + 1] / l, N[i * 3 + 2] / l, uvs[i * 2], uvs[i * 2 + 1], id);
    }
    B.nv += pts.length / 3;
  };
  /* fn(u, v, 直向段數, 橫向段數) → 原型座標 */
  B.mesh = (nV, nU, fn, mat, closed, minU, xf, tw) => {   /* tw：每一列沿圓周轉多少圈 */
    const nv = Math.max(5, Math.round(nV * B.q)), nu0 = Math.max(minU || 4, Math.round(nU * B.q)), nu = tw ? Math.ceil(nu0 / 8) * 8 : nu0;
    const P = [], uv = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const uu = i / nu + (tw ? tw(j / nv) : 0); let p = fn(uu, j / nv, nv, nu);
      if (xf) p = xf(p);
      P.push(p[0], p[1], p[2]); uv.push(uu, j / nv);
    }
    B.grid(P, uv, nu, nv, mat, closed);
  };
  B.tube = (raw, rad, segs, mat, loop, cut) => {
    const pts0 = crEase(raw, loop);
    const step = Math.max(1, Math.round(1 / Math.min(1, q * 1.25))), pts = [], tt = [];
    for (let i = 0; i < pts0.length; i++) if (i % step === 0 || i === pts0.length - 1) { pts.push(pts0[i]); tt.push(i / (pts0.length - 1)); }
    const n = pts.length, rs = Math.max(3, Math.round(segs * Math.min(1, q * 1.3))), P = [], uv = [];
    const t0 = crNorm([pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]]);
    let pn = crNorm(crCross(t0, Math.abs(t0[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    for (let i = 0; i < n; i++) {
      const a = loop ? pts[i === 0 ? n - 2 : i - 1] : pts[Math.max(0, i - 1)];
      const b = loop ? pts[i === n - 1 ? 1 : i + 1] : pts[Math.min(n - 1, i + 1)];
      const tn = crNorm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
      const d = pn[0] * tn[0] + pn[1] * tn[1] + pn[2] * tn[2];
      let nr = [pn[0] - tn[0] * d, pn[1] - tn[1] * d, pn[2] - tn[2] * d];
      if (Math.hypot(nr[0], nr[1], nr[2]) < 1e-3) nr = crCross(tn, [1, 0, 0]);
      nr = crNorm(nr); pn = nr;
      const bn = crNorm(crCross(tn, nr)), r = typeof rad === 'function' ? rad(tt[i]) : rad;
      for (let j = 0; j <= rs; j++) {
        const u = j / rs, an = u * 6.2831853, ca = Math.cos(an) * r, sa = Math.sin(an) * r;
        P.push(pts[i][0] + nr[0] * ca + bn[0] * sa, pts[i][1] + nr[1] * ca + bn[1] * sa, pts[i][2] + nr[2] * ca + bn[2] * sa);
        uv.push(u, tt[i]);
      }
    }
    B.grid(P, uv, rs, n - 1, mat, true, cut ? tt.findIndex(t => t >= cut - 1e-6) : 0);
  };
  B.flush = () => { for (const i of B.late) B.f.push(i); B.late = []; };
  B.end = name => { B.range[name] = [B.mark0, B.f.length - B.mark0]; B.mark0 = B.f.length; };
  return B;
}

/* ---- 3. 傘（v20 定案，公式照 prototype/haeckel_b2_refined.html 第 443–640 行，全部由黃金比例 φ 決定） ---- */
var CR_PHI = (1 + Math.sqrt(5)) / 2, CR_P2 = Math.pow(CR_PHI, -2), CR_P3 = Math.pow(CR_PHI, -3), CR_P5 = Math.pow(CR_PHI, -5);
var CR_R0 = 302, CR_H0 = CR_R0 * Math.sqrt(CR_PHI), CR_Y0 = -46, CR_AMAX = Math.PI * 0.5 + Math.PI * Math.pow(CR_PHI, -4), CR_VMID = 1 / CR_PHI, CR_BG = 2 * Math.log(CR_PHI) / Math.PI;
/* 黃金對數螺線：從傘頂到傘緣剛好轉 180° */
function crSpiral(v) { return Math.log(1 + CR_PHI * Math.max(0, v)) / CR_BG; }
/* 外膜：黃金拉梅超橢圓母線 × 四瓣手性諧波，回傳 [半徑, 高度] */
function crBell(v, th) {
  const a = 0.005 + Math.max(0, Math.min(1, v)) * (CR_AMAX - 0.005), sa = Math.abs(Math.sin(a)), ca = Math.cos(a), ex = 2 / CR_PHI;
  const psi = 4 * (th - (Math.PI * 0.25 + crSpiral(v) - crSpiral(CR_VMID))), W = Math.cos(psi) + CR_P2 * Math.sin(2 * psi), env = Math.pow(sa, CR_PHI);
  return [CR_R0 * Math.pow(sa, ex) * (1 + CR_P5 * W * env),
    CR_Y0 + CR_H0 * (ca >= 0 ? 1 : -1) * Math.pow(Math.abs(ca), ex) - CR_R0 * CR_P5 * CR_P2 * W * env * Math.pow(Math.max(0, v), CR_PHI)];
}
/* 傘緣（2026-12-23 H1×H3 黃金準週期海月緣膜）：傘頂到三分之二處不動；傘緣改為 8 處對齊正輻／間輻的極淺感覺器微缺刻（非圓拱瓣）
   ＋ 斐波那契 5-8-13 準週期柔波微厚唇 ＋ 內捲 φ⁻⁴ 緣帆（Velarium）＋ 黃金角密絨短鬚，全部由黃金比例 φ 同源生成 */
function crS01(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
/* 8 處感覺器微缺刻（0..1，僅在 4 正輻＋4 間輻處平滑內收）與斐波那契 5-8-13 有機準週期波 */
function crCleft8(th) { return Math.pow(0.5 + 0.5 * Math.cos(8 * th), 12); }
function crFibWave(th) { return 0.50 * Math.sin(5 * th + 0.7) + 0.31 * Math.sin(8 * th - 1.2) + 0.19 * Math.cos(13 * th + 2.1); }
/* 四瓣起伏往下漸漸收平，邊才會是乾淨流暢的有機緣線 */
function crBellS(v, th) {
  const p = crBell(v, th), k = 0.82 * crS01(0.58, 0.96, v); if (k <= 0) return p;
  let r = 0, y = 0; for (let i = 0; i < 4; i++) { const q = crBell(v, th + i * 0.39269908); r += q[0] / 4; y += q[1] / 4; }
  return [p[0] + (r - p[0]) * k, p[1] + (y - p[1]) * k];
}
function crOnBell0(v, th) { const p = crBellS(v, th); return [Math.cos(th) * p[0], p[1], Math.sin(th) * p[0]]; }
function crOnBell(v, th, sc) {
  const p = crBellS(v, th), h = crS01(0.60, 1, v), hL = crS01(0.76, 1, v), cf = crCleft8(th), fw = crFibWave(th);
  /* H3 柔厚膠質唇過渡 ＋ H1 8 處極淺微缺刻（深度 ~φ⁻⁶）＋ 斐波那契微幅有機起伏 */
  const swell = 6.5 * Math.sin(crS01(0.75, 0.97, v) * Math.PI);
  const r = (p[0] + 40 * h * h + swell - 8.5 * crS01(0.93, 1, v) - 14.5 * cf * hL * hL + 4.8 * fw * hL * hL) * sc;
  const y = p[1] + 8 * h + 11.5 * cf * hL * hL + 3.6 * fw * hL * hL;
  return [Math.cos(th) * r, y, Math.sin(th) * r];
}
/* 外膜的單位外法向量 */
function crBellN(v, th) {
  if (v < 0.006) return [0, 1, 0];
  const a = crOnBell(Math.max(0.001, v - 0.0025), th, 1), b = crOnBell(Math.min(1, v + 0.0025), th, 1), c = crOnBell(v, th - 0.004, 1), d = crOnBell(v, th + 0.004, 1);
  const n = crNorm(crCross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - c[0], d[1] - c[1], d[2] - c[2]]));
  const flip = v > 0.04 ? n[0] * Math.cos(th) + n[2] * Math.sin(th) < 0 : n[1] < 0;
  return flip ? [-n[0], -n[1], -n[2]] : n;
}
/* 內膜用的法線：從還沒加薄邊的傘算，傘緣才不會打結 */
function crBellN0(v, th) {
  if (v < 0.006) return [0, 1, 0];
  const a = crOnBell0(Math.max(0.001, v - 0.0025), th, 1), b = crOnBell0(Math.min(1, v + 0.0025), th, 1), c = crOnBell0(v, th - 0.004, 1), d = crOnBell0(v, th + 0.004, 1);
  const n = crNorm(crCross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - c[0], d[1] - c[1], d[2] - c[2]]));
  const flip = v > 0.04 ? n[0] * Math.cos(th) + n[2] * Math.sin(th) < 0 : n[1] < 0;
  return flip ? [-n[0], -n[1], -n[2]] : n;
}
/* 內膜：沿外膜法向等距內推，厚度由閔可夫斯基 L√φ 範數決定；底唇在 1−φ⁻⁵ 之後平滑回接外膜 */
function crNabs(x) { const e = 0.11; return (Math.sqrt(x * x + e * e) - e) / (Math.sqrt(1 + e * e) - e); }
/* 腔室邊界順成圓弧：起點斜率歸零，內膜才不會出現硬折 */
function crSoftFold(x) { x = Math.max(0, x); return Math.pow(1.16 * x * x / (x + 0.16), 1 / CR_PHI); }
function crChamber(v, th) {
  const vs = 1 - CR_P5, vb = v <= vs ? v / vs : 1, lip = v <= vs ? 0 : (v - vs) / (1 - vs), p = crOnBell(vb, th, 1), n = crBellN0(vb, th), q = Math.PI * 0.5, L = Math.sqrt(CR_PHI);
  let d = ((th - (Math.PI * 0.25 + crSpiral(vb) - crSpiral(CR_VMID))) % q + q) % q; if (d > q * 0.5) d -= q;
  const w = (vb - CR_VMID) / (1 - CR_VMID), norm = Math.pow(Math.pow(crNabs(d / (q * 0.5)), L) + Math.pow(crNabs(Math.max(-1, Math.min(1, w))), L), 1 / L);
  const t = CR_R0 * (CR_P5 + CR_P3 * (Math.abs(w) < 1 ? crSoftFold(1 - norm) : 0)) * Math.cos(lip * q) * (1 - 0.86 * crS01(0.62, 0.95, vb));   /* 膠質往傘緣收薄 */
  return [p[0] - n[0] * t, p[1] - n[1] * t - 2 * Math.sin(lip * Math.PI), p[2] - n[2] * t];
}

/* ---- 3b. 連續拓撲座標（v24 定案，公式照原型第 732–782 行）：所有器官都長在同一套曲面上，沒有獨立拼上去的零件 ---- */
/* 內傘壁上的一點；inset 是離壁多遠 */
function crSubPt(v, th, inset) {
  const vb = Math.min(1, Math.max(0.002, v)), p = crChamber(vb * (1 - CR_P5), th);
  if (!inset) return p;
  const n = crBellN(vb, th);
  return [p[0] - n[0] * inset, p[1] - n[1] * inset, p[2] - n[2] * inset];
}
/* 消化囊和內傘壁的焊合線：正輻 0.24，四個間輻外展到 0.325 */
function crRim(th) { return 0.24 + 0.085 * (0.5 - 0.5 * Math.cos(4 * th)); }
/* 單一連續的消化循環腔：v=0 焊在內傘壁 → 四葉囊底 → 四稜垂管 → v=1 十字口唇 */
function crGastro(th, v) {
  const c4 = 0.5 + 0.5 * Math.cos(4 * th), i4 = 1 - c4, g = (y, m, w) => Math.exp(-Math.pow((y - m) / w, 2)), yN = 224, vN = 0.26;
  if (v <= vN) {
    const p = crSubPt(crRim(th), th, 0), rR = Math.hypot(p[0], p[2]), rN = (20 + g(yN, 144, 76) * 42) * (1 + 0.14 * Math.cos(4 * th));
    const s = v / vN, sm = s * s * (3 - 2 * s), r = rR * (1 - sm) + rN * sm;
    return [Math.cos(th) * r, p[1] * (1 - sm) + yN * sm - Math.sin(s * Math.PI) * (14 + 18 * i4), Math.sin(th) * r];
  }
  const t = (v - vN) / (1 - vN), f = Math.max(0, (t - 0.76) / 0.24), fs = f * f * (3 - 2 * f);
  const y = yN - t * 334 - fs * (14 * c4 - 10 * i4);
  const r = (20 + g(y, 144, 76) * 42 + g(y, -102, 68) * 44) * (1 + (0.14 + 0.08 * t) * Math.cos(4 * th)) * (1 + 0.016 * Math.cos(16 * th) * t * t) + fs * (18 * c4 - 6 * i4);
  return [Math.cos(th) * r, y, Math.sin(th) * r];
}
/* 大口腕的主脈：從口唇（crGastro 的 v=1）接著往下，回傳 [角度, 半徑, 高度] */
function crArmSpine(k) {
  const b = k * 1.5707963, m = crGastro(b, 1), rM = Math.hypot(m[0], m[2]);
  return v => [
    b + Math.pow(v, 1.15) * 1.16 + Math.sin(v * 4.8 + k) * 0.18 * v,
    rM + 66 * Math.sin(Math.min(1, v / 0.30) * Math.PI * 0.5) * Math.pow(1 - v * 0.52, 0.82) + Math.sin(v * 6.2 + k * 1.5) * 16 * v,
    m[1] - v * 540];
}
/* 主觸手：內環管 → 底唇凹槽裡的肉質基鞘 → 穿出底唇 → 一路漸細。回傳路徑點與半徑（65 點） */
function crFr(x) { return x - Math.floor(x); }
function crTentPath(i) {
  const h1 = crFr(i * 0.618 + 0.13), h2 = crFr(i * 0.755 + 0.41), th = ((i + (h1 - 0.5) * 0.55) / 16) * 6.2831853, ring = crSubPt(0.985, th, 1), cleft = crChamber(0.958, th), lip = crOnBell(1, th, 1), rL = Math.hypot(lip[0], lip[2]);
  const len = 250 + 360 * h2, P = [ring, [cleft[0], cleft[1] - 1.5, cleft[2]], [lip[0], lip[1] - 6.5, lip[2]]], R = [2.1, 4.6, 3.85];
  for (let s = 3; s <= 64; s++) {
    const f = (s - 2) / 62, r = rL * (1 - f * (0.06 + 0.34 * h2)) + Math.sin(Math.PI * Math.pow(f, 0.6)) * (8 + 34 * h1) + Math.sin(f * (5 + 3 * h2) + i * 1.3) * 13 * f, a = th + (Math.sin(f * (3.2 + 2.6 * h1) + i * 1.9) * 0.15 + Math.sin(f * 9 + i * 2.7) * 0.035) * f;
    P.push([Math.cos(a) * r, lip[1] - 6.5 - f * len, Math.sin(a) * r]);
    R.push((3.55 * Math.pow(1 - f * 0.86, 0.92) + 0.42) * (1 + 0.24 * Math.pow(0.5 + 0.5 * Math.sin(f * 24 * 6.2831853), 5) * (1 - f * 0.35)) * (1 + 0.25 * Math.exp(-f * 13)) * 0.80);   /* 根部只略粗，從薄邊順著長出來 */
  }
  return { P, R, len };
}
/* 黃金角密絨緣鬚（Phyllotaxis：137.508° = 2π/φ² ＋ 黃金準週期長短分布，三層錯落、零排線感，8 處感覺器缺口處自然留空） */
var CR_GA = 6.283185307179586 / (CR_PHI * CR_PHI);
function crFinePath(m, seg) {
  const th = (m * CR_GA) % 6.283185307179586, ly = m % 3, cf = crCleft8(th);
  const a0 = crChamber(0.946 + ly * 0.022, th), rA = Math.hypot(a0[0], a0[2]), P = [], R = [];
  const h1 = crFr(m * 0.61803399 + 0.17), h2 = crFr(m * 0.75487767 + 0.31);
  /* 黃金準週期連續輪廓：永不重複、自相似 */
  const gq = 0.5 + 0.25 * Math.sin(th * 3 + 0.4) + 0.15 * Math.sin(th * 5 - 1.1) + 0.10 * Math.cos(th * 8 + 2.3);
  /* 三層長度層次：外層緻密短絨（20–56）、中層柔絲（48–112）、偶發細長飄鬚（100–178）；感覺器缺口處自然收短 */
  const tierLen = ly === 0 ? (20 + 36 * h1) : ly === 1 ? (46 + 64 * Math.pow(h1, 1.15)) : (h2 > 0.62 ? 96 + 82 * h1 : 32 + 48 * h1);
  const len = tierLen * (0.72 + 0.56 * gq) * (1 - 0.52 * cf);
  const curlOut = (6 + 18 * h2) * (ly === 0 ? 1.15 : 0.85), swDir = (h1 - 0.5) * 0.14;
  for (let s = 0; s <= seg; s++) {
    const f = s / seg;
    const r = rA * (1 - f * (0.08 + 0.16 * (ly === 2 ? 1 : 0.4))) + Math.sin(f * Math.PI * 0.88) * curlOut - f * f * 8 * (ly === 2 ? 1 : 0.3);
    const a = th + swDir * Math.pow(f, 1.35) + Math.sin(f * (3.6 + 2.4 * h2) + m * 0.9) * 0.048 * f;
    P.push([Math.cos(a) * r, a0[1] - f * len, Math.sin(a) * r]);
    R.push((0.72 * Math.exp(-f * 4.5) + 0.64 * Math.pow(1 - f * 0.86, 0.95) + 0.10) * (ly === 0 ? 0.82 : 1.0));
  }
  return { P, R, len };
}

/* 把管子的折角順成圓彎：只動轉角超過 9° 的點，頭尾不動，所以接點不會跑掉 */
function crEase(P0, loop) {
  const P = P0.map(p => p.slice()), n = P.length; if (n < 4) return P;
  for (let t = 0; t < 60; t++) {
    const Q = P.map(p => p.slice()); let hit = 0;
    for (let i = loop ? 0 : 1; i < n - 1; i++) {
      const a = Q[i ? i - 1 : n - 2], b = Q[i], c = Q[i + 1], u = crNorm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), v = crNorm([c[0] - b[0], c[1] - b[1], c[2] - b[2]]);
      if (u[0] * v[0] + u[1] * v[1] + u[2] * v[2] > 0.988) continue;
      hit = 1; for (let d = 0; d < 3; d++) P[i][d] = (a[d] + 2 * b[d] + c[d]) / 4;
    }
    if (loop) P[n - 1] = P[0].slice();
    if (!hit) break;
  }
  return P;
}
function crBuildBell(B, lod) {
  /* 近景：完整雙層膜；中景：降細分的雙層膜；遠景只留外膜輪廓 */
  /* 內膜腔室之間的稜線沿黃金螺線走，網格跟著同一條螺線轉，稜線才會落在頂點上、不出現鋸齒（曲面本身沒變） */
  const vs = 1 - CR_P5, tw = v => (crSpiral(Math.min(1, v / vs)) - crSpiral(CR_VMID)) / 6.2831853;
  if (lod < 2) B.mesh(lod ? 84 : 150, lod ? 128 : 224, (u, v) => crChamber(v, u * 6.2831853), 'inner', true, 64, null, tw);
  B.end('inner');
  B.mesh(lod ? 76 : 120, lod ? 128 : 192, (u, v) => crOnBell(v, u * 6.2831853, 1), 'outer', true, 48, null, tw);
  B.end('outer');
  if (lod === 2) return;

  /* 內捲緣帆（Velarium，寬度 φ⁻⁴ ≈ 44）：從底唇內側連續捲折進傘腔，帶 8 處微缺刻與斐波那契 5-8-13 柔波，游泳收縮時會慢半拍向內翻捲 */
  const vW = CR_R0 * Math.pow(CR_PHI, -4);
  B.mesh(lod ? 7 : 12, lod ? 96 : 160, (u, v) => {
    const th = u * 6.283185307179586, root = crChamber(0.956, th), r0 = Math.hypot(root[0], root[2]);
    const cf = crCleft8(th), fw = crFibWave(th + 0.22);
    const inCurl = vW * Math.pow(v, 1.15) * (1 - 0.34 * cf + 0.10 * fw);
    const drop = -19 * Math.sin(v * Math.PI * 0.72) - 7 * v + 4.5 * fw * v * v + 6.5 * cf * v;
    const r = Math.max(40, r0 - inCurl);
    return [Math.cos(th) * r, root[1] + drop, Math.sin(th) * r];
  }, 'velar', true, 48);

  /* 8 個主感覺器囊袋（溫潤嵌入 8 處正輻／間輻微缺刻內）＋ 8 個次感覺芽，兜帽內含平衡石 */
  for (let k = 0; k < 16; k++) {
    const prim = (k & 1) === 0, th = (k / 16) * 6.2831853, a = crSubPt(0.982, th, 1.1), h = crOnBell(1, th, 1); h[1] -= prim ? 1.5 : 2.2;
    const mid = crLerp(a, h, 0.52); mid[1] -= 1.5;
    B.tube([a, mid, [h[0], h[1] + 2.8, h[2]]], t => (prim ? 1.25 : 0.85) * (1 - t * 0.25), 5, 'vessel');
    const ry = -th + Math.PI * 0.5, cr = Math.cos(ry), sr = Math.sin(ry), scR = prim ? 1.28 : 0.76;
    const xf = p => [h[0] + p[0] * cr + p[2] * sr, h[1] + p[1], h[2] - p[0] * sr + p[2] * cr];
    B.mesh(7, 8, (u, v) => { const an = (u - 0.5) * Math.PI * 1.16, rr = (4.8 * Math.sin(v * Math.PI * 0.82) + 1.2) * scR; return [Math.sin(an) * rr, (4.4 - v * 10.6) * scR, Math.cos(an) * rr * 0.86]; }, 'rhop', false, 6, xf);
    B.mesh(6, 8, (u, v) => { const f = v * Math.PI, t = u * 6.2831853, r = 2.0 * scR * Math.sin(f); return [Math.cos(t) * r * 0.85, (-2.6 + Math.cos(f) * 2.6) * scR, (1 + Math.sin(t) * r * 0.85)]; }, 'stat', true, 5, xf);
  }
}

/* ---- 4. 中央：單一連續的消化循環腔，生殖腺直接長在囊壁上，四條口溝一路貫通到口腕 ---- */
function crBuildCenter(B, lod, bd) {
  /* 近景的 16 條主觸手是立體管，和傘緣共用同一個變形；中遠景改用面向鏡頭的細帶（crBuildStrands），路徑相同 */
  if (lod === 0) for (let i = 0; i < 16; i++) { const T = crTentPath(i); const at = B.v.length; B.tube(T.P, t => T.R[Math.round(t * 64)], 6, 'tent'); for (let z = at + 6; z < B.v.length; z += 9) B.v[z] = i; /* 觸手編號：讓每條有自己的彎度 */ }

  B.mesh(68, 64, (u, v) => crGastro(u * 6.2831853, v), 'gastro', true, 24);
  const weld = [];
  for (let i = 0; i <= 144; i++) { const th = (i / 144) * 6.2831853; weld.push(crSubPt(crRim(th), th, 1)); }
  B.tube(weld, 1.55, 5, 'canal', true);

  for (let k = 0; k < 4; k++) {   /* 四枚馬蹄形生殖腺：u=0 就在囊壁上 */
    const mid = k * 1.5707963 + 0.785398;
    const at = v => { const s = (v - 0.5) * 2, th = mid + s * 0.48, arch = Math.cos(s * Math.PI * 0.5), p = crGastro(th, 0.05 + 0.14 * arch); return [th, Math.hypot(p[0], p[2]), p[1], arch, Math.sin(v * Math.PI)]; };
    B.mesh(76, 12, (u, v, nv) => {
      const [th, rB, yB, arch, e] = at(v), f1 = Math.sin(v * 38 + k * 1.4) * 7.2 * Math.pow(u, 1.18) * e * B.lp(38, nv), f2 = Math.sin(v * 82 - k * 2.1 + u * 2.5) * 3.2 * Math.pow(u, 1.85) * e * B.lp(82, nv);
      const r = rB + u * 18 * e + f1 + f2 * 0.55;
      return [Math.cos(th) * r, yB - u * 16 * (0.42 + 0.58 * arch) + f2 * 0.5, Math.sin(th) * r];
    }, 'gonad', false, 4);
    if (lod < 2) B.mesh(52, 8, (u, v, nv) => {
      const [th, rB, yB, arch, e] = at(v), g = B.lp(52, nv), r = rB - 2 + u * 11 * e + Math.sin(v * 52 + k * 2) * 4.4 * u * e * g;
      return [Math.cos(th) * r, yB - u * 9.5 * arch + Math.cos(v * 52 + k) * 3 * u * e * g, Math.sin(th) * r];
    }, 'gonadIn', false, 4);
    if (bd) for (let i = 0; i < 160; i++) {   /* 胃絲與卵囊微珠 */
      const v = 0.06 + (i / 159) * 0.88, [th, rB, yB, arch, e] = at(v), u = 0.50 + 0.48 * ((i * 7) % 11) / 10, br = 0.5 + 0.5 * ((i * 13) % 7) / 6;
      const r = rB + u * 18 * e + Math.sin(v * 38 + k * 1.4) * 7.2 * Math.pow(u, 1.18) * e;
      bd([Math.cos(th) * r, yB - u * 16 * (0.42 + 0.58 * arch), Math.sin(th) * r], [0.42 + 0.30 * br, 0.72 + 0.18 * br, 1], 1.7 + 1.4 * br * e, 0.58 * e, i * 0.25 + k);
    }
  }
  /* 正輻口溝：從消化囊頂沿垂管直下、穿過口唇，接成大口腕主脈，是同一條管。
     原絲沒有口腕，所以管子在口唇以下的面延後到口腕那一段才送出（頂點共用，沒有接縫） */
  for (let k = 0; k < 4; k++) {
    const sp = crArmSpine(k), p = [];
    for (let s = 0; s <= 40; s++) p.push(crGastro(k * 1.5707963, 0.02 + (s / 40) * 0.98));
    for (let s = 1; s <= 96; s++) { const q = sp(s / 96); p.push([Math.cos(q[0]) * q[1], q[2], Math.sin(q[0]) * q[1]]); }
    B.tube(p, t => t < 0.30 ? 1.5 + 2.3 * (t / 0.30) : 3.8 * Math.pow(1 - ((t - 0.30) / 0.70) * 0.78, 0.85) + 0.65, 7, 'midrib', false, 40 / 136);
  }
}

/* ---- 5. 第二八面體下方的口柱：S3 四重螺旋（預設）／S1 對數海螺（原型 buildSubCenterAxis） ---- */
function crBuildSub(B, lod, bd) {
  if (CR.sub === 'S1') {
    const conch = (u, v) => {
      const th = v * 3.9 * 6.2831853, ph = u * 6.2831853, e = Math.pow(Math.max(0, 1 - v), 1.24);
      const ax = 42 * e * Math.sin(Math.min(1, v * 5) * Math.PI * 0.5);
      const tr = (34 * e + 2.2) * (1 + 0.14 * Math.cos(ph * 4) + 0.04 * Math.cos(ph * 12)), r = ax + Math.cos(ph) * tr;
      return [Math.cos(th) * r, -160 - v * 330 + Math.sin(ph) * tr * 0.86, Math.sin(th) * r];
    };
    B.mesh(108, 24, conch, 'sub', true, 14);
    for (let i = 1; i <= 18; i++) {
      const v = 0.06 + (i / 19) * 0.86, p = [];
      for (let j = 0; j <= 32; j++) p.push(conch(j / 32, v));
      B.tube(p, 1.15 * (1 - v * 0.55), 6, 'core', true);
    }
    return;
  }
  const ridge = y => y >= -100 ? 61.5 : y <= -224 ? 0 : 61.5 * Math.pow(1 - (-100 - y) / 124, 1.55);
  const ax = []; for (let s = 0; s <= 48; s++) ax.push([0, -214 - (s / 48) * 320, 0]);
  B.tube(ax, t => 3.8 * Math.pow(1 - t, 0.85) + 0.55, 10, 'core');
  for (let k = 0; k < 4; k++) {
    const ev = (u, v, nv) => {
      const y = -102 - v * 440, weld = Math.min(1, v / 0.24), fr = Math.max(0, (v - 0.16) / 0.84), ts = fr * fr * (3 - 2 * fr);
      const tw = k * 1.5707963 + Math.pow(fr, 1.38) * 2.65 * 6.2831853, rr = ridge(y);
      const inR = rr * (1 - ts * 0.76) * 0.55 + (1 - Math.pow(fr, 0.85)) * 2.2;
      const outR = (rr + 2 + 9 * Math.sin(weld * Math.PI * 0.6)) * (1 - ts) + (34 * Math.pow(1 - fr, 0.94) + 2.2) * ts;
      const m = Math.pow(fr, 0.75) * Math.pow(u, 1.3), side = (u - 0.35) * 16 * Math.pow(1 - fr, 0.8) * m;
      const ruf = (Math.sin(v * 64 + k * 1.57) * 4.4 * B.lp(64, nv) + Math.cos(v * 128 - k) * 1.5 * B.lp(128, nv)) * m * (1 - fr * 0.62);
      const rad = inR * (1 - u) + outR * u + ruf;
      return [Math.cos(tw) * rad - Math.sin(tw) * side, y, Math.sin(tw) * rad + Math.cos(tw) * side];
    };
    B.mesh(104, 14, ev, 'sub', false, 4);
    if (bd) for (let s = 8; s < 180; s++) { const v = s / 179; bd(ev(1, v, 999), [0.60, 0.85, 1], 2.1 * (1 - v * 0.45), 0.66 * Math.min(1, v * 8) * (1 - v * 0.48), v * 12 + k); }
  }
}

/* ---- 6. 四個大口腕：從十字口唇接著展開（原型 buildFourGrandOralArms） ---- */
function crBuildArms(B, lod, bd) {
  /* 中膠層懸韌導管：垂管內壁連到 n 上下八面體的四個角（原絲沒有八面體，所以放在這一段） */
  if (lod < 2) for (let k = 0; k < 4; k++) for (const g of [[0.42, 148], [0.85, -100]]) {
    const th = k * 1.5707963, w = crGastro(th, g[0]), c = [Math.cos(th) * 56, g[1], Math.sin(th) * 56], m = crLerp(w, c, 0.5); m[1] += 4;
    B.tube(Array.from({ length: 13 }, (_, i) => { const t = i / 12, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), d = t * t; return [0, 1, 2].map(k => w[k] * a + m[k] * b + c[k] * d); }), t => 1.45 - 0.45 * Math.sin(t * Math.PI), 6, 'canal');
  }
  for (let k = 0; k < 4; k++) {
    const spine = crArmSpine(k), b = [];
    for (let s = 0; s <= 96; s++) { const v = s / 96, p = spine(v), r = p[1] - 5.2 * (1 - v * 0.6); b.push([Math.cos(p[0]) * r, p[2] - 2, Math.sin(p[0]) * r]); }
    if (lod < 2) B.tube(b, t => (lod ? 3.2 : 5.4) * Math.pow(1 - t * 0.86, 0.9) + 0.4, lod ? 6 : 10, 'midrib');
    for (const w of [-1, 1]) {
      const ev = (u, v, nv) => {
        const p = spine(v), root = Math.sin(Math.min(1, v * 5.5) * Math.PI * 0.5), wid = root * (68 * Math.pow(1 - v * 0.68, 0.82) + 8);
        /* 大片柔軟的荷葉褶，不加細密的尖褶（照真實水母的口腕） */
        const f1 = Math.sin(v * 19 + k * 1.57 + w * 0.85 + 1.3 * Math.sin(v * 7 + k * 2.1)) * Math.pow(u, 1.22) * root * 23 * B.lp(24, nv);
        const f2 = Math.sin(v * 41 - k * 2.1 + u * 1.5 + 1.1 * Math.sin(v * 11 + w)) * Math.pow(u, 1.95) * 7.5 * B.lp(41, nv);
        const th = p[0] + w * (u * 0.36 * (0.45 + 0.55 * (1 - v * 0.5)) + (f1 + f2) * 0.0042);
        const r = p[1] + u * wid * 0.84 + f1 * 0.54 + f2 * 0.48;
        return [Math.cos(th) * r, p[2] + f1 * 0.32 + f2 * 0.36 - u * 10 * (1 - v * 0.5), Math.sin(th) * r];
      };
      B.mesh(lod ? 124 : 236, lod ? 16 : 18, ev, 'curtO', false, 4);
      if (lod < 2) B.mesh(lod ? 76 : 168, lod ? 8 : 10, (u, v, nv) => {   /* 內層窄幅細褶 */
        const p = spine(v), root = Math.sin(Math.min(1, v * 5.2) * Math.PI * 0.5), wi = root * (24 * Math.pow(1 - v * 0.65, 0.85) + 4);
        const r1 = Math.sin(v * 33 + k * 2.3 - w * 1.2) * Math.pow(u, 1.3) * root * 9.5 * B.lp(33, nv);
        const th = p[0] + w * (u * 0.14 + r1 * 0.005), r = p[1] - 3 + u * wi * 0.55 + r1 * 0.65;
        return [Math.cos(th) * r, p[2] + r1 * 0.45, Math.sin(th) * r];
      }, 'curtI', false, 3);
      if (bd) for (let i = 0; i < 230; i++) {   /* 褶邊上零星的刺絲胞團：大小位置都不規則，帶著曲面法線，跟褶邊一起飄 */
        const rnd = q => { const x = Math.sin((i + 1) * q + k * 7.3 + w * 3.1) * 43758.5453; return x - Math.floor(x); };
        const v = 0.02 + 0.96 * rnd(12.9898), u = 1 - 0.55 * Math.pow(rnd(78.233), 1.6), big = Math.pow(rnd(37.719), 3), NV = 236;
        const p = ev(u, v, NV), a = ev(u - 0.03, v, NV), c = ev(u, v - 0.002, NV), d = ev(u, v + 0.002, NV);
        const n = crNorm(crCross([p[0] - a[0], p[1] - a[1], p[2] - a[2]], [d[0] - c[0], d[1] - c[1], d[2] - c[2]])), wv = 8.2 * v * Math.pow(u, 1.15);
        bd(p, [0.62, 0.86, 1], (0.9 + 1.9 * big) * (1 - v * 0.42), (0.28 + 0.55 * big) * Math.min(1, v * 9) * Math.pow(1 - v, 0.55), v * 16 + k + w, [n[0] * wv, n[1] * wv, n[2] * wv], v);
      }
    }
  }
}

/* ---- 7. 永遠朝向鏡頭的細帶：96 條細絲（全部 LOD）＋中遠景的 16 條主觸手。根部直接在底唇裡，沒有淡出縫隙 ---- */
function crBuildStrands(lod) {
  const v = [], f = []; let nv = 0;
  /* aA: 位置, 左右 -1/1；aB: 切線方向, 半寬；aC: 沿長度 0..1, 切線一步的長度比例, 透明度, 擺動 */
  const strand = (T, pick, al, sway, num) => {   /* num：觸手編號，和左右一起存（±(1+編號)） */
    const n = T.P.length - 1;
    pick.forEach((s, q) => {
      const p = T.P[s], a = T.P[Math.max(0, s - 1)], b = T.P[Math.min(n, s + 1)], t = crNorm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
      for (const side of [-1, 1]) v.push(p[0], p[1], p[2], side * (1 + num), t[0], t[1], t[2], T.R[s], s / n, 5 / T.len, al, sway);
      if (q < pick.length - 1) { const k = nv + q * 2; f.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    });
    nv += pick.length * 2;
  };
  if (lod) { const pick = [0, 1, 2]; for (let s = 2 + [0, 2, 8][lod]; s < 64; s += [0, 2, 8][lod]) pick.push(s); pick.push(64); for (let i = 0; i < 16; i++) strand(crTentPath(i), pick, 0.80, 1, i); }
  const seg = [14, 10, 6][lod], N = [220, 140, 64][lod];
  for (let q = 0; q < N; q++) strand(crFinePath(q, seg), Array.from({ length: seg + 1 }, (_, i) => i), [0.58, 0.56, 0.78][lod], 1.16, 40 + q);
  return { v: buf(new Float32Array(v)), f: buf(new Uint32Array(f), gl.ELEMENT_ARRAY_BUFFER), cnt: f.length };
}

function crBuildLod(lod) {
  /* 段數就是 v24 的精簡段數；中景 0.60、遠景 0.32 */
  const B = crBuilder([1, 0.60, 0.32][lod]), bv = [];
  const bd = lod === 0 ? (p, c, sz, al, ph, w, wv) => bv.push(p[0], p[1], p[2], sz, c[0], c[1], c[2], al, w ? w[0] : 0, w ? w[1] : 0, w ? w[2] : 0, wv || 0, ph) : null;
  crBuildBell(B, lod); B.end('bell');
  crBuildCenter(B, lod, bd); B.end('center');
  const n0 = bv.length / 13;                     /* 原絲沒有口腕，只畫前面這一段光珠 */
  B.flush();                                     /* 口溝管在口唇以下的部分 */
  crBuildSub(B, lod, bd); B.end('sub');
  crBuildArms(B, lod, bd); B.end('arms');
  const nI = B.range.inner[1], nO = B.range.outer[1], nB = nI + nO + B.range.bell[1];
  return {
    v: buf(new Float32Array(B.v)), f: buf(new Uint32Array(B.f), gl.ELEMENT_ARRAY_BUFFER), cnt: B.f.length,
    inner: nI, outer: nO, bell: nB, body: nB + B.range.center[1], str: crBuildStrands(lod),
    bead: bv.length ? { b: buf(new Float32Array(bv)), n: bv.length / 13, n0 } : null
  };
}

/* ---- 8. 著色器 ---- */
/* 全身共用同一個生物力學變形（2026-12-22 生物力學與水體物理升級）：
   1. 傘體行進肌肉收縮波（uWave = [cApex, cMid, cRim, uJet]）：傘頂/中段先收縮、柔軟傘緣慢半拍划槳翻折，與游泳相位完全同步。
   2. 不可壓縮中膠層體積守恆：傘徑收窄時傘頂軸向拉長、傘緣向下劃掃；回張時微微外展吸氣。
   3. 口腕與觸手水體動力學：收縮噴流（uJet>0）將觸手與口腕收束拉直進尾流；回張停止渦環（uJet<0）使中段柔順外鼓。
   4. 兩段式流體慣性拖尾（近端 uDrag ＋ 遠端慢半拍 uDrag2）：轉彎與減速時形成真實水中 S 形波動。靜態外型、霧面與 n 零更動。 */
var CR_DEF = `
uniform float uT,uC,uAlive,uSeed,uArm;uniform vec2 uDrag,uDrag2,uAsp;uniform vec4 uWave,uVa,uVb;
float gTn=0.0;   /* 1＝正在算觸手：口腕的寬窄不套用到觸手 */
float crLen(float d,float k){return d*mix(1.0,k,smoothstep(0.0,300.0,d));}   /* 拉長或縮短是漸進的，不會有折角 */
vec3 crD(vec3 p,float br){
  float r0=length(p.xz),wa=smoothstep(80.0,290.0,r0);
  p.xz*=mix(1.0,uAsp.x,wa);
  p.y+=max(p.y-175.0,0.0)*(uAsp.y-1.0)+wa*clamp(p.y+30.0,-160.0,0.0)*(uAsp.y-1.0)*0.9;   /* 傘胖瘦：傘頂抬高或壓低、傘緣跟著放長 */
  /* 個體差異（2026-12-23）：uVa＝傘緣外張、傘頂尖或平、圓瓣深淺、圓瓣數；uVb＝口腕寬窄、左右不對稱、方向、觸手疏密。只看位置，所以每一層膜和觸手根部都一起變，不會分開 */
  float hb=smoothstep(170.0,-30.0,p.y),lob=cos(uVa.w*atan(p.z,p.x+0.0001)),hr=smoothstep(190.0,-90.0,p.y)*wa;
  p.xz*=1.0+uVa.x*hb*wa+uVa.z*lob*hr;p.y-=uVa.z*70.0*(0.5+0.5*lob)*hr;
  p.y+=uVa.y*exp(-r0*r0/16000.0)*smoothstep(110.0,230.0,p.y);
  vec2 vd=vec2(cos(uVb.z),sin(uVb.z));p.xz+=vd*dot(p.xz,vd)*uVb.y*wa;
  p.xz*=mix(1.0,uVb.x,smoothstep(-230.0,-430.0,p.y)*(1.0-gTn));
  float down=1.0-smoothstep(-200.0,338.0,p.y),rr=length(p.xz),w=smoothstep(65.0,300.0,rr)*down;
  float cLoc=mix(mix(uWave.x,uWave.y,smoothstep(0.05,0.55,down)),uWave.z,smoothstep(0.45,0.98,down));
  float whip=(uWave.y-uWave.z)*smoothstep(0.56,1.0,down);
  float micro=sin(uT*0.85+uSeed-down*2.1)*br*0.26*uAlive,lag=1.0-0.68*smoothstep(215.0,620.0,-p.y);
  p.xz*=(1.0+micro*(0.30+down*0.70)*lag)*(1.0-0.21*cLoc*w*lag+0.075*whip*w*lag);
  p.y+=-micro*18.0*(1.0-down*0.5)+uWave.y*28.0*(1.0-down*0.78)-uWave.z*20.0*w;
  float q=max(0.0,-87.0-p.y)/668.0;
  if(p.y<-230.0)p.y=-230.0-crLen(-230.0-p.y,uArm);
  float jetEnv=smoothstep(0.06,0.42,q)*(1.0-0.35*q),jetIn=max(uWave.w,0.0),vorOut=max(-uWave.w,0.0);
  p.xz*=1.0-0.13*jetIn*jetEnv+0.11*vorOut*jetEnv;
  p.y-=18.0*jetIn*q;
  float q1=q*(1.0-0.52*q),q2=q*q;
  p.xz+=uDrag*q1+uDrag2*q2+vec2(sin(uT*0.48+uSeed-q*2.6),cos(uT*0.39+uSeed*1.3-q*2.2))*13.0*uAlive*q;
  return p;}
`;
/* 真的生物發光（2026-12-23）：神經訊號從一個點出發，沿著葉片往兩邊跑，約 0.25 秒繞到對面；
   每一處都是約 30 毫秒亮起、再指數衰減（使用者 2026-11-18 定）。uBl＝距這一拍幾秒、起點角度、強度、衰減速度 */
var CR_BLI = `
uniform vec4 uBl;
float bli(float an,float lf,float rn){float s=abs(fract(an/6.2831853-uBl.y+0.5)-0.5),t=uBl.x-s*0.50-rn-fract(lf*0.618)*0.05;return t<0.0?0.0:uBl.z*(1.0-exp(-t*34.0))*exp(-t*uBl.w);}
`;
/* 觸手：先跟傘緣一起變形，再疊加脈動渦環波與細微水體擺動。沿長度 0.045 以內擺動是 0，根部鎖死在環管與底唇 */
var CR_TEN = `
uniform float uTen;
vec3 crTn(vec3 p,float v,float sway,float num){
  gTn=1.0;if(p.y<-215.0)p.y=-215.0-crLen(-215.0-p.y,uTen);
  float an=atan(p.z,p.x),m=pow(max(0.0,(v-0.045)/0.955),1.65)*uAlive*sway;
  p=crD(p,0.025);
  float vor=sin(3.14159*clamp(v*1.15-0.08,0.0,1.0))*(max(-uWave.w,0.0)*22.0-max(uWave.w,0.0)*14.0)*m;
  float a=vor+sin(uT*0.92+uSeed-v*4.0+an*2.0)*14.0*m,b=cos(uT*0.68+uSeed*0.7-v*3.0-an*2.0)*10.0*m,c=cos(an),s=sin(an);
  float id=fract(num*0.61803399)*6.2831853,m2=m*step(-0.5,sway)*38.0;
  a+=sin(v*4.2+id+uT*0.18)*m2;b+=cos(v*3.1+id*1.7-uT*0.15)*m2*1.20;   /* 每條觸手自己的彎度，慢慢變，不會整束平行 */
  p.xz+=vec2(c*a-s*b,s*a+c*b);
  return p;}
`;

/* 全身共用：膠質色階與濕潤表面的反射 */
var CR_GEL = `
/* 藍光染色的膠質：暗處深藍黑 → 鈷藍 → 湛藍 → 冰白。所有部位共用這一條色階，永遠紅 ≤ 綠 ≤ 藍 */
vec3 gel(float t){vec3 c=mix(vec3(0.002,0.009,0.050),vec3(0.018,0.082,0.52),smoothstep(0.02,0.42,t));c=mix(c,vec3(0.17,0.46,1.16),smoothstep(0.36,0.72,t));return mix(c,vec3(0.88,1.14,2.05),smoothstep(0.62,1.08,t));}
/* 傘的膠質：厚而背光是深藍，光透過來是湛藍，受光面是銀白 */
vec3 sil(float t){vec3 c=mix(vec3(0.005,0.022,0.160),vec3(0.032,0.135,0.80),smoothstep(0.02,0.38,t));c=mix(c,vec3(0.22,0.46,1.45),smoothstep(0.30,0.66,t));return mix(c,vec3(1.12,1.38,2.50),smoothstep(0.56,1.06,t));}
/* 攝影棚式的反射：左右兩片柔光箱加一條長燈管。照在有皺褶的濕潤表面上，會被拉成流動的亮紋 */
float env(vec3 R){float z=dot(R,normalize(cross(uL1,uL3)));
  return smoothstep(0.60,0.92,dot(R,uL1))*0.85+smoothstep(0.72,0.95,dot(R,uL3))*0.60+exp(-(z-0.36)*(z-0.36)*90.0)*smoothstep(-0.35,0.55,dot(R,uL1+uL3)*0.6)*0.55;}
`;
/* 軟組織（2026-12-22 v34，霧面外膜＋平滑薄邊，照真實水母拿掉排線）：內膜是乳白、有肉的身體，主燈在上方，背光處深藍、受光處銀白；外膜是霧面（近景在 crGelShader）；
   口腕是乳藍色、邊緣銀亮，觸手是暗藍細絲。輸出已乘透明度 */
/* 傘緣（H1×H3 黃金準週期海月緣膜）：8 處極淺微缺刻的乳白柔厚膠質唇過渡，收邊柔化、沒有生硬圓規切線 */
var CR_LAP = `
vec2 lap(float u){return vec2(0.0,0.994);}
float hemS(float u,float v){float th=u*6.2831853,cf=pow(0.5+0.5*cos(8.0*th),10.0),fw=0.5+0.5*(0.55*sin(5.0*th+0.7)+0.45*sin(8.0*th-1.2));float cush=smoothstep(0.76,0.94,v)*(1.0-0.55*smoothstep(0.955,0.996,v));return 1.0+cush*(0.34+0.18*fw+0.22*cf);}
`;
/* 傘面個體花紋：像珍珠水母的白色圓斑，大小、位置、有無都隨機。uPt＝斑點濃淡、斑點疏密（整數）、乳白程度、傘頂霜白（負的是深藍）。
   uRw＝警戒時沿傘緣繞圈的光（Atolla 水母被攻擊時的做法）：位置、強度 */
var CR_PAT = `
uniform vec4 uPt;uniform vec2 uRw;
float ph2(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*24634.6345);}
float spotL(vec2 q,float per,float sd){vec2 c=floor(q),f=fract(q);float m=0.0;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(float(i),float(j)),k=c+g;k.x=mod(k.x,per);float a=ph2(k+sd),b=ph2(k.yx+sd+7.1);vec2 d=g+vec2(0.2+0.6*a,0.2+0.6*b)-f;float rd=0.13+0.27*fract(a*7.7+b);m=max(m,step(0.34,fract(a*13.1+b*3.7))*(1.0-smoothstep(rd*0.45,rd,length(d))));}return m;}
float spots(float x,float v){return spotL(vec2(x*uPt.y,v*uPt.y*0.36),uPt.y,uSeed)*smoothstep(0.06,0.22,v)*(1.0-smoothstep(0.80,0.95,v));}
float capK(float v){return 1.0-smoothstep(0.16,0.46,v);}
float rwave(float x,float v){float d=abs(fract(x-uRw.x+0.5)-0.5);return uRw.y*exp(-d*d*120.0)*smoothstep(0.62,0.93,v);}
`;
function crTissueShader(lod) {
  const nm = CR.mats.length, hi = lod === 0;
  const vs = `precision highp float;
attribute vec3 aPos;attribute vec3 aNor;attribute vec3 aUM;
uniform mat4 uVP;uniform vec3 uEye;uniform float uFoc;varying float vTh;varying float vLn;
uniform vec4 uA[${nm}];uniform vec4 uB[${nm}];uniform vec4 uK[${nm}];uniform vec4 uE[${nm}];uniform vec4 uG[${nm}];
varying vec3 vN;varying vec3 vV;varying vec3 vW;varying vec2 vUv;varying vec4 vA;varying vec4 vB;varying vec4 vK;varying vec4 vE;
${CR_DEF}${CR_TEN}
void main(){int id=int(aUM.z+0.5);vA=uA[id];vB=uB[id];vK=uK[id];vE=uE[id];vec4 g=uG[id];vE.w=g.y;vUv=aUM.xy;
  vec3 p;float cut=0.0;if(g.w>0.001){p=crTn(aPos,vUv.y,g.w,aUM.x);cut=step(uVb.w*0.55+0.45,fract(aUM.x*0.754877));}else p=crD(aPos,g.x);
  if(g.z>0.001){float an=atan(p.z,p.x);p+=aNor*sin(uT*2.0+uSeed-vUv.y*5.8+an*2.0)*g.z*pow(max(vUv.x,0.0001),1.15)*vUv.y*uAlive;}
  vN=aNor;vV=uEye-p;vW=p;gl_Position=uVP*vec4(p,1.0);
  /* 細管在畫面上至少約 1.3 像素寬，變粗多少就調暗多少：遠看是連續的細線，不會斷成點狀虛線 */
  vTh=1.0;vLn=0.0;if(vK.w>2.5){float need=0.66*max(gl_Position.w,1.0)/uFoc,r=vK.z<0.5&&vK.z>0.45?0.75:1.25,ex=max(need-r,0.0);vLn=1.0-smoothstep(1.4,3.2,r/need);if(ex>0.0){p+=aNor*ex;vTh=max(r/need,0.30);gl_Position=uVP*vec4(p,1.0);}}if(cut>0.5)gl_Position=vec4(2.0,2.0,2.0,1.0);}`;
  const fs = `precision highp float;
varying vec3 vN;varying vec3 vV;varying vec3 vW;varying vec2 vUv;varying vec4 vA;varying vec4 vB;varying vec4 vK;varying vec4 vE;varying float vTh;varying float vLn;
uniform vec3 uL1,uL2,uL3,uUp,uTintC;uniform float uFoc,uT,uC,uFlash,uDim,uHasN,uFog,uFar,uDet,uGlow,uOne,uSeed;uniform vec3 uPu;${CR_PAT}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
/* 橫向週期是 per 的雜訊：繞傘一圈頭尾相接，沒有接縫 */
float vn(vec2 p,float per){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);float a=mod(i.x,per),b=mod(i.x+1.0,per);return mix(mix(h2(vec2(a,i.y)),h2(vec2(b,i.y)),f.x),mix(h2(vec2(a,i.y+1.0)),h2(vec2(b,i.y+1.0)),f.x),f.y);}
${hi ? `/* 隨機散布的顆粒：每格一顆，位置、大小、有無都隨機，看不出格子 */
float dots(vec2 q,float per,float keep,float seed,float cpx,vec2 sh){vec2 c=floor(q),f=fract(q)-0.5;c.x=mod(c.x,per);float r=h2(c+seed),s=h2(c.yx+seed+3.7);
  f+=(vec2(r,s)-0.5)*0.62+sh;float rd=max(0.10+0.16*s*s,0.75/cpx);return step(1.0-keep,fract(r*7.13+s))*(1.0-smoothstep(rd*0.25,rd,length(f)));}
/* 輻管（照海月水母）：16 條，從胃往外直走。一條不分岔、下一條往下分成三股，走向微微不齊，深淺也不同。回傳亮度 */
float canal(float u,float v,float rr,float px){
  float q=u*16.0,k=floor(q+0.5),h=h2(vec2(mod(k,16.0),3.7)),x=q-k+(vn(vec2(u*48.0,v*7.0),48.0)-0.5)*0.16+(h-0.5)*0.10,br=step(0.5,mod(k,2.0)),un=0.3927*rr;
  float sp=0.235*smoothstep(0.50,0.90,v)*br,d=min(abs(x),abs(abs(x)-sp)),w=max(mix(5.2,2.6,smoothstep(0.30,0.90,v)),1.4/px);
  d*=un;return exp(-d*d/(w*w))*(0.45+0.55*h)*smoothstep(0.24,0.36,v)*(1.0-smoothstep(0.84,0.95,v));}
` : ''}${CR_GEL}${CR_LAP}void main(){
  float front=gl_FrontFacing?1.0:0.0,kind=vK.w,bell=1.0-step(1.5,kind),tube=step(2.5,kind),sheet=1.0-bell-tube;
  vec3 V=normalize(vV),N=normalize(vN+vec3(0.0,1e-5,0.0));if(!gl_FrontFacing)N=-N;
  float ln=clamp(vLn,0.0,1.0),pole=mix(1.0,smoothstep(0.03,0.20,vUv.y),bell),lump=0.5;
  vec3 Tm=normalize(vec3(0.0,-1.0,0.0)+N*N.y+vec3(1e-4,0.0,0.0)),Tb=cross(N,Tm);
  if(bell>0.5){   /* 膠質表面大片柔和的起伏。只改打光，不改曲面 */
    float x=vUv.x-0.5*log(1.0+1.618034*vUv.y)/0.30634896/6.2831853;
    ${hi ? `float a=vn(vec2(x*7.0,vUv.y*3.4+3.0),7.0),b=vn(vec2(x*15.0,vUv.y*6.0),15.0);` : `float X=x*6.2831853,a=0.5+0.26*sin(X*3.0+vUv.y*5.0)+0.20*sin(X*5.0-vUv.y*9.0+1.7),b=0.5+0.40*sin(X*8.0+vUv.y*13.0);`}lump=a*0.65+b*0.35;
    N=normalize(N+Tm*((a-0.5)*0.42*pole)+Tb*((b-0.5)*0.34*pole));
  }else if(sheet>0.5){
    float a=${hi ? 'vn(vec2(vUv.x*3.0,vUv.y*26.0),64.0)' : '0.5+0.4*sin(vUv.y*82.0+vUv.x*5.0)'};lump=a;
    N=normalize(N+Tb*(a-0.5)*0.5);
  }
  /* 只有一兩個像素寬的管子，法線會被取樣到面外而亂跳、看起來像虛線，所以改用固定的明暗 */
  float ndv=mix(clamp(dot(N,V),0.0,1.0),0.42,ln),g1=1.0-ndv,g0=1.0-clamp(abs(dot(normalize(vN),V)),0.0,1.0);
  /* n 單位正面光學通透窗：視線會穿過 n、而且位在 n 前面的膜與輻管自動變透。照視線計算，從哪個方向看都對 */
  vec3 toC=vec3(0.0,24.0,0.0)-vW;float ah=dot(toC,-V);
  float ray=1.0-smoothstep(0.74,1.16,length((-V*ah-toC)/vec3(272.0,256.0,272.0)));
  float win=1.0-vE.w*uHasN*ray*smoothstep(-16.0,70.0,ah)*(1.0-0.55*g1*g1*g1);
  float tip=vE.z>0.5?1.0-smoothstep(0.87,1.0,vUv.y):1.0;
  float d1=max((dot(N,uL1)+0.42)/1.42,0.0),d3=max((dot(N,uL3)+0.42)/1.42,0.0),wrap=mix(d1*0.72+d3*0.40,0.62,ln);
  /* 透射：側後的藍光穿進膠質，靠近燈的那一側整片透出湛藍 */
  float bk=max(dot(-normalize(vN)*(front*2.0-1.0),-uL2)*0.5+0.5,0.0);bk*=bk;
  float refl=(ln>0.99)?0.25:env(reflect(-V,N)),fre=0.10+0.90*g1*g1*g1;
  float path=mix(1.0/(ndv+0.16),0.35+1.55*ndv,tube),body=1.0-exp(-(vB.w+vK.x*0.45)*path*(0.75+0.5*lump));
  float edge=g0*g0*g0;
  float t,al,sp=0.0,hot,fro=0.0,tex=1.0,outer=(1.0-step(0.5,kind))*(1.0-uOne),upx=uFoc/max(length(vV),1.0);
  if(bell>0.5){
    /* 一整塊厚的乳狀膠質：主燈在上方，光在膠質裡散得很開。用朝外的法線算，所以隔著傘看到的內側也一起透亮 */
    vec3 No=N*(front*2.0-1.0);No=normalize(mix(No,normalize(vW-vec3(0.0,40.0,0.0)),0.62*(1.0-outer)));   /* 內膜照整體的圓弧受光，摺角才不會變成一片亮刀 */
    vec3 K=normalize(uUp*0.85+uL1*0.60);
    float k0=clamp((dot(No,K)+0.50)/1.50,0.0,1.0);k0*=k0;
    float lobe=clamp(dot(V,-normalize(K+No*0.35)),0.0,1.0);lobe*=lobe;               /* 背光穿透 */
    float thick=1.0-exp(-0.46/(ndv+0.20)),mar=smoothstep(0.74,0.98,vUv.y);          /* 斜看時光走得更遠，所以更濃；傘緣是一圈厚唇 */
    float lipK=smoothstep(0.87,0.95,vUv.y);
    float low=smoothstep(0.40,0.78,vUv.y);   /* 下半部照不到主燈，由 n 和口腕的光從裡面補亮，結構才看得見 */
    vec2 lp=lap(vUv.x);float aav=1.3/(640.0*upx),pad=1.0-lp.x*lp.x,fur=smoothstep(0.80,0.95,vUv.y)*pow(lp.x,6.0),lin=exp(-pow((lp.y-vUv.y)/max(0.0075,1.2*aav),2.0));
    fro=0.14+0.86*k0+0.42*lobe*(1.0-0.45*thick)+0.18*g0*g0-lipK*0.16*k0+(0.20+0.16*low)*(lump-0.5)+0.15*low;
    al=mix(0.40,0.88,thick)*(1.0-0.40*lipK)*mix(0.70,1.0,front);hot=0.0;t=0.0;   /* 內膜：乳白、有肉，看得出是實體 */
    fro=mix(fro,0.34+0.50*k0+0.30*lobe+0.08*low,outer);al=mix(al,mix(0.10+0.12*g0*g0,0.20+0.50*thick,front),outer);   /* 外膜：霧面，斜看更濃（近景的霧化在 crGelShader） */
    al*=mix(1.0,clamp(uPt.z,0.45,1.35),outer);if(outer>0.5){float xs=vUv.x-0.5*log(1.0+1.618034*vUv.y)/0.30634896/6.2831853,ss=spots(xs,vUv.y)*uPt.x*front;fro+=0.46*ss+0.26*uPt.w*capK(vUv.y);al=min(al+0.26*ss+0.12*max(uPt.w,0.0)*capK(vUv.y),0.9);}
    fro+=mar*0.02+0.62*lin*(1.0-step(0.5,kind));al=mix(al,min(al+0.30*lin+0.10*mar*pad,0.88),1.0-step(0.5,kind));
    float vh=kind<0.5?vUv.y:min(vUv.y/0.9098,1.0);fro+=(hemS(vUv.x,vh)-1.0)*0.16;
    al*=1.0-smoothstep(lp.y-aav,lp.y+aav,vUv.y);
    float inN=uHasN*ray*smoothstep(-40.0,60.0,ah);fro=mix(fro,min(fro,0.50+0.22*fro),inN*0.85);   /* n 正前方的銀白退成藍，n 才不會被沖淡 */
${hi ? `    if(uDet>0.01&&kind>0.5){
      float rr=max(length(vW.xz),8.0),sx=vUv.x-0.5*log(1.0+1.618034*vUv.y)/0.30634896/6.2831853,iv=1.0/(ndv+0.35);
      /* 管道長在膠質底下：依視角往內錯開，看起來才有深度 */
      vec3 Tu=vec3(-vW.z,0.0,vW.x)/rr;float dep=5.0*iv,x2=sx-dot(V,Tu)*dep/(6.2831853*rr),v2=clamp(vUv.y-dot(V,Tm)*dep/640.0,0.0,1.0);
      float cl=canal(vUv.x-dot(V,Tu)*dep/(6.2831853*rr),v2,rr,upx);
      float vis=uDet*(1.0-0.62*inN)*mix(0.35,1.0,front);
      fro+=cl*0.15*vis*(0.45+0.75*k0+0.55*low);
    }` : ''}
    sp=0.0;edge*=outer;bk=pow(max(dot(No,normalize(K+V)),0.0),7.0)*front*mix(0.55,0.25,outer);
  }else if(sheet>0.5){
    /* 口腕與囊：深色緞面，邊緣一道細亮線 */
    float e1=smoothstep(0.86,1.0,vUv.x)*vE.x+smoothstep(0.90,1.0,vUv.y)*vE.y*0.6;
    float up=clamp((dot(N*(front*2.0-1.0),uUp)+0.6)/1.6,0.0,1.0);
    t=0.20+0.24*wrap+0.22*body+0.20*edge+0.20*bk+0.30*e1*e1+0.12*(lump-0.5)+0.30*up*up;
    al=0.46+0.44*body+0.16*edge+0.10*e1;
    hot=refl*(0.22+0.70*fre)*0.38;
${hi ? `    if(uDet>0.01){
      float u=vUv.x,v=vUv.y,arm=step(0.97,vE.x),w=arm*(vK.x>0.12?26.0:58.0)+(1.0-arm)*60.0,aa=1.1/max(w*upx,1.0),id=kind+vK.x*37.0;
      float bv=v+u*u*0.004*(vn(vec2(id,v*40.0),64.0)-0.5);
      
      float n1=vn(vec2(u*2.0+id,v*30.0),64.0),n2=vn(vec2(u*6.5+id+5.0,v*88.0),64.0);
      /* 邊緣柔和的起伏 */
      float F=u+uDet*arm*((n1-0.5)*0.15+(n2-0.5)*0.05)*smoothstep(0.25,0.85,u),cut=mix(1.02,0.90,uDet*arm),ol=smoothstep(cut-0.10-aa,cut-aa,F);
      al*=(1.0-smoothstep(cut-0.09-2.0*aa,cut+aa,F))*mix(1.0,1.0-0.42*smoothstep(0.15,0.95,u),arm*uDet);
      t+=arm*uDet*(ol*0.10-0.16*e1*e1+0.20*(1.0-smoothstep(0.0,0.45,u)));al=mix(al,al*(1.0+0.35*ol),arm);
    }` : ''}
  }else{
    float flow=0.5+0.5*sin(vUv.y*20.0-uT*2.8);flow*=flow;flow*=flow*vK.z;
    t=0.20+0.22*wrap+vK.x*1.1+0.30*flow*vK.x*4.0;
${hi ? `    if(vA.w<0.001&&vK.y>0.15){float nb=vn(vec2(3.0,vUv.y*96.0),64.0)*vn(vec2(9.0,vUv.y*31.0),64.0);t+=(nb*0.46-0.09)*uDet*(1.0-ln);}` : ''}
    float rt=(vA.w<0.001&&vK.y>0.15)?smoothstep(0.0,0.13,vUv.y):1.0;   /* 觸手根部從傘的顏色淡入 */
    t=mix(0.34,t,rt);al=body*(0.50+0.5*vK.x*4.0)*mix(0.50,1.0,rt);
    hot=refl*(0.12+0.5*fre)*0.7*(1.0-ln)*rt;
  }
${hi ? `  /* 組織裡零星的刺絲胞團：大小、位置都隨機 */
  if(uDet>0.01&&sheet>0.5){
    float ar=step(0.97,vE.x);vec2 q=ar>0.5?vec2(vUv.x*12.0,vUv.y*118.0):vec2(vUv.x*110.0,vUv.y*70.0);float cpx=5.0*upx;
    sp=(dots(q,256.0,0.20,kind*17.0+vK.x*50.0,cpx,vec2(0.0))*0.75+dots(q*2.3,589.0,0.26,3.0,cpx/2.3,vec2(0.0))*0.35)*smoothstep(1.6,3.6,cpx)*uDet*step(0.02,al)*(0.35+0.65*wrap)*(0.8+0.2*sin(uT*1.3+vUv.y*90.0));
  }` : ''}
  /* 視線離 n 多近：決定霧膜上暈開的光 */
  vec3 off=(-V*ah-toC)/vec3(165.0,230.0,165.0);float halo=exp(-dot(off,off)*1.5)*uHasN;
  float inn=exp(-dot(toC,toC)/52000.0);
  t+=inn*uGlow*0.16+uFlash*0.10;
  float lit=(0.42+0.72*wrap+0.45*bk)*mix(0.72,1.0,bell);
  al=clamp(al,0.0,0.88);
  float fs2=mix(front,1.0,max(ln,tube));
  vec3 col=gel(t)*al*lit*mix(0.62,1.0,fs2);al*=mix(0.80,1.0,fs2);
  if(bell>0.5){
    vec3 fog=sil(fro)+vec3(0.85,1.02,1.75)*bk*0.38*(1.0-0.7*uHasN*ray);
    fog*=tex;
    col=(fog+vec3(0.05,0.24,1.00)*halo*(0.34+uGlow*0.7+uFlash*0.5))*al;
    col+=vec3(0.50,0.74,1.60)*(pow(g0,5.0)*0.30+pow(g0,14.0)*0.5)*outer*mix(0.06,1.0,front)*(0.35+0.65*smoothstep(-0.5,0.9,dot(N*(front*2.0-1.0),uUp)));
    col+=vec3(0.14,0.62,2.3)*rwave(vUv.x,vUv.y)*(0.5+0.5*front);
    win=mix(win,1.0,0.45);
  }
  col*=win;al*=win;
  /* 反光浮在表面，不受膜的透明度影響 */
  col+=gel(0.44+hot*0.95)*hot*1.60*mix(win,1.0,0.34)+vec3(0.62,0.82,1.25)*sp*0.40*mix(win,1.0,0.2);
  vec3 farC=gel(0.62)*(edge*0.55+body*0.10);
  col=mix(col,farC,uFar);al=mix(al,edge*0.12,uFar);
  col+=vec3(0.10,0.50,1.75)*uPu.y*exp(-pow((vW.y-uPu.x)/uPu.z,2.0))*(1.0-bell)*(0.25+0.75*al)*smoothstep(0.02,0.30,al);
  float k=tip*uDim*uFog*vTh;
  gl_FragColor=vec4(clamp(col*1.5*uTintC,0.0,8.0)*k,clamp(al,0.0,0.92)*k);}`;
  return compile(vs, fs);
}

/* 近景的外膜：霧面。先把後面已經畫好的內膜、內臟、粒子 n 複製一份並做成逐級模糊的貼圖，
   再透過這一層看：光在表面被打散，所以後面的形狀是柔的；表面是啞光，沒有銳利的反光，近看有極細的顆粒 */
function crGelShader() {
  return compile(`#version 300 es
precision highp float;
in vec3 aPos;in vec3 aNor;in vec3 aUM;uniform mat4 uVP;uniform vec3 uEye;out vec3 vN;out vec3 vV;out vec2 vUv;out vec3 vP;
${CR_DEF}
void main(){vec3 p=crD(aPos,0.025);vN=aNor;vV=uEye-p;vUv=aUM.xy;vP=aPos;gl_Position=uVP*vec4(p,1.0);}`,
`#version 300 es
precision highp float;
in vec3 vN;in vec3 vV;in vec2 vUv;in vec3 vP;out vec4 oC;
uniform sampler2D uScn;uniform vec2 uRes;uniform vec3 uRx,uRy,uL1,uL2,uL3,uUp,uTintC;uniform float uFoc,uC,uFlash,uDim,uFog,uDet,uSeed;${CR_PAT}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float h3(vec3 p){p=fract(p*0.3183099+0.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec2 p,float per){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.0-15.0)+10.0);float a=mod(i.x,per),b=mod(i.x+1.0,per);return mix(mix(h2(vec2(a,i.y)),h2(vec2(b,i.y)),f.x),mix(h2(vec2(a,i.y+1.0)),h2(vec2(b,i.y+1.0)),f.x),f.y);}
${CR_GEL}${CR_LAP}void main(){
  vec3 V=normalize(vV),N0=normalize(vN),T=normalize(vec3(0.0,-1.0,0.0)+N0*N0.y+vec3(1e-4,0.0,0.0)),B=cross(N0,T);
  float v=vUv.y,x=vUv.x-0.5*log(1.0+1.618034*v)/0.30634896/6.2831853,pole=smoothstep(0.03,0.20,v);
  float a=vn(vec2(x*7.0,v*3.4+3.0),7.0),b=vn(vec2(x*15.0,v*6.0),15.0);
  vec3 N=normalize(N0+pole*(T*(a-0.5)*0.30+B*(b-0.5)*0.24));
  float ndv=clamp(dot(N0,V),0.0,1.0),g0=1.0-ndv,upx=uFoc/max(length(vV),1.0);
  /* 顆粒長在膜上，跟著身體走；小於一個像素就收掉，遠看不會閃 */
  float g1=h3(floor(vP*1.1)),g2=h3(floor(vP*0.45)+7.0),gr=((g1-0.5)*smoothstep(0.8,2.2,upx/1.1)+(g2-0.5)*0.6*smoothstep(0.8,2.2,upx/0.45))*pole;
  /* 霧化：半徑是身體的實際尺寸，離遠離近霧的程度都一樣 */
  float r=clamp(upx*(12.0+6.0*g0),2.0,80.0),lod=clamp(log2(r*0.40),0.0,5.0),rot=gr*1.6;
  /* 越靠傘緣霧越薄、越清楚，和觸手根部之間沒有界線 */
  float mg=smoothstep(0.56,0.90,v);r=mix(r,1.2,mg);lod*=1.0-mg;
  vec2 c0=gl_FragCoord.xy+vec2(dot(N,uRx),dot(N,uRy))*upx*(2.0+16.0*g0*g0);
  vec3 s=textureLod(uScn,c0/uRes,lod).rgb;float w=1.0;
  for(int i=0;i<14;i++){float f=(float(i)+0.5)/14.0,an=float(i)*2.399963+rot,k=exp(-f*1.1);s+=textureLod(uScn,(c0+vec2(cos(an),sin(an))*sqrt(f)*r*1.25)/uRes,lod).rgb*k;w+=k;}
  s=min(s/w,vec3(8.0));
  /* 啞光的霧：散射光很均勻，斜看走得遠所以更濃 */
  vec3 K=normalize(uUp*0.85+uL1*0.60);float k0=clamp((dot(N,K)+0.65)/1.65,0.0,1.0);k0*=k0;
  float d=1.0-exp(-0.50/(ndv+0.34))+0.07*(a-0.5);float ss=spots(x,v)*uPt.x,ck=capK(v);d=clamp((d*uPt.z+0.30*ss+0.16*max(uPt.w,0.0)*ck)*(1.0+gr*0.34),0.0,0.92);
  vec3 fog=sil(0.36+0.42*k0+0.42*ss*(0.5+0.5*k0)+0.26*uPt.w*ck)*(1.0+gr*0.34);
  vec2 lp=lap(vUv.x);float aav=1.3/(640.0*upx),vis=uDim*uFog*(1.0-0.55*mg);
  float low=smoothstep(0.45,0.80,v),mar=smoothstep(0.80,0.95,v),pad=1.0-lp.x*lp.x,fur=smoothstep(0.74,0.94,v)*pow(lp.x,7.0),lin=exp(-pow((lp.y-v)/max(0.0100,1.6*aav),2.0));
  fog*=1.0+0.16*low+0.10*mar-0.60*fur;d=clamp(d+vis*mar*0.06,0.0,0.9);
  float hs=hemS(vUv.x,v);fog*=hs;s*=mix(1.0,hs,0.35);
  float sheen=pow(max(dot(N,normalize(K+V)),0.0),5.0)*0.10;
  vec3 rim=vec3(0.42,0.62,1.36)*pow(g0,4.0)*0.30*(0.35+0.65*k0);
  float k=1.0-smoothstep(lp.y-aav,lp.y+aav,v);d*=vis;   /* 整片蓋住底下的清晰畫面，不然銳利的線會漏出來 */
  vec3 add=(fog*(d/max(vis,0.01))*0.60+rim+vec3(0.46,0.68,1.36)*lin*0.26*(0.55+0.45*k0)+vec3(0.50,0.70,1.40)*sheen+vec3(0.05,0.20,0.70)*uFlash*0.12)*1.5*uTintC+vec3(0.16,0.70,2.6)*rwave(vUv.x,v);
  oC=vec4((s*(1.0-d*0.62)+clamp(add,0.0,8.0)*vis)*k,k);}`);
}

/* n 單位。八面體：深藍寶石般的活體晶核（只畫朝外的面；視線折射進去後沿路累積內部的光）。
   葉片：平時是有明暗的冰藍絲絨，光語言點到時才爆亮。座標 vP 是 n 自己的座標 */
function crNShader() {
  return compile(`precision highp float;
attribute vec3 aPos;attribute vec3 aMa;attribute vec3 aMb;attribute float aLeaf;attribute vec2 aS;uniform mat4 uVP;uniform vec3 uEye;
varying vec2 vS;varying vec3 vMa;varying vec3 vMb;varying vec3 vV;varying vec3 vP;varying float vL;
${CR_DEF}
void main(){vP=vec3(aPos.xy,aPos.z-52.0);vec3 p=crD(vec3(aPos.x,aPos.z-52.0,-aPos.y)*1.61803398875+vec3(0.0,24.0,0.0),0.016);
  vMa=aMa;vMb=aMb;vV=uEye-p;vL=aLeaf;vS=aS;gl_Position=uVP*vec4(p,1.0);}`,
`precision highp float;
varying vec2 vS;varying vec3 vMa;varying vec3 vMb;varying vec3 vV;varying vec3 vP;varying float vL;uniform vec3 uL1,uL2,uL3,uTintC;
uniform float uT,uLeafOn,uLit,uLeafFl,uFl,uDark,uDim,uFog,uLife,uBody;
${CR_BLI}${CR_GEL}void main(){
  bool leaf=vL>0.5;if(leaf&&uLeafOn<0.5)discard;
  if(leaf!=gl_FrontFacing)discard;   /* 只畫朝外的面：葉片是朝外繞，原版八面體是朝內繞。葉片背面若也畫，半透明疊色會出現一節一節的紋 */
  /* 法線＝張量乘視線，自動朝向鏡頭 */
  vec3 V=normalize(vV),q0=vec3(V.x,-V.z,V.y);
  q0=vec3(vMa.x*q0.x+vMb.x*q0.y+vMb.y*q0.z,vMb.x*q0.x+vMa.y*q0.y+vMb.z*q0.z,vMb.y*q0.x+vMb.z*q0.y+vMa.z*q0.z);
  vec3 N=normalize(vec3(q0.x,q0.z,-q0.y)+V*0.0005);
  /* 薄片兩側與晶核的倒角，法線在一格之內急轉，會照出斜紋；往鏡頭方向收一點就平順 */
  N=normalize(N+V*(leaf?0.25+1.6*smoothstep(0.40,0.92,abs(vS.y)):0.40));float ndv=clamp(dot(N,V),0.0,1.0),g1=1.0-ndv,alpha=1.0;vec3 col;
  float d1=max((dot(N,uL1)+0.40)/1.40,0.0),d3=max((dot(N,uL3)+0.40)/1.40,0.0),bk=max(dot(N,uL2),0.0);
  float refl=env(reflect(-V,leaf?normalize(N+V*0.35):N)),fre=0.10+0.90*g1*g1*g1,wrap=d1*0.70+d3*0.42;
  if(!leaf){
    float az=abs(vP.z),rad=length(vP.xy),tipK=smoothstep(26.0,140.0,az);
    float ridge=smoothstep(0.80,1.0,abs(vP.x*vP.x-vP.y*vP.y)/max(rad*rad,0.01))*smoothstep(3.0,16.0,rad);
    /* 折射後往體內走四步，靠近每個八面體的中心越亮，中間有一條脈動的髓線 */
    vec3 R=refract(-V,N,0.74),r=normalize(vec3(R.x,-R.z,R.y));float glow=0.0,mar=0.0;
    for(int i=0;i<4;i++){vec3 q=vP+r*(5.0+float(i)*9.0);float o=abs(q.x)+abs(q.y)+abs(abs(q.z)-76.0)*0.55;
      glow+=exp(-o*o/760.0);mar+=exp(-dot(q.xy,q.xy)/34.0)*(0.55+0.45*sin(q.z*0.075-uT*1.7));}
    glow*=0.25;mar*=0.25;
    /* 活體晶核：深藍玻璃，體內的光從中心透出來，稜線與濕亮的面反光 */
    col=gel(0.08+0.16*wrap+0.74*glow+0.34*ridge*ridge+0.70*g1+0.08*tipK)*(0.55+0.95*glow+0.80*g1+0.45*ridge*ridge);
    col+=gel(0.92)*mar*0.80+gel(0.44+refl*0.9)*refl*(0.26+0.9*fre)*1.15;
    col+=gel(0.60)*(0.40*uFl+0.35*uLeafFl);
    alpha=mix(0.92,0.62,g1*g1);
    col*=mix(1.0,0.45,uDark);
  }else{
    float hit=(uLit<-0.5||abs(vL-1.0-uLit)<0.45)?bli(atan(vP.y,vP.x),vL,0.0):0.0;
    float hush=uLit<-0.5?0.0:clamp(uLeafFl,0.0,1.0)*(1.0-step(0.001,hit));
    float rad=length(vP.xy),wave=0.5+0.5*sin(atan(vP.y,vP.x)*2.0-uT*2.2+vP.z*0.025);
    /* 葉片：平滑的發光玻璃薄片。中間厚的地方透出湛藍，兩側邊緣收成冰白細線，反光沿著彎度滑過去 */
    float x=clamp(abs(vS.y),0.0,1.0),prof=sqrt(max(1.0-x*x,0.0)),occ=0.62+0.38*smoothstep(12.0,92.0,rad),rimL=smoothstep(0.62,1.0,x);
    float t=0.50+0.24*wrap+0.18*g1+0.40*rimL*rimL+0.16*bk+0.12*wave;
    col=gel(t)*occ*(1.05+0.50*wrap+0.5*rimL*rimL)+gel(0.50+refl*0.8)*refl*(0.35+0.8*fre)*1.15;
    col+=gel(0.62)*(0.05+uFl*0.30)*smoothstep(0.2,0.98,wave);
    alpha=clamp(0.62+0.30*rimL+0.2*g1,0.0,0.95);
    col*=mix(1.0,0.45,hush)*mix(1.0,0.16,uDark);
    col+=mix(vec3(0.06,0.42,2.10),vec3(0.95,1.50,2.55),smoothstep(0.45,1.35,hit*(0.55+0.45*prof)))*hit*(0.45+0.70*prof);alpha=max(alpha,min(hit,1.0));
  }
  gl_FragColor=vec4(clamp(col*mix(vec3(1.0),uTintC,0.5),0.0,8.0)*uLife*uFog,uDim*alpha*max(uBody,leaf?min(uLeafFl*0.3,0.3):0.0));}`);
}

/* n 的發光粒子。聚成八面體與葉片的形狀，光沿著每片葉流動；少數粒子慢慢離開表面再消失。
   在軟組織之後才加上去：光會穿過霧面的傘膜，所以從外面一定看得到 n */
function crPtShader() {
  return compile(`precision highp float;
attribute vec4 aP;attribute vec4 aR;uniform mat4 uVP;uniform float uFoc,uLeafOn,uLit,uLeafFl,uFl,uDark,uFog,uDim,uLife,uSub,uCrisp;varying vec3 vC;
${CR_DEF}${CR_BLI}
void main(){float leaf=step(0.5,aP.w),r=aR.x,life=fract(uT*(0.07+0.06*r)+r*17.0);
  vec3 q=vec3(aP.xy,aP.z-52.0),d=normalize(vec3(cos(aR.z),sin(aR.z),sin(aR.z*3.0+r*9.0)));
  float free=aR.w,rad=length(q.xy);
  q+=d*(sin(uT*(0.7+r)+r*40.0)*0.55*uAlive+(fract(r*91.7)-0.25)*mix(5.0,3.2,leaf)+free*life*mix(8.0,9.0,leaf));   /* 發光細胞散在組織的厚度裡，不排成列 */
  vec4 c=uVP*vec4(crD(vec3(q.x,q.z,-q.y)*1.61803398875+vec3(0.0,24.0,0.0),0.016),1.0);
  gl_Position=leaf>0.5&&uLeafOn<0.5?vec4(2.0,2.0,2.0,1.0):c;
  float hit=leaf>0.5&&(uLit<-0.5||abs(aP.w-1.0-uLit)<0.45)?bli(atan(q.y,q.x),aP.w,r*0.11)*(0.25+1.5*fract(r*57.3)*fract(r*57.3))*(0.82+0.18*sin(uT*31.0+r*211.0)):0.0,hush=uLit<-0.5?0.0:clamp(uLeafFl,0.0,1.0)*(1.0-step(0.001,hit))*leaf;
  /* 光沿葉片流動；八面體由中心往兩端一波一波亮 */
  float w=0.5+0.5*sin(aR.y*mix(9.0,18.85,leaf)-uT*mix(1.9,1.5,leaf)*uAlive+aP.w*1.7);w*=w;w*=w;
  float ridge=(1.0-leaf)*smoothstep(0.72,1.0,abs(q.x*q.x-q.y*q.y)/max(rad*rad,0.01));
  float big=r*r*r*r*r,sz=mix(0.95,2.5,big)*(1.0+0.5*min(hit,1.5)),s=sz*uFoc/max(c.w,1.0),k=min(1.0,s/1.7);
  gl_PointSize=clamp(s,1.7,15.0)*1.5;
  float b=(0.46+1.15*w+0.55*ridge+1.3*big)*(0.80+0.20*sin(uT*(2.0+3.0*r)+r*60.0))*mix(1.0,sin(life*3.14159),free);
  vec3 col=mix(vec3(0.08,0.29,1.50),vec3(0.46,0.80,1.90),clamp(w*0.75+ridge*0.35+big,0.0,1.0));
  /* 亮芯只留靠近鏡頭的一側，遠側沉進霧裡；傘收縮時整體亮一點 */
  vec4 cm=uVP*vec4(0.0,24.0,0.0,1.0);float dz=(c.w-cm.w)/max(length(vec3(uVP[0][3],uVP[1][3],uVP[2][3])),1e-6)/230.0;
  b*=mix(1.0,mix(1.0,0.38,smoothstep(-0.70,0.60,dz)),uCrisp*(1.0-min(hit,1.0)))*(0.86+0.30*uC);
  vC=(col*b*(1.0+0.5*uFl)*mix(1.0,0.35,hush)*mix(1.0,0.16,uDark)+mix(vec3(0.10,0.52,2.05),vec3(0.90,1.35,2.20),clamp(hit*0.55+big,0.0,1.0))*hit*(0.8+0.5*w))*k*k*uSub*uLife*uFog*uDim;}`,
`precision highp float;varying vec3 vC;void main(){vec2 q=gl_PointCoord*2.0-1.0;float d=dot(q,q);if(d>1.0)discard;gl_FragColor=vec4(vC*(exp(-d*9.0)*1.35+exp(-d*2.4)*0.30*(1.0-d)),0.0);}`);
}

function crStrandShader() {
  return compile(`precision highp float;
attribute vec4 aA;attribute vec4 aB;attribute vec4 aC;uniform mat4 uVP;uniform vec3 uEye;uniform float uFoc;
varying vec2 vU;varying float vAl;varying float vY;
${CR_DEF}${CR_TEN}
void main(){float num=abs(aA.w)-1.0,sd=sign(aA.w);vec3 p=crTn(aA.xyz,aC.x,aC.w,num),t=crTn(aA.xyz+aB.xyz*5.0,aC.x+aC.y,aC.w,num)-p;
  vec3 n=cross(t,uEye-p);n/=max(length(n),0.0001);
  /* 比一個像素還細時：寬度維持、改降亮度，遠看不閃爍也不會斷成虛線 */
  vec4 c=uVP*vec4(p,1.0);float px=aB.w*uFoc/max(c.w,1.0),k=max(1.0,0.75/max(px,0.0001));
  gl_Position=fract(num*0.754877)>(num<39.5?uVb.w*0.55+0.45:uVb.w)?vec4(2.0,2.0,2.0,1.0):uVP*vec4(p+n*sd*aB.w*k,1.0);vY=p.y;vU=vec2(sd,aC.x);vAl=aC.z/k*(0.70+0.65*min(uTen,1.8));}`,
`precision highp float;varying vec2 vU;varying float vAl;varying float vY;uniform vec3 uTintC,uPu;uniform float uFlash,uDim,uFog;
void main(){float x=abs(vU.x),z=sqrt(max(1.0-x*x,0.0)),core=exp(-x*x*5.0);
  /* 半透明細絲：中間厚、兩側薄，往末端漸細漸淡 */
  float al=(0.16+0.62*z*z)*vAl*pow(max(1.0-vU.y,0.0),0.7)*mix(0.12,1.0,smoothstep(0.0,0.14,vU.y));
  vec3 col=mix(vec3(0.034,0.12,0.66),vec3(0.44,0.70,1.50),clamp(core*0.62-vU.y*0.30,0.0,1.0))*(1.0+0.5*uFlash);
  float pu=uPu.y*exp(-pow((vY-uPu.x)/uPu.z,2.0));   /* 葉胞搬家時，光沿著觸手跑過去 */
  gl_FragColor=vec4((col*uTintC*clamp(al,0.0,0.8)+vec3(0.16,0.72,2.1)*pu*z*vAl*1.3)*uDim*uFog,0.0);}`);
}

function crBeadShader() {
  return compile(`precision highp float;
attribute vec4 aP;attribute vec4 aCol;attribute vec4 aW;attribute float aPh;uniform mat4 uVP;uniform float uFoc,uFlash;varying vec3 vC;
${CR_DEF}
void main(){vec3 p=crD(aP.xyz,0.016);p+=aW.xyz*sin(uT*2.0+uSeed-aW.w*5.8+atan(p.z,p.x)*2.0)*uAlive;
  vec4 c=uVP*vec4(p,1.0);gl_Position=c;float s=aP.w*uFoc*1.05/max(c.w,1.0),k=min(1.0,s/1.6);
  gl_PointSize=clamp(s,1.6,7.0);vC=aCol.rgb*aCol.a*k*k*(0.62+0.26*sin(uT*2.4+aPh)+0.28*uFlash);}`,
`precision highp float;varying vec3 vC;uniform vec3 uTintC;uniform float uDim,uFog;
void main(){vec2 q=gl_PointCoord*2.0-1.0;float d=dot(q,q);if(d>1.0)discard;gl_FragColor=vec4(vC*uTintC*exp(-d*3.0)*0.85*uDim*uFog,0.0);}`);
}

/* 遠景：每片葉片取幾個點當生物發光點，同樣照光語言逐葉點亮 */
function crDotShader() {
  return compile(`precision highp float;
attribute vec4 aP;uniform mat4 uVP;uniform float uFoc,uLit,uLeafFl,uFl,uDark,uFog,uDim;varying vec3 vC;
${CR_DEF}${CR_BLI}
void main(){vec4 c=uVP*vec4(crD(vec3(aP.x,aP.z-52.0,-aP.y)*1.61803398875+vec3(0.0,24.0,0.0),0.016),1.0);gl_Position=c;float s=9.0*uFoc/max(c.w,1.0),k=clamp(s/1.9,0.42,1.0);
  float hit=(uLit<-0.5||abs(aP.w-1.0-uLit)<0.45)?bli(atan(aP.y,aP.x),aP.w,0.0):0.0,hush=uLit<-0.5?0.0:clamp(uLeafFl,0.0,1.0)*(1.0-step(0.001,hit));
  gl_PointSize=clamp(s,1.9,5.0)*(1.0+0.35*min(hit,1.5));
  vC=(vec3(0.52,0.76,1.12)*mix(1.0,0.4,hush)*mix(1.0,0.16,uDark)+vec3(0.35,0.95,2.1)*hit)*k*uFog*uDim;}`,
`precision highp float;varying vec3 vC;void main(){vec2 q=gl_PointCoord*2.0-1.0;float d=dot(q,q);if(d>1.0)discard;gl_FragColor=vec4(vC*exp(-d*2.4),1.0);}`);
}
function crLeafDots(tier) {
  const w = typeof CR_NGEO !== 'undefined' && CR_NGEO[tier + 'f'], q = w ? 1 / w.q : 1, up = w ? 52 : 0;
  const V = w ? dec(w.V, Int16Array) : dec(GEOS[tier].lf.V, Float32Array), L = w ? dec(w.L, Uint8Array) : leafOf(GEOS[tier].lf), by = {}, out = [];
  for (let i = 0; i < L.length; i++) if (L[i] > 0.5) (by[L[i]] = by[L[i]] || []).push(i);
  const per = { 1: 72, 4: 30, 16: 13 }[tier];
  for (const l in by) { const a = by[l]; for (let k = 0; k < per; k++) { const i = a[Math.floor((k + 0.5) / per * a.length)]; out.push(V[i * 3] * q, V[i * 3 + 1] * q, V[i * 3 + 2] * q + up, +l); } }
  return { b: buf(new Float32Array(out)), n: out.length / 4 };
}

/* ---- 9. 啟動：建三級 LOD、上傳原版 n ---- */
/* n 的法線改存成張量 n·nT（6 個數）。葉片很薄，減面後正反兩面共用頂點，兩邊的法線會互相抵消、打光變成雜點；
   張量沒有正反之分，內插也不會抵消，著色器用 M·V 就得到朝向鏡頭的法線。頂點位置完全不動 */
function crTensor(V, F, L, N) {
  const n = V.length / 3; let T = new Float32Array(n * 6), A = new Float32Array(n * 6);
  const add = (o, x, y, z, w) => { T[o] += x * x * w; T[o + 1] += y * y * w; T[o + 2] += z * z * w; T[o + 3] += x * y * w; T[o + 4] += x * z * w; T[o + 5] += y * z * w; };
  for (let i = 0; i < F.length; i += 3) {
    if (L[F[i]] < 0.5) continue;
    const a = F[i] * 3, b = F[i + 1] * 3, c = F[i + 2] * 3, x1 = V[b] - V[a], y1 = V[b + 1] - V[a + 1], z1 = V[b + 2] - V[a + 2], x2 = V[c] - V[a], y2 = V[c + 1] - V[a + 1], z2 = V[c + 2] - V[a + 2];
    const x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2, l = Math.hypot(x, y, z);
    if (l < 1e-9) continue;
    for (let k = 0; k < 3; k++) add(F[i + k] * 6, x, y, z, 1 / l);
  }
  const unit = o => { const t = T[o] + T[o + 1] + T[o + 2]; if (t > 1e-12) for (let k = 0; k < 6; k++) T[o + k] /= t; };
  for (let i = 0; i < n; i++) { if (L[i] < 0.5) { const q = i * 3; add(i * 6, N[q], N[q + 1], N[q + 2], 1); } else unit(i * 6); }
  for (let t = 0; t < 3; t++) {   /* 沿網格平均幾次：葉片三次，八面體只一次（稜線要保留） */
    A.set(T);
    for (let i = 0; i < F.length; i += 3) {
      if (t > 1 && L[F[i]] < 0.5) continue;
      const a = F[i] * 6, b = F[i + 1] * 6, c = F[i + 2] * 6;
      for (let k = 0; k < 6; k++) { const s = T[a + k] + T[b + k] + T[c + k]; A[a + k] += s; A[b + k] += s; A[c + k] += s; }
    }
    const q = T; T = A; A = q;
    for (let i = 0; i < n; i++) unit(i * 6);
  }
  return T;
}
/* 葉片：從使用者原版 n 的每一片葉量出中心線、寬度方向、半寬、半厚（每片 64 點，四圈依 90° 旋轉重複），
   在這裡重建成連續的平滑薄片。原本減面的網格邊緣是鋸齒；重建後和原檔的距離 95% 在 1 單位以內（整隻約 300 單位寬） */
var CR_LEAF = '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';
function crLeafMesh(tier, lod, V0, F0, N0, L0) {
  const q = dec(CR_LEAF, Int16Array), off0 = tier === 1 ? 0 : tier === 4 ? 1 : 5, M = 64;
  const [ns, nr] = { 1: [[168, 12], [84, 8], [28, 6]], 4: [[136, 10], [64, 6], [28, 4]], 16: [[104, 6], [48, 4], [24, 4]] }[tier][lod];
  const V = [], T = [], L = [], A = [], F = [], map = new Int32Array(L0.length).fill(-1);
  /* 八面體照原檔 */
  for (let i = 0; i < F0.length; i += 3) {
    if (L0[F0[i]] || L0[F0[i + 1]] || L0[F0[i + 2]]) continue;
    for (let k = 0; k < 3; k++) { const a = F0[i + k]; if (map[a] < 0) { map[a] = L.length; V.push(V0[a * 3], V0[a * 3 + 1], V0[a * 3 + 2]); T.push(N0[a * 6], N0[a * 6 + 1], N0[a * 6 + 2], N0[a * 6 + 3], N0[a * 6 + 4], N0[a * 6 + 5]); L.push(0); A.push(0, 0); } F.push(map[a]); }
  }
  for (let l = 0; l < tier; l++) {
    const at = i => { const o = ((off0 + l) * M + i) * 8; return [q[o] / 200, q[o + 1] / 200, q[o + 2] / 200, q[o + 3] / 30000, q[o + 4] / 30000, q[o + 5] / 30000, q[o + 6] / 1000, q[o + 7] / 1000]; };
    const P = Array.from({ length: M }, (_, i) => at(i));
    const cr = f => { const x = f * (M - 1), i = Math.min(M - 2, Math.floor(x)), t = x - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(M - 1, i + 2)]; return b.map((v, k) => 0.5 * (2 * v + (c[k] - a[k]) * t + (2 * a[k] - 5 * v + 4 * c[k] - d[k]) * t * t + (3 * v - a[k] - 3 * c[k] + d[k]) * t * t * t)); };
    const R = Array.from({ length: ns + 1 }, (_, i) => cr(i / ns));
    for (let k = 0; k < 4; k++) {
      const c = [1, 0, -1, 0][k], s = [0, 1, 0, -1][k], rot = p => [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]], base = L.length; let len = 0;
      for (let i = 0; i <= ns; i++) {
        const r = R[i], a = R[Math.max(0, i - 1)], b = R[Math.min(ns, i + 1)], t = crNorm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
        const d = t[0] * r[3] + t[1] * r[4] + t[2] * r[5], w = crNorm([r[3] - t[0] * d, r[4] - t[1] * d, r[5] - t[2] * d]), n = [t[1] * w[2] - t[2] * w[1], t[2] * w[0] - t[0] * w[2], t[0] * w[1] - t[1] * w[0]];
        if (i) len += Math.hypot(r[0] - R[i - 1][0], r[1] - R[i - 1][1], r[2] - R[i - 1][2]);
        const end = Math.min(1, Math.min(i, ns - i) / ns * 28 + 0.15), hw = Math.max(0.55, r[6]) * end, th = Math.max(0.34, r[7]) * end;
        for (let j = 0; j < nr; j++) {
          const an = j / nr * 6.2831853, x = Math.cos(an), y = Math.sin(an), p = rot([0, 1, 2].map(d => r[d] + w[d] * x * hw + n[d] * y * th)), m = rot(crNorm([0, 1, 2].map(d => w[d] * x / hw + n[d] * y / th)));
          V.push(p[0], p[1], p[2] + 52); if (Math.abs(x) > 0.99) T.push(1 / 3, 1 / 3, 1 / 3, 0, 0, 0);   /* 刀口：法線直接朝鏡頭，打光才不會照出斜紋 */
          else T.push(m[0] * m[0], m[1] * m[1], m[2] * m[2], m[0] * m[1], m[0] * m[2], m[1] * m[2]); L.push(l + 1); A.push(i / ns, x);   /* 十六葉太細，不畫橫紋，免得變成點線 */
          if (i < ns) { const e = base + i * nr + j, f = base + i * nr + (j + 1) % nr; F.push(e, f, e + nr, f, f + nr, e + nr); }
        }
      }
    }
  }
  const pt = lod === 0 ? crParticles(tier, V, L, A, F) : null;
  return { p: pt && pt.b, pn: pt ? pt.n : 0, v: buf(new Float32Array(V)), n: buf(new Float32Array(T)), l: buf(new Float32Array(L)), s: buf(new Float32Array(A)), f: buf(new Uint32Array(F), gl.ELEMENT_ARRAY_BUFFER), cnt: F.length, it: gl.UNSIGNED_INT };
}
/* n 的發光粒子：依面積在原版八面體與每一片葉片的表面均勻取點，八面體內部也填滿。
   每顆 8 個數：位置、葉片編號（0 是八面體）、亂數、沿葉片長度 0..1、離表面的漂流方向（角度）、是否游離 */
function crParticles(tier, V, L, A, F) {
  const NO = 7000, NL = { 1: 11000, 4: 17000, 16: 24000 }[tier], out = [];
  let sd = 7 + tier; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  for (const leaf of [0, 1]) {
    const tr = [], cum = []; let sum = 0;
    for (let i = 0; i < F.length; i += 3) {
      if ((L[F[i]] > 0.5 ? 1 : 0) !== leaf) continue;
      const a = F[i] * 3, b = F[i + 1] * 3, c = F[i + 2] * 3, u = [V[b] - V[a], V[b + 1] - V[a + 1], V[b + 2] - V[a + 2]], w = [V[c] - V[a], V[c + 1] - V[a + 1], V[c + 2] - V[a + 2]];
      sum += Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]); tr.push(i); cum.push(sum);
    }
    if (!tr.length) continue;
    for (let q = 0; q < (leaf ? NL : NO); q++) {
      const x = rnd() * sum; let lo = 0, hi = cum.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < x) lo = m + 1; else hi = m; }
      const i = tr[lo]; let r1 = rnd(), r2 = rnd(); if (r1 + r2 > 1) { r1 = 1 - r1; r2 = 1 - r2; }
      const a = F[i], b = F[i + 1], c = F[i + 2], mixv = (B, s, o) => B[a * s + o] * (1 - r1 - r2) + B[b * s + o] * r1 + B[c * s + o] * r2, p = [mixv(V, 3, 0), mixv(V, 3, 1), mixv(V, 3, 2)];
      if (!leaf && rnd() < 0.42) { const f = Math.cbrt(rnd()), cz = p[2] > 52 ? 128 : -24; p[0] *= f; p[1] *= f; p[2] = cz + (p[2] - cz) * f; }   /* 內部 */
      out.push([p[0], p[1], p[2], L[a], rnd(), leaf ? mixv(A, 2, 0) : Math.abs(p[2] - 52) / 150, rnd() * 6.2831853, rnd() < (leaf ? 0.10 : 0.07) ? 1 : 0]);
    }
  }
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)), t = out[i]; out[i] = out[j]; out[j] = t; }   /* 打散順序：中景只畫前面一部分也均勻 */
  return { b: buf(new Float32Array(out.flat())), n: out.length };
}
function crUploadN(tier, far) {
  /* 優先用 creature_n.js：從使用者原版 wasm 逐片減面，葉片連續不斷；沒載入時才用 GEOS 內建的網格 */
  const w = typeof CR_NGEO !== 'undefined' && CR_NGEO[far ? tier + far : tier];
  if (w) {
    const q = dec(w.V, Int16Array), F = dec(w.F, w.u16 ? Uint16Array : Uint32Array), V = new Float32Array(q.length);
    for (let i = 0; i < q.length; i++) V[i] = q[i] / w.q + (i % 3 === 2 ? 52 : 0);   /* 對齊 GEOS 的高度原點 */
    const L = dec(w.L, Uint8Array);
    return crLeafMesh(tier, far === 'h' ? 0 : far ? 2 : 1, V, F, crTensor(V, F, L, normals(V, F)), L);
  }
  const g = far ? GEOS[tier].lf : GEOS[tier].body;
  const V = dec(g.V, Float32Array), F = dec(g.F, Uint16Array), L = new Float32Array(leafOf(g)), n = L.length;
  /* 八面體的半徑只到 37.5。更外面卻標成 0 的點是減面時丟了編號的葉片，照最近的葉片補回來（只補編號，不動形狀） */
  const src = L.slice();
  for (let i = 0; i < n; i++) {
    const x = V[i * 3], y = V[i * 3 + 1], z = V[i * 3 + 2];
    if (src[i] > 0.5 || x * x + y * y < 38.5 * 38.5) continue;
    let bd = 1e9, bl = 1;
    for (let k = 0; k < n; k++) if (src[k] > 0.5) {
      const a = V[k * 3] - x, b = V[k * 3 + 1] - y, c = V[k * 3 + 2] - z, d = a * a + b * b + c * c;
      if (d < bd) { bd = d; bl = src[k]; }
    }
    L[i] = bl;
  }
  return { v: buf(V), n: buf(crTensor(V, F, L, normals(V, F))), l: buf(L), s: buf(new Float32Array(L.length * 2)), f: buf(F, gl.ELEMENT_ARRAY_BUFFER), cnt: F.length, it: gl.UNSIGNED_SHORT };
}
function crInit() {
  if (CR.ready || !CR.on) return;
  try {
    CR.tissueP = [crTissueShader(0), crTissueShader(1)];
    CR.nP = crNShader(); CR.strandP = crStrandShader(); CR.beadP = crBeadShader(); CR.ptP = crPtShader(); CR.gelP = crGelShader(); CR.dotP = crDotShader();
    for (const o of CR.tissueP) {   /* 材質表只要上傳一次 */
      gl.useProgram(o.p);
      const put = (n, fn) => { const a = new Float32Array(CR.mats.length * 4); CR.mats.forEach((m, i) => a.set(fn(m), i * 4)); gl.uniform4fv(gl.getUniformLocation(o.p, n), a); };
      put('uA', m => [m.deep[0], m.deep[1], m.deep[2], m.rim]);
      put('uB', m => [m.scatter[0], m.scatter[1], m.scatter[2], m.base]);
      put('uK', m => [m.flesh, m.cell, m.flow, m.kind]);
      put('uE', m => [m.eU, m.eV, m.tip, 0]);
      put('uG', m => [m.breath, m.win, m.wave, m.sway]);
    }
    for (let l = 0; l < 3; l++) CR.lod[l] = crBuildLod(l);
    for (const n of [1, 4, 16]) { CR.n[n] = crUploadN(n, ''); CR.nFar[n] = crUploadN(n, 'f'); }
    CR.dots = { 1: crLeafDots(1), 4: crLeafDots(4), 16: crLeafDots(16) };
    for (const n of [1, 4, 16]) CR.nHero[n] = typeof CR_NGEO !== 'undefined' && CR_NGEO[n + 'h'] ? crUploadN(n, 'h') : CR.n[n];
    CR.ready = true; crHiRes();
  } catch (e) {
    CR.err = String(e); CR.on = false;
    console.warn('creature.js 啟動失敗，展場改用原本的畫法：', e);
  }
}

/* ---- 9b. 每隻長得不一樣（2026-12-23 使用者：現在的個體差異不夠多）----
   形狀一半跟著基因（胖瘦、觸手、口腕、色調，會遺傳），一半是牠自己的。派系只推一點點：
   保皇傘緣外張、口腕寬；守冰圓而緊、乳白、觸手少；共和有圓瓣；模仿者透明、沒什麼花紋。n 單位不受影響 */
function crVar(j, c) {
  const g = j.g || {}, H = g.h || (g.h = Array.from({ length: 26 }, () => Math.random())), key = j.id + (j.st === 'primal' ? '' : j.fac || '') + (j.st === 'primal' ? 'p' : '') + c.n + (j.king ? 'k' : ''); if (c.crVk === key && c.crV0) return crMorph(c);
  /* 個體的小基因（會遺傳）；派系是葉胞的品系，決定大方向。原絲沒有葉胞，就是最樸素的樣子 */
  const h = i => H[i] == null ? 0.5 : H[i], cl = (x, a, b) => Math.max(a, Math.min(b, x)), f = j.st === 'primal' ? 'ora' : j.fac;
  const asp = ((g.aspect || 1.1) - 1.13) / 0.35, oral = g.oral || 0, ten = ((g.tent || 1) - 1) / 0.5, tone = g.tone || 0;
  /* 四種體態：長絲（口腕細短、觸手長而密）、大裙擺（口腕寬長、觸手少）、短圓、均衡 */
  /* 每一派八成以上是自己那一型，少數例外：保皇大裙擺、共和長絲、守冰短圓、模仿者均衡而透明、原絲均衡而樸素 */
  const pb = { royal: [0.04, 0.90, 0.92], repub: [0.86, 0.90, 0.93], ice: [0.05, 0.08, 0.93], copy: [0.08, 0.14, 0.18], ora: [0.06, 0.10, 0.20] }[f] || [0.30, 0.56, 0.78];
  const B = h(21) < pb[0] ? 0 : h(21) < pb[1] ? 1 : h(21) < pb[2] ? 2 : 3, L = [0.58, 1.72, 0.52, 1.10][B], W = [0.62, 1.42, 0.92, 1.05][B], X = [1.52, 0.82, 0.55, 1.05][B], K = [1.0, 0.36, 0.42, 0.66][B];
  const flare = cl([0.04, 0.16, -0.02, 0.10][B] - 0.08 * asp + 0.20 * (h(1) - 0.5) + (f === 'royal' ? 0.07 : f === 'ice' ? -0.05 : 0), -0.06, 0.32);
  const peak = cl([34, 6, -14, 20][B] + 26 * asp + 56 * (h(2) - 0.5), -34, 72);
  const lobe = h(3) < ({ repub: 0.92, royal: 0.40, ice: 0.08, copy: 0.30, ora: 0 }[f] ?? 0.5) ? 0.030 + 0.050 * h(4) : 0, lobeN = [4, 6, 8, 8, 12][Math.floor(h(5) * 5)];
  const spot = h(8) < ({ repub: 0.80, royal: 0.42, ice: 0.10, copy: 0.05, ora: 0 }[f] ?? 0.4) ? 0.55 + 0.45 * h(9) : 0;
  const milk = cl(0.62 + 0.62 * h(10) + ({ ice: 0.36, copy: -0.30, ora: -0.08 }[f] || 0), 0.38, 1.55), cap = f === 'ora' ? 0 : h(11) < (f === 'ice' ? 0.70 : 0.30) ? 0.6 + 0.4 * h(12) : h(11) > 0.70 ? -0.6 - 0.4 * h(12) : 0;
  /* 傘和觸手不等比例（2026-12-24 使用者：不要都是等比例放大）。真的水母長大時，口腕和觸手長得比傘快，傘變得比較寬扁：
     一葉傘大手短，四葉居中，十六葉傘寬、拖著長長的觸手。rr 是同一階層裡每隻自己的比例，從「幾乎只有傘」到「幾乎都是觸手」 */
  const n = c.n >= 16 ? 2 : c.n >= 4 ? 1 : 0, rr = Math.exp((h(22) - 0.5) * 1.35), tier = j.king ? 1.12 : [0.80, 1.16, 1.55][n], gr = tier * rr;
  const bw = cl((1 / Math.sqrt(asp * 0.35 + 1.13)) * (1 + 0.20 * (h(23) - 0.5)) + [0.02, 0.08, 0.17][n], 0.96, 1.26), bh = cl((1 + (asp * 0.35 + 0.13) * 1.15) * (1 + 0.26 * (h(24) - 0.5)) * [1.06, 1, 0.92][n], 0.80, 1.62);
  c.crVk = key; const was = c.crVn; c.crVt = was ? performance.now() : 0; c.crVp = was || null;
  c.crVn = {
    a: [flare, peak, lobe, lobeN], b: [cl(W * (1 + 0.14 * oral + 0.24 * (h(6) - 0.5)), 0.52, 1.60), 0.15 * (h(7) - 0.5), h(13) * 6.283, cl(K * (0.80 + 0.40 * h(14)), 0.10, 1)],
    p: [spot, 11 + Math.floor(h(15) * 20), milk, cap], arm: cl(L * gr * (1 + 0.16 * oral + 0.24 * (h(16) - 0.5)), 0.52, j.king ? 1.5 : 2.5), ten: cl(X * gr * (0.72 + 0.30 * (g.tent || 1)) * (0.88 + 0.24 * h(17)), 0.42, j.king ? 1.6 : 3.0), asp: [bw, bh],
    org: h(18), dec: 1.9 + 1.5 * h(19), tone: cl(tone * 0.38 + 0.50 * (h(20) - 0.5) + ({ ice: 0.66, royal: -0.12, repub: 0.12, copy: -0.62 }[f] || 0), -1, 1)
  };
  return crMorph(c);
}
/* 被葉胞住進去、換派系或升階時，身體用 5 秒慢慢長成新的樣子，不會一下跳過去 */
function crMorph(c) {
  const a = c.crVp, b = c.crVn; if (!a) return (c.crV0 = b);
  let u = Math.min(1, (performance.now() - c.crVt) / 5000); u = u * u * (3 - 2 * u);
  if (u >= 1) { c.crVp = null; return (c.crV0 = b); }
  const m = (x, y) => Array.isArray(y) ? y.map((q, i) => x[i] + (q - x[i]) * u) : x + (y - x) * u, o = {}; for (const k in b) o[k] = m(a[k], b[k]);
  o.a[3] = b.a[3]; if (a.a[3] !== b.a[3]) o.a[2] = b.a[2] * u; o.p[1] = b.p[1]; if (a.p[1] !== b.p[1]) o.p[0] = b.p[0] * u; o.org = b.org;
  return (c.crV0 = o);
}
/* 葉片每亮一拍記下時間；連續快閃（不到 0.115 秒）是警戒，傘緣跑一圈光 */
function crBeat(j, c, dark) {
  const now = performance.now() / 1000, v = Math.max(j._exLeafFl || 0, j.st === 'leaf' ? (j.fl || 0) * 0.55 : 0);
  if (v > (c.crBv || 0) + 0.22) { if (now - (c.crBt || -9) < 0.115) c.crAl = now; c.crBt = now; c.crBa = Math.min(1.7, v * 1.12); }
  c.crBv = v; const t = now - (c.crBt == null ? -99 : c.crBt), al = now - (c.crAl == null ? -99 : c.crAl);
  return { t, amp: dark ? 0 : c.crBa || 0, env: k => { const u = t - 0.10; return dark || u < 0 ? 0 : (c.crBa || 0) * (1 - Math.exp(-u * 16)) * Math.exp(-u * k); }, rx: al * 1.55 % 1, ry: al < 2.2 ? Math.min(1, al * 9) * Math.exp(-al * 1.5) * 1.5 : 0 };
}

/* ---- 10. 每隻的狀態：姿勢矩陣、拖尾、光語言 ---- */
function crPose(kd, dt) {
  const c = kd.c, j = c.j, g = j.g || {}, R = kd.R, s = kd.s;
  /* 整隻等比例縮放，所以 n 單位的形狀永遠不變；胖瘦基因只作用在傘與胃腔 */
  const a = Math.max(0.78, Math.min(1.48, g.aspect || 1)), sx = s * CR.SC, sz = sx, up = (30 - C.Z_RIM) * s, T = new Float32Array(16);
  for (let i = 0; i < 3; i++) {
    T[i] = R[i] * sx; T[4 + i] = R[6 + i] * sz; T[8 + i] = -R[3 + i] * sx;
    T[12 + i] = c.p[i] - pos[i] + R[6 + i] * up;
  }
  T[15] = 1;
  /* 世界方向 → 原型座標的方向 */
  const dir = v => [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2], -(R[3] * v[0] + R[4] * v[1] + R[5] * v[2])];
  const e = dir([EYEL[0] - T[12], EYEL[1] - T[13], EYEL[2] - T[14]]);
  /* 兩段式水體相對拖尾：扣除當地湖水流場，只保留相對於水的游動慣性；近端跟隨較快、遠端慢 2.6 倍，轉彎與煞車自然形成 S 形水波 */
  if (!c.crA) { c.crA = [R[6], R[7], R[8]]; c.crA2 = [R[6], R[7], R[8]]; c.crP = [c.p[0], c.p[1], c.p[2]]; c.crV = [0, 0, 0]; c.crV2 = [0, 0, 0]; }
  const invSz = 1 / Math.sqrt(Math.max(0.5, c.k || 1));
  const k1 = 1 - Math.exp(-dt * 1.85 * invSz), k2 = 1 - Math.exp(-dt * 0.62 * invSz);
  const kv1 = 1 - Math.exp(-dt * 2.8 * invSz), kv2 = 1 - Math.exp(-dt * 1.05 * invSz);
  let flx = 0, fly = 0;
  if (typeof SIM !== 'undefined' && SIM.flowAt && typeof U !== 'undefined') {
    const fl = SIM.flowAt(j.s, j.w, SIM.T); flx = fl[1] * U; fly = -fl[0] * U;
  }
  for (let i = 0; i < 3; i++) {
    c.crA[i] += (R[6 + i] - c.crA[i]) * k1;
    c.crA2[i] += (c.crA[i] - c.crA2[i]) * k2;
    const rawV = (c.p[i] - c.crP[i]) / Math.max(dt, 0.004) - (i === 0 ? flx : i === 1 ? fly : 0);
    const v = Math.max(-900, Math.min(900, rawV));
    c.crV[i] += (v - c.crV[i]) * kv1;
    c.crV2[i] += (c.crV[i] - c.crV2[i]) * kv2;
    c.crP[i] = c.p[i];
  }
  const la1 = dir(c.crA), la2 = dir(c.crA2), lv1 = dir(c.crV), lv2 = dir(c.crV2), kd2 = 0.28 / Math.max(s, 0.3);
  let dx = -la1[0] * 320 - lv1[0] * kd2, dz = -la1[2] * 320 - lv1[2] * kd2;
  let dx2 = -la2[0] * 420 - lv2[0] * kd2 * 1.25, dz2 = -la2[2] * 420 - lv2[2] * kd2 * 1.25;
  const dl = Math.hypot(dx, dz), dl2 = Math.hypot(dx2, dz2);
  const mx = j.king ? 42 : j.guard ? 105 : 205;   /* 國王的觸手垂在豎井裡，不大幅擺動 */
  if (dl > mx) { dx *= mx / dl; dz *= mx / dl; }
  if (dl2 > mx * 1.18) { dx2 *= mx * 1.18 / dl2; dz2 *= mx * 1.18 / dl2; }
  /* 防穿模算出的彎開量（exhibit.js 的 exSolveClearance，世界方向） */
  if (c.crB) {
    const b = dir(c.crB); dx += b[0] / s; dz += b[2] / s; dx2 += b[0] / s; dz2 += b[2] / s;
    const l = Math.hypot(dx, dz); if (l > 300) { dx *= 300 / l; dz *= 300 / l; }
    const l2 = Math.hypot(dx2, dz2); if (l2 > 320) { dx2 *= 320 / l2; dz2 *= 320 / l2; }
  }
  if (!c.crDW) c.crDW = [0, 0, 0];
  for (let i = 0; i < 3; i++) c.crDW[i] = (R[i] * (dx * 0.45 + dx2 * 0.55) - R[3 + i] * (dz * 0.45 + dz2 * 0.55)) * s;
  const sq = c.crSq == null ? 1 : c.crSq;
  /* ROV 燈錐：偏離鏡頭軸線的個體照不到，只剩自己發的光 */
  const vx = T[12] - EYEL[0], vy = T[13] - EYEL[1], vz = T[14] - EYEL[2], vl = Math.hypot(vx, vy, vz) || 1;
  const cone = 0.42 + 0.58 * crSt(0.76, 0.97, (vx * CR.fwd[0] + vy * CR.fwd[1] + vz * CR.fwd[2]) / vl);
  const still = j.st === 'dead' || j.st === 'shell', dark = (j._exDark || 0) > 0.05, tc = tintOf(j);
  /* 生物力學行進收縮波（傘頂先收 → 中段 → 傘緣慢半拍划槳）＋噴流／停止渦環訊號 */
  const ph = c.ph || 0, syncAmp = (c.n > 1 ? 0.5 + 0.5 * (c.sync == null ? 1 : c.sync) : 1) * (j.king ? 0.72 : 1);
  const oblate = Math.max(0, 1 - a);
  const cApex = still ? 0 : pulseAt(ph + 0.055) * syncAmp;
  const cMid = still ? 0 : pulseAt(ph) * syncAmp;
  const cRim = still ? 0 : pulseAt(ph - 0.085 - 0.055 * oblate) * syncAmp;
  const jetRaw = still ? 0 : (pulseAt(ph + 0.025) - pulseAt(ph - 0.025)) * 7.5 * syncAmp;
  const jet = Math.max(-1.15, Math.min(1.25, jetRaw));
  /* 個體色調只在藍與白之間變：紅 ≤ 綠 ≤ 藍，不會偏黃 */
  let tr_; const tb = 0.55 + 0.45 * Math.max(0.6, Math.min(1.25, tc[2] / 0.95)), tg = Math.min(tb * 0.985, 0.55 + 0.45 * Math.max(0.45, tc[1] / 0.95)), tr = Math.min(tg * 0.965, 0.55 + 0.45 * Math.max(0.45, tc[0] / 0.95));
  const V = crVar(j, c), bt = crBeat(j, c, dark), ev = bt.env(V.dec);
  const fl = ev * 0.72; c.cr0 = ev; c.crLen = Math.max(V.arm, V.ten * 0.9);
  if (j.st === 'leaf') { const k = V.tone, e = 0.90 + 0.12 * Math.min(1, j.E || 0); tr_ = k > 0 ? [(1 + 1.30 * k) * e, (1 + 1.00 * k) * e, (1 + 0.12 * k) * e] : [(1 + 0.72 * k) * e, (1 + 0.64 * k) * e, (1 + 0.46 * k) * e];   /* 深海藍到冰白 */ } else tr_ = [tr, tg, tb];
  return {
    T, dir, eye: [e[0] / sx, e[1] / sz, e[2] / sx], dx, dz, dx2, dz2, wave: [cApex, cMid, cRim, jet], still, dark, fl, sx,
    tint: tr_, V, bl: [bt.t, V.org, bt.amp, V.dec], rw: [bt.rx, bt.ry], pu: j._pu && j._pu[1] > 0.01 ? [-70 - (160 + 470 * Math.max(0.5, V.arm)) * j._pu[0], j._pu[1], 70 + 55 * V.arm] : [0, 0, 1],
    leafFl: ev,
    lit: bt.t < 2 && (j._exLeafFl || 0) > 0.0001 && j._exLeaf != null ? (c.crLit = j._exLeaf) : bt.t < 2 && c.crLit != null ? c.crLit : -1,
    cc: still ? 0 : Math.max(0, cMid), arm: V.arm * sq, ten: V.ten / V.arm,   /* 觸手也會被 uArm 拉長，先除掉，兩者才各長各的 */
    asp: V.asp,   /* φ 倍的 n 填滿九成，傘最窄只收 5%，葉片才不會穿出 */
    dim: Math.min(1, c.vis == null ? 1 : c.vis) * (1 - (c.occ || 0)) * (j.st === 'dead' ? 0.42 : j.st === 'shell' ? 0.55 : j.st === 'primal' ? 0.80 : 1),
    life: j.st === 'dead' ? 0.28 : j.st === 'shell' ? 0.42 : j.st === 'zero' ? 0.80 : 1,
    /* 軟組織靠燈照，隨距離指數衰減；葉片自己發光，看得比較遠 */
    fog: cone * Math.exp(-Math.max(0, kd.d - Math.max(1500, EX.dist * 0.7)) / 6200), glow: Math.exp(-Math.max(0, kd.d - 1500) / 15000)
  };
}
/* n 單位不套用傘的胖瘦與個體變形 */
function crPlain(o) { gl.uniform2f(o.u.uAsp, 1, 1); gl.uniform4f(o.u.uVa, 0, 0, 0, 4); gl.uniform4f(o.u.uVb, 1, 0, 0, 1); }
function crBind(o, kd) {
  const q = kd.cr, u = o.u;
  gl.uniformMatrix4fv(u.uVP, false, kd.crM);
  if (u.uC) gl.uniform1f(u.uC, q.cc);
  if (u.uAlive) gl.uniform1f(u.uAlive, q.still ? 0.12 : 1);
  if (u.uSeed) gl.uniform1f(u.uSeed, kd.c.seed * 3.1);
  if (u.uArm) gl.uniform1f(u.uArm, q.arm);
  if (u.uDrag) gl.uniform2f(u.uDrag, q.dx / CR.SC, q.dz / CR.SC);
  if (u.uDrag2) gl.uniform2f(u.uDrag2, q.dx2 / CR.SC, q.dz2 / CR.SC);
  if (u.uWave) gl.uniform4f(u.uWave, q.wave[0], q.wave[1], q.wave[2], q.wave[3]);
  if (u.uAsp) gl.uniform2f(u.uAsp, q.asp[0], q.asp[1]);
  if (u.uVa) gl.uniform4fv(u.uVa, q.V.a);
  if (u.uVb) gl.uniform4fv(u.uVb, q.V.b);
  if (u.uPt) gl.uniform4fv(u.uPt, q.V.p);
  if (u.uRw) gl.uniform2fv(u.uRw, q.rw);
  if (u.uPu) gl.uniform3fv(u.uPu, q.pu);
  if (u.uBl) gl.uniform4fv(u.uBl, q.bl);
  if (u.uDim) gl.uniform1f(u.uDim, q.dim);
  if (u.uFog) gl.uniform1f(u.uFog, q.fog);
  if (u.uTintC) gl.uniform3fv(u.uTintC, q.tint);
  if (u.uEye) gl.uniform3fv(u.uEye, q.eye);
  if (u.uL1) { gl.uniform3fv(u.uL1, kd.crL1); gl.uniform3fv(u.uL2, kd.crL2); gl.uniform3fv(u.uL3, kd.crL3); }
  if (u.uUp) gl.uniform3fv(u.uUp, kd.crUp);
  if (u.uFlash) gl.uniform1f(u.uFlash, Math.min(1.4, q.fl));
  if (u.uFoc) gl.uniform1f(u.uFoc, CR.foc * q.sx);
  if (u.uTen) gl.uniform1f(u.uTen, q.ten);
  if (u.uDet) gl.uniform1f(u.uDet, crSt(80, 210, kd.px));   /* 畫面夠大才看得到的微細紋理 */
  if (u.uGlow) gl.uniform1f(u.uGlow, kd.c.j.st === 'leaf' ? 0.16 + 0.75 * Math.min(1.2, q.leafFl) : 0);
}

/* LOD：看傘在畫面上有多大（像素）。切換有遲滯，不會在邊界來回跳 */
function crPickLod(kids) {
  let h = 0, m = 0;
  for (const kd of kids) {
    const px = CR.foc * 208 * kd.s / Math.max(kd.d, 1), was = kd.c.crLod == null ? 2 : kd.c.crLod;
    kd.px = px;
    let l = px > (was === 0 ? 84 : 100) ? 0 : px > (was <= 1 ? 26 : 32) ? 1 : 2;
    if (l === 0 && h >= CR.maxHero) l = 1;
    if (l === 1 && m >= CR.maxMid) l = 2;
    if (l === 0) h++; else if (l === 1) m++;
    kd.c.crLod = kd.crLod = l;
    const f = l === 2 ? 1 : 0; kd.c.crFar = kd.c.crFar == null ? f : kd.c.crFar + (f - kd.c.crFar) * Math.min(1, (EX.lastDt || 0.016) * 3.5);
    kd.far = l === 2 ? kd.c.crFar : 0;   /* 0→1：由完整身體漸漸退成淡輪廓 */
  }
  CR.st.hero = h; CR.st.mid = m; CR.st.far = kids.length - h - m;
}

/* 把目前畫面複製到貼圖，給近景外膜霧化用。只複製這隻傘的範圍。做不到（舊瀏覽器）就回傳 false，外膜改用一般的半透明畫 */
function crCopyScene(kd, VPM) {
  if (!isGL2 || !FB.s || !FB.s.f) return false;
  let c = CR.scn;
  if (!c || c.w !== FB.W || c.h !== FB.H) {
    if (c) { gl.deleteFramebuffer(c.f); gl.deleteTexture(c.t); }
    c = CR.scn = { w: FB.W, h: FB.H, t: gl.createTexture(), f: gl.createFramebuffer(), ok: false };
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, c.t);
    gl.texStorage2D(gl.TEXTURE_2D, 6, hdr ? gl.RGBA16F : gl.RGBA8, c.w, c.h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, c.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c.t, 0);
    c.ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, FB.s.f);
  }
  if (!c.ok) return false;
  const s = kd.s, R = kd.R, x = kd.c.p[0] - pos[0] + R[6] * 60 * s, y = kd.c.p[1] - pos[1] + R[7] * 60 * s, z = kd.c.p[2] - pos[2] + R[8] * 60 * s;
  const w = VPM[3] * x + VPM[7] * y + VPM[11] * z + VPM[15], r = 460 * s;
  let x0 = 0, y0 = 0, x1 = FB.W, y1 = FB.H;
  if (w > r * 1.3) {
    const k = CR.foc * r / (w - r) + 96, cx = ((VPM[0] * x + VPM[4] * y + VPM[8] * z + VPM[12]) / w * 0.5 + 0.5) * FB.W, cy = ((VPM[1] * x + VPM[5] * y + VPM[9] * z + VPM[13]) / w * 0.5 + 0.5) * FB.H;
    x0 = Math.max(0, Math.floor(cx - k)); y0 = Math.max(0, Math.floor(cy - k)); x1 = Math.min(FB.W, Math.ceil(cx + k)); y1 = Math.min(FB.H, Math.ceil(cy + k));
  }
  if (x1 <= x0 || y1 <= y0) return false;
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, FB.s.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, c.f);
  gl.blitFramebuffer(x0, y0, x1, y1, x0, y0, x1, y1, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, FB.s.f);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, c.t); gl.generateMipmap(gl.TEXTURE_2D);   /* 逐級模糊，霧化用 */
  return true;
}

/* ---- 11. 畫出所有近中景水母（由 exhibit.js 的 exRenderFrame 呼叫；深度緩衝裡已經有湖底、冰與岩石） ---- */
function crDrawAll(kids, VPM, VW, tm) {
  if (!CR.ready || !CR.on || !kids.length) return false;
  CR.foc = FB.H / (2 * Math.tan(Math.PI / 8.4));
  const dt = EX.lastDt || 0.016, view = (a, b, c) => crNorm([0, 1, 2].map(i => VW[i * 4] * a + VW[i * 4 + 1] * b + VW[i * 4 + 2] * c));
  const L1 = view(0.38, 0.74, 0.65), L2 = view(-0.56, -0.28, -0.60), L3 = view(-0.62, 0.40, 0.68);   /* 燈跟著鏡頭：潛水器左右兩盞，L2 是側後的穿透光 */
  CR.fwd = view(0, 0, -1); const RX = view(1, 0, 0), RY = view(0, 1, 0);
  /* 整隻（傘頂到觸手末端）都在畫面外的不畫 */
  const all = kids; kids = [];
  for (const kd of all) {
    const s = kd.s, R = kd.R, x = kd.c.p[0] - pos[0] - R[6] * 110 * s, y = kd.c.p[1] - pos[1] - R[7] * 110 * s, z = kd.c.p[2] - pos[2] - R[8] * 110 * s;
    const w = VPM[3] * x + VPM[7] * y + VPM[11] * z + VPM[15], r = 560 * s * Math.max(1, (kd.c.crLen || 1) * 0.95);    if (w > r) { const k = CR.foc * 2 * r / w; if (Math.abs((VPM[0] * x + VPM[4] * y + VPM[8] * z + VPM[12]) / w) > 1 + k / FB.W || Math.abs((VPM[1] * x + VPM[5] * y + VPM[9] * z + VPM[13]) / w) > 1 + k / FB.H) continue; }
    else if (w < -r) continue;
    kids.push(kd);
  }
  crPickLod(kids);
  for (const kd of kids) {
    kd.cr = crPose(kd, dt); kd.crM = exMul4(VPM, kd.cr.T, new Float32Array(16));
    kd.crL1 = kd.cr.dir(L1); kd.crL2 = kd.cr.dir(L2); kd.crL3 = kd.cr.dir(L3); kd.crUp = kd.cr.dir([0, 0, 1]);
  }
  let tri = 0;
  gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND);
  if (EX.depthOK) { gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); }

  /* A. n 單位先畫、寫入深度：前面的葉片會真的擋住後面的葉片和八面體 */
  let o = CR.nP;
  gl.useProgram(o.p); gl.uniform1f(o.u.uT, tm);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);   /* 底層很淡，不寫深度 */
  for (const kd of kids) {
    const j = kd.c.j, q = kd.cr;
    if (j.st === 'primal' || kd.far > 0.97) continue;
    const n = GEOS[kd.c.n] ? kd.c.n : 1, m = kd.crLod === 0 ? (kd.px > 150 ? CR.nHero[n] : CR.n[n]) : kd.crLod === 1 && kd.px > 75 ? CR.n[n] : CR.nFar[n];   /* n 的網格看畫面大小選：格子都小於 1.5 像素 */
    crBind(o, kd);
    attr(o.a.aS, m.s, 2); gl.uniform1f(o.u.uBody, 0.58); gl.uniform1f(o.u.uLeafOn, j.st === 'leaf' ? 1 : 0); gl.uniform1f(o.u.uLit, q.lit); gl.uniform1f(o.u.uLeafFl, q.leafFl);
    gl.uniform1f(o.u.uFl, Math.min(1.4, q.fl)); gl.uniform1f(o.u.uDark, q.dark ? 1 : 0); gl.uniform1f(o.u.uLife, q.life); crPlain(o);   /* 胖瘦只作用在傘，n 的形狀不變 */
    gl.uniform1f(o.u.uFog, q.glow); gl.uniform1f(o.u.uDim, q.dim * (1 - kd.far));
    attr(o.a.aPos, m.v, 3); attr(o.a.aMa, m.n, 3, 24, 0); attr(o.a.aMb, m.n, 3, 24, 12); attr(o.a.aLeaf, m.l, 1);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.f);
    gl.drawElements(gl.TRIANGLES, m.cnt, m.it, 0); tri += m.cnt / 3;
  }
  off(o); gl.depthMask(false);

  /* B. 觸手、軟組織、光珠：由遠到近，近的疊在遠的上面 */
  for (let i = kids.length - 1; i >= 0; i--) {
    const kd = kids[i];
    if (kd.far > 0.03 && kd.c.j.st === 'leaf') {   /* 遠景：葉片發光點 */
      const D = CR.dots[GEOS[kd.c.n] ? kd.c.n : 1], q = kd.cr; o = CR.dotP; gl.useProgram(o.p); gl.uniform1f(o.u.uT, tm); gl.blendFunc(gl.ONE, gl.ONE); crBind(o, kd);
      gl.uniform1f(o.u.uLit, q.lit); gl.uniform1f(o.u.uLeafFl, q.leafFl); gl.uniform1f(o.u.uDark, q.dark ? 1 : 0); gl.uniform1f(o.u.uFog, q.glow); gl.uniform1f(o.u.uDim, q.dim * kd.far); crPlain(o);
      attr(o.a.aP, D.b, 4); gl.drawArrays(gl.POINTS, 0, D.n); off(o);
    }
    const L = CR.lod[kd.crLod], primal = kd.c.j.st === 'primal', cnt = primal ? L.body : L.cnt;
    o = CR.strandP; gl.useProgram(o.p); gl.uniform1f(o.u.uT, tm); gl.blendFunc(gl.ONE, gl.ONE); crBind(o, kd); gl.uniform1f(o.u.uDim, kd.cr.dim * (1 - 0.62 * kd.far));
    attr(o.a.aA, L.str.v, 4, 48, 0); attr(o.a.aB, L.str.v, 4, 48, 16); attr(o.a.aC, L.str.v, 4, 48, 32);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, L.str.f);
    gl.drawElements(gl.TRIANGLES, L.str.cnt, gl.UNSIGNED_INT, 0); off(o);

    /* 順序是遠側傘壁 → 內臟與口腕 → 近側傘壁，半透明疊起來前後才對。輸出是已乘透明度的顏色 */
    o = CR.tissueP[kd.crLod === 0 ? 0 : 1]; gl.useProgram(o.p); gl.uniform1f(o.u.uT, tm); gl.uniform1f(o.u.uHasN, primal ? 0 : 1); gl.uniform1f(o.u.uFar, kd.far); gl.uniform1f(o.u.uOne, kd.crLod === 2 ? 1 : 0);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); crBind(o, kd); gl.uniform1f(o.u.uDim, kd.cr.dim * (1 - 0.45 * kd.far));
    attr(o.a.aPos, L.v, 3, 36, 0); attr(o.a.aNor, L.v, 3, 36, 12); attr(o.a.aUM, L.v, 3, 36, 24);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, L.f);
    if (kd.crLod < 2) {
      const part = (a, n) => gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, a * 4);
      gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); part(L.inner, L.outer); part(0, L.inner);   /* 遠側：外膜 → 內膜 */
      gl.disable(gl.CULL_FACE); part(L.inner + L.outer, cnt - L.inner - L.outer);
      gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); part(0, L.inner);                            /* 近側：內膜 → 外膜 */
      if (kd.crLod !== 0 || !isGL2) part(L.inner, L.outer);   /* 近景的外膜等粒子 n 畫完才蓋上去 */
      gl.disable(gl.CULL_FACE);
    } else gl.drawElements(gl.TRIANGLES, cnt, gl.UNSIGNED_INT, 0);
    off(o);
    tri += (L.str.cnt + cnt) / 3;

    if (L.bead) {
      o = CR.beadP; gl.useProgram(o.p); gl.uniform1f(o.u.uT, tm); gl.blendFunc(gl.ONE, gl.ONE); crBind(o, kd);
      attr(o.a.aP, L.bead.b, 4, 52, 0); attr(o.a.aCol, L.bead.b, 4, 52, 16); attr(o.a.aW, L.bead.b, 4, 52, 32); attr(o.a.aPh, L.bead.b, 1, 52, 48);
      gl.drawArrays(gl.POINTS, 0, primal ? L.bead.n0 : L.bead.n); off(o);
    }
    /* 粒子 n：最後加上去，光穿過霧面的膜。粒子數看畫面大小，少畫的由每顆加亮補回來 */
    const drawN = mul => {
      if (primal || kd.far >= 0.97) return;
      const q = kd.cr, m = CR.nHero[GEOS[kd.c.n] ? kd.c.n : 1], f = Math.max(0.10, Math.min(1, kd.px / 190));
      if (m.p) {
        o = CR.ptP; gl.useProgram(o.p); gl.uniform1f(o.u.uT, tm); gl.blendFunc(gl.ONE, gl.ONE); crBind(o, kd); crPlain(o);
        gl.uniform1f(o.u.uLeafOn, kd.c.j.st === 'leaf' ? 1 : 0); gl.uniform1f(o.u.uLit, q.lit); gl.uniform1f(o.u.uLeafFl, q.leafFl); gl.uniform1f(o.u.uFl, Math.min(1.4, q.fl)); gl.uniform1f(o.u.uDark, q.dark ? 1 : 0);
        gl.uniform1f(o.u.uLife, q.life); gl.uniform1f(o.u.uFog, q.glow); gl.uniform1f(o.u.uDim, q.dim * (1 - kd.far) * mul); gl.uniform1f(o.u.uCrisp, mul < 1 ? 1 : 0); gl.uniform1f(o.u.uSub, Math.pow(1 / f, 0.45));
        attr(o.a.aP, m.p, 4, 32, 0); attr(o.a.aR, m.p, 4, 32, 16); gl.drawArrays(gl.POINTS, 0, Math.round(m.pn * f)); off(o);
      }
    };
    drawN(1);
    /* 近景的外膜最後蓋上：裡面的內膜、內臟、粒子 n 一起透過這層霧看 */
    if (kd.crLod === 0 && isGL2) {
      const ok = crCopyScene(kd, VPM); o = ok ? CR.gelP : CR.tissueP[0];
      gl.useProgram(o.p); gl.uniform1f(o.u.uT, tm); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); crBind(o, kd);
      if (ok) { gl.uniform1i(o.u.uScn, 0); gl.uniform2f(o.u.uRes, FB.W, FB.H); gl.uniform3fv(o.u.uRx, kd.cr.dir(RX)); gl.uniform3fv(o.u.uRy, kd.cr.dir(RY)); }
      attr(o.a.aPos, L.v, 3, 36, 0); attr(o.a.aNor, L.v, 3, 36, 12); attr(o.a.aUM, L.v, 3, 36, 24); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, L.f);
      gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.drawElements(gl.TRIANGLES, L.outer, gl.UNSIGNED_INT, L.inner * 4); gl.disable(gl.CULL_FACE); off(o);
      if (ok) drawN(0.55);   /* n 的亮芯 */
    }
  }
  CR.st.tri = Math.round(tri);
  return true;
}

/* ---- 11b. 原生解析度：螢幕縮放超過 1.35 倍時，照螢幕的實際像素畫，不再放大（最多 2 倍、830 萬像素，約等於 4K）。
   連續兩次量到低於 55 fps 就每次降 0.2 倍，降到原本的 1.35 倍為止，不會再升回去。網址加 ?hd=0 可以關掉 ---- */
function crHiRes() {
  if (CR.hd || typeof exPerfStep !== 'function' || typeof EX === 'undefined') return;
  CR.hd = /[?&]hd=0/.test(location.search) ? 1.35 : 2; CR.hdLow = 0;
  const size0 = sizeCV, perf0 = exPerfStep;
  sizeCV = function() {
    const d = Math.min(window.devicePixelRatio || 1, CR.hd);
    if (d <= 1.35 || typeof CV === 'undefined' || !CV) { size0(); return; }
    const pd = Math.max(0.85, Math.min(d * EX.pd, Math.sqrt(8.3e6 / Math.max(1, innerWidth * innerHeight))));
    CV.width = Math.max(640, Math.round(innerWidth * pd)); CV.height = Math.max(360, Math.round(innerHeight * pd));
  };
  exPerfStep = function(dt, ms) {
    if (CR.hd > 1.35 && dt > 0 && dt <= 0.25 && EX.frameN % 90 === 0) {
      CR.hdLow = EX.fps < 55 && EX.frameN > 300 ? CR.hdLow + 1 : 0;
      if (CR.hdLow >= 2) { CR.hd = Math.max(1.35, Math.min(CR.hd, window.devicePixelRatio || 1) - 0.2); CR.hdLow = 0; sizeCV(); }
      EX.fps += (1 / dt - EX.fps) * 0.08; EX.ms += (ms - EX.ms) * 0.10; return;   /* 先降解析度，還不夠才輪到原本的降級順序 */
    }
    perf0(dt, ms);
  };
  sizeCV();
}

/* ---- 12. 更遠的（第 30 隻以外、或還沒淡入身體的）：只剩葉片的發光點和一層極淡的光暈，不再用點排成觸手 ----
   覆寫 world3d.js 的 drawComps；flowfield.js、biomes.js 之後會再接在它外面 */
var crComps0 = typeof drawComps === 'function' ? drawComps : null;
drawComps = function(eye) {
  if (!CR.ready || !CR.on) { if (crComps0) crComps0(eye); return; }
  for (const c of FARLIST) {
    const j = c.j, d = c.d;
    if (c.vis > 0.5 && j.st === 'leaf' && d < 9000 && c.cr0) { const e = c.cr0; if (e > 0.04) { pushP([c.p[0], c.p[1], c.p[2]], 172 * c.k * 3.4, [0.05, 0.20, 0.80], e * 0.16 * (1 - (c.occ || 0))); } }   /* 閃光時照亮周圍的水 */
    if (d > FAR_D || c.vis > 0.97) continue;
    const fade = Math.min(1, (FAR_D - d) / 8000) * (1 - c.vis) * (1 - (c.occ || 0)) * Math.exp(-d / 16000), lf = j.st === 'leaf', R = 172 * c.k, h = c.hs;
    const live = j.st === 'dead' || j.st === 'shell' ? 0.25 : 1, dark = j.dark || (j._exDark || 0) > 0.05 ? 0.12 : 1, a = fade * live * dark;
    if (a < 0.015) continue;
    pushP([c.p[0], c.p[1], c.p[2]], R * (lf ? 1.9 : 1.6), [0.16, 0.32, 0.72], a * (lf ? 0.20 + 0.25 * (j.fl || 0) : 0.10));
    if (!lf) continue;
    const N = c.n >= 16 ? 14 : c.n >= 4 ? 11 : 8, br = a * (0.95 + 1.3 * Math.max(j.fl || 0, Math.min(1.2, j._exLeafFl || 0)));
    /* 葉片繞過 a、b、c、d 四個方向的環形路徑；傾斜方向照身體軸 */
    const l = Math.hypot(h[0], h[1], h[2]) || 1, hx = h[0] / l, hy = h[1] / l, hz = h[2] / l, q = Math.hypot(hz, hx) || 1, ux = hz / q, uz = -hx / q, vx = hy * uz, vy = hz * ux - hx * uz, vz = -hy * ux;
    for (let i = 0; i < N; i++) {
      const t = i / N * 6.2832 + c.seed, r = R * (0.62 + 0.24 * Math.cos(2 * t)), x = Math.cos(t) * r, y = Math.sin(t) * r, z = R * (0.17 + 0.42 * Math.sin(2 * t));
      pushP([c.p[0] + ux * x + vx * y + hx * z, c.p[1] + vy * y + hy * z, c.p[2] + uz * x + vz * y + hz * z], R * 0.15, [0.72, 0.88, 1.0], br);
    }
  }
};
