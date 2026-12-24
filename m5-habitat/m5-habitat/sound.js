// ================= IceCore 聲音互動：多聲部 3D 空間光語言對話（2026-12-17） =================
// 沿用 遊戲設計交接.md 2026-11-17／11-18 定案（鋼琴＋30% 音樂盒、小三度音階、最外圈葉片 440 Hz、每個音對應真實閃光）：
//   1. 多隻交談：解除全域單聲道鎖，最多 4 隻可同時在畫面左右空間交錯發話與回話（接上鄰近回應鏈與生態事件）。
//   2. 3D 空間定位＋水下距離濾波：依水母在畫面上的左右位置配置 StereoPanner，近處清亮帶音樂盒泛音、遠處柔和低通殘響。
//   3. 階層與個體音色分化：一葉清脆輕靈、四葉清朗中音、十六葉國王帶低八度共鳴尾韻，並依體型與光色基因微調延音。
//   4. 情境字根與三條訪客規則：平時展演會聽到各派口號與情境短語一來一往；開「訪客」停手時 2～3 隻錯拍輪流自我介紹，快揮時四散警報。
// 瀏覽器規定要先點一下畫面才能出聲；右下「聲音」鈕可開關。全域名稱以 SD／sd 開頭。
var SD = {
  on: true,
  ac: null,
  dry: null,
  wet: null,
  q: [],
  replies: [],
  voices: [],
  prev: new Map(),
  cd: new Map(),
  ambT: 1.2,
  alarmT: 0,
  evT: 0,
  ready: false,
  first: 0,
  lt: 0,
  oscN: 0
};

var SD_SLOGAN = { royal: [9, 12], repub: [1, 2], ice: [7, 12] };
var SD_GAP = [0.125, 0.25, 0.5, 1.0];
var SD_BEAT = 2.0;
var SD_HEAD = 0.65;
var SD_MAX_VOICES = 4;

/* ---- 音訊管線：乾聲＋雙拍立體水下延遲回聲（鋼琴＋30% 音樂盒） ---- */
function sdAudio() {
  if (SD.ac) return SD.ac;
  try {
    const a = new (window.AudioContext || window.webkitAudioContext)();
    SD.ac = a;
    const comp = a.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.connect(a.destination);

    const dry = a.createGain();
    dry.gain.value = 0.58;
    dry.connect(comp);

    /* 雙拍深水立體回聲（左 0.31s / 右 0.47s 交叉低通回授） */
    const wet = a.createGain();
    wet.gain.value = 0.42;
    const lpL = a.createBiquadFilter(); lpL.type = 'lowpass'; lpL.frequency.value = 1650;
    const lpR = a.createBiquadFilter(); lpR.type = 'lowpass'; lpR.frequency.value = 1450;
    const dlL = a.createDelay(1.0); dlL.delayTime.value = 0.31;
    const dlR = a.createDelay(1.0); dlR.delayTime.value = 0.47;
    const fbL = a.createGain(); fbL.gain.value = 0.26;
    const fbR = a.createGain(); fbR.gain.value = 0.24;

    wet.connect(dlL); wet.connect(dlR);
    dlL.connect(lpL); dlR.connect(lpR);
    lpL.connect(fbL); fbL.connect(dlR);
    lpR.connect(fbR); fbR.connect(dlL);

    if (typeof a.createStereoPanner === 'function') {
      const pL = a.createStereoPanner(); pL.pan.value = -0.62;
      const pR = a.createStereoPanner(); pR.pan.value = 0.62;
      lpL.connect(pL); pL.connect(comp);
      lpR.connect(pR); pR.connect(comp);
    } else {
      lpL.connect(comp);
      lpR.connect(comp);
    }
    SD.dry = dry;
    SD.wet = wet;
  } catch (e) {
    SD.ac = null;
  }
  return SD.ac;
}

function sdUnlock() {
  const a = sdAudio();
  if (!SD.ready && a) { SD.ready = true; SD.first = performance.now(); SD.ambT = Math.min(SD.ambT, 0.25); }
  if (a && a.state === 'suspended') a.resume().then(sdBtn);
  sdBtn();
}
addEventListener('pointerdown', sdUnlock, true);
addEventListener('keydown', sdUnlock, true);

/* ---- 空間定位、水下距離衰減與階層音色參數 ---- */
function sdA() {
  if (typeof ICV !== 'undefined' && ICV.mode !== 'off') return ICV;
  if (typeof ALIEN !== 'undefined') return ALIEN;
  return null;
}

function sdSpatial(j) {
  const c = typeof SEEN !== 'undefined' && j ? SEEN.get(j.id) : null;
  if (!c || !EYEW) return { vol: 0, pan: 0, dist: 99999, cut: 1400, wet: 0.5 };
  const p = c.p;
  const d = Math.hypot(p[0] - EYEW[0], p[1] - EYEW[1], p[2] - EYEW[2]);
  const vol = 0.56 / (1 + Math.pow(d / 5600, 1.85));
  let pan = 0;
  if (typeof LASTVP !== 'undefined' && LASTVP) {
    const M = LASTVP;
    const w = M[3] * p[0] + M[7] * p[1] + M[11] * p[2] + M[15];
    if (w > 60) {
      const nx = (M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12]) / w;
      pan = Math.max(-0.85, Math.min(0.85, nx * 0.85));
    }
  }
  const near = Math.exp(-d / 6500);
  const cut = 900 + 4400 * near;
  const wet = 0.25 + 0.65 * (1 - near);
  return { vol, pan, dist: d, cut, wet };
}

function sdProfile(j) {
  const L = j && j.n === 16 ? 16 : j && j.n === 4 ? 4 : 1;
  const g = (j && j.g) || {};
  const sz = g.size || 1;
  const tn = g.tone || 0;
  const decK = (L === 16 ? 1.55 : L === 4 ? 1.05 : 0.72) * (0.94 + 0.12 * (sz - 0.76) / 0.48);
  const boxK = (L === 16 ? 0.22 : L === 4 ? 0.30 : 0.38) * (1 + 0.14 * tn);
  const subK = L === 16 ? 0.28 : L === 4 ? 0.06 : 0;
  const det = ((j && j.id ? ((j.id * 37) % 11) - 5 : 0) * 0.45);
  return { L, decK, boxK, subK, det };
}

function sdNote(f, t, vol, sp, prof) {
  const a = SD.ac;
  if (!SD.on || !a || a.state !== 'running' || document.hidden) return;
  if (!isFinite(f) || !isFinite(t) || !isFinite(vol) || vol < 0.012 || SD.oscN > 42) return;
  const T = a.currentTime + Math.max(0, t);
  const s = sp || { pan: 0, cut: 3200, wet: 0.4 };
  const pr = prof || { decK: 1, boxK: 0.3, subK: 0, det: 0 };

  /* 每顆音符走獨立距離低通＋立體聲像 */
  const filt = a.createBiquadFilter();
  filt.type = 'lowpass';
  filt.frequency.setValueAtTime(Math.max(600, Math.min(6200, s.cut)), T);
  let outNode = filt;
  if (typeof a.createStereoPanner === 'function') {
    const panner = a.createStereoPanner();
    panner.pan.setValueAtTime(s.pan || 0, T);
    filt.connect(panner);
    outNode = panner;
  }
  const dg = a.createGain(); dg.gain.value = 1.0;
  const wg = a.createGain(); wg.gain.value = s.wet;
  outNode.connect(dg); dg.connect(SD.dry);
  outNode.connect(wg); wg.connect(SD.wet);

  const dk = pr.decK;
  let lastOsc = null, maxDec = 0;
  const addOsc = (freq, amp, dec) => {
    if (freq < 30 || freq > 9000 || amp * vol < 0.004) return;
    const o = a.createOscillator(), g = a.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq, T);
    if (pr.det) o.detune.setValueAtTime(pr.det, T);
    g.gain.setValueAtTime(0.0001, T);
    g.gain.linearRampToValueAtTime(amp * vol, T + 0.007);
    g.gain.exponentialRampToValueAtTime(0.0001, T + dec);
    o.connect(g); g.connect(filt);
    SD.oscN++;
    if (dec > maxDec) { maxDec = dec; lastOsc = o; }
    o.onended = () => {
      SD.oscN = Math.max(0, SD.oscN - 1);
      try { o.disconnect(); g.disconnect(); } catch (e) {}
      if (o === lastOsc) {
        try { filt.disconnect(); outNode.disconnect(); dg.disconnect(); wg.disconnect(); } catch (e) {}
      }
    };
    o.start(T);
    o.stop(T + dec + 0.06);
  };

  /* 鋼琴基音＋泛音（十六葉低頻音加強二、三泛音，確保筆電喇叭也能聽出渾厚深度） */
  const lowBoost = f < 110 ? 1.45 : 1.0;
  addOsc(f, 0.52, 1.35 * dk);
  addOsc(f * 2.003, 0.21 * lowBoost, 0.88 * dk);
  addOsc(f * 3.01, 0.09 * lowBoost, 0.56 * dk);
  if (pr.subK > 0 && f >= 70) addOsc(f * 0.5, pr.subK, 1.85 * dk);
  /* 音樂盒泛音（約 30%，依階層微調清脆度） */
  addOsc(f * 4.0, pr.boxK * 0.34, 0.48 * Math.min(1.15, dk));
  addOsc(f * 4.0 * 2.756, pr.boxK * 0.11, 0.22);
}

function sdFlash(j, t, lv) {
  SD.q.push({ j, at: performance.now() / 1000 + t, lv });
}

/* ---- 依情境與派系決定該隻水母「說什麼」 ---- */
function sdDigits(w, L) {
  return L === 1 ? [3, 2, 1, 0].map(i => (w >> i) & 1) : L === 4 ? [w >> 2, w & 3] : [w];
}

function sdPickWords(j, mode) {
  let f = j.fac;
  if (!SD_SLOGAN[f]) f = ['royal', 'repub', 'ice'][j.id % 3];
  const slogan = SD_SLOGAN[f];
  if (mode === 'full') return slogan;
  if (mode === 'reply') {
    /* 回話者依同派／異派回一個有意義的單字根，避免全部只唱同一句 */
    const pool = [slogan[0], slogan[1], 6, 14, 10];
    return [pool[(j.id + Math.floor(performance.now() * 0.001)) % pool.length]];
  }
  /* 平時展演依個體當下行為挑選真實光語言字根 */
  if (j.king) return [9, 12];
  if (j.guard) return [2, 9];
  if (j.flee) return [15];
  if (j.goal && j.goal.k === 'flock') return [10, 2];
  if (j.E > 0.72) return [14];
  const r = (j.id + Math.floor(performance.now() * 0.0007)) % 4;
  return r === 0 ? slogan : r === 1 ? [slogan[0]] : r === 2 ? [14] : [0, 12];
}

/* 發出一段光語言（mode: 'full' 完整雙字口號 | 'short' 情境短語 | 'reply' 回話） */
function sdSpeak(j, mode, minVol) {
  const sp = sdSpatial(j);
  const vol = Math.max(minVol || 0, sp.vol);
  if (vol < 0.025) return 0;
  const pr = sdProfile(j);
  const L = pr.L;
  const words = sdPickWords(j, mode);
  const D = [].concat(...words.map(w => sdDigits(w, L)));
  /* 訪客完整身分句嚴格照 2 秒一拍；遠景／回話短語稍微緊湊讓多隻對話更流暢 */
  const beat = mode === 'full' ? SD_BEAT : (L === 1 ? 0.78 : L === 4 ? 1.15 : 1.45);
  const headGap = L === 16 ? 0.30 : L === 4 ? 0.24 : 0.19;
  const headHz = L === 16 ? 622.25 : L === 4 ? 739.99 : 880;   /* 嚴格落在小三度階上（Eb5／F#5／A5），讓一／四／十六葉的呼喚一聽就能區分 */

  if (mode !== 'reply') {
    sdNote(headHz, 0, vol * 0.44, sp, pr);
    sdNote(headHz, headGap, vol * 0.44, sp, pr);
    sdFlash(j, 0, 1);
    sdFlash(j, headGap, 1);
  } else {
    /* 回話以輕盈單閃起音，聽起來像自然接腔 */
    sdNote(headHz, 0, vol * 0.34, sp, pr);
    sdFlash(j, 0, 0.85);
  }
  const t0 = mode === 'reply' ? 0.38 : SD_HEAD;
  for (let i = 0; i < D.length; i++) {
    const d = D[i], t = t0 + i * beat;
    if (L === 1) {
      if (d) { sdNote(440, t, vol, sp, pr); sdFlash(j, t, 1); }
    } else {
      const fq = 440 * Math.pow(2, (d + 1 - L) / 4);
      sdNote(fq, t, vol, sp, pr);
      sdFlash(j, t, 1);
      if (L === 16) {
        const g2 = SD_GAP[d >> 2];
        sdNote(fq, t + g2, vol * 0.82, sp, pr);
        sdFlash(j, t + g2, 0.92);
      }
    }
  }
  const dur = t0 + D.length * beat;
  SD.voices.push({ id: j.id, until: performance.now() / 1000 + Math.min(dur, 7.5) });
  return dur;
}

/* 安排鄰近 1～2 隻不同位置／不同階層的水母在 0.7～2.1 秒後回話，形成立體多隻溝通 */
function sdScheduleReplies(caller, now, maxCount) {
  if (typeof FARLIST === 'undefined' || !EYEW) return;
  const cc = typeof SEEN !== 'undefined' ? SEEN.get(caller.id) : null;
  if (!cc) return;
  const sp0 = sdSpatial(caller);
  const cands = [];
  for (let i = 0; i < FARLIST.length && i < 36; i++) {
    const c = FARLIST[i], o = c.j;
    if (!o || o === caller || o.st !== 'leaf' || o.dead || o.dark) continue;
    if ((SD.cd.get(o.id) || 0) > now) continue;
    if (c.d > 14500) continue;
    const distAB = Math.hypot(c.p[0] - cc.p[0], c.p[1] - cc.p[1], c.p[2] - cc.p[2]);
    if (distAB > 11500) continue;
    const spo = sdSpatial(o);
    /* 優先挑左右聲像不同側或不同階層的水母接話，空間層次最明顯 */
    const score = Math.abs(spo.pan - sp0.pan) * 2.2 + (o.n !== caller.n ? 1.4 : 0) + (o.fac === caller.fac ? 0.6 : 0.9) - c.d / 18000;
    cands.push({ o, score });
  }
  cands.sort((a, b) => b.score - a.score);
  const take = Math.min(maxCount || 2, cands.length);
  for (let i = 0; i < take; i++) {
    const o = cands[i].o;
    const delay = 0.75 + i * 0.85 + Math.random() * 0.75;
    SD.replies.push({ j: o, at: now + delay, mode: 'reply' });
    SD.cd.set(o.id, now + delay + 7.5);
  }
}

/* 被嚇到的猛閃：依逃跑方向做立體聲急促短音 */
function sdAlarm(j) {
  const sp = sdSpatial(j);
  if (sp.vol < 0.02) return;
  const pr = sdProfile(j);
  for (let i = 0; i < 5; i++) {
    sdNote(1320 * Math.pow(2, -(i % 2) / 4), i * 0.085, sp.vol * 0.38 * (1 - i / 7), sp, pr);
    sdFlash(j, i * 0.085, 1);
  }
}

/* 融合：同步閃三次＝三下四音和弦 */
function sdFuse(j, L) {
  const sp = sdSpatial(j);
  const vol = Math.min(0.65, sp.vol * 1.35);
  if (vol < 0.02) return;
  const pr = sdProfile(j);
  for (let r = 0; r < 3; r++) {
    for (let k = 0; k < 4; k++) {
      sdNote(440 * Math.pow(2, (Math.max(1, L - 3 + k) - L) / 4), r * 0.46 + k * 0.025, vol * 0.34, sp, pr);
    }
  }
}

/* 感染／捕食的細微兩音提示（仍嚴格落在小三度階上） */
function sdEventChime(j, up) {
  const sp = sdSpatial(j);
  if (sp.vol < 0.03) return;
  const pr = sdProfile(j);
  const f0 = up ? 440 * Math.pow(2, -1 / 4) : 440;
  const f1 = up ? 440 : 440 * Math.pow(2, -1 / 4);
  sdNote(f0, 0, sp.vol * 0.32, sp, pr);
  sdNote(f1, 0.22, sp.vol * 0.36, sp, pr);
  sdFlash(j, 0, 0.9);
  sdFlash(j, 0.22, 0.9);
}

/* ---- 每一格推進 ---- */
function sdStep(dt) {
  const now = performance.now() / 1000;
  for (let i = SD.q.length - 1; i >= 0; i--) {
    const e = SD.q[i];
    if (e.at <= now) { e.j.fl = Math.max(e.j.fl || 0, e.lv); SD.q.splice(i, 1); }
  }
  for (let i = SD.voices.length - 1; i >= 0; i--) {
    if (SD.voices[i].until <= now) SD.voices.splice(i, 1);
  }
  if (!SD.ac || SD.ac.state !== 'running' || !SD.on || document.hidden || typeof FARLIST === 'undefined') return;

  /* 處理已排程的「回話」 */
  for (let i = SD.replies.length - 1; i >= 0; i--) {
    const rp = SD.replies[i];
    if (rp.at > now) continue;
    SD.replies.splice(i, 1);
    if (!rp.j || rp.j.st !== 'leaf' || rp.j.dead || rp.j.dark) continue;
    if (SD.voices.length >= SD_MAX_VOICES) continue;
    const len = sdSpeak(rp.j, rp.mode, 0.05);
    if (len > 0) SD.cd.set(rp.j.id, now + len + 6.5);
  }

  const A = sdA(), here = !!(A && A.P && A.pres > 0.3);
  SD.ambT -= dt;
  SD.alarmT -= dt;
  SD.evT -= dt;

  let spokeThisStep = false;
  for (let i = 0; i < FARLIST.length && i < 36; i++) {
    const c = FARLIST[i], j = c.j;
    if (!j || j.st !== 'leaf' || j.dead) continue;
    const p = SD.prev.get(j.id), fl = j.fl || 0, g = j.goal;
    SD.prev.set(j.id, fl);

    /* 規則一：手快速靠近，被嚇到四散逃逸時的立體警報 */
    const hide = g && g.k === 'hide';
    if (hide && !j._sdHide && SD.alarmT <= 0 && c.d < 16000) {
      j._sdHide = true;
      SD.alarmT = 0.28;
      SD.cd.set(j.id, now + 3.5);
      sdAlarm(j);
    } else if (!hide) {
      j._sdHide = false;
    }

    if (p == null || fl < p + 0.28) continue;
    if ((SD.cd.get(j.id) || 0) > now || SD.voices.length >= SD_MAX_VOICES) continue;

    /* 規則二：訪客停手時，靠過來的 2～3 隻錯拍輪流報身分並互相呼應 */
    if (here && g && g.k === 'alien' && A.P) {
      const d = Math.hypot(c.p[0] - A.P[0], c.p[1] - A.P[1], c.p[2] - A.P[2]);
      if (d < 4200 && SD.voices.length < 3) {
        const len = sdSpeak(j, 'full', 0.16);
        if (len > 0) {
          SD.cd.set(j.id, now + len + 7);
          sdScheduleReplies(j, now, 1);
          spokeThisStep = true;
          continue;
        }
      }
    }

    /* 平時展演：聽到鏡頭附近的自然群體對話（不再只剩同一種 880 Hz 雙閃） */
    if (!spokeThisStep && SD.ambT <= 0 && c.d < 14000) {
      const len = sdSpeak(j, j.king ? 'full' : 'short', 0.06);
      if (len > 0) {
        SD.ambT = 2.1 + Math.random() * 2.2;
        SD.cd.set(j.id, now + len + 8);
        sdScheduleReplies(j, now, j.king ? 2 : (Math.random() < 0.72 ? 2 : 1));
        spokeThisStep = true;
      }
    }
  }

  /* 若鏡頭內一時沒剛好撞到閃光，每隔幾秒由一隻近景水母主動開口並引出鄰近同伴接話 */
  if (!spokeThisStep && SD.ambT <= -1.2 && SD.voices.length < 2) {
    let pick = null;
    for (let i = 0; i < FARLIST.length && i < 24; i++) {
      const c = FARLIST[i], j = c.j;
      if (!j || j.st !== 'leaf' || j.dead || j.dark || c.d > 11500) continue;
      if ((SD.cd.get(j.id) || 0) > now) continue;
      pick = j;
      break;
    }
    if (pick) {
      const len = sdSpeak(pick, pick.king ? 'full' : 'short', 0.07);
      if (len > 0) {
        SD.ambT = 2.6 + Math.random() * 2.4;
        SD.cd.set(pick.id, now + len + 9);
        sdScheduleReplies(pick, now, 2);
      }
    }
  }
}

/* 掛鉤融合、感染、捕食生態事件（皆帶距離篩選與冷卻） */
if (typeof SIM !== 'undefined') {
  const sdFuse0 = SIM.fuse;
  SIM.fuse = function(g) {
    const r = sdFuse0.apply(this, arguments);
    try {
      const w = g && g[0], c = w && SEEN.get(w.id);
      if (c && EYEW && Math.hypot(c.p[0] - EYEW[0], c.p[1] - EYEW[1], c.p[2] - EYEW[2]) < 16000) {
        sdFuse(w, w.n || 4);
      }
    } catch (e) {}
    return r;
  };
  const sdInf0 = SIM.infect;
  SIM.infect = function(a, b) {
    const r = sdInf0.apply(this, arguments);
    try {
      const t = performance.now() / 1000;
      if (b && b.st === 'leaf' && SD.evT <= 0 && SD.voices.length < SD_MAX_VOICES) {
        const c = SEEN.get(b.id);
        if (c && EYEW && Math.hypot(c.p[0] - EYEW[0], c.p[1] - EYEW[1], c.p[2] - EYEW[2]) < 11000) {
          SD.evT = 5.5;
          sdEventChime(b, true);
        }
      }
    } catch (e) {}
    return r;
  };
  const sdEat0 = SIM.eat;
  SIM.eat = function(a, b) {
    const r = sdEat0.apply(this, arguments);
    try {
      if (a && a.st === 'leaf' && SD.evT <= 0 && SD.voices.length < SD_MAX_VOICES) {
        const c = SEEN.get(a.id);
        if (c && EYEW && Math.hypot(c.p[0] - EYEW[0], c.p[1] - EYEW[1], c.p[2] - EYEW[2]) < 11000) {
          SD.evT = 5.5;
          sdEventChime(a, false);
        }
      }
    } catch (e) {}
    return r;
  };
}

/* ---- 右下「聲音」鈕 ---- */
function sdBtn() {
  const b = document.getElementById('sdBtn');
  if (!b) return;
  b.textContent = !SD.on ? '聲音 關' : SD.ac && SD.ac.state === 'running' ? '聲音 開' : '點一下開聲音';
  b.classList.toggle('on', SD.on && !!SD.ac && SD.ac.state === 'running');
}
(() => {
  const bar = document.getElementById('exBar');
  if (!bar) return;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'exBtn';
  b.id = 'sdBtn';
  bar.insertBefore(b, document.getElementById('exStatBtn') || null);
  b.addEventListener('click', e => {
    e.stopPropagation();
    sdUnlock();
    if (performance.now() - (SD.first || 0) < 800) SD.on = true;
    else SD.on = !SD.on;
    sdBtn();
  });
  sdBtn();
})();

var sdRender0 = exRenderFrame;
exRenderFrame = function(nowSec) {
  sdRender0(nowSec);
  const t = performance.now() / 1000, dt = Math.min(0.1, Math.max(0.001, t - (SD.lt || t)));
  SD.lt = t;
  sdStep(dt);
  if (EX.frameN % 30 === 0) sdBtn();
};
