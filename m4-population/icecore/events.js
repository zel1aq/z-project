// ================= 全湖動態生態事件與五區環境梯度（2026-12-03 agy） =================
// 目的：讓每一局第 5 分鐘與第 40 分鐘的湖況不同，並拉開 A～E 五區的風險、食物與遷徙理由。
// 全域名稱皆以 EVN／ev 開頭。配色一律藍白，不用水波感。所有週期與倍率皆為起點，要實測再調。
var EVN={cur:null,cd:105,pulseT:0,lastFd:0,idx:0,lastZ:0};
var EVN_BASE_WANT={1:[['leaf4',1],['soft',3],['leaf1',3]],4:[['leaf16',1],['leaf1',4],['leaf4',1]],16:[['leaf4',2],['leaf1',4]]};

function evSeepSpot(){const sp=LAKE.SEEPS[Math.floor(Math.random()*LAKE.SEEPS.length)];return {s:sp[0],w:hwE(sp[0])-sp[1]}}
function evNearSeep(s,w){for(const q of LAKE.SEEPS){const d=Math.hypot(s-q[0],w-(hwE(q[0])-q[1]));if(d<8)return true}return false}

function evStart(kind){
  if(!kind){const order=['bloom','throne','chill'];kind=order[EVN.idx%order.length];EVN.idx++;if(kind==='throne'&&!SIM.KING)kind='bloom'}
  let ev=null;
  if(kind==='bloom'){const north=Math.random()<0.55,p=north?{s:26,w:0,z:1}:{...evSeepSpot(),z:5};
    ev={k:'bloom',s:p.s,w:p.w,r:17,t:82,maxT:82,zone:p.z,tag:'食潮',
      name:north?'北端融水食潮':'東岸滲出湧流',
      note:north?'A 區北端浮游生物驟增，四葉與十六葉正在聚集':'E 區東岸滲出點食物湧出，附近光點正往東靠攏'}}
  else if(kind==='throne'&&SIM.KING){
    ev={k:'throne',s:SIM.FORT.s,w:SIM.FORT.w,r:20,t:78,maxT:78,zone:1,tag:'王座',
      name:'王座動盪',note:'A 區堡壘光影騷動：零葉與護衛正往王座方向聚集'}}
  else{
    ev={k:'chill',s:98,w:0,r:18,t:80,maxT:80,zone:3,tag:'寒流',
      name:'南盆寒流漂移',note:'南盆寒流北推，食物帶往 C 區中央海峽集中，各區水母正在遷徙'}}
  EVN.cur=ev;EVN.pulseT=0;
  if(typeof say==='function'&&ME&&!SP.over&&!(typeof OBS!=='undefined'&&OBS.on))say(`${ev.name}：${ev.note}`)}

function evAffectWorld(){const e=EVN.cur;if(!e)return;const L=SIM.PLK;
  // 1. 浮游生物局部湧生
  if(e.k==='bloom'||e.k==='chill'){
    for(let i=0;i<L.NS;i++){const s=L.S0+(i+0.5)*L.G;if(Math.abs(s-e.s)>e.r)continue;
      for(let j=0;j<L.NW;j++){const w=L.W0+(j+0.5)*L.G;if(Math.hypot(s-e.s,w-e.w)>e.r)continue;
        const idx=i*L.NW+j;if(L.cap[idx]>0)L.v[idx]=Math.min(L.cap[idx]*1.35,L.v[idx]+0.09)}}}
  // 2. 族群生態反應（拉動附近電腦水母遷徙或集結）
  for(const o of SIM.JEL){if(o.me||o.st==='dead'||o.st==='shell')continue;
    const d=Math.hypot(o.s-e.s,o.w-e.w);
    if(e.k==='bloom'&&o.st==='leaf'&&!o.king&&!o.guard&&d<46&&d>4&&(!o.goal||o.goal.k==='roam'||o.goal.k==='rest')&&Math.random()<(o.n>=4?0.35:0.18)){
      const a=Math.random()*6.283,rr=2+Math.random()*8,ts=e.s+Math.cos(a)*rr,tw=e.w+Math.sin(a)*rr;
      if(inLake(ts,tw))o.goal={k:'eat',p:[ts,tw],z:o.z,t:24}}
    else if(e.k==='throne'&&SIM.KING){
      if(o.st==='zero'&&d<58&&d>2&&!o._zr){o.tgt=SIM.KING;o.flee=false}
      else if(o.st==='leaf'&&o.fac==='royal'&&o.n===4&&!o.guard&&d<38&&d>4&&Math.random()<0.25){
        o.goal={k:'peek',p:[SIM.FORT.s+(Math.random()-0.5)*6,SIM.FORT.w+(Math.random()-0.5)*6],z:SIM.fortZ()-400,t:24}}}
    else if(e.k==='chill'&&o.st==='leaf'&&!o.king&&!o.guard&&d<50&&d>6&&Math.random()<0.22){
      const ts=96+(Math.random()-0.5)*14,tw=(Math.random()-0.5)*10;
      if(inLake(ts,tw))o.goal={k:'eat',p:[ts,tw],z:o.z,t:26}}}
  if(e.k==='throne'&&SIM.KING)SIM.KING.fl=1}

// 供 tactics.js／介面查詢目前玩家是否處於事件影響區
function evInActive(){const e=EVN.cur;if(!e||!ME)return null;return Math.hypot(ME.s-e.s,ME.w-e.w)<e.r?e:null}
function evChillFactor(){const e=EVN.cur;if(!e||e.k!=='chill'||!ME)return 1;return ME.s>120?0.88:1}

// ---- 五區風險與資源梯度（不動 food.js／encounter.js 原始碼，由外部平滑調整） ----
function evZoneStep(dt){const j=ME;if(!j||SP.over||j.st!=='leaf'||(typeof OBS!=='undefined'&&OBS.on))return;
  const z=zoneQ(j.s,j.w),inEv=evInActive(),atSeep=z===5&&evNearSeep(j.s,j.w);
  // 1. 剛吃到可見光點（觀察 FD.n 增加）：依區域與食潮補不同紅利
  if(typeof FD!=='undefined'){
    if(FD.n<EVN.lastFd)EVN.lastFd=FD.n;
    const ate=FD.n-EVN.lastFd;EVN.lastFd=FD.n;
    if(ate>0){let de=0,dq=0;
      if(inEv&&inEv.k==='bloom'){de+=0.038*ate;dq+=0.22*ate}
      if(z===1){de+=0.022*ate;dq+=0.15*ate}
      else if(atSeep){de+=0.032*ate;dq+=0.22*ate}
      if(de>0)j.E=Math.min(1,j.E+de);
      if(dq>0){j.qm=Math.min(256,(j.qm||4)+dq);j.qc=Math.min(j.qm,(j.qc||4)+dq*1.2)}}}
  // 2. D 區極寒微耗能（維持冒險成本，但不至於輕易餓死）
  if(z===4&&j.E>0.12)j.E=Math.max(0.12,j.E-0.0022*dt);
  // 3. 依區域微調遭遇密度（保留基礎節奏、拉出五區氣氛）
  if(z!==EVN.lastZ&&typeof ENC_WANT!=='undefined'){EVN.lastZ=z;
    if(z===4){ENC_WANT[1]=[['leaf4',1],['soft',2],['leaf1',2]];ENC_WANT[4]=[['leaf16',1],['leaf1',3],['leaf4',1]]}
    else if(z===1){ENC_WANT[1]=[['leaf4',2],['soft',2],['leaf1',3]];ENC_WANT[4]=[['leaf16',1],['leaf1',4],['leaf4',2]]}
    else{ENC_WANT[1]=EVN_BASE_WANT[1].map(x=>x.slice());ENC_WANT[4]=EVN_BASE_WANT[4].map(x=>x.slice())}}
  // 4. 在食潮範圍內，讓迎面漂來的食物光點更常是大型纖毛蟲
  if(inEv&&inEv.k==='bloom'&&typeof PREY!=='undefined'&&frameCount%45===0){
    const q=PREY.find(x=>!(x.gone>0)&&!x.big);if(q){q.food=true;q.big=true}}}

function evStep(dt){if(!ME||SP.over)return;
  if(EVN.cur){EVN.cur.t-=dt;EVN.pulseT-=dt;
    if(EVN.pulseT<=0){EVN.pulseT=2.2;evAffectWorld()}
    if(EVN.cur.t<=0){const old=EVN.cur;EVN.cur=null;EVN.cd=135+Math.random()*55;
      if(typeof say==='function'&&!(typeof OBS!=='undefined'&&OBS.on))say(`${old.name}漸漸平息了`)}}
  else{EVN.cd-=dt;
    // 若國王快老死，提前觸發王座動盪
    if(SIM.KING&&SIM.KING.life<75&&EVN.cd>20)EVN.cd=8;
    if(EVN.cd<=0)evStart(null)}
  evZoneStep(dt)}

// ---- 地圖（#mapc）上以純藍白同心環顯示目前動態事件位置 ----
var evMap0=drawMap;drawMap=function(){evMap0();const e=EVN.cur;if(!e)return;
  const cv=el('mapc'),big=document.body.classList.contains('map'),dpr=Math.min(2,devicePixelRatio||1),W=cv.width,H=cv.height;
  const x=cv.getContext('2d'),k=H/268,a=15*Math.PI/180,S=e.s-125,px=W/2+k*(e.w*Math.cos(a)+S*Math.sin(a)),py=H/2+k*(S*Math.cos(a)-e.w*Math.sin(a));
  const u=(performance.now()/1000*0.55)%1,r1=(4+u*e.r*0.9)*k,r2=(4+((u+0.5)%1)*e.r*0.9)*k;
  x.save();x.lineWidth=1.3*dpr;
  x.strokeStyle=`rgba(195,228,255,${(1-u)*0.65})`;x.beginPath();x.arc(px,py,r1,0,6.283);x.stroke();
  x.strokeStyle=`rgba(195,228,255,${(1-((u+0.5)%1))*0.65})`;x.beginPath();x.arc(px,py,r2,0,6.283);x.stroke();
  if(big){x.fillStyle='rgba(235,245,255,.88)';x.font=`${11*dpr}px "Noto Sans TC",sans-serif`;x.textAlign='center';x.fillText(e.tag,px,py-7*dpr)}
  x.restore()};

// ---- 底部狀態列與 Tab 紀錄顯示事件狀態 ----
var evHud0=spHud;spHud=function(){evHud0();const j=ME;if(!j||SP.over||j.st!=='leaf')return;const e=evInActive();
  if(e)HB.insertAdjacentHTML('beforeend',`<div class="k">${e.name}中（約 ${Math.ceil(e.t)} 秒）</div>`)};
var evLog0=logHTML;logHTML=function(){const e=EVN.cur;
  const line=e?`<p class="key">湖中事件　${e.name}（剩 ${Math.ceil(e.t)} 秒）：${e.note}</p>`:`<p class="key">湖中事件　平靜（下一波生態變化約 ${Math.max(1,Math.ceil(EVN.cd))} 秒後）</p>`;
  return line+evLog0()};

var evDraw0=draw;draw=function(){evDraw0();if(!ME)return;evStep(Math.min(0.1,deltaTime/1000))};
