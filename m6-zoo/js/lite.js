/* ================= 弱電腦保險（2026-12-24 Claude Code） =================
   使用者：「點進去會卡，待會學校電腦跑沒問題吧」。
   原本的降級最低到 0.85 倍解析度、14 隻近景，只有內建顯示卡的舊電腦還是不夠。這裡在它外面再加三級，
   連續三秒低於 38 fps 才降一級，降了不會再升回去，避免畫面忽大忽小。跑得動的電腦不會觸發。
   網址加 ?lite=1 一開始就用省電畫質；加 ?lite=0 關掉。最後載入 */
var LT = { lv: 0, s: [1, 0.78, 0.6, 0.46], near: [99, 14, 10, 7], bad: 0, t0: 0, n: 0, off: /[?&]lite=0/.test(location.search) };
function ltSet(v) { LT.lv = Math.min(3, v); LT.bad = 0; if (LT.lv) { EX.msaa = 0; EX.msDrop = 3; } else { EX.msaa = 4; EX.msDrop = 0; EX.maxNear = 30; } sizeCV(); }
var ltSize0 = sizeCV; sizeCV = function() { ltSize0(); const s = LT.s[LT.lv]; if (s < 1 && typeof CV !== 'undefined' && CV) { CV.width = Math.max(480, Math.round(CV.width * s)); CV.height = Math.max(270, Math.round(CV.height * s)); } };
var ltPerf0 = exPerfStep; exPerfStep = function(dt, ms) {
  const w0 = EX.maxNear; ltPerf0(dt, ms);
  if (LT.lv) { EX.maxNear = Math.min(EX.maxNear, LT.near[LT.lv]); EX.msaa = 0; if (w0 < EX.maxNear) EX.maxNear = w0; }
  if (LT.off) return; const now = performance.now(); if (!LT.boot) { LT.boot = now; LT.t0 = now; if (/[?&]lite=1/.test(location.search)) ltSet(2); }
  LT.n++; const e = now - LT.t0; if (e < 1500) return; const f = LT.n * 1000 / e; LT.n = 0; LT.t0 = now;
  if (document.hidden || e > 4000 || now - LT.boot < 9000 || LT.lv >= 3) { LT.bad = 0; return; }   /* 剛載入的前九秒本來就會頓，不算 */
  /* 降了以後沒有變快，代表慢的不是顯示卡（例如投影機本來就只有每秒 30 格），就換回原本的畫質，不再動 */
  if (LT.chk) { LT.got = Math.max(LT.got, f); if (--LT.chk === 0 && LT.got < LT.was * 1.12) { ltSet(LT.from); LT.off = true; } return; }
  LT.f = f; if (f < 38) { if (++LT.bad >= 2) { LT.was = f; LT.from = LT.lv; LT.got = 0; LT.chk = 3; ltSet(LT.lv + (f < 18 ? 2 : 1)); } } else LT.bad = 0;
};
