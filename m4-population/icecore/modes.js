// ================= 這一生的目標與出生（2026-12-03 移除派系模式，回歸單一模式） =================
// 單一模式：按下 START 直接在一葉最多的區出生，五項一生目標同時進行；派系仍活在湖裡的規則、融合、共和黨救零葉與 NPC 行為中。
// MD_FAC、MD.gaveSeg、MD.ccPend、mdWin 保留給 persona.js、zero.js、fusion.js、abilities.js（隱者凍住結局）使用。
var MD={started:false,done:false,zones:new Set(),facSeen:new Set(),gave:0,gaveSeg:0,ccPend:[]};
var MD_FAC={royal:{name:'保皇黨'},repub:{name:'共和黨'},ice:{name:'守冰派'},copy:{name:'模仿者'}};

// ---- 開場：只留 START，第一次按下時在一葉最多的區出生 ----
(()=>{const go=document.getElementById('go');
  go.addEventListener('mousedown',()=>{if(!MD.started){MD.started=true;mdStart()}},true)})();
// 2026-12-01 自動試玩：族群會往北集中，E、D 常常一隻一葉都沒有，在 E 出生容易找不到同伴。改成在一葉最多的區出生
function mdBusyZone(){const c=[0,0,0,0,0,0];for(const b of SIM.JEL)if(b.st==='leaf'&&b.n===1&&!b.guard){const z=zoneQ(b.s,b.w);if(z)c[z]++}let best=5;for(let z=1;z<=5;z++)if(c[z]>c[best])best=z;return best}
function mdStart(){MD.done=false;MD.zones=new Set();MD.facSeen=new Set();MD.gave=0;MD.gaveSeg=0;MD.ccPend=[];spRespawn(mdBusyZone())}
// 重新出生：在一葉最多的區出生（覆寫 simple.js 的版本）
var mdRespawn0=spRespawn;spRespawn=function(zone,fac){const p=SIM.randomSpot(zone||mdBusyZone()),j=SIM.makeJelly('primal',0,SIM.randGene(),p[0],p[1]);SIM.setLeaf(j,1);
  if(fac)j.fac=fac;j.E=0.8;SIM.JEL.push(j);if(ME)ME.me=false;DEADMSG='';LASTST='';become(j);spInit(j);SP.over=false;document.body.classList.remove('over');
  MD.zones=new Set();MD.facSeen=new Set();MD.gave=0;MD.gaveSeg=0;MD.ccPend=[];MD.done=false;document.body.classList.remove('won');if(typeof CHS!=='undefined'){CHS.huntBy=null;CHS.escT=0}};

// ---- 追蹤：探索、接觸派系、模仿者說話破綻視窗 ----
var mdInfect0=SIM.infect;SIM.infect=function(a,b){const z=b&&b.st==='zero';const r=mdInfect0.apply(this,arguments);if(a===ME&&z)MD.gave++;return r};
// 出生在 E 區的模仿者說話：報身邊別派水母的口號（接 persona.js 盯看 3 秒識破機制）
var mdWord0=llWord;llWord=function(j,as){if(j===ME&&j.fac==='copy'){const t=mdNearForeign(3);if(t){const f=LL_FAC[t.fac];const r=LL_SLOGAN[f].slice();MD.ccPend.push({fac:t.fac,t:SIM.T});return r}}return mdWord0(j,as)};
function mdNearForeign(km){let b=null,bd=1e9;for(const o of SIM.JEL){if(o===ME||o.st!=='leaf'||o.fac==='copy'||!LL_FAC[o.fac])continue;const d=Math.hypot(o.s-ME.s,o.w-ME.w);if(d<km&&d<bd){bd=d;b=o}}return b}
function mdStep(){if(!ME||SP.over||MD.done||!MD.started)return;const z=zoneQ(ME.s,ME.w);if(z)MD.zones.add(z);
  if(frameCount%10===0)for(const c of FARLIST)if(c.d<LL.LIT&&!ME.dark&&c.j.st==='leaf'&&(c.vis||0)>0.5&&c.j!==ME)MD.facSeen.add(c.j.fac);
  for(let i=MD.ccPend.length-1;i>=0;i--)if(SIM.T-MD.ccPend[i].t>=10)MD.ccPend.splice(i,1)}
function mdGoals(){if(!ME)return [];const L=PL_LIFE;
  return [[MD.zones.size>=5,`探索五區　${MD.zones.size}/5`],[(L.best||ME.n)>=16,'成為十六葉'],[L.eat>=10,`吃掉 10 隻　${Math.min(10,L.eat)}/10`],
    [['royal','repub','ice','copy'].every(f=>MD.facSeen.has(f)),`接觸全部派系　${['royal','repub','ice','copy'].filter(f=>MD.facSeen.has(f)).length}/4`],[CHS.tiers[4]&&CHS.tiers[16]&&CHS.hunt,`學會所有節拍　${[CHS.tiers[4],CHS.tiers[16],CHS.hunt].filter(Boolean).length}/3`]]}
var GL=document.createElement('div');GL.id='goals';document.getElementById('ui').appendChild(GL);
// 畫面上只留一行：完成幾項＋下一個還沒完成的；完整清單在 Tab
function mdHud(){if(!ME||!MD.started){GL.style.display='none';return}GL.style.display='block';const G=mdGoals();
  const n=G.filter(g=>g[0]).length,nx=G.find(g=>!g[0]);GL.innerHTML=`<b>這一生的目標　${n}/5</b><div>${nx?nx[1]:'全部完成'}</div>`}
function mdList(){if(!ME||!MD.started)return '';const G=mdGoals();return '<p class="key">這一生的目標</p>'+G.map(g=>`<p class="key">${g[0]?'✓ ':'· '}${g[1]}</p>`).join('')}
var mdLog0=logHTML;logHTML=function(){return mdList()+mdLog0()};
// ---- 特殊完成（例：隱者凍住結局）與一生結束紀錄 ----
function mdWin(t){MD.done=true;SP.over=true;OV.querySelector('.ttl').textContent='完成：'+t;OV.querySelector('.st').innerHTML=`${MD_FAC[ME.fac]?MD_FAC[ME.fac].name+'　':''}等級 ${SP.lv}　活了 ${Math.round(SIM.T-PL_LIFE.t0)} 年`;document.body.classList.add('over','won');if(document.exitPointerLock)document.exitPointerLock()}
var mdOver0=spOver;spOver=function(why){mdOver0(why);const G=mdGoals();OV.querySelector('.st').innerHTML+=`<br>這一生的目標完成 ${G.filter(g=>g[0]).length}/5：${G.filter(g=>g[0]).map(g=>g[1].split('　')[0]).join('、')||'還沒有'}`};
var mdDraw0=draw;draw=function(){mdDraw0();if(!ME)return;mdStep();if(frameCount%8===0)mdHud()};
