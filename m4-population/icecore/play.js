// ================= 玩法：像 agar.io、mope.io 那樣一看就懂 =================
// 2026-11-29 使用者：不用做成正式的遊戲，但至少要像 mope.io、agar.io；世界觀與基礎玩法要保留，報告時好示範。
// 世界的規則（rules.js）一條都不改，這裡只加四件事：
//   1 記號：附近的水母標出「可以吃、會吃你、可以感染、可以一起融合」（只看葉片多寡，不顯示數值）
//   2 F 閃光＝呼叫同階：設定裡融合靠同步閃光表示同意，願意的（看個性）會游過來，湊滿四隻按 Q
//   3 下一步：畫面上一行字說現在要做什麼才能往上一階
//   4 分數：這一生吃了幾隻、感染幾隻、融合幾次、活了幾年；全湖最大的五隻；死了先看這一生的紀錄再換一隻
// 另外 1～6 是報告用的示範鍵：在你身邊安排好那個情況，讓規則當場看得到。

var PL_HUNT=null,PL_LIFE={t0:0,eat:0,inf:0,fuse:0,best:1,id:-1},PL_CALL=[],PL_FF=0;
var PL_MK=document.createElement('canvas');PL_MK.id='marks';PL_MK.style.cssText='position:fixed;inset:0;z-index:4;pointer-events:none';document.body.appendChild(PL_MK);var PL_MX=PL_MK.getContext('2d');
(()=>{const ui=document.getElementById('ui');for(const id of ['goal','rank']){const d=document.createElement('div');d.id=id;ui.appendChild(d)}})();

// ---- 分數：只算你自己做到的（NPC 之間的吃、感染走 rules.js 內部，不經過這裡）----
for(const k of ['eat','infect','fuse']){const f=SIM[k];SIM[k]=function(...a){const r=f.apply(this,a);if(ME&&(a[0]===ME||(k==='fuse'&&a[0].includes&&a[0].includes(ME)))){if(k==='eat')PL_LIFE.eat++;else if(k==='infect')PL_LIFE.inf++;else PL_LIFE.fuse++}return r}}
var plBecome0=become;become=function(j){plBecome0(j);PL_LIFE={t0:SIM.T,eat:0,inf:0,fuse:0,best:j.n||1,id:j.id};PL_CALL=[]};
function plLifeLine(){return `這一生 ${Math.round(SIM.T-PL_LIFE.t0)} 年　吃 ${PL_LIFE.eat}　感染 ${PL_LIFE.inf}　融合 ${PL_LIFE.fuse}`}
var PL_NAME={0:'零葉水母',1:'一葉',4:'四葉',16:'十六葉'};

// ---- F：閃光呼叫同階 ----
var plAct0=act;act=function(k){if(k==='KeyF'&&ME&&ME.st==='leaf'&&ME.n<16){plAct0(k);
    const as=ME.disguise||ME.n,L=SIM.JEL.filter(b=>b!==ME&&b.st==='leaf'&&b.n===as&&!b.king&&!b.guard&&(typeof spMateOK==='function'?spMateOK(b):SIM.canFuse(b))&&Math.hypot(b.s-ME.s,b.w-ME.w)<(as===1?30:40)).sort((a,b)=>Math.hypot(a.s-ME.s,a.w-ME.w)-Math.hypot(b.s-ME.s,b.w-ME.w));
    PL_CALL=PL_CALL.filter(b=>b.st==='leaf'&&b.n===as);let n=0;for(const b of L){if(PL_CALL.length>=3)break;if(PL_CALL.includes(b))continue;if(Math.random()<(as===1?0.5+0.4*b.soc:0.25+0.4*b.soc)){PL_CALL.push(b);n++}}
    for(const b of PL_CALL)b.goal={k:'peek',p:[ME.s,ME.w],z:ME.z,t:25};
    if(!L.length){let nb=null,nd=1e9;for(const b of SIM.JEL){if(b===ME||b.n!==as||!(typeof spMateOK==='function'?spMateOK(b):SIM.canFuse(b)))continue;const d=Math.hypot(b.s-ME.s,b.w-ME.w);if(d<nd){nd=d;nb=b}}   // 告訴玩家去哪裡找
      const z=nb?zoneQ(nb.s,nb.w):0;say(nb&&z?`${as===1?30:40} km 內沒有同階。最近的在 ${ZONES[z].k} 區，約 ${Math.round(nd)} km`:'附近沒有能融合的同階');if(as===1)setTimeout(()=>say('也可以自己找同伴：感染原絲水母，牠會長成一葉'),1800)}else if(!n&&!PL_CALL.length)say('同階看到了，但這次沒有一隻願意過來');else say(`閃光呼叫同階：${PL_CALL.length} 隻正游過來`);
    if(ME.E<=0.3)setTimeout(()=>say('你的能量要過 30 才能融合，先去吃浮游生物'),1500);return}
  if(k==='Enter'&&ME&&(ME.st==='shell'||ME.st==='zero'&&SIM.T-PL_LIFE.t0>3)){nextLife();return}
  plAct0(k)};
function plFollow(){if(!ME)return;   // 2026-12-01 自動試玩：同伴游到 0.7 km 內目標就結束、又自己走掉，永遠湊不滿四隻。改成答應的同伴一直跟在身邊（各自繞一個點，都在融合距離內），直到融合或離太遠
  const as=ME.disguise||ME.n;PL_CALL=PL_CALL.filter(b=>b.st==='leaf'&&b.n===as&&!b.king&&!b.guard&&Math.hypot(b.s-ME.s,b.w-ME.w)<80);
  PL_CALL.forEach((b,i)=>{const a=i*2.094+(b.id||0)%7,r=1.4,p=[ME.s+Math.cos(a)*r,ME.w+Math.sin(a)*r],z=isFinite(ME.z)?ME.z:b.z;
    if(!b.goal||b.goal.k!=='peek')b.goal={k:'peek',p,z,t:5};else{b.goal.p=p;b.goal.z=z;b.goal.t=Math.max(b.goal.t,3)}b.fuseCd=Math.max(b.fuseCd,0.5);b.called=true;
    const d=Math.hypot(ME.s-b.s,ME.w-b.w);if(d>2.5){const v=Math.min(d-2.5,0.15*Math.min(0.1,deltaTime/1000))/d,ns=b.s+(ME.s-b.s)*v,nw=b.w+(ME.w-b.w)*v;if(typeof inLake!=="function"||inLake(ns,nw)){b.s=ns;b.w=nw}}})}   // 答應的同伴加快趕來（實測平常的游速 16 km 要三分鐘以上）

// ---- 下一步：現在要做什麼 ----
function plNext(){const j=ME;if(!j)return '';
  if(j.st==='shell')return '你失格了，只剩空殼，會一直漂到老死。按 Enter 換一隻繼續';
  if(j.st==='dead')return '';
  if(j.st==='zero')return '你沒有葉片了。靠近星葉水母，等牠分你一片（牠感染你），或按 Enter 換一隻';
  if(j.n>=16)return '十六葉是最高階。吃比你小的、別被分裂和老死追上';
  const nx=j.n===1?'四葉':'十六葉',m=SIM.fuseMates(j).length,eOK=j.E>SIM.PAR.FUSE_E;
  if(!eOK)return `往${nx}：先吃浮游生物，能量過 ${Math.round(SIM.PAR.FUSE_E*100)}（現在 ${Math.round(j.E*100)}）`;
  if(m<3)return `往${nx}：按 F 閃光呼叫同階，湊滿四隻（附近 ${m+1}/4）${PL_CALL.length?'，'+PL_CALL.length+' 隻正游過來':''}`;
  return `往${nx}：四隻到齊了，按 Q 融合`}

// ---- 排行：全湖葉片最多的五隻 ----
function plRank(){const A=SIM.JEL.filter(j=>j.st==='leaf').sort((a,b)=>b.n-a.n||b.nodes-a.nodes||a.id-b.id),top=A.slice(0,5),me=A.indexOf(ME);
  let s='<b>全湖最大</b>';top.forEach((j,i)=>s+=`<div class="${j===ME?'me':''}">${i+1}　${PL_NAME[j.n]}${j.king?'　國王':j.guard?'　護衛':''}${j===ME?'　你':''}</div>`);
  if(me>=5)s+=`<div class="me">${me+1}　${PL_NAME[ME.n]}　你</div>`;return s+`<div class="life">${plLifeLine()}</div>`}

// ---- 記號：誰可以吃、誰會吃你 ----
function plRel(b){const a=ME;if(!a||b===a||b.st==='dead'||b.st==='shell')return null;
  if(a.st!=='leaf')return b.st==='leaf'?(a.st==='zero'&&b.n===16?'siege':'giver'):(a.st==='zero'&&b.st==='zero'?'zpack':null);   /* 2026-12-02 零葉求生：十六葉是圍攻目標，零葉是同伴 */   // 零葉體、空殼不會被吃（吃只吃有葉片的）
  if(b.st==='leaf'&&b.n>a.n)return 'danger';
  if(b.st==='leaf'&&b.n<a.n)return SIM.canEat(a,b)?'eat':'eatno';
  if(b.st==='primal')return 'inf';   /* 2026-12-02：零葉不能分葉，只標原絲水母 */
  if(b.st==='leaf'&&b.n===a.n&&(typeof spMateOK==='function'?spMateOK(b):SIM.canFuse(b))&&!b.king&&!b.guard)return 'mate';return null}
function plMarks(){const W=innerWidth,H=innerHeight,pd=Math.min(devicePixelRatio||1,1.5);if(PL_MK.width!==Math.round(W*pd)){PL_MK.width=Math.round(W*pd);PL_MK.height=Math.round(H*pd)}
  PL_MX.setTransform(pd,0,0,pd,0,0);PL_MX.clearRect(0,0,W,H);if(!ME||OBS.on||!LASTVP)return;const M=LASTVP,F=H/2/Math.tan(Math.PI/4.2/2);
  PL_MX.font='12px "Noto Sans TC",system-ui,sans-serif';PL_MX.textAlign='center';
  for(const c of FARLIST){if(c.d>9000||(c.vis||0)<0.3||(c.occ||0)>0.5)continue;const seeBody=c.d<LL.LIT&&!ME.dark;let t=seeBody?plRel(c.j):null,far=null;
    if(!seeBody){const h=LL.heard.get(c.j.id);if(!h||llNow()-h.t>40||c.j.st!=='leaf')continue;const r=llRead(h.digits,h.L,false),my=ME.st==='leaf'?ME.n:0;far={txt:(h.say?(h.L===1?r.tier:r.min)+'　說話':h.L===1?r.fac+'・'+r.tier:r.min),danger:h.minTier>my&&!r.unknown};t='far'}
    if(!t)continue;const p=c.p,w=M[3]*p[0]+M[7]*p[1]+M[11]*p[2]+M[15];if(w<200)continue;
    const x=((M[0]*p[0]+M[4]*p[1]+M[8]*p[2]+M[12])/w*0.5+0.5)*W,y=(1-((M[1]*p[0]+M[5]*p[1]+M[9]*p[2]+M[13])/w*0.5+0.5))*H,r=Math.max(14,Math.min(160,520*c.k/w*F));if(x<-r||x>W+r||y<-r||y>H+r)continue;
    const a=Math.max(0.25,Math.min(0.85,1.2-c.d/9000));PL_MX.lineWidth=1.5;PL_MX.setLineDash([]);PL_MX.strokeStyle=PL_MX.fillStyle=`rgba(225,240,255,${a})`;
    if(t==='far'){PL_MX.setLineDash([2,5]);PL_MX.globalAlpha=0.8;const k=r*0.35;for(const sx of [-1,1]){PL_MX.beginPath();PL_MX.moveTo(x+sx*(r-k),y-r);PL_MX.lineTo(x+sx*r,y-r);PL_MX.lineTo(x+sx*r,y+r);PL_MX.lineTo(x+sx*(r-k),y+r);PL_MX.stroke()}PL_MX.setLineDash([]);PL_MX.globalAlpha=1;PL_MX.fillText(far.txt+(far.danger?'　危險':r.unknown?'':'　？'),x,y+r+16)}
    else if(t==='danger'){const k=r*0.45;PL_MX.lineWidth=2.2;for(const sx of [-1,1])for(const sy of [-1,1]){PL_MX.beginPath();PL_MX.moveTo(x+sx*r,y+sy*(r-k));PL_MX.lineTo(x+sx*r,y+sy*r);PL_MX.lineTo(x+sx*(r-k),y+sy*r);PL_MX.stroke()}if(c.d<6000)PL_MX.fillText('危險',x,y+r+16)}
    else if(t==='eat'||t==='eatno'){if(t==='eatno')PL_MX.setLineDash([4,5]);PL_MX.beginPath();PL_MX.arc(x,y,r,0,6.283);PL_MX.stroke();if(c.d<6000)PL_MX.fillText(t==='eat'?'可以吃':'吃不下',x,y+r+16)}
    else if(t==='inf'){PL_MX.beginPath();PL_MX.arc(x,y,r*0.8,0,6.283);PL_MX.stroke();PL_MX.beginPath();PL_MX.moveTo(x-6,y);PL_MX.lineTo(x+6,y);PL_MX.moveTo(x,y-6);PL_MX.lineTo(x,y+6);PL_MX.stroke();if(c.d<6000)PL_MX.fillText(c.j.st==='zero'?'可以給葉':'可以感染',x,y+r*0.8+16)}
    else if(t==='mate'){PL_MX.setLineDash([1.5,6]);PL_MX.lineWidth=2.4;PL_MX.beginPath();PL_MX.arc(x,y,r,0,6.283);PL_MX.stroke();if(c.d<6000)PL_MX.fillText(PL_CALL.includes(c.j)?'游過來了':'同階',x,y+r+16)}
    else if(t==='siege'){const k=r*0.45;PL_MX.lineWidth=2.2;PL_MX.setLineDash([5,4]);for(const sx of [-1,1])for(const sy of [-1,1]){PL_MX.beginPath();PL_MX.moveTo(x+sx*r,y+sy*(r-k));PL_MX.lineTo(x+sx*r,y+sy*r);PL_MX.lineTo(x+sx*(r-k),y+sy*r);PL_MX.stroke()}PL_MX.setLineDash([]);if(c.d<9000)PL_MX.fillText('圍攻目標',x,y+r+16)}
    else if(t==='zpack'){PL_MX.setLineDash([1.5,4]);PL_MX.beginPath();PL_MX.arc(x,y,r*0.7,0,6.283);PL_MX.stroke();if(c.d<6000)PL_MX.fillText(typeof ZR!=='undefined'&&ZR.pack.includes(c.j)?'跟著你':'零葉水母',x,y+r*0.7+16)}
    else if(t==='giver'){PL_MX.setLineDash([1.5,6]);PL_MX.beginPath();PL_MX.arc(x,y,r,0,6.283);PL_MX.stroke();if(c.d<6000)PL_MX.fillText('星葉水母',x,y+r+16)}}
  PL_MX.setLineDash([])}

// ---- 1～6：報告用示範（在你身邊安排好情況，規則照常跑）----
function plAhead(dist,side){const f=[Math.cos(LOOK.yaw),Math.sin(LOOK.yaw)],r=[Math.sin(LOOK.yaw),-Math.cos(LOOK.yaw)],q=toSW(pos[0]+f[0]*dist+r[0]*side,pos[1]+f[1]*dist+r[1]*side);return inLake(q[0],q[1])?q:[ME.s,ME.w]}
function plSpawn(n,dist,side){const q=plAhead(dist,side),j=SIM.makeJelly('primal',0,SIM.randGene(),q[0],q[1]);if(n>0)SIM.setLeaf(j,n);j.z=j.z0=ME.z;j.E=0.8;j.age=SIM.PAR.FUSE_AGE+5;j.fuseCd=0;j.infCd=SIM.PAR.INF_CD;j.goal={k:'rest',p:null,z:ME.z,t:20};j.gT=20;j.fac=n>0?(ME.fac||j.fac):null;SIM.JEL.push(j);return j}
function plNeedLeaf(n){if(ME.st!=='leaf'||ME.n!==n){SIM.setLeaf(ME,n);ME.E=Math.max(ME.E,0.9);return true}return false}
var PL_DEMO={
  Digit1(){const ch=plNeedLeaf(ME.n&&ME.n<16?ME.n:1);ME.infCd=0;ME.E=Math.max(ME.E,0.9);plSpawn(0,700,0);say((ch?'（示範：先讓你有葉片）':'')+'前面來了一隻原絲水母，游過去碰到會自動感染')},
  Digit2(){const ch=ME.st!=='leaf'||ME.n<4;if(ch)plNeedLeaf(4);const b=plSpawn(1,900,0);ME.empty=Math.max(ME.empty,SIM.needEmpty(ME,b));ME.eatCd=0;say((ch?'（示範：先讓你變成四葉）':'')+'前面是一隻一葉，游過去碰到會自動吃掉，牠會變成零葉水母')},
  Digit3(){const n=ME.st==='leaf'&&ME.n<16?ME.n:1;plNeedLeaf(n);ME.E=1;ME.fuseCd=0;ME.age=Math.max(ME.age,SIM.PAR.FUSE_AGE+5);PL_CALL=[plSpawn(n,900,-700),plSpawn(n,1100,0),plSpawn(n,900,700)];for(const b of PL_CALL)b.goal={k:'peek',p:[ME.s,ME.w],z:ME.z,t:25};say('三隻同階游過來了，到齊會同步閃三次並融合')},
  Digit4(){const n=ME.st==='leaf'&&ME.n<16?ME.n:1;plNeedLeaf(n);const p=plSpawn(n===1?4:16,2600,0);p.empty=SIM.needEmpty(p,ME)+3;p.eatCd=0;p.E=0.9;p.bold=1;p.goal=null;PL_HUNT={p,t:40};say('一隻比你大的水母盯上你了，別動，看被吃會怎樣')},
  Digit5(){const K=SIM.KING;if(!K)return say('現在沒有國王（王朝斷了），按 R 重開世界再試');K.life=0.4;
    const c=toXY(SIM.FORT.s,SIM.FORT.w),zb=bedZ(SIM.FORT.s,SIM.FORT.w),a=TW3.F;pos=[c[0]+Math.cos(a)*9000,c[1]+Math.sin(a)*9000,zb+6300];vel=[0,0,0];LOOK.yaw=a+Math.PI;LOOK.pitch=0.02;const q=toSW(pos[0],pos[1]);ME.s=q[0];ME.w=q[1];ME.z=pos[2];
    say('國王的壽命到了。看最近的王子游進國王那一格，另外三隻王子回來融合')},
  Digit6(){PL_FF=15;document.body.classList.add('tab');say('快轉約 300 年：看 Tab 裡兩條線（速度、大小）往哪裡漂')}};
var plKey0=onKey;onKey=function(k){if(PL_DEMO[k]&&ME)PL_DEMO[k]();else plKey0(k)};
var plSteps0=stepComps;stepComps=function(dt){if(PL_FF>0){PL_FF-=dt;SIMACC+=dt*19;if(PL_FF<=0)say('快轉結束')}plSteps0(dt)};
var plLog0=logHTML;logHTML=function(){return plLog0()+'<p class="key">操作　WASD 游　空白／Z 上下　Shift 長按衝刺／一葉輕點瞬收噴射　右鍵 探測光　E 四／十六葉專屬能力　F 說話＋呼叫同階（零葉呼喚零葉）　T 戰術光語　Q 硬融　X 熄光　G 往下裝　N 筆記本與記憶檔案　B 聲音　M 湖圖　O 觀察　Esc 暫停</p><p class="key">報告用　1 感染　2 吃　3 融合　4 被吃　5 王子繼位　6 快轉演化</p>'};

// ---- 接進每一格 ----
var plDraw0=draw,PL_DEAD=false;
draw=function(){plDraw0();if(!ME)return;plFollow();if(PL_HUNT){const h=PL_HUNT;h.t-=deltaTime/1000;if(h.t<=0||ME.st!=='leaf'||h.p.st!=='leaf')PL_HUNT=null;else{h.p.tgt=ME;h.p.flee=false;h.p.goal=null;h.p.empty=Math.max(h.p.empty,SIM.needEmpty(h.p,ME));h.p.eatCd=0;h.p.z=h.p.z+(ME.z-h.p.z)*0.05}}   // 示範 4：牠只盯著你
  PL_LIFE.best=Math.max(PL_LIFE.best,ME.n||0);plMarks();
  if(DEADMSG&&!PL_DEAD){PL_DEAD=true;DEADMSG=DEADMSG+'　'+plLifeLine();el('line').textContent=DEADMSG}if(!DEADMSG)PL_DEAD=false;
  if(frameCount%10===0){el('goal').textContent=DEADMSG?'':plNext();el('rank').innerHTML=plRank()}};

// E 碰到兩種對象時：先做做得到的那一個（原本一律先試「吃」，旁邊有吃不下的就感染不了）
var plOpt0=option;option=function(){const o=plOpt0();if(!o||o.ok||o.k!=='eat')return o;const i=near().find(b=>(b.st==='primal'||b.st==='zero')&&SIM.canInfect(ME,b));return i?{k:'inf',b:i,ok:true,t:i.st==='zero'?'給牠一片葉':'感染'}:o};
