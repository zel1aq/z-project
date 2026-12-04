// ================= 逃與追：提示靠經驗學會（2026-11-29 使用者：一葉逃四葉、四葉逃十六葉；一開始要保護；提示要努力才有，想新方案；要有趣） =================
// 依據：交接檔「推對的詞才出現字幕」的情境（融合前四隻同步閃的那一串、吃同類前閃的那一串）、支柱 1（看得到的都可能是假的）。
//   獵食的一方追上去之前會閃「獵食的那一串」：三下急促的短閃（這個樣子是 Claude 定的，交接檔只說有這一串）。
//   你一開始只認得一葉的節拍（你自己就是一葉）。
//   學會四葉／十六葉的節拍：第一次游近、被你的光照到、看清牠的身體。之後遠處那種拍數的光才會標出來。
//   學會獵食的那一串：第一次被追過又逃掉，或親眼看到附近有一隻被吃掉。之後有東西盯上你，畫面邊緣會亮起指向牠的光，加上心跳聲。
var CHS={tiers:{1:true},hunt:false,huntBy:null,huntT:0,escT:0,zeroSeen:new Set(),beat:0};
var CHE=document.createElement('canvas');CHE.id='edge';CHE.style.cssText='position:fixed;inset:0;z-index:4;pointer-events:none';document.body.appendChild(CHE);var CHX=CHE.getContext('2d');
function chLearn(key,title,body){if(key==='hunt'){if(CHS.hunt)return;CHS.hunt=true}else{if(CHS.tiers[key])return;CHS.tiers[key]=true}
  BN.innerHTML=`<b>學會了</b><span>${title}</span><em>${body}</em>`;BN.classList.add('on');clearTimeout(SP.bt);SP.bt=setTimeout(()=>BN.classList.remove('on'),5200)}
// 這一生學到的提示，死了也記得（交接檔：讀過的、推出來的東西留在玩家腦中）
function chStep(dt){if(!ME||SP.over)return;const t=llNow();
  // 獵食的那一串：追著獵物（不是在逃）的水母，每 2.5 秒閃三下急促的短閃
  for(const j of SIM.JEL){if(j.st!=='leaf'||j===ME||j.dark)continue;const b=j.tgt;if(!b||j.flee||b.st!=='leaf'||b.n>=j.n){j.huntPh=0;continue}
    j.huntPh=(j.huntPh||0)+dt;const u=j.huntPh%2.5;if(u<0.5&&!LL.speech.get(j.id))j.fl=(u%0.16)<0.08?1:0.05}
  // 學會階層的節拍：游近看清身體
  if(frameCount%10===0)for(const c of FARLIST){const j=c.j;if(j.st!=='leaf'||c.d>=LL.LIT||ME.dark||(c.occ||0)>0.5||(c.vis||0)<0.5)continue;
    if(j.n===4)chLearn(4,'四葉的節拍','你看清了一隻四葉的身體。之後遠處說 2 拍的光，就是至少四葉');
    if(j.n===16)chLearn(16,'十六葉的節拍','你看清了一隻十六葉的身體。之後遠處說 1 拍的光，就是十六葉')}
  // 被盯上、逃掉
  let by=null,bd=1e9;for(const j of SIM.JEL)if(j.tgt===ME&&!j.flee&&j.st==='leaf'){const d=Math.hypot(j.s-ME.s,j.w-ME.w);if(d<bd){bd=d;by=j}}
  if(by&&bd<7){CHS.huntBy=by;CHS.huntD=bd;CHS.escT=0}else if(CHS.huntBy){CHS.escT+=dt;if(CHS.escT>4){if(ME.st==='leaf')chLearn('hunt','獵食的那一串','你被追過又逃掉了。之後有東西盯上你，畫面邊緣會亮起來');CHS.huntBy=null}}
  if(!by)CHS.huntD=99;
  // 親眼看到附近有一隻被吃掉
  if(frameCount%5===0)for(const c of FARLIST){const j=c.j;if(j.st==='zero'&&c.d<6000&&!CHS.zeroSeen.has(j.id)){CHS.zeroSeen.add(j.id);if(SIM.T-(j.lastHurt||-99)<2&&(c.vis||0)>0.3)chLearn('hunt','獵食的那一串','你看到一隻被吃掉了，牠被吃之前，追牠的那隻一直在閃三下急促的光。之後有東西盯上你，畫面邊緣會亮起來')}}}

// ---- 被盯上：畫面邊緣指向牠的光（只有學會了、而且牠的光看得到才有），越近越亮；心跳越來越快 ----
function chEdge(dt){const W=innerWidth,H=innerHeight,pd=Math.min(devicePixelRatio||1,1.5);if(CHE.width!==Math.round(W*pd)){CHE.width=Math.round(W*pd);CHE.height=Math.round(H*pd)}
  CHX.setTransform(pd,0,0,pd,0,0);CHX.clearRect(0,0,W,H);const j=CHS.huntBy;if(!j||SP.over||OBS.on||j.dark||!LASTVP)return;   /* 2026-12-02：方向弧一開始就有（看得到獵食的那一串才亮），心跳聲才要學會 */const c=SEEN.get(j.id);if(!c)return;
  const M=LASTVP,p=c.p,w=M[3]*p[0]+M[7]*p[1]+M[11]*p[2]+M[15];let x=(M[0]*p[0]+M[4]*p[1]+M[8]*p[2]+M[12])/Math.abs(w),y=(M[1]*p[0]+M[5]*p[1]+M[9]*p[2]+M[13])/Math.abs(w);if(w<0){x=-x;y=-y}
  const on=Math.abs(x)<0.95&&Math.abs(y)<0.95&&w>0;const k=Math.max(0.15,Math.min(1,1.3-CHS.huntD/6)),a=Math.atan2(-y,x);
  if(!on){const R=Math.min(W,H)*0.5,cx=W/2,cy=H/2,ex=cx+Math.cos(a)*W*0.48,ey=cy+Math.sin(a)*H*0.48;const g=CHX.createRadialGradient(ex,ey,0,ex,ey,R*0.6);g.addColorStop(0,`rgba(200,220,255,${0.45*k})`);g.addColorStop(1,'rgba(0,0,0,0)');CHX.fillStyle=g;CHX.fillRect(0,0,W,H);
    CHX.save();CHX.translate(cx+Math.cos(a)*(W*0.5-36),cy+Math.sin(a)*(H*0.5-36));CHX.rotate(a);CHX.strokeStyle=`rgba(240,246,255,${0.5+0.5*k})`;CHX.lineWidth=2;CHX.beginPath();CHX.moveTo(-10,-10);CHX.lineTo(4,0);CHX.lineTo(-10,10);CHX.stroke();CHX.restore()}
  // 心跳
  CHS.beat-=dt;if(CHS.hunt&&CHS.beat<=0&&LLN.sound&&LLN.ac&&isFinite(k)){CHS.beat=1.3-0.95*k;const T=LLN.ac.currentTime;for(const [dt2,f] of [[0,58],[0.16,52]]){const o=LLN.ac.createOscillator(),g=LLN.ac.createGain();o.frequency.value=f;g.gain.setValueAtTime(0,T+dt2);g.gain.linearRampToValueAtTime(0.5*k,T+dt2+0.02);g.gain.exponentialRampToValueAtTime(0.001,T+dt2+0.22);o.connect(g);g.connect(LLN.out);o.start(T+dt2);o.stop(T+dt2+0.3)}}}

// ---- 遠處的記號、判讀：還不認得的節拍只是一道光 ----
var chRead0=llRead;llRead=function(d,L,near){const r=chRead0(d,L,near),t=L;if(!CHS.tiers[t]&&!near){r.min='還不認得這種節拍';r.unknown=true}return r};
var chDraw0=draw;draw=function(){chDraw0();if(!ME)return;const dt=Math.min(0.1,deltaTime/1000);chStep(dt);chEdge(dt)};
// 死了重來：保護期重新開始，學到的提示留著
var chRespawn0=spRespawn;spRespawn=function(){chRespawn0();CHS.huntBy=null;CHS.escT=0};
