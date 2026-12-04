// ================= 第一人稱的湖 =================
// 身體、水、湖底、泛光都用 M3 的 sketch.js（不改它），這裡在外面換掉三件事：
//   1 鏡頭：從你這隻的傘頂往前看　2 移動：WASD　3 同伴：改由 rules.js 的族群決定誰在哪裡、是什麼狀態
// 單位：rules.js 的 1 km＝這裡的 U 單位（示意比例，M3 的 172 單位＝1 m）。x 往東、y 往北、z 往上。
var U=1600,NEAR_N=6,NEAR_D=7500,FAR_D=26000,ME=null,ORG=[0,0],SIMACC=0,SEEN=new Map(),HINT='',HINT_T=0,DEADMSG='';
var N0=Math.max(8,Math.min(300,parseInt(new URLSearchParams(location.search).get('n'))||60));
function toXY(s,w){return [(w-ORG[1])*U,-(s-ORG[0])*U]}
function toSW(x,y){return [ORG[0]-y/U,ORG[1]+x/U]}

// ---- 畫面解析度：M3 為了單隻特寫用 1.5 倍超取樣，族群版降下來 ----
sizeCV=function(){const pd=Math.min(window.devicePixelRatio||1,parseFloat(new URLSearchParams(location.search).get('px'))||1);CV.width=Math.round(innerWidth*pd);CV.height=Math.round(innerHeight*pd)};
initPointer=function(){};mouseWheel=function(){};updateHUD=function(){};bhLog=function(){};stepEvents=function(){};stepDemo=function(){};
CFG.NPREY=40;

// ---- 每隻身體的顏色，與哪些部分要畫 ----
// M3 的著色器寫死了顏色，這裡在編譯時加兩個參數，不改 M3 的檔案：uTint＝染色與透明度，uShow＝(畫不畫葉片, 畫不畫八面體)
var m3Compile=compile;compile=function(vs,fs){
  if(fs===FS_MBODY||fs===FS_SPARK)fs=fs.replace(/void main\(\)\s*\{/,'uniform vec4 uTint;uniform vec2 uShow;void m3main();void main(){if(uShow.x<0.5&&vLf>0.5)discard;if(uShow.y<0.5&&vLf>-0.5&&vLf<0.5)discard;m3main();gl_FragColor.rgb*=uTint.rgb*uTint.a;if(uShow.x<0.5&&vLf>-0.5&&vLf<0.5)gl_FragColor.rgb*=2.6;if(uShow.y<0.5&&vLf<-0.5)gl_FragColor.rgb*=6.0;}void m3main(){');
  else if(fs===FS_MSHELL)fs=fs.replace(/void main\(\)\s*\{/,'uniform vec4 uTint;void m3main();void main(){m3main();gl_FragColor.rgb*=uTint.rgb;if(uLayer<0.5)gl_FragColor.a*=uTint.a;else gl_FragColor.rgb*=uTint.a;}void m3main(){');
  return m3Compile(vs,fs)};
// 2026-12-02 使用者：收掉遠處的派系色差。派系只能從光語言的口號讀出來（模仿者的偽裝才成立），身體一律同一種藍白；個體之間的差異留給光色基因 tone
var FACTINT={royal:[1,1,1],repub:[1,1,1],ice:[1,1,1],copy:[1,1,1]};
// 顏色：派系定底色，光色基因往深藍或白偏；能量越低越暗。原初沒有派系，是淡藍的半透明傘
function tintOf(j){const g=j.g.tone,m=g>0?[1+0.16*g,1+0.14*g,1+0.12*g]:[1+0.48*g,1+0.26*g,1-0.10*g];
  let c=[0.60,0.78,1.0],a=1;
  if(j.st==='leaf'){c=FACTINT[j.fac]||[1,1,1];a=0.50+0.65*j.E}
  else if(j.st==='primal')a=0.34+0.30*j.E;
  else if(j.st==='zero'){c=[0.55,0.70,1.1];a=0.62}
  else if(j.st==='shell'){c=[0.42,0.48,0.58];a=0.26}
  else{c=[0.35,0.42,0.52];a=0.16}
  return [c[0]*m[0],c[1]*m[1],c[2]*m[2],a]}
function setLook(o,j){if(!j)return;if(o.u.uTint){const c=tintOf(j),s=SEEN.get(j.id);gl.uniform4f(o.u.uTint,c[0],c[1],c[2],c[3]*(j===ME?1:(1-((s&&s.occ)||0))*(s&&s.vis!==undefined?s.vis:1))*(1+0.7*(j.st==='leaf'?j.fl:0))*(OBS.on?1.5:1))}
  if(o.a.aLeaf>=0)gl.vertexAttrib1f(o.a.aLeaf,-1);   // 節與節之間的細絲不算葉片也不算八面體，三種都畫
  if(o.u.uShow)gl.uniform2f(o.u.uShow,j.st==='leaf'?1:0,j.st==='primal'?0:1)}   // 原初只有傘和細絲；零葉體、空殼只剩八面體；有葉片的全部都畫
function startWorld(){SIM.resetWorld(N0);SEEN.clear();COMP.length=0;
  // 你從 A 北端開始（食物最多），是一隻一葉體
  const hb=SIM.HUB;let p=hb.p;for(let k=0;k<40;k++){const a=Math.random()*6.283,c=[hb.p[0]+Math.cos(a)*3.6,hb.p[1]+Math.sin(a)*3.6];if(inLake(c[0],c[1])&&Math.hypot(c[0]-SIM.FORT.s,c[1]-SIM.FORT.w)>10){p=c;break}}const j=SIM.makeJelly('primal',0,SIM.randGene(),p[0],p[1]);SIM.setLeaf(j,1);j.E=0.8;j.z=j.z0=hb.z;j.th=Math.atan2(hb.p[1]-p[1],hb.p[0]-p[0]);SIM.JEL.push(j);
  // 開場在身邊放幾隻，進來就看得到同伴
  [].forEach((o,i)=>{const a=i*1.05,r=5+i*1.2,s=p[0]+Math.cos(a)*r,w=p[1]+Math.sin(a)*r*0.6;if(inLake(s,w)){o.s=s;o.w=w;o.home=zoneQ(s,w)||1;o.homeS=s;o.homeW=w}});
  ORG=[p[0],p[1]];become(j);
  for(const k in P){const o=P[k];if(o&&o.u&&(o.u.uTint||o.u.uShow)){gl.useProgram(o.p);setLook(o,j)}}}
function become(j){if(ME)ME.me=false;ME=j;j.me=true;const p=toXY(j.s,j.w);pos=[p[0],p[1],j.z];vel=[0,0,0];LOOK.yaw=Math.atan2(-Math.cos(j.th),Math.sin(j.th));if(NLEAF!==bodyN(j))setForm(bodyN(j));RI.ok=false}
function bodyN(j){return j.n||1}

// ---- 移動：往看的方向推；收縮時推得最多，滑行時減速 ----
swimStep=function(dt){const c=pulseAt(PH)*SWM.amp,dc=c-cPrev;cPrev=c;jet=Math.max(jet*Math.exp(-2.6*dt),Math.min(1,Math.max(dc,0)/dt/1.4));
  const cp=Math.cos(LOOK.pitch),f=[cp*Math.cos(LOOK.yaw),cp*Math.sin(LOOK.yaw),Math.sin(LOOK.pitch)],r=[Math.sin(LOOK.yaw),-Math.cos(LOOK.yaw),0];
  let a=(KEY.KeyW||KEY.ArrowUp?1:0)-(KEY.KeyS||KEY.ArrowDown?1:0),b=(KEY.KeyD?1:0)-(KEY.KeyA?1:0),u=(KEY.Space?1:0)-(KEY.KeyZ?1:0);
  const still=!ME||ME.st==='shell'||ME.st==='dead';if(still)a=b=u=0;
  const l=Math.hypot(a,b,u)||1,fast=KEY.ShiftLeft&&ME&&ME.E>0.12?1.8:1,sp=ME?ME.g.speed/Math.pow(ME.k||1,0.75):1,mv=a||b||u;
  const th=(760+4600*Math.max(0,dc>0?c:0.15*c))*sp*fast*dt/l;
  for(let k=0;k<3;k++)vel[k]+=(f[k]*a+r[k]*b+(k===2?u:0))*th;
  if(fast>1&&mv&&ME)ME.E=Math.max(0.02,ME.E-0.012*dt);
  const dr=Math.exp(-dt*1.5);for(let k=0;k<3;k++)vel[k]*=dr;
  let nx=pos[0]+vel[0]*dt,ny=pos[1]+vel[1]*dt,nz=pos[2]+vel[2]*dt;
  if(still&&ME){const fl=SIM.flowAt(ME.s,ME.w,SIM.T);nx+=fl[1]*U*dt;ny-=fl[0]*U*dt}
  let q=toSW(nx,ny);if(!inLake(q[0],q[1])){   // 碰到岸：沿著岸滑
    if(inLake(...toSW(nx,pos[1])))ny=pos[1];else if(inLake(...toSW(pos[0],ny)))nx=pos[0];else{nx=pos[0];ny=pos[1]}vel[0]*=0.6;vel[1]*=0.6;say('前面是岩壁，過不去')}
  const hw=hitWall(nx,ny,nz);if(hw&&inLake(...toSW(hw[0],hw[1]))){nx=hw[0];ny=hw[1];if(!hw._cv)say('塔牆擋住了，找開口')}
  const top=CFG.ICE_Z-320,bq=toSW(nx,ny),bot=bedMesh(bq[0],bq[1],zoneQ(bq[0],bq[1])||4)+620;if(nz>top){nz=top;vel[2]=Math.min(0,vel[2]);say('上面是冰，上不去')}if(nz<bot){if(vel[2]<-60)say('下面是湖底');nz=bot;vel[2]=Math.max(0,vel[2])}
  const d=[nx-pos[0],ny-pos[1],nz-pos[2]];pos=[nx,ny,nz];FDISP=[d[0]*0.8,d[1]*0.8,d[2]*0.8];   // 觸手大部分跟著走，留一點往後拖
  // 身體轉向看的方向（停著的時候慢慢回正）
  const want=mv?f:vnorm([f[0]*0.35,f[1]*0.35,1]),fw=qv(qr,[0,0,1]),co=Math.max(-1,Math.min(1,fw[0]*want[0]+fw[1]*want[1]+fw[2]*want[2])),ang=Math.acos(co);
  if(ang>1e-3){let ax=[fw[1]*want[2]-fw[2]*want[1],fw[2]*want[0]-fw[0]*want[2],fw[0]*want[1]-fw[1]*want[0]];if(Math.hypot(...ax)<1e-6)ax=[1,0,0];ax=vnorm(ax);const h=Math.min(ang,(mv?1.8:0.7)*dt)/2,sn=Math.sin(h);
    qr=qmul([ax[0]*sn,ax[1]*sn,ax[2]*sn,Math.cos(h)],qr);const n=Math.hypot(...qr);qr=qr.map(v=>v/n)}
  if(ME){q=toSW(pos[0],pos[1]);ME.s=q[0];ME.w=q[1];ME.z=pos[2]}};
// M3 每格會呼叫的行為：只留脈動、強水流與族群
stepBehavior=function(dt){BH.mode=(KEY.KeyW||KEY.KeyS||KEY.KeyA||KEY.KeyD)?'rise':'drift';stepSwim(dt);stepGuard(dt);stepComps(dt)};
checkContacts=function(){};stepCaptures=function(){};

// ---- 鏡頭：在傘頂往前看；按住 C 回頭看自己 ----
// O：觀察鏡頭，慢慢繞著附近最大的一群（錄影用），你這隻留在原地
var OBS={on:false,a:0,c:[0,0,0],t:0};
function obsCenter(){let best=null,bn=-1;const L=FARLIST.filter(c=>c.j.st!=='dead'&&c.j.st!=='shell'&&!c.j.king);const P0=[...toXY(ME.s,ME.w),pos[2]];
  for(const a of L){if(Math.hypot(a.p[0]-P0[0],a.p[1]-P0[1])>40000)continue;let n=0,s=[0,0,0];for(const b of L)if(Math.hypot(a.p[0]-b.p[0],a.p[1]-b.p[1],a.p[2]-b.p[2])<5200){n++;for(let k=0;k<3;k++)s[k]+=b.p[k]}const v=n-Math.hypot(a.p[0]-P0[0],a.p[1]-P0[1])/20000;if(v>bn){bn=v;best=s.map(x=>x/n)}}return best}
directorCam=function(rdt){if(OBS.on&&ME){OBS.t-=rdt||0.016;if(OBS.t<=0){OBS.t=1.5;OBS.g=obsCenter()||OBS.g||pos.slice()}
    if(OBS.snap){OBS.c=OBS.g.slice();OBS.snap=false}for(let k=0;k<3;k++)OBS.c[k]+=(OBS.g[k]-OBS.c[k])*Math.min(1,(rdt||0.016)*0.5);OBS.a+=(rdt||0.016)*0.07;
    target=[OBS.c[0],OBS.c[1],OBS.c[2]-250];yaw=OBS.a;pitch=-0.02;dist=7200;return}
  const back=KEY.KeyC,cp=Math.cos(LOOK.pitch),f=[cp*Math.cos(LOOK.yaw),cp*Math.sin(LOOK.yaw),Math.sin(LOOK.pitch)];
  let e;if(back){e=[pos[0]+f[0]*2400,pos[1]+f[1]*2400,pos[2]+f[2]*2400+200];yaw=LOOK.yaw;pitch=LOOK.pitch;dist=2400;target=[pos[0],pos[1],pos[2]+200]}
  else{const h=260*JK;e=[pos[0]+f[0]*h,pos[1]+f[1]*h,pos[2]+f[2]*h];dist=400;target=[e[0]+f[0]*400,e[1]+f[1]*400,e[2]+f[2]*400];yaw=LOOK.yaw+Math.PI;pitch=-LOOK.pitch}};

// ---- 族群：固定每 0.05 年算一次規則，畫面平滑追上去 ----
stepComps=function(dt){if(!ME)startWorld();GROW.g=null;   // M3 的觸手會從 0 節慢慢長出來；族群裡都是成體，直接全長
  SIMACC+=dt;while(SIMACC>=0.05){SIMACC-=0.05;SIM.stepWorld(0.05);checkMe()}
  const list=[];
  for(const j of SIM.JEL){if(j.me)continue;let c=SEEN.get(j.id);
    if(!c){c={id:j.id,j,p:[...toXY(j.s,j.w),(Math.random()*2-1)*800],z0:(Math.random()*2-1)*800,ph:Math.random(),rate:1,sync:1,burst:0,fl:0,cool:0,next:99,reply:-1,wth:0,tilt:[0,0],seed:Math.random()*100,lag:[0,0],hs:[0,0,1],vis:0,n:1,k:1};
c.z0=j.z;c.p[2]=j.z;SEEN.set(j.id,c)}
    c.alive=true;const t=toXY(j.s,j.w),k=1-Math.exp(-dt*5);
    if(Math.hypot(t[0]-c.p[0],t[1]-c.p[1])>7000){c.p[0]=t[0];c.p[1]=t[1]}
    c.p[0]+=(t[0]-c.p[0])*k;c.p[1]+=(t[1]-c.p[1])*k;if(j.st==='dead')j.z=Math.max(bedZ(j.s,j.w)+60,j.z-160*dt);c.p[2]+=(j.z+30*Math.sin(SIM.T*0.5+c.seed)-c.p[2])*k;c.n=j.n||1;c.k=(SIM.TIER_K[j.n]||1)*j.g.size*(j.st==='shell'||j.st==='dead'?0.78:1);c.fl=j.fl;c.ph+=0;c.ph=j.ph;
    const sw=j.st==='shell'||j.st==='dead'?0.15:0.75,lift=j.st==='shell'||j.st==='dead'?0.5:Math.max(-0.7,Math.min(1,0.42+(j.vz||0)/230))+(j.goal&&j.goal.k==='rest'?0.5:0),h=vnorm([Math.sin(j.th)*sw,-Math.cos(j.th)*sw,lift]);for(let a=0;a<3;a++)c.hs[a]+=(h[a]-c.hs[a])*(1-Math.exp(-dt*1.2));
    if((c.ot=(c.ot||0)-dt)<=0){c.ot=0.12;c.oh=hidden3(c.p)}c.occ=(c.occ||0)+((c.oh||0)-(c.occ||0))*(1-Math.exp(-dt*7));c.d=OBS.on&&EYEW?Math.hypot(c.p[0]-EYEW[0],c.p[1]-EYEW[1],c.p[2]-EYEW[2]):Math.hypot(c.p[0]-pos[0],c.p[1]-pos[1],c.p[2]-pos[2]);list.push(c)}
  for(const [id,c] of SEEN){if(!c.alive){if(c.jt)gl.deleteTexture(c.jt);SEEN.delete(id)}else c.alive=false}
  list.sort((a,b)=>a.d-b.d);COMP.length=0;
  list.forEach((c,i)=>{const on=i<NEAR_N+(OBS.on?6:0)&&c.d<(OBS.on?12500:NEAR_D);c.vis+=((on?1:0)-c.vis)*(1-Math.exp(-dt*2.5));if(c.vis>0.03&&COMP.length<NEAR_N+(OBS.on?9:3))COMP.push(c)});FARLIST=list};
var FARLIST=[];

// 看起來的樣子：狀態決定亮不亮、有沒有葉片的光
var LOOKS={primal:0.45,leaf:1,zero:0.5,shell:0.2,dead:0.15};
function kidRot(kd){const c=kd.c,ya=kd.yaw||0,cy=Math.cos(ya),sy=Math.sin(ya),Rz=[cy,sy,0,-sy,cy,0,0,0,1];if(!c||!c.hs)return Rz;
  const u=vnorm(qv(qconj(qr),c.hs)),s=Math.hypot(u[0],u[1]),co=u[2];let Rt;
  if(s<1e-5)Rt=[1,0,0,0,1,0,0,0,1];else{const x=-u[1]/s,y=u[0]/s,t=1-co;Rt=[t*x*x+co,t*x*y,-y*s,t*x*y,t*y*y+co,x*s,y*s,-x*s,co]}
  const M=[];for(let col=0;col<3;col++)for(let row=0;row<3;row++){let v=0;for(let k=0;k<3;k++)v+=Rt[k*3+row]*Rz[col*3+k];M[col*3+row]=v}return M}
kidTm=function(kd){const R=kidRot(kd),s=kd.s,g=kd.c&&kd.c.j&&kd.c.j.g,a=g&&g.aspect||1,sx=s/Math.sqrt(a),sz=s*a;   /* 2026-12-02 傘的胖瘦基因：橫向和縱向分開縮放，體積不變 */
  return new Float32Array([R[0]*sx,R[1]*sx,R[2]*sx,0,R[3]*sx,R[4]*sx,R[5]*sx,0,R[6]*sz,R[7]*sz,R[8]*sz,0,kd.o[0],kd.o[1],kd.o[2],1])};
var m3CompKids=compKids;// M3 的版本用「離主角多遠」決定畫不畫；觀察鏡頭離主角很遠，所以改成用鏡頭的距離
compKids=function(){let out;if(!OBS.on)out=m3CompKids();else{out=[];for(const c of COMP){const a=c.vis==null?1:c.vis;if(a<0.02)continue;const s=c.k*(c.sc||1)/JK,tl=toLocal(c.p,qr,pos);kidJoints(c);out.push({s,o:[tl[0],tl[1],tl[2]-s*C.Z_RIM],g:1,a:a*(1+0.9*c.fl),c,yaw:c.seed*1.7,d:Math.hypot(c.p[0]-EYEW[0],c.p[1]-EYEW[1],c.p[2]-EYEW[2])})}}for(const kd of out){const j=kd.c.j;kd.a*=(1-(kd.c.occ||0))*LOOKS[j.st];
    const R=kidRot(kd),dz=kd.s*C.Z_RIM;kd.o=[kd.o[0]-R[6]*dz,kd.o[1]-R[7]*dz,kd.o[2]+dz-R[8]*dz]}return out};
var m3KidU=kidU;var m3KidReset=kidReset;kidReset=function(o){m3KidReset(o);setLook(o,ME)};
kidU=function(o,kd){m3KidU(o,kd);if(kd.c&&kd.c.j)setLook(o,kd.c.j);if(o.u.uEye&&kd.c&&kd.c.hs){const R=kidRot(kd),e=[(EYEL[0]-kd.o[0])/kd.s,(EYEL[1]-kd.o[1])/kd.s,(EYEL[2]-kd.o[2])/kd.s];
    gl.uniform3f(o.u.uEye,R[0]*e[0]+R[1]*e[1]+R[2]*e[2],R[3]*e[0]+R[4]*e[1]+R[5]*e[2],R[6]*e[0]+R[7]*e[1]+R[8]*e[2])}};
// 沒有葉片的（原初、零葉體、空殼）不畫葉片的光粒
var m3KidParts=kidParts;kidParts=function(o,V){const K=KIDS;KIDS=K.filter(k=>k.c&&k.c.j.st==='leaf');m3KidParts(o,V);KIDS=K;setLook(o,ME)};
var m3KidSparks=kidSparks;kidSparks=function(o,V){const K=KIDS;KIDS=K.filter(k=>k.c&&k.c.j.st==='leaf'&&k.d<2600);m3KidSparks(o,V);KIDS=K;setLook(o,ME)};

// ---- 遠處的同伴：畫成發光點（傘＋幾條觸手），只有有葉片的會亮 ----
drawComps=function(eye){for(const c of FARLIST){const j=c.j,d=c.d;if(d>FAR_D||c.vis>0.97)continue;
  const fade=Math.min(1,(FAR_D-d)/8000)*(1-c.vis)*(1-(c.occ||0)),lf=j.st==='leaf',tc=tintOf(j),col=(lf?[0.55,0.74,0.96]:j.st==='zero'?[0.42,0.56,0.80]:[0.36,0.46,0.58]).map((v,i)=>v*tc[i]);
  const a=fade*(OBS.on?1.7:1)*(j.dark?0.08:1)*(lf?0.85+1.2*j.fl:j.st==='dead'||j.st==='shell'?0.18:0.42),R=172*c.k,h=c.hs;if(a<0.02)continue;
  const N=lf?14:9;for(let i=0;i<N;i++){const t=i*2.399,q=Math.sqrt((i+0.5)/N),x=Math.cos(t)*q*R,y=Math.sin(t)*q*R,z=Math.sqrt(Math.max(0,1-q*q))*R*0.8;pushP([c.p[0]+x+h[0]*z,c.p[1]+y+h[1]*z,c.p[2]+z*h[2]],R*(lf?0.42:0.3),col,a*0.5)}
  if(j.st!=='dead')for(let m=0;m<(lf?6:4);m++){const t=m*1.047+c.seed,x=Math.cos(t)*R*0.8,y=Math.sin(t)*R*0.8;for(let i=1;i<=7;i++){const s=i*R*0.75;pushP([c.p[0]+x*(1-0.06*i)-h[0]*s+Math.sin(SIM.T*0.9+i*0.7+m)*R*0.1,c.p[1]+y*(1-0.06*i)-h[1]*s,c.p[2]-h[2]*s],R*0.17,col,a*(lf?0.4:0.22)*(1-i/9))}}
  if(lf)pushP([c.p[0],c.p[1],c.p[2]],R*(2.2+3*j.fl),[0.18,0.34,0.75],a*0.14)}};
drawMembranes=function(){};drawSinks=function(){};

// ---- 你能做的事：感染、吃、融合、閃光 ----
function say(s){HINT=s;HINT_T=2.2}
function near(){if(!ME)return [];return SIM.JEL.filter(b=>b!==ME&&b.st!=='dead'&&Math.hypot(b.s-ME.s,b.w-ME.w)<SIM.touchD(ME,b)&&Math.abs((b.z||0)-pos[2])<SIM.PAR.TOUCHZ)}
function option(){if(!ME||ME.st!=='leaf')return null;const n=near();
  const e=n.filter(b=>b.st==='leaf'&&ME.n>b.n).sort((a,b)=>SIM.needEmpty(ME,a)-SIM.needEmpty(ME,b))[0];
  if(e){const k=SIM.needEmpty(ME,e);return {k:'eat',b:e,ok:SIM.canEat(ME,e),t:SIM.canEat(ME,e)?'吃':ME.empty<k?`吃不下，要 ${k} 個空的八面體，你有 ${ME.empty} 個`:'還在消化'}}
  const i=n.find(b=>b.st==='primal'||b.st==='zero');if(i)return {k:'inf',b:i,ok:SIM.canInfect(ME,i),t:SIM.canInfect(ME,i)?(i.st==='zero'?'給牠一片葉':'感染'):ME.E<=SIM.PAR.INF_E?'能量不夠感染':'還要休息一下'};
  return null}
function act(k){if(!ME)return;
  if(k==='KeyE'){const o=option();if(!o)return say('碰不到可以感染或吃的');if(!o.ok)return say(o.t);if(o.k==='eat'){SIM.eat(ME,o.b);say('牠變成零葉水母了')}else{SIM.infect(ME,o.b);say('牠長出第一片葉')}bioRing(26,0.9)}
  else if(k==='KeyQ'){if(ME.st!=='leaf'||ME.n>=16)return say(ME.n>=16?'十六葉不能再融合':'沒有葉片不能融合');const m=SIM.fuseMates(ME);if(!SIM.canFuse(ME))return say(ME.E<=SIM.PAR.FUSE_E?'能量不夠融合':'還不能融合');
    if(m.length<3)return say(`融合要四隻同階，附近還差 ${3-m.length} 隻`);SIM.fuse([ME,...m]);bioRing(60,1);say(ME.st==='leaf'?'你升了一階':'你輸了，變成零葉水母')}
  else if(k==='KeyF'){if(ME.st!=='leaf')return say('沒有葉片，發不了光');ME.fl=1;bioRing(34,0.95);for(const o of SIM.JEL)if(o!==ME&&o.st==='leaf'&&Math.hypot(o.s-ME.s,o.w-ME.w)<14&&o.reply<0)o.reply=0.5+Math.random()*1.2}
  else if(k==='KeyR'){startWorld()}}
var LASTST='';
function checkMe(){const s=ME.st+ME.n;if(s!==LASTST){if(LASTST){if(ME.st==='zero')say('你失去了葉片');if(ME.st==='shell')say('你失格了，只剩空殼');if(ME.st==='leaf'&&LASTST==='zero0')say('你拿回一片葉，裡面是別人的記憶');}
    if(ME.st==='leaf'&&NLEAF!==ME.n){setForm(ME.n);RI.ok=false}LASTST=s}
  if(ME.st==='dead'&&!DEADMSG){DEADMSG=ME.life<=0?'你老死了':'你餓死了';setTimeout(nextLife,3500)}}
// 死了換控制最近一隻有葉片的；沒有就換最近一隻原初
function nextLife(){DEADMSG='';LASTST='';const L=SIM.JEL.filter(j=>j!==ME&&j.st==='leaf'),Q=L.length?L:SIM.JEL.filter(j=>j!==ME&&j.st==='primal');if(!Q.length)return startWorld();
  Q.sort((a,b)=>Math.hypot(a.s-ME.s,a.w-ME.w)-Math.hypot(b.s-ME.s,b.w-ME.w));const c=SEEN.get(Q[0].id);if(c)Q[0].z=c.p[2];become(Q[0])}

// M3 的 draw 畫完之後處理按鍵與介面
// K：把目前畫面存成圖（不含文字介面），要在畫完的同一格存
var SHOT=false;
var m3Draw=draw;draw=function(){autoDetail();m3Draw();if(SHOT){SHOT=false;CV.toBlob(b=>{const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='m4-截圖.png';a.click()})}while(PRESS.length)onKey(PRESS.shift());drawUI()};
function onKey(k){if(k==='Tab')document.body.classList.toggle('tab');else if(k==='KeyM')document.body.classList.toggle('map');else if(k==='KeyP')paused=!paused;else if(k==='KeyK')SHOT=true;else if(k==='KeyO'){OBS.on=!OBS.on;OBS.snap=true;OBS.t=0;document.body.classList.toggle('obs',OBS.on)}else act(k)}

// ---- 省時間：第一人稱看不到自己身上的薄紗與螺線，只有按住 C 回頭看時才更新；觸手物理隔一次算一次 ----
var m3Veil=updateVeil;updateVeil=function(){if(KEY.KeyC||frameCount<5)m3Veil()};
var m3Gold=updateGold;updateGold=function(d){if(KEY.KeyC||frameCount<5)m3Gold(d)};
var m3Phys=stepPhysics,PHK=0;stepPhysics=function(dt,t){if((PHK++)&1)m3Phys(dt*1.5,t)};

// ---- 湖岸的岩壁 ----
// 只建你身邊 ±12 km 的一段，游遠了再重建。照亮它的是你自己的光：有葉片、能量高、閃光時看得比較遠。
var ROCK={P:null,buf:null,n:0,s:1e9};
var VS_ROCK='precision highp float;attribute vec3 aP;attribute vec3 aN;uniform mat4 uVP;varying vec3 vP;varying vec3 vN;void main(){vP=aP;vN=aN;gl_Position=uVP*vec4(aP,1.0);}';
var FS_ROCK='precision highp float;varying vec3 vP;varying vec3 vN;uniform vec3 uEye;uniform float uL;uniform float uIce;uniform float uK;uniform vec3 uKP;'
 +'float h(vec3 p){p=fract(mod(p,1024.0)*vec3(0.1031,0.1030,0.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}float ns(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}'
 +'float fb(vec3 p){p.z*=1.9;float r=ns(p*0.0045)*0.5+(1.0-abs(2.0*ns(p*0.011+3.0)-1.0))*0.26+(1.0-abs(2.0*ns(p*0.027+7.0)-1.0))*0.14+ns(p*0.07)*0.07+ns(p*0.18)*0.035;return r;}vec4 vor(vec2 p){vec2 i=floor(p),f=fract(p);float d1=8.0,d2=8.0;vec2 rr=vec2(0.0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y));vec2 o=vec2(h(vec3(i+g,1.0)),h(vec3(i+g,7.0)));vec2 r=g+o-f;float dd=length(r);if(dd<d1){d2=d1;d1=dd;rr=r;}else if(dd<d2)d2=dd;}return vec4(rr,d1,d2);}'
 +'void main(){vec3 L=uEye-vP;float d=length(L);L/=d;float e=2.5+d*0.004,b=fb(vP);vec3 g=vec3(fb(vP+vec3(e,0,0)),fb(vP+vec3(0,e,0)),fb(vP+vec3(0,0,e)))-b;'
 +'vec3 N=normalize(vN);if(dot(N,L)<0.0)N=-N;g-=N*dot(g,N);N=normalize(N-g*70.0/e);float dif=max(dot(N,L),0.0);dif=0.05+0.95*dif*dif;'
 +'float fall=1.0/(1.0+pow(d/(650.0+800.0*uL),2.2));float bed=0.82+0.18*sin(vP.z*0.021+9.0*ns(vP*0.0016));'
 +'vec3 c=mix(vec3(0.045,0.075,0.13),vec3(0.20,0.27,0.37),smoothstep(0.25,0.8,b))*bed;float far=0.02*exp(-d/6000.0);'
 // 冰：比岩石亮而平滑，光會透進去一點（背光面不會全黑），有一條條氣泡線與反光
 // 珊瑚：被你的光和國王的光照亮，枝尖自己微微發光；國王不在時幾乎全暗
 +'if(uIce>2.5){float tl=length(vN)-1.0,tip=clamp(tl,0.0,1.0);vec3 nrm=normalize(vN);vec3 Nc=normalize(vN);float pn=ns((vP-uKP)*0.055),po=smoothstep(0.50,0.78,pn);Nc=normalize(Nc-1.1*(vec3(ns((vP-uKP)*0.055+vec3(0.3,0,0)),ns((vP-uKP)*0.055+vec3(0,0.3,0)),ns((vP-uKP)*0.055+vec3(0,0,0.3)))-pn));vec3 K=uKP-vP;float dk=length(K);K/=dk;vec3 cc=mix(vec3(0.16,0.23,0.36),vec3(0.42,0.54,0.70),0.35*po+0.5*tip+0.2*b);if(dot(Nc,L)<0.0&&tl<0.01)Nc=-Nc;'
 // 共生珊瑚的骨骼：一圈圈往上長的生長紋（不規則、會波動），加上珊瑚蟲留下的小孔；沒有接縫
 +'vec2 K2=vP.xy-uKP.xy;float rr=length(K2);if(tl<0.01&&rr>1100.0&&rr<3600.0){float zz=vP.z-uKP.z,gb=sin(zz*0.016+10.0*ns(vP*0.0009)+3.0*ns(vP*0.004)),pit=smoothstep(0.62,0.80,ns(vP*0.085)),pit2=smoothstep(0.66,0.84,ns(vP*0.19+5.0));vec3 wq=vP*0.0045;vec3 wp=vec3(ns(wq),ns(wq+5.2),ns(wq+1.3));float mz=1.0-abs(2.0*ns(wq*2.6+wp*3.0)-1.0);cc*=(0.78+0.28*smoothstep(0.55,0.95,mz))*(0.86+0.14*gb)*(1.0-0.45*pit-0.30*pit2)*(0.88+0.24*ns(vP*0.0035));}'
 +'float me=(0.10+0.90*max(dot(normalize(Nc-g*30.0/e),L),0.0))/(1.0+pow(d/(1500.0+900.0*uL),2.0))*(0.75+0.5*uL);float kl=(0.04+0.96*max(dot(Nc,K),0.0))/(1.0+pow(dk/2600.0,2.0))*uK;'
 +'float fr=pow(1.0-abs(dot(nrm,L)),3.0);gl_FragColor=vec4(cc*(me+1.1*kl+(0.12+0.18*uK)*exp(-d/16000.0))+vec3(0.16,0.26,0.42)*fr*(0.2+0.6*uK)*exp(-d/16000.0)+vec3(0.35,0.58,0.95)*(tip*tip*(0.10+0.30*po)+max(tl-1.0,0.0)*0.9*(0.4+0.6*max(dot(nrm,L),0.0)))*uK*exp(-d/9000.0),1.0);return;}'
 +'if(uIce>1.5){float rp=sin(dot(vP.xy,vec2(0.045,0.02))+5.0*ns(vP*0.003))*0.5+0.5,gr=ns(vP*0.16)*0.6+ns(vP*0.4)*0.4,pt=ns(vP*0.0025);vec3 cs=mix(vec3(0.10,0.14,0.20),vec3(0.21,0.25,0.31),pt)*(0.72+0.18*rp+0.30*gr);'
 +'float fs=1.0/(1.0+pow(d/(800.0+900.0*uL),2.2));gl_FragColor=vec4(cs*((0.15+0.95*dif)*fs*(1.3+0.8*uL)+0.03*exp(-d/6000.0)),1.0);return;}'
 // 冰底（2026-11-29 使用者要像真實世界）：沃斯托克湖冰底是湖水凍上去的增生冰，冰晶大、非常透明、幾乎沒有氣泡（氣體變成水合物），
 // 上層（靠北、淺處凍成）零星夾著幾毫米的沉積物顆粒和約 0.5 cm 凍住的小水泡，深盆凍成的很乾淨（ESRF；Лёд и снег 2015；Royston-Bishop 2005）。
 // 所以從下面看像很深的暗色玻璃：燈照到的地方濕滑的冰面反光、融化處有扇貝狀淺凹坑；光照進冰裡，看得到懸在不同深度的顆粒（沿視線取四層，有視差），還有很淡的冰晶邊界
 +'if(uIce>0.5){vec3 Ng=normalize(vN);if(dot(Ng,L)<0.0)Ng=-Ng;vec2 pw=vP.xy+vec2(ns(vP*0.0012),ns(vP*0.0012+3.0))*600.0;vec4 sc=vor(pw/240.0);float melt=smoothstep(0.35,0.7,ns(vP*0.0009+2.0));'
 +'vec3 Ni=normalize(Ng+vec3(sc.xy*(0.30*melt+0.05),0.0)+vec3(ns(vP*0.012)-0.5,ns(vP*0.012+9.0)-0.5,0.0)*0.06);float di=max(dot(Ni,L),0.0),spec=pow(di,90.0)*1.6+pow(di,18.0)*0.10,fr=pow(1.0-max(dot(Ng,L),0.0),4.0);'
 +'vec3 V=-L;float dirt=0.25+0.75*smoothstep(0.3,0.8,ns(vP*0.0006+1.0)),inc=0.0,pock=0.0,near=exp(-d/2600.0);for(int k=1;k<=4;k++){vec3 q=vP+V*(float(k)*150.0/max(0.25,abs(V.z)));float a=1.0/(1.0+float(k)*0.7);inc+=smoothstep(0.86,0.93,ns(q*0.06))*a;pock+=smoothstep(0.91,0.97,ns(q*0.11+3.0))*a;}'
 +'vec3 q1=vP+V*(260.0/max(0.25,abs(V.z)));vec4 cr=vor(q1.xy/1100.0+7.0);float grain=(1.0-smoothstep(0.0,0.02,cr.w-cr.z))*0.5;'
 +'vec3 deep=vec3(0.018,0.045,0.095);float fi=1.0/(1.0+pow(d/(900.0+1100.0*uL),2.0));'
 +'vec3 col=deep*(0.6+0.6*di)+vec3(0.08,0.17,0.30)*di*0.45+vec3(0.72,0.86,1.0)*spec+vec3(0.14,0.24,0.40)*fr*0.25+(vec3(0.30,0.36,0.44)*inc*dirt+vec3(0.70,0.82,0.95)*pock*dirt*0.6+vec3(0.20,0.30,0.45)*grain)*near*(0.3+0.7*di);'
 +'gl_FragColor=vec4(col*fi*(0.8+0.6*uL)+deep*0.12*exp(-d/7000.0),1.0);return;}'
 +'gl_FragColor=vec4(c*(dif*fall*(1.5+0.9*uL)+far),1.0);}';
function rockN(s,z,k){return 0.5+0.28*Math.sin(s*1.7+k+z*0.9)+0.16*Math.sin(s*4.3-z*2.3+k*2)+0.1*Math.sin(s*9.1+z*5.2)}
// 冰底的高低：A 北端在融化，有融蝕的凹坑；南端在結凍，比較平。整片都在你能游到的高度之上，鏡頭不會插進去
function softPos(x){return Math.log(1+Math.exp(x*6))/6}   // 平滑的 max(0,x)，凹坑邊緣才不會折出稜角
function iceZ(s0,w0){const s=s0*3.2,w=w0*3.2,melt=1-Math.min(1,Math.max(0,(s0-40)/60)),b=Math.sin(s*0.55+w*0.21)*Math.sin(w*0.63-s*0.17),c=Math.sin(s*1.35-w*0.8+2)*Math.sin(w*1.5+s*0.4);
  return CFG.ICE_Z+190+60*b+30*c+melt*(150*softPos(Math.sin(s*1.9+1.3*Math.sin(w*0.7))*Math.sin(w*1.7+1.1*Math.sin(s*0.8))))}
var ICE={buf:null,n:0,s:1e9,w:1e9};
// ---- 湖底 ----
// 水深照地圖的數字壓成示意的高低：中央山脊淺、南盆最深。能游到的最低點跟著湖底走
floorZ=function(){return ZICE-2600-ZM*1010};
var ZROUGH=[0.7,0.45,0.6,1,0.1,1],ZSTONE=[0,0.7,1.2,1.3,0.06,1.9];   // 各區的起伏與石塊多寡（A 落石、B 礫石、C 岩塊、D 幾乎沒有、E 崩落大岩）
// 堡壘腳下整成平地
function bedMesh(s,w,z){const k=ZROUGH[z],d=Math.hypot(s-SIM.FORT.s,w-SIM.FORT.w),f=Math.min(1,Math.max(0,(d-4.2)/2.5)),S=s*3.4,W=w*3.4;
  return bedZ(s,w)*f+bedZ(SIM.FORT.s,SIM.FORT.w)*(1-f)+(0.15+0.85*f)*k*(90*Math.sin(S*0.9+W*0.4)*Math.sin(W*0.8-S*0.3)+45*Math.sin(S*2.3-W*1.1)*Math.sin(W*2.1+S))}
var BED={buf:null,n:0,s:1e9,w:1e9},STONE={buf:null,n:0};
function hash2(a,b){const x=Math.sin(a*127.1+b*311.7)*43758.5453;return x-Math.floor(x)}
function buildBed(){const out=[],R=4.8,st=0.16,C_=Math.round(2*R/st),V=[],ok=[];
  for(let i=0;i<=C_;i++)for(let j=0;j<=C_;j++){const s=ME.s-R+i*st,w=ME.w-R+j*st,p=toXY(s,w),q=Math.min(249,Math.max(1,s)),z=zoneQ(s,w);V.push([p[0],p[1],bedMesh(s,w,z)]);ok.push(w<hwE(q)+3&&w>-hwW(q)-3&&s>-2&&s<252)}
  const id=(i,j)=>i*(C_+1)+j,N=V.map(()=>[0,0,0]),tri=[];
  for(let i=0;i<C_;i++)for(let j=0;j<C_;j++){const a=id(i,j),b=id(i+1,j),c=id(i,j+1),d=id(i+1,j+1);if(ok[a]||ok[b]||ok[c]||ok[d])tri.push([a,b,c],[b,d,c])}
  for(const t of tri){const A=V[t[0]],B=sub(V[t[1]],A),E=sub(V[t[2]],A),n=[B[1]*E[2]-B[2]*E[1],B[2]*E[0]-B[0]*E[2],B[0]*E[1]-B[1]*E[0]];for(const v of t)for(let x=0;x<3;x++)N[v][x]+=n[x]}
  for(const t of tri)for(const v of t)out.push(...V[v],...vnorm(N[v]));
  if(!BED.buf)BED.buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,BED.buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(out),gl.STATIC_DRAW);BED.n=out.length/6;BED.s=ME.s;BED.w=ME.w;BED.org=ORG.join();
  // 石塊：位置由座標決定，游開再回來還在原地
  const so=[],G=0.28;for(let gs=Math.floor((ME.s-2.2)/G);gs<=(ME.s+2.2)/G;gs++)for(let gw=Math.floor((ME.w-2.2)/G);gw<=(ME.w+2.2)/G;gw++)for(let m=0;m<4;m++){const h=hash2(gs*7+m,gw*13-m);const s=(gs+hash2(gs+m*3,gw))*G,w=(gw+hash2(gs,gw+m*5))*G,z=zoneQ(s,w);if(!z||h>ZSTONE[z]/4)continue;
    const sz=(30+170*Math.pow(hash2(gs*3+m,gw*5),2.6))*(z===5?1.5:1),p=toXY(s,w),c=[p[0],p[1],bedMesh(s,w,z)+sz*0.25],sd=hash2(gs+9,gw+m)*50,P_=(a,b)=>{const t=a/6*Math.PI,f=b/8*2*Math.PI,d=[Math.sin(t)*Math.cos(f),Math.sin(t)*Math.sin(f),Math.cos(t)],q=sz*(0.78+0.3*Math.sin(d[0]*3.1+sd)*Math.sin(d[1]*2.7+sd*2)+0.2*Math.sin(d[2]*4+sd));return [c[0]+d[0]*q*1.2,c[1]+d[1]*q,c[2]+d[2]*q*0.75]};
    for(let a=0;a<6;a++)for(let b=0;b<8;b++){const q=[P_(a,b),P_(a+1,b),P_(a+1,(b+1)%8),P_(a,(b+1)%8)];for(const f of [[0,1,2],[0,2,3]])for(const v of f)so.push(...q[v],...vnorm(sub(q[v],c)))}}
  if(!STONE.buf)STONE.buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,STONE.buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(so),gl.STATIC_DRAW);STONE.n=so.length/6}
function buildIce(){const out=[],R=4.8,st=0.08,C_=Math.round(2*R/st),V=[],ok=[];
  for(let i=0;i<=C_;i++)for(let j=0;j<=C_;j++){const s=ME.s-R+i*st,w=ME.w-R+j*st,p=toXY(s,w);V.push([p[0],p[1],iceZ(s,w)]);const q=Math.min(249,Math.max(1,s));ok.push(w<hwE(q)+3&&w>-hwW(q)-3&&s>-2&&s<252)}
  const id=(i,j)=>i*(C_+1)+j,N=V.map(()=>[0,0,0]),tri=[];
  for(let i=0;i<C_;i++)for(let j=0;j<C_;j++){const a=id(i,j),b=id(i+1,j),c=id(i,j+1),d=id(i+1,j+1);if(ok[a]||ok[b]||ok[c]||ok[d])tri.push([a,b,c],[b,d,c])}
  for(const t of tri){const A=V[t[0]],B=sub(V[t[1]],A),E=sub(V[t[2]],A),n=[B[1]*E[2]-B[2]*E[1],B[2]*E[0]-B[0]*E[2],B[0]*E[1]-B[1]*E[0]];for(const v of t)for(let x=0;x<3;x++)N[v][x]+=n[x]}
  for(const t of tri)for(const v of t)out.push(...V[v],...vnorm(N[v]));
  if(!ICE.buf)ICE.buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,ICE.buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(out),gl.STATIC_DRAW);ICE.n=out.length/6;ICE.s=ME.s;ICE.w=ME.w;ICE.org=ORG.join()}
// ---- 國王的堡壘：高塔 ----
// 堡壘：輪廓參考使用者給的圓柱碉堡（筆直的塔身、頂上一圈突起、正面一列開口），但它不是蓋的，是類似珊瑚的生物和水母共生長出來的（使用者定）。
// 做法參考 GitHub 上的生長模型：coral-growth、DLA_heatSink（表面的點沿法線往外長）、domain warping（fBm 扭曲座標，再取形狀）、
//   smooth union（幾股長在一起的柱體融成一體，沒有接縫）、反應擴散的腦珊瑚溝紋（著色器裡近似）。
//   1 塔身是七股往上長的珊瑚柱融在一起：每股粗細、扭轉不同，會分開又合起來；整根軸微微彎
//   2 塔腳往外攤開成根，接到湖底　3 頂緣是一圈長歪的生長棚，上面一顆顆高矮不一的珊瑚頭（取代人造的垛口）
//   4 開口不是切出來的：邊緣不規則，周圍的骨骼長厚成一圈唇
// 裡面照蟻巢：由下往上 1 四個入口　2、3 糧倉（光球＝國王的能量）　4 育幼房　5 兵房（四個大開口，護衛各站一個，面向外）
//   6 國王的那一格（最大，四面開口，觸手垂進豎井）　7 記憶（十六個小孔＝十六片葉）
function FZ(){return SIM.fortZ()}
var TW3={H:9600,ZK:6300,ZG:5130,W:430,TOP:9450,F:4.712},FORT3={buf:null,n:0,org:''};
function vn3(x,y,z){const fl=Math.floor,X=fl(x),Y=fl(y),Z=fl(z),fx=x-X,fy=y-Y,fz=z-Z,s=t=>t*t*(3-2*t),u=s(fx),v=s(fy),w=s(fz),h=(a,b,c)=>{const q=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453;return q-fl(q)},L=(a,b,t)=>a+(b-a)*t;
  return L(L(L(h(X,Y,Z),h(X+1,Y,Z),u),L(h(X,Y+1,Z),h(X+1,Y+1,Z),u),v),L(L(h(X,Y,Z+1),h(X+1,Y,Z+1),u),L(h(X,Y+1,Z+1),h(X+1,Y+1,Z+1),u),v),w)}
function fbm3(x,y,z){return vn3(x,y,z)*0.55+vn3(x*2.1,y*2.1,z*2.1)*0.3+vn3(x*4.3,y*4.3,z*4.3)*0.15}
// 軸心：微微彎（單位同世界座標，相對塔底中心）
function towC(z){return [260*Math.sin(z*0.00042+0.7)+90*Math.sin(z*0.0011),200*Math.sin(z*0.00055+2.1)]}
// 七股柱：角度、粗細、往外凸多少、扭轉
var TSTR=(()=>{const S=[];for(let k=0;k<7;k++)S.push({a:k/7*6.2832+0.35*Math.sin(k*2.3),w:520+160*Math.sin(k*1.7),A:380+170*Math.sin(k*3.1),tw:0.00006*Math.sin(k*1.3+1),ph:k*1.9});return S})();
// 塔頂高低不平
function topAt(th){return TW3.TOP-300+650*fbm3(Math.cos(th)*1.4+4,Math.sin(th)*1.4,9)}
function towR(th,z){const zc=Math.max(-300,Math.min(TW3.TOP+600,z));let R=1980-70*Math.max(0,Math.min(1,zc/9200));
  R+=950*Math.exp(-Math.max(0,zc+200)/520);   // 塔腳攤開
  // 幾股柱融在一起：取平滑的最大值（smooth max），柱與柱之間是凹下去的溝
  let e=0,mb=0;for(const s of TSTR){const a=s.a+zc*s.tw,d=Math.atan2(Math.sin(th-a),Math.cos(th-a))*R,g=Math.exp(-(d/s.w)*(d/s.w)),amp=s.A*(0.65+0.35*Math.sin(zc*0.0007+s.ph));e+=Math.exp(4*(amp*g)/300);mb=Math.max(mb,g)}R+=300*Math.log(e/7)/4+40;
  // 中段柱子分開：柱與柱之間裂成深溝，柱本身往外鼓；再往上又合起來（上面還有一段較淺的分開）
  const sep=620*Math.exp(-Math.pow((zc-3900)/1500,2))+380*Math.exp(-Math.pow((zc-7300)/650,2));R+=0.35*sep*mb-sep*Math.pow(1-mb,1.5);R=Math.max(R,1650);
  // 扭曲過的 fBm：表面不平整、局部鼓起
  const cx=Math.cos(th),cy=Math.sin(th),wz=zc*0.00042,w1=fbm3(cx*1.1+3,cy*1.1,wz),w2=fbm3(cx*1.1,cy*1.1+7,wz+2);R+=380*(fbm3(cx*1.6+2.2*w1,cy*1.6+2.2*w2,wz*1.6)-0.5);
  if(zc>8750){const t=Math.min(1,(zc-8750)/260),lip=150+120*fbm3(cx*2.3,cy*2.3,5);R+=t*t*lip}   // 頂緣：長歪的生長棚
  return R}
// 開口：邊緣不規則（像被長出來的骨骼圍起來），周圍一圈唇
var DOORS={door:1,guard:1,king:1};
var ROOMS=(()=>{const R=[],F=TW3.F,Q=Math.PI/2;let sd=11;const rd=()=>{sd=(sd*16807)%2147483647;return sd/2147483647},add=(z,a,w,h,kind)=>R.push({z,a,w,h,kind,s1:rd()*6.28,s2:rd()*6.28,k1:0.10+0.08*rd(),k2:0.05+0.06*rd(),top:0.25+0.25*rd()});
  for(let i=0;i<4;i++)add(560+80*Math.sin(i*2.1),F+i*Q+0.12*Math.sin(i*3.3),440,620,'door');
  add(2050,F+0.16,260,330,'front');add(3420,F-0.12,200,300,'front');   // 正門上面兩個開口（照參考圖的那一列）
  const ring=(z,n,w,h,kind,off)=>{for(let i=0;i<n;i++){const a=F+off+i/n*6.2832+0.12*Math.sin(i*5.1+z),da=Math.atan2(Math.sin(a-F),Math.cos(a-F));if(Math.abs(da)<0.45)continue;add(z+130*Math.sin(i*2.7+z*0.01),a,w*(0.8+0.4*rd()),h*(0.8+0.4*rd()),kind)}};
  ring(1850,8,150,220,'food',0.4);ring(3050,7,150,220,'food',0.1);ring(4250,9,120,180,'young',0.3);
  for(let i=0;i<4;i++)add(TW3.ZG+[60,-40,30,-70][i],F+i*Q+[0.07,-0.05,0.04,-0.06][i],[380,320,350,330][i],[470,420,440,460][i],'guard');
  for(let i=0;i<4;i++)add(TW3.ZK+[180,-220,90,-60][i],F+Q/2+0.45+i*Q+[0.18,-0.1,0.05,-0.22][i],[880,640,760,700][i],[620,760,690,580][i],'king');
  for(let i=0;i<16;i++)add(7700+170*Math.sin(i*1.9),F+0.2+i/16*6.2832,80,150,'mem');
  return R})();
// 不規則的邊：rho<1 在裡面；上半部稍微收尖（長出來的拱）
function rhoOf(q,u,v,g){const x=u/(q.w*g),y=v/(q.h*g),p=Math.atan2(y,x),b=1+q.k1*Math.sin(3*p+q.s1)+q.k2*Math.sin(5*p+q.s2)+(y>0?-q.top*0.35*Math.pow(Math.abs(x),1.5)*y:0);return Math.hypot(x,y)/b}
function roomAt(th,z,g){for(const q of ROOMS){const dz=z-q.z;if(Math.abs(dz)>q.h*g*1.3)continue;const d=Math.atan2(Math.sin(th-q.a),Math.cos(th-q.a))*towR(q.a,q.z);if(Math.abs(d)>q.w*g*1.3)continue;if(rhoOf(q,d,dz,g)<1)return q}return null}
function lipAt(th,z){let best=0;for(const q of ROOMS){const dz=z-q.z;if(Math.abs(dz)>q.h*1.6)continue;const d=Math.atan2(Math.sin(th-q.a),Math.cos(th-q.a))*towR(q.a,q.z);if(Math.abs(d)>q.w*1.6)continue;const r=rhoOf(q,d,dz,1);if(r>=1&&r<1.45)best=Math.max(best,Math.sin((r-1)/0.45*Math.PI)*(q.kind==='king'||q.kind==='door'?120:q.kind==='guard'?95:55))}return best}
function outline(q){const o=[],N=q.w>300?40:22;for(let i=0;i<N;i++){const p=i/N*6.2832;let lo=0.2,hi=2;for(let k=0;k<18;k++){const m=(lo+hi)/2;if(rhoOf(q,Math.cos(p)*m*q.w,Math.sin(p)*m*q.h,1)<1)lo=m;else hi=m}o.push([Math.cos(p)*lo*q.w,Math.sin(p)*lo*q.h])}return o}
function buildFort(){const out=[],c0=toXY(SIM.FORT.s,SIM.FORT.w),zb=bedZ(SIM.FORT.s,SIM.FORT.w);let seed=7;const rd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
  const vt=(p,n,t)=>out.push(p[0]+c0[0],p[1]+c0[1],p[2]+zb,n[0]*(1+t),n[1]*(1+t),n[2]*(1+t));
  const tri=(a,b,c,t=0)=>{const u=sub(b,a),v=sub(c,a),n=vnorm([u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]);vt(a,n,t);vt(b,n,t);vt(c,n,t)};
  const quad=(a,b,c,d,t)=>{tri(a,b,c,t);tri(a,c,d,t)};
  const frame=d=>{const u=vnorm(Math.abs(d[2])<0.9?[-d[1],d[0],0]:[0,-d[2],d[1]]);return [u,[d[1]*u[2]-d[2]*u[1],d[2]*u[0]-d[0]*u[2],d[0]*u[1]-d[1]*u[0]]]};
  const tube=(a,b,ra,rb,ta,tb,S=7)=>{const d=vnorm(sub(b,a)),[u,v]=frame(d);for(let i=0;i<S;i++){const n=x=>[0,1,2].map(k=>u[k]*Math.cos(x)+v[k]*Math.sin(x)),n0=n(i/S*6.2832),n1=n((i+1)/S*6.2832),A=a.map((x,k)=>x+n0[k]*ra),B=a.map((x,k)=>x+n1[k]*ra),E=b.map((x,k)=>x+n1[k]*rb),F=b.map((x,k)=>x+n0[k]*rb);vt(A,n0,ta);vt(B,n1,ta);vt(E,n1,tb);vt(A,n0,ta);vt(E,n1,tb);vt(F,n0,tb)}};
  const ball=(p,r,t,S=7)=>{const q=(a,b)=>[Math.sin(a)*Math.cos(b),Math.sin(a)*Math.sin(b),Math.cos(a)];for(let a=0;a<5;a++)for(let b=0;b<S;b++){const Q=[q(a/5*3.1416,b/S*6.2832),q((a+1)/5*3.1416,b/S*6.2832),q((a+1)/5*3.1416,(b+1)/S*6.2832),q(a/5*3.1416,(b+1)/S*6.2832)];for(const f of [0,1,2,0,2,3])vt(p.map((x,k)=>x+Q[f][k]*r),Q[f],t)}};
  // 長在上面的小珊瑚（枝狀，尖端微微發光）
  const grow=(p,dir,len,r,dep,D0)=>{const q=p.map((x,k)=>x+dir[k]*len),e=r*0.9,tip=x=>Math.pow(1-x/D0,3),ov=r*0.35;tube(p.map((x,k)=>x-dir[k]*ov),q.map((x,k)=>x+dir[k]*ov),r,e,tip(dep),tip(dep-1),6);if(dep<=1){ball(q,e*1.05,1,6);return}
    const fork=rd()<0.36,mk=()=>{const j=fork?0.7:0.25,a=rd()*6.283;return vnorm([dir[0]+Math.cos(a)*j,dir[1]+Math.sin(a)*j,dir[2]+0.18])};if(!fork)return grow(q,mk(),len*0.96,e,dep-1,D0);for(let i=0;i<2;i++)grow(q,mk(),len*(0.8+0.15*rd()),e*0.82,dep-1-(rd()<0.3?1:0),D0)};
  const P3=(th,z,r)=>{const c=towC(z);return [c[0]+Math.cos(th)*r,c[1]+Math.sin(th)*r,z]};
  const at=(q,u,v,f)=>{const R=towR(q.a,q.z),th=q.a+u/R,z=q.z+v;return P3(th,z,towR(th,z)-f)};
  // 外皮與豎井：先算格點，再用相鄰格點的差算法線（才看得到柱與柱之間的溝）
  const skin=(NT,dz,z0,z1,inner,topF)=>{const NZ=Math.ceil((z1-z0)/dz),G=[];for(let k=0;k<=NZ;k++){const row=[];for(let i=0;i<=NT;i++){const th=i/NT*6.28319,z=Math.min(topF?topF(th):z1,z0+k*dz),R=towR(th,z);row.push({th,z,p:P3(th,z,inner?Math.min(R,2000)-TW3.W:R+lipAt(th,z))})}G.push(row)}
    const N=(k,i)=>{const a=G[k][(i+1)%NT],b=G[k][(i+NT-1)%NT],c=G[Math.min(NZ,k+1)][i],d=G[Math.max(0,k-1)][i],u=sub(a.p,b.p),v=sub(c.p,d.p),n=vnorm([u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]);return inner?n.map(x=>-x):n};
    for(let k=1;k<=NZ;k++)for(let i=0;i<NT;i++){const a=G[k-1][i],b=G[k-1][i+1],c=G[k][i+1],d=G[k][i],q=roomAt((a.th+b.th)/2,(a.z+d.z)/2,1);if(q&&(!inner||DOORS[q.kind]))continue;
      const na=N(k-1,i),nb=N(k-1,(i+1)%NT),nc=N(k,(i+1)%NT),nd=N(k,i);vt(a.p,na,0);vt(b.p,nb,0);vt(c.p,nc,0);vt(a.p,na,0);vt(c.p,nc,0);vt(d.p,nd,0)}};
  skin(240,55,-300,TW3.TOP+400,false,topAt);skin(96,120,-260,9100,true);
  // 開口的側壁（往裡長的骨骼），淺的孔有底，裡面放房間的東西
  for(const q of ROOMS){const L=outline(q),open=DOORS[q.kind],Rq=towR(q.a,q.z),dep=open?Rq-Math.min(Rq,2000)+TW3.W+40:Math.min(300,q.w*1.6);
    for(let i=0;i<L.length;i++){const a=L[i],b=L[(i+1)%L.length];quad(at(q,a[0],a[1],-20),at(q,b[0],b[1],-20),at(q,b[0]*0.92,b[1]*0.92,dep),at(q,a[0]*0.92,a[1]*0.92,dep),0)}
    if(open)continue;const C_=at(q,0,0,dep);for(let i=0;i<L.length;i++){const a=L[i],b=L[(i+1)%L.length];tri(C_,at(q,b[0]*0.92,b[1]*0.92,dep),at(q,a[0]*0.92,a[1]*0.92,dep),0)}
    const pin=(u,v,d)=>at(q,u,v,d);
    if(q.kind==='food')for(let n=0;n<4;n++)ball(pin((n%2-0.5)*q.w*0.8,-q.h*0.5+(n>1?100:0),dep*0.62),46+14*rd(),1.55,6);
    if(q.kind==='young')for(let n=0;n<3;n++)ball(pin((rd()-0.5)*q.w*0.8,(-0.4+0.3*rd())*q.h,dep*0.6),26+12*rd(),0.9,6);
    if(q.kind==='mem')ball(pin(0,0,dep*0.55),42,1.7,6)}
  // 頂上：生長棚頂面，一顆顆高矮不一、往外歪的珊瑚頭，中間凹下去（取代人造的垛口）
  {const N=80;for(let n=0;n<N;n++){const a=n/N*6.2832,b=(n+1)/N*6.2832,za=topAt(a),zb2=topAt(b),Ra=towR(a,za),Rb=towR(b,zb2),zc=TW3.TOP-700;quad(P3(a,za,Ra),P3(a,za-300,Ra*0.55),P3(b,zb2-300,Rb*0.55),P3(b,zb2,Rb),0);quad(P3(a,za-300,Ra*0.55),P3(a,zc,0),P3(b,zc,0),P3(b,zb2-300,Rb*0.55),0)}
    {let a=0.3;while(a<6.2+0.3){const z=topAt(a),R=towR(a,z)-110-60*rd(),big=rd()<0.3,h=(big?620:120)+(big?520:340)*Math.pow(rd(),1.4),r0=(big?210:110)+90*rd(),c=P3(a,z-80,R),lean=0.15+0.35*rd(),t=[c[0]+Math.cos(a)*h*lean,c[1]+Math.sin(a)*h*lean,z+h];tube(c,t,r0,r0*(0.6+0.3*rd()),0,0.1,9);ball(t,r0*0.8,0.15,9);
      if(rd()<0.5)ball(P3(a+0.06,z+40,R-120),90+60*rd(),0.05,7);if(rd()<0.45)grow(t,vnorm([Math.cos(a)*0.4,Math.sin(a)*0.4,1]),70,30,3,3);a+=(r0*1.6+(rd()<0.35?500+500*rd():60*rd()))/R}}}
  // 生長棚下面一圈長出來的瘤，大小不一、有的合在一起
  for(let n=0;n<44;n++){const a=n/44*6.2832+0.05*Math.sin(n*3.3),z=8800+90*Math.sin(n*1.7)+60*rd(),R=towR(a,z);ball(P3(a,z,R+20),55+70*rd(),0.05,7)}
  // 往外伸的生長棚（像層孔菌）：三層，各佔一段弧，邊緣不齊，避開開口
  for(const [zs,a0,a1,P] of [[2700,2.0,3.4,620],[4500,0.25,1.3,480],[7300,4.3,5.6,720]]){const N=44;let prev=null;
    for(let n=0;n<=N;n++){const a=a0+(a1-a0)*n/N,f=Math.pow(Math.sin(Math.PI*n/N),0.7)*(0.7+0.6*fbm3(Math.cos(a)*3,Math.sin(a)*3,zs*0.001)),zz=zs+120*Math.sin(a*3+zs),R=towR(a,zz)-40,o=R+P*f,
      cur={top:P3(a,zz,R),tip:P3(a,zz+50*f,o),und:P3(a,zz-110*f,o-80*f),bot:P3(a,zz-300,R-20)};
      if(prev){quad(prev.top,prev.tip,cur.tip,cur.top,0);quad(prev.tip,prev.und,cur.und,cur.tip,0);quad(prev.und,prev.bot,cur.bot,cur.und,0)}prev=cur;
      if(n%5===2&&f>0.4)ball(P3(a,zz+20,o-40),50+50*f,0.04,6)}}
  // 牆上零星長著的小珊瑚與瘤，塔腳最多
  for(let n=0;n<90;n++){const a=rd()*6.2832,z=Math.pow(rd(),1.8)*8600,R=towR(a,z),c=P3(a,z,R-10);if(roomAt(a,z,1.3))continue;if(rd()<0.55)ball(c,40+60*rd(),0.04,6);else grow(c,vnorm([Math.cos(a)*0.8,Math.sin(a)*0.8,0.9]),60+40*rd(),26+14*rd(),3+Math.floor(rd()*2),4)}
  // 國王那一格的地面：一圈環形平台，中間留洞讓觸手垂進豎井
  {const z=TW3.ZK-1120,Ri=1050,N=72;for(let n=0;n<N;n++){const a=n/N*6.2832,b=(n+1)/N*6.2832,Ro=x=>Math.min(towR(x,z),2000)-TW3.W+60;quad(P3(a,z,Ri),P3(b,z,Ri),P3(b,z,Ro(b)),P3(a,z,Ro(a)),0);quad(P3(a,z-170,Ri),P3(a,z-170,Ro(a)),P3(b,z-170,Ro(b)),P3(b,z-170,Ri),0);tube(P3(a,z-40,Ri),P3(b,z-40,Ri),95,95,0.25,0.25,6)}
    for(let n=0;n<16;n++){const a=(n+0.5)/16*6.2832;ball(P3(a,z+70,Ri+30),52,1.5,6)}}
  // 兵房：四個崗位下面各一塊長出來的平台，護衛就停在上面
  for(let i=0;i<4;i++){const a=TW3.F+i*Math.PI/2,c=P3(a,TW3.ZG-560,1120);for(let n=0;n<10;n++){const x=n/10*6.2832,y=(n+1)/10*6.2832,r=x=>400+60*Math.sin(x*3+i);quad([c[0]+Math.cos(x)*r(x),c[1]+Math.sin(x)*r(x),c[2]],[c[0]+Math.cos(y)*r(y),c[1]+Math.sin(y)*r(y),c[2]],[c[0]+Math.cos(y)*r(y)*0.7,c[1]+Math.sin(y)*r(y)*0.7,c[2]-260],[c[0]+Math.cos(x)*r(x)*0.7,c[1]+Math.sin(x)*r(x)*0.7,c[2]-260],0);tri(c,[c[0]+Math.cos(y)*r(y),c[1]+Math.sin(y)*r(y),c[2]],[c[0]+Math.cos(x)*r(x),c[1]+Math.sin(x)*r(x),c[2]],0)}}
  // 豎井裡一圈往上繞的坡道
  for(let n=0;n<150;n++){const z=-100+n*34,a=n*0.21,R=Math.min(towR(a,z),2000)-TW3.W-60;tube(P3(a,z,R),P3(a+0.21,z+34,Math.min(towR(a+0.21,z+34),2000)-TW3.W-60),85,85,0,0,5)}
  // 塔腳：掉下來的珊瑚塊與珊瑚礁
  for(let n=0;n<30;n++){const a=rd()*6.2832,R=2900+900*rd(),s=80+110*rd(),c=P3(a,-60,R);ball(c,s,0.04,7)}
  for(let n=0;n<50;n++){const a=rd()*6.28,R=4200+2800*rd();grow([Math.cos(a)*R,Math.sin(a)*R,-120],vnorm([(rd()-0.5)*0.6,(rd()-0.5)*0.6,1]),110+80*rd(),56+32*rd(),6,6)}
  if(!FORT3.buf)FORT3.buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,FORT3.buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(out),gl.STATIC_DRAW);FORT3.n=out.length/6;FORT3.org=ORG.join()}
// 塔牆擋得住你：入口、兵房和國王那一格的開口進得去
function hitWall(x,y,z){const c0=toXY(SIM.FORT.s,SIM.FORT.w),Z=z-bedZ(SIM.FORT.s,SIM.FORT.w);if(Z>TW3.TOP+700||Z<-300)return null;const cc=towC(Z),X=x-c0[0]-cc[0],Y=y-c0[1]-cc[1],d=Math.hypot(X,Y);if(d>5200)return null;const th=Math.atan2(Y,X),R=towR(th,Z),q=roomAt(th,Z,0.8);
  if(q&&DOORS[q.kind])return null;const W=Math.max(TW3.W,R-2000+TW3.W),m=230,o=R+m,n=R-W-m;if(d>=o||d<=n)return null;const r=d>R-W/2?o:Math.max(50,n);return [c0[0]+cc[0]+X/(d||1)*r,c0[1]+cc[1]+Y/(d||1)*r]}
// 塔會擋住後面的水母：從眼睛到牠的線上有沒有穿過塔牆
function hidden3(p){const c0=toXY(SIM.FORT.s,SIM.FORT.w),zb=bedZ(SIM.FORT.s,SIM.FORT.w),e=EYEW;if(!e||Math.hypot(e[0]-c0[0],e[1]-c0[1])>30000)return 0;const N=56;
  const ex=e[0]-c0[0],ey=e[1]-c0[1],dx=p[0]-e[0],dy=p[1]-e[1],A=dx*dx+dy*dy||1,t0=Math.max(0,Math.min(1,-(ex*dx+ey*dy)/A));if(Math.hypot(ex+dx*t0,ey+dy*t0)>4800)return 0;
  const half=5000/Math.sqrt(A),a=Math.max(0,t0-half),b=Math.min(1,t0+half);for(let i=0;i<=N;i++){const t=a+(b-a)*i/N,Z=e[2]+(p[2]-e[2])*t-zb;if(Z<-200||Z>TW3.TOP)continue;const cc=towC(Z),X=ex+dx*t-cc[0],Y=ey+dy*t-cc[1],d=Math.hypot(X,Y),th=Math.atan2(Y,X),R=towR(th,Z),W=Math.max(TW3.W,R-2000+TW3.W);if(d<R&&d>R-W){const q=roomAt(th,Z,1);if(!(q&&DOORS[q.kind]))return 1}}
  return 0}
drawIce=function(){};   // M3 的冰頂只有裂紋線，改用上面的冰面
function buildRock(){const out=[],ds=0.12,dz=190,z0=-2700,z1=CFG.ICE_Z+640,nz=Math.ceil((z1-z0)/dz);
  const strip=(f,a0,a1,step,k)=>{const C_=Math.round((a1-a0)/step),V=[];for(let i=0;i<=C_;i++)for(let j=0;j<=nz;j++)V.push(f(a0+i*step,z0+j*dz));
    const id=(i,j)=>i*(nz+1)+j,N=V.map(()=>[0,0,0]),tri=[];for(let i=0;i<C_;i++)for(let j=0;j<nz;j++)tri.push([id(i,j),id(i+1,j),id(i,j+1)],[id(i+1,j),id(i+1,j+1),id(i,j+1)]);
    for(const t of tri){const A=V[t[0]],B=sub(V[t[1]],A),D=sub(V[t[2]],A),n=[B[1]*D[2]-B[2]*D[1],B[2]*D[0]-B[0]*D[2],B[0]*D[1]-B[1]*D[0]];for(const v of t)for(let x=0;x<3;x++)N[v][x]+=n[x]}
    for(const t of tri)for(const v of t)out.push(...V[v],...vnorm(N[v]))};
  const s0=Math.max(0.5,ME.s-5),s1=Math.min(249.5,ME.s+5);
  // 能游到的邊界外再退 0.8 km，身體和鏡頭才不會插進石頭裡
  const pt=(s,w,z)=>{const p=toXY(s,w);return [p[0],p[1],z]};
  strip((s,z)=>pt(s,hwE(s)+0.24+0.30*rockN(s*3.4,z*0.004,1),z),s0,s1,ds,1);
  strip((s,z)=>pt(s,-hwW(s)-0.24-0.30*rockN(s*3.4,z*0.004,4),z),s0,s1,ds,4);
  if(Math.abs(ME.s-LAKE.ISL.s)<16)strip((t,z)=>{const r=0.88+0.07*rockN(t*8,z*0.004,7);return pt(LAKE.ISL.s+Math.cos(t)*LAKE.ISL.a*r,LAKE.ISL.w+Math.sin(t)*LAKE.ISL.b*r,z)},0,6.3,0.05,7);
  if(!ROCK.buf)ROCK.buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,ROCK.buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(out),gl.STATIC_DRAW);ROCK.n=out.length/6;ROCK.s=ME.s;ROCK.org=ORG.join()}
var m3Floor=drawFloor;drawFloor=function(VP,eye){if(!ME)return;if(Math.hypot(ME.s-BED.s,ME.w-BED.w)>1.2||BED.org!==ORG.join())buildBed();if(FORT3.org!==ORG.join())buildFort();const fk=SIM.KING;if(Math.abs(ME.s-ROCK.s)>1.4||ROCK.org!==ORG.join())buildRock();if(Math.hypot(ME.s-ICE.s,ME.w-ICE.w)>1.2||ICE.org!==ORG.join())buildIce();
  if(!ROCK.P)ROCK.P=compile(VS_ROCK,FS_ROCK);const o=ROCK.P;gl.useProgram(o.p);gl.uniformMatrix4fv(o.u.uVP,false,VP);gl.uniform3fv(o.u.uEye,eye);gl.uniform1f(o.u.uK,fk?0.6+0.4*fk.E+1.2*fk.fl:0.12);const kc=toXY(SIM.FORT.s,SIM.FORT.w);gl.uniform3f(o.u.uKP,kc[0],kc[1],FZ());gl.uniform1f(o.u.uL,ME.st==='leaf'?(0.5+0.5*ME.E+1.6*ME.fl)*(ME.dark?0.25:1):0.15);
  // M3 的場景緩衝沒有深度，所以先畫到自己有深度的緩衝（前面的石頭擋住後面的），再加進場景
  envBuf();gl.bindFramebuffer(gl.FRAMEBUFFER,ENV.f);gl.viewport(0,0,ENV.w,ENV.h);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  for(const [m,ice] of [[ROCK,0],[STONE,0],[BED,2],[ICE,1],[FORT3,3]]){if(!m.n||(ice===3&&Math.hypot(ME.s-SIM.FORT.s,ME.w-SIM.FORT.w)>16))continue;gl.uniform1f(o.u.uIce,ice);attr(o.a.aP,m.buf,3,24,0);attr(o.a.aN,m.buf,3,24,12);gl.drawArrays(gl.TRIANGLES,0,m.n)}if(typeof cvDrawEnv==='function')cvDrawEnv(o);off(o);
  gl.bindFramebuffer(gl.FRAMEBUFFER,FB.s.f);gl.viewport(0,0,FB.W,FB.H);gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
  const c=P.copy;gl.useProgram(c.p);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,ENV.t);gl.uniform1i(c.u.uTex,0);fsq(c)};
var ENV={w:0,h:0};
function envBuf(){if(ENV.w===FB.W&&ENV.h===FB.H)return;if(ENV.f){gl.deleteFramebuffer(ENV.f);gl.deleteTexture(ENV.t);gl.deleteRenderbuffer(ENV.d)}
  ENV={w:FB.W,h:FB.H,f:gl.createFramebuffer(),t:gl.createTexture(),d:gl.createRenderbuffer()};gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,ENV.t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,ENV.w,ENV.h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  gl.bindRenderbuffer(gl.RENDERBUFFER,ENV.d);gl.renderbufferStorage(gl.RENDERBUFFER,isGL2?gl.DEPTH_COMPONENT24:gl.DEPTH_COMPONENT16,ENV.w,ENV.h);
  gl.bindFramebuffer(gl.FRAMEBUFFER,ENV.f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,ENV.t,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,ENV.d);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)console.warn('env framebuffer')}

// ---- 自動調整細節：低於 36 fps 就少畫完整模型（最少 3 隻），高於 54 fps 再加回來（最多 9 隻）。只改畫法，不改模擬的隻數 ----
var QT=0,QN=0;
function autoDetail(){QT+=deltaTime;QN++;if(QT<1000)return;const f=QN*1000/QT;QT=0;QN=0;if(document.hidden||f<4)return;if(f<36)NEAR_N=Math.max(3,NEAR_N-1);else if(f>54)NEAR_N=Math.min(9,NEAR_N+1)}
