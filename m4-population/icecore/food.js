// ================= 看得見的食物：游過去碰到就吃（2026-11-30 使用者：很難升級、不知道怎麼吃） =================
// 原本 q 上限只靠看不見的浮游生物慢慢推，一葉要 20 分鐘才升等級 2，而且原地 70 秒就餓死。
// 改成像 agar.io：身邊漂著 M3 原本就有的獵物（微生物團塊、纖毛蟲），游進去碰到就吃。
// 設定依據：牠不追獵物，食物是被傘的水流帶進觸手之間（M3 的「餵食流」），所以靠近時會被慢慢吸過來。
var FD={n:0,hint:0,bud:3};   // bud：人格穩定度上限的消化額度，每秒回 0.4、最多存 6，碰到大群食物也不會一下子升好幾級
function fdStep(dt){const j=ME;if(j&&!isFinite(pos[2])){pos[2]=isFinite(j.z)?j.z:bedZ(j.s,j.w)+3000;vel=[0,0,0]}   // 防護：深度變成無效數字時拉回來，不然整個畫面會停
  if(!j||SP.over||j.st!=='leaf'||typeof PREY==='undefined'||(typeof OBS!=='undefined'&&OBS.on))return;   // 開場、暫停的觀察鏡頭不吃
  FD.bud=Math.min(6,FD.bud+0.4*dt);
  // M3 的獵物散在身體四周，第一人稱大多在背後看不到。每 0.25 秒把一團背後的移到前方水裡（像順水流迎面漂來），前面才一直有東西可以游過去吃
  FD.mv=(FD.mv||0)-dt;if(FD.mv<=0&&typeof LASTVP!=='undefined'&&LASTVP){FD.mv=0.25;const M=LASTVP,fl=Math.hypot(M[3],M[7],M[11])||1,f=[M[3]/fl,M[7]/fl,M[11]/fl];
    const q=PREY.find(q=>!(q.gone>0)&&q.cap<0&&!q.slide&&(q.p[0]-pos[0])*f[0]+(q.p[1]-pos[1])*f[1]+(q.p[2]-pos[2])*f[2]<-300);
    if(q){const D=700+Math.random()*700,hl=Math.hypot(f[0],f[1])||1,sx=-f[1]/hl,sy=f[0]/hl,L=(Math.random()-0.5)*1000,U=(Math.random()-0.5)*600;q.p=[pos[0]+f[0]*D+sx*L,pos[1]+f[1]*D+sy*L,pos[2]+Math.max(-1900,Math.min(700,f[2]*D+U))];q.v=[0,0,0]}}   // 留在 M3 獵物的活動範圍（水平 1560、上 900 下 2400）內，否則會被重生
  const k=j.k||1,mz=pos[2]-260*k,R=300*k,PULL=650*k;   // 口部在傘下方；R 碰到就吃，PULL 內被水流吸過來
  for(const q of PREY){if(q.gone>0||q.cap>=0||q.slide)continue;
    const dx=pos[0]-q.p[0],dy=pos[1]-q.p[1],dz=mz-q.p[2],d=Math.hypot(dx,dy,dz);
    if(d<PULL&&d>1){const s=Math.min(d,(1-d/PULL)*200*dt)/d;q.p[0]+=dx*s;q.p[1]+=dy*s;q.p[2]+=dz*s}
    if(d<R){q.gone=10+Math.random()*6;FD.n++;
      const big=q.food&&q.big,e=q.food?(big?0.12:0.07):0.04,g=q.food?(big?0.9:0.4):0.2;   // 等級 2 約一分鐘、等級 3 約五分鐘（實測後調）；吃水母 +10 才是大收穫
      j.E=Math.min(1,j.E+e);const gg=Math.min(g,FD.bud);FD.bud-=gg;j.qc=(j.qc||0)+g*1.5;j.qm=(j.qm||0)+gg;
      if(typeof bioRing==='function')bioRing(big?16:10,big?0.7:0.45);
      if(FD.n===1)say('吃到了：游進發光的小團塊就會吃掉');else if(big&&Math.random()<0.3)say('吃到一隻纖毛蟲')}}}
// 食物在黑暗裡要看得見：螢幕上幫附近的食物加一圈微光（只畫鏡頭前方的）
var FDC=document.createElement('canvas');FDC.id='fdglow';FDC.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:2';document.body.appendChild(FDC);const FDX=FDC.getContext('2d');
function fdGlow(){const W=innerWidth,H=innerHeight;if(FDC.width!==W||FDC.height!==H){FDC.width=W;FDC.height=H}FDX.clearRect(0,0,W,H);
  if(!ME||SP.over||document.body.classList.contains('menu')||typeof PREY==='undefined'||typeof LASTVP==='undefined'||!LASTVP||(typeof OBS!=='undefined'&&OBS.on))return;const M=LASTVP;
  for(const q of PREY){if(q.gone>0||q.cap>=0||q.slide)continue;const p=q.p,w=M[3]*p[0]+M[7]*p[1]+M[11]*p[2]+M[15];if(w<100||!isFinite(w)||!p.every(isFinite))continue;
    const s=[((M[0]*p[0]+M[4]*p[1]+M[8]*p[2]+M[12])/w*0.5+0.5)*W,(1-((M[1]*p[0]+M[5]*p[1]+M[9]*p[2]+M[13])/w*0.5+0.5))*H];if(s[0]<-20||s[1]<-20||s[0]>W+20||s[1]>H+20)continue;
    const r=(q.food?(q.big?15:10):6)*Math.max(0.7,Math.min(2.4,1500/w)),a=q.food?0.9:0.5,gr=FDX.createRadialGradient(s[0],s[1],0,s[0],s[1],r*2.4);
    gr.addColorStop(0,`rgba(225,240,255,${a})`);gr.addColorStop(0.35,`rgba(140,190,255,${a*0.5})`);gr.addColorStop(1,'rgba(80,130,255,0)');FDX.fillStyle=gr;FDX.beginPath();FDX.arc(s[0],s[1],r*2.4,0,Math.PI*2);FDX.fill();FDX.fillStyle=`rgba(240,248,255,${a})`;FDX.beginPath();FDX.arc(s[0],s[1],Math.max(1.2,r*0.22),0,Math.PI*2);FDX.fill()}}
// 2026-12-01 自動試玩找到的根本問題：M3 的 stepSwim 在多葉時每一步把 BH.rate 乘上 (1+0.6×(1−同步))，M3 原本每步會在行為選擇裡重設，
// M4 換掉了那段，所以四葉以上約 20 秒就乘到無限大，脈動相位 PH 跟著變成無效數字，游動、深度、聲音全壞。M3 不能改，這裡每一格先夾住
function fdPre(){if(typeof BH!=='undefined'&&(!isFinite(BH.rate)||BH.rate>1.6))BH.rate=1;if(typeof PH!=='undefined'&&!isFinite(PH))PH=0;if(typeof RI!=='undefined'&&(!isFinite(RI.PH)||!isFinite(RI.cPH)))RI.ok=false}
// 每一步呼叫 stepSwim 前先把節奏重設成 1（等於 M3 原本行為選擇裡的重設），一步最多乘到 1.6，不會在同一格裡越乘越大
var fdSwim0=stepSwim;stepSwim=function(dt){BH.rate=1;fdSwim0(dt);if(!isFinite(BH.rate)||BH.rate>1.6)BH.rate=1.6};
var fdDraw0=draw;draw=function(){fdPre();fdDraw0();if(!ME)return;fdStep(Math.min(0.1,deltaTime/1000));fdGlow()};
