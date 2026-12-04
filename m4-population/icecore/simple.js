// ================= 簡單玩法：像 mope.io、agar.io（2026-11-29 使用者：很亂不知道怎麼玩，要簡潔簡單） =================
// 用使用者自己定的「等級」（遊戲設計交接.md 2026-11-18 定案）：等級和階層分開；
//   階層（一葉、四葉、十六葉）只靠融合改變；等級看 q 上限，門檻 4、16、64、256（4 的次方），q 的尺度 0～256；
//   q 拆成目前 q（人格穩定度，會上下跳）和 q 上限（吃東西慢慢推高）。
//   等級解鎖（使用者心智圖 stage 1～4）：1 移動、看見；2 猜階級、語言；3 融合、吃下層；4 待定（這裡暫放熄光、往下裝、防盜鈴：設定說熄光耗 q，等級 4 才撐得住長期熄光）。
//   劇本 stage 1「等級低、不會被吃也不會融合」：等級 1 時別的水母不會吃你。
// q 的增減照「q 值計算草案」放大到 0～256：吃東西加，飢餓、熄光、說謊扣；有葉片時最低停在 1（記憶撐住人格）。
// 死了失去這一生的身體、階層、q 與等級（設定），所以被吃、失格、老死、餓死都結束這一生，按 START 重新當一隻一葉。
// 玩家要做的事只剩：WASD＋滑鼠游、F（等級 2 起）。吃、感染、融合碰到就自動發生。
var SP={over:false,lv:1,banner:0,last:{eat:0,inf:0,fuse:0},sync:0};
var SP_TH=[0,4,16,64,256],SP_LVTXT={
  2:['會說話、會藏了','F 說出身分（找同伴）　X 熄光（遠處看不到你，扣人格穩定度）'],   // 2026-12-01 使用者：不需要防盜鈴。玩家的 V 拿掉，族群裡的水母被追時仍會猛閃（rules.js）
  3:['可以吃下層、可以融合','碰到葉片比你少的會自動吃掉，碰到原絲水母會自動感染。按 F 呼叫同階，四隻到齊就融合'],
  4:['人格壓得住葉胞了','G 往下裝：說話只用一片葉的節拍，裝成小的去騙']};
function spLv(j){const m=j&&j.qm||0;return m>=256?4:m>=64?3:m>=16?2:1}
function spInit(j){j.qc=4;j.qm=4;SP.oldWarn=false;SP.lv=1;SP.prot=90;SP.spoke=false;SP.last={eat:PL_LIFE.eat,inf:PL_LIFE.inf,fuse:PL_LIFE.fuse}}

// ---- q：每一格 ----
function spQ(dt){const j=ME;if(!j||SP.over)return;if(j.qm==null)spInit(j);
  const plank=Math.max(0,j.inR||0)*dt*60;j.qc+=plank;j.qm+=plank*0.25;   // 吃浮游生物：目前 q 補得快，上限慢慢推高
  const L=PL_LIFE,dE=L.eat-SP.last.eat,dI=L.inf-SP.last.inf,dF=L.fuse-SP.last.fuse;SP.last={eat:L.eat,inf:L.inf,fuse:L.fuse};
  if(dE>0){j.qc+=15*dE;j.qm+=10*dE}if(dI>0){j.qc+=5*dI;j.qm+=3*dI}if(dF>0){j.qm+=24*dF;j.qc+=24*dF}   // 吃水母＝稀有生物 +15，感染 +5
  if(j.E<0.3)j.qc-=({1:0.77,4:1.54,16:2.56}[j.n]||0.77)*dt;   // 飢餓：一葉 0.77／秒，越大越重
  if(j.dark)j.qc-=1.5*dt;
  // 2026-12-01 自動試玩：一年＝一秒，一葉壽命 180～330 年只有 3～5 分鐘，剛到等級 3 就老死。玩家自己老得慢（約 0.35 倍，約 8～15 分鐘），族群不變（待確認）
  if(j.st!=='primal'&&j.life>0){j.life+=dt*0.65;if(j.life<40&&!SP.oldWarn){SP.oldWarn=true;say('壽命快到了')}}
  j.qm=Math.min(256,j.qm);j.qc=Math.max(j.st==='leaf'?1:0,Math.min(j.qm,j.qc));
  const lv=spLv(j);if(lv>SP.lv){SP.lv=lv;spBanner(lv)}else SP.lv=lv;
  // 新手保護（提案）：剛出生還沒開口，遠處的大水母不知道你在哪。第一次說話或 90 秒到，保護就結束
  if(SP.prot>0){SP.prot-=dt;if(SP.spoke)SP.prot=0;/* 2026-11-30：食物看得見後升等級 2 很快，保護改成只有說話或 90 秒到才結束 */if(SP.prot<=0)say('保護結束了：從現在開始，大的會追你')}
  j.safe=SP.prot>0}
// 說謊扣 q：往下裝的時候每說一句扣 8（草案 −3，放大 2.56 倍）；copycat 不扣
var spSpeak0=llSpeak;llSpeak=function(j,as){const s=spSpeak0(j,as);if(s&&j===ME)SP.spoke=true;if(s&&j===ME&&as&&as!==j.n&&j.fac!=='copy'){j.qc=Math.max(1,(j.qc||1)-8);say('說謊：人格穩定度 −8')}return s};

// ---- 自動：碰到就吃、感染；四隻同階到齊就同步閃三次後融合 ----
function spAuto(dt){const j=ME;if(!j||SP.over||j.st!=='leaf'||spLv(j)<3)return;
  const o=option(),now=SIM.T,recent=(t)=>t!=null&&now-t<60;   // 自動試玩：吃掉→牠變零葉→又自動分葉給牠→再吃，同一隻可以一直刷。60 年內吃過的不分葉、分過葉的不吃
  if(o&&o.ok&&!(o.k==='eat'&&(o.b.age<20||recent(o.b._infMe)))&&!(o.k!=='eat'&&recent(o.b._ateMe))){if(o.k==='eat'){o.b._ateMe=now;SIM.eat(j,o.b);say('吃掉了，牠變成零葉水母');bioRing(26,0.9)}else{o.b._infMe=now;SIM.infect(j,o.b);say(o.b.st==='zero'?'分給牠一片葉':'感染：牠長出第一片葉');bioRing(26,0.9)}}
  const m=spMates(j);
  if(j.n<16&&j.fuseCd<=0&&j.E>0.3&&m.length>=3){if(!SP.sync){SP.sync=1.4;say('四隻到齊，同步閃三次……')}}else SP.sync=0;
  if(SP.sync>0){const t=SP.sync;SP.sync-=dt;const on=(Math.floor((1.4-t)/0.23)%2)===0;for(const x of [j,...m])x.fl=on?1:0.05;
    if(SP.sync<=0){SP.sync=0;const before=j.n;SIM.fuse([j,...m]);if(j.st==='leaf'&&j.n>before)j.life=180+Math.random()*150;/* 2026-12-01 使用者請 Claude 選：融合後是新的身體，壽命照新生的子代重算（180～330 年），同時保留老得慢 */bioRing(60,1);say(j.st==='leaf'&&j.n>before?`融合了，你升成${NAMEN_SP[j.n]}`:'融合輸了，你的人格沒有留下來')}}}
var NAMEN_SP={1:'一葉',4:'四葉',16:'十六葉'};
// 2026-11-30 使用者：很難找同伴升級。原本同伴要能量過 60 才算數，全湖一葉只有一成多符合；玩家這組放寬到能量過 30（融合本身扣 30）
function spMateOK(b){return b.st==='leaf'&&!b.king&&!b.guard&&b.n<16&&b.age>SIM.PAR.FUSE_AGE&&(b.fuseCd<=0||b.called&&PL_CALL.includes(b))&&b.E>0.3}
function spMates(j){return SIM.JEL.filter(b=>b!==j&&b.n===j.n&&spMateOK(b)&&Math.abs(j.z-b.z)<1800&&Math.hypot(j.s-b.s,j.w-b.w)<SIM.touchD(j,b)*SIM.PAR.FUSE_R).slice(0,3)}

// ---- 按鍵依等級開放 ----
var spAct0=act;act=function(k){if(SP.over)return;const lv=spLv(ME);
  if(k==='KeyE'||k==='KeyQ'||k==='Enter')return;   // 吃、感染、融合都自動了
  if(k==='KeyF'){if(lv<2)return say('等級 2 才看得懂、說得出光');if(lv<3){llSpeak(ME,ME.disguise);return}}
  if(k==='KeyV')return;if(k==='KeyX'&&lv<2)return say('等級 2 才做得到');if(k==='KeyG'&&lv<4)return say('等級 4 才做得到');
  spAct0(k)};
// 報告用示範鍵：先把等級拉到 3，示範才有意義
for(const k of Object.keys(PL_DEMO)){const f=PL_DEMO[k];PL_DEMO[k]=function(){if(ME&&spLv(ME)<3){ME.qm=Math.max(ME.qm||0,64);ME.qc=Math.max(ME.qc||0,64)}f()}}
// 記號、判讀小窗：等級 2 才有
var spMarks0=plMarks;plMarks=function(){if(ME&&spLv(ME)<2){PL_MX.clearRect(0,0,innerWidth,innerHeight);return}spMarks0()};
var spPanel0=llPanel;llPanel=function(){if(ME&&spLv(ME)<2){LLW.style.display='none';return}spPanel0()};

// ---- 一生結束：失去身體、階層、q 與等級；看紀錄，再重新當一隻一葉 ----
nextLife=function(){};   // 不再自動換成別隻
var OV=document.createElement('div');OV.id='over';OV.innerHTML='<div class="ttl"></div><div class="st"></div><button id="again" type="button">START</button>';document.getElementById('ui').appendChild(OV);
function spOver(why){SP.over=true;SP.best=SP.best||1;const j=ME,L=PL_LIFE;
  OV.querySelector('.ttl').textContent=why;OV.querySelector('.st').innerHTML=`等級 ${SP.lv}　最高 ${NAMEN_SP[L.best]||'一葉'}<br>活了 ${Math.round(SIM.T-L.t0)} 年　吃 ${L.eat}　感染 ${L.inf}　融合 ${L.fuse}`;
  document.body.classList.add('over');if(document.exitPointerLock)document.exitPointerLock()}
function spRespawn(){const p=SIM.randomSpot(5),j=SIM.makeJelly('primal',0,SIM.randGene(),p[0],p[1]);SIM.setLeaf(j,1);j.E=0.8;SIM.JEL.push(j);
  if(ME)ME.me=false;DEADMSG='';LASTST='';become(j);spInit(j);SP.over=false;document.body.classList.remove('over')}
OV.addEventListener('mousedown',e=>{if(e.target.id!=='again')e.stopPropagation()});
document.getElementById('again').addEventListener('click',()=>spRespawn());
function spCheck(){const j=ME;if(!j||SP.over)return;
  if(j.st==='zero')spOver('你被吃了，失去了葉片');else if(j.st==='shell')spOver('你失格了，人格沒有撐住');else if(j.st==='dead')spOver(j.life<=0?'你老死了':'你餓死了')}

// ---- 畫面：中下一條，右上排行，右下小地圖 ----
var HB=document.createElement('div');HB.id='hb';document.getElementById('ui').appendChild(HB);
var BN=document.createElement('div');BN.id='lvup';document.getElementById('ui').appendChild(BN);
function spBanner(lv){SP.lvT=performance.now();const t=SP_LVTXT[lv];if(!t)return;BN.innerHTML=`<b>等級 ${lv}</b><span>${t[0]}</span><em>${t[1]}</em>`;BN.classList.add('on');clearTimeout(SP.bt);SP.bt=setTimeout(()=>BN.classList.remove('on'),5200)}
function spHud(){const j=ME;if(!j||SP.over)return;const lv=spLv(j),a=SP_TH[lv],b=SP_TH[Math.min(4,lv+1)],prog=lv>=4?1:(j.qm-a)/(b-a),stab=j.qc/Math.max(1,j.qm);
  const keys=(SP.prot>0?`新手保護 ${Math.ceil(SP.prot)} 秒（說話就結束）　`:'')+(lv<2?'WASD 游　滑鼠看方向　游進發光的小團塊就會吃':lv<3?'F 說口號　右鍵 探測光　X 熄光':lv<4?'碰到小的自動吃　F 找同階　右鍵 探測光　X 熄光':'F　右鍵　X　G 往下裝');
  const showKeys=SP.prot>0||performance.now()-(SP.lvT||-1e9)<20000;   // 按鍵說明只在保護期間、升級後 20 秒出現
  HB.innerHTML=`<div class="top"><b>${NAMEN_SP[j.n]||'一葉'}</b><span>等級 ${lv}</span><span class="r">人格穩定度 ${Math.round(j.qc)} / ${Math.round(j.qm)}</span></div>
  <div class="bar"><i style="width:${(prog*100).toFixed(1)}%"></i><u style="width:${(Math.min(1,stab)*100).toFixed(1)}%"></u></div>
  ${showKeys||stab<0.25?`<div class="k">${showKeys?keys:''}${stab<0.25?'　<b>人格不穩</b>':''}</div>`:''}`;
  HB.classList.toggle('weak',stab<0.25)}

var spDraw0=draw;draw=function(){spDraw0();if(!ME)return;const dt=Math.min(0.1,deltaTime/1000);spQ(dt);spAuto(dt);spCheck();if(frameCount%6===0)spHud()};
