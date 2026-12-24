/* 簡報的聲音（2026-12-24）：整份有很輕的湖水聲；第 9 頁三種水母說同一個字，每一聲對準畫面上的那一下亮。
   瀏覽器規定要先按過鍵或點過畫面才能出聲。M 開關。進湖（L）時停掉，換展場自己的聲音 */
(() => {
  const D = { on: true, key: '' }, NOTE = (k, L) => 440 * Math.pow(2, (k - L) / 4);
  const VOX = [null, { id: 3, n: 1, pan: -0.55, vol: 0.62 }, { id: 8, n: 4, pan: 0.10, vol: 0.58 }, { id: 5, n: 16, pan: 0.65, vol: 0.85 }];
  const btn = () => { const b = document.querySelector('#snd'); if (b) b.textContent = D.on ? '聲音 開' : '聲音 關'; };
  const tone = (v, f, cb) => voBuf(D.a, f, 0.40, 'body', voOf(v), cb);
  const start = () => {
    if (D.a) { if (D.a.state === 'suspended') D.a.resume(); return; }
    const a = D.a = new (window.AudioContext || window.webkitAudioContext)(); D.out = a.createDynamicsCompressor(); D.out.threshold.value = -14; D.out.ratio.value = 3; D.m = a.createGain(); D.m.gain.value = 1; D.out.connect(D.m); D.m.connect(a.destination);
    D.w = waMake(a, D.out); D.w.level(0.36, 4); D.w.live();
    BODY.forEach((B, q) => { if (VOX[q]) for (const d of B.say) if (d >= 0) tone(VOX[q], NOTE(d + 1, B.n), () => {}); });   /* 先算好 */
  };
  const lat = () => Math.min(0.35, (D.a.outputLatency || 0) + (D.a.baseLatency || 0));
  const play = (v, f, lead) => tone(v, f, buf => { const a = D.a, s = a.createBufferSource(), g = a.createGain(), p = a.createStereoPanner(), w = a.createGain(); s.buffer = buf; g.gain.value = v.vol * (D.hov == null ? 0.85 : D.hov === v.n ? 1.4 : 0.3); p.pan.value = v.pan; w.gain.value = 0.42; s.connect(g); g.connect(p); p.connect(D.out); p.connect(w); w.connect(D.w.wet); s.start(a.currentTime + Math.max(0, lead)); });
  D.log = [];
  const step = () => {
    requestAnimationFrame(step); if (!D.a || D.a.state !== 'running') return;
    const inLake = live.classList.contains('on'), quiet = !D.on || inLake; if (D.q !== quiet) { D.q = quiet; const t = D.a.currentTime; D.m.gain.cancelScheduledValues(t); D.m.gain.setTargetAtTime(quiet ? 0 : 1, t, 0.15); D.w.on = !quiet; }
    if (quiet || S[i].id !== 's7') return;
    /* 往前看一點點，把還沒到的那一拍先排好，抵掉喇叭的延遲 */
    const now = performance.now(), cyc = BEAT * 4 + REST, ahead = 130 + lat() * 1000, at = now + ahead - langT; if (at < 0) return;
    const c = Math.floor(at / cyc), b = Math.floor((at - c * cyc) / BEAT), key = langT + '|' + c + '|' + b; if (b > 3 || D.key === key) return; D.key = key;
    const due = langT + c * cyc + b * BEAT; if (due < now - 60) return; const lead = (due - now) / 1000 - lat();
    BODY.forEach((B, q) => { const d = b < B.say.length ? B.say[b] : -1; if (VOX[q] && d >= 0) { play(VOX[q], NOTE(d + 1, B.n), lead); D.log.push([B.n, b, due, now + lead * 1000 + lat() * 1000]); if (D.log.length > 60) D.log.shift(); } });
  };
  /* 換了數字：先把新的那幾聲算好 */
  addEventListener('langword', () => { if (D.a) BODY.forEach((B, q) => { if (VOX[q]) for (const d of B.say) if (d >= 0) tone(VOX[q], NOTE(d + 1, B.n), () => {}); }); });
  /* 滑鼠移到哪一隻上面，就像湊過去聽，那隻變大聲 */
  addEventListener('pointermove', e => { const c = document.querySelector('#lang').getBoundingClientRect(), q = Math.floor((e.clientX - c.left) / c.width * 4); D.hov = S[i].id === 's7' && e.clientY > c.top && e.clientY < c.bottom && VOX[q] ? VOX[q].n : null; });
  const flip = () => { D.on = !D.on; btn(); start(); };
  addEventListener('pointerdown', start); addEventListener('keydown', e => { start(); if ((e.key === 'm' || e.key === 'M') && !e.ctrlKey && !e.metaKey && !e.altKey && !(document.activeElement && (document.activeElement.isContentEditable || /^(INPUT|SELECT)$/.test(document.activeElement.tagName)))) flip(); });
  document.querySelector('#snd').onclick = e => { e.stopPropagation(); flip(); }; btn(); requestAnimationFrame(step); window.DECKSND = D;
})();
