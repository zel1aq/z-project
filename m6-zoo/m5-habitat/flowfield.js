// ================= M5 造景：Noise 地形與流場（演算法圖鑑「棲地」類 Flow Field） =================
// 課程 M5 第 1 步：從圖鑑的棲地類挑工具做出環境，族群要活在場景裡。這裡用「Noise 地形與流場」（Nature of Code Ch.5）。
// 全域名稱以 FF／ff 開頭。M4 的檔案只在 rules.js 的 flowAt 開了一個 FLOW_HOOK 的口，M4 頁面沒有它就照舊。
//
// 一、流場：p5 的 noise() 當流函數 ψ，水的速度取 ψ 的旋度（curl noise），這樣的水流不會往同一邊堆積，像真的在繞。
//   各區強弱照 遊戲設計交接.md 五區表的「水流」欄：A 北端強、B 西岸弱、C 中央山脊中（通道變窄）、D 南盆深水幾乎靜止、E 東岸中。
//   族群的游動本來就疊加 flowAt（rules.js 的 moveJelly），所以換掉之後水母真的被這個流場帶著走。
// 二、看得到水在流：鏡頭附近撒約 900 顆湖雪（有機碎屑），每格照流場漂，畫成一小段拖尾，水往哪流一眼就看得出來。
// 三、地形：湖底在原本的起伏上，再疊兩層 noise（大的緩坡＋小的碎石面），湖底不再是規則的波紋。
var FF={N:900,R:6500,P:null,Z:[0.6,1.6,0.6,1.0,0.35,1.0],t:0};
// 流函數：s、w 是 km，t 是年（秒）；回傳 [往南 km/s, 往東 km/s]
function ffPsi(s,w,t){return noise(s*0.035+11,w*0.085+3,t*0.004)}
function ffFlow(s,w,t){if(typeof noise!=='function')return [0,0];const e=0.6,k=FF.Z[zoneQ(s,w)||4]*3.5;
  const dW=(ffPsi(s,w+e,t)-ffPsi(s,w-e,t))/(2*e),dS=(ffPsi(s+e,w,t)-ffPsi(s-e,w,t))/(2*e);
  return [dW*k,-dS*k]}
var FLOW_HOOK=ffFlow;
// 湖雪的漂移（M3 的 SNOW 一起跟著鏡頭位置的流場走）
var ffM3Flow=flowAt;flowAt=function(p,t){if(!p||typeof toSW!=='function'||typeof SIM==='undefined')return ffM3Flow(p,t);const q=toSW(p[0],p[1]),f=ffFlow(q[0],q[1],SIM.T);return [f[1]*U*0.6,-f[0]*U*0.6,0]};

// ---- 地形：湖底疊兩層 noise（堡壘腳下維持平整，避免珊瑚塔根部穿模或懸空） ----
var ffBed0=bedMesh;bedMesh=function(s,w,z){const b=ffBed0(s,w,z);if(typeof noise!=='function')return b;
  const f=typeof SIM!=='undefined'&&SIM.FORT?Math.min(1,Math.max(0,(Math.hypot(s-SIM.FORT.s,w-SIM.FORT.w)-4.2)/2.5)):1;
  return b+f*((noise(s*0.11+40,w*0.11+9)-0.5)*520+(noise(s*0.55+3,w*0.55+70)-0.5)*170)};

// ---- 湖雪：鏡頭附近的碎屑照流場漂 ----
function ffSeed(c,i,far){const a=Math.random()*6.283,r=FF.R*Math.sqrt(Math.random())*(far?1:1),z=c[2]+(Math.random()-0.5)*3600;
  const p=FF.P[i]||(FF.P[i]={x:0,y:0,z:0,hx:[],hy:[],hz:[],sz:0,a:0});p.x=c[0]+Math.cos(a)*r;p.y=c[1]+Math.sin(a)*r;p.z=z;p.hx.length=p.hy.length=p.hz.length=0;p.f=null;p.sz=10+Math.random()*16;p.a=0.12+Math.random()*0.22}
function ffStep(dt){if(typeof target==='undefined'||!target||typeof SIM==='undefined')return;const c=target;FF.k=(FF.k||0)+1;
  if(!FF.P){FF.P=[];for(let i=0;i<FF.N;i++)ffSeed(c,i)}
  for(let i=0;i<FF.N;i++){const p=FF.P[i],dx=p.x-c[0],dy=p.y-c[1];if(dx*dx+dy*dy>FF.R*FF.R*1.1||Math.abs(p.z-c[2])>2600){ffSeed(c,i);continue}
    /* 2026-12-21：水流變化很慢，每顆每 6 格算一次流場、錯開算（原本每格 900 顆全算，約 5 ms） */if(!p.f||(i+FF.k)%6===0){const q=toSW(p.x,p.y);p.f=ffFlow(q[0],q[1],SIM.T)}const f=p.f,sp=(typeof EX!=='undefined'?EX.spds[EX.spdIdx]:1);
    p.hx.unshift(p.x);p.hy.unshift(p.y);p.hz.unshift(p.z);if(p.hx.length>5){p.hx.pop();p.hy.pop();p.hz.pop()}
    p.x+=f[1]*U*dt*Math.min(sp,4);p.y-=f[0]*U*dt*Math.min(sp,4);p.z+=Math.sin(SIM.T*0.3+i)*6*dt-4*dt}}
function ffDraw(){if(!FF.P)return;const col=[0.78,0.88,1.0];
  for(const p of FF.P){pushP([p.x,p.y,p.z],p.sz,col,p.a);for(let k=0;k<p.hx.length;k++)pushP([p.hx[k],p.hy[k],p.hz[k]],p.sz*(0.8-k*0.12),col,p.a*(0.55-k*0.1))}}
// 每格：exhibit.js 的 exRenderFrame 會呼叫 drawComps（遠處發光點），湖雪跟著一起推進粒子緩衝
var ffComps0=drawComps;drawComps=function(eye){ffComps0(eye);ffDraw()};
var ffStepW0=exStepWorld;exStepWorld=function(dt){ffStepW0(dt);FF.t+=dt;ffStep(dt)};
