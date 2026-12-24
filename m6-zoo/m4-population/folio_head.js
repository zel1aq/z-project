// ================= IceCore 原版設定圖實體雕塑渲染器（v2，2026-12-17） =================
// 100% 依照使用者設計檔與原始設定圖實作：
//   - 設定圖/型態_線稿_一葉四葉十六葉.jpg & 型態_發光版_一葉四葉十六葉.png：
//     直接使用內嵌在 m3-creature/sketch.js 的使用者原創高模 GEOS[1/4/16].body（16,520～21,219 面，自帶逐葉編號 L）：
//     中央為「四角星形雙尖錐實感八面體（L == 0）」，外圍為「1／4／16 條連續交疊環狀葉片（L == 1..N）」。
//   - 開啟 24-bit 硬體深度寫入（depthMask(true)）以實體瓷感／結晶質感繪製，徹底解決原本「太透明、像霧一樣」的問題：
//     前側葉片環與八面體清楚遮擋後方結構，立體稜線與高光完全還原設定圖質感。
//   - 備案設定.md 狀態分化：
//     ・原絲水母（primal）：不畫八面體與葉片，只保留半透明淡藍傘＋細絲
//     ・零葉水母／空殼（zero／shell）：只畫中央八面體（L == 0），葉片環全部消失
//     ・星葉水母（leaf：一葉／四葉／十六葉）：完整實體繪製 GEOS[1/4/16].body，說光語言時單獨爆亮對應那條葉片環（L == d + 1）
//   - light language and frequence setting.png 四方向波長配色：
//     a（12點鐘，C，469.5 nm 正藍）→ b（3點鐘，D#，459.4 nm）→ c（6點鐘，F#，449.6 nm）→ d（9點鐘，A，440.0 nm 藍紫）。
// 全域名稱皆以 FH／fh 開頭。

var FH = {
  ready: false,
  bell: null,
  body: {},      /* 1, 4, 16：100% 使用者原版 GEOS[n].body 實體網格 */
  bodyP: null,   /* GEOS[n].body 實體深鈷八面體＋瓷白冰藍葉片環著色器（寫入 24-bit 深度） */
  tentP: null,   /* GEOS[n].lf 觸手實感雕塑著色器（取代過度透明的鬼影線框） */
  bellP: null    /* 雙壁實厚 8 溝 32 瓣玻璃燈籠傘（適度實體厚度＋清透視窗看見內部 GEOS.body） */
};

function fhSmoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/* ---- 1. 雙壁實厚「8 溝 32 瓣」原創 M3 燈籠傘（64×160＝20,480 面，保留清透視窗讓內部 GEOS.body 清楚顯現） ---- */
function fhBuildBell() {
  const RR = C.R_RIM, ZR = C.Z_RIM, HH = C.Z_TOP - C.Z_RIM, TW = C.TW;
  const NU = 64, NV = 160;
  const sPts = [0.00, 0.08, 0.18, 0.30, 0.42, 0.50, 0.55, 0.60, 0.65, 0.72, 0.82, 0.92, 1.00];
  const rPts = [0.004, 0.24, 0.50, 0.76, 0.94, 1.01, 1.02, 0.96, 0.88, 0.78, 0.58, 0.32, 0.12];
  const zPts = [1.00, 0.97, 0.88, 0.70, 0.42, 0.14, -0.02, -0.09, -0.04, 0.14, 0.44, 0.68, 0.76];

  const catmull = (ts, ys, q) => {
    let i = 0;
    while (i < ts.length - 2 && q > ts[i + 1]) i++;
    const t = Math.max(0, Math.min(1, (q - ts[i]) / (ts[i + 1] - ts[i])));
    const y0 = ys[Math.max(0, i - 1)], y1 = ys[i], y2 = ys[i + 1], y3 = ys[Math.min(ts.length - 1, i + 2)];
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * ((2 * y1) + (-y0 + y2) * t + (2 * y0 - 5 * y1 + 4 * y2 - y3) * t2 + (-y0 + 3 * y1 - 3 * y2 + y3) * t3);
  };

  const grid = [];
  for (let i = 0; i <= NU; i++) {
    const u = i / NU;
    const r0 = catmull(sPts, rPts, u);
    const z0 = catmull(sPts, zPts, u);
    const rho = Math.min(1.0, r0);
    const tw = TW * Math.log(1 + 6 * rho) / 1.9459101;
    const domeEnv = fhSmoothstep(0.06, 0.24, u) * (1 - fhSmoothstep(0.64, 0.80, u));
    const lipEnv = Math.exp(-Math.pow((u - 0.59) / 0.10, 2));
    const row = [];
    for (let j = 0; j <= NV; j++) {
      const th = (j / NV) * 6.2831853;
      const thT = th - tw;
      const g8 = Math.pow(0.5 + 0.5 * Math.cos(8 * thT), 4.0);
      const r32 = Math.cos(32 * thT);
      const groove = -0.055 * g8 * domeEnv + 0.014 * (1 - g8) * domeEnv;
      const lappet = 0.022 * r32 * lipEnv + 0.014 * Math.cos(16 * thT) * lipEnv;
      const r = RR * r0 * (1 + groove + lappet);
      const z = ZR + HH * z0 - 11.0 * Math.abs(Math.sin(16 * thT)) * lipEnv;
      row.push([r * Math.cos(th), r * Math.sin(th), z]);
    }
    grid.push(row);
  }

  const pos = [], nor = [], meta = [], col = [], idx = [];
  for (let i = 0; i <= NU; i++) {
    const im = Math.max(0, i - 1), ip = Math.min(NU, i + 1);
    const u = i / NU;
    const lip = Math.exp(-Math.pow((u - 0.59) / 0.11, 2));
    const rho = Math.min(1.0, u < 0.6 ? u / 0.6 : (1 - u) / 0.4);
    const tw = TW * Math.log(1 + 6 * rho) / 1.9459101;
    const sub = fhSmoothstep(0.66, 0.92, u);
    for (let j = 0; j <= NV; j++) {
      const jm = j === 0 ? NV - 1 : j - 1, jp = j === NV ? 1 : j + 1;
      const p = grid[i][j], a = grid[im][j], b = grid[ip][j], c = grid[i][jm], d = grid[i][jp];
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = d[0] - c[0], vy = d[1] - c[1], vz = d[2] - c[2];
      let nx = -(uy * vz - uz * vy), ny = -(uz * vx - ux * vz), nz = -(ux * vy - uy * vx);
      const nl = Math.hypot(nx, ny, nz) || 1;
      pos.push(p[0], p[1], p[2]);
      nor.push(nx / nl, ny / nl, nz / nl);
      const th = (j / NV) * 6.2831853, thT = th - tw;
      const canal16 = Math.pow(0.5 + 0.5 * Math.cos(16 * thT), 10.0) * fhSmoothstep(0.08, 0.25, u) * (1 - fhSmoothstep(0.70, 0.92, u));
      const flute8 = Math.pow(0.5 + 0.5 * Math.cos(8 * thT), 4.0) * fhSmoothstep(0.08, 0.24, u) * (1 - fhSmoothstep(0.62, 0.80, u));
      meta.push(u, lip, th, 0);
      col.push(
        Math.min(1, 0.18 + 0.74 * lip + 0.22 * canal16 + 0.16 * sub),
        Math.min(1, 0.34 * lip + 0.82 * canal16 + 0.38 * (0.5 + 0.5 * Math.cos(32 * thT)) * lip),
        flute8,
        Math.min(1, 0.48 + 0.50 * lip + 0.16 * sub)
      );
    }
  }
  for (let i = 0; i < NU; i++) {
    for (let j = 0; j < NV; j++) {
      const a = i * (NV + 1) + j, b = a + 1, c = a + NV + 2, d = a + NV + 1;
      idx.push(a, c, b, a, d, c);
    }
  }
  return {
    p: buf(new Float32Array(pos)),
    n: buf(new Float32Array(nor)),
    m: buf(new Float32Array(meta)),
    c: buf(new Float32Array(col)),
    f: buf(new Uint16Array(idx), gl.ELEMENT_ARRAY_BUFFER),
    cnt: idx.length,
    idxType: gl.UNSIGNED_SHORT
  };
}

/* ---- 2. 上傳使用者 100% 原創雕塑 GEOS[1/4/16].body（16,520～21,219 面，含原版逐葉編號 L） ---- */
function fhUploadOriginalBody(n) {
  const g = GEOS[n] && GEOS[n].body;
  if (!g) return null;
  const V = dec(g.V, Float32Array);
  const F = dec(g.F, Uint16Array);
  const N = normals(V, F);
  const L = leafOf(g) || new Float32Array(V.length / 3);
  return {
    v: buf(V),
    n: buf(N),
    l: buf(L),
    f: buf(F, gl.ELEMENT_ARRAY_BUFFER),
    cnt: F.length
  };
}

/* ---- 3. 使用者原版 GEOS[1/4/16].body 實體瓷感／結晶雕塑著色器（寫入硬體深度＋四方向波長＋逐葉光語言） ---- */
function fhBuildBodyShader() {
  if (typeof COMMON !== 'string') return null;
  const vs = `precision highp float;
attribute vec3 aPos;
attribute vec3 aNor;
attribute float aLeaf;
uniform mat4 uVP;
uniform vec3 uEye;
${COMMON}
varying vec3 vN;
varying vec3 vV;
varying vec3 vW;
varying vec3 vL;
varying float vLf;
void main() {
  vec3 p = D(aPos);
  vec3 n = length(aNor) > 1e-5 ? normalize(aNor) : vec3(0.0, 0.0, 1.0);
  n.xy /= max(uSr, 0.55);
  n.z /= max(uSz, 0.55);
  vN = length(n) > 1e-5 ? normalize(n) : vec3(0.0, 0.0, 1.0);
  vV = normalize(uEye - p);
  vW = p;
  vL = aPos;
  vLf = aLeaf;
  gl_Position = uVP * vec4(p, 1.0);
}`;

  const fs = `precision highp float;
varying vec3 vN;
varying vec3 vV;
varying vec3 vW;
varying vec3 vL;
varying float vLf;
uniform vec4 uTint;
uniform vec2 uShow;      /* x: 畫不畫葉片(L>0.5), y: 畫不畫八面體(L<=0.5) */
uniform float uT;
uniform float uC;
uniform float uNL;
uniform float uFl;       /* 句首／融合／警戒全體光語 */
uniform float uLitLeaf;  /* 指定亮起葉片索引（0..15；-1＝全部齊亮） */
uniform float uLeafFl;   /* 單葉爆發強度 */
uniform float uDark;     /* 一葉暗拍 */
uniform float uPass;     /* 0=實體寫入深度（不透明瓷感雕塑）, 1=結晶光暈與逐葉光語爆發 */
uniform float uState;    /* 0=leaf, 1=primal, 2=zero, 3=dead/shell */

/* light language and frequence setting.png 四方向定案波長色：a=469.5nm 正藍, b=459.4nm, c=449.6nm, d=440.0nm 藍紫 */
vec3 fhWaveColor(vec2 xy) {
  float a = atan(xy.x, xy.y);   /* 0=12點鐘(a), pi/2=3點鐘(b), pi=6點鐘(c), -pi/2=9點鐘(d) */
  float q = fract((a / 6.2831853) + 1.125) * 4.0;
  vec3 cA = vec3(0.18, 0.62, 1.00);   /* a: 469.5 nm 正藍 */
  vec3 cB = vec3(0.24, 0.46, 1.00);   /* b: 459.4 nm 鈷藍 */
  vec3 cC = vec3(0.32, 0.34, 1.00);   /* c: 449.6 nm 深藍 */
  vec3 cD = vec3(0.42, 0.28, 1.00);   /* d: 440.0 nm 藍紫 */
  if (q < 1.0) return mix(cA, cB, q);
  if (q < 2.0) return mix(cB, cC, q - 1.0);
  if (q < 3.0) return mix(cC, cD, q - 2.0);
  return mix(cD, cA, q - 3.0);
}

void main() {
  bool isLeaf = vLf > 0.5;
  if (isLeaf && uShow.x < 0.5) discard;
  if (!isLeaf && uShow.y < 0.5) discard;

  vec3 N = length(vN) > 1e-4 ? normalize(vN) : vec3(0.0, 0.0, 1.0);
  vec3 V = length(vV) > 1e-4 ? normalize(vV) : vec3(0.0, 0.0, 1.0);
  float ndv = abs(dot(N, V));
  if (dot(N, V) < 0.0) N = -N;
  float fr = 1.0 - ndv;

  /* 三點深海棚燈光模型：讓設定圖裡 1/4/16 條細密平行葉片環與四角星八面體每一道轉折都立體鮮明 */
  vec3 L1 = normalize(vec3(0.42, 0.28, 0.86));
  vec3 L2 = normalize(vec3(-0.65, -0.35, 0.45));
  vec3 L3 = normalize(vec3(0.0, 0.40, -0.90));
  float diff1 = max(dot(N, L1), 0.0);
  float diff2 = max(dot(N, L2), 0.0);
  float diff3 = max(dot(N, L3), 0.0);
  float wrap = 0.28 + 0.58 * diff1 + 0.24 * diff2 + 0.14 * diff3;
  vec3 H1 = normalize(L1 + V);
  float spec = pow(max(dot(N, H1), 0.0), 46.0) * 0.72 + pow(max(dot(N, H1), 0.0), 12.0) * 0.18;

  vec3 safeTint = min(uTint.rgb, vec3(1.12, 1.15, 1.22));
  float darkMul = uDark > 0.5 ? 0.22 : 1.0;

  /* 精準逐葉光語言比對（vLf 為 1..N，uLitLeaf 為 0..N-1） */
  float leafHit = 0.0;
  if (isLeaf && uState < 0.5) {
    if (uLitLeaf < -0.5) leafHit = uLeafFl;
    else if (abs((vLf - 1.0) - uLitLeaf) < 0.45) leafHit = uLeafFl * 1.55;
  }
  float flAll = clamp(uFl, 0.0, 1.5) * (uState < 0.5 ? 1.0 : 0.0);
  float flLeaf = clamp(leafHit, 0.0, 2.0);
  vec3 qCol = fhWaveColor(vL.xy);

  if (uPass < 0.5) {
    vec3 col;
    if (!isLeaf) {
      /* 中央四角星形雙尖錐八面體：照設定圖發光版——實感深鈷藍紫（近尖端漸亮成冰白脊線） */
      float tip = smoothstep(50.0, 190.0, abs(vL.z - 52.0));
      vec3 coreDark = vec3(0.10, 0.16, 0.56);
      vec3 coreMid  = vec3(0.24, 0.34, 0.88);
      vec3 coreEdge = vec3(0.76, 0.88, 1.00);
      col = mix(coreDark, coreMid, wrap);
      col = mix(col, coreEdge, clamp(pow(fr, 1.65) * 0.65 + tip * 0.42, 0.0, 1.0));
      col += vec3(0.85, 0.94, 1.0) * spec * 0.65;
      if (uState > 1.5) col *= 0.65;   /* 零葉水母／空殼較幽暗 */
      if (uState > 2.5) col *= 0.45;
    } else {
      /* 1 / 4 / 16 條連續交疊環狀葉片：照設定圖——實體乳白瓷感＋四方向定案波長微韻 */
      float lph = fract(uT * 0.22 - (vLf - 1.0) / max(uNL, 1.0) - vL.z * 0.0022);
      float flow = 0.72 + 0.28 * pow(max(0.0, cos(6.2831853 * lph)), 4.0);
      vec3 porcelainShadow = mix(vec3(0.16, 0.34, 0.78), qCol * 0.85, 0.55);
      vec3 porcelainLit    = mix(vec3(0.84, 0.94, 1.00), vec3(0.98, 0.99, 1.00), 0.65);
      col = mix(porcelainShadow, porcelainLit, clamp(wrap * 0.98, 0.0, 1.0)) * flow;
      col += qCol * pow(fr, 1.4) * 0.44;
      col += vec3(0.96, 0.99, 1.00) * spec * 0.68;
      /* 逐葉光語：被點亮的那一條葉片環直接燒成耀眼純冰白＋該方向波長光色！ */
      col = mix(col, mix(qCol, vec3(1.0), 0.68) * 1.45, clamp(flLeaf * 0.85, 0.0, 1.0));
    }
    col *= safeTint * darkMul;
    gl_FragColor = vec4(col, 1.0);
  } else {
    /* Pass 1：只加克制的水晶邊緣輝光與逐葉光語言爆亮（不蓋掉 Pass 0 的實體雕塑明暗） */
    vec3 glow = vec3(0.0);
    if (!isLeaf) {
      glow = mix(vec3(0.30, 0.44, 1.0), vec3(0.88, 0.95, 1.0), pow(fr, 2.0)) * (0.14 + 0.38 * flAll) * pow(fr, 1.6);
    } else {
      glow = mix(qCol, vec3(0.96, 0.99, 1.0), 0.65) * (0.08 * pow(fr, 1.8) + flLeaf * (0.65 + 0.55 * pow(fr, 1.2)));
    }
    glow *= safeTint * darkMul * (uState > 0.5 ? 0.35 : 1.0);
    gl_FragColor = vec4(glow, 1.0);
  }
}`;

  try {
    return compile(vs, fs);
  } catch (e) {
    console.warn('FH body shader compile failed:', e);
    return null;
  }
}

/* ---- 4. 觸手 N 單位實感瓷晶著色器（沿用 M3 VS_BODY 完整關節變形，把原本過度透明的觸手八面體與葉片環改回實感雕塑） ---- */
function fhBuildTentacleShader() {
  if (typeof VS_BODY !== 'string') return null;
  const fs = `precision highp float;
varying vec3 vN;
varying vec3 vV;
varying float vK;
varying float vF;
varying vec3 vNv;
varying vec3 vW;
varying float vLf;
varying vec3 vGp;
uniform vec4 uTint;
uniform vec2 uShow;
uniform float uT;
uniform float uFl;
uniform float uDark;
uniform float uState;

vec3 fhWaveT(vec2 xy) {
  float a = atan(xy.x, xy.y);
  float q = fract((a / 6.2831853) + 1.125) * 4.0;
  vec3 cA = vec3(0.18, 0.62, 1.00), cB = vec3(0.24, 0.46, 1.00), cC = vec3(0.32, 0.34, 1.00), cD = vec3(0.42, 0.28, 1.00);
  if (q < 1.0) return mix(cA, cB, q);
  if (q < 2.0) return mix(cB, cC, q - 1.0);
  if (q < 3.0) return mix(cC, cD, q - 2.0);
  return mix(cD, cA, q - 3.0);
}

void main() {
  /* 頭部已有 2 萬面原版 GEOS[1/4/16].body 實體雕塑坐鎮，剔除重複的傘內小節點（vK > 2.5）讓主雕塑完全清晰 */
  if (vK > 2.5) discard;
  if (uShow.x < 0.5 && vLf > 0.5) discard;
  if (uShow.y < 0.5 && vLf > -0.5 && vLf < 0.5) discard;

  vec3 N = length(vN) > 1e-4 ? normalize(vN) : vec3(0.0, 0.0, 1.0);
  vec3 V = length(vV) > 1e-4 ? normalize(vV) : vec3(0.0, 0.0, 1.0);
  float ndv = abs(dot(N, V));
  if (dot(N, V) < 0.0) N = -N;
  float fr = 1.0 - ndv;

  vec3 L1 = normalize(vec3(0.38, 0.26, 0.88));
  vec3 L2 = normalize(vec3(-0.62, -0.34, 0.45));
  float wrap = 0.30 + 0.56 * max(dot(N, L1), 0.0) + 0.24 * max(dot(N, L2), 0.0);
  float spec = pow(max(dot(N, normalize(L1 + V)), 0.0), 40.0) * 0.60;

  vec3 safeTint = min(uTint.rgb, vec3(1.10, 1.14, 1.20));
  float darkMul = uDark > 0.5 ? 0.28 : 1.0;
  float fl = clamp(uFl, 0.0, 1.4) * (uState < 0.5 ? 1.0 : 0.0);
  float fade = vK < 0.5 ? mix(1.0, 0.62, clamp(vF, 0.0, 1.0)) : (vK < 1.5 ? mix(1.0, 0.78, clamp(vF, 0.0, 1.0)) : 1.0);

  vec3 col;
  if (vLf > 0.5) {
    /* 觸手每一節 N 上的 1/4/16 葉片環：實體瓷白冰藍＋波長韻彩（清楚可辨，不再一團透明霧） */
    vec3 qc = fhWaveT(vGp.xy);
    col = mix(qc * 0.68, vec3(0.88, 0.95, 1.0), clamp(wrap * 0.92, 0.0, 1.0));
    col += vec3(0.94, 0.98, 1.0) * (spec + pow(fr, 1.8) * 0.32 + fl * 0.55);
  } else if (vLf > -0.5) {
    /* 觸手每一節 N 的中央八面體：深鈷藍紫實感結晶 */
    col = mix(vec3(0.10, 0.18, 0.58), vec3(0.36, 0.50, 0.96), wrap);
    col += vec3(0.76, 0.88, 1.0) * (pow(fr, 1.7) * 0.52 + spec * 0.55);
  } else {
    /* 連結細絲（NK）：實感銀藍細莖 */
    col = mix(vec3(0.24, 0.44, 0.88), vec3(0.82, 0.92, 1.0), wrap * 0.75 + pow(fr, 1.5) * 0.45);
  }

  if (uState > 2.5) col *= 0.36;
  else if (uState > 1.5) col *= 0.62;
  else if (uState > 0.5) col *= 0.78;

  col *= safeTint * fade * darkMul;
  gl_FragColor = vec4(col, 1.0);
}`;

  try {
    return compile(VS_BODY, fs);
  } catch (e) {
    console.warn('FH tentacle shader compile failed:', e);
    return null;
  }
}

/* ---- 5. 雙壁實厚 8 溝 32 瓣玻璃燈籠傘著色器（具實感厚唇與水膜高光，同時保有清晰視窗露出內部實感 GEOS.body） ---- */
function fhBuildBellShader() {
  if (typeof COMMON !== 'string') return null;
  const vs = `precision highp float;
attribute vec3 aPos;
attribute vec3 aNor;
attribute vec4 aMeta;
attribute vec4 aCol;
uniform mat4 uVP;
uniform vec3 uEye;
${COMMON}
varying vec3 vN;
varying vec3 vV;
varying vec3 vW;
varying vec4 vM;
varying vec4 vC;
void main() {
  vec3 p = D(aPos);
  vec3 n = length(aNor) > 1e-5 ? normalize(aNor) : vec3(0.0, 0.0, 1.0);
  n.xy /= max(uSr, 0.55);
  n.z /= max(uSz, 0.55);
  vN = length(n) > 1e-5 ? normalize(n) : vec3(0.0, 0.0, 1.0);
  vV = normalize(uEye - p);
  vW = p;
  vM = aMeta;
  vC = aCol;
  gl_Position = uVP * vec4(p, 1.0);
}`;

  const fs = `precision highp float;
varying vec3 vN;
varying vec3 vV;
varying vec3 vW;
varying vec4 vM;
varying vec4 vC;
uniform vec4 uTint;
uniform float uT;
uniform float uC;
uniform float uFl;
uniform float uDark;
uniform float uPass;
uniform float uState;

void main() {
  vec3 N = length(vN) > 1e-4 ? normalize(vN) : vec3(0.0, 0.0, 1.0);
  vec3 V = length(vV) > 1e-4 ? normalize(vV) : vec3(0.0, 0.0, 1.0);
  float ndv = abs(dot(N, V));
  if (dot(N, V) < 0.0) N = -N;
  float fr = 1.0 - ndv;

  float u = vM.x, lip = vM.y;
  float thick = vC.r, accent = vC.g, flute = vC.b, maskA = vC.a;

  vec3 L1 = normalize(vec3(0.38, 0.24, 0.90));
  vec3 L2 = normalize(vec3(-0.62, -0.35, 0.45));
  float keyDiff = clamp(dot(N, L1) * 0.60 + 0.40, 0.0, 1.0);
  float spec1 = pow(max(dot(N, normalize(L1 + V)), 0.0), 56.0) * 0.78 + pow(max(dot(N, normalize(L1 + V)), 0.0), 14.0) * 0.16;
  float spec2 = pow(max(dot(N, normalize(L2 + V)), 0.0), 28.0) * 0.24;

  vec3 deepIndigo = vec3(0.04, 0.11, 0.38);
  vec3 royalBlue  = vec3(0.16, 0.40, 0.92);
  vec3 milkyIce   = vec3(0.74, 0.88, 1.00);
  vec3 pureWhite  = vec3(0.95, 0.99, 1.00);

  vec3 safeTint = min(uTint.rgb, vec3(1.08, 1.12, 1.18));
  float darkMul = uDark > 0.5 ? 0.30 : 1.0;
  float fl = clamp(uFl, 0.0, 1.4) * (uState < 0.5 ? 1.0 : 0.0);

  if (uPass < 0.5) {
    /* 傘頂正視保留通透深藍玻璃窗（看清楚裡面實體 GEOS.body），掠射側面與 32 瓣厚唇邊拉高實體厚度（不再過度透明） */
    float absorb = 1.0 - exp(-1.75 * (0.14 + thick * 0.52) / max(ndv, 0.24));
    vec3 col = mix(deepIndigo, royalBlue, absorb * 0.82);
    col *= (1.0 - 0.38 * flute);
    col = mix(col, milkyIce, thick * (0.48 + 0.32 * pow(fr, 1.1)) * (0.42 + 0.58 * keyDiff));
    col += milkyIce * accent * (0.16 + 0.36 * fl);
    /* 原絲水母無內部八面體，傘體稍微更溫潤可見 */
    float aBoost = uState > 0.5 && uState < 1.5 ? 0.14 : 0.0;
    float alpha = clamp((0.18 + absorb * 0.26 + lip * 0.48 + pow(fr, 1.55) * 0.44 + aBoost) * maskA, 0.12, 0.88);
    if (uState > 2.5) { col *= 0.38; alpha *= 0.55; }
    gl_FragColor = vec4(col * safeTint * darkMul * (0.94 + 0.16 * uC), alpha * min(uTint.a, 1.05));
  } else {
    float rimFr = pow(fr, 2.0);
    vec3 iri = mix(vec3(0.24, 0.62, 1.0), vec3(0.68, 0.80, 1.0), 0.5 + 0.5 * sin(ndv * 8.5 + u * 5.0 + uT * 0.28));
    vec3 glow = iri * rimFr * (0.28 + 0.18 * uC + 0.42 * fl) + pureWhite * (spec1 * 0.52 + spec2 * 0.18);
    glow += milkyIce * (accent * 0.18 + lip * 0.20) * (0.16 + 0.55 * fl);
    glow *= safeTint * min(uTint.a, 1.05) * darkMul * (uState > 0.5 ? 0.42 : 1.0);
    gl_FragColor = vec4(glow, 1.0);
  }
}`;

  try {
    return compile(vs, fs);
  } catch (e) {
    console.warn('FH bell shader compile failed:', e);
    return null;
  }
}

function fhInit() {
  if (FH.ready || typeof gl === 'undefined' || !gl || typeof C === 'undefined' || typeof GEOS === 'undefined') return;
  FH.bodyP = fhBuildBodyShader();
  FH.tentP = fhBuildTentacleShader();
  FH.bellP = fhBuildBellShader();
  if (!FH.bodyP || !FH.bellP) return;
  FH.bell = fhBuildBell();
  for (const n of [1, 4, 16]) FH.body[n] = fhUploadOriginalBody(n);
  FH.ready = true;
}

/* ---- 階段 A（硬體深度寫入）：畫出所有近中景水母的實體 GEOS[1/4/16].body 雕塑（設定圖八面體＋1/4/16 平行葉片環） ---- */
function fhDrawSolidBodies(visKids, VPM, tm) {
  if (!FH.ready || !FH.bodyP || !visKids.length) return;
  const o = FH.bodyP;
  gl.useProgram(o.p);
  gl.uniform1f(o.u.uT, tm);

  /* Pass 0：實體不透明寫入 24-bit 深度（徹底消除透明糊霧，前葉清楚遮擋後葉與八面體！） */
  gl.disable(gl.BLEND);
  gl.disable(gl.CULL_FACE);
  if (EX.depthOK) { gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); }
  gl.uniform1f(o.u.uPass, 0);

  for (let i = 0; i < visKids.length; i++) {
    const kd = visKids[i], c = kd.c, j = c.j;
    /* 原絲水母依設定「沒有葉片和八面體」，直接略過 */
    if (!j || j.st === 'primal') continue;
    const mesh = FH.body[c.n] || FH.body[1];
    if (!mesh) continue;

    const bp = exBellParams(c);
    const stCode = j.st === 'leaf' ? 0 : j.st === 'zero' ? 2 : 3;
    exMul4(VPM, exFillTm(kd, EX.tm), EX.mvp);
    gl.uniformMatrix4fv(o.u.uVP, false, EX.mvp);

    const R = kd.R, invS = 1 / kd.s;
    const ex = (EYEL[0] - kd.ox) * invS, ey = (EYEL[1] - kd.oy) * invS, ez = (EYEL[2] - kd.oz) * invS;
    gl.uniform3f(o.u.uEye, R[0] * ex + R[1] * ey + R[2] * ez, R[3] * ex + R[4] * ey + R[5] * ez, R[6] * ex + R[7] * ey + R[8] * ez);

    gl.uniform1f(o.u.uSr, bp.sr);
    gl.uniform1f(o.u.uSz, bp.sz);
    gl.uniform1f(o.u.uM, bp.m);
    gl.uniform1f(o.u.uP, bp.p);
    gl.uniform1f(o.u.uBob, bp.bob);
    gl.uniform1f(o.u.uC, Math.max(0, bp.cc));
    gl.uniform1f(o.u.uNL, c.n);
    gl.uniform1f(o.u.uState, stCode);

    setLook(o, j);
    const isDark = (j._exDark || 0) > 0.05;
    const rawFl = Math.max(j._exFl || 0, j.st === 'leaf' ? (j.fl || 0) * 0.65 : 0);
    const leafFl = isDark ? 0 : Math.max(j._exLeafFl || 0, rawFl * 0.65);
    const litLeaf = (j._exLeaf !== undefined && j._exLeaf !== null) ? j._exLeaf : -1;
    gl.uniform1f(o.u.uFl, isDark ? 0 : rawFl);
    gl.uniform1f(o.u.uLitLeaf, litLeaf);
    gl.uniform1f(o.u.uLeafFl, leafFl);
    gl.uniform1f(o.u.uDark, isDark ? 1 : 0);

    attr(o.a.aPos, mesh.v, 3);
    attr(o.a.aNor, mesh.n, 3);
    attr(o.a.aLeaf, mesh.l, 1);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.f);
    gl.drawElements(gl.TRIANGLES, mesh.cnt, gl.UNSIGNED_SHORT, 0);
    off(o);
  }

  /* Pass 1：逐葉光語言發光疊加（唯讀深度，讓被點亮的那一條葉片環發光外溢） */
  gl.depthMask(false);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  gl.uniform1f(o.u.uPass, 1);

  for (let i = 0; i < visKids.length && i < 12; i++) {
    const kd = visKids[i], c = kd.c, j = c.j;
    if (!j || j.st !== 'leaf') continue;
    const rawFl = Math.max(j._exFl || 0, (j.fl || 0) * 0.5);
    const leafFl = (j._exDark || 0) > 0.05 ? 0 : Math.max(j._exLeafFl || 0, rawFl * 0.5);
    if (leafFl < 0.05 && rawFl < 0.05) continue;
    const mesh = FH.body[c.n] || FH.body[1];
    if (!mesh) continue;

    const bp = exBellParams(c);
    exMul4(VPM, exFillTm(kd, EX.tm), EX.mvp);
    gl.uniformMatrix4fv(o.u.uVP, false, EX.mvp);
    const R = kd.R, invS = 1 / kd.s;
    const ex = (EYEL[0] - kd.ox) * invS, ey = (EYEL[1] - kd.oy) * invS, ez = (EYEL[2] - kd.oz) * invS;
    gl.uniform3f(o.u.uEye, R[0] * ex + R[1] * ey + R[2] * ez, R[3] * ex + R[4] * ey + R[5] * ez, R[6] * ex + R[7] * ey + R[8] * ez);

    gl.uniform1f(o.u.uSr, bp.sr); gl.uniform1f(o.u.uSz, bp.sz); gl.uniform1f(o.u.uM, bp.m); gl.uniform1f(o.u.uP, bp.p); gl.uniform1f(o.u.uBob, bp.bob);
    gl.uniform1f(o.u.uC, Math.max(0, bp.cc)); gl.uniform1f(o.u.uNL, c.n); gl.uniform1f(o.u.uState, 0);
    setLook(o, j);
    gl.uniform1f(o.u.uFl, rawFl);
    gl.uniform1f(o.u.uLitLeaf, (j._exLeaf !== undefined && j._exLeaf !== null) ? j._exLeaf : -1);
    gl.uniform1f(o.u.uLeafFl, leafFl);
    gl.uniform1f(o.u.uDark, 0);

    attr(o.a.aPos, mesh.v, 3);
    attr(o.a.aNor, mesh.n, 3);
    attr(o.a.aLeaf, mesh.l, 1);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.f);
    gl.drawElements(gl.TRIANGLES, mesh.cnt, gl.UNSIGNED_SHORT, 0);
    off(o);
  }
}

/* ---- 階段 B（硬體深度寫入）：畫出實感雕塑版觸手 N 單位與 NK 細絲（不再像透明鬼影） ---- */
function fhDrawSolidTentacles(visKids, VPM, tm) {
  if (!FH.ready || !FH.tentP || !visKids.length) return false;
  const o = FH.tentP;
  gl.useProgram(o.p);
  gl.disable(gl.BLEND);
  gl.disable(gl.CULL_FACE);
  if (EX.depthOK) { gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); }

  gl.uniform1f(o.u.uT, tm);
  gl.uniform1f(o.u.uNC, CH.length);
  gl.uniform1i(o.u.uJT, 0);
  if (o.u.uGK) gl.uniform1f(o.u.uGK, 1.0);

  const nk = EX.nk;
  for (let i = 0; i < visKids.length; i++) {
    const kd = visKids[i], c = kd.c, j = c.j;
    const fm = EX.mesh[c.n] || EX.mesh[1];
    const dk = kd.d / Math.max(c.k, 1);
    const m = (i < 3 && dk < 2800 && fm.full) ? fm.full : dk < 3200 ? fm.hi : dk < 5400 ? fm.mid : fm.lo;
    const stCode = j.st === 'leaf' ? 0 : j.st === 'primal' ? 1 : j.st === 'zero' ? 2 : 3;

    exMul4(VPM, exFillTm(kd, EX.tm), EX.mvp);
    gl.uniformMatrix4fv(o.u.uVP, false, EX.mvp);
    exBindKidUniforms(o, kd);
    gl.uniform1f(o.u.uState, stCode);
    gl.uniform1f(o.u.uDark, (j._exDark || 0) > 0.05 ? 1 : 0);

    for (let bi = 0; bi < 2; bi++) {
      const ib = bi === 0 ? I3 : I2;
      attr(o.a.aPos, m.v, 3); attr(o.a.aNor, m.n, 3);
      if (o.a.aU >= 0) gl.vertexAttrib1f(o.a.aU, -1e6);
      if (o.a.aLeaf >= 0) attr(o.a.aLeaf, m.l, 1);
      attr(o.a.iM0, ib.b, 4, 80, 0, 1); attr(o.a.iM1, ib.b, 4, 80, 16, 1);
      attr(o.a.iM2, ib.b, 4, 80, 32, 1); attr(o.a.iM3, ib.b, 4, 80, 48, 1);
      attr(o.a.iC,  ib.b, 4, 80, 64, 1);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.f);
      if (isGL2) gl.drawElementsInstanced(gl.TRIANGLES, m.cnt, gl.UNSIGNED_SHORT, 0, ib.n);
      else ext.drawElementsInstancedANGLE(gl.TRIANGLES, m.cnt, gl.UNSIGNED_SHORT, 0, ib.n);
      off(o);
    }
    const nkUse = (kd.d < 2600 && typeof NK !== 'undefined' && NK) ? NK : nk;
    attr(o.a.aPos, nkUse.v, 3); attr(o.a.aNor, nkUse.n, 3); attr(o.a.aU, nkUse.u, 1); attr(o.a.iC, nkUse.c, 4);
    identInst(o);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, nkUse.f);
    gl.drawElements(gl.TRIANGLES, nkUse.cnt, gl.UNSIGNED_INT, 0);
    off(o);
  }
  gl.depthMask(false);
  gl.enable(gl.BLEND);
  return true;
}

/* ---- 階段 C（半透明玻璃外罩）：畫出雙壁實厚 8 溝 32 瓣玻璃燈籠傘，包覆在實體 GEOS.body 外側 ---- */
function fhDrawHeroBell(kd, VPM, tm) {
  if (!FH.ready || !FH.bellP || !FH.bell || !kd || !kd.c || !kd.c.j) return false;
  const o = FH.bellP, c = kd.c, j = c.j;
  const bp = exBellParams(c);
  const stCode = j.st === 'leaf' ? 0 : j.st === 'primal' ? 1 : j.st === 'zero' ? 2 : 3;

  gl.useProgram(o.p);
  exMul4(VPM, exFillTm(kd, EX.tm), EX.mvp);
  gl.uniformMatrix4fv(o.u.uVP, false, EX.mvp);

  const R = kd.R, invS = 1 / kd.s;
  const ex = (EYEL[0] - kd.ox) * invS, ey = (EYEL[1] - kd.oy) * invS, ez = (EYEL[2] - kd.oz) * invS;
  gl.uniform3f(o.u.uEye, R[0] * ex + R[1] * ey + R[2] * ez, R[3] * ex + R[4] * ey + R[5] * ez, R[6] * ex + R[7] * ey + R[8] * ez);

  gl.uniform1f(o.u.uT, tm);
  gl.uniform1f(o.u.uSr, bp.sr);
  gl.uniform1f(o.u.uSz, bp.sz);
  gl.uniform1f(o.u.uM, bp.m);
  gl.uniform1f(o.u.uP, bp.p);
  gl.uniform1f(o.u.uBob, bp.bob);
  gl.uniform1f(o.u.uC, Math.max(0, bp.cc));
  gl.uniform1f(o.u.uState, stCode);

  setLook(o, j);
  const isDark = (j._exDark || 0) > 0.05;
  const rawFl = Math.max(j._exFl || 0, j.st === 'leaf' ? (j.fl || 0) * 0.65 : 0);
  gl.uniform1f(o.u.uFl, isDark ? 0 : rawFl);
  gl.uniform1f(o.u.uDark, isDark ? 1 : 0);

  for (let pass = 0; pass < 2; pass++) {
    gl.uniform1f(o.u.uPass, pass);
    gl.blendFunc(pass === 0 ? gl.SRC_ALPHA : gl.ONE, pass === 0 ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE);
    attr(o.a.aPos, FH.bell.p, 3);
    attr(o.a.aNor, FH.bell.n, 3);
    attr(o.a.aMeta, FH.bell.m, 4);
    attr(o.a.aCol, FH.bell.c, 4);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, FH.bell.f);
    if (pass === 0) {
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.FRONT);
      gl.drawElements(gl.TRIANGLES, FH.bell.cnt, FH.bell.idxType, 0);
      gl.cullFace(gl.BACK);
      gl.drawElements(gl.TRIANGLES, FH.bell.cnt, FH.bell.idxType, 0);
      gl.disable(gl.CULL_FACE);
    } else {
      gl.disable(gl.CULL_FACE);
      gl.drawElements(gl.TRIANGLES, FH.bell.cnt, FH.bell.idxType, 0);
    }
    off(o);
  }
  return true;
}
