/* ================= 光語言的聲音：改成像活的東西發出來的（2026-12-23 Claude Code） =================
   使用者：「聲音太像電音了，光語言的聲音做真實一點」。
   原本每一聲是合成器的鋸齒波加濾波器。這裡只換掉 sound.js 的 sdBioCall（怎麼發聲），音高、拍子、誰在說什麼都不變：
     小三度梯子、句首雙閃 880 Hz、一拍 2 秒、十六葉連兩下，照 2026-11-17／18 定案。
   做法是照真的共鳴腔算出每一個取樣點，沒有用任何振盪器：
     1. 氣流吹進軟的腔室：雜訊推動一組共鳴，所以音高聽得出來，但每一瞬間的強弱都在自然起伏。
     2. 開頭是膜被頂開的一下悶響，不是按下按鍵。
     3. 音高一直有細小的飄動，尾巴慢慢散掉、微微往下掉。
     4. 每隻的腔室大小、氣聲多寡、起音快慢都不同，聽得出是不同隻。
   拿掉這個檔案就回到原本的聲音。要放在 sound.js 後面。全域名稱以 VO／vo 開頭。 */
var VO = { buf: new Map(), max: 140, gen: new Map(), src: new Map(), live: new Set() };
/* 光語言要湊近才聽得清楚（2026-12-24 使用者）：一公里內是全音量，拉遠很快變小變悶，只剩一點點。說到一半鏡頭靠近也會跟著變大 */
function voDist(j) { const c = j && typeof SEEN !== 'undefined' ? SEEN.get(j.id) : null; return c && EYEW ? Math.hypot(c.p[0] - EYEW[0], c.p[1] - EYEW[1], c.p[2] - EYEW[2]) : 99999; }
function voNear(j) { const d = Math.max(0, voDist(j) - 500 * ((j && j.k) || 1)); return 0.035 + 0.965 / (1 + Math.pow(d / 1150, 2.4)); }
/* 這隻不說了（被搶走葉片、死掉、或改說別句）：還沒亮的光和還沒響的聲音一起取消 */
function voCut(j) { VO.gen.set(j.id, (VO.gen.get(j.id) || 0) + 1); SD.q = SD.q.filter(e => e.j !== j); const q = VO.src.get(j.id); if (q) { for (const s of q) try { s.stop(); } catch (e) {} q.clear(); } }

/* 2026-12-24：一葉、四葉、十六葉各有自己的嗓子，同時說話也分得出來。一葉短而薄，四葉圓而空，十六葉低而長 */
function voOf(j) { const v = voOf0(j), L = j && j.n === 16 ? 16 : j && j.n === 4 ? 4 : 1; v.id += L * 100; if (L === 1) { v.br = Math.min(0.95, v.br + 0.10); v.atk *= 0.55; v.dark *= 0.80; v.tail *= 0.60; } else if (L === 16) { v.br *= 0.70; v.atk *= 1.35; v.tail *= 1.55; v.th *= 0.75; } else { v.odd = Math.min(1, v.odd * 0.6); v.tail *= 1.10; } return v; }
function voOf0(j) {
  const id = ((j && j.id) || 1) % 14, h = k => { const x = Math.sin(id * 12.9898 + k * 78.233 + 1.7) * 43758.5453; return x - Math.floor(x); };
  return { id, br: 0.35 + 0.55 * h(1), atk: 0.028 + 0.060 * h(2), inh: 0.004 + 0.020 * h(3), dark: 0.55 + 0.75 * h(4), wob: 3.2 + 3.4 * h(5), wd: 0.003 + 0.006 * h(6), tail: 0.30 + 0.35 * h(7), odd: h(8), th: 78 + 60 * h(9), rnd: 1 + id * 7919 };
}

/* 算出一聲（單聲道）。f0 音高、D 秒數、style 種類、v 這隻的嗓子 */
function voRender(sr, f0, D, style, v) {
  let seed = (v.rnd * 48271 + Math.round(f0 * 10) * 31 + style.length * 977) % 2147483647 || 1;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, no = () => rnd() * 2 - 1;
  const alarm = style === 'alarm', head = style === 'head' || style === 'far', low = f0 < 105, tail = head ? 0.22 : alarm ? 0.10 : v.tail, N = Math.ceil((D + tail * 2.2) * sr), out = new Float32Array(N);
  const atk = alarm ? 0.010 : head ? 0.016 : Math.min(v.atk, D * 0.25), K = low ? 9 : f0 < 300 ? 6 : 5, P = [];
  for (let k = 1; k <= K; k++) {
    const f = f0 * k * (1 + v.inh * (k - 1) * 0.5); if (f > 5200) break;
    /* 越高的泛音越弱；很低的音把中間幾個泛音留著，小喇叭才聽得到 */
    let g = Math.pow(k, -(1.35 + v.dark * 0.55)); if (k % 2 === 0) g *= 0.55 + 0.45 * v.odd; if (low) g = Math.pow(k, -0.55) * Math.exp(-Math.pow((f - 260) / 420, 2) * 0.5) + (k === 1 ? 0.25 : 0);
    P.push({ m: f / f0, g, ph: rnd() * 6.283, a: 0, at: 0, bw: 2.5 + f * (0.010 + 0.008 * v.br), y1: 0, y2: 0, c1: 0, c2: 0, n: 0 });
  }
  let jit = 0, jt = 0, lpN = 0, hpN = 0, amp = 1, ampT = 1, lp = 0, bp1 = 0, bp2 = 0; const B = 32, fc = 1 - Math.exp(-6.283 * Math.min(4200, 700 + f0 * 2.6) / sr);
  for (let i = 0; i < N; i++) {
    const t = i / sr;
    if (i % B === 0) {
      /* 音高的飄動：慢的隨機漫步加一點顫動，起音從下面彎上來，尾巴往下掉 */
      jt += no() * 0.10; jt *= 0.985; jit += (jt - jit) * 0.05;
      const on = alarm ? 1 + 0.10 * Math.exp(-t / 0.03) : 1 - (head ? 0.030 : 0.055) * Math.exp(-t / (atk * 0.9)), off = t > D ? -0.030 * Math.min(1, (t - D) / (tail * 1.6)) : 0;
      const w = (1 + jit * 0.014 + v.wd * Math.sin(6.283 * v.wob * t + v.odd * 6) * Math.min(1, t / 0.25)) * on * (1 + off);
      ampT = 1 + no() * (alarm ? 0.55 : 0.34); amp += (ampT - amp) * 0.10;
      for (const p of P) { p.w = 6.283185 * f0 * p.m * w / sr; const r = Math.exp(-3.14159 * p.bw / sr); p.c1 = 2 * r * Math.cos(p.w); p.c2 = -r * r; p.n = Math.sqrt(1 - r) * 2.1 * Math.sin(Math.min(1.5, p.w)); p.at = 1 + no() * 0.65; p.a += ((p.at || 1) - p.a) * 0.045; }
    }
    /* 氣流：慢慢推開、維持、放掉 */
    const e = t < atk ? Math.sin(t / atk * 1.5708) : t < D ? 1 - 0.30 * (t - atk) / Math.max(0.01, D - atk) : 0.70 * Math.exp(-(t - D) / tail * 2.6), x = no();
    const drive = x * e * amp; let s = 0;
    for (const p of P) { const y = p.c1 * p.y1 + p.c2 * p.y2 + drive * p.n; p.y2 = p.y1; p.y1 = y; p.ph += p.w; s += p.g * (y * (0.75 + 0.75 * v.br) + Math.sin(p.ph) * e * amp * p.a * (0.62 - 0.30 * v.br)); }
    /* 氣聲：只留腔室附近的頻帶，不是嘶嘶聲 */
    lpN += (x - lpN) * Math.min(0.5, 6.283 * f0 * 3.2 / sr); hpN += (lpN - hpN) * Math.min(0.4, 6.283 * f0 * 0.8 / sr); s += (lpN - hpN) * e * amp * (alarm ? 0.42 : 0.10 + 0.20 * v.br);
    /* 開頭：膜被頂開的悶響 */
    if (t < 0.12) { bp1 += 6.283 * v.th * (1 + 0.8 * Math.exp(-t / 0.012)) / sr; s += Math.sin(bp1) * Math.exp(-t / 0.026) * Math.min(1, t / 0.003) * (head ? 0.28 : 0.50); }
    lp += (s - lp) * fc; out[i] = Math.tanh(lp * 1.15);
  }
  let pk = 1e-6; for (let i = 0; i < N; i++) pk = Math.max(pk, Math.abs(out[i]));
  const fo = Math.min(N, Math.floor(sr * 0.03)); for (let i = 0; i < N; i++) out[i] *= 0.9 / pk * (i > N - fo ? (N - i) / fo : 1);
  return out;
}
/* 算一聲大約 25 毫秒，放在背景（Worker）算，畫面才不會卡。算過的存起來重複用；背景開不起來時才在這裡直接算 */
function voBuf(a, f0, D, style, v, cb) {
  const k = `${f0.toFixed(1)}|${D.toFixed(2)}|${style}|${v.id}`, hit = VO.buf.get(k);
  if (hit) { cb(hit); return; }
  const done = d => { const b = a.createBuffer(1, d.length, a.sampleRate); b.copyToChannel(d, 0); if (VO.buf.size >= VO.max) VO.buf.delete(VO.buf.keys().next().value); VO.buf.set(k, b); return b; };
  if (VO.w === undefined) {
    try {
      VO.w = new Worker(URL.createObjectURL(new Blob([voRender.toString() + ';onmessage=e=>{const m=e.data,d=voRender(m.sr,m.f0,m.D,m.style,m.v);postMessage({k:m.k,d},[d.buffer])}'], { type: 'text/javascript' })));
      VO.wait = new Map();
      VO.w.onmessage = e => { const q = VO.wait.get(e.data.k); VO.wait.delete(e.data.k); if (q) { const b = q.done(e.data.d); q.cbs.forEach(f => f(b)); } };
      VO.w.onerror = () => { VO.w = null; };
    } catch (e) { VO.w = null; }
  }
  if (!VO.w) { cb(done(voRender(a.sampleRate, f0, D, style, v))); return; }
  const q = VO.wait.get(k); if (q) { q.cbs.push(cb); return; }
  VO.wait.set(k, { done, cbs: [cb] }); VO.w.postMessage({ k, sr: a.sampleRate, f0, D, style, v });
}
/* 聲音和閃光對齊：兩邊都晚一點點出發（留時間把聲音算好），閃光再等喇叭的延遲 */
var VO_LEAD = 0.15;
function voLat() { const a = typeof SD !== 'undefined' && SD.ac; return a && a.state === 'running' ? Math.min(0.35, (a.outputLatency || 0) + (a.baseLatency || 0)) : 0; }
if (typeof sdFlash === 'function') { var voFlash0 = sdFlash; sdFlash = function(j, t, lv, meta) { voFlash0(j, t + (SD.ac && SD.ac.state === 'running' ? (meta && meta.kind === 'alarm' ? 0.05 : VO_LEAD + 0.04) + voLat() : 0), lv, meta); }; }
var voCall0 = typeof sdBioCall === 'function' ? sdBioCall : null;
if (voCall0) sdBioCall = function(j, f0, tOff, vol, sp, dur, style) {
  const a = SD.ac;
  if (!SD.on || !a || a.state !== 'running' || document.hidden || SD.activeN >= 14) return;
  if (!isFinite(f0) || f0 < 24 || !isFinite(vol) || vol < 0.012) return;
  const far = style === 'far', D = Math.max(0.10, Math.min(1.3, dur || 0.58)), T = a.currentTime + (style === 'alarm' ? 0.05 : VO_LEAD) + Math.max(0, tOff), v = voOf(j);
  const jid = (j && j.id) || 0, gen = VO.gen.get(jid) || 0; SD.activeN++;
  voBuf(a, f0, D, style || 'body', v, buf => {
  if (a.currentTime > T + 0.25 || (VO.gen.get(jid) || 0) !== gen) { SD.activeN = Math.max(0, SD.activeN - 1); return; }   /* 太晚才算好就不放，免得和閃光對不上 */
  const s = a.createBufferSource(); s.buffer = buf;
  s.playbackRate.value = 1 + (Math.random() - 0.5) * 0.006;       /* 同一隻說兩次也不會一模一樣 */
  const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.4; lp.frequency.value = Math.max(420, Math.min(4200, (far ? Math.min(700, sp.cut) : sp.cut * 1.35)));
  const base = (style === 'head' ? 0.27 : style === 'alarm' ? 0.36 : far ? 0.16 : 0.50) * (0.92 + 0.16 * Math.random()), g = a.createGain(); g.gain.value = base * voNear(j);
  const live = { j, g, lp, base, far }; VO.live.add(live);
  s.connect(lp); lp.connect(g); let o = g;
  if (a.createStereoPanner) { o = a.createStereoPanner(); o.pan.value = sp.pan; g.connect(o); }
  const dg = a.createGain(), wg = a.createGain(); dg.gain.value = far ? 0.20 : sp.dry; wg.gain.value = far ? 0.98 : Math.min(1, sp.wet * 1.15);
  o.connect(dg); dg.connect(SD.dry); o.connect(wg); wg.connect(SD.wet);
  s.onended = () => { VO.live.delete(live); SD.activeN = Math.max(0, SD.activeN - 1); for (const n of [s, lp, g, o, dg, wg]) try { n.disconnect(); } catch (e) {} };
  if (!VO.src.has(jid)) VO.src.set(jid, new Set()); VO.src.get(jid).add(s); s.addEventListener('ended', () => { const q = VO.src.get(jid); if (q) q.delete(s); });
  s.start(Math.max(T, a.currentTime + 0.004));
  });
};

/* ---- 兩種進制同時說：說話的那隻旁邊有別的階層時，一起說同一個字。一葉四拍、四葉兩拍、十六葉一拍，聽得出誰快誰慢 ---- */
if (typeof sdSpeakFull === 'function') {
  var voSpeak0 = sdSpeakFull;
  sdSpeakFull = function(j, minVol) {
    if (j && performance.now() / 1000 >= SD.fullLockUntil && SD.q.some(e => e.j === j)) voCut(j);
    const T = voSpeak0(j, minVol); if (!(T > 0) || VO.duo) return T;
    const now = performance.now() / 1000, L = j.n === 16 ? 16 : j.n === 4 ? 4 : 1, W = sdSloganOf(j), used = new Set([L]); let end = SD.fullLockUntil;
    VO.duo = true; const own = sdSloganOf, id = SD.fullSpeakerId; sdSloganOf = () => W;
    try {
      for (const c of FARLIST.slice(0, 30)) { const o = c.j, l = o.n === 16 ? 16 : o.n === 4 ? 4 : 1; if (used.size > 2) break; if (o === j || o.st !== 'leaf' || (typeof LO !== 'undefined' && LO.S && o.fac !== j.fac) || o.dead || o.dark || used.has(l) || c.d > 9000 || (o.goal && (o.goal.k === 'hide' || o.goal.k === 'foe')) || !sdSpatial(o).inView) continue; used.add(l); SD.fullLockUntil = 0; if (SD.q.some(e => e.j === o)) voCut(o); if (voSpeak0(o, (minVol || 0) * 0.9) > 0) end = Math.max(end, SD.fullLockUntil); }
    } finally { sdSloganOf = own; SD.fullLockUntil = end; SD.fullSpeakerId = id; VO.duo = false; }
    VO.last = { at: now, tiers: [...used], words: W }; return Math.max(T, end - now);
  };
}
/* ---- 展場的水聲：跟著聲音開關，有人說話時退一點 ---- */
if (typeof sdStep === 'function' && typeof waMake === 'function') {
  var voStep0 = sdStep;
  sdStep = function(dt) {
    for (const e of SD.q) if (e.j.st !== 'leaf') { voCut(e.j); break; }
    voStep0(dt); const a = SD.ac; if (!a || a.state !== 'running' || !SD.master) return;
    if (!VO.water) { VO.water = waMake(a, SD.master, SD.wet); VO.water.live(); }
    for (const v of VO.live) { const n = voNear(v.j), t = a.currentTime; v.g.gain.setTargetAtTime(v.base * n, t, 0.12); if (!v.far) v.lp.frequency.setTargetAtTime(480 + 3700 * Math.min(1, n * 1.25), t, 0.12); }
    const lv = 0.66; if (VO.wl !== lv) { VO.water.level(lv, VO.wl ? 1.2 : 3); VO.wl = lv; } VO.water.on = SD.on;
  };
}
