// ================= IceCore 統一版：非阻塞外星訪客互動（鏡頭手部／滑鼠影子切換） =================
// 依據 m5-habitat/設定.md 三條規則，無縫接在 exhibit.js + flowfield.js 之上：
//   - 預設直接呈現流暢 3D 湖景、原版 M3 族群與流場湖雪，不彈黑幕等待載入。
//   - 點擊右下「訪客」（或網址加 ?cam / ?mouse）啟動外星訪客影子：
//     優先以鏡頭＋ml5 handPose 追蹤手勢（按需載入 ml5，不拖慢初始載入），
//     無鏡頭或未授權時自動降級為滑鼠影子；再次點擊即關閉並釋放鏡頭。
// 全域名稱皆以 ICV／icv 開頭。
var ICV = {
  mode: 'off',       /* off | loading | hand | mouse */
  pts: null,
  seen: -9,
  pres: 0,
  P: null,
  C: null,
  k: 0,
  spd: 0,
  still: 0,
  gone: 99,
  cleared: true,
  lit: 0,
  ld: [0, 0],
  nPeek: 0,
  nHide: 0,
  S: null,
  palm: 0,
  held: false,
  lc: null,
  lk: 0,
  lastT: 0,
  vid: null,
  stream: null,
  hp: null,
  ml5Prom: null,
  mx: 0,
  my: 0,
  mt: -9,
  mdown: false,
  note: '',
  noteUntil: 0,
  tPrev: performance.now() / 1000
};

var ICV_BONES = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
var ICV_PALM = [0, 1, 5, 9, 13, 17];
var ICV_CV = document.getElementById('icvCanvas');
var ICV_CTX = ICV_CV ? ICV_CV.getContext('2d') : null;
var ICV_Q = new URLSearchParams(location.search);

function icvNow() { return performance.now() / 1000; }
function icvClamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
function icvRand(a, b) { return a + Math.random() * (b - a); }

function icvSyncBtn() {
  const b = document.getElementById('exVisBtn');
  if (!b) return;
  b.classList.toggle('on', ICV.mode !== 'off');
  b.textContent = ICV.mode === 'hand' ? '訪客 · 鏡頭'
                : ICV.mode === 'mouse' ? '訪客 · 滑鼠'
                : ICV.mode === 'loading' ? '啟動鏡頭…'
                : '訪客';
}

function icvFlashNote(text, sec) {
  ICV.note = text || '';
  ICV.noteUntil = text ? icvNow() + (sec || 3.5) : 0;
}

function icvLoadMl5() {
  if (typeof ml5 !== 'undefined') return Promise.resolve(ml5);
  if (ICV.ml5Prom) return ICV.ml5Prom;
  ICV.ml5Prom = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://unpkg.com/ml5@1.2.1/dist/ml5.min.js';
    s.async = true;
    s.onload = () => (typeof ml5 !== 'undefined' ? resolve(ml5) : reject(new Error('ml5 missing')));
    s.onerror = () => reject(new Error('ml5 load failed'));
    document.head.appendChild(s);
  });
  return ICV.ml5Prom;
}

function icvClearGoals() {
  if (typeof SIM === 'undefined' || !SIM.JEL) return;
  for (let i = 0; i < SIM.JEL.length; i++) {
    const g = SIM.JEL[i].goal;
    if (g && (g.k === 'alien' || g.k === 'hide')) SIM.JEL[i].goal = null;
  }
  ICV.cleared = true;
}

function icvStopVisitor() {
  ICV.mode = 'off';
  ICV.pts = null;
  ICV.pres = 0;
  ICV.P = null;
  ICV.still = 0;
  ICV.spd = 0;
  ICV.held = false;
  ICV.note = '';
  ICV.noteUntil = 0;
  if (ICV.hp && typeof ICV.hp.detectStop === 'function') {
    try { ICV.hp.detectStop(); } catch (e) {}
  }
  ICV.hp = null;
  if (ICV.stream) {
    try { ICV.stream.getTracks().forEach(t => t.stop()); } catch (e) {}
    ICV.stream = null;
  }
  ICV.vid = null;
  icvClearGoals();
  if (ICV_CTX && ICV_CV) ICV_CTX.clearRect(0, 0, ICV_CV.width, ICV_CV.height);
  const w = document.getElementById('icvWho');
  const s = document.getElementById('icvSay');
  if (w) { w.textContent = ''; w.classList.remove('on'); }
  if (s) s.classList.remove('on');
  icvSyncBtn();
}

function icvGotHands(r) {
  if (ICV.mode !== 'hand' && ICV.mode !== 'loading') return;
  if (!r || !r.length || !r[0].keypoints || r[0].keypoints.length < 21) return;
  const vw = (ICV.vid && ICV.vid.videoWidth) || 640;
  const vh = (ICV.vid && ICV.vid.videoHeight) || 480;
  ICV.pts = r[0].keypoints.map(p => [1 - p.x / vw, p.y / vh]);
  ICV.seen = icvNow();
}

async function icvStartVisitor(preferMouse) {
  if (ICV.mode !== 'off') return;
  if (preferMouse || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    ICV.mode = 'mouse';
    ICV.mt = icvNow();
    icvFlashNote(preferMouse ? '滑鼠影子模式：慢停吸引、快揮嚇走' : '未偵測到鏡頭，改以滑鼠扮演影子', 4);
    icvSyncBtn();
    return;
  }
  ICV.mode = 'loading';
  icvSyncBtn();
  try {
    const st = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: 'user' }, audio: false });
    if (ICV.mode !== 'loading') { st.getTracks().forEach(t => t.stop()); return; }
    ICV.stream = st;
    const v = document.createElement('video');
    v.playsInline = true; v.muted = true; v.srcObject = st;
    await v.play();
    v.width = v.videoWidth || 640; v.height = v.videoHeight || 480;
    ICV.vid = v;
  } catch (e) {
    if (ICV.mode !== 'loading') return;
    ICV.mode = 'mouse';
    ICV.mt = icvNow();
    icvFlashNote('未啟用鏡頭，改以滑鼠扮演影子', 4);
    icvSyncBtn();
    return;
  }
  try {
    await icvLoadMl5();
    if (ICV.mode !== 'loading') return;
    const failTimer = setTimeout(() => {
      if (ICV.mode === 'loading') {
        icvStopVisitor();
        ICV.mode = 'mouse';
        ICV.mt = icvNow();
        icvFlashNote('手部辨識逾時，先改以滑鼠扮演影子', 4);
        icvSyncBtn();
      }
    }, 22000);
    ICV.hp = ml5.handPose({ maxHands: 1 }, () => {
      clearTimeout(failTimer);
      if (ICV.mode !== 'loading' || !ICV.vid) return;
      ICV.hp.detectStart(ICV.vid, icvGotHands);
      ICV.mode = 'hand';
      icvSyncBtn();
    });
  } catch (e) {
    if (ICV.mode !== 'loading') return;
    icvStopVisitor();
    ICV.mode = 'mouse';
    ICV.mt = icvNow();
    icvFlashNote('手部辨識載入失敗，改以滑鼠扮演影子', 4);
    icvSyncBtn();
  }
}

addEventListener('pointermove', e => {
  ICV.mx = e.clientX; ICV.my = e.clientY;
  if (!ICV.mdown && ICV.mode === 'mouse') ICV.mt = icvNow();
});
addEventListener('pointerdown', () => { ICV.mdown = true; });
addEventListener('pointerup', () => { ICV.mdown = false; });

(function icvBindBtn() {
  const b = document.getElementById('exVisBtn');
  if (!b) return;
  b.addEventListener('click', () => {
    if (typeof exTouch === 'function') exTouch();
    if (ICV.mode === 'off') icvStartVisitor(false);
    else icvStopVisitor();
  });
})();

function icvToScreen(p) {
  const W = innerWidth, H = innerHeight;
  const vw = (ICV.vid && ICV.vid.videoWidth) || 640;
  const vh = (ICV.vid && ICV.vid.videoHeight) || 480;
  const s = Math.max(W / vw, H / vh);
  return [(W - vw * s) / 2 + p[0] * vw * s, (H - vh * s) / 2 + p[1] * vh * s];
}

function icvSense(dt) {
  const W = innerWidth, H = innerHeight, now = icvNow();
  let here = false, S = null, palm = 0;
  if (ICV.mode === 'hand' && ICV.pts && now - ICV.seen < 0.45) {
    S = ICV.pts.map(icvToScreen);
    palm = Math.hypot(S[0][0] - S[9][0], S[0][1] - S[9][1]);
    here = true;
  } else if (ICV.mode === 'mouse' && !ICV.mdown && now - ICV.mt < 4) {
    palm = H * 0.13;
    here = true;
  }
  ICV.pres += ((here ? 1 : 0) - ICV.pres) * (1 - Math.exp(-dt * (here ? 3 : 1.2)));
  if (!here) {
    ICV.gone += dt;
    ICV.still = 0;
    ICV.spd *= Math.exp(-dt * 3);
    return;
  }
  ICV.gone = 0; ICV.S = S; ICV.palm = palm;
  const C = S
    ? [ICV_PALM.reduce((a, i) => a + S[i][0], 0) / ICV_PALM.length, ICV_PALM.reduce((a, i) => a + S[i][1], 0) / ICV_PALM.length]
    : [ICV.mx, ICV.my];
  const k = icvClamp(palm / (H * 0.2), 0, 1.4);
  const st = S ? ICV.seen : ICV.mt;
  if (st !== ICV.lastT) {
    if (ICV.lc && ICV.lastT > 0) {
      const gap = Math.max(0.016, st - ICV.lastT);
      const v = Math.hypot(C[0] - ICV.lc[0], C[1] - ICV.lc[1]) / H / gap + Math.abs(k - ICV.lk) / gap * 0.8;
      ICV.spd += (Math.min(v, 4) - ICV.spd) * (1 - Math.exp(-gap * 6));
    }
    ICV.lc = C; ICV.lk = k; ICV.lastT = st;
  } else if (now - st > 0.25) {
    ICV.spd *= Math.exp(-dt * 3);
  }
  ICV.C = C; ICV.k = k;
  ICV.still = ICV.spd < 0.16 ? ICV.still + dt : 0;
  if (!EYEW || !target) return;
  const D = 4200 - 2700 * icvClamp(k, 0, 1), E = EYEW;
  const f = vnorm([target[0] - E[0], target[1] - E[1], target[2] - E[2]]);
  const r = vnorm([f[1], -f[0], 0]);
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const ty = Math.tan(Math.PI / 4.2 / 2), tx = ty * W / H;
  const nx = (C[0] / W * 2 - 1) * tx * D, ny = (1 - C[1] / H * 2) * ty * D;
  ICV.P = [E[0] + f[0] * D + r[0] * nx + u[0] * ny, E[1] + f[1] * D + r[1] * nx + u[1] * ny, E[2] + f[2] * D + r[2] * nx + u[2] * ny];
}

function icvReact(dt) {
  ICV.nPeek = 0; ICV.nHide = 0;
  for (let i = 0; i < SIM.JEL.length; i++) {
    const j = SIM.JEL[i];
    if (j.dim) j.dim *= Math.exp(-dt / 3);
    const g = j.goal;
    if (g && (g.k === 'alien' || g.k === 'hide')) {
      if (g.k === 'alien') ICV.nPeek++; else ICV.nHide++;
    }
  }
  if (!ICV.P || ICV.pres < 0.3) {
    if (ICV.gone > 2 && !ICV.cleared) icvClearGoals();
    return;
  }
  ICV.cleared = false;
  const q = toSW(ICV.P[0], ICV.P[1]), s = q[0], w = q[1], z = ICV.P[2];
  const push = icvClamp((ICV.spd - 0.55) / 1.1, 0, 1);
  for (let i = 0; i < SIM.JEL.length; i++) {
    const j = SIM.JEL[i];
    if (j.me || j.king || j.st === 'dead' || j.st === 'shell') continue;
    const ds = j.s - s, dw = j.w - w, d = Math.hypot(ds, dw);
    if (d > 7 || Math.abs(j.z - z) > 4200) continue;
    const big = j.n === 16 ? 0.35 : j.n === 4 ? 0.6 : 1, G = j.goal;
    if (push > 0 && d < 3.2) {
      const sens = (0.45 + 0.55 * (1 - j.bold)) * big * (j.guard ? 0.5 : 1);
      const x = push * sens * (1 - d / 3.2);
      if (x > 0.16 && !(G && G.k === 'hide')) {
        const a = Math.atan2(dw, ds);
        j.goal = { k: 'hide', p: [s + Math.cos(a) * (d + 4.5), w + Math.sin(a) * (d + 4.5)], z: j.z + (j.z >= z ? 900 : -900), t: icvRand(5, 10) };
        j.th = a; j.v += x * 2.4;
        if (sens > 0.55) j.dim = 1;
      }
      continue;
    }
    if (G && G.k === 'hide') continue;
    if (ICV.still > 1.2 && d < 6.5 && j.st !== 'zero' && !j.guard && !(G && G.k === 'alien')) {
      const c = j.cur * (0.55 + 0.45 * j.bold) * (j.n === 16 ? 0.6 : 1);
      if (Math.random() < c * dt * 0.4) j.goal = { k: 'alien', p: [s, w], z, t: icvRand(10, 22) };
    }
    if (j.goal && j.goal.k === 'alien') {
      const a = Math.atan2(dw, ds) + (j.id % 2 ? 0.9 : -0.9);
      j.goal.p = d > 1.6 ? [s, w] : [s + Math.cos(a) * 1.3, w + Math.sin(a) * 1.3];
      j.goal.z = z + ((j.id % 3) - 1) * 500;
      if (d < 1.8 && j.st === 'leaf' && j.fl < 0.15 && Math.random() < dt * 0.45) j.fl = 1;
    }
  }
}

var icvTint0 = tintOf;
tintOf = function(j) {
  const c = icvTint0(j);
  if (j && j.dim > 0.01) c[3] *= 1 - 0.6 * j.dim;
  return c;
};

function icvProject(p) {
  const M = LASTVP;
  if (!M) return null;
  const x = M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12];
  const y = M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13];
  const w = M[3] * p[0] + M[7] * p[1] + M[11] * p[2] + M[15];
  if (w <= 1) return null;
  return [(x / w * 0.5 + 0.5) * innerWidth, (1 - (y / w * 0.5 + 0.5)) * innerHeight];
}

function icvLight() {
  const P_ = ICV.P;
  if (!P_) return;
  let L = 0, best = 0, bp = null;
  for (let i = 0; i < FARLIST.length; i++) {
    const c = FARLIST[i], j = c.j;
    if (j.st === 'dead' || j.st === 'shell') continue;
    const b = (j.st === 'leaf' ? 0.55 * Math.pow(j.n || 1, 0.25) : j.st === 'primal' ? 0.22 : 0.15) * (1 + 3 * (j.fl || 0)) * (1 - 0.6 * (j.dim || 0));
    const d = Math.hypot(c.p[0] - P_[0], c.p[1] - P_[1], c.p[2] - P_[2]);
    const e = b / (1 + (d / 1500) * (d / 1500));
    L += e;
    if (e > best) { best = e; bp = c.p; }
  }
  ICV.lit += (L - ICV.lit) * 0.15;
  const s = bp && icvProject(bp);
  if (s && ICV.C) {
    const dx = s[0] - ICV.C[0], dy = s[1] - ICV.C[1], l = Math.hypot(dx, dy) || 1;
    ICV.ld[0] += (dx / l - ICV.ld[0]) * 0.1;
    ICV.ld[1] += (dy / l - ICV.ld[1]) * 0.1;
  }
}

function icvShape(ctx, S, palm, dx, dy) {
  ctx.beginPath();
  if (S) {
    for (let i = 0; i < ICV_BONES.length; i++) {
      const a = ICV_BONES[i][0], b = ICV_BONES[i][1];
      ctx.moveTo(S[a][0] + dx, S[a][1] + dy);
      ctx.lineTo(S[b][0] + dx, S[b][1] + dy);
    }
  } else {
    const t = icvNow(), x = ICV.mx + dx, y = ICV.my + dy;
    for (let i = 0; i < 5; i++) {
      const a = i * 1.2566 + 0.3 * Math.sin(t * 0.7 + i);
      const r = palm * (0.32 + 0.08 * Math.sin(t * 1.1 + i * 2));
      ctx.moveTo(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7);
      ctx.lineTo(x + Math.cos(a) * r * 1.25, y + Math.sin(a) * r * 1.25);
    }
  }
}

function icvBody(ctx, S, palm, dx, dy, lw) {
  icvShape(ctx, S, palm, dx, dy);
  ctx.lineWidth = lw;
  ctx.stroke();
  ctx.beginPath();
  if (S) {
    for (let n = 0; n < ICV_PALM.length; n++) {
      const i = ICV_PALM[n];
      if (n) ctx.lineTo(S[i][0] + dx, S[i][1] + dy);
      else ctx.moveTo(S[i][0] + dx, S[i][1] + dy);
    }
    ctx.closePath();
  } else {
    ctx.arc(ICV.mx + dx, ICV.my + dy, palm * 0.5, 0, 6.283);
  }
  ctx.fill();
}

function icvDrawShadow() {
  if (!ICV_CTX || !ICV_CV) return;
  const W = innerWidth, H = innerHeight, pd = Math.min(devicePixelRatio || 1, 1.5);
  const rw = Math.round(W * pd), rh = Math.round(H * pd);
  if (ICV_CV.width !== rw || ICV_CV.height !== rh) { ICV_CV.width = rw; ICV_CV.height = rh; }
  ICV_CTX.setTransform(pd, 0, 0, pd, 0, 0);
  ICV_CTX.clearRect(0, 0, W, H);
  const p = ICV.pres;
  if (p < 0.01) return;
  const S = ICV.S, palm = ICV.palm || H * 0.13, lw = palm * (S ? 0.36 : 0.42);
  const rim = icvClamp(ICV.lit * 0.55, 0, 0.85), off = lw * 0.22;
  ICV_CTX.lineCap = ICV_CTX.lineJoin = 'round';
  if (rim > 0.02) {
    ICV_CTX.save();
    ICV_CTX.shadowColor = `rgba(170,215,255,${(0.6 * rim * p).toFixed(3)})`;
    ICV_CTX.shadowBlur = lw * 0.7;
    ICV_CTX.strokeStyle = ICV_CTX.fillStyle = `rgba(205,232,255,${(Math.min(1, 0.05 + rim) * p).toFixed(3)})`;
    icvBody(ICV_CTX, S, palm, ICV.ld[0] * off, ICV.ld[1] * off, lw);
    ICV_CTX.restore();
  }
  ICV_CTX.strokeStyle = ICV_CTX.fillStyle = `rgba(1,3,9,${(0.94 * p).toFixed(3)})`;
  icvBody(ICV_CTX, S, palm, -ICV.ld[0] * off * (rim > 0.02 ? 1 : 0), -ICV.ld[1] * off * (rim > 0.02 ? 1 : 0), lw);
  if (S) {
    ICV_CTX.strokeStyle = `rgba(190,220,255,${(0.22 * p).toFixed(3)})`;
    ICV_CTX.lineWidth = 1.2;
    icvShape(ICV_CTX, S, palm, 0, 0);
    ICV_CTX.stroke();
  }
}

var icvCam0 = exStepCam;
exStepCam = function(dt, nowSec) {
  const y = EX.tYaw;
  icvCam0(dt, nowSec);
  if (ICV.mode !== 'off' && ICV.pres > 0.5) {
    EX.tYaw = y + (EX.tYaw - y) * 0.15;
    if (!ICV.held) {
      ICV.held = true;
      const q = toSW(target[0], target[1]);
      let ok = 0;
      for (let i = 0; i < SIM.JEL.length; i++) {
        const j = SIM.JEL[i];
        if (!j.me && !j.king && !j.guard && (j.st === 'leaf' || j.st === 'primal') && Math.hypot(j.s - q[0], j.w - q[1]) < 6) ok++;
      }
      const cl = ok < 4 && typeof exBestCluster === 'function' ? exBestCluster(0) : null;
      if (cl) exPickShot('flock', null, cl.p, 30);
      else { EX.shot.j = null; EX.shot.p = OBS.c.slice(); }
    }
    EX.shot.hold = Math.max(EX.shot.hold, 3);
  } else {
    ICV.held = false;
  }
};

var icvRender0 = exRenderFrame;
exRenderFrame = function(nowSec) {
  icvRender0(nowSec);
  const t = icvNow(), dt = Math.min(0.1, Math.max(0.001, t - ICV.tPrev));
  ICV.tPrev = t;
  if (typeof SIM === 'undefined' || ICV.mode === 'off') return;
  icvSense(dt);
  icvReact(dt);
  icvLight();
  icvDrawShadow();

  if (EX.frameN % 10 === 0) {
    const w = document.getElementById('icvWho');
    const s = document.getElementById('icvSay');
    let msg = '';
    if (ICV.mode === 'loading') msg = '啟動鏡頭與手部辨識…';
    else if (t < ICV.noteUntil && ICV.note) msg = ICV.note;
    else if (ICV.pres < 0.3) msg = ICV.mode === 'hand' ? '把手舉到鏡頭前' : '移動滑鼠進入湖中';
    else if (ICV.nHide && ICV.spd > 0.4) msg = `${ICV.nHide} 隻躲開了`;
    else if (ICV.nPeek) msg = `${ICV.nPeek} 隻游過來看你`;
    else if (ICV.still > 1.2) msg = '停著不動，等牠們靠近';
    else msg = '外星訪客在湖裡';
    if (w) { w.textContent = msg; w.classList.toggle('on', !!msg); }
    if (s) s.classList.toggle('on', ICV.mode === 'hand' && ICV.pres < 0.3);
  }
};

/* 實體展場／測試快捷參數：?cam 自動開鏡頭互動、?mouse 自動開滑鼠影子 */
if (ICV_Q.has('cam')) icvStartVisitor(false);
else if (ICV_Q.has('mouse')) icvStartVisitor(true);
else icvSyncBtn();
