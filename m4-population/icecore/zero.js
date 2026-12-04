// ================= 零葉求生與圍攻十六葉（2026-12-02） =================
// 來源：機制設計.md 待確認第 11 題（agy 提案），之後使用者逐條定了算法。全域名稱以 ZR／zr 開頭。數字（60 秒、6 秒）要實測再調。
// 依據 遊戲設計交接.md：
//   「想活，只能拿回葉片，唯一辦法是一群零葉圍攻十六葉」（第 1165 行）：所以拿回葉片只有圍攻一條路，星葉水母不會分葉給你。
//   「圍攻時零葉怎麼削國王」：零葉用觸手纏住十六葉，葉片裡的段沿著觸手流進零葉的身體。國王失去段就是失去記憶，q 跟著掉。
//   「零葉之間用觸手互碰確認」：零葉不發光，F 改成觸手互碰呼喚。
// 2026-12-02 使用者定的圍攻算法：
//   比段數。十六葉的段數＝16 片 × 4 段 × 寫過的節數（8 節寫滿＝512 段）。零葉變回一葉後，自己的每一節要 4 段。
//   參加的零葉節數加起來 N 節，就分走 4N 段（不夠分完也照比例分走），每隻各自變回一葉。
//   八面體不會被拿走：十六葉還是十六葉、節數不變，被拿走的段變回空白段（rules.js 的 empty），之後可以靠吃再寫滿。
//   從最新的段開始拿，碎片（第 1 節）最後才拿走；全部的段都被拿走時，十六葉才變成零葉。
// 玩家被吃或融合輸了，先變成零葉水母，約 60 秒（rules.js 的 ZERO_T）內要圍攻成功，不然失格。
var ZR={on:false,pack:[],sg:0,tgt:null,enT:0,hold:6,callR:6,tip:0,guardSaid:false};

function zrBanner(t,a,b){BN.innerHTML=`<b>${t}</b><span>${a}</span><em>${b}</em>`;BN.classList.add('on');clearTimeout(SP.bt);SP.bt=setTimeout(()=>BN.classList.remove('on'),9000)}
function zrStart(){ZR.on=true;ZR.pack=[];ZR.sg=0;ZR.tgt=null;ZR.guardSaid=false;ME.dark=false;ME.disguise=0;
  zrBanner('零葉水母','你失去了葉片','約 60 秒內要拿回葉片，唯一的辦法是圍攻十六葉：貼住牠 6 秒，牠葉片裡的段會流進你的身體。按 F 呼喚其他零葉，一起去節數越多、分走的越多。Enter 放棄這一生')}
function zrEnd(){ZR.on=false;for(const b of ZR.pack)b._zr=false;ZR.pack=[];ZR.sg=0;ZR.tgt=null}
var zrCheck0=spCheck;spCheck=function(){const j=ME;if(j&&!SP.over&&j.st==='zero'){if(!ZR.on)zrStart();return}if(ZR.on&&j&&j.st==='leaf')zrEnd();zrCheck0()};
var zrBecome0=become;become=function(j){zrBecome0(j);zrEnd()};

// 段數：寫過的節（rules.js 的 nodes）× 4 段 × 葉片數；零葉能接住的段＝自己的節數 × 4
function zrSegs(K){return 4*(K.n||1)*Math.max(0,K.nodes)}
// 零葉纏得住、段會流出來的對象：十六葉（又大又慢，掙不開），和共和黨（選擇不掙開，2026-12-02 使用者定）
function zrDonor(o){return o&&o.st==='leaf'&&(o.n===16||o.fac==='repub')}
function zrNodes(x){return Math.max(1,Math.round(x.nodes||8))}
function zrNear16(f){f=f||(o=>o.n===16);let b=null,bd=1e9;for(const o of SIM.JEL){if(o===ME||o.st!=='leaf'||!f(o))continue;const d=Math.hypot(o.s-ME.s,o.w-ME.w);if(d<bd){bd=d;b=o}}return b?{b,d:bd}:null}
function zrDir(o){const a=toXY(ME.s,ME.w),c=toXY(o.s,o.w);let r=Math.atan2(c[1]-a[1],c[0]-a[0])-LOOK.yaw;r=Math.atan2(Math.sin(r),Math.cos(r));const k=Math.round(r/(Math.PI/4));return {0:'前方',1:'左前方',2:'左方',3:'左後方',4:'後方','-4':'後方','-3':'右後方','-2':'右方','-1':'右前方'}[k]||'附近'}
function zrHere(){return [ME,...ZR.pack.filter(b=>Math.hypot(b.s-ME.s,b.w-ME.w)<2.2)]}

function zrStep(dt){if(!ZR.on||SP.over||!ME||ME.st!=='zero')return;const T=SIM.T,P=SIM.PAR;
  // 跟著你的零葉：在你身邊 0.9 km 繞一圈
  ZR.pack=ZR.pack.filter(b=>b.st==='zero'&&b._zr);
  ZR.pack.forEach((b,i)=>{const a=i*2.094+T*0.25,p=[ME.s+Math.cos(a)*0.9,ME.w+Math.sin(a)*0.9],d=Math.hypot(p[0]-b.s,p[1]-b.w);if(d>0.05){const v=Math.min(d,0.45*dt)/d,ns=b.s+(p[0]-b.s)*v,nw=b.w+(p[1]-b.w)*v;if(inLake(ns,nw)){b.s=ns;b.w=nw}b.th=Math.atan2(p[1]-b.w,p[0]-b.s)}
    b.z+=Math.max(-400*dt,Math.min(400*dt,ME.z-b.z));b.tgt=null});
  // 貼住十六葉或共和黨 6 秒
  const h=zrNear16(zrDonor),K=h&&h.d<SIM.touchD(ME,h.b)*1.3&&Math.abs(h.b.z-ME.z)<P.TOUCHZ*1.5?h.b:null;
  if(K!==ZR.tgt){ZR.tgt=K;ZR.sg=0}
  const here=zrHere();
  if(K&&zrSegs(K)>0){ZR.sg+=dt;K.E=Math.max(0.05,K.E-0.03*here.length*dt);K.v*=Math.exp(-dt*3);if(ZR.sg>=ZR.hold)zrWin(K,here)}
  else ZR.sg=Math.max(0,ZR.sg-dt*0.5);
  // 護衛削零葉（雙向消耗）
  if(SIM.JEL.some(g=>g.guard&&g.st==='leaf'&&Math.hypot(g.s-ME.s,g.w-ME.w)<4)){ME.E=Math.max(0,ME.E-0.02*dt);if(!ZR.guardSaid){ZR.guardSaid=true;say('護衛的光在削你的人格，撐不久')}}
  zrEncounter(dt)}

// 族群裡的零葉也會自己圍攻（rules.js 的 look 讓零葉朝看得到的十六葉游）：貼住同一隻十六葉滿 6 秒，照同一個算法分走段
function zrSiegeNPC(dt){for(const K of SIM.JEL){if(!zrDonor(K))continue;   /* 玩家是十六葉或共和黨時也會被纏住 */
    const G=SIM.JEL.filter(b=>b.st==='zero'&&!b.me&&!b._zr&&Math.hypot(b.s-K.s,b.w-K.w)<SIM.touchD(b,K)*1.3&&Math.abs(b.z-K.z)<SIM.PAR.TOUCHZ*1.5);
    if(G.length&&zrSegs(K)>0){K._sg=(K._sg||0)+dt;if(K._sg>=ZR.hold){K._sg=0;zrTake(K,G)}}else K._sg=Math.max(0,(K._sg||0)-dt*0.5)}}
function zrTake(K,here){const N=here.reduce((a,x)=>a+zrNodes(x),0),W=zrSegs(K),take=Math.min(W,4*N),dn=take/(4*(K.n||1)),gift=K.fac==='repub';
  for(const x of here){SIM.setLeaf(x,1);x.E=0.5;x.fl=1;x._zr=false;x.lastHurt=SIM.T;x.nodes=zrNodes(x);
    // 被救回來的零葉：派系跟八面體裡的人格走；身上是共和黨的段，愛群的比較會改投（玩家自己選，見 zrAsk）
    if(gift&&x!==ME&&x.fac!=='repub'&&Math.random()<x.soc)x.fac='repub'}
  if(K===ME&&!SP.over){if(typeof MD!=='undefined')MD.gaveSeg=(MD.gaveSeg||0)+take;ME.qc=Math.max(1,(ME.qc||1)-take*0.25);setTimeout(()=>say(`${here.length} 隻零葉纏住你，分走 ${Math.round(take)} 段記憶：人格穩定度 −${Math.round(take*0.25)}`),200)}
  K.nodes=Math.max(0,K.nodes-dn);K.empty=(K.empty||0)+dn;K.fl=1;
  if(K.nodes<1e-3){K.nodes=0;K.st='zero';K.n=0;K.k=SIM.TIER_K[0];K.E=1;K.frac=0;K.lastHurt=SIM.T}else K.E=Math.max(0.05,K.E-0.6*take/W);
  SIM.EV.siege=(SIM.EV.siege||0)+1;return {N,take}}
function zrWin(K,here){const {N,take}=zrTake(K,here);   // 八面體留著，被拿走的段變回空白段；全部被拿走才失去葉片
  ZR.siege=(ZR.siege||0)+1;zrEnd();bioRing(60,1);
  if(K.fac==='repub'&&K.n<16){say(`共和黨的水母沒有掙開，${here.length} 隻零葉從牠身上接走 ${Math.round(take)} 段，長回了葉片`);if(ME.fac!=='repub')zrAsk();return}
  if(K.fac&&ME.fac&&K.fac!==ME.fac&&typeof PS!=='undefined')PS.pen=Math.min(120,PS.pen+6);
  say(`圍攻成功：${here.length} 隻零葉一共 ${N} 節，分走 ${Math.round(take)} 段，各自長回葉片。${K.st==='zero'?'十六葉的段全部被拿走，牠變成零葉了':'牠身上還剩 '+Math.round(zrSegs(K))+' 段，碎片還在牠那裡'}`)}

// 被共和黨救回來：問一次要不要改投（15 秒內按 Y 改投，不按或按 N 就留在原派，身上帶著別派的段，人格穩定度上限被壓低）
function zrAsk(){ZR.ask=15;BN.innerHTML='<b>被共和黨救回來了</b><span>你身上的段都是共和黨的記憶</span><em>Y 改投共和黨，人格馬上穩定；N 留在原本的派系，人格穩定度上限被壓低，要慢慢寫回自己的記憶</em>';BN.classList.add('on');clearTimeout(SP.bt);SP.bt=setTimeout(()=>BN.classList.remove('on'),15000)}
function zrAnswer(yes){ZR.ask=0;BN.classList.remove('on');if(yes){ME.fac='repub';say('你改投了共和黨')}else{if(typeof PS!=='undefined')PS.pen=Math.min(120,PS.pen+12);say('你留在原本的派系：人格穩定度上限 −12')}}
// 身邊維持零葉 3、十六葉 1（照 encounter.js 的做法：從 35 km 外搬過來，放在背後或側面，族群總數不變）
function zrEncounter(dt){ZR.enT-=dt;if(ZR.enT>0)return;ZR.enT=3;const j=ME,d=b=>Math.hypot(b.s-j.s,b.w-j.w);
  const want=[['zero',3,b=>b.st==='zero'&&!b._zr],['shell',1,b=>b.st==='shell'],['big',1,b=>b.st==='leaf'&&b.n===16],['repub',1,b=>b.st==='leaf'&&b.fac==='repub'&&b.n<16]];
  for(const [k,n,f] of want){if(SIM.JEL.filter(b=>b!==j&&f(b)&&d(b)<9).length>=n)continue;const far=SIM.JEL.filter(b=>enFree(b)&&f(b)&&d(b)>35);if(!far.length)continue;const b=far[Math.floor(Math.random()*far.length)];
    for(let t=0;t<12;t++){const a=LOOK.yaw+(Math.random()-0.5)*2.6,r=5+Math.random()*4,xy=toXY(j.s,j.w),q=toSW(xy[0]+Math.cos(a)*r*U,xy[1]+Math.sin(a)*r*U);
      if(!inLake(q[0],q[1]))continue;const lo=bedZ(q[0],q[1])+900,hi=CFG.ICE_Z-600;if(lo>=hi)continue;b.s=q[0];b.w=q[1];b.z=b.z0=Math.max(lo,Math.min(hi,j.z+(Math.random()-0.5)*1600));b.goal=null;b.tgt=null;if(b.st==='zero')b.E=Math.max(b.E,0.6);return}}}

// ---- 按鍵：零葉時 F＝觸手互碰呼喚、Enter＝放棄 ----
var zrAct0=act;act=function(k){if(ZR.ask>0&&(k==='KeyY'||k==='KeyN')){zrAnswer(k==='KeyY');return}
  if(ME&&ME.st==='zero'&&ZR.on&&!SP.over){
    if(k==='KeyF'){let n=0,sh=0;for(const b of SIM.JEL){if(b===ME||b._zr)continue;if(Math.hypot(b.s-ME.s,b.w-ME.w)<ZR.callR){if(b.st==='zero'){/* 零葉想拿回葉片只能圍攻，叫得到的都會跟（交接檔：零葉的自覺＝拿回一片葉） */b._zr=true;ZR.pack.push(b);n++}else if(b.st==='shell')sh++}}
      const N=[ME,...ZR.pack].reduce((a,x)=>a+zrNodes(x),0);
      if(n)return say(`觸手互碰呼喚：${n} 隻零葉跟上來了（一共 ${ZR.pack.length+1} 隻、${N} 節，能分走 ${4*N} 段）${sh?'；另有 '+sh+' 具沒回應的空殼':''}`);
      if(sh)return say(`附近摸到 ${sh} 具空殼，只會反射性縮一下，沒有回應`);
      return say(`${ZR.callR} km 內沒有願意跟你的零葉水母`)}
    if(k==='Enter')return spOver('你放棄了，這一生結束');
    if(k==='KeyX'||k==='KeyG'||k==='KeyE')return say('沒有葉片，本來就不發光')}
  zrAct0(k)};

// ---- 畫面：底部狀態列、下一步 ----
var zrHud0=spHud;spHud=function(){const j=ME;if(!(j&&ZR.on&&j.st==='zero'&&!SP.over))return zrHud0();const left=Math.max(0,j.E*SIM.PAR.ZERO_T),here=zrHere(),N=here.reduce((a,x)=>a+zrNodes(x),0),K=ZR.tgt;
  HB.innerHTML=`<div class="top"><b>零葉水母</b><span>圍攻十六葉</span><span class="r">剩約 ${Math.ceil(left)} 秒</span></div><div class="bar"><i style="width:${(j.E*100).toFixed(1)}%"></i></div>
  <div class="k">F 呼喚零葉　你們 ${here.length} 隻、${N} 節，能分走 ${4*N} 段${K?'　牠身上 '+Math.round(zrSegs(K))+' 段':''}　Enter 放棄${K&&ZR.sg>0?'　<b>圍攻 '+ZR.sg.toFixed(1)+' / '+ZR.hold+' 秒</b>':''}</div>`;HB.classList.toggle('weak',j.E<0.25)};
var zrNext0=plNext;plNext=function(){const j=ME;if(!(j&&ZR.on&&j.st==='zero'))return zrNext0();const h=zrNear16();
  const r=zrNear16(o=>o.fac==='repub'&&o.n<16);
  return (h?`最近的十六葉在你${zrDir(h.b)}約 ${h.d.toFixed(1)} km${h.b.king?'（國王，有護衛）':''}`:'湖裡沒有十六葉了')+(r?`　｜　共和黨的水母不會掙開：最近的在你${zrDir(r.b)}約 ${r.d.toFixed(1)} km`:'')};
var zrDraw0=draw;draw=function(){zrDraw0();if(!ME)return;const dt=Math.min(0.1,deltaTime/1000);zrStep(dt);zrSiegeNPC(dt);if(ZR.ask>0){ZR.ask-=dt;if(ZR.ask<=0)zrAnswer(false)}};
