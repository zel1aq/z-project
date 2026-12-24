/* ================= 深水的聲音（2026-12-24 Claude Code，第二版） =================
   使用者：「深海的聲音調整一下，要像 YouTube 影片那樣」。那種影片的聽感是：很低、很寬、很長的迴響，像整個人沉在水裡，
   遠方偶爾傳來拖得很長的低吟。展場和簡報共用，全部即時算，沒有用別人的錄音。
     1 低鳴：水壓推著很大的空腔共鳴，幾個低音各自慢慢漲落，一直都在
     2 水體：悶在水裡的水聲，左右耳不同，緩緩翻動
     3 暗流：一大片水從旁邊推過去
     4 氣泡：一串串咕嚕往上
     5 遠方的低吟：四公里厚的冰慢慢擠壓，拖得很長、往下沉
     6 冰裂：很久才一次，高音先到、低音後到
   全域名稱以 WA／wa 開頭 */
function waIR(a, sec) {   /* 封閉湖的迴響：又長又悶 */
  const n = Math.floor(a.sampleRate * sec), b = a.createBuffer(2, n, a.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const u = i / n; l += (0.02 + 0.22 * Math.pow(1 - u, 2)) * (Math.random() * 2 - 1 - l); d[i] = l * Math.min(1, i / 900) * Math.pow(1 - u, 2.6) * 1.6; } }
  return b;
}
function waMake(a, out, wet) {
  const W = { a, bus: a.createGain(), wet, timers: [], on: true }, g = v => { const x = a.createGain(); x.gain.value = v; return x; };
  W.bus.gain.value = 0; const lim = a.createDynamicsCompressor(); lim.threshold.value = -13; lim.knee.value = 10; lim.ratio.value = 10; lim.attack.value = 0.02; lim.release.value = 0.4; W.bus.connect(lim); lim.connect(out);   /* 開大聲也不會爆音 */
  if (!wet) { const cv = a.createConvolver(); cv.buffer = waIR(a, 6.5); W.wet = g(1.0); W.wet.connect(cv); cv.connect(W.bus); }
  const n = Math.floor(a.sampleRate * 9), nb = a.createBuffer(2, n, a.sampleRate), X = Math.floor(a.sampleRate * 0.4);
  for (let c = 0; c < 2; c++) { const d = nb.getChannelData(c), t = new Float32Array(n + X); let b0 = 0, b1 = 0, b2 = 0; for (let i = 0; i < n + X; i++) { const w = Math.random() * 2 - 1; b0 = 0.997 * b0 + w * 0.05; b1 = 0.963 * b1 + w * 0.11; b2 = 0.57 * b2 + w * 0.32; t[i] = (b0 + b1 + b2) * 0.55; } for (let i = 0; i < n; i++) { const k = i < X ? i / X : 1; d[i] = t[i] * Math.sqrt(k) + (i < X ? t[n + i] * Math.sqrt(1 - k) : 0); } }
  W.nb = nb;
  const loop = rate => { const s = a.createBufferSource(); s.buffer = nb; s.loop = true; s.playbackRate.value = rate; s.start(0, Math.random() * 8); return s; };
  const bi = (type, f, q) => { const x = a.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q || 0.5; return x; };
  const lfo = (f, amt, to) => { const o = a.createOscillator(), k = g(amt); o.frequency.value = f; o.connect(k); k.connect(to); o.start(0); };
  const ch = (...x) => { for (let i = 0; i < x.length - 1; i++) x[i].connect(x[i + 1]); };
  /* 迴響給低鳴和低吟專用，比說話的更長 */
  const hall = a.createConvolver(), hin = g(1), hout = g(0.9); hall.buffer = waIR(a, 7.5); ch(hin, hall, hout, W.bus); W.hall = hin;
  /* 1 低鳴：雜訊通過很窄的共鳴，所以有音高但不是電子音；五個低音各走各的 */
  [[43.6, 26, 3.6, 0.031], [58.3, 30, 3.4, 0.023], [87.3, 34, 3.4, 0.041], [116.5, 36, 1.9, 0.029], [174.6, 38, 0.9, 0.053]].forEach(([f, q, lv, sp], i) => { const b1 = bi('bandpass', f, q), b2 = bi('bandpass', f * 1.004, q * 0.6), k = g(lv * 0.62), pn = a.createStereoPanner(); pn.pan.value = [0, -0.3, 0.35, -0.55, 0.55][i]; ch(loop(0.7 + i * 0.07), b1, b2, k, pn); pn.connect(W.bus); const h = g(0.55); pn.connect(h); h.connect(hin); lfo(sp, lv * 0.40, k.gain); lfo(sp * 1.7, lv * 0.16, k.gain); });
  { const k = g(0.14); ch(loop(0.45), bi('highpass', 30), bi('lowpass', 75, 0.7), k, W.bus); lfo(0.019, 0.07, k.gain); }
  /* 2 水體 */
  { const lp = bi('lowpass', 330, 1.6), k = g(0.42); ch(loop(0.62), bi('highpass', 90, 0.6), lp, k, W.bus); lfo(0.11, 95, lp.frequency); lfo(0.047, 80, lp.frequency); lfo(0.071, 0.12, k.gain); }
  { const bp = bi('bandpass', 520, 1.4), k = g(0.10); ch(loop(0.8), bp, k, W.bus); lfo(0.19, 170, bp.frequency); lfo(0.09, 0.05, k.gain); }
  /* 3 水流 */
  W.gust = (T, D, p0, p1, lv) => { const s = a.createBufferSource(); s.buffer = nb; s.loop = true; const bp = bi('bandpass', 210, 1.1), k = g(0), pn = a.createStereoPanner(); bp.frequency.setValueAtTime(190, T); bp.frequency.linearRampToValueAtTime(460, T + D * 0.45); bp.frequency.linearRampToValueAtTime(170, T + D); k.gain.setValueAtTime(0, T); k.gain.linearRampToValueAtTime(lv, T + D * 0.42); k.gain.linearRampToValueAtTime(0, T + D); pn.pan.setValueAtTime(p0, T); pn.pan.linearRampToValueAtTime(p1, T + D); ch(s, bp, k, pn, W.bus); const h = g(0.5); pn.connect(h); h.connect(hin); s.start(T, Math.random() * 7); s.stop(T + D + 0.1); };
  /* 4 氣泡：越小的音越高，冒出來的瞬間音高往上彎，很快就沒了 */
  W.bubbles = (T, n, pan) => { let t = T; for (let i = 0; i < n; i++) { const f = 210 * Math.pow(2, Math.random() * 1.9), d = 0.035 + 26 / f, o = a.createOscillator(), k = g(0), lp = bi('lowpass', 1100), pn = a.createStereoPanner(), lv = (0.05 + 0.10 * Math.random()) * Math.min(1, 420 / f + 0.3); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * (1.12 + 0.30 * Math.random()), t + d * 1.6); k.gain.setValueAtTime(0, t); k.gain.linearRampToValueAtTime(lv, t + 0.004); k.gain.exponentialRampToValueAtTime(0.0001, t + d * 2.4); pn.pan.value = Math.max(-1, Math.min(1, pan + (Math.random() - 0.5) * 0.4)); ch(o, k, lp, pn); const dr = g(0.55), we = g(0.55); pn.connect(dr); dr.connect(W.bus); pn.connect(we); we.connect(W.wet); o.start(t); o.stop(t + d * 2.6); t += 0.035 + 0.20 * Math.random() * Math.random() * (1 + i * 0.12); } };
  /* 5 遠方的低吟：雜訊推動一個慢慢往下滑的窄共鳴，幾乎只聽得到迴響 */
  W.moan = (T, D, f, lv, pan) => { const out_ = g(0), pn = a.createStereoPanner(), dr = g(0.12), we = g(1.5); pn.pan.setValueAtTime(pan, T); pn.pan.linearRampToValueAtTime(pan * 0.4, T + D); [[1, 34, 1], [2.01, 30, 0.50], [3.02, 26, 0.20]].forEach(([m, q, v]) => { const s = a.createBufferSource(); s.buffer = nb; s.loop = true; const b = bi('bandpass', f, q), b2 = bi('bandpass', f, q * 0.5), k = g(v); for (const x of [b, b2]) { x.frequency.setValueAtTime(f * m * 0.92, T); x.frequency.linearRampToValueAtTime(f * m * 1.06, T + D * 0.28); x.frequency.exponentialRampToValueAtTime(f * m * 0.66, T + D); } ch(s, b, b2, k, out_); s.start(T, Math.random() * 7); s.stop(T + D + 0.2); }); out_.gain.setValueAtTime(0, T); out_.gain.linearRampToValueAtTime(lv, T + D * 0.35); out_.gain.linearRampToValueAtTime(lv * 0.8, T + D * 0.6); out_.gain.linearRampToValueAtTime(0, T + D); ch(out_, pn); pn.connect(dr); dr.connect(W.bus); pn.connect(we); we.connect(hin); };
  /* 6 冰裂：高音先到、低音後到 */
  W.ice = (T, lv, pan) => { const sr = a.sampleRate, D = 0.9, m = Math.floor(sr * D), b = a.createBuffer(1, m, sr), d = b.getChannelData(0); let ph = 0, l = 0, r = 0; for (let i = 0; i < m; i++) { const t = i / sr, f = 95 + 1500 / Math.pow(1 + t * 17, 1.7); r += 0.02 * (Math.random() * 2 - 1 - r); ph += 6.28318 * f * (1 + r * 0.35) / sr; const x = Math.sin(ph) * 0.55 + (Math.random() * 2 - 1) * 0.55 * Math.exp(-t * 34); l += 0.24 * (x - l); d[i] = l * Math.min(1, t / 0.002) * Math.exp(-t * 5.2) * Math.min(1, (D - t) * 20); } const s = a.createBufferSource(); s.buffer = b; s.playbackRate.value = 0.7 + 0.5 * Math.random(); const k = g(lv), pn = a.createStereoPanner(), dr = g(0.22); pn.pan.value = pan; ch(s, k, pn); pn.connect(W.wet); pn.connect(dr); dr.connect(W.bus); s.start(T); };
  W.level = (v, sec) => { const t = a.currentTime; W.bus.gain.cancelScheduledValues(t); W.bus.gain.setValueAtTime(W.bus.gain.value, t); W.bus.gain.linearRampToValueAtTime(v, t + (sec || 1.5)); };
  W.live = () => { const ok = () => a.state === 'running' && !document.hidden && W.on, R = (x, y) => x + Math.random() * (y - x), every = (x, y, f) => { const go = () => { if (ok()) f(a.currentTime + 0.05); W.timers.push(setTimeout(go, R(x, y) * 1000)); }; W.timers.push(setTimeout(go, R(x * 0.2, x * 0.7) * 1000)); };
    every(5, 11, T => { const s = Math.random() < 0.5 ? -1 : 1; W.gust(T, R(7, 13), -0.9 * s, 0.9 * s, R(0.35, 0.70)); }); every(7, 16, T => W.bubbles(T, 5 + Math.floor(Math.random() * 16), R(-0.8, 0.8))); every(13, 27, T => W.moan(T, R(5, 9), R(74, 150), R(2.6, 4.6), R(-0.8, 0.8))); every(45, 90, T => W.ice(T, R(0.12, 0.26), R(-0.9, 0.9))); };
  return W;
}
