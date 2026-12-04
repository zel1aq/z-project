// ================= 電腦水母的性格、情境發話、語序方言、吃的紀錄、難度三項（2026-12-02） =================
// 來源：機制設計.md 待確認第 9、10、12、16 題（agy 提案），使用者：「你都做完再報告給我」。數字都是起點，要實測再調。
// 全域名稱一律以 PS／ps 開頭。
//
// 一、性格（第 9 題）：沿用 rules.js 出生時就有的 bold（對刺激不敏感）、soc（愛群）、restless（躁動），不另創底層系統。
//   timid  敏感退縮：bold 低。6 km 外看到比自己大的就先逃、容易熄光（rules.js 的 look）；不太答應呼叫，除非身邊有 2 隻同派系
//   lure   潛伏誘騙：四葉以上、bold 高、soc 低。說話一直往下裝；聽到 F 呼叫會假裝同階答應，游到 1.9 km 內才露出來追你
//   grudge 執著追索：bold 高、restless 高。追過你、或看到你吃了牠同派的，約 55 秒內記得你；你熄光躲起來，牠在最後看到你的地方繞圈
//   social 群居協作：soc 高。被追時先閃「危險」提醒同派系，大家一起散開
//   其他的就是一般個體。
// 二、情境發話（第 10 題，學法照交接檔 1526 行：字根和複合詞全湖共通、出生就會，要學的是別區的語序）
//   字根：0 位置 1 我 2 你 3 那 4 有 5 無 6 是 7 不 8 做 9 去 10 得到 11 失去 12 天 13 地 14 食物 15 危險
//   句子分三段：主題、補充、動作。五區排法不同（交接檔 2026-11-18 定案）：A 動作→主題→補充、B 補充→主題→動作、
//   C 主題→動作→補充、D 補充→動作→主題、E 主題→補充→動作。自己出生區的語序一開始就懂；別區的要看得到身體時聽 2 句才學會。
//   一葉說得慢，只說主題；四葉說主題＋動作；十六葉三段都說。
// 三、吃的紀錄（第 12 題）：吃掉同類時，跳出牠段裡的一筆紀錄，寫進筆記本。吃別派的會壓低人格穩定度上限（交接檔「持有異派碎片（壓低上限）」）。
// 四、難度（第 16 題）：離群太久扣人格穩定度；模仿者被同派盯看 3 秒會被看穿；保皇黨護衛先警告 5 秒才追（rules.js 的 look 也有改）。
var PS={t:0,sayT:0,lone:0,loneSaid:false,pen:0,gaze:0,gazeFac:null,claim:null,exp:null,ord:{},ordEv:{},rec:[],fortSaid:false};
var PS_ROOT=['位置','我','你','那','有','無','是','不','做','去','得到','失去','天','地','食物','危險'];
var PS_WORD={'15,15':'王','0,12':'上面','0,13':'下面','0,3':'那裡','0,1':'這裡','10,2':'融合','9,15':'逃','7,6':'不是','4,14':'有食物','6,7':'是不','4,12':'葉片','11,3':'那隻失去了'};
var PS_ORDER={1:'atd',2:'dta',3:'tad',4:'dat',5:'tda'},PS_PART={t:'主題',d:'補充',a:'動作'};
function psR(){return Math.random()}
function psZone(z){return ZONES[z]?ZONES[z].k:'？'}
function psGloss(p){if(!p||!p.length)return '';const k=p.join(',');return PS_WORD[k]||p.map(x=>PS_ROOT[x]).join(' ')}
function psOrdTxt(z){return (PS_ORDER[z]||'tda').split('').map(c=>PS_PART[c]).join('→')}
function psKnowsOrder(z){return ME&&(z===ME.home||PS.ord[z])}

// ---- 性格 ----
function psType(j){if(j.bold<0.25)return 'timid';if(j.n>=4&&j.bold>0.7&&j.soc<0.4)return 'lure';if(j.bold>0.6&&j.restless>1.2)return 'grudge';if(j.soc>0.7)return 'social';return 'plain'}

// ---- 說一句情境句：parts＝{t:主題, d:補充, a:動作}，照說話者出生區的語序排 ----
function psSay(j,parts,why){if(!j||j===ME||j.st!=='leaf'||j.dark||LL.speech.get(j.id)||(j._sayCd||0)>SIM.T)return false;
  const L=j.disguise||j.n,keep=L===1?['t']:L===4?['t','a']:['t','d','a'],z=j.home||5,ord=PS_ORDER[z]||'tda',use={};
  for(const k of keep)if(parts[k]&&parts[k].length)use[k]=parts[k];if(!use.t&&parts.t)use.t=parts.t;if(!Object.keys(use).length)return false;
  const seq=ord.split('').filter(c=>use[c]),words=[].concat(...seq.map(c=>use[c]));
  j._say={words,parts:use,seq,zone:z,why:why||''};j._sayCd=SIM.T+18+psR()*20;const s=llSpeak(j,j.disguise);if(!s){j._say=null;return false}PS.sayT=1.2;return true}
// 判讀小窗的字（lightlang.js 的 llPanel 會呼叫）
function psSayText(m,L,near,r){const seq=m.seq||[],z=m.zone,known=psKnowsOrder(z);
  if(known){const canon=['t','d','a'].filter(c=>m.parts[c]).map(c=>psGloss(m.parts[c])).join('｜');return `${L===1?'一葉':near?LL_TIERN[LL_TIER[L]]:L===4?'至少四葉':'十六葉'}　「${canon}」<em>${psZone(z)} 區語序</em>`}
  return `${L===1?'一葉':'至少'+(L===4?'四葉':'十六葉')}　${seq.map(c=>psGloss(m.parts[c])).join('　')}<em>語序還沒學過，順序可能讀錯</em>`}
// 聽懂別區的語序：看得到身體時，聽到兩句以上分成兩段的句子
var psHear0=llHear;llHear=function(s){psHear0(s);if(!s.say||!ME||s.j===ME)return;const h=LL.heard.get(s.j.id);if(!h||!h.near)return;const z=s.say.zone;if(psKnowsOrder(z)||s.say.seq.length<2)return;
  PS.ordEv[z]=(PS.ordEv[z]||0)+1;if(PS.ordEv[z]>=2){PS.ord[z]=true;BN.innerHTML=`<b>學會了</b><span>${psZone(z)} 區的語序</span><em>${psOrdTxt(z)}。之後聽 ${psZone(z)} 區來的水母說話，順序不會讀錯，也聽得出牠從哪一區來</em>`;BN.classList.add('on');clearTimeout(SP.bt);SP.bt=setTimeout(()=>BN.classList.remove('on'),5200)}};

// ---- 每 0.5 秒：性格、情境、難度 ----
function psNear(km){const out=[];if(!ME)return out;for(const j of SIM.JEL){if(j===ME||j.st!=='leaf')continue;const d=Math.hypot(j.s-ME.s,j.w-ME.w);if(d<km)out.push([j,d])}return out.sort((a,b)=>a[1]-b[1])}
function psTick(){const T=SIM.T;
  for(const j of SIM.JEL){if(j.st!=='leaf'||j.me)continue;if(!j.ps)j.ps=psType(j);
    if(j.ps==='lure'&&j.n>=4&&!j.guard&&!j.king&&!j._lure)j.disguise=j.n===16?4:1;   // 一直往下裝
    if(j.ps==='grudge'&&ME&&j.tgt===ME&&!j.flee)j._gr={t:T,p:[ME.s,ME.w]}}
  if(!ME||SP.over)return;const NB=psNear(15);
  // 記仇：看不到你時，在最後看到你的地方繞圈；看得到就追（比你大才追得動）
  for(const [j,d] of NB){const g=j._gr;if(!g)continue;if(T-g.t>55){j._gr=null;continue}
    const vis=ME.st==='leaf'&&!ME.dark&&d<SIM.PAR.SEE;if(vis){g.p=[ME.s,ME.w];if(j.n>(ME.n||0)&&!j.guard){j.tgt=ME;j.flee=false}}
    else{const a=T*0.8+j.id;j.goal={k:'peek',p:[g.p[0]+Math.cos(a)*1.2,g.p[1]+Math.sin(a)*1.2],z:ME.z,t:2}}}
  // 群居協作：被追時先閃「危險」，同派系一起散開
  for(const [j,d] of NB){if(j.ps!=='social'||!j.flee||!j.tgt||(j._warnT||0)>T)continue;j._warnT=T+20;const p=j.tgt;
    psSay(j,{t:p.king?[15,15]:[15],d:[0,3],a:[9,15]},'warn');
    for(const o of SIM.JEL){if(o===j||o.me||o.st!=='leaf'||o.fac!==j.fac||o.guard||o.king)continue;const dd=Math.hypot(o.s-j.s,o.w-j.w);if(dd>4)continue;const ux=o.s-p.s,uw=o.w-p.w,l=Math.hypot(ux,uw)||1;o.goal={k:'roam',p:[o.s+ux/l*6,o.w+uw/l*6],z:o.z,t:10}}}
  // 潛伏誘騙：答應呼叫的那隻游近到 1.9 km 就露出真身
  for(const [j,d] of NB){if(!j._lure)continue;if(T-j._lure>45||ME.st!=='leaf'){j._lure=0;continue}
    if(d<SIM.PAR.SEEBODY){j._lure=0;j.disguise=0;j.tgt=ME;j.flee=false;j.eatCd=0;j.empty=Math.max(j.empty,SIM.needEmpty(j,ME));if(ME.st==='leaf'&&!ME.safe)say('答應你的那隻游近了：牠的身體比你大，剛才是裝的')}
    else{j.goal={k:'peek',p:[ME.s,ME.w],z:ME.z,t:3};if(d>2.5){const v=Math.min(d-2.5,0.15*0.5)/d;j.s+=(ME.s-j.s)*v;j.w+=(ME.w-j.w)*v}}}
  // 情境發話（全場最多每 1.2 秒開口一隻，只看你身邊 15 km）
  PS.sayT-=0.5;if(PS.sayT<=0)for(const [j,d] of NB){if(j.ps==='timid'&&psR()<0.6)continue;
    if(j.flee&&j.tgt&&psR()<0.2){if(psSay(j,{t:j.tgt.king?[15,15]:[15],d:[0,3],a:[9,15]},'flee'))break}
    if(SIM.KING&&j.fac!=='royal'&&Math.hypot(SIM.KING.s-j.s,SIM.KING.w-j.w)<10&&psR()<0.15){if(psSay(j,{t:[15,15],d:[0,3]},'king'))break}
    if(j.goal&&j.goal.k==='eat'&&SIM.plkAt(j.s,j.w)>0.45&&psR()<0.12){if(psSay(j,{t:[4,14],d:[0,1]},'food'))break}
    if(j.z>ZICE-900&&psR()<0.05){if(psSay(j,{t:[0,12]},'ice'))break}
    if(j.z<bedZ(j.s,j.w)+1300&&psR()<0.05){if(psSay(j,{t:[0,13]},'floor'))break}}
  // 看到一隻剛被吃掉：附近的一隻說「那｜失去」
  for(const z of SIM.JEL){if(z.st!=='zero'||z._wit||T-(z.lastHurt||-99)>1.5)continue;z._wit=true;if(Math.hypot(z.s-ME.s,z.w-ME.w)>12)continue;
    const w=SIM.JEL.find(o=>o!==ME&&o.st==='leaf'&&!o.dark&&Math.hypot(o.s-z.s,o.w-z.w)<5&&o.tgt!==z);if(w)psSay(w,{t:[11,3]},'witness')}}

// ---- 難度（每格） ----
function psStep(dt){const j=ME;if(!j||SP.over||j.st!=='leaf')return;const T=SIM.T;
  // 離群：身邊 6 km 沒有同派系，超過 30 秒開始每秒扣 0.3（新手保護期間、模仿者不算）
  if(SP.prot<=0&&j.fac!=='copy'&&!j.ghost){const mate=SIM.JEL.some(o=>o!==j&&o.st==='leaf'&&o.fac===j.fac&&Math.abs(o.s-j.s)<6&&Math.hypot(o.s-j.s,o.w-j.w)<6);
    if(mate){PS.lone=0;PS.loneSaid=false}else{PS.lone+=dt;if(PS.lone>30){j.qc-=0.3*dt;if(!PS.loneSaid){PS.loneSaid=true;say('離群太久：人格穩定度開始慢慢下降，回到同派系附近')}}}}
  // 保皇黨的堡壘：外派闖進 4.5 km 內，護衛先閃「你｜那裡｜去」，5 秒後才追
  const df=Math.hypot(j.s-SIM.FORT.s,j.w-SIM.FORT.w);if(j.fac!=='royal'&&df<SIM.FORT.R*0.5){j.fortT=(j.fortT||0)+dt;
    if(!PS.fortSaid){PS.fortSaid=true;const g=SIM.JEL.find(o=>o.guard&&o.st==='leaf'&&Math.hypot(o.s-j.s,o.w-j.w)<8);if(g){g._sayCd=0;psSay(g,{t:[2],d:[0,3],a:[9]},'guard')}say('護衛在警告你離開：5 秒後牠會追')}}
  else{j.fortT=0;if(df>SIM.FORT.R*0.7)PS.fortSaid=false}
  // 模仿者：報了某一派的口號，被那一派的水母在 1.9 km 內盯著看滿 3 秒，就被看穿
  if(j.fac==='copy'&&typeof MD!=='undefined'&&MD.ccPend.length){const f=MD.ccPend[MD.ccPend.length-1].fac;if(PS.gazeFac!==f){PS.gazeFac=f;PS.gaze=0}
    const w=SIM.JEL.find(o=>o!==j&&o.st==='leaf'&&o.fac===f&&!o.dark&&Math.hypot(o.s-j.s,o.w-j.w)<SIM.PAR.SEEBODY);
    if(w&&!j.dark){PS.gaze+=dt;if(PS.gaze>=3){PS.gaze=0;PS.exp={fac:f,t:T};w._sayCd=0;psSay(w,{t:[2],a:[7,6]},'expose');for(const p of MD.ccPend)if(p.fac===f)p.t=T;
      for(const o of SIM.JEL)if(o!==j&&o.st==='leaf'&&o.fac===f&&o.n>j.n&&!o.king&&Math.hypot(o.s-j.s,o.w-j.w)<8)o.goal={k:'peek',p:[j.s,j.w],z:j.z,t:12};
      MD.ccPend=MD.ccPend.filter(p=>p.fac!==f);say(`被看穿了：${MD_FAC[f]?MD_FAC[f].name:''}的水母閃「你｜不是」，60 秒內牠們不會跟你融合`)}}else PS.gaze=Math.max(0,PS.gaze-dt)}
  // 吃了別派的段：上限壓低
  if(PS.pen>0)j.qm=Math.min(j.qm,256-PS.pen)}
// 被看穿的那一派、敏感退縮型：不答應呼叫、不一起融合
var psMate0=spMateOK;spMateOK=function(b){if(!psMate0(b))return false;if(PS.exp&&b.fac===PS.exp.fac&&SIM.T-PS.exp.t<60)return false;
  if(b.ps==='timid'&&!(b.called&&PL_CALL.includes(b))){let n=0;for(const o of SIM.JEL)if(o!==b&&o.st==='leaf'&&o.fac===b.fac&&Math.hypot(o.s-b.s,o.w-b.w)<3)n++;if(n<2)return false}return true};

// ---- 吃的紀錄（第 12 題） ----
var PS_FACN={royal:'保皇黨',repub:'共和黨',ice:'守冰派',copy:'模仿者'};
var psEat0=SIM.eat;SIM.eat=function(a,b){const info=a===ME&&b?{z:psZone(b.home),f:PS_FACN[b.fac]||'沒有派系',n:b.n,gen:b.gen||0,age:Math.round(b.age||0),fac:b.fac}:null;
  for(const g of SIM.JEL)if(g.ps==='grudge'&&a===ME&&b&&g.fac===b.fac&&g!==b&&Math.hypot(g.s-a.s,g.w-a.w)<6)g._gr={t:SIM.T,p:[a.s,a.w]};
  const r=psEat0.apply(this,arguments);
  if(info){const line=`${info.z} 區出生的${PS_FACN[info.fac]?info.f:''}${['','一葉','','','四葉'][info.n]||''}，第 ${info.gen} 代，活了 ${info.age} 年`;PS.rec.unshift(line);if(PS.rec.length>12)PS.rec.pop();
    setTimeout(()=>say('牠的段裡記著：'+line),1400);
    if(ME.fac&&info.fac&&info.fac!==ME.fac&&ME.fac!=='copy'){PS.pen=Math.min(120,PS.pen+6);ME.qm=Math.max(SP_TH[spLv(ME)],ME.qm-6);setTimeout(()=>say('吃了別派的段：人格穩定度上限 −6'),3000)}}
  return r};

// ---- 呼叫同階時：答應的閃「融合」、拒絕的閃「不」、潛伏誘騙型假裝答應 ----
var psAct0=act;act=function(k){const before=k==='KeyF'&&ME&&ME.st==='leaf'&&ME.n<16?PL_CALL.slice():null;psAct0(k);if(!before)return;
  const as=ME.disguise||ME.n,fresh=PL_CALL.filter(b=>!before.includes(b));if(fresh[0]){fresh[0]._sayCd=0;psSay(fresh[0],{t:[10,2]},'yes')}
  const no=psNear(10).map(x=>x[0]).find(b=>b.n===as&&!PL_CALL.includes(b)&&!b.guard&&!b.king);if(no&&psR()<0.6){no._sayCd=0;psSay(no,{t:[7]},'no')}
  if(SP.prot>0)return;const lure=psNear(30).map(x=>x[0]).find(b=>b.ps==='lure'&&!b._lure&&b.n>ME.n&&(b.disguise||b.n)===as&&!b.guard&&!b.king);
  if(lure&&psR()<0.7){lure._lure=SIM.T;lure._sayCd=0;psSay(lure,{t:[10,2]},'lure');setTimeout(()=>say(`閃光呼叫同階：${PL_CALL.length+1} 隻正游過來`),900)}};

// ---- 筆記本：字根、五區語序、吃的紀錄 ----
var psBook0=llBook;llBook=function(){psBook0();if(!LLN.open||!ME)return;
  const roots=PS_ROOT.map((w,i)=>`<span>${i} ${w}</span>`).join('　');
  const ords=[1,2,3,4,5].map(z=>`<div>${psZone(z)} 區　${psKnowsOrder(z)?psOrdTxt(z)+(z===ME.home?'（你出生的區）':''):'還沒學會（看得到身體時聽 '+(PS.ordEv[z]||0)+'/2 句）'}</div>`).join('');
  LLB.innerHTML+=`<div class="w"><div class="h">字根（全湖共通，出生就會）</div><div class="ev">${roots}</div><div class="ev">複合詞：15 15 王、11 3 那隻失去了、0 12 上面、0 13 下面、0 3 那裡、10 2 融合、9 15 逃、7 6 不是、4 14 有食物、4 12 葉片</div></div>
  <div class="w"><div class="h">五區的語序（主題、補充、動作怎麼排）</div><div class="ev">${ords}</div></div>
  <div class="w"><div class="h">吃掉的那些，段裡記著什麼</div><div class="ev">${PS.rec.length?PS.rec.map(x=>'<div>'+x+'</div>').join(''):'還沒有'}</div></div>`};

var psBecome0=become;become=function(j){psBecome0(j);PS.pen=0;PS.lone=0;PS.loneSaid=false;PS.exp=null;PS.gaze=0;PS.fortSaid=false};
var psDraw0=draw;draw=function(){psDraw0();if(!ME)return;const dt=Math.min(0.1,deltaTime/1000);PS.t-=dt;if(PS.t<=0){PS.t=0.5;psTick()}psStep(dt)};
