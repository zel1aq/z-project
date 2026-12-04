// ================= 融合基因流派、主動戰術光語（T＋F）、晚年衰退（2026-12-03 agy） =================
// 依據：
//   1. 交接檔「演化與體型取捨」＋ rules.js 的 aspect／tent／speed 基因：融合時混合四隻基因，讓每局組出不同手感流派。
//   2. 交接檔第 1505 行「自己試：閃一個字看水母怎麼反應，說錯有代價」：T 鍵備好「有食物」或「危險」，按 F 發出（發完自動回正常 F）。
//   3. 交接檔第 1535 行定案「衰老會壓低 q 上限，晚年能力變少」：餘命不足 65 年時緩慢壓低人格穩定度上限。
// 全域名稱皆以 TC／tc 開頭。數字皆為起點，要實測再調。
var TC={sayMode:0,oldNoted:false,fusedBuild:false,lastFd:0,cd:0};
var TC_HARD={size:[0.8,1.2],speed:[0.4,2.2],tone:[-1,1],aspect:[0.8,1.25],tent:[0.7,1.35]};
function tcClamp(k,v){const r=TC_HARD[k];return r?Math.max(r[0],Math.min(r[1],v)):v}

// ---- 體型傾向判斷與物理取捨 ----
function tcTrait(g){if(!g)return '均衡體型';const a=g.aspect||1,t=g.tent||1,v=g.speed||1;
  if(a>=1.04&&v>=1.04)return '流線快傘';
  if(a<=0.95)return '寬傘深吸';
  if(t>=1.07)return '長觸手';
  if(v>=1.14)return '疾游型';
  return '均衡體型'}
function tcSwimMult(g){if(!g)return 1;return (1+0.38*((g.aspect||1)-1))*(1.12-0.12*(g.tent||1))}
function tcFeedMult(g){if(!g)return 1;return (1-0.35*((g.aspect||1)-1))*(0.75+0.25*(g.tent||1))}

// ---- 右鍵探測光打中同階時，報出對方體型傾向（讓玩家能挑同伴組流派） ----
if(typeof huProbe==='function'){var tcProbe0=huProbe;huProbe=function(){
  const prevCd=typeof HU!=='undefined'?HU.cd:0;tcProbe0();
  if(prevCd>0||!ME||ME.st!=='leaf'||typeof HU==='undefined'||!HU.lock)return;
  const t=HU.lock;if(t.st==='leaf'&&t.n===ME.n&&t.g){
    setTimeout(()=>{if(ME&&!SP.over&&t.st==='leaf')say(`對方體型傾向：${tcTrait(t.g)}（融合可繼承）`)},1100)}}}

// ---- 融合時混合四隻基因（自己 40% ＋ 三隻同伴平均 60%） ----
var tcFuse0=SIM.fuse;SIM.fuse=function(g){
  let blend=null;
  if(g&&g.includes&&g.includes(ME)&&g.length>=2){const mates=g.filter(x=>x!==ME&&x.g);
    if(mates.length&&ME.g){blend={};
      for(const k of ['size','speed','tone','aspect','tent']){
        const avg=mates.reduce((s,x)=>s+(x.g[k]==null?(k==='tone'?0:1):x.g[k]),0)/mates.length;
        const mine=ME.g[k]==null?(k==='tone'?0:1):ME.g[k];
        blend[k]=tcClamp(k,mine*0.4+avg*0.6)}}}
  const r=tcFuse0.apply(this,arguments);
  if(blend&&ME&&ME.st==='leaf'&&ME.n>1){ME.g=Object.assign({},ME.g,blend);TC.fusedBuild=true;TC.oldNoted=false;
    setTimeout(()=>{if(ME&&!SP.over&&ME.st==='leaf')say(`融合體型定型：${tcTrait(ME.g)}`)},3200)}
  return r};

// ---- 體型取捨接進移動速度（加上寒流減速） ----
var tcSwim0=swimStep;swimStep=function(dt){
  const vx0=vel[0],vy0=vel[1],vz0=vel[2];
  tcSwim0(dt);
  if(!ME||ME.st!=='leaf')return;
  const mul=tcSwimMult(ME.g)*(typeof evChillFactor==='function'?evChillFactor():1);
  if(Math.abs(mul-1)<0.01)return;
  const extra=mul-1;
  vel[0]+=(vel[0]-vx0)*extra;vel[1]+=(vel[1]-vy0)*extra;vel[2]+=(vel[2]-vz0)*extra};

// ---- 寬傘／長觸手：放大吸食範圍與進食紅利；晚年衰退壓低人格穩定度上限 ----
function tcStep(dt){const j=ME;if(!j||SP.over)return;if(TC.cd>0)TC.cd-=dt;
  if(j.st!=='leaf')return;
  // 1. 寬傘／長觸手：額外吸食引力與進食回能
  const fm=tcFeedMult(j.g);
  if(fm>1.02&&typeof PREY!=='undefined'&&!(typeof OBS!=='undefined'&&OBS.on)){
    const k=j.k||1,mz=pos[2]-260*k,PULL=650*k*Math.min(1.45,fm);
    for(const q of PREY){if(q.gone>0||q.cap>=0||q.slide)continue;
      const dx=pos[0]-q.p[0],dy=pos[1]-q.p[1],dz=mz-q.p[2],d=Math.hypot(dx,dy,dz);
      if(d<PULL&&d>650*k*0.9){const s=Math.min(d,(1-d/PULL)*140*(fm-0.85)*dt)/d;q.p[0]+=dx*s;q.p[1]+=dy*s;q.p[2]+=dz*s}}}
  if(typeof FD!=='undefined'){
    if(FD.n<TC.lastFd)TC.lastFd=FD.n;
    const ate=FD.n-TC.lastFd;TC.lastFd=FD.n;
    if(ate>0&&fm>1.04){const bonus=(fm-1)*0.07*ate;j.E=Math.min(1,j.E+bonus)}}
  // 2. 晚年衰退（交接檔第 1535 行定案：衰老壓低人格穩定度上限）
  if(j.life>80)TC.oldNoted=false;
  if(j.life>0&&j.life<65){
    if(!TC.oldNoted){TC.oldNoted=true;say('步入晚年：衰老開始慢慢壓低人格穩定度上限')}
    j.qm=Math.max(16,(j.qm||16)-0.55*dt);
    j.qc=Math.min(j.qm,j.qc||1)}}

// ---- 主動戰術光語：T 切換（有食物／危險），F 發出後自動切回正常 ----
var tcWord0=llWord;llWord=function(j,as){if(j&&j._say){const m=j._say;j._say=null;j._sayM=m;return m.words.slice()}return tcWord0(j,as)};
function tcSendTactic(){const j=ME,mode=TC.sayMode;TC.sayMode=0;
  if(!j||j.st!=='leaf'||SP.over)return;
  if(TC.cd>0)return say(`剛發過戰術光語，還要 ${Math.ceil(TC.cd)} 秒`);
  TC.cd=4;j.dark=false;if(typeof SP!=='undefined')SP.spoke=true;
  const z=j.home||zoneQ(j.s,j.w)||5,ord=(typeof PS_ORDER!=='undefined'&&PS_ORDER[z])||'tda';
  if(mode===1){
    const parts={t:[4,14],d:[0,1]};const seq=ord.split('').filter(c=>parts[c]);
    j._say={words:[].concat(...seq.map(c=>parts[c])),parts,seq,zone:z,why:'tactic_food'};
    llSpeak(j,j.disguise);
    let lured=0;
    for(const o of SIM.JEL){if(o===j||o.me||o.st!=='leaf'||o.king||o.guard)continue;
      const d=Math.hypot(o.s-j.s,o.w-j.w);if(d>12)continue;
      if(o.n<j.n||o.E<0.55){o.goal={k:'eat',p:[j.s,j.w],z:j.z,t:15};lured++}
      else if(o.n>j.n&&d<10&&o.bold>0.4){o.goal={k:'peek',p:[j.s,j.w],z:j.z,t:10}}}
    const hasFood=SIM.plkAt(j.s,j.w)>=0.25||(typeof evInActive==='function'&&evInActive()&&evInActive().k==='bloom');
    if(!hasFood&&j.fac!=='copy'){j.qc=Math.max(1,(j.qc||1)-5);say(`閃出假「有食物」：人格穩定度 −5，引動附近 ${lured} 隻靠過來`)}
    else say(`閃出「有食物」：附近 ${lured} 隻正游向這裡`)}
  else if(mode===2){
    const parts={t:[15],d:[0,1]};const seq=ord.split('').filter(c=>parts[c]);
    j._say={words:[].concat(...seq.map(c=>parts[c])),parts,seq,zone:z,why:'tactic_danger'};
    llSpeak(j,j.disguise);
    let scared=0;
    for(const o of SIM.JEL){if(o===j||o.me||o.st!=='leaf'||o.king||o.guard)continue;
      const d=Math.hypot(o.s-j.s,o.w-j.w);if(d>11)continue;
      if(o.n<j.n||(o.n===j.n&&o.bold<0.65)){const ux=o.s-j.s,uw=o.w-j.w,l=Math.hypot(ux,uw)||1;
        const ts=o.s+ux/l*7,tw=o.w+uw/l*7;if(inLake(ts,tw))o.goal={k:'roam',p:[ts,tw],z:o.z,t:11};scared++}
      else if(o.n>j.n&&d<9&&o.bold>0.5){o.goal={k:'peek',p:[j.s,j.w],z:j.z,t:10}}}
    const realThreat=SIM.JEL.some(o=>o!==j&&o.st==='leaf'&&o.n>j.n&&Math.hypot(o.s-j.s,o.w-j.w)<12);
    if(!realThreat&&j.fac!=='copy'){j.qc=Math.max(1,(j.qc||1)-5);say(`閃出假「危險」：人格穩定度 −5，嚇開附近 ${scared} 隻`)}
    else say(`閃出「危險」：提醒並驅散了附近 ${scared} 隻`)}}

var tcAct0=act;act=function(k){
  if(k==='KeyT'&&ME&&!SP.over){
    if(ME.st!=='leaf')return say('沒有葉片，發不了光語');
    if(spLv(ME)<2)return say('等級 2 才說得出戰術光語');
    TC.sayMode=(TC.sayMode+1)%3;
    return say(TC.sayMode===1?'戰術光語：有食物（按 F 閃出誘食，說謊扣穩定度 5）':TC.sayMode===2?'戰術光語：危險（按 F 閃出嚇跑搶食者，說謊扣穩定度 5）':'已切回正常光語（F 說身分／呼叫同階）')}
  if(k==='KeyF'&&TC.sayMode>0&&ME&&ME.st==='leaf'&&!SP.over&&spLv(ME)>=2){tcSendTactic();return}
  tcAct0(k)};

// ---- 底部狀態列與 Tab 顯示體型流派與戰術光語備妥提示 ----
var tcHud0=spHud;spHud=function(){tcHud0();const j=ME;if(!j||SP.over||j.st!=='leaf')return;
  const bits=[];
  if(j.n>=4||TC.fusedBuild)bits.push(`體型 ${tcTrait(j.g)}`);
  if(TC.sayMode===1)bits.push('<b>T 備好：有食物（按 F 發出）</b>');
  else if(TC.sayMode===2)bits.push('<b>T 備好：危險（按 F 發出）</b>');
  if(j.life>0&&j.life<65)bits.push(`晚年（剩約 ${Math.ceil(j.life/0.35)} 秒）`);
  if(bits.length)HB.insertAdjacentHTML('beforeend',`<div class="k">${bits.join('　｜　')}</div>`)};
var tcLog0=logHTML;logHTML=function(){const j=ME;
  const line=j&&j.g?`<p class="key">你的體型流派　${tcTrait(j.g)}（速度 ${j.g.speed.toFixed(2)}　傘形 ${(j.g.aspect||1).toFixed(2)}　觸手 ${(j.g.tent||1).toFixed(2)}）</p>`:'';
  return line+tcLog0()};
var tcBecome0=become;become=function(j){tcBecome0(j);TC.sayMode=0;TC.oldNoted=false;TC.fusedBuild=false};
var tcDraw0=draw;draw=function(){tcDraw0();if(!ME)return;tcStep(Math.min(0.1,deltaTime/1000))};
