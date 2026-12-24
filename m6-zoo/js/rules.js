// ================= 世界的法則（生與死） =================
// 這個檔案只有規則，不畫圖，所以可以單獨快轉測試。包成 SIM，避免和 M3 的程式撞名。規則的來源是「備案設定.md」。
// 1 秒＝1 年。能量 0～1。所有數字集中在 PAR，調平衡只改這裡。
//
// 五種狀態 st：
//   primal 原初   沒有葉片，不會老，只會餓死；能量滿了慢慢生
//   leaf   有葉片 n＝1、4、16；活 180～330 年；會感染、吃、融合；餓到 0 直接死
//   zero   零葉體 被吃或融合輸了；能量流失快，可以再拿回一片葉
//   shell  空殼   零葉體失格；只隨水漂，壽命到了才死
//   dead   屍體   沉下去變暗，約 10 秒消失

// 高度（世界單位，172＝1 m）：冰底在 ZICE；水深 1 m 換成 0.25 m（和 Godot 全湖版同一個垂直比例），最深約 260 m
const ZICE=1250,ZM=43;
function bedZ(s,w){const q=Math.min(249,Math.max(1,s));return ZICE-2600-ZM*depthAt(q,w)}
function bedQ(s,w){const k=gridK(s,w);return ZICE-2600-ZM*(k<0?0:GRID.depth[k])}   // 查表版，規則裡每隻每格都要問
var SIM=(function(){
const PAR={SEEBODY:1.9,SIGMEM:30,
  MAXPOP:300,                  // 電腦跑得動的上限，不是世界的法則
  MAINT:0.007, SWIM:0.0052,    // 維持身體、游動的消耗（2026-12-02 agy 實測 2400 年調成 0.0052：0.003 速度失控到 1.6、0.0075 過重壓到 0.44）
  GRAZE:0.30, GAIN:0.6,       // 每秒吃掉那格浮游生物的比例；吃下去變成多少能量
  REGROW:60,                   // 浮游生物約 60 秒長滿
  OCT_E:0.50, OCT_T:22, OCT_COST:0.12,   // 能量夠時，約 22 秒長一個空八面體
  INF_P:1.5, INF_E:0.35, INF_COST:0.15, INF_CD:15, REGAIN_P:0.03,   // 感染：碰到原初時每秒機率、來源要有的能量、代價、休息；零葉體要回葉片的每秒機率（難得多）
  EAT_E:0.40, EAT_CD:8,
  FUSE_E:0.6, FUSE_R:9.5, FUSE_AGE:20, FUSE_CD:30, FUSE_COST:0.3,   // FUSE_R：幾倍觸碰距離內算聚在一起
  ZERO_T:60,                   // 零葉體約 60 秒失格
  PRI_E:0.9, PRI_T:45,         // 原初：能量滿、隔 45 秒生一隻（2026-12-02 從 120 改：原初像水螅，食物夠就一直出芽；120 時全湖約 20 分鐘滅絕）
  PRI_K:90,                    // 2026-12-02：原初的目標量。少於這個數時生得比較快（密度依賴），不然全湖約 20 分鐘就滅絕
  NEUTRAL:0,                   // 對照實驗：設 1 時大小、速度不影響吃和消耗
  MUT:0.15,                    // 突變：佔基因範圍的比例
  TOUCH:0.5, DEAD_T:10, TOUCHZ:1100,
  FLOCK:6, GAP:0.75,            // 群集：看得到多遠的同伴、想保持的間隔（km）
  KICK:1.1, SEE:12, SEEZ:260,   // 一次收縮推多遠；看得到別隻的光多遠（km）；追的時候上下移動多快
};
// 2026-12-02（agy 提案第 17 題，使用者：演化、個體差異要做）：多兩個看得見的基因
//   aspect 傘的胖瘦（＜1 圓厚寬傘、＞1 細長流線傘）、tent 觸手長短。大小鎖在 0.80～1.20：最大的一葉（1.20）永遠小於最小的四葉（1.634×0.80＝1.31），近看體型不會認錯階層
//   取捨（天擇的依據）：寬傘、長觸手吃得多，但游得慢；細長傘、短觸手游得快，吃得少；長觸手維持成本也高一點
const GENE_RANGE={size:[0.82,1.18],speed:[0.7,1.4],tone:[-1,1],aspect:[0.84,1.32],tent:[0.55,1.42]};
const GENE_HARD={size:[0.8,1.2],speed:[0.4,2.2],tone:[-1,1],aspect:[0.80,1.38],tent:[0.48,1.50]};   // 演化可以漂到的極限（2026-12-03 下限收回 0.80 避免傘體被壓扁，改以圓潤／修長高傘、觸手長短與藍白光色拉開差異）
function feedG(g){return (1-0.3*((g.aspect||1)-1))*(0.75+0.25*(g.tent||1))}
function swimG(g){return (1+0.35*((g.aspect||1)-1))*(1.12-0.12*(g.tent||1))}
// 五區開局的偏向（各區環境不同，族群一開始就有點不一樣；之後照上面的取捨自己漂）
//   A、B 食物多：較大、圓厚寬傘、收縮快　C 兩盆通道：中等、短觸手、靈活　D 食物極少：較小、細長傘、長觸手慢漂　E 混居：略小、短觸手、最靈活
const ZONE_BIAS={1:{size:0.08,aspect:-0.08,speed:0.12},2:{size:0.06,aspect:-0.06,speed:0.08},3:{tent:-0.12,speed:0.1},4:{size:-0.08,aspect:0.1,tent:0.15,speed:-0.15},5:{size:-0.04,tent:-0.12,speed:0.18}};
function zoneBias(g,z){const b=ZONE_BIAS[z];if(!b)return g;for(const k in b){const h=GENE_HARD[k];g[k]=Math.min(h[1],Math.max(h[0],g[k]+b[k]))}return g}
const TIER_K={0:1,1:1,4:1.634,16:2.619};                        // 體型倍率（備案簡化，沿用 M3）
const ZONE_W=[0,0.26,0.18,0.14,0.18,0.24];

// 國王的堡壘：只有保皇黨有，在 A 北端。國王是十六葉，固定不動，控制附近的食物：別隻在範圍內吃到的，有一份歸國王（比例是備案簡化）
const FORT={s:32,w:0,R:9,TAX:0.3};
let JEL=[],T=0,NEXTID=1;
let EV={};                     // 累計事件，畫面與測試都看這個
function resetEV(){EV={birth:0,primBirth:0,fuseBirth:0,infect:0,regain:0,eat:0,fuse:0,old:0,starve:0,lost:0}}

// ---- 浮游生物：每 2 km 一格，上限＝地圖的食物指數 ----
const PLK={G:2,NS:130,NW:32,S0:-4,W0:-32};
PLK.cap=new Float32Array(PLK.NS*PLK.NW);PLK.v=new Float32Array(PLK.NS*PLK.NW);
for(let i=0;i<PLK.NS;i++)for(let j=0;j<PLK.NW;j++)PLK.cap[i*PLK.NW+j]=foodAt(PLK.S0+(i+0.5)*PLK.G,PLK.W0+(j+0.5)*PLK.G);
function plkK(s,w){const i=Math.floor((s-PLK.S0)/PLK.G),j=Math.floor((w-PLK.W0)/PLK.G);return i<0||j<0||i>=PLK.NS||j>=PLK.NW?-1:i*PLK.NW+j}
function plkAt(s,w){const k=plkK(s,w);return k<0?0:PLK.v[k]}
function stepPlankton(dt){const v=PLK.v,c=PLK.cap;for(let k=0;k<v.length;k++)if(v[k]<c[k])v[k]=Math.min(c[k],v[k]+c[k]*dt/PAR.REGROW)}

// ---- 湖水的流：流函數的旋度，平均為 0，不會把大家推向同一邊 ----
function flowAt(s,w,t){if(typeof FLOW_HOOK==='function')return FLOW_HOOK(s,w,t);   /* 2026-12-08 M5：棲地頁換成 noise 流場（m5-habitat/flowfield.js），M4 沒有 FLOW_HOOK 照舊 */
  const a=s*0.09+t*0.03,b=w*0.16-t*0.02,c=s*0.041-t*0.017,d=w*0.11+1.7;
  // psi = sin a·cos b + 0.7 sin c·cos d ；(ds,dw)=(dpsi/dw, -dpsi/ds)
  return [0.6*(-0.16*Math.sin(a)*Math.sin(b)-0.077*Math.sin(c)*Math.sin(d)), 0.6*(-0.09*Math.cos(a)*Math.cos(b)-0.0287*Math.cos(c)*Math.cos(d))]}

// ---- 個體 ----
function rnd(a,b){return a+Math.random()*(b-a)}
function gauss(){return Math.sqrt(-2*Math.log(1-Math.random()))*Math.cos(6.28319*Math.random())}
function randGene(){const g={};for(const k in GENE_RANGE)g[k]=rnd(GENE_RANGE[k][0],GENE_RANGE[k][1]);return g}
/* 2026-12-24：外形細節（傘、口腕、觸手、花紋的 25 個小基因，creature.js 的 crVar 用）也遺傳：每一個隨機跟父母其中一隻，再加一點突變。兩個父母相同（老死分裂）就只剩突變，像複製 */
function geneH(g){if(!g.h)g.h=Array.from({length:26},()=>Math.random());return g.h}
function childGene(a,b){const g={},ha=geneH(a),hb=geneH(b),mu=a===b?0.02:0.05;g.h=ha.map((x,i)=>Math.min(1,Math.max(0,(Math.random()<0.5?x:hb[i])+gauss()*mu)));for(const k in GENE_RANGE){const span=GENE_RANGE[k][1]-GENE_RANGE[k][0],h=GENE_HARD[k];
  g[k]=Math.min(h[1],Math.max(h[0],(Math.random()<0.5?a[k]:b[k])+gauss()*PAR.MUT*span))}
  /* 2026-12-22：口腕比例（展演版的基因）也遺傳；_ex 跟著傳，展演版開場就不會把預跑期間生下的後代重抽一次 */
  const ao=a.oral===undefined?b.oral:a.oral,bo=b.oral===undefined?a.oral:b.oral;
  if(ao!==undefined)g.oral=Math.min(1,Math.max(-1,(Math.random()<0.5?ao:bo)+gauss()*PAR.MUT*2));
  if(a._ex||b._ex)g._ex=true;return g}
function pickZone(){let r=Math.random(),z=1;for(;z<5;z++){r-=ZONE_W[z];if(r<0)break}return z}
function randomSpot(z){for(let t=0;t<4000;t++){const s=Math.random()*250,w=-28+Math.random()*56;if(zoneQ(s,w)===z&&inLake(s,w))return [s,w]}return [125,0]}
function makeJelly(st,n,g,s,w){const z0=Math.max(bedQ(s,w)+900,ZICE-620-Math.abs(gauss())*1700);return {z:z0,z0,tgt:null,tT:Math.random()*0.6,id:NEXTID++,st,n,g,s,w,home:zoneQ(s,w)||4,homeS:s,homeW:w,fac:null,k:TIER_K[n],gen:0,
  nodes:8,empty:0,frac:0,grow:0,E:0.6,age:0,life:Infinity,q:0,infCd:rnd(0,PAR.INF_CD),eatCd:0,fuseCd:rnd(0,20),birthCd:rnd(40,PAR.PRI_T),deadT:0,
  th:Math.random()*6.283,v:0,ph:Math.random(),rate:rnd(0.42,0.98),restless:rnd(0.4,1.6),soc:Math.random(),bold:Math.random(),cur:Math.random(),act:rnd(0.25,1),goal:null,gT:rnd(0,6),kick:1,wait:0,vz:0,fl:0,next:rnd(8,33),reply:-1,cool:0,trail:[],trT:0}}
function facFor(z){const F=ZONES[z].fac;return z===5&&Math.random()<0.15?'copy':F[Math.floor(Math.random()*Math.min(F.length,3))]}   // 派系只是標示，不影響生死（備案簡化）
function setLeaf(j,n){j.st='leaf';j.n=n;j.k=TIER_K[n];if(j.life===Infinity)j.life=rnd(180,330);if(!j.fac)j.fac=facFor(zoneQ(j.s,j.w)||j.home)}
function setZero(j){j.st='zero';j.n=0;j.k=TIER_K[0];j.E=1;j.frac=0;j.lastHurt=T;EV.lost++}
function kill(j,why){if(j.st==='dead')return;j.st='dead';j.deadT=PAR.DEAD_T;EV[why]++;
  const k=plkK(j.s,j.w);if(k>=0)PLK.v[k]=Math.min(PLK.cap[k],PLK.v[k]+0.1)}

function resetWorld(N){JEL=[];T=0;KING=null;STORE=1.5;resetEV();PLK.v.set(PLK.cap);
  const nInf=Math.max(1,Math.round(N*0.1));   // 開場九成原初、一成感染；感染的先放南端（寄生物從南端的鑽孔進湖）
  // 開場就是一群一群的：每群在食物較多的地方，半徑約 2 km。第一群放在 A 區，玩家從旁邊開始
  const hubs=[];for(let h=0;h<Math.max(3,Math.round(N/11));h++){let b=null,bv=-1;for(let t=0;t<14;t++){const p=randomSpot(h<2?1:pickZone()),v=foodAt(p[0],p[1])*(0.5+Math.random())-(Math.hypot(p[0]-FORT.s,p[1]-FORT.w)<11?1:0);if(v>bv){bv=v;b=p}}hubs.push({p:b,z:ZICE-700-Math.random()*1300,th:Math.random()*6.283})}
  HUB=hubs[0];
  for(let i=0;i<N;i++){const inf=i<nInf,hb=inf?null:hubs[i%hubs.length];let p=inf?randomSpot(4):hb.p;
    if(hb)for(let t=0;t<30;t++){const a=Math.random()*6.283,q=2.0*Math.sqrt(Math.random()),c=[hb.p[0]+Math.cos(a)*q,hb.p[1]+Math.sin(a)*q];if(inLake(c[0],c[1])){p=c;break}}
    const j=makeJelly('primal',0,zoneBias(randGene(),zoneQ(p[0],p[1])||4),p[0],p[1]);j.nodes=8;/* 2026-12-02 使用者定：出生 8 個 n 單位 */j.E=rnd(0.4,0.8);if(hb){j.z=j.z0=Math.max(bedQ(p[0],p[1])+900,hb.z+rnd(-500,500));j.th=hb.th+rnd(-0.6,0.6)}if(inf){setLeaf(j,1);j.E=1}JEL.push(j)}
  const k=makeJelly('primal',0,zoneBias(randGene(),1),FORT.s,FORT.w);setLeaf(k,16);k.fac='royal';k.E=1;k.life=rnd(170,230);k.age=100;k.empty=2;k.z=fortZ();JEL.push(k);crown();
  const wp=hubs[1].p;for(let i=0;i<4;i++){let p=wp;for(let t=0;t<30;t++){const c=[wp[0]+rnd(-1.6,1.6),wp[1]+rnd(-1.6,1.6)];if(inLake(c[0],c[1])){p=c;break}}const g=makeJelly('primal',0,zoneBias(randGene(),1),p[0],p[1]);setLeaf(g,1);g.fac='royal';g.E=0.9;JEL.push(g)}   // 王國的一葉（工蟻）
  for(let i=0;i<4;i++){const a=i*1.571+0.6,g=makeJelly('primal',0,zoneBias(randGene(),1),FORT.s+Math.cos(a)*3.4,FORT.w+Math.sin(a)*3.4);setLeaf(g,4);g.fac='royal';g.E=0.9;g.guard=g.prince=true;g.life=rnd(290,330);g.z=g.z0=fortZ()+500;JEL.push(g)}
  /* 2026-12-23 P1：補齊沃斯托克湖成熟生態的多階層（4 葉與野生 16 葉，依各區原生派系與基因偏向分布，不再幾乎全為原絲與一葉） */
  const z4=[1,1,1,2,2,2,3,3,4,4,5,5,5,2];
  for(let i=0;i<z4.length&&JEL.length<PAR.MAXPOP;i++){const z=z4[i],hb=i<hubs.length?hubs[i]:null,p0=hb&&zoneQ(hb.p[0],hb.p[1])===z?hb.p:randomSpot(z);
    let p=p0;for(let t=0;t<24;t++){const c=[p0[0]+rnd(-2.2,2.2),p0[1]+rnd(-2.2,2.2)];if(inLake(c[0],c[1])){p=c;break}}
    const j=makeJelly('primal',0,zoneBias(randGene(),z),p[0],p[1]);setLeaf(j,4);j.E=rnd(0.68,0.95);j.age=rnd(35,110);j.life=rnd(220,330);j.nodes=10;j.empty=1;j.gen=1;JEL.push(j)}
  const z16=[1,2,3,5];
  for(let i=0;i<z16.length&&JEL.length<PAR.MAXPOP;i++){const z=z16[i],p0=z===1&&hubs[0]?hubs[0].p:randomSpot(z);
    let p=p0;for(let t=0;t<30;t++){const c=[p0[0]+rnd(-2.8,2.8),p0[1]+rnd(-2.8,2.8)];if(inLake(c[0],c[1])&&Math.hypot(c[0]-FORT.s,c[1]-FORT.w)>6.5){p=c;break}}
    const j=makeJelly('primal',0,zoneBias(randGene(),z),p[0],p[1]);setLeaf(j,16);j.E=rnd(0.76,0.96);j.age=rnd(45,120);j.life=rnd(240,330);j.nodes=12;j.empty=2;j.gen=2;JEL.push(j)}}

// ---- 一格時間 ----
let PRIN=0;
/* 2026-12-22：同一步拆成前後兩半，展場把兩半分在相鄰兩格算（族群 300 隻時一步約 10 ms，擠在一格會掉幀）；stepWorld 照原順序連著算，結果相同 */
function stepWorld(dt){stepA(dt);stepB(dt)}
function stepA(dt){T+=dt;stepPlankton(dt);PRIN=0;for(const j of JEL)if(j.st==='primal')PRIN++;
  for(const j of JEL)if(j.st==='dead')j.deadT-=dt;else if(j.king)moveKing(j,dt);else if(!j.me)moveJelly(j,dt)
  crown();guards();feed(dt)}
function stepB(dt){separate(dt);
  for(const j of JEL)live(j,dt);
  meet(dt);
  if(JEL.some(j=>j.st==='dead'&&j.deadT<=0))JEL=JEL.filter(j=>!(j.st==='dead'&&j.deadT<=0))}

// ---- 群體行為：看得到別隻的光才有反應（圖鑑：掠食者與獵物＋轉向行為 Seek / Flee） ----
//   有葉片：能吃的最近一隻 → 追；不然找原初感染；能融合就往同階靠攏　　葉少的：看到能吃自己的 → 逃　　零葉體：找有葉片的要一片葉
//   護衛（國王的四葉）：繞著堡壘巡，有外來的、葉片比牠少的就追
// 光語言（2026-11-29）：遠處看不到身體，只看得到光。看到的階層＝牠最近一句身分句的拍數（大的可以往下裝，小的裝不了大的）；
//   沒說過話、熄光、零葉體（不發光）在遠處看不到；SEEBODY（約 1.9 km）以內，自己的光照得到身體，才看得到真正的葉片。原初水母有微弱的光，遠處仍看得到。
function seenN(j,b,d){if(d<=PAR.SEEBODY)return b.st==='leaf'?b.n:0;if(b.st==='primal')return 0;if(b.st!=='leaf'||b.dark)return -1;return b.sig&&T-b.sig.t<PAR.SIGMEM?b.sig.L:-1}
// 2026-12-02：原初少於目標量一半時，有葉片的只感染 3 km 內碰巧遇到的；原初多時才會從 12 km 外專程去追（感染跟著密度走，兩邊都不會滅絕）
// 2026-12-02（persona.js 的性格）：敏感退縮型 ps==='timid' 在 6 km 外就逃；護衛對闖進堡壘的玩家先警告 5 秒（fortT）才追
function look(j){j.tgt=null;j.flee=false;if(j.st==='shell'||j.king||j.me)return;let best=null,bs=-1;
  for(const b of JEL){if(b===j||b.st==='dead'||b.st==='shell')continue;const ds=b.s-j.s,dw=b.w-j.w;if(Math.abs(ds)>PAR.SEE||Math.abs(dw)>PAR.SEE)continue;const d=Math.hypot(ds,dw);if(d>PAR.SEE)continue;
    if(b.safe)continue;   // 玩家等級 1：劇本 stage 1「等級低、不會被吃」
    const pn=seenN(j,b,d);if(pn<0)continue;
    if(b.me){if(typeof huLOS==='function'&&huLOS(j,b)){j._blockMe=T;continue}j._seeMe={t:T,p:[b.s,b.w]}}   /* 2026-12-02 掩體：隔著湖岸、湖底的坡或冰就看不到你（hunt.js） */
    let v=-1,fl=false;
    if(j.st==='leaf'){
      if(b.st==='leaf'&&pn>j.n&&d<(j.ps==='timid'?6:3.5)&&Math.abs(b.z-j.z)<2500&&!(b.king&&(j.guard||j.fac==='royal'))){v=20-d;fl=true}   // 自己的國王不吃自己人，護衛和保皇黨不躲牠
      else if(b.st==='leaf'&&pn<j.n&&j.empty>=needEmpty(j,b)&&j.E>0.2&&(j.guard||j.bold>0.12||j.E<0.5)&&!(j.guard&&b.fac==='royal')&&!(j.guard&&b.me&&(b.fortT||0)<5))v=10-d*(j.guard?0.2:0.6);
      else if(j.guard)v=-1;
      else if(b.st==='primal'&&d<(PRIN<PAR.PRI_K*0.5?3:PAR.SEE)&&j.infCd<3&&j.E>PAR.INF_E+0.25*(1-j.act))v=(b.st==='primal'?8:3)-d*0.6;
      else if(pn===j.n&&canFuse(j)&&b.st==='leaf'&&b.E>PAR.FUSE_E*0.8&&!b.guard)v=(j.n===4?11:6)-d*0.35}
    else if(j.st==='zero'&&b.st==='leaf'&&(b.n===16||b.fac==='repub'))v=8-d*0.5;   /* 2026-12-02：零葉去找十六葉圍攻，或找不會掙開的共和黨（zero.js） */
    else if(j.st==='primal'&&b.st==='primal'&&j.birthCd<=0&&b.birthCd<=0){const sp=Math.max(0.15,Math.min(1,PRIN/PAR.PRI_K)),mt=sp<0.5?0.52:0.74;if(j.E>mt&&b.E>mt*0.85)v=7-d*0.4}   /* 2026-12-02 agy：原絲水母有性生殖，兩隻都蓄滿能量時互相靠攏交配 */
    if(v>bs){bs=v;best=b;j.flee=fl}}
  j.tgt=best}
// 群集（圖鑑：Boids，Reynolds 1987）：沒有特別目標的時候，跟著附近的同伴
//   聚合＝往同伴的中心靠　對齊＝轉向大家的平均方向　分離＝太近就離開一點　有葉片的跟同派系的，原初跟原初
function flock(j){j.fk=null;if(j.st!=='leaf'&&j.st!=='primal'||j.king||j.guard||j.me)return;let n=0,cs=0,cw=0,cz=0,hx=0,hy=0,px=0,py=0;
  for(const b of JEL){if(b===j||b.st!==j.st||b.king||b.guard||(j.st==='leaf'&&b.fac!==j.fac))continue;const ds=b.s-j.s,dw=b.w-j.w;if(Math.abs(ds)>PAR.FLOCK||Math.abs(dw)>PAR.FLOCK)continue;const d=Math.hypot(ds,dw);if(d>PAR.FLOCK||d<1e-6)continue;
    n++;cs+=ds;cw+=dw;cz+=b.z;hx+=Math.cos(b.th);hy+=Math.sin(b.th);if(d<PAR.GAP){px-=ds/d*(1-d/PAR.GAP);py-=dw/d*(1-d/PAR.GAP)}}
  if(!n)return;const d=Math.hypot(cs/n,cw/n)||1,co=Math.min(1,Math.max(0,(d-0.6)/2)),al=Math.hypot(hx,hy)||1;
  const x=co*1.2*cs/n/d+0.7*hx/al+2.4*px,y=co*1.2*cw/n/d+0.7*hy/al+2.4*py;j.fk={a:Math.atan2(y,x),w:Math.min(1,Math.hypot(x,y)),z:cz/n,n}}
// ---- 每隻自己的目的 ----
// 個性（出生時隨機，不遺傳）：soc 愛不愛群、bold 膽子、cur 好奇、act 好動。同樣的處境，不同個性會挑不同的事做。
// 每個目的做 8～35 秒，做到或時間到就再挑一次；有獵物、掠食者、原初、同階可融合時，那些優先。
//   eat 去找食物多的地方　flock 跟著同伴　alone 離開同伴獨處　roam 往遠處巡遊　dive 下潛到湖底附近再回來　rise 到冰底下　rest 停下來漂　peek 去看閃光的地方
const GOALS=['eat','flock','alone','roam','dive','rise','rest','peek'];
function spot(j,a,b){for(let t=0;t<14;t++){const x=Math.random()*6.283,d=rnd(a,b),s=j.s+Math.cos(x)*d,w=j.w+Math.sin(x)*d;if(inLake(s,w)&&(Math.random()<0.3||j.fac==='copy'||zoneQ(s,w)===j.home))return [s,w]}return null}
function pickGoal(j){if(j.st==='leaf'&&j.n>=4&&!j.guard&&!j.king){if(j.disguise&&Math.random()<0.35)j.disguise=0;else if(!j.disguise&&j.bold>0.6&&Math.random()<0.25)j.disguise=j.n===16&&Math.random()<0.5?4:1}
  const u=x=>x+Math.random()*0.35,c=[['eat',u((1-j.E)*1.5)],['flock',u(j.soc*0.75)],['alone',u((1-j.soc)*0.6)-(j.fk?0:0.5)],['roam',u(j.cur*1.05*j.E)],['dive',u((0.35+j.cur*j.bold)*0.85*j.E)],['rise',u((1-j.bold)*0.4)],['rest',u((1-j.act)*0.95)-(j.E<0.3?0.5:0)]];
  c.sort((a,b)=>b[1]-a[1]);const k=c[0][0],g={k,p:null,z:j.z0,t:rnd(8,35)};
  if(k==='eat'){let bv=-1;for(let t=0;t<12;t++){const p=spot(j,0.5,11);if(!p)continue;const v=plkAt(p[0],p[1])-0.02*Math.hypot(p[0]-j.s,p[1]-j.w);if(v>bv){bv=v;g.p=p}}g.t=rnd(14,30)}
  else if(k==='roam'){g.p=spot(j,7,24);g.t=rnd(20,45);g.z=Math.max(bedQ(j.s,j.w)+900,ZICE-600-Math.random()*3500)}
  else if(k==='alone'&&j.fk){g.p=[j.s-Math.cos(j.fk.a)*6,j.w-Math.sin(j.fk.a)*6]}
  else if(k==='dive'){g.z=Math.max(bedQ(j.s,j.w)+900,j.z-rnd(2500,9000));g.t=rnd(18,40)}
  else if(k==='rise')g.z=ZICE-600;
  else if(k==='rest')g.t=rnd(5,16);
  j.goal=g}
function steer(j,dt){j.gT-=dt;if(j.goal){j.goal.t-=dt;const g=j.goal;if(g.t<=0||(g.p&&Math.hypot(g.p[0]-j.s,g.p[1]-j.w)<0.7)||(g.k==='dive'&&Math.abs(g.z-j.z)<150)||(g.k==='eat'&&j.E>0.93)){j.goal=null;j.gT=rnd(0.5,4)}}
  if(!j.goal&&j.gT<=0&&!j.guard)pickGoal(j);
  j.tT-=dt;if(j.tT<=0){j.tT=0.5;look(j);flock(j)}
  let zt=j.z0,g=null;
  if(j.guard&&KING&&KING.n===4&&j.E>0.3){j.tgt=null;zt=fortZ();g=[FORT.s,FORT.w];j.hungry=false}
  else{if(j.guard){if(j.E<0.45)j.hungry=true;else if(j.E>0.85)j.hungry=false}
  if(j.guard&&j.hungry){const r=Math.hypot(j.s-FORT.s,j.w-FORT.w);j.tgt=null;zt=ZICE-1200;if(r>22)g=[FORT.s,FORT.w]}   // 餓了就到上面的水層覓食，吃飽再回來
  else if(j.guard){zt=GZ0;const b=j.tgt;if(!b||Math.hypot(b.s-FORT.s,b.w-FORT.w)>FORT.R*0.5){j.tgt=null;g=postAt(guardIdx(j),0.7)}}}   // 平常站在自己的崗位；外來的游到 4.5 km 內才出去追
  if(j.alarm>0)j.alarm-=dt;if(j.alarmCd>0)j.alarmCd-=dt;
  if(j.dark){j.darkT-=dt;j.E=Math.max(0,j.E-0.02*dt);if(j.darkT<=0||j.E<0.1)j.dark=false}
  if(j.tgt&&j.flee&&j.st==='leaf'){const b=j.tgt,d=Math.hypot(b.s-j.s,b.w-j.w);
    // 防盜鈴：被追近了就猛閃，耗能量，把附近比追兵更大的引過來
    if(d<2.2&&(j.alarmCd||0)<=0&&j.E>0.15&&j.bold>0.3){j.alarm=3;j.alarmCd=20;j.E-=0.04;EV.alarm=(EV.alarm||0)+1;for(const o of JEL)if(o!==j&&o!==b&&o.st==='leaf'&&!o.me&&!o.guard&&!o.king&&o.n>b.n&&o.E>0.3&&Math.hypot(o.s-j.s,o.w-j.w)<10)o.goal={k:'peek',p:[j.s,j.w],z:j.z,t:rnd(6,12)}}
    // 熄光：膽小的直接把光壓掉，遠處就看不到牠
    else if(!j.dark&&j.bold<0.35&&j.E>0.35&&d>1&&Math.random()<dt*0.5){j.dark=true;j.darkT=rnd(5,12);EV.dark=(EV.dark||0)+1}}
  if(j.tgt){const b=j.tgt;if(b.st==='dead')j.tgt=null;else{g=j.flee?[2*j.s-b.s,2*j.w-b.w]:[b.s,b.w];zt=j.flee?j.z+(j.z>=b.z?600:-600):b.z}}
  if(j.guard){if(!g&&Math.hypot(j.s-FORT.s,j.w-FORT.w)<TOWER_R)g=postAt(guardIdx(j),2.05);const v=g&&viaWindow(j,g);if(v){g=v.g;zt=v.z}
    const p=postAt(guardIdx(j),0.7);if(!j.tgt&&!j.hungry&&!(KING&&KING.n===4)&&Math.hypot(j.s-p[0],j.w-p[1])<0.35){j.v*=Math.exp(-dt*10);g=null;const k=Math.min(1,dt*0.8);j.s+=(p[0]-j.s)*k;j.w+=(p[1]-j.w)*k;const a=GA[guardIdx(j)%4];let d=Math.atan2(Math.cos(a),-Math.sin(a))-j.th;d=Math.atan2(Math.sin(d),Math.cos(d));j.th+=d*Math.min(1,1.5*dt)}}   // 到崗位就停下，轉向窗外
  const G=j.goal;
  if(!g&&!j.tgt&&G&&!j.guard&&j.st!=='zero'){zt=G.z;if(G.p)g=G.p}
  /* 生物力學轉向：水母靠不對稱傘緣收縮轉彎，收縮與滑行轉換時轉向力矩最自然，並以水中旋轉阻尼平滑角速度（j.om） */
  const turnP=0.45+1.05*Math.max(0,j._c||0);let torq=0;
  if(!g&&j.fk&&j.E>0.38&&G&&G.k==='flock'){let d=j.fk.a-j.th;d=Math.atan2(Math.sin(d),Math.cos(d));torq+=d*0.95*j.fk.w*turnP;zt=j.z0*0.35+j.fk.z*0.65}   // 太餓就不管群，先找吃的
  if(g){let d=Math.atan2(g[1]-j.w,g[0]-j.s)-j.th;d=Math.atan2(Math.sin(d),Math.cos(d));torq+=d*2.45*turnP}
  j.om=((j.om||0)+torq*dt*4.5)*Math.exp(-dt*4.2);j.th+=j.om*dt;
  /* 垂直運動耦合脈動推力與微負浮力：收縮與停止渦環時帶動上下推力，休息滑行時緩緩受重力微沉 */
  const zPulse=0.52+0.88*(j._thr||0),restZ=G&&G.k==='rest'&&!j.tgt;
  const zv=(restZ?-14:Math.max(-1,Math.min(1,(zt-j.z)/320))*(j.tgt||G&&(G.k==='dive'||G.k==='rise')?PAR.SEEZ:g?155:72)*zPulse);
  j.vz+=(zv-j.vz)*Math.min(1,dt*1.65);j.z+=j.vz*dt;j.z=Math.min(ZICE-560,Math.max(bedQ(j.s,j.w)+700,j.z))}
const FZ0=bedZ(FORT.s,FORT.w)+6300;   // 國王那一格的高度
function fortZ(){return FZ0}
// 護衛的崗位：塔裡國王那一格下面一層（兵房），四個大窗各站一隻，面向窗外。塔半徑約 1.45 km（約 2300 單位，表面起伏）。
//   角度用畫面的方位（x 往東、y 往北）：3π/2（往南，朝湖的長軸）是正門那一面。崗位離中心 0.7 km，窗外的點 2.05 km。
const GZ0=bedZ(FORT.s,FORT.w)+5130,GA=[4.712,6.283,7.854,9.425],TOWER_R=1.45;
function postAt(k,r){const a=GA[k%4];return [FORT.s-Math.sin(a)*r,FORT.w+Math.cos(a)*r]}
function guardIdx(j){let i=0;for(const g of JEL){if(g===j)return i;if(g.guard)i++}return 0}
// 塔牆只能從自己那扇窗進出：要穿過牆時先到窗外那一點，再從窗口直直進去或出來
function viaWindow(j,g){const k=guardIdx(j),rj=Math.hypot(j.s-FORT.s,j.w-FORT.w),rg=Math.hypot(g[0]-FORT.s,g[1]-FORT.w),inJ=rj<TOWER_R+0.15,inG=rg<TOWER_R;
  if(inJ===inG)return null;const ou=postAt(k,2.05);if(inJ)return {g:ou,z:GZ0};if(Math.hypot(j.s-ou[0],j.w-ou[1])>0.35)return {g:ou,z:GZ0};return {g:postAt(k,0.7),z:GZ0}}
/* 非對稱水母傘收縮曲線（與 M3 sketch.js pulse 一致：前擴張吸氣 → 快速收縮劃水 → 短停頓 → 緩慢彈性回張） */
function bioPulse(u){u=((u%1)+1)%1;const uc=0.34;
  if(u<uc){const x=u/uc,s1=Math.sin(Math.PI*Math.min(1,x/0.40)),t=Math.max(0,Math.min(1,(x-0.22)/0.78));return t*t*t*(t*(6*t-15)+10)-0.07*s1*s1}
  const x=(u-uc)/(1-uc),h=Math.sin(Math.PI*Math.min(1,x/0.16));
  return Math.pow(1-x,2.6)*(1+2.6*x)+0.05*h*h-0.10*Math.pow(Math.sin(Math.PI*Math.min(1,x*1.25)),2)*(1-x)}
function moveJelly(j,dt){const sp=j.g.speed,f0=plkAt(j.s,j.w),drift=j.st==='shell';
  if(!drift){
    /* 生物力學兩段推進：收縮期（0.08–0.34）噴射主推力＋回張期（0.36–0.70）停止渦環被動能量回收（Gemmell 2013 PNAS） */
    const rest=j.goal&&j.goal.k==='rest'&&!j.tgt,asp=j.g.aspect||1;
    const prevPh=j.ph,cPrev=bioPulse(prevPh);
    j.wait-=dt;
    let dph=0;
    const aspFreq=Math.max(0.84,Math.min(1.18,1+0.26*(asp-1)));   /* 窄高噴射傘頻率稍快，寬扁划槳傘較舒緩 */
    const rateEff=j.rate*(j.tgt?1.35:1)*Math.sqrt(sp)/Math.sqrt(j.k)*aspFreq;
    if(j.wait<=0&&!rest){
      dph=dt*rateEff;j.ph+=dph;
      if(j.ph>=1){j.ph-=1;j.kick=j.tgt?rnd(0.92,1.24):rnd(0.58,1.36);if(!j.tgt&&Math.random()<0.16*(1.3-j.act))j.wait=rnd(1.2,4.6)}
    }else if(j.ph<0.74){
      /* 休息前先把正在進行的收縮／回張完成，不會僵在半縮狀態 */
      dph=dt*rateEff*0.75;j.ph=Math.min(0.96,j.ph+dph);
    }else j.ph=Math.min(0.98,j.ph+dt*0.12);
    const cNow=bioPulse(j.ph);j._c=cNow;
    const imp=(j.kick||1)*PAR.KICK*sp/Math.sqrt(j.k)*(1-0.5*f0)*(j.tgt?1.25:1)*swimG(j.g);
    const recFrac=Math.max(0.24,Math.min(0.36,0.30+0.08*(1-asp)));   /* 寬傘划槳型的停止渦環回收比例較高 */
    let thr=0;
    if(dph>0){
      const dc=j.ph>=prevPh?cNow-cPrev:cNow-bioPulse(0);
      if(dc>0){const dv=(1-recFrac)*imp*(dc/1.07);j.v+=dv;thr+=dc/Math.max(dt,0.01)*0.42}
      if(j.ph>0.36&&j.ph<0.70){const wR=Math.sin(Math.PI*(j.ph-0.36)/0.34);j.v+=recFrac*imp*1.5708*wR*(dph/0.34);thr+=0.48*wR}
    }
    j._thr=(j._thr||0)+(Math.min(1.5,thr)-(j._thr||0))*Math.min(1,dt*8);
    const L=3,a1=j.th+0.5,a2=j.th-0.5;
    const foodT=(plkAt(j.s+Math.cos(a1)*L,j.w+Math.sin(a1)*L)-plkAt(j.s+Math.cos(a2)*L,j.w+Math.sin(a2)*L))*3;
    j.om=(j.om||0)+(foodT*dt*2.4+gauss()*j.restless*(0.24+0.62*f0)*Math.sqrt(dt));
    // 前方是湖岸：比較左右哪一側離岸遠，轉過去
    const ah=2.5;if(!(j.guard&&Math.hypot(j.s-FORT.s,j.w-FORT.w)<4.5)&&!inLake(j.s+Math.cos(j.th)*ah,j.w+Math.sin(j.th)*ah)){let best=0;
      for(const d of [0.6,-0.6,1.2,-1.2,1.9,-1.9,2.6,-2.6])if(inLake(j.s+Math.cos(j.th+d)*ah,j.w+Math.sin(j.th+d)*ah)){best=d;break}
      j.th+=Math.sign(best||1)*3.2*dt}
    // 離開自己的區就游回去（copycat、零葉體例外，會四處走）
    if(!j.tgt&&!j.guard&&!(j.goal&&j.goal.p)&&j.fac!=='copy'&&j.st!=='zero'&&zoneQ(j.s,j.w)!==j.home){let d=Math.atan2(j.homeW-j.w,j.homeS-j.s)-j.th;d=Math.atan2(Math.sin(d),Math.cos(d));j.th+=d*1.6*dt}
  }
  if(!drift)steer(j,dt);else j.z=Math.max(bedQ(j.s,j.w)+700,j.z-12*dt);
  /* 水體阻力（二次壓差阻力＋低速黏滯底噪）：爆衝時阻力大、滑行時柔順綿長 */
  const dragK=0.76+1.05*Math.abs(j.v)/Math.max(0.5,j.k*(j.g.size||1));
  j.v*=Math.exp(-dt*dragK);
  const u=flowAt(j.s,j.w,T),ds=(Math.cos(j.th)*j.v+u[0])*dt,dw=(Math.sin(j.th)*j.v+u[1])*dt;
  if(inLake(j.s+ds,j.w+dw)){j.s+=ds;j.w+=dw}else{j.v*=0.35;let d=Math.atan2(-j.w,125-j.s)-j.th;d=Math.atan2(Math.sin(d),Math.cos(d));j.th+=d*0.45+gauss()*0.25}   // 貼到岸就柔順朝湖心轉
  if(typeof cvCollideNPC==='function')cvCollideNPC(j);   /* 2026-12-02 agy：湖中立體岩柱／垂冰／窄縫碰撞（cover.js） */
  j.trT-=dt;if(j.trT<=0){j.trT=0.2;j.trail.push([j.s,j.w]);if(j.trail.length>18)j.trail.shift()}
  // 發光：只有有葉片的會閃，看到附近同伴閃就回應
  j.fl*=Math.exp(-dt/0.6);if(j.st!=='leaf')return;j.cool-=dt;j.next-=dt;
  if(j.reply>=0){j.reply-=dt;if(j.reply<0&&!j.dark){j.reply=-1;j.fl=1;j.sig={L:j.disguise||j.n,t:T};j.cool=5;j.next=Math.max(j.next,8)}}
  else if(j.next<=0&&!j.dark){j.next=rnd(12,37);j.fl=1;j.sig={L:j.disguise||j.n,t:T};j.cool=5;for(const o of JEL)if(o!==j&&o.st==='leaf'&&o.cool<=0&&o.reply<0&&Math.hypot(o.s-j.s,o.w-j.w)<10){o.reply=rnd(0.6,1.6);if(!o.guard&&!o.king&&!o.me&&Math.random()<0.35*o.bold)o.goal={k:'peek',p:[j.s,j.w],z:j.z,t:rnd(8,16)}}}}

// ---- 王位：王子繼位 ----
// 王子＝國王的四葉子代：四隻四葉融合成十六葉國王時，生下的四隻四葉就是王子，平常當護衛。
// 國王死了，離得最近的王子進國王那一格；牠是四葉，要等另外三隻王子（或保皇黨四葉）回來融合，才升成十六葉，同時生下下一代王子。沒有王子時，才由保皇黨的十六葉接位。
let HUB=null,KING=null,STORE=1.5;   // STORE＝糧倉：國王吃飽後多出來的食物，分給國王與護衛
function crown(){if(KING&&(KING.st!=='leaf'||KING.n<4||!JEL.includes(KING))){KING.king=false;KING=null}
  if(KING)return;const near=f=>{let b=null,bd=1e9;for(const j of JEL)if(!j.me&&j.st==='leaf'&&j.fac==='royal'&&f(j)){const d=Math.hypot(j.s-FORT.s,j.w-FORT.w);if(d<bd){bd=d;b=j}}return b};
  const b=near(j=>j.prince&&j.n===16)||near(j=>j.prince&&j.n===4)||near(j=>j.n===16);
  if(b){KING=b;b.king=true;b.guard=false;b.home=1;b.homeS=FORT.s;b.homeW=FORT.w;EV.crown=(EV.crown||0)+1}}
// 護衛：王子都是護衛；王子不到兩隻時，由附近的保皇黨四葉補到兩隻
function guards(){for(const g of JEL)if(g.guard&&(g.me||g.king||g.st!=='leaf'||g.n!==4)){g.guard=false}
  for(const g of JEL)if(g.prince&&!g.guard&&!g.me&&!g.king&&g.st==='leaf'&&g.n===4)g.guard=true;
  if(!KING)return;let n=0;for(const g of JEL)if(g.guard)n++;const want=KING.n===4?3:2;
  if(n<want){const c=JEL.filter(j=>!j.me&&!j.king&&!j.guard&&j.st==='leaf'&&j.n===4&&j.fac==='royal'&&Math.hypot(j.s-FORT.s,j.w-FORT.w)<40).sort((a,b)=>Math.hypot(a.s-FORT.s,a.w-FORT.w)-Math.hypot(b.s-FORT.s,b.w-FORT.w))[0];if(c){c.guard=true;c.home=1}}}
const FCELL=[];for(let i=0;i<PLK.NS;i++)for(let j=0;j<PLK.NW;j++){const s=PLK.S0+(i+0.5)*PLK.G,w=PLK.W0+(j+0.5)*PLK.G;if(PLK.cap[i*PLK.NW+j]>0&&Math.hypot(s-FORT.s,w-FORT.w)<FORT.R)FCELL.push(i*PLK.NW+j)}
function feed(dt){if(!KING)return;
  if(STORE<4)for(const k of FCELL){const x=PLK.v[k]*0.006*dt;PLK.v[k]-=x;STORE+=x*PAR.GAIN}   // 控制那區的食物：堡壘範圍內的浮游生物，每秒有一小份進糧倉
  if(KING.E<0.8&&STORE>0){const x=Math.min(STORE,0.06*dt);STORE-=x;KING.E+=x}   // 國王先吃
  for(const j of JEL)if(j.guard&&STORE>0.15&&KING.E>0.5&&j.E<0.75&&Math.hypot(j.s-FORT.s,j.w-FORT.w)<6&&Math.abs(j.z-fortZ())<2500){const x=Math.min(STORE,0.03*dt);STORE-=x;j.E+=x}}
function moveKing(j,dt){j.z+=(fortZ()-j.z)*Math.min(1,dt*0.25);const ds=FORT.s-j.s,dw=FORT.w-j.w,d=Math.hypot(ds,dw);j.ph=(j.ph+dt*j.rate*0.5)%1;if(d>0.02){const v=Math.min(d/dt,d>1?0.6:d*0.6);j.th=j.th;let ns=j.s+ds/d*v*dt,nw=j.w+dw/d*v*dt;if(!inLake(ns,nw)){ns=j.s+Math.sign(ds)*v*dt*0.4;nw=j.w-Math.sign(j.w-1e-6)*v*dt}if(inLake(ns,nw)){j.s=ns;j.w=nw}else j.w*=1-0.5*dt;   // 直線會撞岸就先往湖心靠
    if(d>1)j.th=Math.atan2(dw,ds)}
  j.fl*=Math.exp(-dt/0.6);j.next-=dt;if(j.next<=0){j.next=rnd(14,26);j.fl=1;for(const o of JEL)if(o!==j&&o.st==='leaf'&&!o.king&&o.reply<0&&Math.hypot(o.s-j.s,o.w-j.w)<FORT.R)o.reply=rnd(0.5,1.5)}
  /* 2026-12-02 agy：保皇黨國王強迫同派融合（交接檔「融合」已定規則） */
  if(j.n===16){j.ordCd=(j.ordCd==null?rnd(25,45):j.ordCd)-dt;if(j.ordCd<=0){j.ordCd=rnd(38,58);
    for(const tier of [4,1]){const cands=JEL.filter(o=>o!==j&&o.st==='leaf'&&o.fac==='royal'&&o.n===tier&&!o.king&&!o.guard&&o.E>0.5&&o.age>PAR.FUSE_AGE&&o.fuseCd<=0&&Math.hypot(o.s-FORT.s,o.w-FORT.w)<22).sort((a,b)=>Math.hypot(a.s-FORT.s,a.w-FORT.w)-Math.hypot(b.s-FORT.s,b.w-FORT.w));
      if(cands.length>=4){const rp=[FORT.s+4.5,FORT.w],rz=fortZ()-400;let hitMe=false;
        for(const o of cands.slice(0,4)){if(o.me)hitMe=true;else o.goal={k:'peek',p:rp,z:rz,t:32}}
        j.fl=1;EV.order=(EV.order||0)+1;
        if(hitMe&&typeof say==='function')say('國王下令保皇黨在堡壘外集結融合');
        break}}}}}
function separate(dt){const N=JEL.length;for(let i=0;i<N;i++){const a=JEL[i];if(a.st==='dead')continue;for(let k=i+1;k<N;k++){const b=JEL[k];if(b.st==='dead')continue;
  if(Math.abs(a.z-b.z)>1500||(a.king&&b.guard)||(b.king&&a.guard))continue;const ds=a.s-b.s,dw=a.w-b.w,mn=0.18*(a.k*a.g.size+b.k*b.g.size);if(Math.abs(ds)>mn||Math.abs(dw)>mn)continue;const d=Math.hypot(ds,dw);
  if(d<mn&&d>1e-6){const p=(mn-d)/d*0.5*Math.min(1,dt*3);if(!a.me&&!a.king&&inLake(a.s+ds*p,a.w+dw*p)){a.s+=ds*p;a.w+=dw*p}if(!b.me&&!b.king&&inLake(b.s-ds*p,b.w-dw*p)){b.s-=ds*p;b.w-=dw*p}}}}}

// 單獨一隻：吃浮游生物、消耗、長空八面體、老死、餓死、失格、原初生殖
function live(j,dt){if(j.st==='dead')return;j.age+=dt;
  if(j.st!=='primal'){j.life-=dt;if(j.life<=0){if(j.st==='leaf'&&j.n>1)splitOld(j);else if(j.st==='leaf'&&j.n===1)j.deadLeaf=true;kill(j,'old');if(j.deadLeaf)j.deadT=45;return}}
  if(j.st==='shell')return;
  j.infCd-=dt;j.eatCd-=dt;j.fuseCd-=dt;j.birthCd-=dt;
  const k=plkK(j.s,j.w),m=PAR.NEUTRAL?1:j.g.size,sv=PAR.NEUTRAL?1:j.g.speed;let got=0;
  if(k>=0&&j.E<1){got=Math.min(PLK.v[k],PAR.GRAZE*PLK.v[k]*m*m*j.k*feedG(j.g)*dt);PLK.v[k]-=got;if(KING&&j!==KING&&!j.guard&&Math.hypot(j.s-FORT.s,j.w-FORT.w)<FORT.R){const x=got*FORT.TAX;got-=x;const e=x*PAR.GAIN,k=Math.min(e,Math.max(0,0.95-KING.E));KING.E+=k;STORE=Math.min(4,STORE+e-k)}}
  j.inR=(j.inR||0)+(got*PAR.GAIN*(j.st==='zero'?0.3:1)/dt-(j.inR||0))*Math.min(1,dt*1.5);   // 每秒從浮游生物得到多少、消耗多少（給介面看）
  j.outR=j.st==='zero'?1/PAR.ZERO_T:j.k*(PAR.MAINT*Math.pow(m,2.25)+PAR.SWIM*sv*sv)*(j.st==='primal'?0.5:1)*(0.92+0.08*(j.g.tent||1));   /* 長觸手維持成本高一點； 2026-12-02：原初沒被寄生，代謝負擔輕一半（交接檔：寄生物讓身體代謝負擔變重） */
  if(j.st==='zero'){j.E=Math.min(1,j.E+got*PAR.GAIN*0.3-dt/PAR.ZERO_T);if(j.E<=0){j.st='shell';j.E=0;EV.shell=(EV.shell||0)+1}return}
  j.E=Math.min(1,j.E+got*PAR.GAIN-dt*j.outR);
  if(j.E<=0){kill(j,'starve');return}
  if(j.st==='leaf'&&j.E>PAR.OCT_E){j.grow+=dt/PAR.OCT_T;if(j.grow>=1){j.grow=0;j.empty++;j.E-=PAR.OCT_COST}}
  // 密度依賴（2026-12-02）：原初越少，有性生殖冷卻越短（交接檔第 1872、1893 行否決單隻出芽，改於 meet() 兩隻原絲交配生殖）
  const sparse=Math.max(0.15,Math.min(1,PRIN/PAR.PRI_K));
  if(j.st==='primal'&&j.birthCd>PAR.PRI_T*sparse*1.2)j.birthCd=PAR.PRI_T*sparse*1.2}

// 老死（交接檔 11-19「老死怎麼處理」，2026-12-02 補進程式）：有葉的身體老死時，分裂成和葉片數一樣多的一葉，
//   每片葉帶著自己的段各成一隻（節數不變），中心組織沉到湖底。四葉分 4 隻、十六葉分 16 隻；一葉分不開，整隻沉下去。
function splitOld(j){for(let i=0;i<j.n&&JEL.length<PAR.MAXPOP;i++){const a=i*6.283/j.n,c=makeJelly('leaf',1,childGene(j.g,j.g),j.s+Math.cos(a)*0.4,j.w+Math.sin(a)*0.4);if(!inLake(c.s,c.w)){c.s=j.s;c.w=j.w}
  setLeaf(c,1);c.fac=j.fac;c.nodes=j.nodes;c.z=j.z;c.E=0.5;c.gen=j.gen+1;c.home=j.home;c.homeS=j.homeS;c.homeW=j.homeW;c.fuseCd=PAR.FUSE_CD;c.fl=1;JEL.push(c);EV.split=(EV.split||0)+1}}
// 兩隻以上碰到：感染、零葉體拿回葉片、吃、融合
function touchD(a,b){return PAR.TOUCH*(a.k*a.g.size+b.k*b.g.size)}
function segs(j){return 4*j.n*j.nodes}
function needEmpty(h,p){return Math.ceil(segs(p)/(4*h.n))}
function meet(dt){const N=JEL.length;
  for(let i=0;i<N;i++){const a=JEL[i];if(a.st!=='leaf'||a.me)continue;
    for(let k=0;k<N;k++){if(k===i)continue;const b=JEL[k];if(b.st==='dead'||b.st==='shell')continue;
      const D=touchD(a,b)*(a.king?0.5:1),ds=a.s-b.s,dw=a.w-b.w;if(Math.abs(ds)>D||Math.abs(dw)>D||Math.abs(a.z-b.z)>PAR.TOUCHZ||Math.hypot(ds,dw)>D)continue;
      if(b.st==='primal'||b.st==='zero'){   // 感染＝複製：來源扣能量，葉片不變；0 變 1 葉
        if(canInfect(a,b)&&!(b.me&&b.st==='zero')&&Math.random()<(b.st==='zero'?PAR.REGAIN_P:PAR.INF_P*Math.min(1,Math.pow(PRIN/PAR.PRI_K,2)))*dt)infect(a,b)}   /* 2026-12-02：傳染跟著密度走，原初越少越難傳到（族群才不會被感染光） */   /* 2026-12-02：玩家零葉只能靠圍攻拿回葉片（zero.js） */
      else if(canEat(a,b)&&!(a.king&&(b.prince||b.guard)))eat(a,b)}}
  // 融合：四隻同階、能量夠、聚在一起
  for(let i=0;i<N;i++){const a=JEL[i];if(a.me||!canFuse(a))continue;const grp=[a];
    for(let k=0;k<N&&grp.length<4;k++){const b=JEL[k];if(b===a||b.me||b.n!==a.n||!canFuse(b))continue;if(Math.abs(a.z-b.z)<1800&&Math.hypot(a.s-b.s,a.w-b.w)<touchD(a,b)*PAR.FUSE_R)grp.push(b)}
    if(grp.length===4)fuse(grp)}
  /* 2026-12-02 agy：原絲水母有性生殖（兩隻交配、雙親基因重組，取代單隻出芽；交接檔第 1872、1893 行） */
  const sp=Math.max(0.15,Math.min(1,PRIN/PAR.PRI_K)),mThr=sp<0.5?0.52:0.74;
  for(let i=0;i<N;i++){const a=JEL[i];if(a.st!=='primal'||a.birthCd>0||a.E<=mThr||JEL.length>=PAR.MAXPOP)continue;
    for(let k=i+1;k<N;k++){const b=JEL[k];if(b.st!=='primal'||b.birthCd>0||b.E<=mThr*0.85)continue;
      const D=touchD(a,b)*6.5;if(Math.abs(a.s-b.s)>D||Math.abs(a.w-b.w)>D||Math.abs(a.z-b.z)>2000||Math.hypot(a.s-b.s,a.w-b.w)>D)continue;
      const cd=PAR.PRI_T*rnd(0.8,1.2)*sp;a.birthCd=cd;b.birthCd=cd;a.E*=0.68;b.E*=0.68;
      const ms=(a.s+b.s)*0.5,mw=(a.w+b.w)*0.5,mz=(a.z+b.z)*0.5,gen=Math.max(a.gen,b.gen)+1;
      for(let m=0;m<2&&JEL.length<PAR.MAXPOP;m++){const cs=ms+rnd(-0.4,0.4),cw=mw+rnd(-0.4,0.4),c=makeJelly('primal',0,childGene(a.g,b.g),inLake(cs,cw)?cs:ms,inLake(cs,cw)?cw:mw);
        c.E=0.52;c.z=c.z0=mz;c.gen=gen;c.home=a.home;c.homeS=a.homeS;c.homeW=a.homeW;JEL.push(c);EV.birth++;EV.primBirth++}
      break}}
  /* 2026-12-02 agy：空殼（失格後的原初身體）漂到湖底碰到老死一葉屍體，反射進食並重新感染長出新人格（端粒已短，壽命較短；交接檔第 1888–1892 行） */
  for(let i=0;i<N;i++){const a=JEL[i];if(a.st!=='shell'||a.me||a.life<15)continue;
    for(let k=0;k<N;k++){const b=JEL[k];if(b.st!=='dead'||!b.deadLeaf)continue;
      if(Math.abs(a.s-b.s)>3.2||Math.abs(a.w-b.w)>3.2||Math.abs(a.z-b.z)>2200||Math.hypot(a.s-b.s,a.w-b.w)>3.2)continue;
      b.deadLeaf=false;b.deadT=Math.min(b.deadT,2);
      setLeaf(a,1);a.life=Math.min(a.life,rnd(40,95));a.age=0;a.E=0.55;a.nodes=8;a.empty=0;a.fl=1;
      a.soc=Math.random();a.bold=Math.random();a.cur=Math.random();a.act=Math.random();
      EV.reinf=(EV.reinf||0)+1;break}}}
// 2026-12-02 使用者：星葉水母不會分葉給零葉。零葉拿回葉片只能圍攻十六葉（交接檔第 1165 行），所以感染只對原絲水母
function canInfect(a,b){return a.st==='leaf'&&b.st==='primal'&&a.infCd<=0&&a.E>PAR.INF_E&&!(b.st==='zero'&&T-b.lastHurt<5)}
function infect(a,b){a.infCd=PAR.INF_CD;a.E-=PAR.INF_COST;if(b.st==='primal'){EV.infect++;if(!b.fac&&a.fac&&Math.random()<(PAR.FAC_P??0.85))b.fac=a.fac}else{EV.regain++;b.E=0.5}setLeaf(b,1);   /* 2026-12-24：長出來的葉片是碰牠的那隻複製來的，所以派系跟著葉胞走；少數在新地方變了樣 */
  b.fl=1;a.fl=1}
// 葉多吃葉少：空八面體要裝得下
function canEat(a,b){return a.st==='leaf'&&b.st==='leaf'&&a.n>b.n&&a.eatCd<=0&&a.empty>=needEmpty(a,b)}
function eat(a,b){const tot=a.frac+segs(b)/(4*a.n),add=Math.min(a.empty,Math.floor(tot));a.frac=tot-Math.floor(tot);a.nodes+=add;a.empty-=add;
  a.E=Math.min(1,a.E+PAR.EAT_E);a.eatCd=PAR.EAT_CD;a.q-=1;a.fl=1;setZero(b);EV.eat++}
function fuseMates(a){return JEL.filter(b=>b!==a&&b.n===a.n&&canFuse(b)&&Math.abs(a.z-b.z)<1800&&Math.hypot(a.s-b.s,a.w-b.w)<touchD(a,b)*PAR.FUSE_R).slice(0,3)}
function canFuse(j){if(j.guard&&!(KING&&KING.n===4))return false;return j.st==='leaf'&&j.n<16&&j.E>PAR.FUSE_E&&j.age>PAR.FUSE_AGE&&j.fuseCd<=0}
function fuse(g){g.sort((x,y)=>y.E-x.E);const w=g[0],n=w.n,tot=g.reduce((s,x)=>s+x.nodes,0)/4;   // 四隻的段數合起來，換成高一階的節數
  const G=[0,1,2,3].map(()=>{const a=g[Math.floor(Math.random()*4)],b=g[Math.floor(Math.random()*4)];return childGene(a.g,b.g)}),gen=Math.max(...g.map(x=>x.gen))+1;
  const dyn=n===4&&w.fac==='royal'&&g.some(x=>x.king||x.prince);if(dyn){w.prince=true;for(const x of g)if(x.king&&x!==w){x.king=false;KING=null}}
  setLeaf(w,n*4);w.life=rnd(180,330);w.age=0;w.E=Math.max(0.2,w.E-PAR.FUSE_COST);   /* 2026-12-02：融合後是新的身體，壽命重算（和玩家同一條，使用者 12-01 定） */w.fuseCd=PAR.FUSE_CD;w.fl=1;
  const extra=Math.floor(Math.max(0,tot-w.nodes)),add=Math.min(extra,w.empty);w.nodes+=add;w.empty-=add;   // 多出來的段要有空八面體才裝得下
  for(const x of g.slice(1)){setZero(x);x.fl=1}
  for(const cg of G){if(JEL.length>=PAR.MAXPOP)break;const c=makeJelly('leaf',n,cg,w.s+rnd(-0.5,0.5),w.w+rnd(-0.5,0.5));if(!inLake(c.s,c.w)){c.s=w.s;c.w=w.w}
    c.z=w.z;c.life=rnd(180,330);c.fac=w.fac;if(dyn){c.prince=c.guard=true;c.E=0.8;c.life=rnd(290,330)}   // 王子吃得好，壽命在範圍的上緣，才接得上下一任
   c.gen=gen;c.home=w.home;c.homeS=w.homeS;c.homeW=w.homeW;c.fuseCd=PAR.FUSE_CD;JEL.push(c);EV.birth++;EV.fuseBirth++}
  EV.fuse++}

function census(){const o={primal:0,1:0,4:0,16:0,zero:0,shell:0,dead:0,n:0};for(const j of JEL){if(j.st==='leaf')o[j.n]++;else o[j.st]++;if(j.st!=='dead')o.n++}return o}

return {GOALS,FORT,fortZ,get KING(){return KING},get STORE(){return STORE},get HUB(){return HUB},PAR,PLK,GENE_RANGE,TIER_K,get JEL(){return JEL},get T(){return T},get EV(){return EV},resetWorld,stepWorld,stepA,stepB,census,makeJelly,setLeaf,randGene,randomSpot,
  touchD,needEmpty,segs,canInfect,infect,canEat,eat,canFuse,fuse,fuseMates,plkAt,flowAt}})();
