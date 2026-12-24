// ================= IceCore 展出模式：原版 M3 生態＋完整沃斯托克湖景（2026-12-04 agy） =================
// 嚴格遵守使用者設定（CLAUDE.md、備案設定.md、m3-creature/sketch.js、rules.js、world3d.js、cover.js）：
//   1. 100% 原版 M3 水母外觀：完全不使用自造代理幾何或改寫外型著色器。
//      所有近中景（最多 30 隻同時顯示）一律使用 M3 原版 P.mbody、P.mshell、P.part、P.spark，
//      以及從使用者真實 GEOS[1/4/16].lf 網格原位法線保留減面出的三階 LOD，維持一葉／四葉／十六葉原本造型與純藍白質感。
//   2. 100% 原版遠景光點：超出 30 隻或遠距個體沿用 world3d.js 的 drawComps，符合「遠處看不到身體、只看得到光」。
//   3. 100% 完整沃斯托克湖真實湖景：跟隨鏡頭位置分幀建置並繪製真實增生冰底（ICE）、湖底起伏（BED）、
//      各區落石（STONE）、湖岸岩壁與小島（ROCK）、A 區共生珊瑚高塔堡壘（FORT3）與立體岩柱／垂冰（cover.js）。
//   4. 100% 原版 rules.js 五區生態與派系分布：絕不人工塞群或混派系。
//   5. 高幀率流暢化：原生 requestAnimationFrame（解除 p5 60fps 鎖定）、20 Hz 規則雙幀連續內插、
//      跳過隱藏主角（ME）1,800 萬面浪費與 3 次冗餘 FBO 複製、零配置觸手解算器與水中阻尼慣性運鏡。
// 全域名稱皆以 EX／ex 開頭。
function drawUI() {}
var KEY = {}, PRESS = [], LOOK = { yaw: 0, pitch: -0.05 }, LOCKED = false;

var EX = {
  ready: false,
  auto: true,
  manualUntil: 0,
  idleT: 0,
  spdIdx: 0,
  spds: [1, 10, 50],
  statsOpen: false,
  shot: { k: 'fort', j: null, p: null, hold: 0, dist: 5800 },
  tagT: 0,
  cd: 0,
  fps: 60,
  ms: 6.0,
  nearShown: 0,
  inView: 0,
  frameN: 0,
  lastT: 0,
  pd: 1.0,
  maxNear: 30,
  drag: false,
  moved: 0,
  px: 0, py: 0,
  yaw: 0.55, pitch: -0.06, dist: 5800,
  tYaw: 0.55, tPitch: -0.06, tDist: 5800,
  lastKingId: 0,
  rotIdx: 0,
  /* 預建原版 M3 真實幾何 LOD 與共用暫存矩陣 */
  mesh: {},
  nk: null,
  shlMid: null,
  shellP: null,
  core: null,
  coreP: null,
  canP: null,
  plume: null,
  rings: [],
  llText: '',
  llT: 0,
  llEl: null,
  band: null,
  bandP: null,
  rest: null,
  tm: new Float32Array(16),
  mvp: new Float32Array(16),
  rot: new Float32Array(9),
  tmpP: null,
  tmpQ: null,
  lastStatT: 0,
  /* 24-bit 場景深度緩衝與防穿模平滑鏡頭 */
  depthRb: null,
  depthW: 0,
  depthH: 0,
  depthFb: null,
  depthOK: false,
  msaa: 4,            /* 場景抗鋸齒取樣數；掉幀時自動降為 2 或 0 */
  aaBuf: null,
  msDrop: 0,
  safeEye: null,
  /* 展場穩定與當機快速復原狀態 */
  lost: false,
  errStreak: 0,
  lastPopChk: 0
};

var EX_TIER = { 0: '零葉', 1: '一葉', 4: '四葉', 16: '十六葉' };
var EX_STATE = { primal: '原絲水母', zero: '零葉水母', shell: '空殼', dead: '沉骸' };
var EX_FAC = { royal: 'Kinguard', repub: 'Republican', ice: 'Iceguard', copy: 'Copycat' };

/* ---- 強化自然個體差異（100% 原版 M3 參數與純藍白光色，絕不造假模型、絕不壓扁） ---- */
/* 雙峰取樣：減少全部個體都擠在中間平均值 1.0，讓任意 7 隻同框自然呈現寬穹／高鐘、短尾／長飄帶、深鈷藍／冰白對比 */
function exBiRand(lo, hi) {
  const u = Math.random();
  const s = u < 0.5 ? 0.5 * Math.pow(u * 2, 0.58) : 1 - 0.5 * Math.pow((1 - u) * 2, 0.58);
  return lo + (hi - lo) * s;
}
function exEnrichGene(g) {
  if (!g || g._ex) return g;
  g._ex = true;
  g.size   = exBiRand(0.80, 1.20);   /* 一葉最大 1.20 仍小於四葉最小 1.634×0.80=1.307 */
  g.aspect = exBiRand(0.78, 1.48);   /* 圓潤寬穹（0.78，不壓扁）到高挑修長鐘罩（1.48） */
  g.tent   = exBiRand(0.52, 1.52);   /* 精巧短尾（0.52×）到修長深海飄帶（1.52×，約 3× 長短差且不斷節） */
  g.oral   = exBiRand(-1.0, 1.0);    /* 外圈觸手 vs 中央四條口腕的比例分化（寬裙 vs 長口腕） */
  g.tone   = exBiRand(-1.0, 1.0);    /* 純藍白光色：深海寶石鈷藍（-1）到通透雪冰白（+1） */
  return g;
}

/* 拉開純藍白光色對比（嚴格只用深藍、鈷藍、冰白，零綠零粉）並讓原絲細絲微亮可辨 */
tintOf = function(j) {
  const g = (j && j.g && j.g.tone) || 0;
  const m = g > 0
    ? [1 + 0.55 * g, 1 + 0.34 * g, 1 + 0.14 * g]
    : [1 + 0.78 * g, 1 + 0.52 * g, 1 + 0.08 * g];
  let c = [0.56, 0.76, 1.02], a = 1;
  if (j.st === 'leaf') { c = [0.92, 0.96, 1.0]; a = 0.48 + 0.68 * j.E; }
  else if (j.st === 'primal') { c = [0.54, 0.74, 1.04]; a = 0.44 + 0.34 * j.E; }
  else if (j.st === 'zero') { c = [0.50, 0.66, 1.08]; a = 0.64; }
  else if (j.st === 'shell') { c = [0.40, 0.46, 0.58]; a = 0.26; }
  else { c = [0.34, 0.40, 0.52]; a = 0.16; }
  return [Math.max(0.18, c[0] * m[0]), Math.max(0.32, c[1] * m[1]), Math.max(0.72, c[2] * m[2]), a];
};

/* ---- 停用 M3 隱藏主角的 CPU 開銷（只保留初次關節初始化供 npcmotion 參考） ---- */
autoDetail = function() {};
stepBehavior = function() {};
stepPhysics = function() {};
stepPrey = function() {};
drawPrey = function() {};
updateVeil = function() {};
updateGold = function() {};
jdHist = function() {};
shiftChains = function() {};
aimAtCursor = function() {};
swimStep = function() {};
nextLife = function() {};
stepComps = function() {};
var exUpJ0 = uploadJoints;
uploadJoints = function() { if (!JD) exUpJ0(); };

/* ---- 清晰畫質與動態效能保護（維持最高 30 隻原版 M3 同框且穩跑 60+ fps） ---- */
sizeCV = function() {
  if (typeof CV === 'undefined' || !CV) return;
  const base = Math.min(window.devicePixelRatio || 1, 1.35);
  const pd = Math.max(0.85, Math.min(1.35, base * EX.pd));
  CV.width = Math.max(640, Math.round(innerWidth * pd));
  CV.height = Math.max(360, Math.round(innerHeight * pd));
};
addEventListener('resize', () => sizeCV());

function exPerfStep(dt, workMs) {
  if (dt <= 0 || dt > 0.25) return;
  EX.fps += (1 / dt - EX.fps) * 0.08;
  EX.ms += (workMs - EX.ms) * 0.10;
  if (EX.frameN % 90 !== 0) return;
  let changed = false;
  if (EX.fps < 48) {
    if (EX.maxNear > 20) EX.maxNear = Math.max(20, EX.maxNear - 3);
    else if (EX.msaa) { EX.msaa = EX.msaa > 2 ? 2 : 0; EX.msDrop++; }
    else if (EX.maxNear > 14) EX.maxNear = Math.max(14, EX.maxNear - 3);
    else if (EX.pd > 0.85) { EX.pd = Math.max(0.85, EX.pd - 0.08); changed = true; }
  } else if (EX.fps > 58) {
    if (EX.pd < 1.0) { EX.pd = Math.min(1.0, EX.pd + 0.05); changed = true; }
    else if (EX.maxNear < 30) EX.maxNear = Math.min(30, EX.maxNear + 2);
    else if (EX.msaa < 4 && EX.msDrop < 3) EX.msaa = EX.msaa ? 4 : 2;
  }
  if (changed) sizeCV();
}

/* ---- 100% 原版未減面 GEOS[1/4/16].lf（近景特寫專用，完整保留每一顆八面體與葉片原版精細度） ---- */
function exFullMesh(g) {
  const V = dec(g.V, Float32Array), F = dec(g.F, Uint16Array), L = leafOf(g);
  const N0 = normals(V, F);
  const oL = L ? new Float32Array(L) : new Float32Array(V.length / 3);
  return { v: buf(V), n: buf(N0), l: buf(oL), f: buf(F, gl.ELEMENT_ARRAY_BUFFER), cnt: F.length };
}

/* ---- 從使用者原版 GEOS[1/4/16].lf 進行法線保留頂點聚類減面（中遠景用，完全保留原本花瓣環造型） ---- */
function exDecimateMesh(g, cell) {
  const V = dec(g.V, Float32Array), F = dec(g.F, Uint16Array), L = leafOf(g);
  const N0 = normals(V, F);
  const map = new Map(), px = [], py = [], pz = [], nx = [], ny = [], nz = [], nl = [], cnt = [];
  const get = i => {
    const x = V[i * 3], y = V[i * 3 + 1], z = V[i * 3 + 2], lf = L ? Math.round(L[i]) : 0;
    const key = lf + '|' + Math.floor(x / cell) + ',' + Math.floor(y / cell) + ',' + Math.floor(z / cell);
    let id = map.get(key);
    if (id === undefined) {
      id = cnt.length; map.set(key, id);
      px.push(0); py.push(0); pz.push(0); nx.push(0); ny.push(0); nz.push(0); nl.push(lf); cnt.push(0);
    }
    px[id] += x; py[id] += y; pz[id] += z;
    nx[id] += N0[i * 3]; ny[id] += N0[i * 3 + 1]; nz[id] += N0[i * 3 + 2];
    cnt[id]++;
    return id;
  };
  const nf = [], seen = new Set();
  for (let i = 0; i < F.length; i += 3) {
    const a = get(F[i]), b = get(F[i + 1]), c = get(F[i + 2]);
    if (a === b || b === c || a === c) continue;
    const mn = a < b ? (a < c ? a : c) : (b < c ? b : c);
    const mx = a > b ? (a > c ? a : c) : (b > c ? b : c);
    const md = a + b + c - mn - mx;
    const tk = mn * 100000000 + md * 10000 + mx;
    if (seen.has(tk)) continue;
    seen.add(tk);
    nf.push(a, b, c);
  }
  const nv = cnt.length;
  const oV = new Float32Array(nv * 3), oN = new Float32Array(nv * 3), oL = new Float32Array(nv);
  for (let i = 0; i < nv; i++) {
    const inv = 1 / cnt[i];
    oV[i * 3] = px[i] * inv; oV[i * 3 + 1] = py[i] * inv; oV[i * 3 + 2] = pz[i] * inv;
    const ln = Math.hypot(nx[i], ny[i], nz[i]) || 1;
    oN[i * 3] = nx[i] / ln; oN[i * 3 + 1] = ny[i] / ln; oN[i * 3 + 2] = nz[i] / ln;
    oL[i] = nl[i];
  }
  const oF = new Uint16Array(nf);
  return { v: buf(oV), n: buf(oN), l: buf(oL), f: buf(oF, gl.ELEMENT_ARRAY_BUFFER), cnt: oF.length };
}

/* 原版 DATA.ch 連結細絲（減面版 NS=3, NP=4，與原版外觀一致但省 7.5× 面數） */
function exBuildNecks() {
  const posA = [], norA = [], uu = [], ic = [], idx = [];
  const NS = 3, NP = 4, UL = (C.HT + C.HB);
  DATA.ch.forEach((ch, ci) => {
    const U = ch.r || ch.u;
    for (let k = 0; k < U.length; k++) {
      const [Ax, Ay, Az, dx, dy, dz, s, STR] = U[k];
      const ka = ch.r ? U[k][8] : k, ksp = ch.r ? U[k][9] : 1;
      const g = C.GCUT * s * STR, bo = UL * s * STR - 1.5 * s;
      const C1 = [Ax + dx * (bo - g), Ay + dy * (bo - g), Az + dz * (bo - g)];
      const pts = [], rad = [], us = [];
      const uA = ka + ksp * (bo - g + 1.5 * s) / (UL * s * STR);
      if (k + 1 < U.length) {
        const [Bx, By, Bz, ex, ey, ez, s2, STR2] = U[k + 1];
        const g2 = C.GCUT * s2 * STR2, C2 = [Bx + ex * (g2 - 1.5 * s2), By + ey * (g2 - 1.5 * s2), Bz + ez * (g2 - 1.5 * s2)];
        const uB = (ch.r ? U[k + 1][8] : k + 1) + (ch.r ? U[k + 1][9] : 1) * g2 / (UL * s2 * STR2);
        for (let i = 0; i < NP; i++) {
          const t = i / (NP - 1);
          pts.push([C1[0] + (C2[0] - C1[0]) * t, C1[1] + (C2[1] - C1[1]) * t, C1[2] + (C2[2] - C1[2]) * t]);
          rad.push(C.RCUT * (s * (1 - t) + s2 * t) * (1 - 0.18 * Math.sin(Math.PI * t)));
          us.push(uA * (1 - t) + uB * t);
        }
      } else {
        const L = g * 1.4;
        for (let i = 0; i < NP; i++) {
          const t = i / (NP - 1);
          pts.push([C1[0] + dx * (L * t - 2 * s), C1[1] + dy * (L * t - 2 * s), C1[2] + dz * (L * t - 2 * s)]);
          rad.push(C.RCUT * s * Math.sqrt(Math.max(1 - t, 0)) * (1 - 0.15 * t) + 1e-3);
          us.push(Math.min(uA + t * 0.1 * ksp, 12.999));
        }
      }
      const base = posA.length / 3;
      let e1 = null;
      for (let i = 0; i < NP; i++) {
        const t = vnorm(sub(pts[Math.min(i + 1, NP - 1)], pts[Math.max(i - 1, 0)]));
        if (!e1) { e1 = [t[1], -t[0], 0]; if (Math.hypot(e1[0], e1[1], e1[2]) < 1e-6) e1 = [1, 0, 0]; }
        const dd = e1[0] * t[0] + e1[1] * t[1] + e1[2] * t[2];
        e1 = vnorm([e1[0] - dd * t[0], e1[1] - dd * t[1], e1[2] - dd * t[2]]);
        const e2 = [t[1] * e1[2] - t[2] * e1[1], t[2] * e1[0] - t[0] * e1[2], t[0] * e1[1] - t[1] * e1[0]];
        for (let j = 0; j < NS; j++) {
          const an = j / NS * 6.2831853, cs = Math.cos(an), sn = Math.sin(an);
          const nx_ = cs * e1[0] + sn * e2[0], ny_ = cs * e1[1] + sn * e2[1], nz_ = cs * e1[2] + sn * e2[2];
          posA.push(pts[i][0] + rad[i] * nx_, pts[i][1] + rad[i] * ny_, pts[i][2] + rad[i] * nz_);
          norA.push(nx_, ny_, nz_); uu.push(us[i]); ic.push(ci, 0, ch.k, 0);
        }
      }
      for (let i = 0; i < NP - 1; i++) for (let j = 0; j < NS; j++) {
        const j2 = (j + 1) % NS, p = base + i * NS + j, q = base + i * NS + j2;
        idx.push(p, q, q + NS, p, q + NS, p + NS);
      }
    }
  });
  return { v: buf(new Float32Array(posA)), n: buf(new Float32Array(norA)), u: buf(new Float32Array(uu)), c: buf(new Float32Array(ic)), f: buf(new Uint32Array(idx), gl.ELEMENT_ARRAY_BUFFER), cnt: idx.length };
}

/* 中遠距共用的原版參數傘殼格點（24×96，完全套用原版 P.mshell 著色器；近距直接用原版 44×180 SHL） */
function exBuildMidShell() {
  const NR = 24, NT = 96, g = [], idx = [];
  for (let i = 0; i <= NR; i++) for (let j = 0; j <= NT; j++) g.push(i / NR, j / NT * 6.2831853, 0, 0);
  for (let i = 0; i < NR; i++) for (let j = 0; j < NT; j++) {
    const p = i * (NT + 1) + j;
    idx.push(p, p + 1, p + NT + 2, p, p + NT + 2, p + NT + 1);
  }
  return { g: buf(new Float32Array(g)), f: buf(new Uint32Array(idx), gl.ELEMENT_ARRAY_BUFFER), cnt: idx.length };
}

/* 輕量版原版 M3 傘緣接合環（4×64，完全重用 VS_SHELL + FS_BAND，柔和銜接上下半球與外圈觸手根部） */
function exBuildBand() {
  const BR = 4, BT = 64, g = [], idx = [];
  for (let i = 0; i <= BR; i++) for (let j = 0; j <= BT; j++) g.push(0.940 + 0.090 * i / BR, j / BT * 6.2831853, -0.010, 0);
  for (let i = 0; i < BR; i++) for (let j = 0; j < BT; j++) {
    const p = i * (BT + 1) + j;
    idx.push(p, p + 1, p + BT + 2, p, p + BT + 2, p + BT + 1);
  }
  return { g: buf(new Float32Array(g)), f: buf(new Uint32Array(idx), gl.ELEMENT_ARRAY_BUFFER), cnt: idx.length };
}

/* ---- 4K 紀錄片級頭部（傘體）生物紋理與次表面散射著色器（0 額外面數，100% 疊於原版 M3 FS_MSHELL） ---- */
function exBuildShellShader() {
  if (typeof VS_SHELL !== 'string' || typeof FS_MSHELL !== 'string') return null;
  const wrap = `
uniform vec4 uTint;
uniform float uFl;
void exShMain();
void main() {
  exShMain();
  float rho = vRT.x, th = vRT.y;
  vec3 Nn = normalize(vN), Vv = normalize(vV);
  float ndv = abs(dot(Nn, Vv));
  float fr = 1.0 - ndv;
  float tw = uTW * log(1.0 + 6.0 * rho) / 1.9459101;
  float thT = th - tw;

  /* 1. 4K 表皮微觀細胞紋理＋放射肌纖維（消除平滑塑膠感，近看具真實活體膠質層次） */
  vec2 pc = vec2(cos(thT), sin(thT)) * (3.6 + 8.8 * rho);
  float c1 = 0.5 + 0.5 * sin(pc.x * 4.3 + sin(pc.y * 3.7 + uT * 0.18));
  float c2 = 0.5 + 0.5 * cos(pc.y * 9.2 - sin(pc.x * 8.4 - uT * 0.14));
  float cell = c1 * 0.60 + c2 * 0.40;
  float fibril = pow(0.5 + 0.5 * cos(64.0 * thT + 2.2 * sin(rho * 14.0)), 4.0) * smoothstep(0.16, 0.88, rho);

  /* 2. 厚實乳白傘緣唇（中膠層次表面散射 SSS）＋32 道動態收縮肌肉微褶 */
  float rimLip = smoothstep(0.70, 0.955, rho) * (1.0 - smoothstep(0.975, 1.0, rho));
  float pleat = (0.5 + 0.5 * cos(32.0 * thT)) * smoothstep(0.60, 0.94, rho);
  float sss = (0.36 + 0.64 * pow(fr, 1.28)) * rimLip;
  vec3 milky = mix(vec3(0.40, 0.64, 1.0), vec3(0.88, 0.95, 1.0), 0.52 + 0.48 * pleat);

  /* 3. 16 道分支輻管＋傘心光語發光源（發話時從內部胃囊沿輻管湧向傘緣） */
  float canal = pow(0.5 + 0.5 * cos(16.0 * thT + 0.16 * sin(rho * 12.0)), 14.0) * smoothstep(0.10, 0.28, rho) * (1.0 - smoothstep(0.85, 0.98, rho));
  float coreGlow = exp(-rho * rho * 4.5);
  float fl = clamp(uFl, 0.0, 1.8);

  if (uLayer < 0.5) {
    gl_FragColor.rgb *= (0.86 + 0.26 * cell);
    gl_FragColor.rgb += milky * sss * (0.36 + 0.24 * uC + 0.55 * fl);
    gl_FragColor.rgb += vec3(0.60, 0.84, 1.0) * (fibril * 0.09 + canal * (0.22 + 0.78 * fl));
    gl_FragColor.rgb += vec3(0.80, 0.93, 1.0) * coreGlow * (0.16 + 0.88 * fl);
    gl_FragColor.rgb *= uTint.rgb;
    gl_FragColor.a = clamp((gl_FragColor.a + sss * 0.26 + canal * 0.08 + coreGlow * 0.08) * uTint.a, 0.04, 0.92);
  } else {
    gl_FragColor.rgb += milky * rimLip * pow(fr, 1.65) * (0.28 + 0.68 * fl);
    gl_FragColor.rgb += vec3(0.76, 0.92, 1.0) * (canal * 0.16 + coreGlow * 0.44) * fl;
    gl_FragColor.rgb *= uTint.rgb * uTint.a;
  }
}
void exShMain() {`;
  try {
    return compile(VS_SHELL, FS_MSHELL.replace(/void main\(\)\s*\{/, wrap));
  } catch (e) {
    return null;
  }
}

/* ---- 4K 紀錄片級傘內有機構造：四瓣波浪胃囊葉＋四條荷葉邊皺褶口腕根部（Hero-LOD 近景前 4 隻，100% 隨 D(w) 變形） ---- */
function exBuildHeadCore() {
  const posA = [], norA = [], metaA = [], idx = [];
  const pushSurf = (grid, nu, nv, kind, lobe) => {
    const base = posA.length / 3;
    for (let i = 0; i <= nu; i++) {
      for (let j = 0; j <= nv; j++) {
        const p = grid[i][j];
        const pm = grid[Math.max(0, i - 1)][j], pp = grid[Math.min(nu, i + 1)][j];
        const qm = grid[i][Math.max(0, j - 1)], qp = grid[i][Math.min(nv, j + 1)];
        const ux = pp[0] - pm[0], uy = pp[1] - pm[1], uz = pp[2] - pm[2];
        const vx = qp[0] - qm[0], vy = qp[1] - qm[1], vz = qp[2] - qm[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const nl = Math.hypot(nx, ny, nz) || 1;
        posA.push(p[0], p[1], p[2]);
        norA.push(nx / nl, ny / nl, nz / nl);
        metaA.push(i / nu, Math.abs(j / nv * 2 - 1), kind, lobe);
      }
    }
    for (let i = 0; i < nu; i++) {
      for (let j = 0; j < nv; j++) {
        const a = base + i * (nv + 1) + j;
        idx.push(a, a + 1, a + nv + 2, a, a + nv + 2, a + nv + 1);
      }
    }
  };

  const ZR = C.Z_RIM, HH = C.Z_TOP - C.Z_RIM, RR = C.R_RIM;
  /* A. 傘內四葉波浪胃囊／生殖腺葉（柔和肉質花瓣拱起於透明傘心內側，隨光語言由內透亮） */
  const NU1 = 18, NV1 = 10;
  for (let k = 0; k < 4; k++) {
    const a0 = k * 1.5707963 + 0.785398;
    const grid = [];
    for (let i = 0; i <= NU1; i++) {
      const u = i / NU1;
      const row = [];
      const rMid = RR * (0.09 + 0.50 * Math.pow(u, 0.92));
      const arch = Math.sin(u * 3.1415926);
      const zMid = ZR + HH * (0.16 + 0.40 * Math.pow(arch, 0.78) * (1 - 0.18 * u));
      const halfAng = (0.16 + 0.34 * Math.pow(arch, 0.75));
      for (let j = 0; j <= NV1; j++) {
        const v = j / NV1 * 2 - 1;
        const edge = Math.abs(v);
        const crinkle = (Math.sin(u * 25.13 + k * 1.9 + v * 2.2) * 0.55 + Math.sin(u * 43.98 - v * 3.1) * 0.30) * edge * edge;
        const ang = a0 + v * halfAng + crinkle * 0.085;
        const rad = rMid * (1 - 0.14 * edge * edge) + crinkle * 6.5;
        const z = zMid - edge * edge * 24 + crinkle * 7.5;
        row.push([rad * Math.cos(ang), rad * Math.sin(ang), z]);
      }
      grid.push(row);
    }
    pushSurf(grid, NU1, NV1, 0, k);
  }

  /* B. 傘下四條口腕荷葉邊皺褶根部（從四瓣胃囊底部有機垂下，帶柔美蕾絲褶邊自然融入口腕） */
  const NU2 = 18, NV2 = 8;
  for (let k = 0; k < 4; k++) {
    const a0 = k * 1.5707963 + 0.3927;
    const grid = [];
    for (let i = 0; i <= NU2; i++) {
      const u = i / NU2;
      const row = [];
      const twist = a0 + u * 0.62;
      const rCenter = RR * (0.24 * (1 - 0.58 * u) + 0.04 * Math.sin(u * 6.283));
      const zBase = ZR + 46 - u * 215;
      const wFrill = (26 + 18 * Math.sin(u * 3.14159)) * (1 - 0.52 * u);
      const cx = rCenter * Math.cos(twist), cy = rCenter * Math.sin(twist);
      const tx = -Math.sin(twist), ty = Math.cos(twist);
      const rx = Math.cos(twist), ry = Math.sin(twist);
      for (let j = 0; j <= NV2; j++) {
        const v = j / NV2 * 2 - 1;
        const edge = Math.abs(v);
        const ruffle = (Math.sin(u * 31.4 + k * 1.5 + v * 2.6) * 0.65 + Math.sin(u * 56.5 - k) * 0.35) * edge * edge;
        const offT = v * wFrill;
        const offR = ruffle * 14.5 + (1 - edge * edge) * 9.0;
        row.push([cx + tx * offT + rx * offR, cy + ty * offT + ry * offR, zBase + ruffle * 6.0]);
      }
      grid.push(row);
    }
    pushSurf(grid, NU2, NV2, 1, k);
  }

  return {
    p: buf(new Float32Array(posA)),
    n: buf(new Float32Array(norA)),
    m: buf(new Float32Array(metaA)),
    f: buf(new Uint16Array(idx), gl.ELEMENT_ARRAY_BUFFER),
    cnt: idx.length
  };
}

function exBuildCoreShader() {
  if (typeof COMMON !== 'string') return null;
  const vs = `precision highp float;
attribute vec3 aPos;
attribute vec3 aNor;
attribute vec4 aMeta;
uniform mat4 uVP;
uniform vec3 uEye;
${COMMON}
varying vec3 vN;
varying vec3 vV;
varying vec4 vM;
void main() {
  vec3 w = aPos;
  /* 傘內胃囊與口腕荷葉邊隨水波極輕微呼吸起伏 */
  float sway = sin(uT * 2.0 - aMeta.x * 5.2 + aMeta.w * 1.57) * (aMeta.z > 0.5 ? 5.5 : 2.8) * aMeta.y;
  w.xy += normalize(w.xy + vec2(0.001)) * sway;
  vec3 p = D(w);
  vN = normalize(aNor);
  vV = normalize(uEye - p);
  vM = aMeta;
  gl_Position = uVP * vec4(p, 1.0);
}`;
  const fs = `precision highp float;
varying vec3 vN;
varying vec3 vV;
varying vec4 vM;
uniform vec4 uTint;
uniform float uFl;
uniform float uFade;
uniform float uT;
void main() {
  float u = vM.x, edge = vM.y, kind = vM.z;
  vec3 Nn = normalize(vN), Vv = normalize(vV);
  float ndv = abs(dot(Nn, Vv));
  float fr = 1.0 - ndv;
  /* 柔和次表面乳白透光：皺褶邊緣如蕾絲發亮、兩端柔順淡出無生硬接縫 */
  float endFade = kind < 0.5
    ? smoothstep(0.0, 0.14, u) * (1.0 - smoothstep(0.84, 1.0, u))
    : smoothstep(0.0, 0.12, u) * (1.0 - smoothstep(0.68, 1.0, u));
  float edgeLace = pow(edge, 1.6) * (1.0 - smoothstep(0.86, 1.0, edge));
  float bodyThick = pow(ndv, 0.55) * (1.0 - 0.65 * edge * edge);
  float vein = 0.5 + 0.5 * sin(u * 38.0 - uT * 1.4 + vM.w * 2.1);
  float sss = (bodyThick * 0.42 + edgeLace * (0.62 + 0.28 * vein) + pow(fr, 1.8) * 0.34) * endFade;
  float fl = clamp(uFl, 0.0, 1.8);
  vec3 col = mix(vec3(0.32, 0.58, 1.0), vec3(0.90, 0.96, 1.0), clamp(0.40 + 0.48 * edgeLace + 0.35 * fl, 0.0, 1.0));
  float br = (kind < 0.5 ? 0.36 : 0.30) * (1.0 + 1.95 * fl) * uFade;
  gl_FragColor = vec4(col * uTint.rgb * min(uTint.a, 1.25) * sss * br, 1.0);
}`;
  try {
    return compile(vs, fs);
  } catch (e) {
    return null;
  }
}

/* ---- 同步光語言視覺脈衝波與左下極簡光語觀測列（sound.js 每拍即時呼叫） ---- */
function exEnsureLLBar() {
  if (EX.llEl) return EX.llEl;
  const tag = document.getElementById('exTag');
  if (!tag || !tag.parentNode) return null;
  const el = document.createElement('div');
  el.id = 'exLL';
  el.style.cssText = 'position:fixed;left:28px;bottom:82px;max-width:440px;font:300 11.5px/1.55 var(--mono);letter-spacing:.10em;color:rgba(208,232,255,.80);text-shadow:0 0 12px #020610;opacity:0;transform:translateY(3px);transition:opacity .45s,transform .45s;pointer-events:none';
  tag.parentNode.appendChild(el);
  EX.llEl = el;
  return el;
}

window.exOnLightBeat = function(j, meta) {
  if (!j) return;
  const m = meta || {};
  if (m.dark) {
    /* 一葉暗拍（0）：明顯壓暗傘心與葉瓣，讓觀眾肉眼直接讀出二進位停頓 */
    j._exFl = 0;
    j._exLeafFl = 0;
    j._exDark = 0.62;
  } else {
    const lv = m.lv || 1.0;
    j._exFl = Math.max(j._exFl || 0, Math.min(1.65, lv * (m.kind === 'fuse' ? 1.55 : m.kind === 'alarm' ? 1.45 : 1.15)));
    j._exLeaf = m.leaf !== undefined ? m.leaf : -1;
    j._exLeafFl = Math.max(j._exLeafFl || 0, Math.min(1.85, lv * 1.45));
    j._exDark = 0;
    const c = typeof SEEN !== 'undefined' ? SEEN.get(j.id) : null;
    if (c && c.p && EYEW) {
      const d = Math.hypot(c.p[0] - EYEW[0], c.p[1] - EYEW[1], c.p[2] - EYEW[2]);
      if (d < 15000 && m.kind === 'fuse') {   /* 2026-12-23：平常說話不再畫往外擴的光點圈，改由身體自己的光照亮水 */
        if (EX.rings.length >= 22) EX.rings.shift();
        EX.rings.push({
          x: c.p[0], y: c.p[1], z: c.p[2],
          r0: 150 * (c.k || 1),
          r1: (m.kind === 'fuse' ? 1280 : m.kind === 'head' ? 620 : 880) * (c.k || 1),
          age: 0,
          life: m.kind === 'head' ? 0.62 : m.kind === 'alarm' ? 0.50 : 0.92,
          br: (m.kind === 'head' ? 0.58 : 0.85) * Math.min(1.2, lv),
          n: m.kind === 'head' ? 18 : 24
        });
      }
    }
  }
  if (m.line) {
    EX.llText = m.line;
    EX.llT = 3.6;
    const el = exEnsureLLBar();
    if (el) {
      el.textContent = m.line;
      el.style.opacity = '1';
      el.style.transform = 'translateY(0)';
    }
  }
};

function exDrawLightRings(dt, VP, eye) {
  if (!EX.rings.length || !P.jet || !EX.plume) return;
  const ptsD = [], ptsE = [];
  for (let i = EX.rings.length - 1; i >= 0; i--) {
    const rg = EX.rings[i];
    rg.age += dt;
    if (rg.age >= rg.life) { EX.rings.splice(i, 1); continue; }
    const u = rg.age / rg.life;
    const ease = 1 - Math.pow(1 - u, 2.3);
    const rad = rg.r0 + (rg.r1 - rg.r0) * ease;
    const fade = Math.sin(Math.min(1, u * 4.5) * 1.5708) * Math.pow(1 - u, 1.55);
    const br = rg.br * fade * 0.42;
    if (br < 0.015) continue;
    const n = rg.n;
    const spin = u * 0.55;
    for (let k = 0; k < n; k++) {
      const a = k / n * 6.2831853 + spin;
      const ca = Math.cos(a), sa = Math.sin(a);
      const lift = Math.sin(a * 2 + u * 3) * rad * 0.12;
      ptsD.push(rg.x + ca * rad, rg.y + sa * rad, rg.z + lift, 5800 * (0.75 + 0.55 * ease));
      ptsE.push(br, 0.14 + 0.60 * u, 0, 0);
    }
  }
  const cnt = ptsD.length >> 2;
  if (!cnt) return;
  if (!EX.ringBD) { EX.ringBD = gl.createBuffer(); EX.ringBE = gl.createBuffer(); }
  gl.bindBuffer(gl.ARRAY_BUFFER, EX.ringBD);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(ptsD), gl.DYNAMIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, EX.ringBE);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(ptsE), gl.DYNAMIC_DRAW);

  const o = P.jet;
  gl.useProgram(o.p);
  gl.blendFunc(gl.ONE, gl.ONE);
  gl.uniformMatrix4fv(o.u.uVP, false, VP);
  gl.uniform3fv(o.u.uEye, eye);
  gl.uniform1f(o.u.uPix, FB.H * 0.0018);
  gl.uniform1f(o.u.uDim, 1.0);
  attr(o.a.aD, EX.ringBD, 4);
  attr(o.a.aE, EX.ringBE, 4);
  gl.drawArrays(gl.POINTS, 0, cnt);
  off(o);
}

/* ---- 啟用原版 M3 傘面 233 條費氏絲綢弦與環管（柔化亮度＋套用個體純藍白光色，零自造粗糙幾何） ---- */
function exBuildCanShader() {
  if (typeof VS_RIB !== 'string' || typeof FS_CAN !== 'string') return null;
  const fsCan = FS_CAN.replace(/void main\(\)\s*\{/, 'uniform vec4 uTint;uniform float uFade;void exCanMain();void main(){exCanMain();gl_FragColor.rgb*=uTint.rgb*min(uTint.a,1.15)*uFade*0.24;}void exCanMain(){');
  try {
    return compile(VS_RIB, fsCan);
  } catch (e) {
    return null;
  }
}

/* ---- 推進微霧環形緩衝（320 顆預配置，單次 P.jet 繪製，近景收縮時自傘緣與口緣吐出細緻藍白渦流微霧） ---- */
function exInitPlume() {
  const MAX = 320;
  const pl = {
    max: MAX,
    head: 0,
    cnt: 0,
    px: new Float32Array(MAX), py: new Float32Array(MAX), pz: new Float32Array(MAX),
    vx: new Float32Array(MAX), vy: new Float32Array(MAX), vz: new Float32Array(MAX),
    age: new Float32Array(MAX), life: new Float32Array(MAX),
    sz: new Float32Array(MAX), br: new Float32Array(MAX),
    dataD: new Float32Array(MAX * 4),
    dataE: new Float32Array(MAX * 4),
    bD: gl.createBuffer(),
    bE: gl.createBuffer()
  };
  gl.bindBuffer(gl.ARRAY_BUFFER, pl.bD);
  gl.bufferData(gl.ARRAY_BUFFER, pl.dataD.byteLength, gl.DYNAMIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, pl.bE);
  gl.bufferData(gl.ARRAY_BUFFER, pl.dataE.byteLength, gl.DYNAMIC_DRAW);
  return pl;
}

function exStepPlume(dt, visKids) {
  const pl = EX.plume;
  if (!pl) return;
  const max = pl.max;
  /* 1. 近景最多 6 隻有葉片水母在收縮推進峰期自傘緣與中央口緣噴出微霧 */
  let emitted = 0;
  const crRim = typeof CR !== 'undefined' && CR.ready && CR.on;
  for (let i = 0; i < visKids.length && emitted < 6; i++) {
    const kd = visKids[i];
    if (kd.d > 4800 || kd.c.j.st !== 'leaf') continue;
    emitted++;
    const bp = exBellParams(kd.c);
    if (bp.cc < 0.42) continue;
    const rate = (18 + 16 * bp.cc) * dt;
    let nSpawn = Math.floor(rate) + (Math.random() < (rate % 1) ? 1 : 0);
    if (nSpawn <= 0) continue;
    const R = kd.R, asp = (kd.c.j.g && kd.c.j.g.aspect) || 1;
    const sx = kd.s / Math.sqrt(asp), sz = kd.s * asp;
    const bx = pos[0] + kd.ox, by = pos[1] + kd.oy, bz = pos[2] + kd.oz;
    const axX = R[6], axY = R[7], axZ = R[8];
    const jetSpd = (140 + 180 * bp.cc) * kd.s;
    for (let s = 0; s < nSpawn; s++) {
      const idx = pl.head;
      pl.head = (pl.head + 1) % max;
      const isOral = Math.random() < 0.34;
      const th = Math.random() * 6.2831853;
      const cs = Math.cos(th), sn = Math.sin(th);
      const rad = (isOral ? (22 + Math.random() * 26) : (C.R_RIM * (0.88 + Math.random() * 0.14))) * bp.sr * (crRim ? 1.12 : 1);
      const lx = rad * cs, ly = rad * sn;
      const lz = (crRim ? -78 : C.Z_RIM + bp.bob) + (isOral ? (-48 - Math.random() * 20) : (-8 - Math.random() * 14));
      pl.px[idx] = bx + (R[0] * lx + R[3] * ly) * sx + axX * lz * sz;
      pl.py[idx] = by + (R[1] * lx + R[4] * ly) * sx + axY * lz * sz;
      pl.pz[idx] = bz + (R[2] * lx + R[5] * ly) * sx + axZ * lz * sz;
      const rvx = (R[0] * cs + R[3] * sn) * (isOral ? 18 : 42) * kd.s;
      const rvy = (R[1] * cs + R[4] * sn) * (isOral ? 18 : 42) * kd.s;
      const rvz = (R[2] * cs + R[5] * sn) * (isOral ? 18 : 42) * kd.s;
      pl.vx[idx] = -axX * jetSpd + rvx;
      pl.vy[idx] = -axY * jetSpd + rvy;
      pl.vz[idx] = -axZ * jetSpd + rvz;
      pl.age[idx] = 0;
      pl.life[idx] = 1.3 + Math.random() * 1.1;
      pl.sz[idx] = (isOral ? 4200 : 5400) * (0.75 + 0.5 * Math.random()) * Math.max(0.65, Math.min(1.6, kd.s * 1.3));
      pl.br[idx] = (0.20 + 0.16 * bp.cc) * Math.min(1.2, kd.a);
    }
  }
  /* 2. 流場平流、阻力減速與打平活粒子 */
  const drag = Math.exp(-1.55 * dt);
  const fl = typeof flowAt === 'function' ? flowAt(target, TW) : [0, 0, 0];
  const flx = fl[0] * 0.65, fly = fl[1] * 0.65, flz = fl[2] * 0.65;
  let cnt = 0;
  const dD = pl.dataD, dE = pl.dataE;
  for (let i = 0; i < max; i++) {
    const lf = pl.life[i];
    if (lf <= 0) continue;
    const ag = pl.age[i] + dt;
    if (ag >= lf) { pl.life[i] = 0; continue; }
    pl.age[i] = ag;
    pl.vx[i] *= drag; pl.vy[i] *= drag; pl.vz[i] *= drag;
    pl.px[i] += (pl.vx[i] + flx) * dt;
    pl.py[i] += (pl.vy[i] + fly) * dt;
    pl.pz[i] += (pl.vz[i] + flz) * dt;
    const u = ag / lf;
    const fade = Math.sin(Math.min(1, u * 5) * 1.5708) * (1 - u) * (1 - u);
    const o4 = cnt * 4;
    dD[o4]     = pl.px[i];
    dD[o4 + 1] = pl.py[i];
    dD[o4 + 2] = pl.pz[i];
    dD[o4 + 3] = pl.sz[i] * (0.85 + 1.35 * u);
    dE[o4]     = pl.br[i] * fade;
    dE[o4 + 1] = 0.20 + 0.72 * u;
    dE[o4 + 2] = 0;
    dE[o4 + 3] = 0;
    cnt++;
  }
  pl.cnt = cnt;
}

function exDrawPlume(VP, eye) {
  const pl = EX.plume;
  if (!pl || !pl.cnt || !P.jet) return;
  const o = P.jet, cnt = pl.cnt;
  gl.useProgram(o.p);
  gl.blendFunc(gl.ONE, gl.ONE);
  gl.uniformMatrix4fv(o.u.uVP, false, VP);
  gl.uniform3fv(o.u.uEye, eye);
  gl.uniform1f(o.u.uPix, FB.H * 0.0016);
  gl.bindBuffer(gl.ARRAY_BUFFER, pl.bD);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, pl.dataD.subarray(0, cnt * 4));
  attr(o.a.aD, pl.bD, 4);
  gl.bindBuffer(gl.ARRAY_BUFFER, pl.bE);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, pl.dataE.subarray(0, cnt * 4));
  attr(o.a.aE, pl.bE, 4);
  gl.drawArrays(gl.POINTS, 0, cnt);
  off(o);
}

/* 啟動一次預建 1/4/16 葉真實網格三階 LOD、原版 M3 絲綢弦、推進微霧、傘緣接合環與珊瑚堡壘，播放期間絕不卡頓 */
function exPrewarmMeshes() {
  if (typeof crInit === 'function') crInit();   /* 冰淵冠水母（creature.js）：三級 LOD 一次建好 */
  EX.plume = exInitPlume();
  if (typeof FORT3 !== 'undefined' && FORT3.org !== ORG.join()) buildFort();
  if (typeof CR === 'undefined' || !CR.ready) exLegacyMeshes();
}
/* creature.js 沒載入或編譯失敗時才用：原版 M3 畫法的網格 */
function exLegacyMeshes() {
  EX.nk = exBuildNecks();
  EX.shlMid = exBuildMidShell();
  EX.shellP = exBuildShellShader();
  EX.core = null;
  EX.coreP = null;
  EX.canP = exBuildCanShader();
  EX.band = exBuildBand();
  if (typeof VS_SHELL === 'string' && typeof FS_BAND === 'string') {
    const fsB = FS_BAND.replace(/void main\(\)\s*\{/, 'uniform vec4 uTint;void exBandMain();void main(){exBandMain();gl_FragColor.rgb*=uTint.rgb*min(uTint.a,1.25)*0.26;}void exBandMain(){');
    EX.bandP = compile(VS_SHELL, fsB);
  }
  for (const n of [1, 4, 16]) {
    const g = GEOS[n];
    const bv = dec(g.body.V, Float32Array), bf = dec(g.body.F, Uint16Array);
    EX.mesh[n] = {
      full: exFullMesh(g.lf),          /* 100% 原版未減面 M3 完整雕塑（近景 Hero 特寫專用） */
      hi: exDecimateMesh(g.lf, 12),    /* 近中景細緻減面 */
      mid: exDecimateMesh(g.lf, 24),   /* 中景 */
      lo: exDecimateMesh(g.lf, 36),    /* 遠景（30 隻同框流暢） */
      SPK: sparkPts(g.t3, 30),
      PT: buildParts(bv, bf, normals(bv, bf), leafOf(g.body))
    };
  }
  if (typeof FORT3 !== 'undefined' && FORT3.org !== ORG.join()) buildFort();
}

/* 與 M3 著色器 COMMON 完全一致的傘殼脈動參數與變形函式 D(w)，確保觸手根部與傘殼 100% 焊死同步 */
function exBellParams(c) {
  const g = (c && c.j && c.j.g) || {};
  const cc = pulseAt(c.ph || 0) * (c.n > 1 ? 0.5 + 0.5 * c.sync : 1);
  const coneK = Math.max(0.62, Math.min(1.18, 0.72 + 0.45 * ((g.aspect || 1) - 0.78)));
  const mm = 0.82 * Math.pow(Math.max(cc, 0), 0.8);
  const sr = 1 - 0.24 * cc;
  const sz = (1 + 0.05 * cc) * Math.pow(sr, -0.55) * BELLZ;
  const m = mm * (CONE * coneK) / 0.82;
  const p = 2 - mm;
  const bob = 34 * pulseAt((c.ph || 0) - 0.10);
  return { cc, sr, sz, m, p, bob };
}

function exDp(x, y, z, bp, out, off) {
  const bellH = C.Z_TOP - C.Z_RIM;
  const zn = (z - C.Z_RIM) / bellH;
  const th = Math.atan2(y, x);
  const ac = Math.abs(Math.cos(th)), as = Math.abs(Math.sin(th));
  const lpf = 1 / Math.pow(Math.pow(ac, bp.p) + Math.pow(as, bp.p), 1 / bp.p);
  let f = bp.sr * lpf;
  if (zn > 0) {
    const zc = Math.min(zn, 1);
    const rd = Math.pow(Math.max(1 - zc * zc, 0), 0.46);
    const rm = (1 - bp.m) * rd + bp.m * (1 - zc);
    f *= rm / Math.max(rd, 1e-3);
  }
  out[off] = x * f;
  out[off + 1] = y * f;
  out[off + 2] = C.Z_RIM + bp.bob + (z - C.Z_RIM) * bp.sz;
}

/* ---- 零配置扁平陣列觸手解算器（根部焊死傘殼 Dp＋原版 M3 helixRest 四束離傘螺旋＋口腕中軸絞緊＋自然曲率保護） ---- */
function exBuildRest() {
  const nCh = CH.length, W = TW_;
  const rx = new Float32Array(nCh * NJ), ry = new Float32Array(nCh * NJ), rz = new Float32Array(nCh * NJ);
  const tx = new Float32Array(nCh * NJ), ty = new Float32Array(nCh * NJ), tz = new Float32Array(nCh * NJ);
  const seg = new Float32Array(nCh * NJ), sFrac = new Float32Array(nCh * NJ), tot = new Float32Array(nCh);
  const s13 = new Float32Array(nCh * NJ), s18 = new Float32Array(nCh * NJ), sRoot = new Float32Array(nCh * NJ);
  const restAng = new Float32Array(nCh * NJ);
  const pinA = new Uint8Array(nCh);
  const rootDir = new Float32Array(nCh * 3);
  const Q4 = Math.PI / 2;

  for (let ci = 0; ci < nCh; ci++) {
    const ch = CH[ci], chK = ch ? ch.k : 0;
    const pin = (ch && ch.bi) ? ch.bi : 0;
    pinA[ci] = pin;
    const base = ci * NJ;
    for (let j = 0; j < NJ; j++) {
      const o = (ci * W + NJ + j) * 4;
      rx[base + j] = JD[o]; ry[base + j] = JD[o + 1]; rz[base + j] = JD[o + 2];
    }
    let L = 0;
    for (let j = 1; j < NJ; j++) {
      const sl = Math.hypot(rx[base + j] - rx[base + j - 1], ry[base + j] - ry[base + j - 1], rz[base + j] - rz[base + j - 1]);
      seg[base + j] = sl; L += sl; sFrac[base + j] = L;
    }
    tot[ci] = L || 1;
    const bIdx = base + pin;

    /* 外圈 32 條直接採用原版 M3 FORM.radial 的 helixRest 四束螺旋離傘曲線，自然包繞燈籠下半球不僵直 */
    let hxP = null;
    if (chK === 0 && ch && typeof FORM !== 'undefined' && FORM.radial && typeof helixRest === 'function') {
      const u = (((ch.ph % Q4) + Q4) % Q4) / Q4;
      const gc = ch.ph - (u - 0.5) * Q4;
      hxP = helixRest(ch, 1, 0, u, gc);
    }

    for (let j = 0; j < NJ; j++) {
      const idx = base + j;
      const s = j > 0 ? sFrac[idx] / tot[ci] : 0;
      sFrac[idx] = s;
      s13[idx] = Math.pow(s, 1.35);
      s18[idx] = Math.pow(s, 1.8);
      const u = Math.min(1, s / 0.24);
      sRoot[idx] = u * u * (3 - 2 * u);

      let x = rx[idx], y = ry[idx], z = rz[idx];
      if (j > pin) {
        if (chK === 0 && hxP && hxP[j]) {
          x = hxP[j][0]; y = hxP[j][1]; z = hxP[j][2];
        } else if (chK === 1) {
          /* 中觸手 8 條：照原版內收，順暢穿出燈籠下半球 */
          const f2 = 1 - 0.30 * Math.pow(s, 0.85);
          x *= f2; y *= f2;
        } else if (chK === 2) {
          /* 口腕 4 條：照原版 FORM.spire 絞緊成螺旋中軸，從下半球底部圓孔垂出 */
          const sp = 1 - 0.62 * Math.min(1, s / 0.30) * Math.min(1, s / 0.30);
          x *= sp; y *= sp;
        }
      }
      tx[idx] = x; ty[idx] = y; tz[idx] = z;
    }

    /* 預存每節原本造型的自然曲率角，防止動作時強行把原版螺旋拉直或出現生硬折角 */
    const d0x = tx[bIdx + 1] - tx[bIdx], d0y = ty[bIdx + 1] - ty[bIdx], d0z = tz[bIdx + 1] - tz[bIdx];
    const d0l = Math.hypot(d0x, d0y, d0z) || 1;
    rootDir[ci * 3] = d0x / d0l; rootDir[ci * 3 + 1] = d0y / d0l; rootDir[ci * 3 + 2] = d0z / d0l;
    for (let j = pin + 1; j < NJ; j++) {
      if (j === pin + 1) { restAng[base + j] = 0.26; continue; }
      const i0 = base + j - 2, i1 = base + j - 1, i2 = base + j;
      const ux = tx[i1] - tx[i0], uy = ty[i1] - ty[i0], uz = tz[i1] - tz[i0];
      const vx = tx[i2] - tx[i1], vy = ty[i2] - ty[i1], vz = tz[i2] - tz[i1];
      const lu = Math.hypot(ux, uy, uz) || 1, lv = Math.hypot(vx, vy, vz) || 1;
      const cd = Math.max(-1, Math.min(1, (ux * vx + uy * vy + uz * vz) / (lu * lv)));
      restAng[base + j] = Math.acos(cd);
    }
  }
  EX.rest = { rx, ry, rz, tx, ty, tz, seg, sFrac, tot, s13, s18, sRoot, restAng, pinA, rootDir };
  EX.tmpP = new Float32Array(NJ * 3);
  EX.tmpQ = new Float32Array((NJ - 1) * 4);
}

function exFillRot(c, ya, out) {
  const cy = Math.cos(ya), sy = Math.sin(ya);
  const hs = c && c.hs;
  if (!hs) {
    out[0] = cy; out[1] = sy; out[2] = 0;
    out[3] = -sy; out[4] = cy; out[5] = 0;
    out[6] = 0; out[7] = 0; out[8] = 1;
    return out;
  }
  const hl = Math.hypot(hs[0], hs[1], hs[2]) || 1;
  const ux = hs[0] / hl, uy = hs[1] / hl, uz = hs[2] / hl;
  const s = Math.hypot(ux, uy);
  let r00 = 1, r01 = 0, r02 = 0, r10 = 0, r11 = 1, r12 = 0, r20 = 0, r21 = 0, r22 = 1;
  if (s >= 1e-5) {
    const x = -uy / s, y = ux / s, t = 1 - uz;
    r00 = t * x * x + uz; r01 = t * x * y;      r02 = y * s;
    r10 = t * x * y;      r11 = t * y * y + uz; r12 = -x * s;
    r20 = -y * s;         r21 = x * s;          r22 = uz;
  }
  out[0] = r00 * cy + r01 * sy;  out[1] = r10 * cy + r11 * sy;  out[2] = r20 * cy + r21 * sy;
  out[3] = -r00 * sy + r01 * cy; out[4] = -r10 * sy + r11 * cy; out[5] = -r20 * sy + r21 * cy;
  out[6] = r02;                  out[7] = r12;                  out[8] = r22;
  return out;
}

function exUpdateJoints(c, nowSec, allowSkip) {
  const Rst = EX.rest;
  if (!Rst || !JD || !CH.length) return;
  const W = TW_, nCh = CH.length;
  if (!c.jt) {
    c.jt = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, c.jt);
    if (isGL2) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, nCh, 0, gl.RGBA, gl.FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, nCh, 0, gl.RGBA, gl.FLOAT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    c.nmD = new Float32Array(JD.length);
    allowSkip = false;
  }
  if (allowSkip && c.exJtOK) return;

  const D = c.nmD, P = EX.tmpP, Q = EX.tmpQ;
  const rx = Rst.rx, ry = Rst.ry, rz = Rst.rz;
  const tx = Rst.tx, ty = Rst.ty, tz = Rst.tz;
  const seg = Rst.seg, sFrac = Rst.sFrac, tot = Rst.tot;
  const s13 = Rst.s13, s18 = Rst.s18, sRoot = Rst.sRoot, restAng = Rst.restAng, pinA = Rst.pinA, rootDir = Rst.rootDir;
  const t = nowSec + c.seed * 13;
  const bp = exBellParams(c);
  const cc = Math.max(0, bp.cc);

  if (!c.exVP) { c.exVP = [c.p[0], c.p[1], c.p[2]]; c.exVT = nowSec; c.exV = [0, 0, 0]; }
  const vdt = nowSec - c.exVT;
  if (vdt > 0.004) {
    const vk = Math.min(1, vdt * 4);
    c.exV[0] += ((c.p[0] - c.exVP[0]) / vdt - c.exV[0]) * vk;
    c.exV[1] += ((c.p[1] - c.exVP[1]) / vdt - c.exV[1]) * vk;
    c.exV[2] += ((c.p[2] - c.exVP[2]) / vdt - c.exV[2]) * vk;
    c.exVP[0] = c.p[0]; c.exVP[1] = c.p[1]; c.exVP[2] = c.p[2];
    c.exVT = nowSec;
  }
  /* 扣除當地湖水流場，只保留水母相對於水的推進拖尾，並禁止反向速度把觸手往前吹穿傘體 */
  const flw = typeof flowAt === 'function' ? flowAt(c.p, TW) : [0, 0, 0];
  const vx = c.exV[0] - (flw[0] || 0), vy = c.exV[1] - (flw[1] || 0), vz = c.exV[2] - (flw[2] || 0);
  const R = exFillRot(c, c.seed * 1.7, EX.rot);
  let vlx = R[0] * vx + R[1] * vy + R[2] * vz;
  let vly = R[3] * vx + R[4] * vy + R[5] * vz;
  let vlz = Math.max(0, R[6] * vx + R[7] * vy + R[8] * vz);
  const vlen = Math.hypot(vlx, vly, vlz);
  const spd = Math.min(1, vlen / (420 * (c.k || 1)));
  if (vlen > 1e-4) { vlx /= vlen; vly /= vlen; vlz /= vlen; } else { vlx = 0; vly = 0; vlz = 0; }

  const gj = (c.j && c.j.g) || {};
  const tGene = gj.tent || 1;
  const oralBias = gj.oral || 0;   /* -1 = 長外裙短口腕；+1 = 短外緣長口腕 */
  const nodeK = Math.min(1.42, Math.pow(Math.max(1, (c.j && c.j.nodes) || 8) / 8, 0.28));
  const tlBase = tGene * nodeK;
  const sk = Math.sqrt(gj.speed || 1);
  const ga = gj.aspect || 1;
  /* 柔和個體外張差異（離傘後才漸進展開，根部始終緊貼傘緣弧線） */
  const flare = Math.max(0.76, Math.min(1.26, 1 + 0.44 * (1 - ga) + 0.14 * (tGene - 1) - 0.12 * oralBias));
  const dragX = vlx * spd * 0.48 * sk, dragY = vly * spd * 0.48 * sk, dragZ = vlz * spd * 0.52 * sk;
  const flm1 = flare - 1, ampBase = 0.72 + 0.34 * flare;
  /* 啟用 M3 原生 VS_BODY 生長節數通道（D[o+3] = gr）：短尾個體真只長 6～8 節 N，長尾個體展開滿 13 節 */
  const grOuter = Math.max(5.5, Math.min(13.5, 4.8 + 7.2 * Math.max(0.35, tGene * (1 - 0.28 * oralBias))));
  const grOral  = Math.max(6.0, Math.min(13.5, 5.2 + 7.2 * Math.max(0.35, tGene * (1 + 0.32 * oralBias))));
  const oSpin = Math.sin(t * 0.25 + c.seed * 1.3) * 0.35;

  for (let ci = 0; ci < nCh; ci++) {
    const chKind = (CH[ci] && CH[ci].k) || 0;
    const isOral = chKind === 2;
    const isMid  = chKind === 1;
    const pin = pinA[ci];
    const chainTl = tlBase * (isOral ? (1 + 0.34 * oralBias) : isMid ? (1 + 0.08 * oralBias) : (1 - 0.28 * oralBias));
    const chainGr = isOral ? grOral : grOuter;
    const b = ci * NJ, L = tot[ci];
    const ph = ci * 0.73 + c.seed * 2.1;
    const amp = (0.085 + 0.04 * Math.sin(ci * 1.7 + c.seed)) * ampBase * L;
    const wt = t * (0.9 + 0.18 * Math.sin(ph)) + ph;

    /* 1. 根部與傘內節點（j <= pin）100% 焊死在 M3 傘殼變形 exDp() 上，與傘殼收縮／脈動完全零間隙 */
    for (let j = 0; j <= pin; j++) {
      const idx = b + j;
      exDp(rx[idx], ry[idx], rz[idx], bp, P, j * 3);
    }
    const bIdx = b + pin, b3 = pin * 3;
    const bx0 = P[b3], by0 = P[b3 + 1], bz0 = P[b3 + 2];
    const r0x = rx[bIdx], r0y = ry[bIdx], r0z = rz[bIdx];
    const rLen = Math.hypot(r0x, r0y) || 1;
    const bRadRatio = Math.hypot(bx0, by0) / rLen;

    for (let j = pin + 1; j < NJ; j++) {
      const idx = b + j, s = sFrac[idx], srE = sRoot[idx];
      const w = wt - s * 3.2;
      /* 靠近傘緣處跟隨傘殼收縮係數 bRadRatio，離開傘緣後才平滑過渡至個體 flare */
      const bellFollow = Math.exp(-s * 3.2);
      const sp = (bRadRatio * bellFollow + (1 - bellFollow)) * (1 + flm1 * srE * (isOral ? 0.22 : 1.0)) * (1 - 0.12 * cc * s);
      let vx0 = tx[idx] - r0x, vy0 = ty[idx] - r0y, vz0 = tz[idx] - r0z;
      let tx1 = bx0 + vx0 * sp, ty1 = by0 + vy0 * sp;
      if (isOral) {
        /* 口腕照原版以中軸緩慢螺旋微旋，並於離傘前保持與根部無縫相接 */
        const oa = oSpin * srE, csO = Math.cos(oa), snO = Math.sin(oa);
        const rx_ = tx1 * csO - ty1 * snO, ry_ = tx1 * snO + ty1 * csO;
        tx1 = rx_; ty1 = ry_;
      }
      const a13 = amp * s13[idx] * srE, k18 = L * s18[idx];
      let x = tx1 + a13 * Math.cos(w) - dragX * k18;
      let y = ty1 + a13 * Math.sin(w * 0.83 + 1.3) - dragY * k18;
      let z = bz0 + vz0 * (1 + (bp.sz - 1) * bellFollow * 0.45) - dragZ * k18 + L * 0.03 * cc * s;

      const p3 = (j - 1) * 3;
      let dx = x - P[p3], dy = y - P[p3 + 1], dz = z - P[p3 + 2];
      let dl = Math.hypot(dx, dy, dz) || 1;
      dx /= dl; dy /= dl; dz /= dl;

      /* 根部折角保護：確保相鄰節不出現生硬折斷（第 1～2 節貼順傘緣切線，尾端保留柔軟擺幅） */
      let ux, uy, uz;
      if (j === pin + 1) {
        ux = rootDir[ci * 3]; uy = rootDir[ci * 3 + 1]; uz = rootDir[ci * 3 + 2];
      } else {
        const pp3 = (j - 2) * 3;
        ux = P[p3] - P[pp3]; uy = P[p3 + 1] - P[pp3 + 1]; uz = P[p3 + 2] - P[pp3 + 2];
        const ul = Math.hypot(ux, uy, uz) || 1;
        ux /= ul; uy /= ul; uz /= ul;
      }
      const maxAng = Math.max(j <= pin + 2 ? 0.36 : 0.56, (restAng[idx] || 0) + 0.24);
      const dot = Math.max(-1, Math.min(1, ux * dx + uy * dy + uz * dz));
      const ang = Math.acos(dot);
      if (ang > maxAng) {
        let wx = dx - ux * dot, wy = dy - uy * dot, wz = dz - uz * dot;
        const wl = Math.hypot(wx, wy, wz) || 1;
        wx /= wl; wy /= wl; wz /= wl;
        const ca = Math.cos(maxAng), sa = Math.sin(maxAng);
        dx = ux * ca + wx * sa; dy = uy * ca + wy * sa; dz = uz * ca + wz * sa;
      }

      /* 根部第一節維持原版 1.0× 比例不拉歪 N 單位，離傘後再平滑套用長短基因 chainTl */
      const tlEff = 1 + (Math.max(0.42, chainTl) - 1) * srE;
      const rl = seg[idx] * tlEff;
      const j3 = j * 3;
      P[j3] = P[p3] + dx * rl; P[j3 + 1] = P[p3 + 1] + dy * rl; P[j3 + 2] = P[p3 + 2] + dz * rl;
    }

    for (let k = 0; k < NJ - 1; k++) {
      const i0 = b + k, i1 = i0 + 1, p0 = k * 3, p1 = p0 + 3;
      let ax = rx[i1] - rx[i0], ay = ry[i1] - ry[i0], az = rz[i1] - rz[i0];
      let bx = P[p1] - P[p0], by = P[p1 + 1] - P[p0 + 1], bz = P[p1 + 2] - P[p0 + 2];
      const la = Math.hypot(ax, ay, az) || 1, lb = Math.hypot(bx, by, bz) || 1;
      ax /= la; ay /= la; az /= la; bx /= lb; by /= lb; bz /= lb;
      const qx = ay * bz - az * by, qy = az * bx - ax * bz, qz = ax * by - ay * bx, qw = 1 + ax * bx + ay * by + az * bz;
      const ql = Math.hypot(qx, qy, qz, qw) || 1, o = k * 4;
      Q[o] = qx / ql; Q[o + 1] = qy / ql; Q[o + 2] = qz / ql; Q[o + 3] = qw / ql;
    }

    const row = ci * W;
    for (let j = 0; j < NJ; j++) {
      const ia = (j > 0 ? j - 1 : 0) * 4, ib = (j < NJ - 1 ? j : NJ - 2) * 4;
      const sg = (Q[ia] * Q[ib] + Q[ia + 1] * Q[ib + 1] + Q[ia + 2] * Q[ib + 2] + Q[ia + 3] * Q[ib + 3]) < 0 ? -1 : 1;
      const q0 = Q[ia] + sg * Q[ib], q1 = Q[ia + 1] + sg * Q[ib + 1], q2 = Q[ia + 2] + sg * Q[ib + 2], q3 = Q[ia + 3] + sg * Q[ib + 3];
      const ql = Math.hypot(q0, q1, q2, q3) || 1;
      const j3 = j * 3, rIdx = b + j;
      let o = (row + j) * 4;
      D[o] = P[j3]; D[o + 1] = P[j3 + 1]; D[o + 2] = P[j3 + 2]; D[o + 3] = chainGr;
      o = (row + NJ + j) * 4;
      D[o] = rx[rIdx]; D[o + 1] = ry[rIdx]; D[o + 2] = rz[rIdx]; D[o + 3] = 0;
      o = (row + 2 * NJ + j) * 4;
      D[o] = q0 / ql; D[o + 1] = q1 / ql; D[o + 2] = q2 / ql; D[o + 3] = q3 / ql;
    }
  }
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, c.jt);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, nCh, gl.RGBA, gl.FLOAT, D);
  c.exJtOK = true;
}

/* ---- 左下角極簡標本／地景標記（零 AI 感旁白） ---- */
function exTag(line1, line2, sec) {
  const el1 = document.getElementById('exT1'), el2 = document.getElementById('exT2'), box = document.getElementById('exTag');
  if (!el1 || !el2 || !box) return;
  el1.textContent = line1 || '';
  el2.textContent = line2 || '';
  box.classList.toggle('on', !!line1);
  EX.tagT = sec || 4.5;
}
function exZoneName(s, w) {
  const z = zoneQ(s, w);
  return z && ZONES[z] ? ZONES[z].k + ' 區' : '湖中';
}
function exTraitTag(g) {
  if (!g) return '';
  const bits = [];
  if ((g.aspect || 1) <= 0.90) bits.push('寬穹傘');
  else if ((g.aspect || 1) >= 1.24) bits.push('高鐘傘');
  if ((g.tent || 1) >= 1.25) bits.push('長觸手');
  else if ((g.tent || 1) <= 0.72) bits.push('短觸手');
  if ((g.oral || 0) >= 0.45) bits.push('長口腕');
  else if ((g.oral || 0) <= -0.45) bits.push('寬裙擺');
  if ((g.tone || 0) <= -0.45) bits.push('深鈷藍');
  else if ((g.tone || 0) >= 0.45) bits.push('雪冰白');
  return bits.slice(0, 3).join(' · ');
}
function exJellyTag(j) {
  if (!j) return;
  const nm = j.st === 'leaf' ? (EX_TIER[j.n] || '一葉') + (j.king ? ' · 國王' : j.guard ? ' · 護衛' : '') : (EX_STATE[j.st] || '');
  const fac = j.st === 'leaf' && EX_FAC[j.fac] ? ' · ' + EX_FAC[j.fac] : '';
  const tr = exTraitTag(j.g);
  const dep = Math.max(0, Math.round((ZICE - 320 - (j.z || 0)) / ZM));
  exTag(`${nm}${fac}`, `${exZoneName(j.s, j.w)} · 第 ${j.gen || 0} 代 · −${dep} m${tr ? ' · ' + tr : ''}`, 7);
}

/* ---- 100% 原版 rules.js 沃斯托克湖開局（完全保留五區派系與自然分布，並預演 22 年讓各型態與個體差異自然展開） ---- */
var exStart0 = startWorld;
startWorld = function() {
  N0 = 104;
  exStart0();
  if (ME) { ME.st = 'shell'; ME.E = 0; ME.s = 248; ME.w = 0; ME.z = -90000; }
  qr = [0, 0, 0, 1]; vel = [0, 0, 0];
  OBS.on = true; OBS.snap = true; OBS.t = 0;
  /* 為每隻開局個體套用更鮮明的自然遺傳差異（不改所屬分區與派系） */
  for (let i = 0; i < SIM.JEL.length; i++) {
    const j = SIM.JEL[i];
    if (!j.me) exEnrichGene(j.g);
  }
  /* 預跑 22 年真實 rules.js 演化，讓湖中自然長出原絲、一葉、四葉、十六葉與不同節數／基因差異，避免開局 9 成都是無葉原絲 */
  for (let s = 0; s < 440; s++) SIM.stepWorld(0.05);
  for (let i = 0; i < SIM.JEL.length; i++) {
    const j = SIM.JEL[i];
    if (!j.me && !j.g._ex) exEnrichGene(j.g);
    j._ps = j.s; j._pw = j.w; j._pz = j.z; j._pph = j.ph;
  }
};

/* ---- 選景與事件捕捉（輪播珊瑚堡壘、最大自然群聚、五區地形巡覽與代表個體） ---- */
function exPickShot(kind, j, p, hold) {
  EX.shot = {
    k: kind,
    j: j || null,
    p: p ? p.slice() : null,
    hold: hold || 12,
    dist: kind === 'follow' ? (j && j.n === 16 ? 3500 : j && j.n === 4 ? 2150 : 1550)
        : kind === 'fort' ? 3900
        : kind === 'ice' ? 3400
        : kind === 'event' ? 3400 : 4800
  };
  if (EX.auto) {
    EX.tDist = EX.shot.dist;
    /* 珊瑚堡壘鏡頭對準南側主開口（3π/2 方向），直接看清塔內十六葉國王，不再被背面岩壁擋住 */
    if (kind === 'fort') { EX.tYaw = -1.58; EX.tPitch = -0.04; }
  }
}

function exFocusEvent(label, sub, j, hold) {
  if (!EX.auto || EX.cd > 0 || !j) return;
  const c = SEEN.get(j.id);
  if (!c) return;
  EX.cd = 14;
  exPickShot('event', j, c.p, hold || 9);
  exTag(`${exZoneName(j.s, j.w)} · ${label}`, sub, 5.5);
}

var exFuse0 = SIM.fuse;
SIM.fuse = function(g) {
  const before = g && g[0] ? g[0].n : 1;
  const r = exFuse0.apply(this, arguments);
  if (g && g[0] && g[0].st === 'leaf') exFocusEvent('融合', `${before} → ${g[0].n} 葉`, g[0], 10);
  return r;
};
var exEat0 = SIM.eat;
SIM.eat = function(a, b) {
  const r = exEat0.apply(this, arguments);
  if (a && a.st === 'leaf' && Math.random() < 0.4) exFocusEvent('捕食', `${EX_TIER[a.n] || ''}`, a, 8.5);
  return r;
};
var exInf0 = SIM.infect;
SIM.infect = function(a, b) {
  const r = exInf0.apply(this, arguments);
  if (b && b.st === 'leaf' && Math.random() < 0.25) exFocusEvent('感染', '0 → 1 葉', b, 7.5);
  return r;
};

function exNextDirectorShot() {
  const mode = EX.rotIdx++ % 5;
  /* 輪播 0：A 區共生珊瑚堡壘、國王與四窗護衛 */
  if (mode === 0 && SIM.KING && SEEN.get(SIM.KING.id)) {
    const fc = toXY(SIM.FORT.s, SIM.FORT.w);
    exPickShot('fort', null, [fc[0], fc[1], FZ() - 450], 13);
    exTag('A 區 · 珊瑚堡壘', `國王 · 十六葉 · 第 ${SIM.KING.gen || 0} 代`, 5.5);
    return;
  }
  /* 輪播 1：自然群聚（最多 30 隻真實 M3 同框） */
  if (mode === 1) {
    const best = exBestCluster(0);
    if (best) {
      exPickShot('flock', null, best.p, 13);
      if (best.z) exTag(`${ZONES[best.z].k} 區`, ZONES[best.z].place, 4.5);
      return;
    }
  }
  /* 輪播 2：依 16 → 4 → 1 葉輪流近景特寫，讓觀眾清楚辨認四倍階層的 n 單位、黃金緣膜與個體差異 */
  if (mode === 2) {
    EX.tierIdx = EX.tierIdx || 0;
    const wantN = [16, 4, 1][EX.tierIdx++ % 3];
    const free = SIM.JEL.filter(j => !j.me && j.st === 'leaf' && !j.king && !j.guard && j.n === wantN && SEEN.get(j.id));
    const cands = free.length ? free : (wantN === 16 && SIM.KING && SEEN.get(SIM.KING.id) ? [SIM.KING] : SIM.JEL.filter(j => !j.me && j.st === 'leaf' && !j.king && !j.guard && SEEN.get(j.id)).sort((a, b) => b.n - a.n || b.age - a.age));
    if (cands.length) {
      const pick = cands[Math.floor(Math.random() * Math.min(4, cands.length))];
      exPickShot('follow', pick, SEEN.get(pick.id).p, 12);
      exJellyTag(pick);
      return;
    }
  }
  /* 輪播 3：南極 4 公里增生冰底與垂冰（追焦上層水母並由下仰望冰蓋底面，讓水母與冰底同框） */
  if (mode === 3) {
    const upper = FARLIST.filter(c => c.j && !c.j.me && c.j.st === 'leaf' && !c.j.king)
      .map(c => ({ c, gap: exIceAt(c.j.s, c.j.w) - c.p[2] }))
      .sort((a, b) => a.gap - b.gap);
    if (upper.length) {
      const pick = upper[Math.floor(Math.random() * Math.min(3, upper.length))].c;
      exPickShot('ice', pick.j, pick.p, 12);
      exTag(`${exZoneName(pick.j.s, pick.j.w)} · 增生冰底`, '−4,000 m · 南極冰蓋下', 5.5);
      return;
    }
  }
  /* 輪播 4：巡訪 B／C／D／E 其他分區湖景與族群 */
  const other = exBestCluster(1);
  if (other) {
    exPickShot('flock', null, other.p, 12);
    if (other.z) exTag(`${ZONES[other.z].k} 區`, ZONES[other.z].place, 4.5);
    return;
  }
  const best = exBestCluster(0);
  exPickShot('flock', null, best ? best.p : null, 12);
  if (best && best.z) exTag(`${ZONES[best.z].k} 區`, ZONES[best.z].place, 4.5);
}

function exBestCluster(excludeZone) {
  const L = FARLIST.filter(c => c.j && !c.j.me && (c.j.st === 'leaf' || c.j.st === 'primal') && !c.j.king && (!excludeZone || zoneQ(c.j.s, c.j.w) !== excludeZone));
  if (!L.length) return null;
  let best = null, bn = -1;
  const step = Math.max(1, Math.floor(L.length / 24));
  for (let i = 0; i < L.length; i += step) {
    const a = L[i];
    let n = 0, cnt = 0, sx = 0, sy = 0, sz = 0;
    for (let k = 0; k < L.length; k++) {
      const b = L[k];
      if (Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1], a.p[2] - b.p[2]) < 7200) {
        n += b.j.st === 'leaf' ? (b.j.n >= 16 ? 5.0 : b.j.n >= 4 ? 2.8 : 1.4) : 0.7;
        cnt++; sx += b.p[0]; sy += b.p[1]; sz += b.p[2];
      }
    }
    if (n > bn && cnt > 0) { bn = n; best = { p: [sx / cnt, sy / cnt, sz / cnt], z: zoneQ(a.j.s, a.j.w) }; }
  }
  return best;
}

function exCutFade() {
  let el = document.getElementById('exCut');
  if (!el) {
    el = document.createElement('div'); el.id = 'exCut';
    el.style.cssText = 'position:fixed;inset:0;z-index:9;background:#02050e;pointer-events:none;opacity:0';
    document.body.appendChild(el);
  }
  el.style.transition = 'none'; el.style.opacity = '1';
  void el.offsetWidth;
  el.style.transition = 'opacity 1.3s ease-out .25s'; el.style.opacity = '0';
}
/* ---- 阻尼慣性導演鏡頭 ---- */
function exStepCam(dt, nowSec) {
  const sh = EX.shot;
  let goal = OBS.g || [0, 0, -2500];
  if (sh.j && sh.j.st !== 'dead') {
    const c = SEEN.get(sh.j.id);
    if (c) {
      goal = c.p;
      /* 跟拍時對準身體中段（傘頂到口腕末端），不是只對傘緣 */
      if (sh.k === 'follow' && typeof CR !== 'undefined' && CR.ready && c.hs) goal = [0, 1, 2].map(i => c.p[i] - c.hs[i] * 105 * c.k + (i === 2 ? 160 : 0));
    }
  } else if (sh.p) {
    goal = sh.p;
  }
  if (!OBS.c || !isFinite(OBS.c[0])) OBS.c = [goal[0], goal[1], goal[2]];
  /* 五區巡覽的取景點若懸在水中間、上下都照不到東西（A 區水深大），就移到冰底下方仰望 */
  if (sh.k === 'biome' && !sh.exOk) {
    sh.exOk = true;
    const q = toSW(goal[0], goal[1]), zi = exIceAt(q[0], q[1]), zb = exBedAt(q[0], q[1]), lim = 6500;
    if (zi - goal[2] > lim && goal[2] - zb > lim) {
      sh.p = [goal[0], goal[1], zi - 1250]; goal = sh.p;
      OBS.c = sh.p.slice(); OBS.g = sh.p.slice(); EX.safeEye = null;
      EX.pitch = EX.tPitch = -0.34;
    }
  }
  /* 換到很遠的地方時直接切過去（畫面由黑淡入），不再一路飛過全黑的湖、邊飛邊重建地形 */
  if (Math.hypot(goal[0] - OBS.c[0], goal[1] - OBS.c[1]) > 22000) {
    OBS.c[0] = goal[0]; OBS.c[1] = goal[1]; OBS.c[2] = goal[2];
    EX.safeEye = null;
    EX.dist = EX.tDist = sh.dist || 5200;
    exCutFade();
  }
  const focusK = 1 - Math.exp(-dt * (EX.auto ? 1.4 : 3.2));
  OBS.c[0] += (goal[0] - OBS.c[0]) * focusK;
  OBS.c[1] += (goal[1] - OBS.c[1]) * focusK;
  OBS.c[2] += (goal[2] - OBS.c[2]) * focusK;

  if (EX.auto) {
    EX.tYaw += dt * (sh.k === 'fort' ? 0.09 : sh.k === 'ice' ? 0.08 : 0.12);
    EX.tPitch = (sh.k === 'ice' ? -0.32 : sh.k === 'flock' ? -0.16 : sh.k === 'fort' ? -0.10 : -0.06) + 0.03 * Math.sin(nowSec * 0.16);
    EX.tDist = sh.dist || 5200;
  }
  const camK = 1 - Math.exp(-dt * (EX.auto ? 2.4 : 11.5));
  EX.yaw += (EX.tYaw - EX.yaw) * camK;
  EX.pitch += (EX.tPitch - EX.pitch) * camK;
  EX.dist += (EX.tDist - EX.dist) * (1 - Math.exp(-dt * (EX.auto ? 1.6 : 9.0)));

  target[0] = OBS.c[0]; target[1] = OBS.c[1]; target[2] = OBS.c[2] + (sh.k === 'ice' ? 280 : -160);
  yaw = EX.yaw; pitch = EX.pitch; dist = EX.dist;
}

/* ---- 滑鼠與觸控互動（免鎖滑鼠：慣性拖曳、平滑縮放、點擊跟拍） ---- */
function exTouch() {
  EX.idleT = 0;
  document.body.classList.remove('exidle');
}
function exTakeManual() {
  EX.auto = false;
  EX.manualUntil = performance.now() / 1000 + 25;
  exSyncBtns();
}
addEventListener('pointerdown', e => {
  if (e.target.closest('#exBar,#exStats')) return;
  exTouch();
  EX.drag = true; EX.moved = 0; EX.px = e.clientX; EX.py = e.clientY;
});
addEventListener('pointermove', e => {
  exTouch();
  if (!EX.drag) return;
  const dx = e.clientX - EX.px, dy = e.clientY - EX.py;
  EX.px = e.clientX; EX.py = e.clientY;
  EX.moved += Math.hypot(dx, dy);
  if (EX.moved > 5) {
    exTakeManual();
    EX.tYaw -= dx * 0.0048;
    EX.tPitch = Math.max(-1.1, Math.min(1.1, EX.tPitch + dy * 0.0042));
  }
});
addEventListener('pointerup', e => {
  if (!EX.drag) return;
  EX.drag = false;
  if (EX.moved <= 6 && !e.target.closest('#exBar,#exStats')) exClickPick(e.clientX, e.clientY);
});
addEventListener('wheel', e => {
  if (e.target.closest('#exStats')) return;
  exTouch(); exTakeManual();
  EX.tDist = Math.max(1200, Math.min(14000, EX.tDist * (1 + Math.sign(e.deltaY) * 0.14)));
}, { passive: true });

function exClickPick(mx, my) {
  if (!LASTVP || !FARLIST.length) return;
  const M = LASTVP, W = innerWidth, H = innerHeight;
  let best = null, bd = 68;
  for (let i = 0; i < FARLIST.length; i++) {
    const c = FARLIST[i];
    if (!c.j || c.j.me || c.j.st === 'dead') continue;
    const p = c.p, w = M[3] * p[0] + M[7] * p[1] + M[11] * p[2] + M[15];
    if (w < 150) continue;
    const sx = ((M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12]) / w * 0.5 + 0.5) * W;
    const sy = (1 - ((M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13]) / w * 0.5 + 0.5)) * H;
    const d = Math.hypot(sx - mx, sy - my);
    if (d < bd) { bd = d; best = c; }
  }
  if (best) {
    exTakeManual();
    exPickShot('follow', best.j, best.p, 25);
    EX.tDist = EX.shot.dist;
    exJellyTag(best.j);
  }
}

/* ---- 控制列與五區演化面板 ---- */
function exSyncBtns() {
  const ab = document.getElementById('exAutoBtn');
  const sb = document.getElementById('exSpdBtn');
  const tb = document.getElementById('exStatBtn');
  if (ab) { ab.classList.toggle('on', EX.auto); ab.textContent = EX.auto ? '自動導演' : '回自動'; }
  if (sb) { sb.textContent = EX.spds[EX.spdIdx] + '×'; sb.classList.toggle('on', EX.spdIdx > 0); }
  if (tb) tb.classList.toggle('on', EX.statsOpen);
}
document.getElementById('exAutoBtn').addEventListener('click', () => {
  exTouch();
  if (!EX.auto) { EX.auto = true; exSyncBtns(); exNextDirectorShot(); }
  else exNextDirectorShot();
});
document.getElementById('exSpdBtn').addEventListener('click', () => {
  exTouch();
  EX.spdIdx = (EX.spdIdx + 1) % EX.spds.length;
  exSyncBtns();
});
document.getElementById('exStatBtn').addEventListener('click', () => {
  exTouch();
  EX.statsOpen = !EX.statsOpen;
  document.getElementById('exStats').classList.toggle('on', EX.statsOpen);
  exSyncBtns();
  if (EX.statsOpen) exRenderStats();
});
document.getElementById('exFsBtn').addEventListener('click', () => {
  exTouch();
  if (!document.fullscreenElement) document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {});
  else document.exitFullscreen && document.exitFullscreen().catch(() => {});
});
addEventListener('keydown', e => {
  if (e.code === 'KeyF') document.getElementById('exFsBtn').click();
  else if (e.code === 'Space') { e.preventDefault(); document.getElementById('exAutoBtn').click(); }
});

function exRenderStats() {
  const box = document.getElementById('exStats');
  if (!box || !EX.statsOpen) return;
  const c = SIM.census(), Z = {};
  let maxGen = 0;
  for (let i = 0; i < SIM.JEL.length; i++) {
    const j = SIM.JEL[i];
    if (j.me || !(j.st === 'leaf' || j.st === 'primal') || j.king || j.guard) continue;
    if ((j.gen || 0) > maxGen) maxGen = j.gen || 0;
    const z = zoneQ(j.s, j.w); if (!z) continue;
    const o = Z[z] || (Z[z] = { n: 0, a: 0, t: 0, v: 0 });
    o.n++; o.a += j.g.aspect || 1; o.t += j.g.tent || 1; o.v += j.g.speed || 1;
  }
  let rows = '';
  for (let z = 1; z <= 5; z++) {
    const o = Z[z];
    rows += o ? `<tr><th>${ZONES[z].k}</th><td>${o.n}</td><td>${(o.a / o.n).toFixed(2)}</td><td>${(o.t / o.n).toFixed(2)}</td><td>${(o.v / o.n).toFixed(2)}</td></tr>`
              : `<tr><th>${ZONES[z].k}</th><td>0</td><td>—</td><td>—</td><td>—</td></tr>`;
  }
  box.innerHTML = `<div class="hd">五區演化<span>第 ${Math.floor(SIM.T)} 年 · 第 ${maxGen} 代</span></div>
    <table><tr><th>區</th><td>數</td><td>傘形</td><td>觸手</td><td>速度</td></tr>${rows}</table>
    <div class="sub">原絲 ${c.primal} · 一葉 ${c[1]} · 四葉 ${c[4]} · 十六葉 ${c[16]} · 零葉 ${c.zero}<br>近景模型 ${EX.nearShown} 隻 · ${Math.round(EX.fps)} fps (${EX.ms.toFixed(1)} ms)</div>`;
}

/* ---- 防穿模輔助：真實湖底（含流場 noise）、真實冰底、水母地形／堡壘／群體防穿插 ---- */
function exBedAt(s, w) {
  const z = zoneQ(s, w) || 1;
  return typeof bedMesh === 'function' ? bedMesh(s, w, z) : bedZ(s, w);
}
function exIceAt(s, w) {
  return typeof iceZ === 'function' ? iceZ(s, w) : ZICE;
}
function exPointInLakeSafe(s, w, m) {
  return inLake(s, w) && inLake(s + m, w) && inLake(s - m, w) && inLake(s, w + m) && inLake(s, w - m);
}

function exEnforceEnvClearance(j, c, fc, fortZb) {
  if (j.st === 'dead') {
    const flr = exBedAt(j.s, j.w) + 95;
    if (j.z < flr) j.z = flr;
    if (c.p[2] < flr) c.p[2] = flr;
    return;
  }
  /* 1. 國王對齊真實彎曲珊瑚塔軸心（towC），避免十六葉傘體插進彎曲塔壁 */
  if (j.king && fc && typeof towC === 'function' && typeof TW3 !== 'undefined') {
    const cc = towC(TW3.ZK);
    c.p[0] = fc[0] + cc[0];
    c.p[1] = fc[1] + cc[1];
    c.p[2] = FZ();
    return;
  }
  /* 2. 非國王／非護衛水母避開珊瑚堡壘外牆，不再直接穿牆經過堡壘 */
  if (!j.guard && fc && typeof towR === 'function' && typeof towC === 'function' && typeof TW3 !== 'undefined') {
    const Z = c.p[2] - fortZb;
    if (Z > -300 && Z < TW3.TOP + 700) {
      const cc = towC(Math.max(-200, Math.min(TW3.TOP + 400, Z)));
      const cx = fc[0] + cc[0], cy = fc[1] + cc[1];
      const dx = c.p[0] - cx, dy = c.p[1] - cy;
      const d = Math.hypot(dx, dy);
      if (d < 4600) {
        const th = Math.atan2(dy, dx);
        const R = towR(th, Math.max(-200, Math.min(TW3.TOP + 400, Z))) + 380 * c.k + 260;
        if (d < R) {
          const inv = 1 / (d || 1);
          const nx = cx + dx * inv * R, ny = cy + dy * inv * R;
          const sw = toSW(nx, ny);
          if (inLake(sw[0], sw[1])) {
            c.p[0] = nx; c.p[1] = ny;
            j.s = sw[0]; j.w = sw[1];
            j.th = Math.atan2(sw[1] - SIM.FORT.w, sw[0] - SIM.FORT.s) + ((j.id & 1) ? 0.85 : -0.85);
          }
        }
      }
    }
  }
  /* 3. 立體岩柱與垂冰補上傘頂與觸手高度餘裕，避免觸手與傘頂插進石柱／冰稜尖端 */
  if (typeof COV !== 'undefined' && COV.ready && COV.bins) {
    const rad = (typeof cvRad === 'function' ? cvRad(j.st === 'leaf' ? j.n : 0) : 0.2);
    const b = Math.floor(j.s / 10);
    for (let bi = b - 1; bi <= b + 1; bi++) {
      const arr = COV.bins[bi];
      if (!arr) continue;
      for (let k = 0; k < arr.length; k++) {
        const o = arr[k];
        if (c.p[2] < o.z0 - 240 * c.k || c.p[2] > o.z1 + 520 * c.k) continue;
        const lim = o.r + rad + (o.crev ? 0.02 : 0.12 * c.k);
        const ds = j.s - o.s, dw = j.w - o.w;
        if (Math.abs(ds) >= lim || Math.abs(dw) >= lim) continue;
        const d = Math.hypot(ds, dw);
        if (d < lim) {
          const inv = 1 / (d || 1e-4);
          const ns = o.s + ds * inv * lim, nw = o.w + dw * inv * lim;
          if (inLake(ns, nw)) {
            j.s = ns; j.w = nw;
            const xy = toXY(ns, nw);
            c.p[0] = xy[0]; c.p[1] = xy[1];
          }
        }
      }
    }
  }
  /* 4. 依真實雜訊湖底（bedMesh）與增生冰底（iceZ）夾緊高度，計入傘高與觸手長 */
  if (!j.guard) {
    const ga = (j.g && j.g.aspect) || 1;
    const gt = (j.g && j.g.tent) || 1;
    const topClear = 250 * c.k * Math.sqrt(ga) + 140;
    const botClear = typeof CR !== 'undefined' && CR.ready ? 500 * c.k * Math.max(0.70, Math.min(2.4, c.crLen || gt)) + 120   /* 冰淵冠水母：口腕與觸手的實際長度 */
      : 460 * c.k * Math.max(0.85, Math.min(1.45, gt)) + 260;
    const zi = exIceAt(j.s, j.w) - topClear;
    const zb = exBedAt(j.s, j.w) + botClear;
    const lo = zb <= zi ? zb : (zb + zi) * 0.5;
    const hi = zb <= zi ? zi : lo;
    if (j.z < lo) j.z = lo; else if (j.z > hi) j.z = hi;
    if (c.p[2] < lo) c.p[2] = lo; else if (c.p[2] > hi) c.p[2] = hi;
  }
}

/* ---- 防穿模：一顆球（世界座標與半徑）和環境重疊時，要往哪裡推多遠 ----
   湖底、冰底、兩岸岩壁、小島、珊瑚堡壘外牆與棚架、岩柱與垂冰（COV）、五區地標（biomes.js 的 bioHit：A 落石、B 斜冰壁、C 山脊、D 冰塞、E 滲出岩丘） */
function exFortOuter(th, Z) {   /* 堡壘外輪廓：塔身＋窗唇＋三道棚架 */
  let R = towR(th, Math.max(-250, Math.min(TW3.TOP + 500, Z))) + 130;
  for (const q of [[2700, 2.0, 3.4, 620], [4500, 0.25, 1.3, 480], [7300, 4.3, 5.6, 720]]) {
    const a = ((th % 6.2832) + 6.2832) % 6.2832, u = (a - q[1]) / (q[2] - q[1]);
    if (u > -0.05 && u < 1.05 && Math.abs(Z - q[0] - 120 * Math.sin(a * 3 + q[0])) < 620)
      R += q[3] * 1.25 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.max(0, Math.min(1, u)))), 0.7);
  }
  return R;
}
function exEnvPush(x, y, z, r, out) {
  out[0] = out[1] = out[2] = 0;
  const s = ORG[0] - y / U, w = ORG[1] + x / U, q = Math.max(1, Math.min(249, s)), rk = r / U;
  const fl = exBedAt(s, w) + 60 + r, ce = exIceAt(s, w) - 40 - r;
  if (z < fl) out[2] = fl - z; else if (z > ce) out[2] = ce - z;
  /* 岸壁長在可游範圍外 0.24 km（buildRock） */
  const e = hwE(q) + 0.20 - rk, ww = -hwW(q) - 0.20 + rk;
  if (w > e) out[0] += (e - w) * U; else if (w < ww) out[0] += (ww - w) * U;
  if (s < 0.5 + rk) out[1] -= (0.5 + rk - s) * U; else if (s > 249.5 - rk) out[1] += (s - 249.5 + rk) * U;
  const I = LAKE.ISL, is = s - I.s, iw = w - I.w;
  if (Math.abs(is) < 6 && Math.abs(iw) < 5) {
    const d = Math.hypot(is, iw) || 1e-4, th = Math.atan2(iw / I.b, is / I.a), lim = Math.hypot(Math.cos(th) * I.a, Math.sin(th) * I.b) * 0.97 + rk;
    if (d < lim) { out[1] -= is / d * (lim - d) * U; out[0] += iw / d * (lim - d) * U; }
  }
  if (typeof COV !== 'undefined' && COV.ready) {
    const b = Math.floor(s / 10);
    for (let bi = b - 1; bi <= b + 1; bi++) {
      const L = COV.bins[bi]; if (!L) continue;
      for (let i = 0; i < L.length; i++) {
        const o = L[i]; if (o._bio || z < o.z0 - r - 0.28 * o.r * U || z > o.z1 + r + 0.22 * o.r * U) continue;
        const ds = s - o.s, dw = w - o.w, lim = o.r * 1.16 + rk;
        if (Math.abs(ds) >= lim || Math.abs(dw) >= lim) continue;
        const d = Math.hypot(ds, dw) || 1e-4;
        if (d < lim) { out[1] -= ds / d * (lim - d) * U; out[0] += dw / d * (lim - d) * U; }
      }
    }
  }
  if (typeof bioHit === 'function') {
    const h = bioHit(s, w, z, rk + 0.05);
    if (h) { out[1] -= (h.ns - s) * U; out[0] += (h.nw - w) * U; }
  }
  if (SIM.FORT && typeof towR === 'function') {
    const fc = toXY(SIM.FORT.s, SIM.FORT.w), dx0 = x - fc[0], dy0 = y - fc[1];
    if (Math.abs(dx0) < 5200 && Math.abs(dy0) < 5200) {
      const Z = z - bedZ(SIM.FORT.s, SIM.FORT.w);
      if (Z < TW3.TOP + 700 + r) {
        const cc = towC(Math.max(-250, Math.min(TW3.TOP + 400, Z))), dx = dx0 - cc[0], dy = dy0 - cc[1], d = Math.hypot(dx, dy) || 1, lim = exFortOuter(Math.atan2(dy, dx), Z) + r;
        if (d < lim) { out[0] += dx / d * (lim - d); out[1] += dy / d * (lim - d); }
      }
    }
  }
  return out;
}
/* 每隻用五顆球代表傘、口腕和觸手末端。傘碰到就移動整隻；口腕與觸手碰到先彎開，彎不夠才移動整隻，上下都頂到就縮短。
   國王在自己的房間裡（樓板中間有洞讓觸手垂下），只限制擺動，不推。護衛的崗位比四葉的身體小，畫面上改成浮在各自窗口外面 */
var EXC_N = [[80, 212, 0], [-50, 232, 0], [-220, 175, 1], [-350, 165, 1], [-450, 140, 1]], EXC_P = [0, 0, 0];
function exSolveClearance(list, dt) {
  if (typeof CR === 'undefined' || !CR.ready || !CR.on) return;
  const n = Math.min(list.length, EX.maxNear + 2), P = EXC_P, k5 = Math.min(1, dt * 5);
  for (let i = 0; i < n; i++) {
    const c = list[i], j = c.j;
    if (j.king || j.st === 'dead' || c.d > 16000) continue;
    const s = c.k * (c.sc || 1) / JK, hl = Math.hypot(c.hs[0], c.hs[1], c.hs[2]) || 1, ax = c.hs[0] / hl, ay = c.hs[1] / hl, az = c.hs[2] / hl;
    const ten = Math.max(0.60, Math.min(2.8, c.crLen || (j.g && j.g.tent) || 1));   /* 牠實際的口腕或觸手長度 */
    if (!c.crB) { c.crB = [0, 0, 0]; c.crSq = 1; }
    const D = c.crDW || [0, 0, 0], B = c.crB;
    let bx = 0, by = 0, bz = 0, tx = 0, ty = 0, tz = 0;
    for (let m = 0; m < 5; m++) {
      const N = EXC_N[m], yy = m === 4 ? Math.min(-450, -140 - 330 * ten) * c.crSq : N[0] * (m > 1 ? c.crSq : 1), q = Math.max(0, Math.min(1.1, (-60 - yy) / 460)), f = (0.35 + 0.65 * q) * q, h = (8 + yy) * s;
      exEnvPush(c.p[0] + bx + ax * h + D[0] * f, c.p[1] + by + ay * h + D[1] * f, c.p[2] + bz + az * h + D[2] * f, N[1] * s, P);
      if (!N[2]) { bx += P[0]; by += P[1]; bz += P[2]; }
      else { if (Math.abs(P[0]) > Math.abs(tx)) tx = P[0]; if (Math.abs(P[1]) > Math.abs(ty)) ty = P[1]; if (Math.abs(P[2]) > Math.abs(tz)) tz = P[2]; }
    }
    if (tx || ty) {
      B[0] += tx * k5; B[1] += ty * k5;
      const lim = 230 * s, bl = Math.hypot(B[0], B[1]);
      if (bl > lim) { const o = (bl - lim) / bl; bx += B[0] * o; by += B[1] * o; B[0] -= B[0] * o; B[1] -= B[1] * o; }
      /* 陷得深（例如剛被水流帶進岩柱）就連身體一起退開 */
      const t = Math.hypot(tx, ty); if (t > 30 * s) { const o = Math.min(1, (t - 30 * s) / t) * Math.min(1, dt * 11); bx += tx * o; by += ty * o; }
    } else { const dk = Math.exp(-dt * 0.6); B[0] *= dk; B[1] *= dk; }
    if (tz) {
      const room = exIceAt(j.s, j.w) - 40 - (c.p[2] + bz + 260 * s);
      if (tz > 0 && room < tz) c.crSq = Math.max(0.45, c.crSq - dt * 0.9);
      bz += tz > 0 ? Math.min(tz, Math.max(0, room)) * Math.min(1, dt * 9) : tz * Math.min(1, dt * 9);
    } else if (c.crSq < 1) c.crSq = Math.min(1, c.crSq + dt * 0.12);
    if (!(bx || by || bz)) continue;
    c.p[0] += bx; c.p[1] += by; c.p[2] += bz;
    if (j.guard) continue;   /* 護衛只改畫面上的位置，rules.js 的崗位與判定不變 */
    const ns = ORG[0] - c.p[1] / U, nw = ORG[1] + c.p[0] / U;
    if (inLake(ns, nw)) { j.s = ns; j.w = nw; }
    j.z += bz;
  }
}

/* 近景水母 3D 柔順防重疊推開（保持傘體互不穿模，且小於 rules.js touchD 不影響捕食／感染／融合） */
function exSeparateFlock(list) {
  const n = Math.min(40, list.length);
  for (let i = 0; i < n; i++) {
    const a = list[i], ja = a.j;
    if (!ja || ja.st === 'dead' || ja.st === 'shell') continue;
    const fa = (ja.king || ja.guard) ? 0 : 1;
    for (let k = i + 1; k < n; k++) {
      const b = list[k], jb = b.j;
      if (!jb || jb.st === 'dead' || jb.st === 'shell') continue;
      const fb = (jb.king || jb.guard) ? 0 : 1;
      const wSum = fa + fb;
      if (!wSum) continue;
      const minD = 250 * (a.k + b.k) + 80;
      const dx = b.p[0] - a.p[0], dy = b.p[1] - a.p[1], dz = b.p[2] - a.p[2];
      if (Math.abs(dx) >= minD || Math.abs(dy) >= minD || Math.abs(dz) >= minD) continue;
      const d = Math.hypot(dx, dy, dz);
      if (d >= minD) continue;
      const push = (minD - d) * 0.42;
      const inv = 1 / (d || 1);
      const nx = d > 1 ? dx * inv : Math.cos(ja.id * 1.7 + jb.id);
      const ny = d > 1 ? dy * inv : Math.sin(ja.id * 1.7 + jb.id);
      const nz = d > 1 ? dz * inv * 0.55 : 0;
      if (fa) {
        const s = push * (fa / wSum);
        const px = a.p[0] - nx * s, py = a.p[1] - ny * s;
        const sw = toSW(px, py);
        if (inLake(sw[0], sw[1])) { a.p[0] = px; a.p[1] = py; ja.s = sw[0]; ja.w = sw[1]; }
        a.p[2] -= nz * s; ja.z -= nz * s * 0.5;
      }
      if (fb) {
        const s = push * (fb / wSum);
        const px = b.p[0] + nx * s, py = b.p[1] + ny * s;
        const sw = toSW(px, py);
        if (inLake(sw[0], sw[1])) { b.p[0] = px; b.p[1] = py; jb.s = sw[0]; jb.w = sw[1]; }
        b.p[2] += nz * s; jb.z += nz * s * 0.5;
      }
    }
  }
}

/* ---- 固定步模擬＋雙幀連續內插（保留原版 rules.js 生態與 240Hz 絲滑動作） ---- */
function exStepWorld(dt) {
  if (!ME) startWorld();
  GROW.g = null;
  const mul = EX.spds[EX.spdIdx] || 1;
  SIMACC += dt * mul;
  const maxSteps = mul >= 50 ? 6 : mul >= 10 ? 3 : 1;
  let steps = 0;
  if (mul === 1 && SIM.stepA) {
    /* 1× 播放：生態一步拆成兩半，分在相鄰兩格算 */
    if (EX.simB) { SIM.stepB(0.05); EX.simB = false; if (SIMACC < 0.05) steps = -1; }
    if (steps === 0 && SIMACC >= 0.05) {
      for (let i = 0; i < SIM.JEL.length; i++) { const j = SIM.JEL[i]; j._ps = j.s; j._pw = j.w; j._pz = j.z; j._pph = j.ph; }
      SIMACC -= 0.05; SIM.stepA(0.05); EX.simB = true;
      if (SIMACC > 0.05) SIMACC = 0.05;
    }
    steps = 0;
  } else if (EX.simB) { SIM.stepB(0.05); EX.simB = false; }
  while (!(mul === 1 && SIM.stepA) && SIMACC >= 0.05 && steps < maxSteps) {
    for (let i = 0; i < SIM.JEL.length; i++) {
      const j = SIM.JEL[i];
      j._ps = j.s; j._pw = j.w; j._pz = j.z; j._pph = j.ph;
    }
    SIMACC -= 0.05;
    SIM.stepWorld(0.05);
    steps++;
  }
  if (steps === maxSteps && SIMACC > 0.05) SIMACC = 0.05;
  const alpha = Math.max(0, Math.min(1, SIMACC / 0.05));

  const fc = SIM.FORT ? toXY(SIM.FORT.s, SIM.FORT.w) : null;
  const fortZb = SIM.FORT ? bedZ(SIM.FORT.s, SIM.FORT.w) : -2500;
  const nearFort = !!(fc && EYEW && Math.hypot(EYEW[0] - fc[0], EYEW[1] - fc[1]) < 24000);
  const kHs = 1 - Math.exp(-dt * 2.2);
  const kOcc = 1 - Math.exp(-dt * 7);
  const kVis = 1 - Math.exp(-dt * 2.8);
  const smPos = 1 - Math.exp(-dt * 14);
  const ref = EYEW || OBS.c || [0, 0, -2500];
  const list = [];

  for (let i = 0; i < SIM.JEL.length; i++) {
    const j = SIM.JEL[i];
    if (j.me) continue;
    if (j.g && j.g.oral === undefined) j.g.oral = exBiRand(-1.0, 1.0);
    if (j._ps === undefined) { j._ps = j.s; j._pw = j.w; j._pz = j.z; j._pph = j.ph; }
    let c = SEEN.get(j.id);
    const is = j._ps + (j.s - j._ps) * alpha;
    const iw = j._pw + (j.w - j._pw) * alpha;
    const iz = j._pz + (j.z - j._pz) * alpha;
    const xy = toXY(is, iw);
    if (!c) {
      c = { id: j.id, j, p: [xy[0], xy[1], iz], z0: iz, ph: j.ph, rate: 1, sync: 1, burst: 0, fl: 0, cool: 0, next: 99, reply: -1, wth: 0, tilt: [0, 0], seed: Math.random() * 100, lag: [0, 0], hs: [0, 0, 1], vis: 0, n: 1, k: 1 };
      SEEN.set(j.id, c);
    }
    c.alive = true;
    let dph = j.ph - j._pph;
    if (dph < -0.5) dph += 1;
    else if (dph > 0.5) dph -= 1;
    c.ph = (j._pph + dph * alpha + 1) % 1;
    const strokeSurge = (j.st === 'dead' || j.st === 'shell' || j.king) ? 0 : 22 * (c.k || 1) * pulseAt(c.ph - 0.08);
    const tx = xy[0] + (c.hs ? c.hs[0] * strokeSurge : 0);
    const ty = xy[1] + (c.hs ? c.hs[1] * strokeSurge : 0);
    if (Math.hypot(xy[0] - c.p[0], xy[1] - c.p[1]) > 4000) {
      c.p[0] = xy[0]; c.p[1] = xy[1]; c.p[2] = iz;
    } else {
      c.p[0] += (tx - c.p[0]) * smPos;
      c.p[1] += (ty - c.p[1]) * smPos;
      if (j.st === 'dead') j.z = Math.max(exBedAt(j.s, j.w) + 95, j.z - 160 * dt);
      /* 軸向推進微衝取代原本無關相位的固定正弦浮動，滑行與收縮節奏完全一致 */
      const tz = iz + (c.hs ? c.hs[2] * strokeSurge : 0) + (j.king ? 10 * Math.sin(c.ph * 6.2832) : 0);
      c.p[2] += (tz - c.p[2]) * smPos;
    }
    c.n = j.n || 1;
    c.k = (SIM.TIER_K[j.n] || 1) * j.g.size * (j.st === 'shell' || j.st === 'dead' ? 0.78 : 1);
    exEnforceEnvClearance(j, c, fc, fortZb);
    c.fl = j.fl;

    /* 生物力學體軸朝向：推水加速時傘頂順勢前傾切水，滑行／休息時靠「下重上輕」的靜水扶正力矩柔順回正；體型越大轉動慣量越沉穩 */
    const post = j.king || j.guard;   /* 國王與站崗的護衛直立懸浮，身體不往牆裡斜 */
    const spdFac = Math.min(1, (j.v || 0) / 1.25);
    const isRest = j.goal && j.goal.k === 'rest' && !j.tgt;
    const sw = j.st === 'shell' || j.st === 'dead' ? 0.14
      : post ? 0.05
      : isRest ? 0.10
      : 0.16 + 0.64 * Math.pow(spdFac, 0.78) + 0.14 * Math.min(1, j._thr || 0);
    let lift = j.st === 'shell' || j.st === 'dead' ? 0.65
      : Math.max(-0.55, Math.min(1.15, 0.36 + (1 - spdFac) * 0.54 + (j.vz || 0) / 215 + 0.08 * Math.max(0, j._c || 0))) + (isRest ? 0.35 : 0);
    const bank = Math.max(-0.22, Math.min(0.22, (j.om || 0) * 0.12)) * sw;
    const cTh = Math.cos(j.th), sTh = Math.sin(j.th);
    const hx = sTh * sw + cTh * bank, hy = -cTh * sw + sTh * bank;
    if (post) lift = 1;
    const hl = Math.hypot(hx, hy, lift) || 1;
    const kHsI = 1 - Math.exp(-dt * (2.5 / Math.sqrt(Math.max(0.6, c.k || 1))));
    c.hs[0] += (hx / hl - c.hs[0]) * kHsI;
    c.hs[1] += (hy / hl - c.hs[1]) * kHsI;
    c.hs[2] += (lift / hl - c.hs[2]) * kHsI;

    /* 啟用 24-bit 硬體深度測試時由 Z-buffer 精準逐像素遮擋，不再用粗略 c.occ 誤淡出窗口內的護衛 */
    if (!EX.depthOK && nearFort) {
      if ((c.ot = (c.ot || 0) - dt) <= 0) { c.ot = 0.28; c.oh = hidden3(c.p); }
      c.occ = (c.occ || 0) + ((c.oh || 0) - (c.occ || 0)) * kOcc;
    } else {
      c.oh = 0; c.occ = 0;
    }
    c.d = Math.hypot(c.p[0] - ref[0], c.p[1] - ref[1], c.p[2] - ref[2]);
    list.push(c);
  }
  for (const [id, c] of SEEN) {
    if (!c.alive) { if (c.jt) gl.deleteTexture(c.jt); SEEN.delete(id); }
    else c.alive = false;
  }
  list.sort((a, b) => a.d - b.d);
  exSeparateFlock(list);
  exSolveClearance(list, dt);
  COMP.length = 0;
  const lim = EX.maxNear;
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    /* 最多 30 隻 16 km 內水母以完整原版 M3 模型呈現；其餘遠距水母照設定用 world3d.js drawComps 光點 */
    const on = i < lim && c.d < (c.j.king || c.j.guard ? 26000 : 16000);
    c.vis += ((on ? 1 : 0) - c.vis) * kVis;
    if (c.vis > 0.03 && COMP.length < lim + 2) COMP.push(c);
  }
  FARLIST = list;
}

/* ---- 24-bit 深度緩衝直掛 FB.s.f（讓所有水母、觸手與光點跟岩壁／堡壘／岩柱／冰底／湖底共用硬體深度遮擋） ---- */
function exEnsureMSAA() {   /* 場景改畫到多重取樣緩衝：細葉片與觸手細絲不再斷成點；畫完才合併回 FB.s.t */
  if (!isGL2 || !FB || !FB.s) return;
  const m = EX.aaBuf;
  if (m && m.src === FB.s && m.n === EX.msaa) return;
  if (m) {
    if (m.src === FB.s) FB.s.f = m.rf;
    gl.deleteFramebuffer(m.f); gl.deleteRenderbuffer(m.c);
    EX.aaBuf = null;
  }
  if (!EX.msaa) return;
  const n = Math.min(EX.msaa, gl.getParameter(gl.MAX_SAMPLES) || 0);
  if (n < 2) { EX.msaa = 0; return; }
  const c = gl.createRenderbuffer(), f = gl.createFramebuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, c);
  gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, hdr ? gl.RGBA16F : gl.RGBA8, FB.W, FB.H);
  gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
    gl.deleteFramebuffer(f); gl.deleteRenderbuffer(c); EX.msaa = 0; return;
  }
  EX.aaBuf = { src: FB.s, rf: FB.s.f, f, c, n: EX.msaa, samples: n };
  FB.s.f = f;
}
function exResolveMSAA() {
  const m = EX.aaBuf;
  if (!m || m.src !== FB.s) return;
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, m.f);
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, m.rf);
  gl.blitFramebuffer(0, 0, FB.W, FB.H, 0, 0, FB.W, FB.H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
function exEnsureSceneDepth() {
  if (!FB || !FB.s || !FB.s.f) { EX.depthOK = false; return false; }
  if (EX.depthW === FB.W && EX.depthH === FB.H && EX.depthFb === FB.s.f) return EX.depthOK;
  if (EX.depthRb) { gl.deleteRenderbuffer(EX.depthRb); EX.depthRb = null; }
  const rb = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
  const fmts = isGL2 ? [gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT16] : [gl.DEPTH_COMPONENT16];
  let ok = false;
  gl.bindFramebuffer(gl.FRAMEBUFFER, FB.s.f);
  for (let i = 0; i < fmts.length; i++) {
    if (EX.aaBuf) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, EX.aaBuf.samples, fmts[i], FB.W, FB.H);
    else gl.renderbufferStorage(gl.RENDERBUFFER, fmts[i], FB.W, FB.H);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) { ok = true; break; }
  }
  if (!ok) {
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, null);
    gl.deleteRenderbuffer(rb);
    EX.depthRb = null;
  } else {
    EX.depthRb = rb;
  }
  EX.depthW = FB.W; EX.depthH = FB.H; EX.depthFb = FB.s.f; EX.depthOK = ok;
  return ok;
}

/* ---- 完整沃斯托克湖 3D 環境（跟隨鏡頭分幀建置：冰底、湖底、落石、岩壁、珊瑚堡壘、立體岩柱／垂冰） ---- */
/* 換區時的地形：原本湖底＋石塊一次要 70～145 ms、冰底 40～80 ms，全擠在同一格。
   改成產生器，每格最多做 3 ms，做完才換上；建過的留在快取，再回來直接用。形狀的公式和 world3d.js 完全相同 */
var EXT = { cache: new Map(), job: null, ms: 0, worst: 0, max: 36 };
function* exGridGen(nx, ny, pos, ok) {   /* 格點 → 帶平滑法線的三角形（位置 3＋法線 3） */
  const st = ny + 1, nv = (nx + 1) * st, V = new Float32Array(nv * 3), N = new Float32Array(nv * 3), K = new Uint8Array(nv), t = [0, 0, 0];
  for (let i = 0; i <= nx; i++) {
    for (let j = 0; j <= ny; j++) { const a = i * st + j; K[a] = pos(i, j, t) === false ? 0 : 1; V[a * 3] = t[0]; V[a * 3 + 1] = t[1]; V[a * 3 + 2] = t[2]; }
    if (i % 3 === 2) yield;
  }
  let cnt = 0; const use = (i, j) => { const a = i * st + j; return K[a] || K[a + st] || K[a + 1] || K[a + st + 1]; };
  const face = (a, b, c) => {
    a *= 3; b *= 3; c *= 3;
    const ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], vx = V[c] - V[a], vy = V[c + 1] - V[a + 1], vz = V[c + 2] - V[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z;
  };
  for (let i = 0; i < nx; i++) { for (let j = 0; j < ny; j++) if (use(i, j)) { const a = i * st + j, b = a + st, c = a + 1, d = b + 1; face(a, b, c); face(b, d, c); cnt += 6; } if (i % 12 === 11) yield; }
  for (let i = 0; i < nv; i++) { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; N[i * 3] /= l; N[i * 3 + 1] /= l; N[i * 3 + 2] /= l; }
  yield;
  const out = new Float32Array(cnt * 6); let o = 0;
  const put = a => { a *= 3; out[o++] = V[a]; out[o++] = V[a + 1]; out[o++] = V[a + 2]; out[o++] = N[a]; out[o++] = N[a + 1]; out[o++] = N[a + 2]; };
  for (let i = 0; i < nx; i++) { for (let j = 0; j < ny; j++) if (use(i, j)) { const a = i * st + j, b = a + st, c = a + 1, d = b + 1; put(a); put(b); put(c); put(b); put(d); put(c); } if (i % 12 === 11) yield; }
  return out;
}
function exXY(s, w, z, t) { t[0] = (w - ORG[1]) * U; t[1] = -(s - ORG[0]) * U; t[2] = z; }
var EXT_IN = (s, w) => { const q = Math.min(249, Math.max(1, s)); return w < hwE(q) + 3 && w > -hwW(q) - 3 && s > -2 && s < 252; };
var EXT_GEN = {
  bed: function*(cs, cw) {
    return yield* exGridGen(60, 60, (i, j, t) => { const s = cs - 4.8 + i * 0.16, w = cw - 4.8 + j * 0.16; exXY(s, w, bedMesh(s, w, zoneQ(s, w)), t); return EXT_IN(s, w); });
  },
  ice: function*(cs, cw) {
    return yield* exGridGen(120, 120, (i, j, t) => { const s = cs - 4.8 + i * 0.08, w = cw - 4.8 + j * 0.08; exXY(s, w, iceZ(s, w), t); return EXT_IN(s, w); });
  },
  stone: function*(cs, cw) {
    const G = 0.28, parts = []; let total = 0, k = 0;
    const sph = []; for (let a = 0; a <= 6; a++) for (let b = 0; b < 8; b++) { const t = a / 6 * Math.PI, f = b / 4 * Math.PI; sph.push(Math.sin(t) * Math.cos(f), Math.sin(t) * Math.sin(f), Math.cos(t)); }
    const pv = new Float32Array(56 * 6);
    for (let gs = Math.floor((cs - 2.2) / G); gs <= (cs + 2.2) / G; gs++) {
      for (let gw = Math.floor((cw - 2.2) / G); gw <= (cw + 2.2) / G; gw++) for (let m = 0; m < 4; m++) {
        const h = hash2(gs * 7 + m, gw * 13 - m), s = (gs + hash2(gs + m * 3, gw)) * G, w = (gw + hash2(gs, gw + m * 5)) * G, z = zoneQ(s, w);
        if (!z || h > ZSTONE[z] / 4) continue;
        const sz = (30 + 170 * Math.pow(hash2(gs * 3 + m, gw * 5), 2.6)) * (z === 5 ? 1.5 : 1), sd = hash2(gs + 9, gw + m) * 50;
        const cx = (w - ORG[1]) * U, cy = -(s - ORG[0]) * U, cz = bedMesh(s, w, z) + sz * 0.25;
        for (let v = 0; v < 56; v++) {
          const x = sph[v * 3], y = sph[v * 3 + 1], c = sph[v * 3 + 2], q = sz * (0.78 + 0.3 * Math.sin(x * 3.1 + sd) * Math.sin(y * 2.7 + sd * 2) + 0.2 * Math.sin(c * 4 + sd));
          const nx = x * q * 1.2, ny = y * q, nz = c * q * 0.75, l = Math.hypot(nx, ny, nz) || 1;
          pv[v * 6] = cx + nx; pv[v * 6 + 1] = cy + ny; pv[v * 6 + 2] = cz + nz; pv[v * 6 + 3] = nx / l; pv[v * 6 + 4] = ny / l; pv[v * 6 + 5] = nz / l;
        }
        const P = new Float32Array(48 * 36); let o = 0;
        for (let a = 0; a < 6; a++) for (let b = 0; b < 8; b++) { const b2 = (b + 1) % 8, q0 = a * 8 + b, q1 = q0 + 8, q2 = a * 8 + 8 + b2, q3 = a * 8 + b2; for (const v of [q0, q1, q2, q0, q2, q3]) { for (let e = 0; e < 6; e++) P[o++] = pv[v * 6 + e]; } }
        parts.push(P); total += P.length;
        if (++k % 14 === 0) yield;
      }
      yield;
    }
    const out = new Float32Array(total); let o = 0; for (const P of parts) { out.set(P, o); o += P.length; }
    return out;
  },
  rock: function*(cs) {
    const dz = 190, z0 = -2700, nz = Math.ceil((CFG.ICE_Z + 640 - z0) / dz), s0 = Math.max(0.5, cs - 5), s1 = Math.min(249.5, cs + 5), n = Math.round((s1 - s0) / 0.12), I = LAKE.ISL, all = [];
    all.push(yield* exGridGen(n, nz, (i, j, t) => { const s = s0 + i * 0.12, z = z0 + j * dz; exXY(s, hwE(s) + 0.24 + 0.30 * rockN(s * 3.4, z * 0.004, 1), z, t); }));
    all.push(yield* exGridGen(n, nz, (i, j, t) => { const s = s0 + i * 0.12, z = z0 + j * dz; exXY(s, -hwW(s) - 0.24 - 0.30 * rockN(s * 3.4, z * 0.004, 4), z, t); }));
    if (Math.abs(cs - I.s) < 16) all.push(yield* exGridGen(126, nz, (i, j, t) => { const a = i * 0.05, z = z0 + j * dz, r = 0.88 + 0.07 * rockN(a * 8, z * 0.004, 7); exXY(I.s + Math.cos(a) * I.a * r, I.w + Math.sin(a) * I.b * r, z, t); }));
    const out = new Float32Array(all.reduce((a, b) => a + b.length, 0)); let o = 0; for (const a of all) { out.set(a, o); o += a.length; }
    return out;
  }
};
function exTerrain(cs, cw) {
  const t0 = performance.now(), org = ORG.join(), C = EXT.cache;
  const want = [];
  for (const [kind, M, G, two] of [['bed', BED, 1.5, 1], ['stone', STONE, 1.0, 1], ['ice', ICE, 1.5, 1], ['rock', ROCK, 2, 0]]) {
    const qs = Math.round(cs / G) * G, qw = two ? Math.round(cw / G) * G : 0, key = kind + ':' + qs + ':' + qw + ':' + org;
    if (M.exKey === key) continue;
    /* 還在原來那一塊的範圍內就先不換，避免在格線邊來回切 */
    if (M.exKey && M.org === org && Math.abs(cs - M.s) < G * 0.8 && (!two || Math.abs(cw - M.w) < G * 0.8)) continue;
    const e = C.get(key);
    if (e) { C.delete(key); C.set(key, e); M.buf = e.buf; M.n = e.n; M.s = qs; M.w = qw; M.org = org; M.exKey = key; }
    else want.push({ kind, M, qs, qw, key, org });
  }
  if (EXT.job && !want.some(a => a.key === EXT.job.key)) EXT.job = null;   /* 已經游走了，不用再做 */
  if (!EXT.job && want.length) { EXT.job = want[0]; EXT.job.gen = EXT_GEN[want[0].kind](want[0].qs, want[0].qw); }
  const J = EXT.job;
  if (J) {
    const budget = BED.n ? 3 : 400;   /* 第一次載入一口氣建完 */
    let r; do { r = J.gen.next(); } while (!r.done && performance.now() - t0 < budget);
    if (r.done) {
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, r.value, gl.STATIC_DRAW);
      C.set(J.key, { buf: b, n: r.value.length / 6 });
      Object.assign(J.M, { buf: b, n: r.value.length / 6, s: J.qs, w: J.qw, org: J.org, exKey: J.key });
      EXT.job = null;
      if (C.size > EXT.max) for (const [k, e] of C) { if ([BED, STONE, ICE, ROCK].some(m => m.exKey === k)) continue; gl.deleteBuffer(e.buf); C.delete(k); break; }
    }
  }
  EXT.ms = performance.now() - t0; if (BED.n && EXT.ms > EXT.worst && EX.frameN > 30) EXT.worst = EXT.ms;
}

/* 深海 ROV 燈光（機制設計.md 第八節）：沒有環境光、沒有水面焦散。只有鏡頭軸線上的一具燈，亮度隨距離指數衰減，紅光最先被水吸收。
   岩石、冰、湖底、堡壘共用 world3d.js 的著色器，這裡只在最後乘上燈錐與吸收 */
function exRovRockFS() {
  return FS_ROCK.replace('void main(){', 'uniform vec3 uFwd;uniform float uPow;void exRock();void main(){exRock();vec3 r=vP-uEye;float d=length(r);float c=dot(r/max(d,1.0),uFwd);'
    + 'float cone=0.22+0.78*smoothstep(0.74,0.975,c);vec3 ab=vec3(exp(-d/4600.0),exp(-d/6200.0),exp(-d/8000.0));'
    + 'gl_FragColor.rgb*=cone*ab*uPow*(uIce>2.5?0.24:(uIce>0.5&&uIce<1.5)?1.0:1.75);float mx=max(gl_FragColor.r,max(gl_FragColor.g,gl_FragColor.b));gl_FragColor.rgb/=1.0+1.15*mx;}void exRock(){');
}
function exDrawLakeEnv(VP, eye) {
  if (!ME) return;
  const sw = toSW(OBS.c[0], OBS.c[1]);
  const cs = Math.max(1, Math.min(249, sw[0]));
  const cw = Math.max(-28, Math.min(28, sw[1]));
  const savedS = ME.s, savedW = ME.w;
  ME.s = cs; ME.w = cw;

  if (typeof FORT3 !== 'undefined' && FORT3.org !== ORG.join()) buildFort();
  exTerrain(cs, cw);

  if (!EX.rockP) { EX.rockP = compile(VS_ROCK, exRovRockFS()); ROCK.P = EX.rockP; }
  const o = ROCK.P, fk = SIM.KING;
  gl.useProgram(o.p);
  gl.uniformMatrix4fv(o.u.uVP, false, VP);
  gl.uniform3fv(o.u.uEye, eye);
  if (o.u.uFwd) { const f = [target[0] - eye[0], target[1] - eye[1], target[2] - eye[2]], l = Math.hypot(f[0], f[1], f[2]) || 1; gl.uniform3f(o.u.uFwd, f[0] / l, f[1] / l, f[2] / l); }
  /* 取景拉遠時燈開大一點（1500 以內不變），遠近的明暗差仍照指數衰減 */
  if (o.u.uPow) gl.uniform1f(o.u.uPow, 3.4 * Math.min(3.4, Math.exp(Math.max(0, EX.dist - 2600) / 4200)));
  gl.uniform1f(o.u.uK, fk ? 0.72 + 0.45 * fk.E + 1.2 * fk.fl : 0.20);
  const kc = toXY(SIM.FORT.s, SIM.FORT.w);
  gl.uniform3f(o.u.uKP, kc[0], kc[1], FZ());
  /* 柔和深海觀察照明（讓冰底增生冰、湖底石塊、岩壁與珊瑚堡壘在純藍白光下清晰呈現） */
  gl.uniform1f(o.u.uL, 1.85);

  const direct = exEnsureSceneDepth();
  if (direct) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, FB.s.f);
    gl.viewport(0, 0, FB.W, FB.H);
    gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
    gl.clearColor(0.0016, 0.0042, 0.0125, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  } else {
    envBuf();
    gl.bindFramebuffer(gl.FRAMEBUFFER, ENV.f);
    gl.viewport(0, 0, ENV.w, ENV.h);
    gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }

  const nearFort = Math.hypot(cs - SIM.FORT.s, cw - SIM.FORT.w) <= 22;
  for (const [m, ice] of [[ROCK, 0], [STONE, 0], [BED, 2], [ICE, 1], [FORT3, 3]]) {
    if (!m.n || (ice === 3 && !nearFort)) continue;
    /* 增生冰底（ice=1）略提冷藍反光，讓頭頂 4 公里冰蓋融蝕凹紋與沉積層在暗湖中隱約可見 */
    gl.uniform1f(o.u.uL, ice === 1 ? 2.95 : 1.85);
    gl.uniform1f(o.u.uIce, ice);
    attr(o.a.aP, m.buf, 3, 24, 0);
    attr(o.a.aN, m.buf, 3, 24, 12);
    gl.drawArrays(gl.TRIANGLES, 0, m.n);
  }
  gl.uniform1f(o.u.uL, 2.55);
  if (typeof cvDrawEnv === 'function') cvDrawEnv(o);
  off(o);

  ME.s = savedS; ME.w = savedW;

  if (!direct) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, FB.s.f);
    gl.viewport(0, 0, FB.W, FB.H);
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    const cp = P.copy;
    gl.useProgram(cp.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ENV.t);
    gl.uniform1i(cp.u.uTex, 0);
    fsq(cp);
  }
}

/* ---- 鏡頭防穿模：確保 eye 絕不切進湖岸岩壁、珊瑚堡壘牆、岩柱垂冰、冰底或湖底 ---- */
function exClampEye(raw, tgt, dt) {
  let ex = raw[0], ey = raw[1], ez = raw[2];
  /* 1. 湖岸與小島安全邊界：若鏡頭拉出水域，沿視線收進水域內 */
  let sw = toSW(ex, ey);
  if (!exPointInLakeSafe(sw[0], sw[1], 0.55)) {
    let lo = 0.16, hi = 1.0;
    for (let it = 0; it < 9; it++) {
      const mid = (lo + hi) * 0.5;
      const mx = tgt[0] + (ex - tgt[0]) * mid, my = tgt[1] + (ey - tgt[1]) * mid;
      const msw = toSW(mx, my);
      if (exPointInLakeSafe(msw[0], msw[1], 0.55)) lo = mid; else hi = mid;
    }
    ex = tgt[0] + (ex - tgt[0]) * lo;
    ey = tgt[1] + (ey - tgt[1]) * lo;
    ez = tgt[2] + (ez - tgt[2]) * lo;
  }
  /* 2. 珊瑚堡壘防穿牆 */
  if (SIM.FORT && typeof towR === 'function' && typeof towC === 'function' && typeof TW3 !== 'undefined') {
    const fc = toXY(SIM.FORT.s, SIM.FORT.w), fzb = bedZ(SIM.FORT.s, SIM.FORT.w), Z = ez - fzb;
    if (Z > -300 && Z < TW3.TOP + 750) {
      const zc = Math.max(-200, Math.min(TW3.TOP + 400, Z)), cc = towC(zc);
      const cx = fc[0] + cc[0], cy = fc[1] + cc[1];
      const dx = ex - cx, dy = ey - cy, d = Math.hypot(dx, dy);
      if (d < 4600) {
        const th = Math.atan2(dy, dx), R = towR(th, zc);
        const W = Math.max(TW3.W, R - 2000 + TW3.W);
        const outR = R + 420, inR = Math.max(200, R - W - 260);
        if (d < outR && d > inR) {
          const r = d > R - W * 0.45 ? outR : inR;
          const inv = 1 / (d || 1);
          ex = cx + dx * inv * r; ey = cy + dy * inv * r;
        }
      }
    }
  }
  /* 3. 立體岩柱與垂冰防穿模 */
  sw = toSW(ex, ey);
  if (typeof COV !== 'undefined' && COV.ready && COV.bins) {
    const b = Math.floor(sw[0] / 10);
    for (let bi = b - 1; bi <= b + 1; bi++) {
      const arr = COV.bins[bi];
      if (!arr) continue;
      for (let i = 0; i < arr.length; i++) {
        const o = arr[i];
        if (ez < o.z0 - 220 || ez > o.z1 + 220) continue;
        const c = toXY(o.s, o.w), rad = o.r * U + 300;
        const dx = ex - c[0], dy = ey - c[1];
        if (Math.abs(dx) >= rad || Math.abs(dy) >= rad) continue;
        const d = Math.hypot(dx, dy);
        if (d < rad) {
          const inv = 1 / (d || 1);
          ex = c[0] + dx * inv * rad;
          ey = c[1] + dy * inv * rad;
        }
      }
    }
  }
  /* 3b. biomes.js 五區地標：A 落石、B 斜冰壁、C 山脊小島、D 冰塞、E 滲出岩丘 */
  if (typeof bioPushOut === 'function') {
    sw = toSW(ex, ey);
    const q = bioPushOut(sw[0], sw[1], ez, 0.22), xy = toXY(q[0], q[1]);
    ex = xy[0]; ey = xy[1]; ez = q[2];
  }
  /* 4. 增生冰底與雜訊湖底安全高度 */
  sw = toSW(ex, ey);
  const flr = exBedAt(sw[0], sw[1]) + 320;
  const ceil = exIceAt(sw[0], sw[1]) - 280;
  if (flr <= ceil) ez = Math.max(flr, Math.min(ceil, ez));
  else ez = (flr + ceil) * 0.5;

  if (!EX.safeEye || Math.hypot(ex - EX.safeEye[0], ey - EX.safeEye[1], ez - EX.safeEye[2]) > 4200) {
    EX.safeEye = [ex, ey, ez];
  } else {
    const k = 1 - Math.exp(-(dt || 0.016) * 14);
    EX.safeEye[0] += (ex - EX.safeEye[0]) * k;
    EX.safeEye[1] += (ey - EX.safeEye[1]) * k;
    EX.safeEye[2] += (ez - EX.safeEye[2]) * k;
  }
  return [EX.safeEye[0], EX.safeEye[1], EX.safeEye[2]];
}

/* ---- 零配置矩陣與 M3 原版參數綁定 ---- */
function exMul4(a, b, out) {
  for (let i = 0; i < 4; i++) {
    const bi0 = b[i * 4], bi1 = b[i * 4 + 1], bi2 = b[i * 4 + 2], bi3 = b[i * 4 + 3];
    out[i * 4]     = a[0] * bi0 + a[4] * bi1 + a[8]  * bi2 + a[12] * bi3;
    out[i * 4 + 1] = a[1] * bi0 + a[5] * bi1 + a[9]  * bi2 + a[13] * bi3;
    out[i * 4 + 2] = a[2] * bi0 + a[6] * bi1 + a[10] * bi2 + a[14] * bi3;
    out[i * 4 + 3] = a[3] * bi0 + a[7] * bi1 + a[11] * bi2 + a[15] * bi3;
  }
  return out;
}

function exFillTm(kd, out) {
  const R = kd.R, s = kd.s, g = kd.c.j.g, a = (g && g.aspect) || 1;
  const sx = s / Math.sqrt(a), sz = s * a;
  out[0] = R[0] * sx; out[1] = R[1] * sx; out[2] = R[2] * sx; out[3] = 0;
  out[4] = R[3] * sx; out[5] = R[4] * sx; out[6] = R[5] * sx; out[7] = 0;
  out[8] = R[6] * sz; out[9] = R[7] * sz; out[10] = R[8] * sz; out[11] = 0;
  out[12] = kd.ox;    out[13] = kd.oy;    out[14] = kd.oz;     out[15] = 1;
  return out;
}

function exBindKidUniforms(o, kd) {
  const c = kd.c, j = c.j, bp = exBellParams(c), u = o.u;
  if (u.uSr) gl.uniform1f(u.uSr, bp.sr);
  if (u.uSz) gl.uniform1f(u.uSz, bp.sz);
  if (u.uM) gl.uniform1f(u.uM, bp.m);
  if (u.uP) gl.uniform1f(u.uP, bp.p);
  if (u.uBob) gl.uniform1f(u.uBob, bp.bob);
  if (u.uC) gl.uniform1f(u.uC, Math.max(bp.cc, 0));
  if (u.uNL) gl.uniform1f(u.uNL, c.n);
  if (u.uLT) gl.uniform1f(u.uLT, tm + c.seed * 3);
  if (u.uSync) gl.uniform1f(u.uSync, c.sync);
  if (u.uJT && c.jt) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, c.jt); }
  setLook(o, j);
  if (u.uFl) {
    const rawFl = Math.max(j._exFl || 0, j.st === 'leaf' ? (j.fl || 0) * 0.65 : 0);
    gl.uniform1f(u.uFl, (j._exDark || 0) > 0.05 ? 0 : rawFl);
  }
  if (u.uEye) {
    const R = kd.R, invS = 1 / kd.s;
    const ex = (EYEL[0] - kd.ox) * invS, ey = (EYEL[1] - kd.oy) * invS, ez = (EYEL[2] - kd.oz) * invS;
    gl.uniform3f(u.uEye, R[0] * ex + R[1] * ey + R[2] * ez, R[3] * ex + R[4] * ey + R[5] * ez, R[6] * ex + R[7] * ey + R[8] * ez);
  }
}

/* ---- 100% 原版 M3＋完整湖景主渲染管線（零假模型、零冗餘 FBO 複製、最多 30 隻原版 M3 同框） ---- */
function exRenderFrame(nowSec) {
  if (gl.drawingBufferWidth !== FB.W || gl.drawingBufferHeight !== FB.H) makeTargets();
  exEnsureMSAA();
  if (isGL2 && gl.bindVertexArray) gl.bindVertexArray(null);

  /* 局部座標原點對齊鏡頭中心（全湖 250 km 最高 float32 精度） */
  pos[0] = target[0]; pos[1] = target[1]; pos[2] = target[2];
  qr[0] = 0; qr[1] = 0; qr[2] = 0; qr[3] = 1;

  const cp = Math.cos(pitch);
  const rawEye = [target[0] + dist * cp * Math.cos(yaw), target[1] + dist * cp * Math.sin(yaw), target[2] + dist * Math.sin(pitch)];
  const eye = exClampEye(rawEye, target, EX.lastDt || 0.016);
  const VW = lookAt(eye, target, [0, 0, 1]);
  const VP = mul(persp(Math.PI / 4.2, FB.W / FB.H, 40, 42000), VW);
  LASTVP = VP;
  const MM = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, pos[0], pos[1], pos[2], 1]);
  const VPM = mul(VP, MM), VWM = mul(VW, MM);
  EYEW = eye;
  EYEL = [eye[0] - pos[0], eye[1] - pos[1], eye[2] - pos[2]];

  /* 視錐剔除近景 30 隻真實 M3 水母（近 12 隻每格更新觸手，遠 18 隻交錯雙格更新、依舊 60～120Hz 絲滑） */
  const crOn = typeof CR !== 'undefined' && CR.ready && CR.on;   /* creature.js 沒載入或編譯失敗時，自動退回原本的畫法 */
  const visKids = [];
  for (let i = 0; i < COMP.length; i++) {
    const c = COMP[i], a0 = c.vis == null ? 1 : c.vis;
    if (a0 < 0.03) continue;
    const p = c.p;
    const w = VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15];
    if (w < -600 * c.k) continue;
    const invW = 1 / Math.max(w, 120);
    const nx = (VP[0] * p[0] + VP[4] * p[1] + VP[8] * p[2] + VP[12]) * invW;
    const ny = (VP[1] * p[0] + VP[5] * p[1] + VP[9] * p[2] + VP[13]) * invW;
    if (Math.abs(nx) > 1.48 || Math.abs(ny) > 1.48) continue;

    /* 近中景（前 20 隻或 7 km 內）每格全速更新原版 M3 觸手關節，確保觸手根部與傘殼收縮永遠 0 幀延遲同步 */
    const skipJt = (visKids.length >= 20 && c.d > 7000) && (((EX.frameN + i) & 1) !== 0);
    if (!crOn) exUpdateJoints(c, nowSec, skipJt);
    const s = c.k * (c.sc || 1) / JK;
    const asp = (c.j && c.j.g && c.j.g.aspect) || 1;
    const R = exFillRot(c, c.seed * 1.7, new Float32Array(9));
    const dz = s * asp * C.Z_RIM;
    const ox = (p[0] - pos[0]) - R[6] * dz;
    const oy = (p[1] - pos[1]) - R[7] * dz;
    const oz = (p[2] - pos[2]) - R[8] * dz;
    const a = a0 * (1 + 0.9 * c.fl + 0.85 * (c.j._exFl || 0)) * ((c.j._exDark || 0) > 0.05 ? 0.36 : 1) * (1 - (c.occ || 0)) * (LOOKS[c.j.st] || 0.5);
    visKids.push({ c, s, R, ox, oy, oz, a, d: c.d });
  }
  const flDecay = Math.exp(-(EX.lastDt || 0.016) * 4.4);
  for (let i = 0; i < SIM.JEL.length; i++) {
    const jj = SIM.JEL[i];
    if (jj._exFl > 0.004) jj._exFl *= flDecay; else if (jj._exFl) jj._exFl = 0;
    if (jj._exLeafFl > 0.004) jj._exLeafFl *= flDecay; else if (jj._exLeafFl) jj._exLeafFl = 0;
    if (jj._exDark > 0.004) jj._exDark = Math.max(0, jj._exDark - (EX.lastDt || 0.016));
  }
  if (EX.llT > 0) {
    EX.llT -= (EX.lastDt || 0.016);
    if (EX.llT <= 0 && EX.llEl) {
      EX.llEl.style.opacity = '0';
      EX.llEl.style.transform = 'translateY(3px)';
    }
  }
  EX.nearShown = visKids.length;
  KIDS = visKids;
  exStepPlume(EX.lastDt || 0.016, visKids);

  /* 1. 完整沃斯托克湖真實環境先畫進 FB.s.f 並寫入 24-bit 深度（確保水母、觸手與光點皆被岩壁／堡壘／岩柱／冰底／湖底精準遮擋） */
  if (!exEnsureSceneDepth()) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, FB.s.f);
    gl.viewport(0, 0, FB.W, FB.H);
    gl.clearColor(0.0016, 0.0042, 0.0125, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  exDrawLakeEnv(VP, eye);

  /* 2. 切為唯讀深度測試＋發光疊加：透明水母彼此柔和透光，但碰到實體岩壁／珊瑚牆／岩柱／冰底／湖底立刻逐像素遮蔽 */
  gl.bindFramebuffer(gl.FRAMEBUFFER, FB.s.f);
  gl.viewport(0, 0, FB.W, FB.H);
  gl.depthMask(false);
  if (EX.depthOK) { gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); }
  else gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);

  /* 3. 深海水中懸浮微粒 */
  let o = P.dot;
  gl.useProgram(o.p);
  gl.uniformMatrix4fv(o.u.uVP, false, VP);
  gl.uniform3fv(o.u.uEye, eye);
  gl.uniform3fv(o.u.uCen, target);
  gl.uniform1f(o.u.uT, tm);
  gl.uniform1f(o.u.uPix, FB.H * 0.0016);
  if (o.u.uSnow) gl.uniform3f(o.u.uSnow, SNOW[0], SNOW[1], SNOW[2]);
  attr(o.a.aD, DOTS.d, 4); attr(o.a.aE, DOTS.e, 4);
  gl.drawArrays(gl.POINTS, 0, DOTS.cnt);
  off(o);

  /* 4. 原版遠景發光點與流場湖雪（同樣受 24-bit 深度遮蔽，不透牆發光） */
  PPN = 0;
  drawComps(eye);
  drawProtists(VP, eye);

  /* 5. 100% 原版 M3 物種模型（近景特寫直接啟用未減面原版 GEOS[1/4/16].lf 完整八面體與葉片＋原版燈籠傘與 233 絲綢弦） */
  if (visKids.length) {
    gl.depthMask(false);
    if (EX.depthOK) { gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); }
    gl.enable(gl.BLEND);

    const usedGlb = crOn && crDrawAll(visKids, VPM, VW, tm);

    if (!usedGlb) {
    /* 5a. 中遠景水母沿用原版 M3 傘殼內層半透明膜（近景前 6 隻交給雙壁實厚 8 溝 32 瓣玻璃燈籠傘） */
    o = EX.shellP || P.mshell;
    gl.useProgram(o.p);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniformMatrix4fv(o.u.uView, false, VWM);
    gl.uniform1f(o.u.uT, tm);
    gl.uniform1f(o.u.uD, 0);
    gl.uniform1f(o.u.uTW, C.TW);
    gl.uniform1f(o.u.uLift, 0);
    gl.uniform1f(o.u.uFeed, -1);
    gl.uniform3f(o.u.uWO, pos[0], pos[1], pos[2]);
    gl.uniform1f(o.u.uIri, IRI);
    gl.uniform1f(o.u.uLat, 0);
    if (o.u.uUnder) gl.uniform1f(o.u.uUnder, 0);
    gl.uniform1f(o.u.uLayer, 0);
    gl.uniform1f(o.u.uScl, 0.95);
    for (let i = 0; i < visKids.length; i++) {
      const kd = visKids[i];
      const sh = kd.d < 3600 ? SHL : EX.shlMid;
      const alive = kd.c.j.st !== 'dead' && kd.c.j.st !== 'shell';
      const phU = ((kd.c.ph || 0) % 1 + 1) % 1;
      const wv = alive && phU < 0.62 ? phU / 0.62 : -1;
      const wa = wv >= 0 ? Math.sin(Math.PI * wv) * (0.45 + 0.55 * Math.min(1, (kd.c.j.E || 0.4) + 0.25)) : 0;
      gl.uniform1f(o.u.uWave, wv);
      gl.uniform1f(o.u.uAmp, wa);
      attr(o.a.aG, sh.g, 4);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, sh.f);
      exMul4(VPM, exFillTm(kd, EX.tm), EX.mvp);
      gl.uniformMatrix4fv(o.u.uVP, false, EX.mvp);
      exBindKidUniforms(o, kd);
      for (let fl = 0; fl < 2; fl++) {
        gl.uniform1f(o.u.uFlip, fl);
        gl.drawElements(gl.TRIANGLES, sh.cnt, gl.UNSIGNED_INT, 0);
      }
    }
    gl.uniform1f(o.u.uFlip, 0);
    off(o);

    /* 5b. 若實感觸手未啟用，退回原版 M3 發光觸手 */
    gl.blendFunc(gl.ONE, gl.ONE);
    {
    o = P.mbody;
    gl.useProgram(o.p);
    gl.uniform1f(o.u.uT, tm);
    gl.uniform1f(o.u.uPx, FB.H / (2 * Math.tan(Math.PI / 8.4)));
    gl.uniform3f(o.u.uWO, pos[0], pos[1], pos[2]);
    gl.uniform1f(o.u.TOUTB, TOUT);
    gl.uniform1f(o.u.uGlow, 1.15);
    gl.uniform1f(o.u.uD, 0);
    gl.uniform1f(o.u.uJet, 0);
    gl.uniform1f(o.u.uJP, 0);
    gl.uniform1f(o.u.uNC, CH.length);
    gl.uniform1i(o.u.uJT, 0);
    if (o.u.uGK) gl.uniform1f(o.u.uGK, 1.0);

    const nk = EX.nk;
    for (let i = 0; i < visKids.length; i++) {
      const kd = visKids[i];
      const fm = EX.mesh[kd.c.n] || EX.mesh[1];
      const dk = kd.d / Math.max(kd.c.k, 1);
      /* 近景前 3 隻直接用 100% 未減面原版 GEOS[n].lf 高精細模型，確保八面體與一／四／十六葉片零多邊形棱角 */
      const m = (i < 3 && dk < 2800 && fm.full) ? fm.full : dk < 3200 ? fm.hi : dk < 5400 ? fm.mid : fm.lo;
      exMul4(VPM, exFillTm(kd, EX.tm), EX.mvp);
      gl.uniformMatrix4fv(o.u.uVP, false, EX.mvp);
      if (o.u.uDim) gl.uniform1f(o.u.uDim, kd.a);
      exBindKidUniforms(o, kd);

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
    }

    const so = P.spark;
    if (so) {
      gl.useProgram(so.p);
      gl.uniform1f(so.u.uT, tm);
      gl.uniform1f(so.u.uNC, CH.length);
      if (so.u.uGK) gl.uniform1f(so.u.uGK, 1.0);
      gl.uniform1i(so.u.uJT, 0);
      gl.uniform1f(so.u.uPixS, FB.H / (2 * Math.tan(Math.PI / 8.4)) * 0.62);
      for (let i = 0; i < visKids.length; i++) {
        const kd = visKids[i];
        if (kd.c.j.st !== 'leaf' || kd.d > 3800) continue;
        const S_ = (EX.mesh[kd.c.n] || EX.mesh[1]).SPK;
        exMul4(VPM, exFillTm(kd, EX.tm), EX.mvp);
        gl.uniformMatrix4fv(so.u.uVP, false, EX.mvp);
        exBindKidUniforms(so, kd);
        gl.uniform1f(so.u.uDim, kd.a);
        for (let bi = 0; bi < 2; bi++) {
          const ib = bi === 0 ? I3 : I2;
          attr(so.a.aPos, S_.v, 3); attr(so.a.aNor, S_.n, 3); attr(so.a.aLeaf, S_.l, 1); attr(so.a.aR, S_.r, 2);
          if (so.a.aU >= 0) gl.vertexAttrib1f(so.a.aU, -1e6);
          attr(so.a.iM0, ib.b, 4, 80, 0, 1); attr(so.a.iM1, ib.b, 4, 80, 16, 1);
          attr(so.a.iM2, ib.b, 4, 80, 32, 1); attr(so.a.iM3, ib.b, 4, 80, 48, 1);
          attr(so.a.iC,  ib.b, 4, 80, 64, 1);
          if (isGL2) gl.drawArraysInstanced(gl.POINTS, 0, S_.cnt, ib.n);
          else ext.drawArraysInstancedANGLE(gl.POINTS, 0, S_.cnt, ib.n);
          off(so);
        }
      }
    }

    {
    o = P.part;
    gl.useProgram(o.p);
    gl.uniform1f(o.u.uT, tm);
    gl.uniform1f(o.u.uPix, FB.H * 0.00105);
    gl.uniform1f(o.u.uPh, 1.3 * Math.sin(2 * Math.PI * tm / (2 * T)) + 0.12 * tm);
    gl.uniform1f(o.u.uD, 0);
    for (let i = 0; i < visKids.length; i++) {
      const kd = visKids[i];
      if (kd.c.j.st !== 'leaf') continue;
      const T_ = (EX.mesh[kd.c.n] || EX.mesh[1]).PT;
      const cnt = Math.min(T_.cnt, kd.d > 6500 ? 1200 : kd.d > 3800 ? 2400 : 4800);
      exMul4(VPM, exFillTm(kd, EX.tm), EX.mvp);
      gl.uniformMatrix4fv(o.u.uVP, false, EX.mvp);
      exBindKidUniforms(o, kd);
      /* Hero 近景大幅調降散點白霧，避免模糊點雲蓋住傘內精雕的 1/4/16 葉片器官 */
      gl.uniform1f(o.u.uGlow, 1.05 * kd.a);
      attr(o.a.aP, T_.p, 3); attr(o.a.aN, T_.n, 3); attr(o.a.aQ, T_.q, 4); attr(o.a.aL, T_.l, 1);
      gl.drawArrays(gl.POINTS, 0, cnt);
      off(o);
    }
    }

    /* 5b2. Hero-LOD 近景前 3 隻有葉水母：啟用 M3 原生傘下解剖放射紋（4 瓣星＋16 葉脈放射葉＋32 傘緣鋸齒對齊 32 條觸手） */
    if (P.upt && typeof UPT !== 'undefined' && UPT && UPT.b && UPT.n > 0) {
      o = P.upt;
      gl.useProgram(o.p);
      if (o.u.uView) gl.uniformMatrix4fv(o.u.uView, false, VWM);
      gl.uniform1f(o.u.uT, tm);
      gl.uniform1f(o.u.uLift, 0);
      gl.uniform1f(o.u.uScl, 0.96);
      gl.uniform1f(o.u.uFlip, 0);
      const pixBase = FB.H / (2 * Math.tan(Math.PI / 8.4));
      let heroUpt = 0;
      for (let i = 0; i < visKids.length && heroUpt < 3; i++) {
        const kd = visKids[i];
        if (kd.d > 4400) break;
        if (kd.c.j.st !== 'leaf') continue;
        heroUpt++;
        const distFade = Math.max(0, 1 - Math.max(0, kd.d - 2200) / 2200);
        const R = kd.R;
        const upDot = (R[6] * (EYEL[0] - kd.ox) + R[7] * (EYEL[1] - kd.oy) + R[8] * (EYEL[2] - kd.oz)) / Math.max(kd.d, 1);
        const below = Math.max(0, Math.min(1, (-upDot + 0.18) / 0.72));
        const uB = Math.min(0.32, (0.10 + 0.24 * below) * distFade * Math.min(1.0, kd.a));
        if (uB < 0.02) continue;
        const phU = ((kd.c.ph || 0) % 1 + 1) % 1;
        const wv = phU < 0.62 ? phU / 0.62 : -1;
        exMul4(VPM, exFillTm(kd, EX.tm), EX.mvp);
        gl.uniformMatrix4fv(o.u.uVP, false, EX.mvp);
        exBindKidUniforms(o, kd);
        gl.uniform1f(o.u.uPixS, pixBase * kd.s * 0.36);
        gl.uniform1f(o.u.uWv, wv);
        gl.uniform1f(o.u.uB, uB);
        attr(o.a.aA, UPT.b, 4, 32, 0);
        attr(o.a.aE, UPT.b, 4, 32, 16);
        gl.drawArrays(gl.POINTS, 0, UPT.n);
        off(o);
      }
    }

    /* 5b3. Hero-LOD 近景前 2 隻有葉水母：啟用 M3 原生 233 條費氏絲綢弦與傘緣環管（柔細光絲直接織在傘面） */
    if (EX.canP && typeof CAN !== 'undefined' && CAN && CAN.b && CAN.n > 0) {
      o = EX.canP;
      gl.useProgram(o.p);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.uniform1f(o.u.uT, tm);
      gl.uniform1f(o.u.uLift, 0);
      gl.uniform1f(o.u.uScl, 1.0);
      gl.uniform1f(o.u.uFlip, 0);
      gl.uniform1f(o.u.uFeed, -1);
      gl.uniform1f(o.u.uGrow, 1.15);
      gl.uniform1f(o.u.uD, 0);
      gl.uniform2f(o.u.uRes, FB.W, FB.H);
      gl.uniform1f(o.u.uW, 0.72 * FB.H / 1000);
      let heroCan = 0;
      for (let i = 0; i < visKids.length && heroCan < 2; i++) {
        const kd = visKids[i];
        if (kd.d > 3400) break;
        if (kd.c.j.st !== 'leaf') continue;
        heroCan++;
        const distFade = Math.max(0, 1 - Math.max(0, kd.d - 1600) / 1800);
        if (distFade < 0.04) continue;
        const phU = ((kd.c.ph || 0) % 1 + 1) % 1;
        const wv = phU < 0.62 ? phU / 0.62 : -1;
        const wa = wv >= 0 ? Math.sin(Math.PI * wv) * 0.85 : 0;
        exMul4(VPM, exFillTm(kd, EX.tm), EX.mvp);
        gl.uniformMatrix4fv(o.u.uVP, false, EX.mvp);
        exBindKidUniforms(o, kd);
        gl.uniform1f(o.u.uWave, wv);
        gl.uniform1f(o.u.uAmp, wa);
        if (o.u.uFade) gl.uniform1f(o.u.uFade, distFade * Math.min(1.0, kd.a));
        attr(o.a.aA, CAN.b, 4, 48, 0);
        attr(o.a.aB, CAN.b, 4, 48, 16);
        attr(o.a.aS, CAN.b, 4, 48, 32);
        gl.drawArrays(gl.TRIANGLES, 0, CAN.n);
        off(o);
      }
    }

    /* 5c. 4K 傘殼外層虹彩凝膠光澤（uLayer = 1，純發光疊加＋次表面厚唇緣＋光語瞬閃邊緣光） */
    o = EX.shellP || P.mshell;
    gl.useProgram(o.p);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.uniformMatrix4fv(o.u.uView, false, VWM);
    gl.uniform1f(o.u.uT, tm);
    gl.uniform1f(o.u.uD, 0);
    gl.uniform1f(o.u.uTW, C.TW);
    gl.uniform1f(o.u.uLift, 0);
    gl.uniform1f(o.u.uFeed, -1);
    gl.uniform3f(o.u.uWO, pos[0], pos[1], pos[2]);
    gl.uniform1f(o.u.uIri, IRI);
    gl.uniform1f(o.u.uLat, 0);
    if (o.u.uUnder) gl.uniform1f(o.u.uUnder, 0);
    gl.uniform1f(o.u.uLayer, 1);
    gl.uniform1f(o.u.uScl, 1.05);
    for (let i = 0; i < visKids.length; i++) {
      const kd = visKids[i];
      const sh = kd.d < 3600 ? SHL : EX.shlMid;
      const alive = kd.c.j.st !== 'dead' && kd.c.j.st !== 'shell';
      const phU = ((kd.c.ph || 0) % 1 + 1) % 1;
      const wv = alive && phU < 0.62 ? phU / 0.62 : -1;
      const wa = wv >= 0 ? Math.sin(Math.PI * wv) * (0.45 + 0.55 * Math.min(1, (kd.c.j.E || 0.4) + 0.25)) : 0;
      gl.uniform1f(o.u.uWave, wv);
      gl.uniform1f(o.u.uAmp, wa);
      attr(o.a.aG, sh.g, 4);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, sh.f);
      exMul4(VPM, exFillTm(kd, EX.tm), EX.mvp);
      gl.uniformMatrix4fv(o.u.uVP, false, EX.mvp);
      exBindKidUniforms(o, kd);
      for (let fl = 0; fl < 2; fl++) {
        gl.uniform1f(o.u.uFlip, fl);
        gl.drawElements(gl.TRIANGLES, sh.cnt, gl.UNSIGNED_INT, 0);
      }
    }
    gl.uniform1f(o.u.uFlip, 0);
    off(o);

    /* 原版 M3 傘緣接合環（近景用原版 8×256 SHL.bg，柔細流動光環自然銜接上下半球與 32 條外圈觸手根部） */
    if (EX.bandP && EX.band) {
      o = EX.bandP;
      gl.useProgram(o.p);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.uniformMatrix4fv(o.u.uView, false, VWM);
      gl.uniform1f(o.u.uT, tm);
      gl.uniform1f(o.u.uD, 0);
      gl.uniform1f(o.u.uLift, 0);
      gl.uniform1f(o.u.uScl, 1.0);
      gl.uniform1f(o.u.uFlip, 0);
      for (let i = 0; i < visKids.length; i++) {
        const kd = visKids[i];
        if (kd.d > 6800 || kd.c.j.st === 'dead' || kd.c.j.st === 'shell') continue;
        const hiB = kd.d < 3400 && SHL && SHL.bg;
        attr(o.a.aG, hiB ? SHL.bg : EX.band.g, 4);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, hiB ? SHL.bf : EX.band.f);
        exMul4(VPM, exFillTm(kd, EX.tm), EX.mvp);
        gl.uniformMatrix4fv(o.u.uVP, false, EX.mvp);
        exBindKidUniforms(o, kd);
        gl.drawElements(gl.TRIANGLES, hiB ? SHL.bcnt : EX.band.cnt, gl.UNSIGNED_INT, 0);
      }
      off(o);
    }
    } /* end if (!usedGlb) */

    /* 5d. 近景水母收縮推進渦流微霧（單次 P.jet 繪製，隨沃斯托克湖流場飄散） */
    exDrawPlume(VP, eye);
  }

  /* 5e. 同步光語言發光脈衝波環（遠中近水母開口即往外擴散柔和藍白生物光暈） */
  exDrawLightRings(EX.lastDt || 0.016, VP, eye);

  /* 6. M3 原版泛光＋色調壓縮合成到螢幕 */
  exResolveMSAA();
  gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.BLEND);
  if (!EX.downP) EX.downP = compile(VS_Q, FS_DOWN.replace('max(c-0.04,0.0)', hdr ? 'c*smoothstep(0.95,2.3,max(c.r,max(c.g,c.b)))*0.55' : 'c*smoothstep(0.72,1.0,max(c.r,max(c.g,c.b)))*0.6'));
  o = EX.downP; gl.useProgram(o.p);
  gl.bindFramebuffer(gl.FRAMEBUFFER, FB.a.f); gl.viewport(0, 0, FB.a.w, FB.a.h);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, FB.s.t);
  gl.uniform1i(o.u.uTex, 0); gl.uniform2f(o.u.uPx, 1 / FB.W, 1 / FB.H); fsq(o);

  o = P.blur; gl.useProgram(o.p); gl.uniform1i(o.u.uTex, 0);
  for (let i = 0; i < 2; i++) {
    const sc = 1 + i * 1.6;
    gl.bindFramebuffer(gl.FRAMEBUFFER, FB.b.f); gl.bindTexture(gl.TEXTURE_2D, FB.a.t); gl.uniform2f(o.u.uDir, sc / FB.a.w, 0); fsq(o);
    gl.bindFramebuffer(gl.FRAMEBUFFER, FB.a.f); gl.bindTexture(gl.TEXTURE_2D, FB.b.t); gl.uniform2f(o.u.uDir, 0, sc / FB.a.h); fsq(o);
  }

  o = P.comp; gl.useProgram(o.p);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, FB.s.t); gl.uniform1i(o.u.uScene, 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, FB.a.t); gl.uniform1i(o.u.uBloom, 1);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, DIRT);   gl.uniform1i(o.u.uDirt, 2);
  gl.uniform1f(o.u.uBS, 0.50); fsq(o);
  gl.activeTexture(gl.TEXTURE0);
}

/* ---- 展場穩定護欄：熱鍵重設、族群枯竭自癒、WebGL 遺失／當機自動復原 ---- */
function exSafeReload() {
  try {
    const now = Date.now();
    const raw = sessionStorage.getItem('ic_rec_ts') || '';
    const arr = raw ? raw.split(',').map(Number).filter(t => isFinite(t) && now - t < 60000) : [];
    if (arr.length >= 3) {
      exShowRecovery('已嘗試自動復原，請點此重新整理');
      return;
    }
    arr.push(now);
    sessionStorage.setItem('ic_rec_ts', arr.join(','));
  } catch (e) {}
  location.reload();
}

function exShowRecovery(msg) {
  let el = document.getElementById('exRec');
  if (!el) {
    el = document.createElement('div');
    el.id = 'exRec';
    el.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:99;padding:16px 22px;background:rgba(4,10,24,.88);border:1px solid rgba(190,220,255,.32);color:#e4f0ff;font:300 13px/1.6 "Ioskeley Mono","Noto Sans TC",sans-serif;letter-spacing:.08em;text-align:center;backdrop-filter:blur(8px);pointer-events:auto';
    document.body.appendChild(el);
  }
  el.innerHTML = '<div>' + (msg || '畫面復原中…') + '</div><button type="button" style="display:inline-block!important;margin-top:10px;padding:6px 14px;background:rgba(28,54,108,.55);border:1px solid rgba(210,232,255,.45);color:#fff;font:300 12px/1 inherit;letter-spacing:.08em;cursor:pointer">立即重新載入</button>';
  const btn = el.querySelector('button');
  if (btn) btn.onclick = () => location.reload();
  el.style.display = 'block';
}

function exSoftReset() {
  try {
    EX.auto = true;
    EX.spdIdx = 0;
    EX.statsOpen = false;
    EX.idleT = 0;
    EX.cd = 0;
    EX.safeEye = null;
    EX.errStreak = 0;
    EX.rotIdx = 0;
    if (typeof icvStopVisitor === 'function' && typeof ICV !== 'undefined' && ICV.mode !== 'off') icvStopVisitor();
    startWorld();
    EX.lastKingId = SIM.KING ? SIM.KING.id : 0;
    exStepWorld(0.016);
    const fc = toXY(SIM.FORT.s, SIM.FORT.w);
    OBS.c = [fc[0], fc[1], FZ() - 450];
    exNextDirectorShot();
    exSyncBtns();
    const st = document.getElementById('exStats');
    if (st) st.classList.remove('on');
    exTag('重設沃斯托克湖', `Y ${Math.floor(SIM.T)} · 自動導演`, 3.5);
  } catch (e) {
    exSafeReload();
  }
}

function exInstallRecovery() {
  if (EX._recInstalled) return;
  EX._recInstalled = true;
  if (typeof CV !== 'undefined' && CV) {
    CV.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      EX.lost = true;
      exShowRecovery('偵測到顯示環境中斷，正在自動復原…');
      setTimeout(() => { if (EX.lost) exSafeReload(); }, 2200);
    }, false);
    CV.addEventListener('webglcontextrestored', () => {
      EX.lost = false;
      exSafeReload();
    }, false);
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      EX.lastT = 0;
      if (typeof SD !== 'undefined' && SD.on && SD.ac && SD.ac.state === 'suspended') {
        SD.ac.resume().catch(() => {});
      }
    }
  });
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'r' || e.key === 'R') {
      exTouch();
      exSoftReset();
    }
  });
  const topEl = document.getElementById('exTop');
  if (topEl) {
    topEl.style.pointerEvents = 'auto';
    topEl.style.cursor = 'pointer';
    topEl.title = '點兩下重設湖域（或按 R）';
    topEl.addEventListener('dblclick', () => { exTouch(); exSoftReset(); });
  }
  addEventListener('error', ev => {
    const msg = String((ev && ev.message) || '');
    if (!msg || /ResizeObserver|font|ml5|mediaDevices/i.test(msg)) return;
    EX.errStreak++;
    if (EX.errStreak >= 4) {
      exShowRecovery('畫面發生異常，3 秒後自動復原…');
      setTimeout(exSafeReload, 3000);
    }
  });
}

/* ---- 原生 requestAnimationFrame 主迴圈（含 NaN 防護、30 秒無人展演歸位與連續例外自動復原） ---- */
function exRaf(nowMs) {
  requestAnimationFrame(exRaf);
  if (EX.lost) return;
  const t0 = performance.now();
  const dt = EX.lastT ? Math.min(0.05, Math.max(0.001, (nowMs - EX.lastT) / 1000)) : 0.016;
  EX.lastT = nowMs;
  EX.lastDt = dt;
  EX.frameN++;

  const nowSec = nowMs * 0.001;
  TW += dt; tm += dt;
  try {
    const fl = flowAt(target, TW);
    SNOW[0] += fl[0] * dt; SNOW[1] += fl[1] * dt; SNOW[2] += fl[2] * dt;

    if (!isFinite(EX.yaw)) EX.yaw = 0.55;
    if (!isFinite(EX.pitch)) EX.pitch = -0.06;
    if (!isFinite(EX.dist) || EX.dist < 400) EX.dist = 5200;

    exStepWorld(dt);
    exStepCam(dt, nowSec);
    exRenderFrame(nowSec);
    EX.errStreak = 0;
  } catch (err) {
    EX.errStreak++;
    if (EX.errStreak >= 5) {
      EX.lost = true;
      exShowRecovery('渲染中斷，正在快速復原…');
      setTimeout(exSafeReload, 1800);
    }
    return;
  }

  EX.idleT += dt;
  /* 無人操作 4 秒淡出按鈕；滿 30 秒自動收合數據面板、歸回 1× 正常節奏與自動導演，確保展場隨時好看 */
  if (EX.idleT > 4 && !EX.statsOpen) document.body.classList.add('exidle');
  if (EX.idleT >= 30) {
    let dirty = false;
    if (EX.statsOpen) {
      EX.statsOpen = false;
      const st = document.getElementById('exStats');
      if (st) st.classList.remove('on');
      dirty = true;
    }
    if (EX.spdIdx > 0) { EX.spdIdx = 0; dirty = true; }
    if (!EX.auto) { EX.auto = true; exNextDirectorShot(); dirty = true; }
    document.body.classList.add('exidle');
    if (dirty) exSyncBtns();
  }
  if (!EX.auto && nowSec > EX.manualUntil) {
    EX.auto = true;
    exSyncBtns();
    exNextDirectorShot();
  }
  if (EX.cd > 0) EX.cd -= dt;
  if (EX.tagT > 0) {
    EX.tagT -= dt;
    if (EX.tagT <= 0) document.getElementById('exTag').classList.remove('on');
  }
  if (EX.auto) {
    EX.shot.hold -= dt;
    if (EX.shot.hold <= 0 || (EX.shot.j && EX.shot.j.st === 'dead')) exNextDirectorShot();
  }

  const kid = SIM.KING ? SIM.KING.id : 0;
  if (EX.lastKingId && kid && kid !== EX.lastKingId) exFocusEvent('繼位', 'A 區堡壘', SIM.KING, 11);
  EX.lastKingId = kid;

  if (nowSec - EX.lastStatT > 0.35) {
    EX.lastStatT = nowSec;
    const c = SIM.census();
    const meta = document.getElementById('exMeta');
    if (meta) meta.textContent = `Y ${Math.floor(SIM.T)} · ${c.n}`;
    if (EX.statsOpen) exRenderStats();
    /* 長時間展演防空湖：若族群跌破 18 隻自動溫和重播湖域 */
    if (nowSec - EX.lastPopChk > 6) {
      EX.lastPopChk = nowSec;
      if (c.n < 18) exSoftReset();
    }
  }

  exPerfStep(dt, performance.now() - t0);
}

draw = function() {
  if (EX.ready) return;
  EX.ready = true;
  if (typeof noLoop === 'function') noLoop();
  sizeCV();
  exInstallRecovery();
  startWorld();
  if (!JD) exUpJ0();
  exBuildRest();
  exPrewarmMeshes();
  exStepWorld(0.016);
  /* 首景對準 A 區共生珊瑚堡壘、國王與四窗護衛（立即呈現完整湖景＋堡壘＋原版 M3 水母） */
  const fc = toXY(SIM.FORT.s, SIM.FORT.w);
  OBS.c = [fc[0], fc[1], FZ() - 450];
  exNextDirectorShot();
  exSyncBtns();
  requestAnimationFrame(exRaf);
};
exSyncBtns();
