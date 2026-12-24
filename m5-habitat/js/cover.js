/* ================= 湖中立體掩體：岩柱、冰底垂冰、B／E 區窄縫（2026-12-02 agy） ================= */
/* 來源：機制設計.md 第 14、18 題與交接檔第 919 行（西岸接地線與東岸岩隙：小的進得去、大的進不去）。 */
/* 全域名稱一律以 COV / cv 開頭（避開 M3 的畫布全域 CV）；重用 world3d.js 的 ROCK.P 著色器與 ENV 深度緩衝，純深藍／冰藍材質，不動 m3-creature/。 */

var COV = {
  ready: false,
  obs: [],
  crevs: [],
  bins: {},
  rbuf: null, rn: 0,
  ibuf: null, in_: 0,
  s: 1e9, w: 1e9, org: '',
  inCrevT: 0, blockCrevT: 0
};

function cvHash(a, b) {
  var x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/* 不同階層的水平碰撞半徑（km）：窄縫淨寬 0.44 km（半寬 0.22），一葉 0.13 順暢穿過，四葉 0.30 與十六葉 0.52 會被擋在縫外 */
function cvRad(n) {
  return n >= 16 ? 0.52 : n >= 4 ? 0.30 : 0.13;
}

function cvAddObs(o) {
  COV.obs.push(o);
  var b0 = Math.floor((o.s - o.r - 1) / 10);
  var b1 = Math.floor((o.s + o.r + 1) / 10);
  for (var b = b0; b <= b1; b++) {
    if (!COV.bins[b]) COV.bins[b] = [];
    COV.bins[b].push(o);
  }
}

function cvSpotSafe(s, w, margin) {
  if (typeof inLake !== 'function' || !inLake(s, w)) return false;
  var m = margin || 1.3;
  if (!inLake(s + m, w) || !inLake(s - m, w) || !inLake(s, w + m) || !inLake(s, w - m)) return false;
  if (typeof SIM !== 'undefined' && SIM.FORT && Math.hypot(s - SIM.FORT.s, w - SIM.FORT.w) < 12.5) return false;
  if (typeof LAKE !== 'undefined' && LAKE.ISL && Math.hypot(s - LAKE.ISL.s, w - LAKE.ISL.w) < 5.5) return false;
  return true;
}

function cvInit() {
  if (COV.ready || typeof inLake !== 'function' || typeof bedMesh !== 'function') return;
  COV.ready = true;
  COV.obs = [];
  COV.crevs = [];
  COV.bins = {};

  var pProb = [0, 0.55, 0.68, 0.78, 0.24, 0.82];
  var kProb = [0, 0.72, 0.52, 0.48, 0.72, 0.52];

  /* 一、湖中岩柱（從湖底往上長，各區密度呼應地質） */
  for (var gs = 1; gs < 27; gs++) {
    for (var gw = -3; gw <= 3; gw++) {
      var h = cvHash(gs * 11 + 3, gw * 17 + 5);
      var s = (gs + 0.18 + 0.64 * cvHash(gs + 1, gw * 3)) * 9;
      var w = (gw + 0.15 + 0.70 * cvHash(gs * 5, gw + 2)) * 8;
      var z = zoneQ(s, w);
      if (!z || h > pProb[z] || !cvSpotSafe(s, w, 1.5)) continue;
      var r = 0.42 + 0.36 * cvHash(gs * 7, gw * 13);
      var zb = bedMesh(s, w, z);
      var zi = typeof iceZ === 'function' ? iceZ(s, w) : ZICE;
      var top = Math.min(zi - 650, zb + 2500 + 2300 * cvHash(gs * 19, gw * 23));
      if (top - zb < 1400) continue;
      cvAddObs({ kind: 'pillar', ice: 0, s: s, w: w, r: r, z0: zb - 280, z1: top, seed: gs * 31 + gw * 17, crev: false });
    }
  }

  /* 二、冰底垂冰（從冰頂往下垂，高水層掩體） */
  for (var ks = 1; ks < 22; ks++) {
    for (var kw = -2; kw <= 2; kw++) {
      var hk = cvHash(ks * 29 + 7, kw * 31 + 11);
      var sk = (ks + 0.15 + 0.70 * cvHash(ks * 3 + 9, kw)) * 11;
      var wk = (kw + 0.15 + 0.70 * cvHash(ks, kw * 7 + 4)) * 10;
      var zk = zoneQ(sk, wk);
      if (!zk || hk > kProb[zk] || !cvSpotSafe(sk, wk, 1.6)) continue;
      var rk = 0.46 + 0.34 * cvHash(ks * 13, kw * 19);
      var zbk = bedMesh(sk, wk, zk);
      var zik = typeof iceZ === 'function' ? iceZ(sk, wk) : ZICE;
      var bot = Math.max(zbk + 1200, zik - (1650 + 1450 * cvHash(ks * 23, kw * 29)));
      if (zik - bot < 1100) continue;
      cvAddObs({ kind: 'keel', ice: 1, s: sk, w: wk, r: rk, z0: bot, z1: zik + 160, seed: ks * 41 + kw * 13, crev: false });
    }
  }

  /* 三、B 西岸接地線與 E 東岸崩落區的窄縫（兩座巨岩之間淨寬 0.44 km，只容一葉鑽過） */
  for (var cs = 12; cs <= 22; cs++) {
    for (var side = 0; side < 2; side++) {
      var zWant = side === 0 ? 2 : 5;
      var sc = cs * 10 + 1.5 + 6.5 * cvHash(cs * 3 + side, side * 19 + 7);
      var lim = side === 0 ? -hwW(sc) * 0.72 : hwE(sc) * 0.68;
      var wc = lim + (side === 0 ? 1 : -1) * (2.0 + 4.2 * cvHash(cs * 13, side * 23 + 3));
      if (zoneQ(sc, wc) !== zWant || !cvSpotSafe(sc, wc, 2.2)) continue;
      var ang = cvHash(cs * 37, side * 43) * Math.PI;
      var cr = 0.62;
      var halfDist = cr + 0.22; /* 兩側岩壁間淨寬 0.44 km */
      var dx = Math.cos(ang) * halfDist, dy = Math.sin(ang) * halfDist;
      var s1 = sc + dx, w1 = wc + dy, s2 = sc - dx, w2 = wc - dy;
      if (!inLake(s1, w1) || !inLake(s2, w2)) continue;
      var zbc = Math.min(bedMesh(s1, w1, zWant), bedMesh(s2, w2, zWant));
      var zic = typeof iceZ === 'function' ? iceZ(sc, wc) : ZICE;
      var topC = zic - 320;
      if (topC - zbc < 1800) continue;
      cvAddObs({ kind: 'crevice', ice: 0, s: s1, w: w1, r: cr, z0: zbc - 280, z1: topC, seed: cs * 53 + side * 7 + 1, crev: true });
      cvAddObs({ kind: 'crevice', ice: 0, s: s2, w: w2, r: cr, z0: zbc - 280, z1: topC, seed: cs * 53 + side * 7 + 2, crev: true });
      COV.crevs.push({ s: sc, w: wc, z0: zbc, z1: topC, r: 0.42 });
    }
  }
}

/* 產出一根有機起伏的岩柱或垂冰幾何（位置＋法線共 6 floats，配合 ROCK.P 著色器） */
function cvPushColumn(out, o) {
  var c = toXY(o.s, o.w);
  var R0 = o.r * U;
  var NS = 10, NR = 4;
  var isKeel = o.ice === 1;
  var zStart = isKeel ? o.z1 : o.z0;
  var zEnd = isKeel ? o.z0 : o.z1;
  var rings = [];

  for (var ri = 0; ri <= NR; ri++) {
    var t = ri / NR;
    var z = zStart + (zEnd - zStart) * t;
    /* 底部／根部略寬、自由端微收尖，像真實岩柱與冰稜 */
    var taper = isKeel ? (1.12 - 0.62 * Math.pow(t, 1.35)) : (o.crev ? (1.06 - 0.14 * t) : (1.14 - 0.46 * Math.pow(t, 1.4)));
    var row = [];
    for (var si = 0; si < NS; si++) {
      var a = si / NS * 6.283185;
      var bump = 0.86 + 0.14 * Math.sin(a * 3 + o.seed + t * 2.4) + 0.08 * Math.cos(a * 5 - o.seed * 1.7 + t * 4.1);
      var rad = R0 * taper * bump;
      row.push([c[0] + Math.cos(a) * rad, c[1] + Math.sin(a) * rad, z]);
    }
    rings.push(row);
  }

  function pushTri(A, B, C) {
    var ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2];
    var vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    var l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    out.push(A[0], A[1], A[2], nx, ny, nz, B[0], B[1], B[2], nx, ny, nz, C[0], C[1], C[2], nx, ny, nz);
  }

  for (var r = 0; r < NR; r++) {
    for (var i = 0; i < NS; i++) {
      var j = (i + 1) % NS;
      var A = rings[r][i], B = rings[r][j], C = rings[r + 1][j], D = rings[r + 1][i];
      if (isKeel) { pushTri(A, C, B); pushTri(A, D, C); }
      else { pushTri(A, B, C); pushTri(A, C, D); }
    }
  }
  /* 封閉自由端頂面或底尖 */
  var tip = [c[0], c[1], zEnd + (isKeel ? -R0 * 0.28 : R0 * 0.22)];
  var last = rings[NR];
  for (var k = 0; k < NS; k++) {
    var kn = (k + 1) % NS;
    if (isKeel) pushTri(last[k], last[kn], tip);
    else pushTri(last[k], tip, last[kn]);
  }
}

function cvBuild() {
  cvInit();
  if (!ME || !COV.ready) return;
  var rOut = [], iOut = [];
  var b0 = Math.floor((ME.s - 10) / 10), b1 = Math.floor((ME.s + 10) / 10);
  var seen = new Set();
  for (var b = b0; b <= b1; b++) {
    var arr = COV.bins[b];
    if (!arr) continue;
    for (var i = 0; i < arr.length; i++) {
      var o = arr[i];
      if (seen.has(o)) continue;
      seen.add(o);
      if (Math.hypot(o.s - ME.s, o.w - ME.w) > 9.5) continue;
      if (o.ice === 1) cvPushColumn(iOut, o);
      else cvPushColumn(rOut, o);
    }
  }
  if (!COV.rbuf) COV.rbuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, COV.rbuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(rOut), gl.STATIC_DRAW);
  COV.rn = rOut.length / 6;

  if (!COV.ibuf) COV.ibuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, COV.ibuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(iOut), gl.STATIC_DRAW);
  COV.in_ = iOut.length / 6;

  COV.s = ME.s;
  COV.w = ME.w;
  COV.org = ORG.join();
}

/* 由 world3d.js 的 drawFloor 在 ENV 深度緩衝內呼叫 */
function cvDrawEnv(o) {
  if (!ME) return;
  if (!COV.ready || Math.hypot(ME.s - COV.s, ME.w - COV.w) > 2.2 || COV.org !== ORG.join()) cvBuild();
  if (COV.rn > 0) {
    gl.uniform1f(o.u.uIce, 0);
    attr(o.a.aP, COV.rbuf, 3, 24, 0);
    attr(o.a.aN, COV.rbuf, 3, 24, 12);
    gl.drawArrays(gl.TRIANGLES, 0, COV.rn);
  }
  if (COV.in_ > 0) {
    gl.uniform1f(o.u.uIce, 1);
    attr(o.a.aP, COV.ibuf, 3, 24, 0);
    attr(o.a.aN, COV.ibuf, 3, 24, 12);
    gl.drawArrays(gl.TRIANGLES, 0, COV.in_);
  }
}

/* 檢查 3D 線段 (as,aw,az) -> (bs,bw,bz) 是否被任一根岩柱或垂冰擋住 */
function cvSegmentBlocked(as, aw, az, bs, bw, bz) {
  cvInit();
  var sMin = Math.min(as, bs), sMax = Math.max(as, bs);
  var b0 = Math.floor((sMin - 1) / 10), b1 = Math.floor((sMax + 1) / 10);
  var ds = bs - as, dw = bw - aw, dz = bz - az;
  var len2 = ds * ds + dw * dw;
  if (len2 < 1e-6) return false;
  for (var b = b0; b <= b1; b++) {
    var arr = COV.bins[b];
    if (!arr) continue;
    for (var i = 0; i < arr.length; i++) {
      var o = arr[i];
      if (o.s + o.r < sMin || o.s - o.r > sMax) continue;
      var t = ((o.s - as) * ds + (o.w - aw) * dw) / len2;
      if (t <= 0.04 || t >= 0.96) continue;
      var ps = as + ds * t - o.s, pw = aw + dw * t - o.w;
      var rHit = o.r * 0.92;
      if (ps * ps + pw * pw > rHit * rHit) continue;
      var pz = az + dz * t;
      if (pz >= o.z0 && pz <= o.z1) return true;
    }
  }
  return false;
}

/* 覆寫鏈 1：視線遮擋 huLOS（追兵視線被岩柱或垂冰擋住） */
if (typeof huLOS === 'function') {
  var cvLos0 = huLOS;
  huLOS = function(a, b) {
    if (cvLos0(a, b)) return true;
    return cvSegmentBlocked(a.s, a.w, a.z, b.s, b.w, b.z);
  };
}

/* 覆寫鏈 2：畫面光點遮蔽 hidden3（遠處水母躲在岩柱／垂冰後不穿透發光） */
if (typeof hidden3 === 'function') {
  var cvHid0 = hidden3;
  hidden3 = function(p) {
    if (cvHid0(p)) return 1;
    if (typeof EYEW === 'undefined' || !EYEW) return 0;
    var a = toSW(EYEW[0], EYEW[1]), b = toSW(p[0], p[1]);
    return cvSegmentBlocked(a[0], a[1], EYEW[2], b[0], b[1], p[2]) ? 1 : 0;
  };
}

/* 覆寫鏈 3：玩家碰撞 hitWall（一葉進得去 B／E 區窄縫，四葉與十六葉被擋在外面） */
if (typeof hitWall === 'function') {
  var cvWall0 = hitWall;
  hitWall = function(x, y, z) {
    var hw = cvWall0(x, y, z);
    if (hw) return hw;
    cvInit();
    var q = toSW(x, y), s = q[0], w = q[1];
    var meN = typeof ME !== 'undefined' && ME ? (ME.st === 'leaf' ? ME.n : 0) : 1;
    var rad = cvRad(meN);
    var b = Math.floor(s / 10);
    for (var bi = b - 1; bi <= b + 1; bi++) {
      var arr = COV.bins[bi];
      if (!arr) continue;
      for (var i = 0; i < arr.length; i++) {
        var o = arr[i];
        if (z < o.z0 - 80 || z > o.z1 + 80) continue;
        var ds = s - o.s, dw = w - o.w, lim = o.r + rad;
        if (Math.abs(ds) >= lim || Math.abs(dw) >= lim) continue;
        var d = Math.hypot(ds, dw);
        if (d < lim) {
          var inv = 1 / (d || 1e-4);
          var ns = o.s + ds * inv * lim, nw = o.w + dw * inv * lim;
          if (o.crev && meN >= 4 && typeof SIM !== 'undefined' && SIM.T - COV.blockCrevT > 4) {
            COV.blockCrevT = SIM.T;
            if (typeof say === 'function') say('窄縫太窄，只有一葉進得去');
          }
          var out = toXY(ns, nw);
          out._cv = true;
          return out;
        }
      }
    }
    return null;
  };
}

/* NPC 碰撞（由 rules.js moveJelly 呼叫）：大的被擋在岩柱與窄縫外，一葉與原絲／零葉可穿窄縫 */
function cvCollideNPC(j) {
  cvInit();
  if (!COV.ready || j.st === 'dead' || j.king) return;
  var rad = cvRad(j.st === 'leaf' ? j.n : 0);
  var b = Math.floor(j.s / 10);
  for (var bi = b - 1; bi <= b + 1; bi++) {
    var arr = COV.bins[bi];
    if (!arr) continue;
    for (var i = 0; i < arr.length; i++) {
      var o = arr[i];
      if (j.z < o.z0 || j.z > o.z1) continue;
      var ds = j.s - o.s, dw = j.w - o.w, lim = o.r + rad;
      if (Math.abs(ds) >= lim || Math.abs(dw) >= lim) continue;
      var d = Math.hypot(ds, dw);
      if (d < lim) {
        var inv = 1 / (d || 1e-4);
        var ns = o.s + ds * inv * lim, nw = o.w + dw * inv * lim;
        if (inLake(ns, nw)) { j.s = ns; j.w = nw; }
        j.v *= 0.45;
        j.th = Math.atan2(dw, ds) + ((j.id % 2) ? 0.9 : -0.9);
      }
    }
  }
}

/* 玩家鑽進窄縫時的短提示 */
if (typeof draw === 'function') {
  var cvDraw0 = draw;
  draw = function() {
    cvDraw0();
    if (typeof frameCount === 'undefined' || frameCount % 20 !== 0 || !ME || ME.st !== 'leaf' || ME.n > 1) return;
    if (SIM.T - COV.inCrevT < 8) return;
    for (var i = 0; i < COV.crevs.length; i++) {
      var c = COV.crevs[i];
      if (ME.z >= c.z0 && ME.z <= c.z1 && Math.hypot(ME.s - c.s, ME.w - c.w) < c.r) {
        COV.inCrevT = SIM.T;
        if (typeof say === 'function') say('鑽進窄縫了，大的進不來');
        break;
      }
    }
  };
}
