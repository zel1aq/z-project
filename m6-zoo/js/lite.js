/* ================= 弱電腦保險（2026-12-24 Claude Code） =================
   使用者：「點進去會卡，待會學校電腦跑沒問題吧」。
   原本的降級最低到 0.85 倍解析度、14 隻近景，只有內建顯示卡的舊電腦還是不夠。這裡在它外面再加三級，
   連續三秒低於 38 fps 才降一級，降了不會再升回去，避免畫面忽大忽小。跑得動的電腦不會觸發。
   最後載入 */
var LT = { lv: 0, s: [1, 0.78, 0.6, 0.46], near: [99, 14, 10, 7], bad: 0, t0: 0, n: 0, cw: 0, off: false };
function ltSet(v) { LT.lv = Math.min(3, v); LT.bad = 0; LT.cw = 0; if (LT.lv) { EX.msaa = 0; EX.msDrop = 3; } else { EX.msaa = 4; EX.msDrop = 0; EX.maxNear = 30; } sizeCV(); }
/* 不包 sizeCV：高解析度螢幕時 creature.js 會再包一次，會繞過這裡。改成每格檢查，尺寸被改回去就再縮一次 */
function ltFit() { if (!LT.lv || typeof CV === 'undefined' || !CV || CV.width === LT.cw) return; const s = LT.s[LT.lv]; CV.width = LT.cw = Math.max(480, Math.round(CV.width * s)); CV.height = Math.max(270, Math.round(CV.height * s)); }
/* ?best=1 鎖住最佳畫質，不管多慢都不降（2026-12-24 使用者：沒插電也要展示最佳畫質）。也會記住，任何 ?lite= 都會解除 */
(function() { try { if (/[?&]best=1/.test(location.search)) { localStorage.setItem('icecore-best', '1'); localStorage.removeItem('icecore-lite'); } else if (/[?&](lite=[012]|best=0)/.test(location.search)) localStorage.removeItem('icecore-best'); LT.best = localStorage.getItem('icecore-best') === '1'; } catch (e) { LT.best = /[?&]best=1/.test(location.search); } })();
/* ?lite=1 省一點、?lite=2 省更多，這台電腦會記住，簡報按 L 進湖也一樣；?lite=0 換回來 */
(function() { const m = /[?&]lite=([012])/.exec(location.search); try { if (m) { if (m[1] === '0') localStorage.removeItem('icecore-lite'); else localStorage.setItem('icecore-lite', m[1]); } LT.start = m ? +m[1] : +(localStorage.getItem('icecore-lite') || 0) || 0; } catch (e) { LT.start = m ? +m[1] : 0; } })();
var ltPerf0 = exPerfStep; exPerfStep = function(dt, ms) {
  if (LT.best) { EX.msaa = 4; EX.msDrop = 0; EX.maxNear = 30; ltPerf0(dt, ms); EX.msaa = 4; EX.maxNear = 30; if (EX.pd !== 1) { EX.pd = 1; sizeCV(); } if (typeof CR !== 'undefined' && CR.hd) { CR.hdLow = 0; if (CR.hd < 2 && !/[?&]hd=0/.test(location.search)) { CR.hd = 2; sizeCV(); } } return; }
  const w0 = EX.maxNear; ltPerf0(dt, ms);
  if (LT.lv) { EX.maxNear = Math.min(EX.maxNear, LT.near[LT.lv]); EX.msaa = 0; if (w0 < EX.maxNear) EX.maxNear = w0; }
  const now = performance.now(); if (!LT.boot) { LT.boot = now; LT.t0 = now; if (LT.start) ltSet(LT.start); }
  ltFit();
  if (LT.off) return; if (typeof MP !== 'undefined' && MP.on) { LT.n = 0; LT.t0 = now; return; } LT.n++; const e = now - LT.t0; if (e < 1500) return; const f = LT.n * 1000 / e; LT.n = 0; LT.t0 = now;
  if (document.hidden || e > 4000 || now - LT.boot < 9000 || LT.lv >= 3) { LT.bad = 0; return; }   /* 剛載入的前九秒本來就會頓，不算 */
  /* 降了以後沒有變快，代表慢的不是顯示卡（例如投影機本來就只有每秒 30 格），就換回原本的畫質，不再動 */
  if (LT.chk) { LT.got = Math.max(LT.got, f); if (--LT.chk === 0 && LT.got < LT.was * 1.12) { ltSet(LT.from); LT.off = true; } return; }
  LT.f = f; if (f < 38) { if (++LT.bad >= 2) { LT.was = f; LT.from = LT.lv; LT.got = 0; LT.chk = 3; ltSet(LT.lv + (f < 18 ? 2 : 1)); } } else LT.bad = 0;
};
