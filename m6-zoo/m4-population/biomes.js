/* ================= IceCore 五區地標與 Space Colonization 菌膜（v3，2026-12-19 agy） ================= */
/* 嚴格遵守機制設計.md 與交接檔五區表、純藍白配色、單格耗時 <= 2 ms、不修改 exhibit.js：
 *   - A 北端（zone=1）：平滑融蝕冰底扇貝凹坑、冰川落石堆、最高密度緩降湖雪食物幕。
 *   - B 西岸接地線（zone=2）：平滑曲面斜壓冰壁（冰蓋往下壓至岩床，含斜平面精準碰撞）、岸外 5 km 窄食物帶。
 *   - C 中央山脊（zone=3）：淺層橫斷岩脊群峰＋西側 2005 小島岩基與冰裙、窄通道強流（FLOW_HOOK 加速＋高速拉絲湖雪）。
 *   - D 南盆（zone=4）：最深最暗平坦盆底＋凍結冰底、南端一體成型圓弧冰塞出口與冰肋、幾乎無食物。
 *   - E 東岸（zone=5）：陡峭岩坡、4 處化學滲出點（LAKE.SEEPS）、Space Colonization 細密白色絲狀菌膜朝滲出點生長、上升熱擾動氣柱。
 * 碰撞對接（因 m3-creature/sketch.js 已宣告 const BIO，狀態物件採 BIOME，仍嚴格遵守 BIO／bio 前綴）：
 *   - 公開全域 BIOME.colliders、BIOME.bins、bioHit(s, w, z, radKm)、bioPushOut(s, w, z, radKm) 供 Claude Code 穿模系統使用。
 *   - 自動將實體地標註冊進 COV.bins，並以覆寫鏈包住 exStepWorld、hitWall，確保水母與鏡頭不穿地標。
 * 全域名稱皆以 BIO／bio 開頭。 */

var BIOME = {
  ready: false,
  covSynced: false,
  colliders: [],
  bins: {},
  aHollows: [],
  aDropstones: [],
  bWall: null,
  cPeaks: [],
  cIsland: null,
  dPlug: null,
  eSeeps: [],
  rockBuf: null, rockN: 0,
  iceBuf: null,  iceN: 0,
  matBuf: null,  matN: 0,
  s: 1e9, w: 1e9, org: '',
  drawMs: 0,
  partMs: 0,
  stepMs: 0,
  ms: 0,
  zoneIdx: -1,
  urlZoneDone: false,
  landmarks: []
};

function bioHash(a, b) {
  var x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function bioBedAt(s, w) {
  var z = (typeof zoneQ === 'function' ? zoneQ(s, w) : 0) || 4;
  if (typeof bedMesh === 'function') return bedMesh(s, w, z);
  if (typeof bedZ === 'function') return bedZ(s, w);
  return -3200;
}

function bioIceAt(s, w) {
  if (typeof iceZ === 'function') return iceZ(s, w);
  return typeof ZICE !== 'undefined' ? ZICE : 600;
}

function bioAddCollider(c) {
  BIOME.colliders.push(c);
  var s0 = c.shape === 'slopeW' ? c.s0 : (c.s - (c.r || 0.5) - 1);
  var s1 = c.shape === 'slopeW' ? c.s1 : (c.s + (c.r || 0.5) + 1);
  var b0 = Math.floor(s0 / 10), b1 = Math.floor(s1 / 10);
  for (var b = b0; b <= b1; b++) {
    if (!BIOME.bins[b]) BIOME.bins[b] = [];
    BIOME.bins[b].push(c);
  }
}

/* 同步實體圓柱地標至 COV.bins（讓既有 exEnforceEnvClearance 與 exClampEye 立即避開，不動 exhibit.js） */
function bioSyncToCover() {
  if (BIOME.covSynced || !BIOME.ready) return;
  if (typeof COV === 'undefined' || !COV.ready || typeof cvAddObs !== 'function') return;
  BIOME.covSynced = true;
  for (var i = 0; i < BIOME.colliders.length; i++) {
    var c = BIOME.colliders[i];
    if (c.shape === 'cyl' && c.solid !== false) {
      cvAddObs({
        kind: 'bio_' + c.kind,
        ice: c.ice ? 1 : 0,
        s: c.s,
        w: c.w,
        r: c.r,
        z0: c.z0,
        z1: c.z1,
        seed: 700 + i * 13,
        crev: false,
        _bio: true
      });
    }
  }
}

/* ---- Space Colonization 演算法：在 E 區陡峭岩坡上朝化學滲出點長出細密有機白色絲狀菌膜 ---- */
function bioGrowSpaceColMat(seepS, seepW, seed) {
  var sRng = seed * 131 + 17;
  var rand = function() {
    sRng = (sRng * 16807) % 2147483647;
    return (sRng - 1) / 2147483646;
  };

  /* 128 顆吸引點分布於滲出點周圍陡峭岩坡，朝滲出中心密集收斂 */
  var attrs = [];
  var nAttr = 128;
  for (var i = 0; i < nAttr; i++) {
    var ang = rand() * 6.2831853;
    var rad = 0.05 + Math.pow(rand(), 1.45) * 0.96;
    var as = seepS + Math.cos(ang) * rad * 1.12;
    var aw = seepW + Math.sin(ang) * rad * 0.85;
    if (typeof hwE === 'function') {
      var limE = hwE(as) - 0.16;
      if (aw > limE) aw = limE - rand() * 0.22;
    }
    var az = bioBedAt(as, aw) + 64 + Math.exp(-rad * 2.8) * 340 + rand() * 65;
    attrs.push({ s: as, w: aw, z: az, alive: true });
  }

  /* 10 處岩坡外緣起點，像真實深海 Beggiatoa 白色絲狀菌絲朝化學滲出點輻射生長 */
  var nodes = [];
  var nRoots = 10;
  for (var r = 0; r < nRoots; r++) {
    var ra = (r / nRoots) * 6.2831853 + (rand() - 0.5) * 0.28;
    var rr = 0.84 + rand() * 0.26;
    var rs = seepS + Math.cos(ra) * rr * 1.08;
    var rw = seepW + Math.sin(ra) * rr * 0.82;
    if (typeof hwE === 'function') {
      var limR = hwE(rs) - 0.20;
      if (rw > limR) rw = limR;
    }
    var rz = bioBedAt(rs, rw) + 52;
    nodes.push({ s: rs, w: rw, z: rz, parent: -1, depth: 0, tip: true });
  }

  var dKill = 0.085;
  var dInf = 0.46;
  var stepKm = 0.052;
  var zScale = 1 / 1600;
  var maxNodes = 260;

  for (var iter = 0; iter < 68 && nodes.length < maxNodes; iter++) {
    var pullS = new Float32Array(nodes.length);
    var pullW = new Float32Array(nodes.length);
    var pullZ = new Float32Array(nodes.length);
    var pullN = new Uint16Array(nodes.length);

    for (var ai = 0; ai < attrs.length; ai++) {
      var at = attrs[ai];
      if (!at.alive) continue;
      var best = -1, bestD = dInf;
      for (var ni = 0; ni < nodes.length; ni++) {
        var nd = nodes[ni];
        var ds = at.s - nd.s, dw = at.w - nd.w, dz = (at.z - nd.z) * zScale;
        var d = Math.hypot(ds, dw, dz);
        if (d < dKill) {
          at.alive = false;
          best = -1;
          break;
        }
        if (d < bestD) { bestD = d; best = ni; }
      }
      if (best >= 0 && at.alive) {
        var bn = nodes[best];
        var dds = at.s - bn.s, ddw = at.w - bn.w, ddz = (at.z - bn.z) * zScale;
        var inv = 1 / (bestD || 1e-4);
        pullS[best] += dds * inv;
        pullW[best] += ddw * inv;
        pullZ[best] += ddz * inv;
        pullN[best]++;
      }
    }

    var grew = 0;
    var curLen = nodes.length;
    for (var j = 0; j < curLen && nodes.length < maxNodes; j++) {
      if (!pullN[j]) continue;
      var p = nodes[j];
      var toS = seepS - p.s, toW = seepW - p.w;
      var toL = Math.hypot(toS, toW) || 1;
      /* 微幅有機波浪偏折＋朝滲出點趨化 */
      var wig = Math.sin(iter * 0.9 + j * 1.7) * 0.14;
      var dx = pullS[j] / pullN[j] + (toS / toL) * 0.34 - (toW / toL) * wig;
      var dy = pullW[j] / pullN[j] + (toW / toL) * 0.34 + (toS / toL) * wig;
      var dz = pullZ[j] / pullN[j] + 0.04;
      var dl = Math.hypot(dx, dy, dz) || 1;
      var ns = p.s + (dx / dl) * stepKm;
      var nw = p.w + (dy / dl) * stepKm;
      var distSeep = Math.hypot(ns - seepS, nw - seepW);
      /* 緊貼陡峭岩坡表面並順著滲出丘緩緩爬升，不僵硬插穿表層石塊 */
      var targetZ = bioBedAt(ns, nw) + 64 + Math.exp(-distSeep * 3.0) * 380;
      var nz = p.z * 0.45 + targetZ * 0.55;
      p.tip = false;
      nodes.push({ s: ns, w: nw, z: nz, parent: j, depth: p.depth + 1, tip: true });
      grew++;
    }
    if (!grew) break;
  }

  var branches = [], tips = [];
  for (var m = 0; m < nodes.length; m++) {
    var nd2 = nodes[m];
    if (nd2.parent >= 0) {
      var pr = nodes[nd2.parent];
      var tFrac = Math.min(1, nd2.depth / 16);
      branches.push({
        s0: pr.s, w0: pr.w, z0: pr.z,
        s1: nd2.s, w1: nd2.w, z1: nd2.z,
        r0: 24 * (1 - tFrac * 0.56),
        r1: 18 * (1 - tFrac * 0.58),
        t: tFrac
      });
    }
    if (nd2.tip) tips.push({ s: nd2.s, w: nd2.w, z: nd2.z + 18 });
  }
  return { branches: branches, tips: tips };
}

/* ---- 初始化五區地標與碰撞資料（全湖執行一次，不改 rules.js 與 exhibit.js） ---- */
function bioInit() {
  if (BIOME.ready || typeof inLake !== 'function' || typeof hwW !== 'function') return;
  BIOME.ready = true;
  BIOME.colliders = [];
  BIOME.bins = {};
  BIOME.aHollows = [];
  BIOME.aDropstones = [];
  BIOME.cPeaks = [];
  BIOME.eSeeps = [];

  var fortS = (typeof SIM !== 'undefined' && SIM.FORT) ? SIM.FORT.s : 44;
  var fortW = (typeof SIM !== 'undefined' && SIM.FORT) ? SIM.FORT.w : 0;

  /* 1. A 北端（zone=1, s < 76）：冰底融蝕凹坑＋冰川落石堆（避開珊瑚堡壘 >= 10.5 km） */
  var aHollowSpots = [
    [23.5, -2.8, 1.85], [26.8, -0.6, 1.95], [20.5, 1.4, 1.65],
    [29.5, -5.2, 1.75], [59.0, -5.5, 1.75], [64.0, 4.4, 1.70]
  ];
  for (var ai = 0; ai < aHollowSpots.length; ai++) {
    var ah = aHollowSpots[ai];
    if (!inLake(ah[0], ah[1])) continue;
    if (Math.hypot(ah[0] - fortS, ah[1] - fortW) < 10.5) continue;
    var ziA = bioIceAt(ah[0], ah[1]);
    BIOME.aHollows.push({ s: ah[0], w: ah[1], r: ah[2], zi: ziA, depth: 440 + (ai % 3) * 55, seed: 11 + ai * 7 });
    bioAddCollider({
      id: 'A_hollow_' + ai, zone: 1, kind: 'hollow_rim', shape: 'cyl', ice: 1, solid: false,
      s: ah[0], w: ah[1], r: ah[2] * 0.90, z0: ziA - 360, z1: ziA + 260
    });
  }

  var aDropSpots = [
    [23.2, -3.1, 0.58, 720], [24.8, -1.6, 0.78, 960], [26.0, -3.5, 0.52, 640],
    [27.2, -0.8, 0.68, 820], [20.2, 1.0, 0.56, 660],  [30.5, -5.8, 0.64, 760],
    [58.5, -4.5, 0.66, 760], [63.2, 3.8, 0.70, 820],  [66.5, -2.0, 0.58, 660]
  ];
  for (var di = 0; di < aDropSpots.length; di++) {
    var ad = aDropSpots[di];
    if (!inLake(ad[0], ad[1])) continue;
    if (Math.hypot(ad[0] - fortS, ad[1] - fortW) < 10.5) continue;
    var zbA = bioBedAt(ad[0], ad[1]);
    BIOME.aDropstones.push({ s: ad[0], w: ad[1], r: ad[2], h: ad[3], zb: zbA, seed: 31 + di * 17 });
    bioAddCollider({
      id: 'A_drop_' + di, zone: 1, kind: 'dropstone', shape: 'cyl', ice: 0, solid: true,
      s: ad[0], w: ad[1], r: ad[2] * 0.92, z0: zbA - 220, z1: zbA + ad[3]
    });
  }

  /* 2. B 西岸接地線（zone=2, s = 116..220）：平滑斜壓冰壁＋岸外窄食物帶 */
  BIOME.bWall = { s0: 116, s1: 220, topInset: 4.5, botInset: 0.45, bandInset: 5.5 };
  bioAddCollider({
    id: 'B_icewall', zone: 2, kind: 'icewall', shape: 'slopeW', ice: 1, solid: false,
    s0: 116, s1: 220, topInset: 4.5, botInset: 0.45
  });
  for (var bs = 120; bs <= 216; bs += 6) {
    var wEdge = -hwW(bs);
    var zbB = bioBedAt(bs, wEdge + 2.4);
    var ziB = bioIceAt(bs, wEdge + 2.4);
    bioAddCollider({
      id: 'B_wall_col_' + bs, zone: 2, kind: 'icewall_col', shape: 'cyl', ice: 1, solid: true,
      s: bs, w: wEdge + 1.65, r: 1.55, z0: zbB - 200, z1: ziB + 150
    });
  }

  /* 3. C 中央山脊（zone=3, s = 76..114）：淺層橫斷岩脊群峰＋西側 2005 小島岩基 */
  var cRidgeSpots = [
    [86.5, -3.2, 0.85, 1180], [88.2, 3.2, 0.90, 1260], [92.8, -1.6, 0.82, 1140],
    [95.2, 2.4, 0.88, 1220],  [97.8, -0.4, 0.78, 1080],[100.8, 1.4, 0.86, 1180],
    [104.2, -0.8, 0.82, 1120],[106.8, 4.0, 0.86, 1220]
  ];
  for (var ci = 0; ci < cRidgeSpots.length; ci++) {
    var cr = cRidgeSpots[ci];
    if (!inLake(cr[0], cr[1])) continue;
    if (typeof islR === 'function' && islR(cr[0], cr[1]) < 1.35) continue;
    var zbC = bioBedAt(cr[0], cr[1]);
    var ziC = bioIceAt(cr[0], cr[1]);
    var topC = Math.min(ziC - 700, zbC + cr[3]);
    BIOME.cPeaks.push({ s: cr[0], w: cr[1], r: cr[2], h: Math.max(520, topC - zbC), zb: zbC, seed: 53 + ci * 19 });
    bioAddCollider({
      id: 'C_ridge_' + ci, zone: 3, kind: 'ridge', shape: 'cyl', ice: 0, solid: true,
      s: cr[0], w: cr[1], r: cr[2] * 0.90, z0: zbC - 260, z1: topC
    });
  }
  if (typeof LAKE !== 'undefined' && LAKE.ISL) {
    BIOME.cIsland = {
      s: LAKE.ISL.s, w: LAKE.ISL.w, a: LAKE.ISL.a, b: LAKE.ISL.b,
      zb: bioBedAt(LAKE.ISL.s, LAKE.ISL.w + LAKE.ISL.b + 0.5),
      zi: bioIceAt(LAKE.ISL.s, LAKE.ISL.w)
    };
  }

  /* 4. D 南盆（zone=4）：南端一體成型光滑圓弧冰塞出口（s ≈ 238.5..243） */
  var plugS = 238.5;
  var plugCols = [];
  for (var pi = -3; pi <= 3; pi++) {
    var ps = plugS + 1.4 + Math.abs(pi) * 0.65;
    var pw = pi * 2.4;
    if (!inLake(ps, pw)) continue;
    var zbD = bioBedAt(ps, pw);
    var ziD = bioIceAt(ps, pw);
    plugCols.push({ s: ps, w: pw, r: 1.15, zb: zbD, zi: ziD });
    bioAddCollider({
      id: 'D_plug_' + (pi + 3), zone: 4, kind: 'iceplug', shape: 'cyl', ice: 1, solid: true,
      s: ps, w: pw, r: 1.25, z0: zbD - 250, z1: ziD + 220
    });
  }
  BIOME.dPlug = { s: plugS, w: 0, cols: plugCols };

  /* 5. E 東岸（zone=5）：陡峭岩坡＋4 處化學滲出點（LAKE.SEEPS）＋Space Colonization 白色絲狀菌膜 */
  var seeps = (typeof LAKE !== 'undefined' && LAKE.SEEPS) ? LAKE.SEEPS : [[124, 2.4], [147, 2.8], [171, 2.2], [190, 3.0]];
  for (var ei = 0; ei < seeps.length; ei++) {
    var ss = seeps[ei][0];
    var sw = hwE(ss) - seeps[ei][1];
    if (!inLake(ss, sw)) continue;
    var zbE = bioBedAt(ss, sw);
    var mat = bioGrowSpaceColMat(ss, sw, ei + 1);
    BIOME.eSeeps.push({
      id: ei,
      s: ss,
      w: sw,
      zb: zbE,
      zi: bioIceAt(ss, sw),
      moundR: 0.56 + (ei % 2) * 0.08,
      moundH: 480 + (ei % 2) * 80,
      branches: mat.branches,
      tips: mat.tips,
      seed: 131 + ei * 29
    });
    bioAddCollider({
      id: 'E_seep_' + ei, zone: 5, kind: 'seep_vent', shape: 'cyl', ice: 0, solid: true,
      s: ss, w: sw, r: 0.58, z0: zbE - 240, z1: zbE + 520
    });
  }

  /* 五區代表地標取景座標（避開既有柱體、鏡頭開闊且直對主地標） */
  var wB160 = -hwW(160);
  var seep2 = BIOME.eSeeps[1] || BIOME.eSeeps[0];
  BIOME.landmarks = [
    {
      zone: 1, key: 'A', title: 'A 北端 · 融化區', sub: '冰底融蝕凹坑 · 冰川落石 · 最密湖雪',
      s: 24.4, w: -2.2, zRel: 0.46, yaw: 0.68, pitch: -0.04, dist: 2900
    },
    {
      zone: 2, key: 'B', title: 'B 西岸接地線', sub: '斜壓冰壁 · 岸外窄食物帶',
      s: 160.0, w: wB160 + 5.4, zRel: 0.46, yaw: 0.14, pitch: -0.05, dist: 3500
    },
    {
      zone: 3, key: 'C', title: 'C 中央山脊', sub: '淺山脊 · 西側小島 · 窄通道強流',
      s: 97.5, w: -2.0, zRel: 0.52, yaw: 0.40, pitch: -0.04, dist: 3400
    },
    {
      zone: 4, key: 'D', title: 'D 南盆 · 深水結凍區', sub: '最深最暗平坦盆底 · 南端冰塞出口',
      s: 235.5, w: 0.0, zRel: 0.44, yaw: 1.57, pitch: -0.03, dist: 4100
    },
    {
      zone: 5, key: 'E', title: 'E 東岸 · 化學滲出點', sub: '陡峭岩坡 · Space Colonization 絲狀菌膜 · 熱擾動',
      s: seep2 ? seep2.s : 147, w: seep2 ? (seep2.w - 0.35) : (hwE(147) - 3.15), zRel: 0.24, yaw: 3.04, pitch: 0.15, dist: 2650
    }
  ];

  bioSyncToCover();
}

/* ---- 平滑法線網格建構器（消除所有三角稜線與接縫，6-float 格式：[x, y, z, nx, ny, nz]） ---- */
function bioEmitSmoothGrid(out, grid, wrapCol, flipNorm, nScale) {
  var R = grid.length;
  if (R < 2) return;
  var C = grid[0].length;
  if (C < 2) return;
  var sc = nScale || 1;
  var norms = [];
  for (var r = 0; r < R; r++) {
    var nr = [];
    for (var c = 0; c < C; c++) nr.push([0, 0, 0]);
    norms.push(nr);
  }
  var cMax = wrapCol ? C : C - 1;
  var addFace = function(r0, c0, r1, c1, r2, c2) {
    var a = grid[r0][c0], b = grid[r1][c1], p = grid[r2][c2];
    var abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
    var acx = p[0] - a[0], acy = p[1] - a[1], acz = p[2] - a[2];
    var nx = aby * acz - abz * acy;
    var ny = abz * acx - abx * acz;
    var nz = abx * acy - aby * acx;
    if (flipNorm) { nx = -nx; ny = -ny; nz = -nz; }
    norms[r0][c0][0] += nx; norms[r0][c0][1] += ny; norms[r0][c0][2] += nz;
    norms[r1][c1][0] += nx; norms[r1][c1][1] += ny; norms[r1][c1][2] += nz;
    norms[r2][c2][0] += nx; norms[r2][c2][1] += ny; norms[r2][c2][2] += nz;
  };
  for (var r2 = 0; r2 < R - 1; r2++) {
    for (var c2 = 0; c2 < cMax; c2++) {
      var nc = (c2 + 1) % C;
      addFace(r2, c2, r2 + 1, c2, r2 + 1, nc);
      addFace(r2, c2, r2 + 1, nc, r2, nc);
    }
  }
  for (var r3 = 0; r3 < R; r3++) {
    for (var c3 = 0; c3 < C; c3++) {
      var n = norms[r3][c3];
      var ln = Math.hypot(n[0], n[1], n[2]) || 1;
      n[0] = (n[0] / ln) * sc; n[1] = (n[1] / ln) * sc; n[2] = (n[2] / ln) * sc;
    }
  }
  var pushV = function(r_, c_) {
    var p = grid[r_][c_], n = norms[r_][c_];
    out.push(p[0], p[1], p[2], n[0], n[1], n[2]);
  };
  for (var r4 = 0; r4 < R - 1; r4++) {
    for (var c4 = 0; c4 < cMax; c4++) {
      var nc2 = (c4 + 1) % C;
      pushV(r4, c4); pushV(r4 + 1, c4); pushV(r4 + 1, nc2);
      pushV(r4, c4); pushV(r4 + 1, nc2); pushV(r4, nc2);
    }
  }
}

/* 平滑地質岩塊／落石／山脊峰／滲出岩丘 */
function bioAddSmoothMound(out, cx, cy, z0, h, rx, ry, seed, segs, rings, jagged) {
  var S = segs || 10, R = rings || 5;
  var grid = [];
  for (var j = 0; j <= R; j++) {
    var t = j / R;
    var prof = t < 1 ? Math.pow(1 - t * 0.94, 0.70) : 0.04;
    var row = [];
    for (var i = 0; i < S; i++) {
      var a = (i / S) * 6.2831853;
      var n1 = Math.sin(a * 3 + seed + t * 2.2) * 0.16 + Math.cos(a * 5 - seed * 1.3) * 0.09;
      var rr = (1 + n1 * (jagged || 1)) * prof;
      row.push([
        cx + Math.cos(a) * rx * rr,
        cy + Math.sin(a) * ry * rr,
        z0 + h * Math.sin(t * Math.PI * 0.5) * (0.94 + 0.08 * Math.sin(a * 2 + seed))
      ]);
    }
    grid.push(row);
  }
  bioEmitSmoothGrid(out, grid, true, false, 1);
}

/* 平滑冰底融蝕凹坑（扇貝穹頂＋冰藍融唇，零稜角） */
function bioAddMeltHollow(out, cx, cy, zi, rad, depth, seed) {
  var S = 18, R = 6;
  var grid = [];
  for (var j = 0; j <= R; j++) {
    var u = j / R;
    var rCur = rad * (0.14 + 0.86 * u);
    /* 中央平滑上凹成融蝕穹頂，外環柔和下垂成冰唇並平順融入冰底 */
    var zOff = u < 0.70
      ? depth * 0.65 * Math.cos((u / 0.70) * Math.PI * 0.5) - depth * 0.20
      : -depth * (0.20 + 0.52 * Math.sin(((u - 0.70) / 0.30) * Math.PI));
    var row = [];
    for (var i = 0; i < S; i++) {
      var a = (i / S) * 6.2831853;
      var wv = 1 + 0.12 * Math.sin(a * 4 + seed) + 0.06 * Math.cos(a * 7 - seed * 2);
      row.push([
        cx + Math.cos(a) * rCur * wv,
        cy + Math.sin(a) * rCur * wv,
        zi + zOff + 36 * Math.sin(a * 3 + seed + u * 2.2)
      ]);
    }
    grid.push(row);
  }
  bioEmitSmoothGrid(out, grid, true, true, 1);
}

/* Space Colonization 白色絲狀菌膜單支 3 邊細緻管柱（length(vN) > 2.1 → 純淨冷冰白微光） */
function bioAddFilamentTube(out, p0, p1, r0, r1, tFrac) {
  var dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
  var ln = Math.hypot(dx, dy, dz);
  if (ln < 3) return;
  var tx = dx / ln, ty = dy / ln, tz = dz / ln;
  var ux = Math.abs(tz) < 0.9 ? -ty : 1, uy = Math.abs(tz) < 0.9 ? tx : 0, uz = 0;
  var ul = Math.hypot(ux, uy, uz) || 1;
  ux /= ul; uy /= ul; uz /= ul;
  var vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux;
  var nScale = 2.20 + 0.65 * tFrac;
  var a0 = [], a1 = [];
  for (var k = 0; k < 3; k++) {
    var ang = k * 2.0943951;
    var cs = Math.cos(ang), sn = Math.sin(ang);
    var ox = ux * cs + vx * sn, oy = uy * cs + vy * sn, oz = uz * cs + vz * sn;
    a0.push([p0[0] + ox * r0, p0[1] + oy * r0, p0[2] + oz * r0]);
    a1.push([p1[0] + ox * r1, p1[1] + oy * r1, p1[2] + oz * r1]);
  }
  var pushT = function(u, v, w) {
    var abx = v[0] - u[0], aby = v[1] - u[1], abz = v[2] - u[2];
    var acx = w[0] - u[0], acy = w[1] - u[1], acz = w[2] - u[2];
    var nx = aby * acz - abz * acy, ny = abz * acx - abx * acz, nz = abx * acy - aby * acx;
    var nl = Math.hypot(nx, ny, nz) || 1;
    nx = (nx / nl) * nScale; ny = (ny / nl) * nScale; nz = (nz / nl) * nScale;
    out.push(u[0], u[1], u[2], nx, ny, nz, v[0], v[1], v[2], nx, ny, nz, w[0], w[1], w[2], nx, ny, nz);
  };
  for (var m = 0; m < 3; m++) {
    var nm = (m + 1) % 3;
    pushT(a0[m], a0[nm], a1[nm]);
    pushT(a0[m], a1[nm], a1[m]);
  }
}

/* ---- 局部重建目前位置（14.5 km 內）的五區平滑地標網格 ---- */
function bioBuildLocal() {
  if (!BIOME.ready || typeof ME === 'undefined' || !ME) return;
  var rock = [], ice = [], mat = [];
  var cs = ME.s, cw = ME.w;
  var range = 14.5;

  /* 1. A 區融蝕冰坑與冰川落石堆 */
  if (cs < 86) {
    for (var i = 0; i < BIOME.aHollows.length; i++) {
      var h = BIOME.aHollows[i];
      if (Math.hypot(h.s - cs, h.w - cw) > range) continue;
      var hp = toXY(h.s, h.w);
      bioAddMeltHollow(ice, hp[0], hp[1], h.zi, h.r * U, h.depth, h.seed);
    }
    for (var j = 0; j < BIOME.aDropstones.length; j++) {
      var d = BIOME.aDropstones[j];
      if (Math.hypot(d.s - cs, d.w - cw) > range) continue;
      var dp = toXY(d.s, d.w);
      bioAddSmoothMound(rock, dp[0], dp[1], d.zb - 140, d.h + 140, d.r * U, d.r * U * 0.88, d.seed, 10, 4, 1.25);
      bioAddSmoothMound(rock, dp[0] + d.r * U * 0.72, dp[1] - d.r * U * 0.35, d.zb - 90, d.h * 0.48, d.r * U * 0.46, d.r * U * 0.42, d.seed + 5, 8, 3, 1.30);
      bioAddSmoothMound(rock, dp[0] - d.r * U * 0.56, dp[1] + d.r * U * 0.50, d.zb - 90, d.h * 0.38, d.r * U * 0.38, d.r * U * 0.35, d.seed + 9, 8, 3, 1.20);
    }
  }

  /* 2. B 區西岸接地線：平滑曲面連綿斜壓冰壁（冰蓋往下壓至岩床，零稜線接縫） */
  if (BIOME.bWall && cs > 106 && cs < 230 && cw < -hwW(Math.max(116, Math.min(220, cs))) * 0.25) {
    var sMin = Math.max(BIOME.bWall.s0, Math.floor((cs - range) / 1.5) * 1.5);
    var sMax = Math.min(BIOME.bWall.s1, Math.ceil((cs + range) / 1.5) * 1.5);
    var nRow = Math.max(4, Math.min(20, Math.round((sMax - sMin) / 1.4)));
    var nCol = 9;
    var gridB = [];
    for (var r = 0; r <= nRow; r++) {
      var sr = sMin + (sMax - sMin) * (r / nRow);
      var wEdge = -hwW(sr);
      var wTop = wEdge + BIOME.bWall.topInset;
      var wBot = wEdge + BIOME.bWall.botInset;
      var zTop = bioIceAt(sr, wTop) + 140;
      var zBot = bioBedAt(sr, wBot + 0.8) - 260;
      var rowB = [];
      for (var c = 0; c <= nCol; c++) {
        var u = c / nCol;
        var arch = Math.pow(u, 0.84);
        var ripple = 0.24 * Math.sin(sr * 0.55 + u * 4.2) + 0.11 * Math.cos(sr * 1.2 - u * 5.2);
        var wc = wBot + (wTop - wBot) * arch + ripple * Math.sin(u * Math.PI);
        var zc = zBot + (zTop - zBot) * u + 75 * Math.sin(sr * 0.75 + u * 4.6) * Math.sin(u * Math.PI);
        var pxy = toXY(sr, wc);
        rowB.push([pxy[0], pxy[1], zc]);
      }
      gridB.push(rowB);
    }
    bioEmitSmoothGrid(ice, gridB, false, false, 1);
  }

  /* 3. C 區中央山脊群峰＋西側 2005 小島岩基與貼冰凍裙 */
  if (cs > 66 && cs < 126) {
    for (var ci = 0; ci < BIOME.cPeaks.length; ci++) {
      var pk = BIOME.cPeaks[ci];
      if (Math.hypot(pk.s - cs, pk.w - cw) > range) continue;
      var pp = toXY(pk.s, pk.w);
      bioAddSmoothMound(rock, pp[0], pp[1], pk.zb - 220, pk.h + 220, pk.r * U * 1.15, pk.r * U * 0.92, pk.seed, 10, 5, 1.30);
    }
    if (BIOME.cIsland && Math.hypot(BIOME.cIsland.s - cs, BIOME.cIsland.w - cw) < range + 4) {
      var isl = BIOME.cIsland;
      var ip = toXY(isl.s, isl.w);
      bioAddSmoothMound(rock, ip[0], ip[1], isl.zb - 260, (isl.zi - isl.zb) * 0.74, isl.b * U * 1.14, isl.a * U * 1.14, 77, 14, 5, 1.15);
      bioAddMeltHollow(ice, ip[0], ip[1], isl.zi, isl.b * U * 1.38, 360, 88);
    }
  }

  /* 4. D 區南盆：南端一體成型光滑圓弧冰塞出口（連續曲面＋波浪冰肋，零接縫與交插穿片） */
  if (BIOME.dPlug && cs > 218) {
    var ps0 = BIOME.dPlug.s;
    var nSeg = 22, nZ = 8;
    var gridD = [];
    for (var k = 0; k <= nSeg; k++) {
      var f = k / nSeg;
      var sBase = ps0 + 1.4 + 2.4 * Math.sin(f * Math.PI);
      var hw = Math.min(hwW(sBase), hwE(sBase)) * 0.94;
      var wArc = -hw + 2 * hw * f;
      var zBotD = bioBedAt(sBase, wArc) - 240;
      var zTopD = bioIceAt(sBase, wArc) + 200;
      /* 沿著封閉冰塞壁雕出自然直立冰柱肋條（一體成型曲面，絕不重疊穿模） */
      var flute = 0.65 * Math.cos(f * Math.PI * 10) + 0.28 * Math.sin(f * Math.PI * 17);
      var colD = [];
      for (var kz = 0; kz <= nZ; kz++) {
        var uz = kz / nZ;
        var bulge = (0.95 + 0.35 * flute) * Math.sin(uz * Math.PI) + 0.20 * Math.cos(uz * Math.PI * 3 + f * 9);
        var pxyD = toXY(sBase - bulge, wArc);
        colD.push([pxyD[0], pxyD[1], zBotD + (zTopD - zBotD) * uz]);
      }
      gridD.push(colD);
    }
    bioEmitSmoothGrid(ice, gridD, false, false, 1);
  }

  /* 5. E 區東岸：陡峭岩坡＋化學滲出點岩丘＋細密 Space Colonization 白色絲狀菌膜 */
  if (cs > 108 && cs < 216 && cw > 0) {
    for (var ei = 0; ei < BIOME.eSeeps.length; ei++) {
      var sp = BIOME.eSeeps[ei];
      if (Math.hypot(sp.s - cs, sp.w - cw) > range) continue;
      var spXY = toXY(sp.s, sp.w);
      bioAddSmoothMound(rock, spXY[0], spXY[1], sp.zb - 200, sp.moundH + 200, sp.moundR * U, sp.moundR * U * 1.06, sp.seed, 12, 5, 1.25);
      var wallXY = toXY(sp.s, Math.min(hwE(sp.s) - 0.35, sp.w + 1.55));
      bioAddSmoothMound(rock, wallXY[0], wallXY[1], sp.zb - 220, Math.min(2600, (sp.zi - sp.zb) * 0.62), 1.35 * U, 2.2 * U, sp.seed + 19, 10, 5, 1.30);

      for (var bi = 0; bi < sp.branches.length; bi++) {
        var br = sp.branches[bi];
        var aXY = toXY(br.s0, br.w0), bXY = toXY(br.s1, br.w1);
        bioAddFilamentTube(mat, [aXY[0], aXY[1], br.z0], [bXY[0], bXY[1], br.z1], br.r0, br.r1, br.t);
      }
    }
  }

  var upload = function(bufKey, nKey, arr) {
    if (!arr.length) { BIOME[nKey] = 0; return; }
    if (!BIOME[bufKey]) BIOME[bufKey] = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, BIOME[bufKey]);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW);
    BIOME[nKey] = arr.length / 6;
  };
  upload('rockBuf', 'rockN', rock);
  upload('iceBuf', 'iceN', ice);
  upload('matBuf', 'matN', mat);
  BIOME.s = cs;
  BIOME.w = cw;
  BIOME.org = ORG.join();
}

/* ---- 24-bit 深度環境繪製掛鉤（共用已綁定之 ROCK.P，零著色器切換，每格 < 0.6 ms） ---- */
function bioDrawEnv(o) {
  if (!o || typeof ME === 'undefined' || !ME) return;
  var t0 = performance.now();
  if (!BIOME.ready) bioInit();
  if (!BIOME.covSynced) bioSyncToCover();

  var orgKey = ORG.join();
  if (Math.hypot(ME.s - BIOME.s, ME.w - BIOME.w) > 2.8 || BIOME.org !== orgKey) {
    bioBuildLocal();
  }

  if (BIOME.rockN) {
    gl.uniform1f(o.u.uIce, 0);
    gl.uniform1f(o.u.uL, 2.75);
    attr(o.a.aP, BIOME.rockBuf, 3, 24, 0);
    attr(o.a.aN, BIOME.rockBuf, 3, 24, 12);
    gl.drawArrays(gl.TRIANGLES, 0, BIOME.rockN);
  }
  if (BIOME.iceN) {
    gl.uniform1f(o.u.uIce, 1);
    gl.uniform1f(o.u.uL, 3.25);
    attr(o.a.aP, BIOME.iceBuf, 3, 24, 0);
    attr(o.a.aN, BIOME.iceBuf, 3, 24, 12);
    gl.drawArrays(gl.TRIANGLES, 0, BIOME.iceN);
  }
  if (BIOME.matN) {
    var fk = typeof SIM !== 'undefined' ? SIM.KING : null;
    var oldK = fk ? (0.72 + 0.45 * fk.E + 1.2 * fk.fl) : 0.20;
    gl.uniform1f(o.u.uIce, 3);
    gl.uniform1f(o.u.uK, 1.65);
    gl.uniform1f(o.u.uL, 3.1);
    attr(o.a.aP, BIOME.matBuf, 3, 24, 0);
    attr(o.a.aN, BIOME.matBuf, 3, 24, 12);
    gl.drawArrays(gl.TRIANGLES, 0, BIOME.matN);
    gl.uniform1f(o.u.uK, oldK);
    gl.uniform1f(o.u.uL, 2.55);
  }

  BIOME.drawMs = performance.now() - t0;
  BIOME.ms = BIOME.drawMs + BIOME.partMs + BIOME.stepMs;
}

/* ---- 碰撞 API（公開給 Claude Code，並供本檔覆寫鏈防止水母穿過任何地標） ---- */
function bioWallMinW(s, z) {
  if (!BIOME.bWall || s < BIOME.bWall.s0 || s > BIOME.bWall.s1) return -1e9;
  var wEdge = -hwW(s);
  var wTop = wEdge + BIOME.bWall.topInset;
  var wBot = wEdge + BIOME.bWall.botInset;
  var zTop = bioIceAt(s, wTop) + 80;
  var zBot = bioBedAt(s, wBot + 0.8);
  var u = Math.max(0, Math.min(1, (z - zBot) / Math.max(400, zTop - zBot)));
  return wBot + (wTop - wBot) * Math.pow(u, 0.84) + 0.35;
}

function bioHit(s, w, z, radKm) {
  if (!BIOME.ready) return null;
  var rad = radKm || 0.25;
  var b = Math.floor(s / 10);
  var best = null;
  for (var bi = b - 1; bi <= b + 1; bi++) {
    var arr = BIOME.bins[bi];
    if (!arr) continue;
    for (var i = 0; i < arr.length; i++) {
      var c = arr[i];
      if (c.shape === 'slopeW') {
        if (s < c.s0 || s > c.s1) continue;
        var minW = bioWallMinW(s, z) + rad;
        if (w < minW) {
          var penW = minW - w;
          if (!best || penW > best.pen) {
            best = { hit: true, ns: s, nw: minW, nz: z, pen: penW, collider: c };
          }
        }
      } else {
        if (z < c.z0 - 180 || z > c.z1 + 260) continue;
        var lim = c.r + rad;
        var ds = s - c.s, dw = w - c.w;
        if (Math.abs(ds) >= lim || Math.abs(dw) >= lim) continue;
        var d = Math.hypot(ds, dw);
        if (d < lim) {
          var pen = lim - d;
          if (!best || pen > best.pen) {
            var inv = 1 / (d || 1e-4);
            best = { hit: true, ns: c.s + ds * inv * lim, nw: c.w + dw * inv * lim, nz: z, pen: pen, collider: c };
          }
        }
      }
    }
  }
  return best;
}

function bioPushOut(s, w, z, radKm) {
  var curS = s, curW = w, curZ = z;
  for (var it = 0; it < 2; it++) {
    var h = bioHit(curS, curW, curZ, radKm);
    if (!h) break;
    if (typeof inLake !== 'function' || inLake(h.ns, h.nw)) {
      curS = h.ns; curW = h.nw; curZ = h.nz;
    } else break;
  }
  return [curS, curW, curZ];
}

/* ---- 五區特色粒子層（純藍白、ROV 銳利白點湖雪、窄通道快流拉絲、E 區熱擾動氣柱，<= 0.4 ms/格） ---- */
function bioDrawParticles(eye) {
  if (!BIOME.ready || typeof pushP !== 'function' || !eye) return;
  var t0 = performance.now();
  var sw = toSW(eye[0], eye[1]);
  var cs = sw[0], cw = sw[1];
  var zCur = typeof zoneQ === 'function' ? zoneQ(cs, cw) : 0;
  var T = typeof tm !== 'undefined' ? tm : performance.now() * 0.001;

  /* A 北端：食物最多（最密緩降純白湖雪幕） */
  if (cs < 82) {
    var fadeA = cs < 68 ? 1 : Math.max(0, 1 - (cs - 68) / 14);
    var nA = Math.round(160 * fadeA);
    var span = 7200;
    for (var i = 0; i < nA; i++) {
      var hx = bioHash(i * 3.1, 1.7), hy = bioHash(i * 5.3, 2.9), hz = bioHash(i * 7.7, 4.1);
      var px = eye[0] + ((((hx * span - eye[0] + Math.sin(T * 0.25 + i) * 180) % span) + span) % span) - span * 0.5;
      var py = eye[1] + ((((hy * span - eye[1] + Math.cos(T * 0.22 + i * 1.3) * 160) % span) + span) % span) - span * 0.5;
      var pz = eye[2] + ((((hz * 3800 - T * 44 - eye[2]) % 3800) + 3800) % 3800) - 1900;
      var sz = 15 + (i % 4) * 5;
      pushP([px, py, pz], sz, i % 3 === 0 ? [0.94, 0.97, 1.0] : [0.74, 0.88, 1.0], (0.42 + 0.26 * (i % 3 === 0 ? 1 : 0.6)) * fadeA);
    }
  }

  /* B 西岸接地線：岸外 5 km 一條窄窄的純白湖雪食物帶 */
  if (BIOME.bWall && cs > 110 && cs < 226 && cw < -hwW(Math.max(116, Math.min(220, cs))) * 0.2) {
    var nB = 145;
    for (var bi = 0; bi < nB; bi++) {
      var uB = (bi + bioHash(bi * 2.3, 9.1)) / nB;
      var bs = Math.max(116, Math.min(220, cs - 6.0 + uB * 12.0));
      var wCenter = -hwW(bs) + BIOME.bWall.bandInset;
      var bw = wCenter + (bioHash(bi * 4.7, 3.3) - 0.5) * 1.5;
      var xyB = toXY(bs, bw);
      var zbB = bioBedAt(bs, bw), ziB = bioIceAt(bs, bw);
      var fz = ((bioHash(bi * 8.1, 6.2) - T * 0.012) % 1 + 1) % 1;
      var bz = zbB + 260 + fz * Math.max(400, ziB - zbB - 520);
      pushP([xyB[0], xyB[1], bz], 17 + (bi % 3) * 6, [0.92, 0.97, 1.0], 0.52);
    }
  }

  /* C 中央山脊：窄通道強流（高速長拖尾拉絲湖雪流線，一眼辨識急流） */
  if (cs > 72 && cs < 118) {
    var fadeC = cs >= 80 && cs <= 110 ? 1 : Math.max(0, 1 - Math.min(Math.abs(cs - 80), Math.abs(cs - 110)) / 8);
    var nC = Math.round(62 * fadeC);
    for (var ci = 0; ci < nC; ci++) {
      var uC = ((bioHash(ci * 3.7, 11.2) + T * (0.16 + (ci % 4) * 0.03)) % 1 + 1) % 1;
      var sc = 82 + uC * 28;
      var wc = -3.0 + bioHash(ci * 6.1, 2.5) * 8.4;
      if (!inLake(sc, wc)) continue;
      var xyC = toXY(sc, wc);
      var zbC = bioBedAt(sc, wc), ziC = bioIceAt(sc, wc);
      var zc = zbC + 240 + bioHash(ci * 9.3, 5.1) * Math.max(300, ziC - zbC - 480);
      for (var tr = 0; tr < 4; tr++) {
        pushP([xyC[0], xyC[1] + tr * 145, zc], 20 - tr * 4, tr === 0 ? [0.95, 0.98, 1.0] : [0.60, 0.82, 1.0], (0.58 - tr * 0.13) * fadeC);
      }
    }
  }

  /* D 南盆：幾乎沒有食物，只留極稀疏幽暗微點 */
  if (zCur === 4 && cs > 218) {
    for (var di = 0; di < 14; di++) {
      var sd = 228 + bioHash(di * 4.3, 1.9) * 10;
      var wd = (bioHash(di * 7.1, 8.3) - 0.5) * 14;
      if (!inLake(sd, wd)) continue;
      var xyD = toXY(sd, wd);
      var zd = bioBedAt(sd, wd) + 350 + bioHash(di * 2.9, 5.7) * 2000;
      pushP([xyD[0], xyD[1], zd], 12, [0.46, 0.68, 0.96], 0.15);
    }
  }

  /* E 東岸：化學滲出點上升熱擾動氣柱＋細密白色絲狀菌膜微光尖點 */
  if (cs > 110 && cs < 214 && cw > 0) {
    for (var ei = 0; ei < BIOME.eSeeps.length; ei++) {
      var sp = BIOME.eSeeps[ei];
      if (Math.hypot(sp.s - cs, sp.w - cw) > 13.5) continue;
      var spXY = toXY(sp.s, sp.w);
      var colH = Math.min(3400, Math.max(1200, sp.zi - sp.zb - 350));
      for (var k = 0; k < 64; k++) {
        var ph = ((k / 64 + T * (0.13 + (k % 3) * 0.025) + bioHash(k, ei) * 0.3) % 1 + 1) % 1;
        var ang = ph * 8.2 + k * 1.9 + T * 1.05;
        var spread = 65 + ph * 560;
        var pxE = spXY[0] + Math.cos(ang) * spread;
        var pyE = spXY[1] + Math.sin(ang) * spread;
        var pzE = sp.zb + 240 + ph * colH;
        var al = Math.sin(ph * Math.PI) * 0.52;
        pushP([pxE, pyE, pzE], 20 + ph * 34, k % 3 === 0 ? [0.92, 0.97, 1.0] : [0.54, 0.80, 1.0], al);
      }
      for (var ti = 0; ti < sp.tips.length && ti < 56; ti++) {
        var tp = sp.tips[ti];
        var txy = toXY(tp.s, tp.w);
        var pulse = 0.30 + 0.18 * Math.sin(T * 1.3 + ti * 0.7);
        pushP([txy[0], txy[1], tp.z], 16, [0.94, 0.98, 1.0], pulse);
      }
    }
  }

  BIOME.partMs = performance.now() - t0;
  BIOME.ms = BIOME.drawMs + BIOME.partMs + BIOME.stepMs;
}

/* ---- 五區聚焦巡覽（僅在展出模式掛接「五區」鈕、1..5 熱鍵與 ?zone=A..E，不動 exhibit.js） ---- */
function bioFocusZone(zOrKey) {
  if (!BIOME.ready) bioInit();
  if (!BIOME.landmarks.length || typeof EX === 'undefined') return false;
  var lm = null;
  for (var i = 0; i < BIOME.landmarks.length; i++) {
    var it = BIOME.landmarks[i];
    if (it.zone === zOrKey || it.key === String(zOrKey).toUpperCase()) {
      lm = it;
      BIOME.zoneIdx = i;
      break;
    }
  }
  if (!lm) return false;

  var xy = toXY(lm.s, lm.w);
  var zb = bioBedAt(lm.s, lm.w);
  var zi = bioIceAt(lm.s, lm.w);
  var gz = zb + (zi - zb) * lm.zRel;

  if (typeof exTouch === 'function') exTouch();
  if (typeof exTakeManual === 'function') exTakeManual();
  EX.manualUntil = performance.now() / 1000 + 35;
  EX.shot = { k: 'biome', j: null, p: [xy[0], xy[1], gz], hold: 35, dist: lm.dist };
  OBS.c = [xy[0], xy[1], gz];
  OBS.g = [xy[0], xy[1], gz];
  EX.safeEye = null;
  EX.yaw = EX.tYaw = lm.yaw;
  EX.pitch = EX.tPitch = lm.pitch;
  EX.dist = EX.tDist = lm.dist;
  if (typeof exTag === 'function') exTag(lm.title, lm.sub, 5.5);

  var btn = document.getElementById('bioZoneBtn');
  if (btn) btn.textContent = '五區 ' + lm.key;
  return true;
}

/* ---- 覆寫鏈掛鉤（零改動 exhibit.js、world3d.js、cover.js、rules.js） ---- */
var bioDrawEnv0 = typeof cvDrawEnv === 'function' ? cvDrawEnv : null;
cvDrawEnv = function(o) {
  if (bioDrawEnv0) bioDrawEnv0(o);
  bioDrawEnv(o);
};

var bioDrawComps0 = typeof drawComps === 'function' ? drawComps : null;
drawComps = function(eye) {
  if (bioDrawComps0) bioDrawComps0(eye);
  bioDrawParticles(eye);
};

var bioFlow0 = typeof FLOW_HOOK === 'function' ? FLOW_HOOK : null;
FLOW_HOOK = function(s, w, t, base) {
  var v = bioFlow0 ? bioFlow0(s, w, t, base) : (base || [0, 0]);
  if (s >= 78 && s <= 112) {
    var ch = Math.exp(-Math.pow((s - 96) / 11, 2));
    var mul = 1 + 1.45 * ch;
    return [v[0] * mul + 0.55 * ch, v[1] * (1 + 0.35 * ch)];
  }
  return v;
};

if (typeof exStepWorld === 'function') {
  var bioStepWorld0 = exStepWorld;
  exStepWorld = function(dt) {
    bioStepWorld0(dt);
    var t0 = performance.now();
    if (!BIOME.ready) bioInit();
    if (!BIOME.covSynced) bioSyncToCover();
    if (typeof FARLIST !== 'undefined' && FARLIST.length) {
      var lim = Math.min(48, FARLIST.length);
      for (var i = 0; i < lim; i++) {
        var c = FARLIST[i], j = c && c.j;
        if (!j || j.king || j.guard || j.st === 'dead') continue;
        var rad = (typeof cvRad === 'function' ? cvRad(j.st === 'leaf' ? j.n : 0) : 0.22) + 0.10 * (c.k || 1);
        var hit = bioHit(j.s, j.w, c.p[2], rad);
        if (hit && inLake(hit.ns, hit.nw)) {
          j.s = hit.ns;
          j.w = hit.nw;
          var xy = toXY(j.s, j.w);
          c.p[0] = xy[0];
          c.p[1] = xy[1];
        }
      }
    }
    BIOME.stepMs = performance.now() - t0;
  };
}

if (typeof hitWall === 'function') {
  var bioHitWall0 = hitWall;
  hitWall = function(x, y, z) {
    var r = bioHitWall0(x, y, z);
    if (r) return r;
    if (!BIOME.ready) return null;
    var sw = toSW(x, y);
    var rad = typeof ME !== 'undefined' && ME && typeof cvRad === 'function' ? cvRad(ME.st === 'leaf' ? ME.n : 0) : 0.25;
    var h = bioHit(sw[0], sw[1], z, rad);
    if (!h) return null;
    var xy = toXY(h.ns, h.nw);
    var out = [xy[0], xy[1]];
    out._cv = true;
    out._bio = true;
    return out;
  };
}

(function() {
  var bar = document.getElementById('exBar');
  if (bar && typeof EX !== 'undefined') {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'exBtn';
    b.id = 'bioZoneBtn';
    b.textContent = '五區';
    b.title = '依序巡覽 A／B／C／D／E 五區地標（也可按鍵盤 1–5）';
    var autoBtn = document.getElementById('exAutoBtn');
    bar.insertBefore(b, autoBtn ? autoBtn.nextSibling : null);
    b.addEventListener('click', function(e) {
      e.stopPropagation();
      var next = (BIOME.zoneIdx + 1) % 5;
      bioFocusZone(next + 1);
    });
    addEventListener('keydown', function(e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code >= 'Digit1' && e.code <= 'Digit5') {
        bioFocusZone(parseInt(e.code.charAt(5), 10));
      }
    });
  }
  if (typeof exRenderFrame === 'function') {
    var bioRender0 = exRenderFrame;
    exRenderFrame = function(nowSec) {
      if (!BIOME.urlZoneDone && typeof EX !== 'undefined' && EX.ready && typeof ME !== 'undefined' && ME) {
        BIOME.urlZoneDone = true;
        var qz = new URLSearchParams(location.search).get('zone');
        if (qz) bioFocusZone(qz);
      }
      bioRender0(nowSec);
    };
  }
})();
