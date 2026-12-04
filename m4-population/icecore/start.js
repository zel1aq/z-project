// ================= 開場 =================
// 2026-11-29 使用者：開場先只放 START，放在畫面正中央，以遊戲為主（遊戲名稱、說明都先拿掉）。
// 背後是真的湖：開場和暫停時打開觀察鏡頭，繞著附近最大的一群，畫面壓暗霧化；開始後回到第一人稱。
(()=>{const S=document.getElementById('start'),go=document.getElementById('go');
  // 只有 START 會開始（controls.js 在任何地方按下滑鼠都會鎖滑鼠開始，這裡把其他地方的點擊攔下來）
  S.addEventListener('mousedown',e=>{if(!go.contains(e.target))e.stopPropagation()});
  let shown=null;
  function sync(){const on=getComputedStyle(S).display!=='none';if(on===shown||typeof OBS==='undefined')return;shown=on;   // 先等 OBS 存在再記狀態，不然開頁太快時永遠不會切到開場模式
    OBS.on=on;OBS.snap=true;OBS.t=0;document.body.classList.toggle('obs',on);document.body.classList.toggle('menu',on)}
  document.addEventListener('pointerlockchange',sync);setInterval(sync,300);
})();
