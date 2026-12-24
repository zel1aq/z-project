/* ================= 看故事（2026-12-24 Claude Code） =================
   使用者：「覺得沒有發揮好故事的設定，要不要幫我做影片放網站上，讓人看懂故事背景」。
   按「看故事」或 V 播放影片；剛進湖時中間下方有一個提示，十四秒後自己收起來。看完或按 Esc 回到湖裡。
   播放時湖先停下來、聲音也關掉。影片由 設計稿/影片/ 做出來，改字幕只要改那裡的 分鏡.js。影片只留線索，不講答案。
   接在 map.js 後面；拿掉這一行就沒有。全域名稱以 VD／vd 開頭 */
var VD = { on: false, src: (/icecore\.html$/.test(location.pathname) ? './m6-zoo' : '.') + '/assets/icecore-story.mp4?v=2' };
(function() {
  const css = document.createElement('style');
  css.textContent = `
  #vdBox{position:fixed;inset:0;z-index:40;background:#000;opacity:0;visibility:hidden;transition:opacity .6s,visibility .6s}#vdBox.on{opacity:1;visibility:visible}
  #vdBox video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000}
  #vdX,#vdHi{display:block!important;font:300 clamp(13px,.95vw,18px)/1 var(--sans);letter-spacing:.08em;color:#e6f1fd;background:rgba(4,10,24,.66);border:1px solid rgba(216,231,246,.42);border-radius:3px;cursor:pointer;padding:11px 18px}
  #vdX{position:absolute;right:clamp(18px,2.4vw,48px);top:clamp(16px,3vh,40px);opacity:0;transition:opacity .4s}#vdBox.ui #vdX,#vdX:focus-visible{opacity:1}
  #vdX:hover,#vdHi:hover{background:rgba(60,96,150,.6)}#vdX:focus-visible,#vdHi:focus-visible{outline:2px solid #9fd0f2;outline-offset:2px}
  #vdHi{position:fixed;left:50%;bottom:clamp(92px,15vh,170px);transform:translateX(-50%);z-index:12;padding:15px 26px;font-size:clamp(15px,1.15vw,22px);opacity:0;pointer-events:none;transition:opacity .9s}#vdHi.on{opacity:1;pointer-events:auto}
  #vdHi span{margin-left:.9em;color:rgba(200,220,246,.72)}`;
  document.head.appendChild(css);
  const b = document.createElement('div'); b.id = 'vdBox'; b.setAttribute('aria-hidden', 'true'); b.innerHTML = '<video playsinline controls preload="none"></video><button type="button" id="vdX">回到湖裡</button>'; document.body.appendChild(b);
  const h = document.createElement('button'); h.type = 'button'; h.id = 'vdHi'; h.innerHTML = '先看故事<span>兩分半</span>'; document.body.appendChild(h);
  const v = b.firstChild; VD.box = b; VD.v = v; VD.hi = h; let t = 0;
  ['pointerdown', 'pointerup', 'pointermove', 'click', 'wheel', 'dblclick'].forEach(k => { b.addEventListener(k, e => { e.stopPropagation(); b.classList.add('ui'); clearTimeout(t); t = setTimeout(() => b.classList.remove('ui'), 2600); }); h.addEventListener(k, e => e.stopPropagation()); });
  document.getElementById('vdX').addEventListener('click', () => vdClose()); h.addEventListener('click', () => vdOpen()); v.addEventListener('ended', () => vdClose()); v.addEventListener('error', () => { if (VD.on) vdClose(); });
  const bar = document.getElementById('exBar'), a = document.getElementById('loBtn'); if (bar && a) { const n = document.createElement('button'); n.type = 'button'; n.className = 'exBtn'; n.id = 'vdBtn'; n.textContent = '看故事'; n.title = '兩分半的影片，從有個東西掉進湖裡講起（鍵盤 V）'; bar.insertBefore(n, a); n.addEventListener('click', e => { e.stopPropagation(); vdOpen(); }); }
  addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'KeyV' && !e.repeat && !(typeof DR !== 'undefined' && DR.j)) { VD.on ? vdClose() : vdOpen(); return; }
    if (!VD.on) return; if (e.code === 'Escape') { e.preventDefault(); vdClose(); } else if (e.code === 'Space') { e.preventDefault(); v.paused ? v.play() : v.pause(); } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { e.preventDefault(); v.currentTime = Math.max(0, v.currentTime + (e.code === 'ArrowLeft' ? -5 : 5)); }
    if (!/^F\d+$/.test(e.code)) e.stopImmediatePropagation(); }, true);
})();
function vdOpen() { if (VD.on) return; if (typeof MP !== 'undefined' && MP.on) mpClose(); VD.on = true; VD.hi.classList.remove('on'); VD.shown = true; if (!VD.v.getAttribute('src')) VD.v.src = VD.src; VD.v.currentTime = 0; VD.box.classList.add('on'); VD.box.setAttribute('aria-hidden', 'false'); if (typeof SD !== 'undefined' && SD.ac && SD.ac.state === 'running') { VD.ac = true; SD.ac.suspend(); } const p = VD.v.play(); if (p) p.catch(() => {}); }
function vdClose() { if (!VD.on) return; VD.on = false; VD.v.pause(); VD.box.classList.remove('on'); VD.box.setAttribute('aria-hidden', 'true'); if (document.activeElement) document.activeElement.blur(); if (typeof SD !== 'undefined' && SD.ac && SD.on) SD.ac.resume().catch(() => {}); EX.lastT = 0; if (typeof exTouch === 'function') exTouch(); }
/* 播放時湖先停著，不搶顯示卡 */
var vdRaf0 = exRaf; exRaf = function(t) {
  if (VD.on) { EX.lastT = 0; if (typeof SD !== 'undefined' && SD.ac && SD.ac.state === 'running') SD.ac.suspend(); requestAnimationFrame(exRaf); return; } vdRaf0(t);
  if (!VD.t && EX.ready && EX.frameN > 4) VD.t = performance.now(); if (VD.t && !VD.shown) { const s = (performance.now() - VD.t) / 1000, on = s > 1.6 && s < 15.6 && !(typeof DR !== 'undefined' && DR.j) && !(typeof MP !== 'undefined' && MP.on) && (typeof loCan !== 'function' || loCan()); VD.hi.classList.toggle('on', on); if (s > 16) VD.shown = true; }
};
