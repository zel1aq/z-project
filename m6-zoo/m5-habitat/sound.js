/* ================= IceCore 冰下湖生物光語言聲景（v11，2026-12-19 agy） ================= */
/* 嚴格遵守 2026-11-17／11-18 光語言定案、m5-habitat/設定.md 與分工規格：
 *   1. 水母本身不發聲，聲音是把光語言即時翻譯給觀眾聽；每一聲嚴格一對一對齊一下閃光。
 *   2. 小三度梯子精準基音：第 k 片葉（k = 1..L）＝ 440 × 2^((k - L) / 4)。
 *      - 句首雙閃：880 Hz 兩聲（0 與 0.25 s），接第一拍。
 *      - 一拍嚴格 2.0 秒（SD_BEAT = 2.0）。
 *      - 一葉（L = 1）：二進位 4 位元，1 亮並發 440 Hz，0 為靜默暗拍。
 *      - 四葉（L = 4）：四進位 2 位元，d = 0..3 對應 261.63 / 311.13 / 369.99 / 440.00 Hz。
 *      - 十六葉（L = 16）：同一片葉（d = 0..15）連閃連叫兩聲，間隔嚴格 125 / 250 / 500 / 1000 ms（d >> 2）。
 *   3. 身分句口號：保皇 [9,12]、共和 [1,2]、守冰 [7,12]；模仿者（copy）偽裝報他派口號。
 *   4. 真實生物叫聲物理發聲（非合成器嗶聲、也非可辨識之座頭鯨／虎鯨錄音）：
 *      非對稱聲門波軟飽和＋自然起音滑音＋延遲有機顫音與微幅聲帶抖動＋氣聲穿過雙動態共振峰聲道（F1／F2）。
 *   5. 冰下 4 km 封閉湖聲學：距離低通（遠處更悶更小聲）、3.0 秒厚冰蓋頂面反射捲積殘響、極微冰壓底鳴。
 *   6. 嚴守 11-17「不做聲音，也不做水波感」：完全移除游動水波聲。
 *   7. 保留訪客三條規則（受驚猛閃、停手靠近說完整身分句、無人時遠處偶爾雙閃），且同一時間只讓一隻說完整句。
 * 全域名稱皆以 SD／sd 開頭。 */

var SD_SLOGAN = { royal: [9, 12], repub: [1, 2], ice: [7, 12] };
var SD_ROOT = ['位置','我','你','那','有','無','是','不','做','去','得到','失去','天','地','食物','危險'];
var SD_COMPOUND = { '9,12': '去天', '1,2': '我們', '7,12': '不天', '10,2': '融合', '0,12': '上面', '2,9': '你去', '0,13': '下面', '9,15': '逃' };
var SD_GAP = [0.125, 0.25, 0.5, 1.0];   /* 十六葉同葉雙閃間隔：125 / 250 / 500 / 1000 ms */
var SD_BEAT = 2.0;                      /* 嚴格一拍 2 秒（11-18 定案） */
var SD_HEAD_GAP = 0.25;                 /* 句首雙閃兩聲間隔 */
var SD_HEAD_LEAD = 0.72;                /* 句首雙閃後接第一拍的留白 */

function sdGloss(words) {
  if (!words || !words.length) return '';
  var k = words.join(',');
  return SD_COMPOUND[k] || words.map(function(w) { return SD_ROOT[w] || ''; }).join(' · ');
}

/* 嚴格小三度梯子公式：第 k 片葉（1..L）＝ 440 × 2^((k - L) / 4) */
function sdLadderHz(k, L) {
  return 440 * Math.pow(2, (k - L) / 4);
}

var SD = {
  on: true,
  ac: null,
  master: null,
  dry: null,
  wet: null,
  noiseBuf: null,
  jitterBuf: null,
  glottalCurve: null,
  q: [],
  prev: new Map(),
  cd: new Map(),
  fullLockUntil: 0,      /* 嚴格單一完整句鎖：同一時間只讓一隻說完整句 */
  fullSpeakerId: 0,
  farT: 4.5,             /* 規則三：無人時遠處偶爾雙閃計時 */
  soloT: 1.8,            /* 展演輪流獨白計時（受 fullLockUntil 保護） */
  alarmT: 0,
  evT: 0,
  iceT: 10.5,
  greeted: false,
  ready: false,
  first: 0,
  lt: 0,
  activeN: 0
};

/* ---- 預建非對稱聲門飽和曲線（賦予溫暖生物膜張力與自然奇偶泛音，去掉電子硬刺感） ---- */
function sdMakeGlottalCurve() {
  var n = 1024, curve = new Float32Array(n);
  for (var i = 0; i < n; i++) {
    var x = (i * 2) / (n - 1) - 1;
    var asym = x >= 0 ? Math.tanh(x * 1.85) : Math.tanh(x * 1.35) * 0.92;
    curve[i] = asym * 0.95;
  }
  return curve;
}

/* ---- 3.0 秒冰下 4 km 封閉湖捲積殘響（厚冰蓋頂面早期反射＋深冷水高頻吸收） ---- */
function sdBuildIceLakeIR(a) {
  var sr = a.sampleRate, dur = 3.0, len = Math.floor(sr * dur);
  var ir = a.createBuffer(2, len, sr);
  for (var ch = 0; ch < 2; ch++) {
    var out = ir.getChannelData(ch);
    var lp1 = 0, lp2 = 0, hp = 0, prevIn = 0;
    var roof1 = Math.floor(sr * (ch ? 0.104 : 0.091));
    var roof2 = Math.floor(sr * (ch ? 0.214 : 0.192));
    var wall1 = Math.floor(sr * (ch ? 0.348 : 0.326));
    for (var i = 0; i < len; i++) {
      var t = i / sr, u = i / len;
      /* 隨時間迅速收窄高頻，模擬厚冰蓋封閉深冷湖的幽暗迴響 */
      var coeff = 0.16 * (1 - u * 0.80) + 0.018;
      var w = Math.random() * 2 - 1;
      lp1 += coeff * (w - lp1);
      lp2 += coeff * (lp1 - lp2);
      hp = 0.985 * (hp + lp2 - prevIn);
      prevIn = lp2;
      var env = Math.min(1, t / 0.024) * Math.pow(1 - u, 2.45);
      var refl = (i === roof1 ? 0.34 : 0) + (i === roof2 ? 0.19 : 0) + (i === wall1 ? 0.11 : 0);
      out[i] = hp * env * 2.15 + refl * 0.16;
    }
  }
  return ir;
}

function sdAudio() {
  if (SD.ac) return SD.ac;
  try {
    var a = new (window.AudioContext || window.webkitAudioContext)();
    SD.ac = a;
    SD.glottalCurve = sdMakeGlottalCurve();

    /* 粉紅呼吸氣聲緩衝（1.2 秒無縫循環） */
    var nLen = Math.floor(a.sampleRate * 1.2);
    var nBuf = a.createBuffer(1, nLen, a.sampleRate);
    var nd = nBuf.getChannelData(0);
    var b0 = 0, b1 = 0, b2 = 0;
    for (var i = 0; i < nLen; i++) {
      var w = Math.random() * 2 - 1;
      b0 = 0.992 * b0 + w * 0.07;
      b1 = 0.94 * b1 + w * 0.15;
      b2 = 0.72 * b2 + w * 0.30;
      nd[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2) * 0.92));
    }
    SD.noiseBuf = nBuf;

    /* 極低頻隨機聲帶抖動緩衝（6–18 Hz 有機微顫，賦予真實活體音色） */
    var jLen = Math.floor(a.sampleRate * 1.5);
    var jBuf = a.createBuffer(1, jLen, a.sampleRate);
    var jd = jBuf.getChannelData(0);
    var jl1 = 0, jl2 = 0;
    for (var k = 0; k < jLen; k++) {
      var wn = Math.random() * 2 - 1;
      jl1 += 0.0045 * (wn - jl1);
      jl2 += 0.0045 * (jl1 - jl2);
      jd[k] = Math.max(-1, Math.min(1, jl2 * 18.0));
    }
    SD.jitterBuf = jBuf;

    var comp = a.createDynamicsCompressor();
    comp.threshold.value = -15;
    comp.knee.value = 18;
    comp.ratio.value = 3.2;
    comp.attack.value = 0.012;
    comp.release.value = 0.28;

    var master = a.createGain();
    master.gain.value = SD.on ? 1.0 : 0.0001;
    comp.connect(master);
    master.connect(a.destination);
    SD.master = master;

    var dry = a.createGain();
    dry.gain.value = 0.88;
    dry.connect(comp);

    var wet = a.createGain();
    wet.gain.value = 0.68;
    var conv = a.createConvolver();
    conv.buffer = sdBuildIceLakeIR(a);
    var wetLp = a.createBiquadFilter();
    wetLp.type = 'lowpass';
    wetLp.frequency.value = 1650;
    wet.connect(conv);
    conv.connect(wetLp);
    wetLp.connect(comp);

    /* 極靜冰下 4 km 深水封閉壓力底鳴（壓在底層，絕不蓋過光語言叫聲） */
    var ambGain = a.createGain();
    ambGain.gain.value = 0.009;
    var ambLp = a.createBiquadFilter();
    ambLp.type = 'lowpass';
    ambLp.frequency.value = 98;
    ambLp.Q.value = 1.4;
    var nSrc = a.createBufferSource();
    nSrc.buffer = nBuf;
    nSrc.loop = true;
    var lfo = a.createOscillator(), lfoG = a.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.062;
    lfoG.gain.value = 22;
    lfo.connect(lfoG);
    lfoG.connect(ambLp.frequency);
    nSrc.connect(ambLp);
    ambLp.connect(ambGain);
    ambGain.connect(comp);
    nSrc.start();
    lfo.start();

    SD.dry = dry;
    SD.wet = wet;
  } catch (e) {
    SD.ac = null;
  }
  return SD.ac;
}

function sdSetMaster(on) {
  if (!SD.ac || !SD.master) return;
  var now = SD.ac.currentTime;
  SD.master.gain.cancelScheduledValues(now);
  SD.master.gain.setValueAtTime(Math.max(0.0001, SD.master.gain.value), now);
  SD.master.gain.linearRampToValueAtTime(on ? 1.0 : 0.0001, now + 0.24);
}

function sdUnlock() {
  var a = sdAudio();
  if (!SD.ready && a) {
    SD.ready = true;
    SD.first = performance.now();
    SD.greeted = false;
    SD.soloT = 0.20;
  }
  if (a && a.state === 'suspended') {
    a.resume().then(function() {
      SD.greeted = false;
      SD.soloT = 0.20;
      sdSetMaster(SD.on);
      sdBtn();
    });
  } else {
    sdSetMaster(SD.on);
  }
  sdBtn();
}
addEventListener('pointerdown', sdUnlock, true);
addEventListener('keydown', sdUnlock, true);

/* ---- 3D 空間定位與冰下 4 km 距離衰減（遠的比較悶、比較小聲、殘響較重） ---- */
function sdA() {
  if (typeof ICV !== 'undefined' && ICV.mode !== 'off') return ICV;
  if (typeof ALIEN !== 'undefined') return ALIEN;
  return null;
}

function sdSpatial(j) {
  var c = typeof SEEN !== 'undefined' && j ? SEEN.get(j.id) : null;
  if (!c || !EYEW) return { vol: 0, pan: 0, dist: 99999, cut: 750, dry: 0.35, wet: 0.90, inView: false };
  var p = c.p;
  var d = Math.hypot(p[0] - EYEW[0], p[1] - EYEW[1], p[2] - EYEW[2]);
  var vol = 0.92 / (1 + Math.pow(d / 6600, 1.55));
  var pan = 0, inView = false;
  if (typeof LASTVP !== 'undefined' && LASTVP) {
    var M = LASTVP;
    var w = M[3] * p[0] + M[7] * p[1] + M[11] * p[2] + M[15];
    if (w > 60) {
      var nx = (M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12]) / w;
      var ny = (M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13]) / w;
      pan = Math.max(-0.88, Math.min(0.88, nx * 0.88));
      inView = Math.abs(nx) < 1.25 && Math.abs(ny) < 1.25;
    }
  }
  var near = Math.exp(-d / 5200);
  /* 冰下封閉湖：近處清晰圓潤（~2.8 kHz），遠處低通悶暗（~440 Hz）且反射殘響比例拉高 */
  var cut = 440 + 2400 * near;
  var dry = 0.28 + 0.72 * near;
  var wet = 0.34 + 0.64 * (1 - near);
  return { vol: vol, pan: pan, dist: d, cut: cut, dry: dry, wet: wet, inView: inView };
}

function sdFlash(j, t, lv, meta) {
  SD.q.push({ j: j, at: performance.now() / 1000 + t, lv: lv, meta: meta || null });
}

/* ---- 核心：物理生物叫聲合成器（基音嚴格鎖定小三度梯子 f0，具起音、滑音、顫音、泛音、雙共振峰聲道與氣聲） ---- */
function sdBioCall(j, f0, tOff, vol, sp, dur, style) {
  var a = SD.ac;
  if (!SD.on || !a || a.state !== 'running' || document.hidden || SD.activeN >= 14) return;
  if (!isFinite(f0) || f0 < 24 || !isFinite(vol) || vol < 0.012) return;

  var T = a.currentTime + Math.max(0, tOff);
  var D = Math.max(0.14, Math.min(1.55, dur || 0.58));
  var id = (j && j.id) || 1;
  var g = (j && j.g) || {};
  var szN = Math.max(0, Math.min(1, ((g.size || 1) - 0.76) / 0.48));
  var tract = (1.14 - 0.26 * szN) * (0.94 + ((id * 19) % 13) * 0.01);
  var isHead = style === 'head';
  var isAlarm = style === 'alarm';
  var isFar = style === 'far';
  var isLow = f0 < 105;

  /* 1. 非對稱生物聲門波（主基音鎖定精準 f0；低於 105 Hz 的十六葉底層同步強化自然二、三次泛音確保音高清晰） */
  var glotBus = a.createGain();
  glotBus.gain.value = 1.0;

  var osc1 = a.createOscillator();
  osc1.type = 'sawtooth';
  var osc2 = a.createOscillator();
  osc2.type = 'triangle';
  var oscSub = null;

  /* 起音滑音弧線（從 0.91~0.95*f0 有機彎上精準 f0，尾音微墜 0.97*f0，像活體發聲而非平直合成音） */
  var atkGlide = isAlarm ? 0.022 : isHead ? 0.036 : Math.min(0.085, D * 0.16);
  var startMul = isAlarm ? 1.12 : isHead ? 0.94 : (0.90 + ((id * 7) % 5) * 0.01);
  var tailMul = isAlarm ? 0.86 : isHead ? 0.985 : 0.968;

  osc1.frequency.setValueAtTime(f0 * startMul, T);
  osc1.frequency.exponentialRampToValueAtTime(f0, T + atkGlide);
  osc1.frequency.setValueAtTime(f0, T + Math.max(atkGlide + 0.02, D * 0.68));
  osc1.frequency.exponentialRampToValueAtTime(f0 * tailMul, T + D);

  /* 第二振盪器：在低基音時補 2× 泛音（保持小三度音級不變），中高音時微失諧 +0.35% 模擬雙側生物膜共振 */
  var f2Mul = isLow ? 2.0 : 1.0035;
  osc2.frequency.setValueAtTime(f0 * f2Mul * startMul, T);
  osc2.frequency.exponentialRampToValueAtTime(f0 * f2Mul, T + atkGlide);
  osc2.frequency.setValueAtTime(f0 * f2Mul, T + Math.max(atkGlide + 0.02, D * 0.68));
  osc2.frequency.exponentialRampToValueAtTime(f0 * f2Mul * tailMul, T + D);

  var g1 = a.createGain();
  g1.gain.value = isLow ? 0.56 : 0.62;
  var g2 = a.createGain();
  g2.gain.value = isLow ? 0.52 : 0.34;
  osc1.connect(g1); g1.connect(glotBus);
  osc2.connect(g2); g2.connect(glotBus);

  if (isLow) {
    /* 十六葉超低音區（32~105 Hz）加 3× 柔和泛音讓筆電與耳機都能清楚聽出精準小三度階梯 */
    oscSub = a.createOscillator();
    oscSub.type = 'sine';
    oscSub.frequency.setValueAtTime(f0 * 3.0 * startMul, T);
    oscSub.frequency.exponentialRampToValueAtTime(f0 * 3.0, T + atkGlide);
    oscSub.frequency.setValueAtTime(f0 * 3.0, T + Math.max(atkGlide + 0.02, D * 0.68));
    oscSub.frequency.exponentialRampToValueAtTime(f0 * 3.0 * tailMul, T + D);
    var g3 = a.createGain();
    g3.gain.value = 0.24;
    oscSub.connect(g3); g3.connect(glotBus);
  }

  /* 2. 延遲有機顫音（Vibrato）＋微幅隨機聲帶抖動（Jitter） */
  var vib = a.createOscillator();
  vib.type = 'sine';
  vib.frequency.value = isAlarm ? 11.5 : (4.8 + ((id * 13) % 9) * 0.24);
  var vibG = a.createGain();
  var vibDepth = f0 * (isAlarm ? 0.024 : isHead ? 0.011 : 0.016);
  vibG.gain.setValueAtTime(0.0001, T);
  vibG.gain.linearRampToValueAtTime(vibDepth, T + Math.min(0.14, D * 0.38));
  vibG.gain.exponentialRampToValueAtTime(Math.max(0.001, vibDepth * 0.45), T + D);
  vib.connect(vibG);
  vibG.connect(osc1.frequency);
  vibG.connect(osc2.frequency);

  var jitSrc = null, jitG = null;
  if (SD.jitterBuf) {
    jitSrc = a.createBufferSource();
    jitSrc.buffer = SD.jitterBuf;
    jitSrc.loop = true;
    jitG = a.createGain();
    jitG.gain.value = f0 * (isAlarm ? 0.016 : 0.0075);
    jitSrc.connect(jitG);
    jitG.connect(osc1.frequency);
  }

  /* 柔順非線性飽和器：把硬電子鋸齒揉成活體有機膜泛音 */
  var shaper = a.createWaveShaper();
  shaper.curve = SD.glottalCurve;
  shaper.oversample = '2x';
  glotBus.connect(shaper);

  /* 3. 氣聲與喉部起音氣息（跟聲門波一起穿過同一組共振峰聲道，產生高度真實的動物發聲感） */
  var vocalSum = a.createGain();
  vocalSum.gain.value = 1.0;
  shaper.connect(vocalSum);

  var breathSrc = null, breathHp = null, breathG = null;
  if (SD.noiseBuf) {
    breathSrc = a.createBufferSource();
    breathSrc.buffer = SD.noiseBuf;
    breathSrc.loop = true;
    breathHp = a.createBiquadFilter();
    breathHp.type = 'highpass';
    breathHp.frequency.value = Math.max(180, Math.min(900, f0 * 0.9));
    breathG = a.createGain();
    var bPeak = isAlarm ? 0.36 : isHead ? 0.22 : 0.26;
    breathG.gain.setValueAtTime(0.0001, T);
    breathG.gain.linearRampToValueAtTime(bPeak, T + Math.min(0.025, D * 0.12));
    breathG.gain.exponentialRampToValueAtTime(bPeak * 0.38, T + Math.min(0.12, D * 0.42));
    breathG.gain.exponentialRampToValueAtTime(0.0001, T + D);
    breathSrc.connect(breathHp);
    breathHp.connect(breathG);
    breathG.connect(vocalSum);
  }

  /* 4. 雙動態聲道共振峰濾波器（F1／F2 口腔共鳴掃頻，外加直通低基音保底以確保小三度音準明確） */
  var f1Start = Math.max(190, Math.min(1450, Math.max(f0 * 1.45, 290) * tract));
  var f1End = Math.max(170, Math.min(1500, f1Start * (isHead ? 1.12 : isAlarm ? 1.28 : 0.82)));
  var f2Start = Math.max(540, Math.min(2850, Math.max(f0 * 3.1, 780) * tract));
  var f2End = Math.max(480, Math.min(2950, f2Start * (isHead ? 1.18 : 0.78)));

  var form1 = a.createBiquadFilter();
  form1.type = 'bandpass';
  form1.Q.value = isLow ? 3.0 : 3.8;
  form1.frequency.setValueAtTime(f1Start, T);
  form1.frequency.exponentialRampToValueAtTime(f1End, T + D);

  var form2 = a.createBiquadFilter();
  form2.type = 'bandpass';
  form2.Q.value = 4.6;
  form2.frequency.setValueAtTime(f2Start, T);
  form2.frequency.exponentialRampToValueAtTime(f2End, T + D);

  var bodyLp = a.createBiquadFilter();
  bodyLp.type = 'lowpass';
  bodyLp.frequency.setValueAtTime(Math.max(240, Math.min(1800, f0 * 2.2)), T);

  var fg1 = a.createGain(); fg1.gain.value = 0.85;
  var fg2 = a.createGain(); fg2.gain.value = isFar ? 0.20 : 0.46;
  var fgB = a.createGain(); fgB.gain.value = 0.48;

  var tractOut = a.createGain();
  tractOut.gain.value = 1.0;

  vocalSum.connect(form1); form1.connect(fg1); fg1.connect(tractOut);
  vocalSum.connect(form2); form2.connect(fg2); fg2.connect(tractOut);
  shaper.connect(bodyLp);  bodyLp.connect(fgB); fgB.connect(tractOut);

  /* 5. 冰下 4 km 距離低通與呼吸音量包絡（柔和有機起音與漸弱尾息） */
  var distLp = a.createBiquadFilter();
  distLp.type = 'lowpass';
  var cutHz = isFar ? Math.min(680, sp.cut) : sp.cut;
  distLp.frequency.setValueAtTime(Math.max(360, Math.min(3100, cutHz)), T);

  var env = a.createGain();
  var amp = Math.min(0.56, vol * (isHead ? 0.40 : isAlarm ? 0.44 : isFar ? 0.28 : 0.48));
  var atk = isAlarm ? 0.012 : isHead ? 0.022 : Math.min(0.055, D * 0.16);
  var rel = Math.max(0.06, D * 0.46);
  env.gain.setValueAtTime(0.0001, T);
  env.gain.linearRampToValueAtTime(amp, T + atk);
  env.gain.linearRampToValueAtTime(amp * 0.82, T + Math.max(atk + 0.02, D - rel));
  env.gain.exponentialRampToValueAtTime(0.0001, T + D + 0.03);

  tractOut.connect(distLp);
  distLp.connect(env);

  var out = env;
  if (typeof a.createStereoPanner === 'function') {
    var panner = a.createStereoPanner();
    panner.pan.setValueAtTime(sp.pan, T);
    env.connect(panner);
    out = panner;
  }

  var dg = a.createGain(); dg.gain.value = isFar ? 0.22 : sp.dry;
  var wg = a.createGain(); wg.gain.value = isFar ? 0.98 : sp.wet;
  out.connect(dg); dg.connect(SD.dry);
  out.connect(wg); wg.connect(SD.wet);

  SD.activeN++;
  var stopT = T + D + 0.06;
  osc1.onended = function() {
    SD.activeN = Math.max(0, SD.activeN - 1);
    try {
      osc1.disconnect(); osc2.disconnect(); if (oscSub) oscSub.disconnect();
      vib.disconnect(); vibG.disconnect();
      if (jitSrc) { jitSrc.disconnect(); jitG.disconnect(); }
      if (breathSrc) { breathSrc.disconnect(); breathHp.disconnect(); breathG.disconnect(); }
      glotBus.disconnect(); shaper.disconnect(); vocalSum.disconnect();
      form1.disconnect(); form2.disconnect(); bodyLp.disconnect();
      fg1.disconnect(); fg2.disconnect(); fgB.disconnect();
      tractOut.disconnect(); distLp.disconnect(); env.disconnect();
      out.disconnect(); dg.disconnect(); wg.disconnect();
    } catch (e) {}
  };

  osc1.start(T); osc1.stop(stopT);
  osc2.start(T); osc2.stop(stopT);
  if (oscSub) { oscSub.start(T); oscSub.stop(stopT); }
  vib.start(T); vib.stop(stopT);
  if (jitSrc) { jitSrc.start(T, Math.random() * 0.5); jitSrc.stop(stopT); }
  if (breathSrc) { breathSrc.start(T, Math.random() * 0.5); breathSrc.stop(stopT); }
}

/* ---- 嚴格依 2026-11-18 設定將字根轉成一／四／十六葉數位拍 ---- */
function sdDigits(w, L) {
  return L === 1 ? [3, 2, 1, 0].map(function(i) { return (w >> i) & 1; })
    : L === 4 ? [w >> 2, w & 3]
    : [w];
}

/* 身分句口號：保皇 9 12、共和 1 2、守冰 7 12；模仿者偽裝說他派口號 */
function sdSloganOf(j) {
  var f = j && j.fac;
  if (!SD_SLOGAN[f]) {
    var pool = ['royal', 'repub', 'ice'];
    f = pool[(((j && j.id) || 1) + Math.floor((typeof SIM !== 'undefined' ? SIM.T : 0) / 30)) % 3];
  }
  return SD_SLOGAN[f];
}

/* ---- 說出完整身分句（嚴格一拍 2 秒、句首雙閃 880 Hz × 2、小三度梯子基音、每聲一對一同步閃光） ---- */
function sdSpeakFull(j, minVol) {
  if (!j || j.st !== 'leaf' || j.dead || j.dark) return 0;
  var now = performance.now() / 1000;
  if (now < SD.fullLockUntil) return 0;   /* 嚴格保護：同一時間只讓一隻說完整句 */

  var sp = sdSpatial(j);
  var vol = Math.max(minVol || 0, sp.vol);
  if (vol < 0.020) return 0;

  var L = j.n === 16 ? 16 : j.n === 4 ? 4 : 1;
  var words = sdSloganOf(j);
  var D = [].concat.apply([], words.map(function(w) { return sdDigits(w, L); }));
  var tierLbl = L === 16 ? '十六葉' : L === 4 ? '四葉' : '一葉';
  var gloss = sdGloss(words);
  var showLine = sp.inView || sp.dist < 8200 || minVol >= 0.25;

  /* 句首雙閃：兩聲 880 Hz（t = 0 與 0.25 s），每聲同步閃光 */
  var headHz = 880;
  sdBioCall(j, headHz, 0, vol * 0.78, sp, 0.20, 'head');
  sdBioCall(j, headHz, SD_HEAD_GAP, vol * 0.74, sp, 0.20, 'head');
  sdFlash(j, 0, 1.0, { lv: 1.0, leaf: -1, kind: 'head', line: showLine ? (tierLbl + ' · ◉') : '' });
  sdFlash(j, SD_HEAD_GAP, 0.96, { lv: 0.96, leaf: -1, kind: 'head', line: showLine ? (tierLbl + ' · ◉◉') : '' });

  var pat = '◉◉ ';
  var maxT = SD_HEAD_LEAD;
  for (var i = 0; i < D.length; i++) {
    var d = D[i];
    var t = SD_HEAD_LEAD + i * SD_BEAT;
    var isLast = i === D.length - 1;

    if (L === 1) {
      /* 一葉（二進位 4 拍／字）：1 發 440 Hz 叫聲並點亮葉片；0 為靜默暗拍 */
      if (d) {
        pat += '●';
        var hz1 = sdLadderHz(1, 1);   /* 440.00 Hz */
        sdBioCall(j, hz1, t, vol * 0.98, sp, 0.56, 'body');
        sdFlash(j, t, 1.0, { lv: 1.0, leaf: 0, kind: 'bit', line: showLine ? (tierLbl + ' · ' + pat + (isLast && gloss ? '  「' + gloss + '」' : '')) : '' });
        maxT = Math.max(maxT, t + 0.65);
      } else {
        pat += '·';
        sdFlash(j, t, 0, { dark: true, leaf: 0, kind: 'dark', line: showLine ? (tierLbl + ' · ' + pat + (isLast && gloss ? '  「' + gloss + '」' : '')) : '' });
        maxT = Math.max(maxT, t + 0.35);
      }
    } else if (L === 4) {
      /* 四葉（四進位 2 拍／字）：第 k = d + 1 片葉＝ 440 × 2^((k - 4) / 4) */
      var hz4 = sdLadderHz(d + 1, 4);
      var sym = ['◔', '◑', '◕', '●'][d] || '●';
      pat += sym;
      sdBioCall(j, hz4, t, vol * 1.02, sp, 0.72, 'body');
      sdFlash(j, t, 1.0, { lv: 1.0, leaf: d, kind: 'quad', line: showLine ? (tierLbl + ' · ' + pat + (isLast && gloss ? '  「' + gloss + '」' : '')) : '' });
      maxT = Math.max(maxT, t + 0.80);
    } else {
      /* 十六葉（十六進位 1 拍／字）：同一片葉 d 閃兩下、叫兩聲，間隔嚴格 SD_GAP[d >> 2]（125 / 250 / 500 / 1000 ms） */
      var hz16 = sdLadderHz(d + 1, 16);
      var gap = SD_GAP[d >> 2];
      var gapSym = gap <= 0.13 ? '●●' : gap <= 0.26 ? '●·●' : gap <= 0.55 ? '●··●' : '●—●';
      var dur1 = Math.max(0.11, Math.min(0.46, gap * 0.82));
      var dur2 = 0.64;
      sdBioCall(j, hz16, t, vol * 1.08, sp, dur1, 'body');
      sdBioCall(j, hz16, t + gap, vol * 0.96, sp, dur2, 'body');
      sdFlash(j, t, 1.0, { lv: 1.05, leaf: d, kind: 'hex1', line: showLine ? (tierLbl + ' · ' + pat + '●') : '' });
      pat += gapSym + ' ';
      sdFlash(j, t + gap, 0.96, { lv: 0.98, leaf: d, kind: 'hex2', line: showLine ? (tierLbl + ' · ' + pat.trim() + (isLast && gloss ? '  「' + gloss + '」' : '')) : '' });
      maxT = Math.max(maxT, t + gap + 0.72);
    }
  }

  var totalDur = Math.max(2.2, maxT + 0.60);
  SD.fullLockUntil = now + totalDur;
  SD.fullSpeakerId = j.id;
  SD.cd.set(j.id, now + totalDur + 9.0);
  return totalDur;
}

/* ---- 規則三：沒人時遠處偶爾傳來極柔和悶遠的句首雙閃（兩聲 880 Hz 低通遠距殘響＋同步雙閃） ---- */
function sdFarDoubleFlash(j) {
  if (!j || j.st !== 'leaf' || j.dead || j.dark) return false;
  var sp = sdSpatial(j);
  var vol = Math.max(0.12, Math.min(0.32, sp.vol * 1.25));
  var farSp = {
    vol: vol,
    pan: sp.pan,
    dist: Math.max(9500, sp.dist),
    cut: Math.min(640, sp.cut),
    dry: 0.20,
    wet: 0.96,
    inView: sp.inView
  };
  sdBioCall(j, 880, 0, vol, farSp, 0.24, 'far');
  sdBioCall(j, 880, SD_HEAD_GAP, vol * 0.92, farSp, 0.24, 'far');
  sdFlash(j, 0, 0.85, { lv: 0.85, leaf: -1, kind: 'head', line: '' });
  sdFlash(j, SD_HEAD_GAP, 0.80, { lv: 0.80, leaf: -1, kind: 'head', line: '' });
  return true;
}

/* ---- 規則一：被嚇到的急促 5 連猛閃（每聲對齊一下閃光，基音仍在小三度梯子上急促跳躍） ---- */
function sdAlarm(j) {
  if (!j || j.st !== 'leaf' || j.dead) return;
  var sp = sdSpatial(j);
  if (sp.vol < 0.02) return;
  var steps = [880, 739.99, 880, 622.25, 739.99];   /* 小三度梯子高音區急促驚閃 */
  for (var i = 0; i < 5; i++) {
    var t = i * 0.095;
    sdBioCall(j, steps[i], t, sp.vol * 0.72 * (1 - i * 0.09), sp, 0.14, 'alarm');
    sdFlash(j, t, 1.0, { lv: 1.2, leaf: -1, kind: 'alarm', line: i === 0 ? '警戒 · ◉◉◉◉◉  「危險」' : '' });
  }
}

/* ---- 融合：設定「同步閃三次」＝三聲同步和聲叫聲（小三度純淨疊音，對齊三次閃光） ---- */
function sdFuse(j) {
  if (!j || j.st !== 'leaf' || j.dead) return;
  var sp = sdSpatial(j);
  var vol = Math.min(0.76, sp.vol * 1.3);
  if (vol < 0.02) return;
  for (var r = 0; r < 3; r++) {
    var t = r * 0.56;
    sdBioCall(j, 440, t, vol * 0.72, sp, 0.46, 'body');
    sdBioCall(j, 523.25, t + 0.02, vol * 0.52, sp, 0.44, 'body');   /* 小三度上行和聲 */
    sdFlash(j, t, 1.0, { lv: 1.25, leaf: -1, kind: 'fuse', line: r === 0 ? '融合 · ◉ ◉ ◉  「同步三閃」' : '' });
  }
}

/* ---- 遠處 4 km 厚冰蓋緩慢擠壓的冰層應力低響（環境現場感，極低音量不搶光語言） ---- */
function sdIceCreak() {
  var a = SD.ac;
  if (!SD.on || !a || a.state !== 'running' || document.hidden || !SD.noiseBuf) return;
  var T = a.currentTime;
  var dur = 1.7 + Math.random() * 1.2;
  var panVal = (Math.random() * 2 - 1) * 0.72;

  var ns = a.createBufferSource();
  ns.buffer = SD.noiseBuf;
  ns.loop = true;
  var bp = a.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 7.0;
  var f0 = 66 + Math.random() * 48;
  bp.frequency.setValueAtTime(f0, T);
  bp.frequency.exponentialRampToValueAtTime(f0 * (0.64 + Math.random() * 0.55), T + dur);

  var g = a.createGain();
  g.gain.setValueAtTime(0.0001, T);
  g.gain.linearRampToValueAtTime(0.032, T + dur * 0.36);
  g.gain.exponentialRampToValueAtTime(0.0001, T + dur);

  ns.connect(bp); bp.connect(g);
  var out = g;
  if (typeof a.createStereoPanner === 'function') {
    var pn = a.createStereoPanner();
    pn.pan.setValueAtTime(panVal, T);
    g.connect(pn); out = pn;
  }
  out.connect(SD.wet);
  ns.onended = function() {
    try { ns.disconnect(); bp.disconnect(); g.disconnect(); out.disconnect(); } catch (e) {}
  };
  ns.start(T, Math.random() * 0.4);
  ns.stop(T + dur + 0.05);
}

/* ---- 挑一隻適合發起完整身分句的近中景有葉水母（偏好四葉／十六葉讓階梯音高清楚可聞） ---- */
function sdPickSoloSpeaker(now) {
  if (typeof FARLIST === 'undefined') return null;
  var best = null, bestS = -1e9;
  for (var i = 0; i < FARLIST.length && i < 36; i++) {
    var c = FARLIST[i], j = c.j;
    if (!j || j.st !== 'leaf' || j.dead || j.dark || c.d > 12500) continue;
    if ((SD.cd.get(j.id) || 0) > now) continue;
    var sp = sdSpatial(j);
    var tierW = j.n === 16 ? 2.6 : j.n === 4 ? 2.3 : 0.9;
    var s = (sp.inView ? 2.4 : 0) + tierW - c.d / 9000 + Math.random() * 1.1;
    if (s > bestS) { bestS = s; best = j; }
  }
  return best;
}

/* ---- 規則三：挑一隻遠處水母發極淡句首雙閃 ---- */
function sdPickFarSpeaker(now) {
  if (typeof FARLIST === 'undefined') return null;
  var cands = [];
  for (var i = 0; i < FARLIST.length && i < 64; i++) {
    var c = FARLIST[i], j = c.j;
    if (!j || j.st !== 'leaf' || j.dead || j.dark) continue;
    if (j.id === SD.fullSpeakerId && now < SD.fullLockUntil) continue;
    if ((SD.cd.get(j.id) || 0) > now) continue;
    if (c.d >= 6800 && c.d <= 22000) cands.push(j);
  }
  if (!cands.length) return null;
  return cands[Math.floor(Math.random() * cands.length)];
}

/* ---- 每格推進 ---- */
function sdStep(dt) {
  var now = performance.now() / 1000;
  for (var i = SD.q.length - 1; i >= 0; i--) {
    var e = SD.q[i];
    if (e.at <= now) {
      if (e.lv > 0) e.j.fl = Math.max(e.j.fl || 0, e.lv);
      if (typeof window.exOnLightBeat === 'function') window.exOnLightBeat(e.j, e.meta);
      SD.q.splice(i, 1);
    }
  }
  if (document.hidden || typeof FARLIST === 'undefined' || !FARLIST.length) return;

  var audioLive = !!(SD.ac && SD.ac.state === 'running' && SD.on);

  /* 開聲瞬間立即由一隻近景水母說完整身分句，確保觀眾立刻聽到生物光語言 */
  if (audioLive && !SD.greeted && now >= SD.fullLockUntil) {
    var first = sdPickSoloSpeaker(now);
    if (first && sdSpeakFull(first, 0.34) > 0) {
      SD.greeted = true;
      SD.soloT = 3.5;
      SD.farT = 6.5;
    }
  }

  var A = sdA(), here = !!(A && A.P && A.pres > 0.3);
  SD.alarmT -= dt;
  SD.evT -= dt;
  SD.iceT -= dt;
  SD.farT -= dt;
  SD.soloT -= dt;

  if (audioLive && SD.iceT <= 0) {
    sdIceCreak();
    SD.iceT = 15 + Math.random() * 12;
  }

  var fullFree = now >= SD.fullLockUntil;

  for (var k = 0; k < FARLIST.length && k < 36; k++) {
    var c = FARLIST[k], j = c.j;
    if (!j || j.st !== 'leaf' || j.dead) continue;
    var p = SD.prev.get(j.id), fl = j.fl || 0, g = j.goal;
    SD.prev.set(j.id, fl);

    /* 規則一（受驚猛閃）：快揮推水驚動 → 急促 5 連驚叫與同步猛閃 */
    var hide = g && g.k === 'hide';
    if (hide && !j._sdHide && SD.alarmT <= 0 && c.d < 16000) {
      j._sdHide = true;
      SD.alarmT = 0.42;
      SD.cd.set(j.id, now + 4.0);
      sdAlarm(j);
    } else if (!hide) {
      j._sdHide = false;
    }

    /* 規則二（訪客停手靠近）：游過來的那隻以嚴格 2 秒一拍說完整身分句（同一時間只讓一隻說） */
    if (fullFree && here && g && g.k === 'alien' && A.P && (SD.cd.get(j.id) || 0) <= now) {
      var dA = Math.hypot(c.p[0] - A.P[0], c.p[1] - A.P[1], c.p[2] - A.P[2]);
      if (dA < 4600 && (p == null || fl >= p + 0.12 || Math.random() < dt * 0.9)) {
        if (sdSpeakFull(j, 0.32) > 0) {
          fullFree = false;
          SD.soloT = 3.2;
          break;
        }
      }
    }
  }

  /* 規則三（無人互動時）：遠處偶爾傳來悶遠雙閃（880 Hz × 2），加上輪流單一完整身分句 */
  if (!here) {
    if (SD.farT <= 0) {
      var farJ = sdPickFarSpeaker(now);
      if (farJ && sdFarDoubleFlash(farJ)) {
        SD.cd.set(farJ.id, now + 10.0);
        SD.farT = 6.5 + Math.random() * 6.5;
      } else {
        SD.farT = 3.0;
      }
    }
    if (fullFree && SD.soloT <= 0) {
      var solo = sdPickSoloSpeaker(now);
      if (solo && sdSpeakFull(solo, 0.24) > 0) {
        SD.soloT = 3.2 + Math.random() * 2.8;
      } else {
        SD.soloT = 1.8;
      }
    }
  }
}

/* 掛鉤融合事件（設定：融合同步三閃） */
if (typeof SIM !== 'undefined' && typeof SIM.fuse === 'function') {
  var sdFuse0 = SIM.fuse;
  SIM.fuse = function(g) {
    var r = sdFuse0.apply(this, arguments);
    try {
      var w = g && g[0], c = w && SEEN.get(w.id);
      if (c && EYEW && Math.hypot(c.p[0] - EYEW[0], c.p[1] - EYEW[1], c.p[2] - EYEW[2]) < 16000) sdFuse(w);
    } catch (e) {}
    return r;
  };
}

/* ---- 右下「聲音」鈕 ---- */
function sdBtn() {
  var b = document.getElementById('sdBtn');
  if (!b) return;
  b.textContent = !SD.on ? '聲音 關' : SD.ac && SD.ac.state === 'running' ? '聲音 開' : '點一下開聲音';
  b.classList.toggle('on', SD.on && !!SD.ac && SD.ac.state === 'running');
}
(function() {
  var bar = document.getElementById('exBar');
  if (!bar) return;
  var b = document.createElement('button');
  b.type = 'button';
  b.className = 'exBtn';
  b.id = 'sdBtn';
  bar.insertBefore(b, document.getElementById('exStatBtn') || null);
  b.addEventListener('click', function(e) {
    e.stopPropagation();
    sdUnlock();
    if (performance.now() - (SD.first || 0) < 800) SD.on = true;
    else SD.on = !SD.on;
    sdSetMaster(SD.on);
    sdBtn();
  });
  sdBtn();
})();

if (typeof exRenderFrame === 'function') {
  var sdRender0 = exRenderFrame;
  exRenderFrame = function(nowSec) {
    sdRender0(nowSec);
    var t = performance.now() / 1000, dt = Math.min(0.1, Math.max(0.001, t - (SD.lt || t)));
    SD.lt = t;
    sdStep(dt);
    if (typeof EX !== 'undefined' && EX.frameN % 30 === 0) sdBtn();
  };
}
