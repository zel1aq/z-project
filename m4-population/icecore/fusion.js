// ================= 融合時誰主導：各派的規矩（2026-12-02） =================
// 來源：機制設計.md 待確認第 13 題（agy 提案）；規則本身在 遊戲設計交接.md「融合」一節（使用者的設定）：
//   同派系：保皇黨比 q（人格穩定度）最高、共和黨投票、守冰派最年長；跨派系比 q；混合時同派系把 q 集中給一隻再比。
//   輸的一方一律變成零葉體。
// 原本玩家融合一定贏（rules.js 的 fuse 由能量最高的主導）。現在照上面的規矩算；照算你會輸時不自動融合，
//   畫面告訴你會輸，你可以按 Q 硬融（輸了變零葉，接 zero.js 的零葉求生），或先把人格穩定度養高、換一組同伴。
// 電腦水母沒有人格穩定度，用能量和個性估一個（20～70，數字要實測再調）。全域名稱以 FU／fu 開頭。
var FU={force:0,warnT:0,cache:null};
var FU_RULE={royal:'保皇黨的規矩（人格穩定度最高的主導）',repub:'共和黨的規矩（四隻投票）',ice:'守冰派的規矩（最年長的主導）',copy:'比人格穩定度'};
function fuQ(x){return x===ME?(ME.qc||1):20+50*x.E*(0.5+0.5*x.bold)}
function fuRoll(x){const v=Math.sin((x.id||1)*12.9898)*43758.5453;return v-Math.floor(v)}   // 每隻固定的一個數，預測才不會一直跳
function fuVote(side){const vote=new Map();for(const x of side){let to;
    if(x===ME)to=ME;else{const p=0.25+0.4*x.soc+(typeof MD!=='undefined'&&(MD.gaveSeg||0)>0?0.2:0)+(x.called?0.1:0);to=side.includes(ME)&&fuRoll(x)<p?ME:side.filter(y=>y!==ME).sort((a,b)=>b.E-a.E)[0]}
    vote.set(to,(vote.get(to)||0)+1)}
  return [...vote.entries()].sort((a,b)=>b[1]-a[1]||b[0].E-a[0].E)[0][0]}
function fuLead(g){const by={};for(const x of g){const f=x.fac||'none';(by[f]=by[f]||[]).push(x)}const facs=Object.keys(by);let side=by[facs[0]];
  if(facs.length>1){let best=-1;for(const f of facs){const s=by[f].reduce((a,x)=>a+fuQ(x),0);if(s>best){best=s;side=by[f]}}}
  const f=side[0].fac,top=(arr,k)=>arr.slice().sort((a,b)=>k(b)-k(a))[0];let w;
  if(side.length===1)w=side[0];else if(f==='ice')w=top(side,x=>x.age);else if(f==='repub')w=fuVote(side);else w=top(side,fuQ);
  const rule=facs.length>1?(side.length>1?'跨派系的規矩（同派系把人格穩定度集中給一隻再比）':'跨派系的規矩（比人格穩定度）'):FU_RULE[f]||'比人格穩定度';
  return {w,rule}}
function fuPredict(g){const key=g.map(x=>x.id).sort().join(','),now=SIM.T;if(FU.cache&&FU.cache.key===key&&now-FU.cache.t<4)return FU.cache.L;const L=fuLead(g);FU.cache={key,t:now,L};return L}
// 照算會輸：不自動融合（除非按了 Q）
var fuMates0=spMates;spMates=function(j){const m=fuMates0(j);if(j!==ME||m.length<3||FU.force>0)return m;const L=fuPredict([j,...m]);
  if(L.w!==ME){if(FU.warnT<=0){FU.warnT=7;say(`四隻到齊了，但照${L.rule}，主導的不會是你。按 Q 硬融（輸了變零葉），或先把人格穩定度養高`)}return []}return m};
// 真的融合時：讓照規矩贏的那隻主導（rules.js 的 fuse 由能量最高的主導，所以把牠的能量墊高一點點）
var fuFuse0=SIM.fuse;SIM.fuse=function(g){if(g&&g.includes&&g.includes(ME)){const L=fuLead(g),mx=Math.max(...g.map(x=>x.E));L.w.E=mx+0.001;setTimeout(()=>say(`照${L.rule}，${L.w===ME?'主導的是你':'主導的是別隻'}`),2600)}return fuFuse0.apply(this,arguments)};
var fuAct0=act;act=function(k){if(k==='KeyQ'&&ME&&ME.st==='leaf'&&ME.n<16&&!SP.over&&spLv(ME)>=3){FU.force=8;FU.cache=null;return say('硬融：8 秒內四隻到齊就融合，輸了會變成零葉水母')}fuAct0(k)};
// 下一步那一行：同伴在身邊時，先告訴你這次融合誰會主導
var fuNext0=plNext;plNext=function(){const r=fuNext0();const j=ME;if(!j||j.st!=='leaf'||j.n>=16||SP.over)return r;const m=fuMates0(j);const g=[j,...(m.length?m:PL_CALL.filter(b=>b.st==='leaf'&&b.n===j.n)).slice(0,3)];if(g.length<2)return r;
  const L=fuPredict(g);return r+`　｜　照${L.rule}，${L.w===ME?'你會主導':'你會輸'}`};
var fuDraw0=draw;draw=function(){fuDraw0();const dt=Math.min(0.1,deltaTime/1000);if(FU.force>0)FU.force-=dt;if(FU.warnT>0)FU.warnT-=dt};
