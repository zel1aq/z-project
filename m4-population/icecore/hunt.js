// ================= 找獵物與躲敵人：探測光、追獵方向弧、掩體；流程與介面減法（2026-12-02） =================
// 來源：機制設計.md 第 18 題（agy 整理，使用者確認方向）。使用者：「怎麼躲敵人和找獵物，像槍戰就很明顯：找敵人是技術、有狙擊鏡、被射了會提示方位可以躲」。
// 全域名稱以 HU／hu 開頭。數字都是起點，要實測再調。
// 和設定的關係：
//   交接檔第 214 行：使用者說「凝視讀閃爍」不好玩 → 不讓玩家盯著等，改成主動發一道短探測光，對方 2 秒內反射回閃第一拍。
//   交接檔第 998 行：2026-11-17 使用者定「不做聲音，也不做水波感」→ 被追的方向提示只靠光：看得到「獵食的那一串」才亮，熄光埋伏的看不到。
// 一、右鍵＝開鏡瞄準＋探測光：按住右鍵拉近視野（出現準心，對準光點會亮圈），按左鍵或放開右鍵才發一道短探測光。
//   對準的那隻會反射性回閃一句，第一拍（2 秒）就看得出幾葉；小的會被嚇跑、膽大的大的會反衝過來。代價：你亮了一下，8 km 內比你大的會看到你。冷卻 2.5 秒。
// 二、追獵方向弧：chase.js 原本要先「學會獵食的那一串」才有，現在一開始就有（心跳聲仍要學會才有）。
// 三、掩體：rules.js 的 look 會問 huLOS：中間隔著湖岸岩壁、湖底的坡或冰，就看不到你；追你的會去你最後出現的地方找。
// 四、一句話目標、融合三格清單、零葉畫面、一葉的噴射改成輕點 Shift（按住 Shift 維持靜音衝刺、不破熄光）、介面照等級漸進出現。
var HU={aim:false,fired:false,zf:1,cd:0,lock:null,lockT:0,blockSaid:0,lvSeen:1,shT:0,shTap:false};

// ---- 拉近視野：M3 的 persp 只在主畫面呼叫一次，乘上縮放 ----
var huPersp0=persp;persp=function(fy,a,n,f){return huPersp0(fy*HU.zf,a,n,f)};

// ---- 準心附近的光點 ----
function huScreen(p){const M=LASTVP;if(!M)return null;const w=M[3]*p[0]+M[7]*p[1]+M[11]*p[2]+M[15];if(w<200)return null;return [(M[0]*p[0]+M[4]*p[1]+M[8]*p[2]+M[12])/w,(M[1]*p[0]+M[5]*p[1]+M[9]*p[2]+M[13])/w]}
function huPick(){let best=null,bv=1e9;for(const c of FARLIST){const j=c.j;if(j===ME||!(j.st==='leaf'||j.st==='primal')||c.d>LL.FAR||(c.occ||0)>0.5)continue;const q=huScreen(c.p);if(!q)continue;const r=Math.hypot(q[0],q[1]*innerHeight/innerWidth);if(r<0.09&&r+c.d/LL.FAR*0.02<bv){bv=r;best=c}}return best}
function huProbe(){const j=ME;if(!j||SP.over)return;if(j.st!=='leaf')return say('沒有葉片，發不了探測光');if(HU.cd>0)return;HU.cd=2.5;
  j.dark=false;j.fl=1;j.sig={L:j.disguise||j.n,t:SIM.T};
  for(const o of SIM.JEL)if(o!==j&&o.st==='leaf'&&o.n>j.n&&!o.king&&!o.guard&&Math.hypot(o.s-j.s,o.w-j.w)<8&&Math.random()<0.6)o.goal={k:'peek',p:[j.s,j.w],z:j.z,t:10};   // 你亮了，大的看得到
  const c=huPick();if(!c)return say('探測光沒有打到任何光點');const t=c.j;HU.lock=t;HU.lockT=8;
  if(t.st==='primal')return say(`打到一隻原絲水母，約 ${(c.d/1600).toFixed(1)} km`);
  LL.speech.delete(t.id);t._sayCd=0;llSpeak(t,t.disguise);   // 反射性回閃一句（往下裝的照樣裝）
  if(t.n<j.n&&!t.dark){const ux=t.s-j.s,uw=t.w-j.w,l=Math.hypot(ux,uw)||1;t.goal={k:'roam',p:[t.s+ux/l*5,t.w+uw/l*5],z:t.z,t:8}}   // 小的被嚇跑
  else if(t.n>j.n&&t.bold>0.5&&!t.king&&!t.guard)t.goal={k:'peek',p:[j.s,j.w],z:j.z,t:10}}   // 膽大的大的反衝過來
// 判讀小窗優先看探測光打到的那隻
var huTarget0=llTarget;llTarget=function(){if(HU.lock&&HU.lockT>0&&HU.lock.st==='leaf'){const c=SEEN.get(HU.lock.id),s=LL.speech.get(HU.lock.id),h=LL.heard.get(HU.lock.id);if(c&&(s||h&&llNow()-h.t<4))return {c,s,h}}return huTarget0()};
addEventListener('mousedown',e=>{if(!LOCKED)return;
  if(e.button===2){HU.aim=true;HU.fired=false;return}
  if(e.button===0&&HU.aim){HU.fired=true;huProbe()}});
addEventListener('mouseup',e=>{if(e.button===2&&HU.aim){HU.aim=false;if(LOCKED&&!HU.fired)huProbe()}});
addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('blur',()=>{HU.aim=false;HU.fired=false;HU.shT=0;HU.shTap=false});
document.addEventListener('pointerlockchange',()=>{if(!LOCKED){HU.aim=false;HU.fired=false;HU.shT=0;HU.shTap=false}});
// 準心
var HUR=document.createElement('div');HUR.id='huAim';document.getElementById('ui').appendChild(HUR);

// ---- 掩體：中間隔著湖岸、湖底的坡或冰，就看不到（rules.js 的 look 呼叫） ----
function huLOS(a,b){const N=8;for(let i=1;i<N;i++){const t=i/N,s=a.s+(b.s-a.s)*t,w=a.w+(b.w-a.w)*t,z=a.z+(b.z-a.z)*t;
  if(!inLake(s,w))return true;const zq=zoneQ(s,w)||4;if(z<bedMesh(s,w,zq)+200)return true;if(typeof iceZ==='function'&&z>iceZ(s,w)-120)return true}return false}
function huCover(){const T=SIM.T;if(!ME||ME.st!=='leaf')return;let lost=null;
  for(const j of SIM.JEL){if(j._blockMe&&T-j._blockMe<0.6&&j._seeMe&&T-j._seeMe.t<6&&j.n>ME.n){lost=j;if(!j._searched||T-j._searched>6){j._searched=T;j.goal={k:'peek',p:j._seeMe.p.slice(),z:ME.z,t:8}}}}   // 去你最後出現的地方找
  if(lost&&T-HU.blockSaid>6){HU.blockSaid=T;say('岩石擋住了你的光，追你的看不到你了')}}

// ---- 一句話目標（畫面上方）：照身體階段，只說現在最該做的一件事 ----
var huNext0=plNext;plNext=function(){const j=ME;if(!j)return '';if(j.st!=='leaf')return huNext0();const lv=spLv(j);
  if(j.n===1)return lv<3?'吃發光的光點，把人格穩定度存到等級 3　｜　看到邊緣亮起來就躲':'找 3 隻一葉，一起融合成四葉　｜　右鍵探測光看遠處是誰';
  if(j.n===4)return lv<3?'吃光點和一葉，把人格穩定度存到等級 3':'吃一葉、找 3 隻四葉融合成十六葉　｜　右鍵探測光拆穿往下裝的';
  return '十六葉：衝上排行榜第一、完成一生目標　｜　小心零葉圍攻'};

// ---- 融合三格清單（等級 3 起，四葉以下）＋照規矩誰主導 ----
function huChecklist(){const j=ME;if(!j||j.st!=='leaf'||j.n>=16||spLv(j)<3)return '';const m=(typeof fuMates0==='function'?fuMates0:spMates)(j),near=m.length,call=PL_CALL.filter(b=>b.st==='leaf'&&b.n===j.n).length;
  const eOK=j.E>0.3,c=(ok,t)=>`<span class="${ok?'ok':''}">${ok?'✓':'·'} ${t}</span>`;
  let pred='';if(near>=1&&typeof fuPredict==='function'){const L=fuPredict([j,...m].slice(0,4));pred=`<span>${L.w===ME?'照'+L.rule+'，你會主導':'照'+L.rule+'，你會輸（Q 硬融）'}</span>`}
  return `<div class="k huchk">${c(true,'等級 3')}${c(eOK,`能量 ${Math.round(j.E*100)}/30`)}${c(near>=3,`同伴 ${near+1}/4${call?'（'+call+' 隻游過來）':'｜F 呼叫'}`)}${pred}</div>`}
var huHud0=spHud;spHud=function(){huHud0();const j=ME;if(!j||SP.over)return;const k=huChecklist();if(k)HB.insertAdjacentHTML('beforeend',k);
};

// ---- 零葉畫面：畫面變暗，中間只留兩行 ----
var HUZ=document.createElement('div');HUZ.id='huZero';document.getElementById('ui').appendChild(HUZ);
function huZero(){const on=ME&&ME.st==='zero'&&typeof ZR!=='undefined'&&ZR.on&&!SP.over;document.body.classList.toggle('huzero',!!on);if(!on)return;
  const left=Math.ceil(Math.max(0,ME.E*SIM.PAR.ZERO_T));HUZ.innerHTML=`<b>葉片被吃掉了（${left} 秒後失格）</b><span>靠向十六葉搶回葉片，或找共和黨求救　F 找其他零葉　Enter 重開</span>`}

// ---- 按鍵：一葉的噴射改成輕點 Shift（<260 ms，按住 Shift 維持正常衝刺不破熄光），E 只給四葉、十六葉 ----
// 注意：controls.js 在 keydown 攔截 stopImmediatePropagation，因此由 act() 記下按下時間、keyup 算放開時間；若一格內按放完成則看 PRESS 補觸發
addEventListener('keyup',e=>{if(e.code!=='ShiftLeft'&&e.code!=='ShiftRight')return;
  if(HU.shT){const dt=performance.now()-HU.shT;HU.shT=0;
    if(dt<260&&LOCKED&&ME&&ME.st==='leaf'&&ME.n===1&&typeof abUse==='function'&&AB.cd<=0)abUse()}
  else if(LOCKED&&typeof PRESS!=='undefined'&&PRESS.includes(e.code))HU.shTap=true},true);
var huAct0=act;act=function(k){if(k==='ShiftLeft'||k==='ShiftRight'){
    if(HU.shTap){HU.shTap=false;if(LOCKED&&ME&&ME.st==='leaf'&&ME.n===1&&typeof abUse==='function'&&AB.cd<=0)abUse()}
    else if(LOCKED)HU.shT=performance.now();
    return}
  if(k==='KeyE'&&ME&&ME.st==='leaf'&&ME.n===1)return say('一葉的瞬收噴射改成點一下 Shift');huAct0(k)};

// ---- 介面照等級漸進出現：恢復頂部一句話 #goal；等級 1、2 先藏排行榜與左上目標 ----
(()=>{const st=document.createElement('style');st.textContent=
  '#goal{display:block!important;font-size:14.5px;pointer-events:none}'+
  'body.obs #goal,body.menu #goal,body.over #goal{display:none!important}'+
  '#huAim{position:fixed;left:50%;top:50%;width:34px;height:34px;margin:-17px 0 0 -17px;border:1px solid rgba(200,224,255,.55);border-radius:50%;pointer-events:none;display:none;z-index:6;box-shadow:0 0 8px rgba(140,185,255,.4);transition:transform .12s,border-color .12s,box-shadow .12s}'+
  '#huAim.hit{transform:scale(.82);border-color:#fff;box-shadow:0 0 14px rgba(190,225,255,.95)}'+
  'body.huaim #huAim{display:block}'+
  '#huZero{position:fixed;left:0;right:0;top:38vh;text-align:center;display:none;z-index:6;pointer-events:none;color:#e6f1ff;text-shadow:0 0 6px #020610,0 0 14px #020610}'+
  '#huZero b{display:block;font-size:24px;font-weight:500;margin-bottom:10px}#huZero span{font-size:15px;color:#b9cfe8}'+
  'body.huzero #huZero{display:block}body.huzero:after{content:"";position:fixed;inset:0;background:radial-gradient(ellipse at center,rgba(2,6,16,.15),rgba(2,6,16,.78));pointer-events:none;z-index:3}'+
  'body.huzero #rkBoard,body.huzero #goals,body.huzero #goal{display:none!important}'+
  '#hb .huchk span{margin-right:14px}#hb .huchk span.ok{color:#fff}#hb .hutips{opacity:.75}'+
  'body.hulv1 #rkBoard,body.hulv1 #goals,body.hulv2 #rkBoard,body.hulv2 #goals{display:none!important}';
  document.head.appendChild(st)})();
function huLv(){const lv=ME&&ME.st==='leaf'?spLv(ME):3;document.body.classList.toggle('hulv1',lv===1);document.body.classList.toggle('hulv2',lv===2)}

var huDraw0=draw;draw=function(){huDraw0();if(!ME)return;const dt=Math.min(0.1,deltaTime/1000);if(HU.cd>0)HU.cd-=dt;if(HU.lockT>0)HU.lockT-=dt;
  const aimOn=HU.aim&&LOCKED&&ME.st==='leaf',want=aimOn?0.42:1;HU.zf+=(want-HU.zf)*Math.min(1,dt*8);document.body.classList.toggle('huaim',aimOn);
  if(aimOn)HUR.classList.toggle('hit',!!huPick());
  if(frameCount%15===0){huCover();huLv()}if(frameCount%6===0)huZero()};
