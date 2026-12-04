// ================= 跨一生記憶檔案：16 組碎片（64 段）、比對推論、跨一生結局與存檔（2026-12-03 agy） =================
// 依據：遊戲設計交接.md 第 1556–1565 行（16 組碎片資訊卡順序與查證點；完整劇本對白保留給使用者日後填寫）。
// 全域名稱皆以 AR／ar 開頭。配色一律藍白，跨一生保存在 localStorage（icecore_archive_v1）。數字皆為起點，要實測再調。
var AR_KEY='icecore_archive_v1';
// 16 組碎片（每組對應一片葉的 a/b/c/d 四段，合計 64 段；此處僅放資訊卡事實摘要，不代寫劇本對白）
var AR_FRAGS=[
  {id:1,z:'D',hint:'D 區深水湖底',txt:'路是直的',lm:{s:185,w:-2,dz:'bed'}},
  {id:2,z:'D',hint:'D 區守冰派或南盆冰底',txt:'路細、圓、等寬',lm:{s:204,w:3,dz:'ice'}},
  {id:3,z:'D',hint:'D 區南端結凍區冰底',txt:'被水沖出南端路口',lm:{s:228,w:0,dz:'ice'}},
  {id:4,z:'D',hint:'在南端結凍區撐過結霜',txt:'路口結凍'},
  {id:5,z:'C',hint:'C 區中央山脊小島東側水道',txt:'往北漂，越過山脊',lm:{s:101,w:-2.2,dz:'mid'}},
  {id:6,z:'A',hint:'A 區北端融水處或老一葉',txt:'北邊淡水處很多身體，全是暗的，只會收縮',lm:{s:18,w:0,dz:'mid'}},
  {id:7,z:'A',hint:'靠近 A 區堡壘或吃保皇黨四葉',txt:'十六片葉在同一刻進到第一個大身體，沒有先後'},
  {id:8,z:'A',hint:'近看國王發光或吃保皇黨',txt:'這個身體的收縮節奏比葉片慢，葉片進來後才會亮'},
  {id:9,z:'A',hint:'圍攻國王或吃 A 區四葉',txt:'牠從沒有和別的身體合在一起過'},
  {id:10,z:'A',hint:'目擊王位更替、圍攻國王或成為十六葉',txt:'大身體越長越大、越餓，最後停下沉底，葉片分給十六隻小的'},
  {id:11,z:'B',hint:'在 B 區融合或吃 B 區四葉',txt:'四個小身體首次合成一個，多出空位'},
  {id:12,z:'B',hint:'零葉搶回葉片或探索 B 區窄縫',txt:'第一次捕食：被吃掉那一邊留下的段',lm:{s:162,w:-16,dz:'mid'}},
  {id:13,z:'C',hint:'單一生吃滿 3 隻或在 C 區吃同類',txt:'第一次捕食：吃掉同類那一邊留下的段'},
  {id:14,z:'C',hint:'C 區共和黨四葉附近或受共和黨相救',txt:'身邊原本不發光的身體只剩幾隻'},
  {id:15,z:'E',hint:'E 區東岸化學滲出點或吃模仿者',txt:'沉到湖底的空殼越來越多',lm:{s:147,w:19.5,dz:'bed'}},
  {id:16,z:'D',hint:'D 區極南端冰底',txt:'南邊的冰頂最薄',lm:{s:237,w:0,dz:'ice'}}
];
// 4 項比對推論：在 N 筆記本點選兩片已收到的碎片進行比對
var AR_DED=[
  {id:'king',title:'國王的真相',pairs:[[7,9],[8,9],[7,10]],txt:'國王不是最強的融合冠軍，而是第一個被十六片葉同時住進去的宿主'},
  {id:'origin',title:'葉片的來處',pairs:[[1,3],[2,4],[1,2],[2,3]],txt:'葉片不是湖裡原有的，而是順著筆直細圓的冰孔從冰上被水沖進來的'},
  {id:'light',title:'光與捕食',pairs:[[6,8],[6,13],[12,13],[8,12]],txt:'寄生前湖裡的水母不發光也不互吃，光語言與捕食是葉片進來後才開始的'},
  {id:'exit',title:'南端的出口',pairs:[[4,16],[3,16],[14,16],[4,14]],txt:'南邊冰頂最薄但出口已凍；卸下光亮在南端冰底凍住，是回到寄生前的樣子'}
];
var AR_ENDS=[
  {id:'top1',name:'全湖第一',desc:'以十六葉登上排行榜第 1 名'},
  {id:'regicide',name:'撼動王座',desc:'以零葉圍攻並從國王身上分走記憶段'},
  {id:'frozen',name:'凍住',desc:'轉為隱者，收滿 6 隻的段後在南端冰底凍住'},
  {id:'truth',name:'拼出真相',desc:'在筆記本完成全部 4 項碎片比對推論'},
  {id:'polyglot',name:'五區通譯',desc:'學會全部五區語序與三種派系口號'},
  {id:'elder',name:'長壽個體',desc:'單一生存活超過 360 年'}
];

var AR={frags:[],ded:[],ends:[],sel:0,msg:'',runs:{lives:0,bestTier:1,eat:0,fuse:0,bestAge:0},kSeen:0,resetAsk:0};

function arLoad(){try{const raw=localStorage.getItem(AR_KEY);if(!raw)return;const d=JSON.parse(raw);
    if(Array.isArray(d.frags))AR.frags=d.frags.filter(n=>n>=1&&n<=16);
    if(Array.isArray(d.ded))AR.ded=d.ded;
    if(Array.isArray(d.ends))AR.ends=d.ends;
    if(d.runs)AR.runs=Object.assign(AR.runs,d.runs);
    if(d.chs&&typeof CHS!=='undefined'){if(d.chs[4])CHS.tiers[4]=true;if(d.chs[16])CHS.tiers[16]=true;if(d.chs.hunt)CHS.hunt=true}
    if(d.ord&&typeof PS!=='undefined')for(const k in d.ord)if(d.ord[k])PS.ord[k]=true;
    if(d.known&&typeof LLN!=='undefined')for(const k in d.known)if(d.known[k])LLN.known[k]=d.known[k]}catch(_){}}
function arSave(){try{const d={frags:AR.frags,ded:AR.ded,ends:AR.ends,runs:AR.runs,
    chs:typeof CHS!=='undefined'?{4:!!CHS.tiers[4],16:!!CHS.tiers[16],hunt:!!CHS.hunt}:{},
    ord:typeof PS!=='undefined'?PS.ord:{},known:typeof LLN!=='undefined'?LLN.known:{}};
    localStorage.setItem(AR_KEY,JSON.stringify(d))}catch(_){}}
arLoad();

function arHas(id){return AR.frags.includes(id)}
function arGet(id,why){if(arHas(id))return false;const f=AR_FRAGS.find(x=>x.id===id);if(!f)return false;
  AR.frags.push(id);AR.frags.sort((a,b)=>a-b);arSave();
  if(typeof bioRing==='function')bioRing(38,0.85);
  if(typeof BN!=='undefined'&&BN&&typeof SP!=='undefined'){
    BN.innerHTML=`<b>記憶碎片 #${id}（${AR.frags.length}/16）</b><span>${f.txt}</span><em>${why?why+'　｜　':''}已收入跨一生檔案（按 N 比對線索）</em>`;
    BN.classList.add('on');clearTimeout(SP.bt);SP.bt=setTimeout(()=>BN.classList.remove('on'),6500)}
  if(typeof LLN!=='undefined'&&LLN.open&&typeof llBook==='function')llBook();return true}
function arEnd(id){if(AR.ends.includes(id))return false;const e=AR_ENDS.find(x=>x.id===id);if(!e)return false;
  AR.ends.push(id);arSave();if(typeof say==='function')say(`達成跨一生紀錄：${e.name}（${e.desc}）`);return true}

// ---- 比對兩片碎片 ----
function arCompare(a,b){if(a===b)return;const x=Math.min(a,b),y=Math.max(a,b);
  for(const d of AR_DED){if(d.pairs.some(p=>(p[0]===x&&p[1]===y)||(p[0]===y&&p[1]===x))){
      if(AR.ded.includes(d.id)){AR.msg=`已推論過：${d.title}`;return}
      AR.ded.push(d.id);AR.msg=`比對成功！推出「${d.title}」：${d.txt}`;arSave();
      if(AR.ded.length>=AR_DED.length)arEnd('truth');
      if(typeof bioRing==='function')bioRing(44,0.9);return}}
  AR.msg=`碎片 #${x} 與 #${y} 之間對不出直接關聯，換別組試試`}

// ---- 地標座標計算（東岸滲出點改取真實東岸寬度） ----
function arLmPos(f){if(!f.lm)return null;let s=f.lm.s,w=f.lm.w;
  if(f.id===15&&typeof hwE==='function')w=hwE(s)-2.8;
  const zq=zoneQ(s,w)||4,bed=bedMesh(s,w,zq)+900,ice=CFG.ICE_Z-750,lo=Math.min(bed,ice),hi=Math.max(bed,ice);
  const z=f.lm.dz==='bed'?lo:f.lm.dz==='ice'?hi:(lo+hi)*0.5;return {s,w,z}}

// ---- 觸發檢查：地標靠近、國王觀察、結霜、共和黨、五區通譯、排行榜第 1、長壽 ----
function arStep(){if(!ME||SP.over||(typeof OBS!=='undefined'&&OBS.on))return;const j=ME,z=zoneQ(j.s,j.w);
  // 1. 空間地標碎片（游到 3.4 km 內即感應收錄）
  for(const f of AR_FRAGS){if(!f.lm||arHas(f.id))continue;const p=arLmPos(f);if(!p)continue;
    const d=Math.hypot(j.s-p.s,j.w-p.w),dz=Math.abs(pos[2]-p.z);
    if(d<3.4&&(f.lm.dz==='mid'||dz<2200))arGet(f.id,`探索${f.hint}`)}
  // 2. 其他自然觸發
  if(!arHas(4)&&typeof AB!=='undefined'&&(AB.still>8||AB.ghost&&AB.frostIn))arGet(4,'在南端結凍區撐過結霜');
  if(!arHas(7)&&Math.hypot(j.s-SIM.FORT.s,j.w-SIM.FORT.w)<5.5)arGet(7,'靠近 A 區國王堡壘');
  if(!arHas(8)&&SIM.KING&&Math.hypot(j.s-SIM.KING.s,j.w-SIM.KING.w)<4.8)arGet(8,'近距離觀察國王');
  if(!arHas(10)&&j.st==='leaf'&&j.n===16&&z===1)arGet(10,'以十六葉俯視北盆');
  if(!arHas(14)&&z===3&&SIM.JEL.some(o=>o!==j&&o.st==='leaf'&&o.fac==='repub'&&o.n>=4&&Math.hypot(o.s-j.s,o.w-j.w)<2.6))arGet(14,'在 C 區近看共和黨四葉');
  // 3. 國王更替（目擊舊王消失）
  const kid=SIM.KING?SIM.KING.id:0;
  if(AR.kSeen&&kid!==AR.kSeen&&Math.hypot(j.s-SIM.FORT.s,j.w-SIM.FORT.w)<24)arGet(10,'目擊王座更替');
  AR.kSeen=kid;
  // 4. 跨一生里程碑檢查
  if(j.st==='leaf'&&j.n===16){const top=SIM.JEL.filter(o=>o.st==='leaf').sort((a,b)=>b.n-a.n||b.E-a.E)[0];if(top===j)arEnd('top1')}
  if(typeof PL_LIFE!=='undefined'&&SIM.T-PL_LIFE.t0>=360)arEnd('elder');
  if(typeof PS!=='undefined'&&typeof LLN!=='undefined'){
    const ordAll=[1,2,3,4,5].every(k=>k===j.home||PS.ord[k]),facAll=[1,2,3].every(c=>typeof llKnown==='function'&&llKnown(c));
    if(ordAll&&facAll)arEnd('polyglot')}
  // 5. 定期把學到的節拍／方言存起來
  if(frameCount%180===0)arSave()}

// ---- 吃、融合、零葉圍攻、隱者凍住、一生結束的掛鉤 ----
var arEat0=SIM.eat;SIM.eat=function(a,b){const r=arEat0.apply(this,arguments);
  if(a===ME&&b){const bz=b.home||zoneQ(b.s,b.w);AR.runs.eat++;
    if(bz===1&&b.n===1&&(b.age||0)>45)arGet(6,'從 A 區老一葉的段裡讀到');
    if(b.fac==='royal'&&b.n>=4)arGet(7,'從保皇黨四葉的段裡讀到');
    if(b.fac==='royal')arGet(8,'從保皇黨的段裡讀到');
    if(bz===1&&b.n>=4)arGet(9,'從 A 區四葉的段裡讀到');
    if(bz===2&&b.n>=4)arGet(11,'從 B 區四葉的段裡讀到');
    if(bz===3||(typeof PL_LIFE!=='undefined'&&PL_LIFE.eat>=3))arGet(13,'從吃下的同類段裡讀到');
    if(bz===4||b.fac==='ice')arGet(2,'從守冰派的段裡讀到');
    if(bz===5||b.fac==='copy')arGet(15,'從東岸個體的段裡讀到');
    arSave()}return r};
var arFuse0=SIM.fuse;SIM.fuse=function(g){const r=arFuse0.apply(this,arguments);
  if(g&&g.includes&&g.includes(ME)&&ME.st==='leaf'){AR.runs.fuse++;AR.runs.bestTier=Math.max(AR.runs.bestTier,ME.n||1);
    if(zoneQ(ME.s,ME.w)===2)arGet(11,'在 B 區完成融合');arSave()}return r};
if(typeof zrWin==='function'){var arZr0=zrWin;zrWin=function(K,here){arZr0.apply(this,arguments);
  arGet(12,'在零葉求生中搶回葉片');
  if(K&&K.king){arGet(9,'圍攻國王取得王室段紀錄');arGet(10,'撼動國王的記憶段');arEnd('regicide')}
  if(K&&K.fac==='repub'&&K.n<16)arGet(14,'接受共和黨分出的記憶段');arSave()}}
if(typeof mdWin==='function'){var arWin0=mdWin;mdWin=function(t){if(String(t).indexOf('凍住')>=0)arEnd('frozen');arWin0(t);arSave()}}
var arOver0=spOver;spOver=function(why){AR.runs.lives++;
  if(typeof PL_LIFE!=='undefined'){AR.runs.bestTier=Math.max(AR.runs.bestTier,PL_LIFE.best||1);AR.runs.bestAge=Math.max(AR.runs.bestAge,Math.round(SIM.T-PL_LIFE.t0))}
  arSave();arOver0(why);
  if(typeof OV!=='undefined'&&OV){const st=OV.querySelector('.st');
    if(st)st.innerHTML+=`<br>跨一生檔案：記憶碎片 ${AR.frags.length}/16（${AR.frags.length*4}/64 段）　推論 ${AR.ded.length}/4　達成結局 ${AR.ends.length}/${AR_ENDS.length}`}};

// ---- 3D 世界中未收地標的微弱冰藍深海微光（6.5 km 內可見） ----
var ARC=document.createElement('canvas');ARC.id='arC';ARC.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:3';document.body.appendChild(ARC);var ARX=ARC.getContext('2d');
function arDraw3D(){const W=innerWidth,H=innerHeight,pd=Math.min(devicePixelRatio||1,1.5);if(ARC.width!==Math.round(W*pd)){ARC.width=Math.round(W*pd);ARC.height=Math.round(H*pd)}
  ARX.setTransform(pd,0,0,pd,0,0);ARX.clearRect(0,0,W,H);
  if(!ME||SP.over||(typeof OBS!=='undefined'&&OBS.on)||!LASTVP)return;const M=LASTVP,t=performance.now()/1000;
  for(const f of AR_FRAGS){if(!f.lm||arHas(f.id))continue;const p=arLmPos(f);if(!p)continue;
    const dk=Math.hypot(ME.s-p.s,ME.w-p.w);if(dk>6.8)continue;const xy=toXY(p.s,p.w),P3=[xy[0],xy[1],p.z];
    const w=M[3]*P3[0]+M[7]*P3[1]+M[11]*P3[2]+M[15];if(w<180)continue;
    const x=((M[0]*P3[0]+M[4]*P3[1]+M[8]*P3[2]+M[12])/w*0.5+0.5)*W,y=(1-((M[1]*P3[0]+M[5]*P3[1]+M[9]*P3[2]+M[13])/w*0.5+0.5))*H;
    if(x<-30||x>W+30||y<-30||y>H+30)continue;
    const pulse=0.6+0.4*Math.sin(t*2.4+f.id),a=Math.max(0.15,Math.min(0.85,(1-dk/6.8)*pulse)),r=7+5*(1-dk/6.8);
    ARX.save();ARX.translate(x,y);ARX.strokeStyle=`rgba(195,228,255,${a})`;ARX.lineWidth=1.4;
    ARX.beginPath();ARX.moveTo(0,-r);ARX.lineTo(r*0.75,0);ARX.lineTo(0,r);ARX.lineTo(-r*0.75,0);ARX.closePath();ARX.stroke();
    ARX.fillStyle=`rgba(230,245,255,${a*0.8})`;ARX.font='11px "Noto Sans TC",sans-serif';ARX.textAlign='center';
    ARX.fillText(`殘段微光 ${dk.toFixed(1)} km`,0,r+14);ARX.restore()}}

// ---- 大地圖（M）上標出尚未探索的地標微光位置（淡冰藍小菱形） ----
var arMap0=drawMap;drawMap=function(){arMap0();if(!document.body.classList.contains('map'))return;
  const cv=el('mapc'),x=cv.getContext('2d'),W=cv.width,H=cv.height,dpr=Math.min(2,devicePixelRatio||1),k=H/268,a=15*Math.PI/180;
  const P_=(s,w)=>{const S=s-125;return [W/2+k*(w*Math.cos(a)+S*Math.sin(a)),H/2+k*(S*Math.cos(a)-w*Math.sin(a))]};
  x.save();x.strokeStyle='rgba(205,232,255,.72)';x.lineWidth=1.2*dpr;
  for(const f of AR_FRAGS){if(!f.lm||arHas(f.id))continue;const p=arLmPos(f);if(!p)continue;const q=P_(p.s,p.w),r=4.2*dpr;
    x.beginPath();x.moveTo(q[0],q[1]-r);x.lineTo(q[0]+r*0.75,q[1]);x.lineTo(q[0],q[1]+r);x.lineTo(q[0]-r*0.75,q[1]);x.closePath();x.stroke()}
  x.restore()};

// ---- 筆記本（N）加入：16 組記憶碎片比對介面 ＋ 跨一生結局牆 ＋ 存檔重置 ----
(()=>{const st=document.createElement('style');st.textContent=
  '#llbook{width:min(400px,calc(100vw - 44px))!important}'+
  '#llbook .argrid{display:grid;grid-template-columns:1fr 1fr;gap:5px;margin:6px 0}'+
  '#llbook .arcard{text-align:left;padding:6px 8px;background:rgba(120,165,235,.06);border:1px solid rgba(205,228,255,.16);color:rgba(210,226,248,.65);font:11px/1.45 var(--sans);cursor:pointer}'+
  '#llbook .arcard.got{color:#eaf3ff;border-color:rgba(210,232,255,.34);background:rgba(140,185,255,.10)}'+
  '#llbook .arcard.sel{border-color:#fff;background:rgba(180,215,255,.22);box-shadow:0 0 8px rgba(170,210,255,.45)}'+
  '#llbook .arcard.lock{opacity:.52;cursor:default}'+
  '#llbook .armsg{margin:5px 0;font-size:11.5px;color:#dcecff}'+
  '#llbook .arded{margin:4px 0;padding:5px 7px;border-left:2px solid rgba(210,232,255,.5);background:rgba(140,185,255,.07);font-size:11.5px;color:#eef6ff}'+
  '#llbook .arend{display:flex;flex-wrap:wrap;gap:5px;margin:6px 0}'+
  '#llbook .arend span{padding:2px 7px;border:1px solid rgba(200,222,255,.18);font-size:11px;color:rgba(200,218,242,.42)}'+
  '#llbook .arend span.on{color:#f2f7ff;border-color:rgba(220,238,255,.6);background:rgba(155,198,255,.16)}'+
  '#llbook .arbtn{margin-top:8px;padding:4px 9px;background:none;border:1px solid rgba(200,222,255,.22);color:rgba(200,218,242,.55);font:11px var(--sans);cursor:pointer}'+
  '#llbook .arbtn:hover{color:#fff;border-color:rgba(225,240,255,.55)}';
  document.head.appendChild(st)})();

var arBook0=llBook;llBook=function(){arBook0();if(!LLN.open||!ME)return;
  const cards=AR_FRAGS.map(f=>{const got=arHas(f.id),sel=AR.sel===f.id;
    return got?`<button type="button" class="arcard got${sel?' sel':''}" data-arf="${f.id}"><b>#${f.id} ${f.z}區</b><br>${f.txt}</button>`
      :`<div class="arcard lock"><b>#${f.id} ${f.z}區</b><br>線索：${f.hint}</div>`}).join('');
  const deds=AR_DED.map(d=>AR.ded.includes(d.id)?`<div class="arded">✓ <b>${d.title}</b>：${d.txt}</div>`:`<div class="ev">· 尚未推論：${d.title}（點兩片相關碎片比對）</div>`).join('');
  const ends=AR_ENDS.map(e=>`<span class="${AR.ends.includes(e.id)?'on':''}" title="${e.desc}">${AR.ends.includes(e.id)?'✓ ':''}${e.name}</span>`).join('');
  LLB.innerHTML+=`<div class="w"><div class="h">冰芯記憶檔案　${AR.frags.length}/16 組（${AR.frags.length*4}/64 段）</div>
    <div class="ev">死後跨一生保留。依序點選兩片已收到的碎片即可比對線索：</div>
    ${AR.msg?`<div class="armsg">${AR.msg}</div>`:''}<div class="argrid">${cards}</div>
    <div class="h" style="margin-top:8px">真相推論　${AR.ded.length}/${AR_DED.length}</div>${deds}
    <div class="h" style="margin-top:8px">跨一生紀錄　${AR.ends.length}/${AR_ENDS.length}（累計 ${AR.runs.lives} 世・最高 ${AR.runs.bestTier} 葉・最長 ${AR.runs.bestAge} 年）</div>
    <div class="arend">${ends}</div>
    <button type="button" class="arbtn" data-arreset="1">${AR.resetAsk?'再點一次確認清除跨一生檔案':'清除跨一生檔案'}</button></div>`};

// 防止點擊筆記本卡片時把滑鼠重新鎖回遊戲鏡頭
if(typeof LLB!=='undefined'&&LLB){
  LLB.addEventListener('mousedown',e=>{e.stopPropagation()});
  LLB.addEventListener('click',e=>{e.stopPropagation();
    const b=e.target.closest('[data-arf]');
    if(b){const id=parseInt(b.dataset.arf,10);AR.resetAsk=0;
      if(!AR.sel){AR.sel=id;AR.msg=`已選碎片 #${id}，再點另一片來比對`}
      else if(AR.sel===id){AR.sel=0;AR.msg=''}
      else{const a=AR.sel;AR.sel=0;arCompare(a,id)}
      llBook();return}
    if(e.target.closest('[data-arreset]')){if(!AR.resetAsk){AR.resetAsk=1;llBook();return}
      AR.frags=[];AR.ded=[];AR.ends=[];AR.sel=0;AR.resetAsk=0;AR.msg='已清除跨一生記憶檔案';AR.runs={lives:0,bestTier:1,eat:0,fuse:0,bestAge:0};
      try{localStorage.removeItem(AR_KEY)}catch(_){}llBook()}})}

var arAct0=act;act=function(k){arAct0(k);if(k==='KeyN'&&typeof LLN!=='undefined'&&LLN.open&&document.exitPointerLock)document.exitPointerLock()};
var arDraw0=draw;draw=function(){arDraw0();if(!ME)return;if(frameCount%18===0)arStep();arDraw3D()};
