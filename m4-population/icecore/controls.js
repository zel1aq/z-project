// ================= 操作 =================
// 要在 M3 的 sketch.js 之前載入：先攔下按鍵，M3 原本的快捷鍵（S、W、F、M…）才不會跟 WASD 打架。
var KEY={},PRESS=[],LOOK={yaw:0,pitch:-0.05},LOCKED=false;
addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;e.stopImmediatePropagation();
  const k=e.code;if(['Space','Tab','ArrowUp','ArrowDown'].includes(k))e.preventDefault();
  if(!e.repeat)PRESS.push(k);KEY[k]=true},true);
addEventListener('keyup',e=>{KEY[e.code]=false},true);
addEventListener('blur',()=>{KEY={}});
addEventListener('mousedown',()=>{if(!LOCKED&&document.body.requestPointerLock)try{const p=document.body.requestPointerLock();if(p&&p.catch)p.catch(()=>{})}catch(_){}});
document.addEventListener('pointerlockchange',()=>{LOCKED=!!document.pointerLockElement;document.body.classList.toggle('locked',LOCKED)});
addEventListener('mousemove',e=>{if(!LOCKED)return;LOOK.yaw-=e.movementX*0.0022;LOOK.pitch=Math.max(-1.35,Math.min(1.35,LOOK.pitch-e.movementY*0.0022))});
