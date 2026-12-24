/* ================= 堡壘：冷水珊瑚長成的高塔（2026-12-24 Claude Code，第五版） ================= */
/* 設定：國王和一種類似珊瑚的生物一起生活，讓牠們長成牆。使用者定案用珊瑚（試過白色尖塔、玻璃海綿，都不要；「太矮」「太像人造物」）。
   參考冷水珊瑚 Lophelia：枝條碰到就接合成一整片，珊瑚杯左右交替往上長，活的長在外側和頂端。
   長法：一根主幹中途分岔，旁邊幾根矮的靠著長；孔有大有小、枝條粗細不一、軸心歪扭、頂端參差，一直長到冰底。國王前面的窗是枝條之間的空隙。
   接在 scene.js 後面載入；拿掉這一行就回到 scene.js 的塔。國王和護衛的位置沒動。全域名稱以 FT／ft 開頭 */
var FT = { mesh: null, b: null, i: null, org: '' };
function ftSm(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }

/* ---- 1. 身體：一根主幹，中途分出三根，旁邊幾根矮的靠著它長。每根：軸心 ax(z)、半徑 rf(z)、起點、終點 ---- */
function ftLerp(K, z) { const n = K.length; z = Math.max(K[0][0], Math.min(K[n - 1][0], z)); let i = 0; while (i < n - 2 && z > K[i + 1][0]) i++; const a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(n - 1, i + 2)], t = (z - b[0]) / (c[0] - b[0]); return a.map((_, k) => k ? 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t) : z); }
/* 每一列：高度、軸心 x、軸心 y、半徑。國王住在主幹 6300 那一層 */
var FT_T = [
  [[-300, 260, -120, 2250], [700, 200, -60, 1780], [2600, 40, 160, 1650], [4500, 120, 190, 2020], [6300, 246, -140, 2330], [8300, 60, -180, 2060], [10000, -260, 120, 1560], [11600, -700, 420, 1180], [12900, -980, 760, 880]],
  [[7400, 300, -500, 900], [9000, 760, -900, 1060], [11200, 820, -1240, 980], [13600, 420, -1080, 860], [15900, 160, -560, 720], [18200, 460, -260, 430]],
  [[8600, -500, 400, 800], [10400, -1250, 900, 900], [12600, -1560, 1500, 760], [14900, -1240, 1980, 520]],
  [[6900, -900, -1100, 620], [8400, -1700, -1500, 760], [10100, -2140, -1580, 640], [11700, -2060, -1980, 400]],
  [[-200, 1500, -3050, 1080], [1500, 1380, -2900, 760], [4200, 980, -3080, 820], [6700, 1240, -3420, 690], [8900, 1720, -3340, 380]],
  [[-200, 2900, 2050, 900], [1400, 2820, 2100, 620], [3600, 3080, 1900, 700], [5600, 3420, 2240, 420]],
  [[-200, -2700, -1500, 1150], [1800, -2750, -1700, 800], [4600, -3150, -1650, 860], [7300, -3000, -2200, 460]],
  [[-200, -1900, 2900, 1100], [2000, -2100, 2850, 780], [5200, -2500, 3150, 800], [8600, -2350, 3700, 420]],
  [[-150, 900, 3700, 760], [1400, 960, 3650, 520], [3300, 1250, 3950, 330]],
  [[-150, 3700, -2300, 700], [1100, 3780, -2350, 470], [2500, 4060, -2180, 260]]
].map(K => ({ K, z0: K[0][0], z1: K[K.length - 1][0], at: z => ftLerp(K, z) }));
TW3.TOP = 18000;
towR = function(th, z) {
  const c = towC(Math.min(9600, z)), ux = Math.cos(th), uy = Math.sin(th); let R = 240;
  for (const T of FT_T) { if (z < T.z0 - 100 || z > T.z1 + 500) continue; const p = T.at(z), dx = p[1] - c[0], dy = p[2] - c[1], q = dx * ux + dy * uy, e = Math.abs(dx * uy - dy * ux), r = p[3] * 1.16 + 90; if (e < r) { const o = q + Math.sqrt(r * r - e * e); if (o > R) R = o; } }
  return R;
};
exFortOuter = function(th, Z) { return towR(th, Math.max(-250, Math.min(TW3.TOP + 400, Z))) + 120; };
/* 國王前面那個空隙：枝條自己繞開，兩邊不對稱 */
var FT_W = { a: -0.46, z: 6080, w: 900, h: 1450 };
function ftGap(v, side) { return FT_W.w * Math.pow(Math.max(0, 1 - v * v), 0.72) * (0.74 + 0.60 * vn3(v * 1.7 + 4, side * 3.7 + 9, 2)) * (1 - 0.16 * v * side); }

function ftCells(sites, W, H0, H1) {   /* 每個點的 Voronoi 多邊形，左右相接 */
  const out = [];
  for (const p of sites) {
    let P = [[p[0] - 1600, H0], [p[0] + 1600, H0], [p[0] + 1600, H1], [p[0] - 1600, H1]];
    P = P.map(q => [q[0], Math.max(p[1] - 1900, Math.min(p[1] + 1900, q[1]))]);
    for (const q of sites) for (const o of [-W, 0, W]) {
      if (q === p && !o) continue; const dx = q[0] + o - p[0], dy = q[1] - p[1]; if (dx * dx + dy * dy > 1.1e7) continue;
      const mx = p[0] + dx / 2, my = p[1] + dy / 2, s = v => (v[0] - mx) * dx + (v[1] - my) * dy, N = [];
      for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], sa = s(a), sb = s(b); if (sa <= 0) N.push(a); if (sa < 0 !== sb < 0 && sa !== sb) { const t = sa / (sa - sb); N.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }
      P = N; if (P.length < 3) break;
    }
    out.push(P);
  }
  return out;
}
function ftEdges(cells, W) {
  const M = new Map(), k = v => Math.round(((v[0] % W + W) % W) / 14) % Math.round(W / 14) + '_' + Math.round(v[1] / 14);
  for (const P of cells) for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], ka = k(a), kb = k(b); if (ka === kb) continue; const key = ka < kb ? ka + '|' + kb : kb + '|' + ka; if (!M.has(key)) M.set(key, [a, b]); }
  return [...M.values()];
}
function ftNet(rd, W, H0, H1, size, stretch, keep) {
  /* 上下拉長的格子：在壓扁的座標裡排點，再放大回去 */
  const S = [], h0 = H0 / stretch, h1 = H1 / stretch; let miss = 0;
  while (miss < 700) { const p = [rd() * W, h0 + rd() * (h1 - h0)], d = size(p[1] * stretch, p[0]); let ok = keep(p[0], p[1] * stretch); if (ok) for (const q of S) { const dx = Math.abs(q[0] - p[0]), x = Math.min(dx, W - dx); if (Math.hypot(x, q[1] - p[1]) < d) { ok = false; break; } } if (ok) { S.push(p); miss = 0; } else miss++; }
  const C = ftCells(S, W, h0, h1);
  /* 每個點往格子中心移一次，格子比較勻 */
  for (let i = 0; i < S.length; i++) { const P = C[i]; if (P.length < 3) continue; let x = 0, y = 0; for (const q of P) { x += q[0]; y += q[1]; } S[i] = [((S[i][0] * 0.7 + x / P.length * 0.3) % W + W) % W, S[i][1] * 0.7 + y / P.length * 0.3]; }
  return ftEdges(ftCells(S, W, h0, h1), W).map(e => e.map(v => [v[0], v[1] * stretch]));
}

/* ---- 2. 長出來 ---- */
function ftBuild() {
  let seed = 20261224; const rd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, TAU = 6.28318531;
  const pos = [], nor = [], idx = [], veil = [], add = (p, d, l) => [p[0] + d[0] * l, p[1] + d[1] * l, p[2] + d[2] * l];
  const zb = bedZ(SIM.FORT.s, SIM.FORT.w), gz = (x, y) => { const s = SIM.FORT.s - y / U, w = SIM.FORT.w + x / U; return bedMesh(s, w, zoneQ(s, w) || 1) - zb; };
  /* 一條絲：沿著點列長的圓管。glow：每一點的亮度 */
  const strand = (P, R, S, G) => {
    const n = P.length, b0 = pos.length / 3; let u = null;
    for (let k = 0; k < n; k++) {
      const d = vnorm(sub(P[Math.min(n - 1, k + 1)], P[Math.max(0, k - 1)])); if (!u) u = vnorm(Math.abs(d[2]) < 0.9 ? [-d[1], d[0], 0] : [0, -d[2], d[1]]);
      const q = u[0] * d[0] + u[1] * d[1] + u[2] * d[2]; u = vnorm([u[0] - d[0] * q, u[1] - d[1] * q, u[2] - d[2] * q]); const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], r = R[k], l = 1 + (G ? G[k] : 0);
      for (let i = 0; i < S; i++) { const a = i / S * TAU, x = Math.cos(a), y = Math.sin(a), m = [u[0] * x + v[0] * y, u[1] * x + v[1] * y, u[2] * x + v[2] * y]; pos.push(P[k][0] + m[0] * r, P[k][1] + m[1] * r, P[k][2] + m[2] * r); nor.push(m[0] * l, m[1] * l, m[2] * l); }
      if (k) for (let i = 0; i < S; i++) { const a = b0 + (k - 1) * S + i, b = b0 + (k - 1) * S + (i + 1) % S; idx.push(a, b, b + S, a, b + S, a + S); }
    }
  };
  /* 一片薄紗：格點，法線由相鄰的點算；e(r,c)：邊緣亮度 */
  const sheet = (g, e, wrap) => {
    const R = g.length, C = g[0].length, b0 = pos.length / 3;
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const p = g[r][c], a = g[Math.min(R - 1, r + 1)][c], b = g[Math.max(0, r - 1)][c], u = g[r][wrap ? (c + 1) % C : Math.min(C - 1, c + 1)], v = g[r][wrap ? (c + C - 1) % C : Math.max(0, c - 1)], x = sub(a, b), y = sub(u, v), n = vnorm([x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]), l = 1 + e(r, c); pos.push(p[0], p[1], p[2]); nor.push(n[0] * l, n[1] * l, n[2] * l); }
    for (let r = 0; r < R - 1; r++) for (let c = 0; c < (wrap ? C : C - 1); c++) { const a = b0 + r * C + c, b = b0 + r * C + (c + 1) % C; veil.push(a, b, b + C, a, b + C, a + C); }
  };

  const dA = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  /* 一個珊瑚杯：喇叭形，杯口往外翻，裡面亮。rows：[中心, 半徑, 法線往上傾多少（>1.5 表示朝內）, 亮度] */
  const cup = (p, d, len, r) => { const S = 9, u = vnorm(Math.abs(d[2]) < 0.9 ? [-d[1], d[0], 0] : [0, -d[2], d[1]]), v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], b0 = pos.length / 3, rows = [[0, 0.50, 0, 0], [0.55, 0.62, 0, 0], [0.9, 0.98, -0.25, 0.10], [1, 1.06, 0.7, 0.42], [0.94, 0.76, 1.2, 0.58], [0.66, 0.20, 2, 1]], f = rd() * 6; for (const [t, q, tl, gl_] of rows) for (let i = 0; i < S; i++) { const a = i / S * TAU, w = r * q * (1 + 0.09 * Math.sin(a * 3 + f)), x = Math.cos(a), y = Math.sin(a), n = [0, 1, 2].map(c => u[c] * x + v[c] * y), m = vnorm(n.map((c, k) => (tl > 1.5 ? -c : c) + d[k] * (tl > 1.5 ? 0.5 : tl))); pos.push(...[0, 1, 2].map(c => p[c] + d[c] * len * t + n[c] * w)); nor.push(...m.map(c => c * (1 + gl_))); }
    for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < S; i++) { const a = b0 + k * S + i, b = b0 + k * S + (i + 1) % S; idx.push(a, b, b + S, a, b + S, a + S); } };
  /* 一串杯：左右交替往上長，會再分一次叉 */
  const chain = (p, d, n, r) => { let sg = rd() < 0.5 ? 1 : -1; const sd = vnorm(Math.abs(d[2]) < 0.9 ? [-d[1] + 0.3 * (rd() - 0.5), d[0], 0.3 * (rd() - 0.5)] : [rd() - 0.5, rd() - 0.5, 0]); for (let i = 0; i < n; i++) { const len = r * (2.9 + 0.9 * rd()), e = vnorm([d[0] + sd[0] * 0.52 * sg, d[1] + sd[1] * 0.52 * sg, d[2] + sd[2] * 0.52 * sg + 0.16]); cup(p, e, len, r * (0.85 + 0.3 * rd())); p = add(p, e, len * 0.62); d = vnorm([d[0] + (rd() - 0.5) * 0.25, d[1] + (rd() - 0.5) * 0.25, d[2] + 0.07]); sg = -sg; r *= 0.96; if (n > 3 && i === 1 && rd() < 0.6) chain(p, vnorm([d[0] - sd[0] * sg, d[1] - sd[1] * sg, d[2] + 0.2]), n - 2, r * 0.92); } };

  FT_T.forEach((T, ti) => {
    const main = ti === 0, ph = rd() * 40, H = T.z1 - T.z0, Rm = T.at(T.z0 + H * 0.45)[3], W = TAU * Rm, k = Math.min(1, 0.40 + Rm / 2600);
    /* 橫切面不是圓的：幾股鼓起來，往上慢慢扭 */
    const lobe = (th, z) => 1 + 0.115 * Math.sin(3 * th + z * 0.00042 + ph) + 0.075 * Math.sin(5 * th - z * 0.00061 + ph * 2) + 0.34 * (vn3(Math.cos(th) * 1.25 + ph, Math.sin(th) * 1.25, z * 0.00052) - 0.5);
    const P = (th, z, o) => { const c = T.at(z), r = Math.max(40, c[3] * lobe(th, z) + (o || 0)); return [c[1] + Math.cos(th) * r, c[2] + Math.sin(th) * r, z]; };
    const gap = main ? (th, z) => { const v = (z - FT_W.z) / FT_W.h; if (Math.abs(v) >= 1) return null; const c = T.at(z), x = dA(th, FT_W.a) * c[3], sd = x < 0 ? -1 : 1, w = ftGap(v, sd); return Math.abs(x) < w ? [FT_W.a + sd * w / c[3], z] : null; } : () => null;
    /* 孔有大有小：一片密、一片疏 */
    const dens = (z, x) => { const a = x / Rm, n = vn3(Math.cos(a) * 1.6 + ph, Math.sin(a) * 1.6, z * 0.00075); return (215 + 640 * n * n * 1.5) * (0.55 + 0.45 * k) * (main ? 1.12 : 1); };
    const net = ftNet(rd, W, T.z0, T.z1, dens, 1.45, (x, z) => !gap(x / Rm, z)), SEG = [], seg = (a, b, ra, rb) => { if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 330) SEG.push([a, b, ra, rb]); };   /* 跨過空隙的那一段不要 */
    const thick = (th, z) => (20 + 66 * Math.pow(vn3(Math.cos(th) * 2.4 + ph, Math.sin(th) * 2.4 + 7, z * 0.0009), 1.4)) * (0.45 + 0.55 * k) * (1.30 - 0.45 * (z - T.z0) / H) * (T.z0 > 0 ? 0.25 + 0.75 * ftSm((z - T.z0) / 1500) : 1);
    for (const [a, b] of net) {
      if (Math.min(a[1], b[1]) > T.z1 - 30 || Math.max(a[1], b[1]) < T.z0 + 30) continue;
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(L / 130)), up = Math.abs(b[1] - a[1]) / (L + 1), bow = (rd() - 0.5) * 0.34 * L, w = (0.62 + 0.75 * rd()) * (0.72 + 0.5 * up), Q = [], R = [];
      for (let i = 0; i <= n; i++) { const t = i / n, q = Math.sin(t * Math.PI), x = a[0] + (b[0] - a[0]) * t - (b[1] - a[1]) / (L + 1) * bow * q, z = a[1] + (b[1] - a[1]) * t + (b[0] - a[0]) / (L + 1) * bow * q, g = gap(x / Rm, z) || [x / Rm, z], dp = 150 * k * (vn3(Math.cos(g[0]) * 4 + ph, Math.sin(g[0]) * 4, z * 0.002) - 0.5) * 2; Q.push(P(g[0], g[1], dp)); R.push(Math.max(T.z0 > 0 ? 9 : 13, thick(g[0], z) * w * (1.25 - 0.45 * q))); }
      for (let i = 1; i <= n; i++) seg(Q[i - 1], Q[i], R[i - 1], R[i]);
    }
    /* 比較粗的幾股：順著鼓起來的地方往上爬，各自斷在不同高度，末端像手指 */
    const ns = main ? 9 : 5; for (let q = 0; q < ns; q++) { let th = (q + rd() * 0.7) / ns * TAU, z = T.z0 + 40, z1 = T.z1 + (rd() < 0.55 ? H * 0.02 + 260 * rd() + 420 * k * rd() : -H * (0.10 + 0.45 * rd())), A = null, r0 = (58 + 74 * rd()) * (0.35 + 0.65 * k), drift = (rd() - 0.5) * 0.0004; const zs = z; let ra = r0; while (z < z1) { const t = (z - zs) / (z1 - zs), g = gap(th, z) || [th, z], zc = Math.min(T.z1, z), c = P(g[0], zc, 20 + 90 * k * (t > 0.86 ? (t - 0.86) * 4 : 0)), b = [c[0], c[1], z], r = Math.max(10, r0 * (1.35 - 0.75 * t) * (T.z0 > 0 ? 0.18 + 0.82 * ftSm(t * H / 1500) : 1) * (0.72 + 0.56 * vn3(z * 0.0022, q * 3.1, ph)) * (t > 0.9 ? 1 - 0.75 * (t - 0.9) / 0.1 : 1)); if (A) seg(A, b, ra, r); A = b; ra = r; z += 120; th += 120 * (drift + 0.00042 * Math.sin(z * 0.0011 + q * 2 + ph)); } }
    /* 根：從塔腳往外抓，分岔後貼著湖底 */
    if (T.z0 < 0) { const c0 = T.at(300), nr = Math.round(5 + c0[3] / 260); for (let q = 0; q < nr; q++) { const a0 = (q + rd() * 0.7) / nr * TAU, L = (500 + 1500 * rd()) * k, rr = (60 + 62 * rd()) * k, sw = (rd() - 0.5) * 0.7, h0 = 500 + 500 * rd(); for (const br of rd() < 0.5 ? [0] : [-0.16, 0.18]) { let A = null; for (let i = 0; i <= 11; i++) { const t = i / 11, a = a0 + sw * t * t + br * Math.max(0, t - 0.35) * 1.8 + 0.05 * Math.sin(t * 9 + q), o = c0[3] * 0.96 + L * t, x = c0[1] + Math.cos(a) * o, y = c0[2] + Math.sin(a) * o, g = gz(x, y), b = [x, y, g + h0 * Math.pow(1 - t, 2.6) - 26 * t]; if (A) seg(A, b, rr * (1.25 - 0.9 * (t - 1 / 11)), rr * (1.25 - 0.9 * t)); A = b; } } } }
    /* 旁邊冒出來的短枝，會分叉 */
    const twig = (p, d, L, rr, dep) => { const n = 3, A = [p], B = [rr * 0.96]; for (let i = 0; i < n; i++) { const e = add(p, d, L / n), r2 = rr * 0.86; seg(p, e, rr, r2); A.push(e); B.push(r2 * 0.96); p = e; rr = r2; d = vnorm([d[0] + (rd() - 0.5) * 0.45, d[1] + (rd() - 0.5) * 0.45, d[2] + 0.20]); } if (B[0] < 34) strand(A, B, 7); /* 比格子細的另外畫管子，才不會斷 */ if (dep <= 0 || rr < 13) { chain(p, d, 2 + Math.floor(rd() * 3), Math.max(17, rr * 1.15)); return; } const a = rd() * TAU; for (let q = 0; q < 2; q++) { const b = a + q * Math.PI + (rd() - 0.5), w = 0.5 + 0.3 * rd(); twig(p, vnorm([d[0] + Math.cos(b) * w, d[1] + Math.sin(b) * w, d[2] + 0.1]), L * (0.65 + 0.3 * rd()), rr * 0.88, dep - 1); } };
    for (let q = 0; q < Math.round(H / (main ? 330 : 520)); q++) { const z = T.z0 + 500 + rd() * (H - 600), th = rd() * TAU; if (gap(th, z)) continue; twig(P(th, z, -10), vnorm([Math.cos(th), Math.sin(th), 0.35 + 0.8 * rd()]), (150 + 230 * rd()) * (0.5 + 0.5 * k), (26 + 26 * rd()) * (0.5 + 0.5 * k), 1 + Math.floor(rd() * 2.2)); }
    /* 頂端：散成幾叢往上長的枝 */
    for (let q = 0; q < (main ? 6 : 7); q++) { const th = (q + rd()) / 7 * TAU; twig(P(th, T.z1 - 160, -20), vnorm([Math.cos(th) * 0.45, Math.sin(th) * 0.45, 1]), (260 + 320 * rd()) * (0.5 + 0.5 * k), (30 + 16 * rd()) * (0.5 + 0.5 * k), 2); }
    ftMesh(SEG, pos, nor, idx, main ? 46 : k > 0.72 ? 42 : 36, main ? 25 : 19);
    /* 珊瑚杯：長在朝外的那一面，一叢一叢，靠近頂端和國王那一層最多 */
    { let made = 0; const want = Math.round((main ? 250 : 90) * (0.4 + 0.6 * k)); for (let q = 0; q < want * 14 && made < want; q++) { const e = SEG[Math.floor(rd() * SEG.length)], u = rd(), p = [0, 1, 2].map(c => e[0][c] + (e[1][c] - e[0][c]) * u), c = T.at(p[2]), a = Math.atan2(p[1] - c[2], p[0] - c[1]), rr = e[2] + (e[3] - e[2]) * u; if (p[2] < 250 || vn3(Math.cos(a) * 2.4 + ph, Math.sin(a) * 2.4, p[2] * 0.0011) < 0.55 - 0.10 * (p[2] - T.z0) / H) continue; made++; const d = vnorm([Math.cos(a) + (rd() - 0.5) * 0.9, Math.sin(a) + (rd() - 0.5) * 0.9, 0.35 + 0.8 * rd()]); chain(add(p, d, rr * 0.8), d, 2 + Math.floor(rd() * 4), (22 + 17 * rd()) * (0.6 + 0.4 * k)); } }
  });
  /* 塔腳的礁：越靠近越密 */
  for (let q = 0; q < 150; q++) { const a = rd() * TAU, r = 2600 + 5400 * Math.pow(rd(), 1.6), x = Math.cos(a) * r, y = Math.sin(a) * r, K = 0.6 + 0.8 * Math.exp(-(r - 2600) / 2600), n = 3 + Math.floor(rd() * 5); if (FT_T.some(T => { if (T.z0 > 0) return false; const c = T.at(100); return Math.hypot(c[1] - x, c[2] - y) < c[3]; })) continue; for (let i = 0; i < n; i++) { const b = i / n * TAU + rd(), l = 0.25 + 0.6 * rd(), px = x + Math.cos(b) * 46 * K, py = y + Math.sin(b) * 46 * K; chain([px, py, gz(px, py) - 25], vnorm([Math.cos(b) * l, Math.sin(b) * l, 1]), 3 + Math.floor(rd() * 4), (36 + 28 * rd()) * K); } }
  FT.n = [pos.length / 3, idx.length / 3, veil.length / 3]; FT.ni = idx.length; for (const v of veil) idx.push(v);
  return { p: new Float32Array(pos), n: new Float32Array(nor), i: new Uint32Array(idx) };
}
/* 一段段的絲 → 平滑相接的體積 → 表面（surface nets）。每座海綿用自己的小格子 */
function ftMesh(SEG, pos, nor, idx, h, blend) {
  const KB = 1 / Math.max(12, blend), CUT = 3.2 / KB, lo0 = [1e9, 1e9, 1e9], hi0 = [-1e9, -1e9, -1e9]; for (const [a, b, ra, rb] of SEG) for (let i = 0; i < 3; i++) { const m = Math.max(ra, rb) + CUT + 2 * h; lo0[i] = Math.min(lo0[i], a[i] - m, b[i] - m); hi0[i] = Math.max(hi0[i], a[i] + m, b[i] + m); }
  const NX = Math.ceil((hi0[0] - lo0[0]) / h) + 1, NY = Math.ceil((hi0[1] - lo0[1]) / h) + 1, NZ = Math.ceil((hi0[2] - lo0[2]) / h) + 1, NXY = NX * NY, F = new Float32Array(NXY * NZ), D = [NX, NY, NZ];
  for (const [a, b, ra, rb] of SEG) {
    const m = Math.max(ra, rb) + CUT, lo = [0, 1, 2].map(i => Math.max(1, Math.floor((Math.min(a[i], b[i]) - m - lo0[i]) / h))), hi = [0, 1, 2].map(i => Math.min(D[i] - 2, Math.ceil((Math.max(a[i], b[i]) + m - lo0[i]) / h))), dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L2 = dx * dx + dy * dy + dz * dz || 1;
    for (let k = lo[2]; k <= hi[2]; k++) for (let j = lo[1]; j <= hi[1]; j++) { const pz = lo0[2] + k * h - a[2], py = lo0[1] + j * h - a[1], o = k * NXY + j * NX; for (let i = lo[0]; i <= hi[0]; i++) { const px = lo0[0] + i * h - a[0], t = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / L2)), ex = px - dx * t, ey = py - dy * t, ez = pz - dz * t, q = ex * ex + ey * ey + ez * ez; if (q > m * m) continue; const s = ra + (rb - ra) * t - Math.sqrt(q); if (s > -CUT) F[o + i] += Math.exp(Math.min(6, s * KB)); } }
  }
  const ID = new Int32Array(NXY * NZ).fill(-1), G = v => Math.log(v + 1e-4), E12 = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], OF = [0, 1, NX, NX + 1, NXY, NXY + 1, NXY + NX, NXY + NX + 1], V = new Float32Array(8), T = 1.5;
  const at = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = x - i, v = y - j, w = z - k, o = k * NXY + j * NX + i; let s = 0; for (let c = 0; c < 8; c++) s += (c & 1 ? u : 1 - u) * (c & 2 ? v : 1 - v) * (c & 4 ? w : 1 - w) * G(F[o + OF[c]]); return s; };
  for (let k = 1; k < NZ - 2; k++) for (let j = 1; j < NY - 2; j++) { let o = k * NXY + j * NX + 1; for (let i = 1; i < NX - 2; i++, o++) {
    if (F[o] === 0) continue; let m = 0; for (let c = 0; c < 8; c++) if (F[o + OF[c]] > T) m |= 1 << c; if (m === 0 || m === 255) continue; const lt = Math.log(T);
    for (let c = 0; c < 8; c++) V[c] = G(F[o + OF[c]]) - lt; let x = 0, y = 0, z = 0, n = 0;
    for (const [p, q] of E12) { if ((m >> p & 1) === (m >> q & 1)) continue; const t = V[p] / (V[p] - V[q]); x += (p & 1) + ((q & 1) - (p & 1)) * t; y += (p >> 1 & 1) + ((q >> 1 & 1) - (p >> 1 & 1)) * t; z += (p >> 2) + ((q >> 2) - (p >> 2)) * t; n++; }
    x = i + x / n; y = j + y / n; z = k + z / n; ID[o] = pos.length / 3; pos.push(lo0[0] + x * h, lo0[1] + y * h, lo0[2] + z * h);
    const g = vnorm([at(x - 0.6, y, z) - at(x + 0.6, y, z), at(x, y - 0.6, z) - at(x, y + 0.6, z), at(x, y, z - 0.6) - at(x, y, z + 0.6)]); nor.push(g[0], g[1], g[2]);
    const I = F[o] > T, quad = (b, c, d) => { if (b >= 0 && c >= 0 && d >= 0) idx.push(ID[o], b, c, ID[o], c, d); };
    if (I !== F[o + 1] > T) quad(ID[o - NX], ID[o - NX - NXY], ID[o - NXY]);
    if (I !== F[o + NX] > T) quad(ID[o - 1], ID[o - 1 - NXY], ID[o - NXY]);
    if (I !== F[o + NXY] > T) quad(ID[o - 1], ID[o - 1 - NX], ID[o - NX]);
  } }
}
/* ---- 3. 材質：4 是玻璃絲（中間透、邊緣亮、有反光），5 是薄紗（只加光，不擋後面） ---- */
SN_FS = SN_FS.replace('}else if(uIce>2.5){', `}else if(uIce>3.5){
    float tip=clamp(tl,0.0,1.0);vec3 ax=vec3(vP.xy-uKP.xy,0.0);float ra=length(ax);vec3 Ou=ax/max(ra,1.0),K=uKP-vP;float hgt=K.z*-1.0;
    /* 國王的光沿著塔身往上下傳，離得越遠越弱 */
    float far=smoothstep(5000.0,17000.0,d),inn=smoothstep(3400.0,2300.0,ra),kg=(0.10+1.0/(1.0+pow(length(vec3(K.xy*0.55,K.z*0.62))/2300.0,2.2)))*(0.35+0.65*inn)*(0.35+0.85*uK);
    float front=smoothstep(-0.5,0.4,dot(Ou,V)),lu=0.35*lamp.g+0.65*lamp.b,ff=exp(-d/(26000.0*uRg));
    vec4 m1=nz(vP/900.0),m2=nz(vP/210.0);float milk=smoothstep(0.36,0.68,m1.w*0.65+m2.w*0.35);
    vec3 N=uIce>4.5?G:bend(G,m1.xyz*0.16+m2.xyz*0.13*(1.0-smoothstep(7.0,24.0,length(fwidth(vP)))));float nv=max(dot(N,V),0.0),fr=pow(1.0-nv,2.2);
    float shim=0.75+0.5*nz(vP/2100.0+vec3(0.0,0.0,-uT*0.010)).w;
    if(uIce>4.5){
      float edge=pow(tip,1.5),side=pow(1.0-nv,1.5);
      vec3 c=mix(vec3(0.045,0.150,0.460),vec3(0.36,0.60,1.0),clamp(side*0.55+edge,0.0,1.0))*(0.13+0.60*side+0.60*edge)*(kg*1.35+lu*0.55)*(1.0+0.7*far)*mix(0.24,1.0,front)*shim;
      for(int i=0;i<8;i++){vec3 r=uLi[i].xyz-vP;c+=vec3(0.05,0.16,0.42)*uLi[i].w*(0.25+side)/(1.0+dot(r,r)/3.5e5)*0.5;}
      oC=vec4(c*ff*(1.0-(1.0-exp(-pow(d/uFog,1.35)))),0.0);return;}
    vec3 H1=normalize(L+V),S2=normalize(vec3(-V.y,V.x,0.55)),H2=normalize(S2+V);
    float sp=pow(max(dot(N,H1),0.0),48.0)*1.0+pow(max(dot(N,H2),0.0),36.0)*0.55,wrap=max((dot(N,L)+0.4)/1.4,0.0);
    col=lu*(vec3(0.060,0.115,0.290)*(0.20+0.80*wrap)+vec3(0.60,0.79,1.0)*fr*1.10+vec3(0.92,0.97,1.0)*sp*0.80*(1.0-0.7*smoothstep(5000.0,15000.0,d)));
    float bk=max((dot(N,normalize(K))+0.4)/1.4,0.0);
    col+=(vec3(0.055,0.200,0.620)*(0.35+1.3*bk*bk)+vec3(0.45,0.70,1.0)*fr*0.75)*kg*(1.25+0.9*far);
    for(int i=0;i<8;i++){vec3 r=uLi[i].xyz-vP;float r2=dot(r,r);col+=vec3(0.10,0.28,0.70)*uLi[i].w*max((dot(N,r)/sqrt(r2+1.0)+0.3)/1.3,0.0)/(1.0+r2/3.5e5);}
    /* 顏色：下面老的枝深藍，越往上、越外側越新越白；背光面保持深 */
    float up=smoothstep(-5200.0,10500.0,hgt),lit=wrap*wrap;
    col*=0.75+0.45*milk+0.35*far;col+=lu*mix(vec3(0.085,0.170,0.420),vec3(0.62,0.78,1.0),clamp(up*0.75+0.35*milk-0.12,0.0,1.0))*(0.06+0.94*lit)*(0.55+0.75*far);
    col*=mix(0.26,1.0,front);
    glow=(vec3(0.16,0.42,1.0)*tip*0.55+vec3(0.62,0.82,1.0)*pow(tip,2.5)*0.9)*(kg*1.1+lu*0.30)*mix(0.5,1.0,front)*shim*ff;
  }else if(uIce>2.5){`);

/* ---- 4. 接上去 ---- */
buildFort = function() { if (isGL2 && (!SN.tried || SN.ok)) { FORT3.n = 0; FORT3.org = ORG.join(); if (!FT.mesh) { const t = performance.now(); FT.mesh = ftBuild(); FT.ms = performance.now() - t; } } else snFortOld(); };
snDrawFort = function(VP) {
  FT.VP = VP;
  const sw = toSW(OBS.c[0], OBS.c[1]); if (Math.hypot(sw[0] - SIM.FORT.s, sw[1] - SIM.FORT.w) > 22) return;
  if (!FT.mesh) buildFort(); const M = FT.mesh;
  if (FT.org !== ORG.join()) {
    const c = toXY(SIM.FORT.s, SIM.FORT.w), zb = bedZ(SIM.FORT.s, SIM.FORT.w), n = M.p.length / 3, A = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) { const a = i * 3, b = i * 6; A[b] = M.p[a] + c[0]; A[b + 1] = M.p[a + 1] + c[1]; A[b + 2] = M.p[a + 2] + zb; A[b + 3] = M.n[a]; A[b + 4] = M.n[a + 1]; A[b + 5] = M.n[a + 2]; }
    if (!FT.b) { FT.b = gl.createBuffer(); FT.i = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, FT.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, M.i, gl.STATIC_DRAW); }
    gl.bindBuffer(gl.ARRAY_BUFFER, FT.b); gl.bufferData(gl.ARRAY_BUFFER, A, gl.STATIC_DRAW); FT.org = ORG.join();
  }
  ftDraw(4, 0, FT.ni);
};
function ftDraw(mat, from, n) {
  const o = SN.P; gl.useProgram(o.p); gl.uniform1f(o.u.uIce, mat); gl.uniform1f(o.u.uL, 1.85);
  attr(o.a.aP, FT.b, 3, 24, 0); attr(o.a.aN, FT.b, 3, 24, 12); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, FT.i); gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, from * 4); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null); off(o);
}
/* 塔裡的光：立在中軸上的一片柔光，前面的枝條擋得住它，所以只從網眼透出來；跟著國王的亮度起伏 */
var FT_GVS = `#version 300 es
precision highp float;uniform mat4 uVP;uniform vec3 uC,uX;uniform vec2 uS;out vec2 vQ;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.0-1.0;vQ=q;gl_Position=uVP*vec4(uC+uX*q.x*uS.x+vec3(0.0,0.0,q.y*uS.y),1.0);}`;
var FT_GFS = `#version 300 es
precision highp float;in vec2 vQ;uniform float uA;out vec4 oC;void main(){float x=vQ.x*2.7,y=vQ.y*4.6;float a=exp(-(x*x*1.5+y*y*1.1))+0.50*exp(-(x*x*2.6+y*y*0.22));float e=(1.0-vQ.x*vQ.x)*(1.0-vQ.y*vQ.y);
a*=smoothstep(0.0,0.35,e)*uA;oC=vec4(vec3(0.050,0.200,0.620)*a+vec3(0.16,0.26,0.34)*a*a*0.55,0.0);}`;
drawComps = function(eye) {
  snComps0(eye); if (!SN.ok || !SIM.KING || !EX.depthOK) return;
  const sw = toSW(OBS.c[0], OBS.c[1]); if (Math.hypot(sw[0] - SIM.FORT.s, sw[1] - SIM.FORT.w) > 16) return;
  if (!FT.gp) FT.gp = compile(FT_GVS, FT_GFS);
  const c = toXY(SIM.FORT.s, SIM.FORT.w), zb = bedZ(SIM.FORT.s, SIM.FORT.w), t = towC(6200), K = SIM.KING, dx = eye[0] - c[0] - t[0], dy = eye[1] - c[1] - t[1], d = Math.hypot(dx, dy) || 1, q = FT.gp;
  const a = 0.50 + 0.30 * K.E + 0.55 * Math.max(K._exFl || 0, K.fl || 0), far = ftSm((d - 2600) / 5000);   /* 靠近時收掉，免得蓋住國王 */
  const b0 = gl.getParameter(gl.BLEND_SRC_RGB), b1 = gl.getParameter(gl.BLEND_DST_RGB), on = gl.isEnabled(gl.BLEND), dm = gl.getParameter(gl.DEPTH_WRITEMASK), dt = gl.isEnabled(gl.DEPTH_TEST);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.enable(gl.DEPTH_TEST);
  if (FT.b && FT.mesh.i.length > FT.ni) ftDraw(5, FT.ni, FT.mesh.i.length - FT.ni);   /* 薄紗 */
  gl.useProgram(q.p); gl.uniformMatrix4fv(q.u.uVP, false, FT.VP); gl.uniform3f(q.u.uC, c[0] + t[0], c[1] + t[1], zb + 5900); gl.uniform3f(q.u.uX, -dy / d, dx / d, 0); gl.uniform2f(q.u.uS, 2900, 4700); gl.uniform1f(q.u.uA, a * (0.20 + 0.75 * far));
  if (d > 2000) gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  /* 國王中間那一點光：遠遠看也知道牠在裡面 */
  { const p = [c[0] + t[0], c[1] + t[1], FZ() + 60], f = ftSm((d - 5000) / 9000); if (f > 0) { pushP(p, 1500, [0.10, 0.30, 0.85], 0.75 * f * a); pushP(p, 620, [0.55, 0.78, 1.0], 0.95 * f * a); } }
  gl.blendFunc(b0, b1); if (!on) gl.disable(gl.BLEND); gl.depthMask(dm); if (!dt) gl.disable(gl.DEPTH_TEST);
};
/* 看全景時，國王和護衛還是畫完整的身體，不要退成光點 */
if (typeof crPickLod === 'function') { var ftLod0 = crPickLod; crPickLod = function(kids) { if (!EX.shot || EX.shot.k !== 'fort') return ftLod0(kids); const D = kids.map(k => k.d); for (const k of kids) if (k.c.j.king || k.c.j.guard) k.d *= 0.4; ftLod0(kids); kids.forEach((k, i) => { if (k.d !== D[i]) { k.d = D[i]; k.px *= 0.4; } }); }; }
/* 堡壘的鏡頭三個輪流：整座塔、從大窗看國王、沿著塔身慢慢往上升 */
var ftPick0 = exPickShot; exPickShot = function(kind, j, p, hold) {
  ftPick0(kind, j, p, hold); if (kind !== 'fort' || (SN.tried && !SN.ok)) return;
  const k = (FT.turn = (FT.turn == null ? -1 : FT.turn) + 1) % 3, S = EX.shot, zb = bedZ(SIM.FORT.s, SIM.FORT.w), D = [23000, 4100, 9000][k];
  S.dist = D; S.snY = [-0.62, -0.50, -0.95][k]; S.snP = [-0.03, 0.02, 0.10][k]; S.p = [p[0], p[1], k === 1 ? FZ() - 60 : zb + (k ? 3200 : 9350)]; S.ftUp = k === 2 ? S.p[2] : null; S.ftT = 0;
  if (EX.auto) { EX.tDist = D; EX.tYaw = S.snY; }
  if (!FT.first) { FT.first = true; EX.dist = EX.tDist = D; EX.yaw = EX.tYaw = S.snY; EX.pitch = EX.tPitch = S.snP; OBS.c = S.p.slice(); }   /* 開場直接就位，不從塔邊慢慢退出來 */
};
var ftCam0 = exStepCam; exStepCam = function(dt, now) {
  const S = EX.shot; if (S && S.ftUp != null) { S.ftT += dt; const t = Math.min(1, S.ftT / 13); S.p = [S.p[0], S.p[1], S.ftUp + 10500 * t * t * (3 - 2 * t)]; }
  ftCam0(dt, now);
};
