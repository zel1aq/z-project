// ================= 介面 =================
// 原則：平常畫面上沒有框、沒有數字牆。你的身體畫成一串 n：實心八面體帶葉片圓環＝裝了葉片的節，空心＝空的八面體；越亮能量越高。
// 能做的事出現時，中下方才有一行字。別隻的數值一律不顯示，只能從光和體型判斷。Tab 才打開族群紀錄。
var UI={},HIST=[],HIST_T=0;
function el(id){return UI[id]||(UI[id]=document.getElementById(id))}
function chainSVG(){const j=ME,show=Math.min(14,j.nodes),emp=Math.min(6,j.empty),h=26,H=(show+emp)*h+8,L=j.n===16?4:j.n===4?2:j.n===1?1:0,op=(0.35+0.65*j.E).toFixed(2);let s='';
  for(let i=0;i<show+emp;i++){const y=i*h+h/2+4,full=i<show;
    if(full&&L)for(let k=0;k<L;k++)s+=`<ellipse cx="22" cy="${y}" rx="${17-k*3}" ry="${5.5-k}" stroke="#bfe0ff" stroke-opacity="${op}"/>`;
    s+=`<path d="M22 ${y-11} 28 ${y} 22 ${y+11} 16 ${y}Z" stroke="#9cc8ff" stroke-opacity="${full?op:0.55}" ${full?`fill="#5c8cff" fill-opacity="${(0.15+0.6*j.E).toFixed(2)}"`:'fill="none" stroke-dasharray="2 2.5"'}/>`}
  return `<svg width="44" height="${H}" viewBox="0 0 44 ${H}" fill="none" stroke-width="1.2">${s}</svg>`}
// 能量欄：現在多少、浮游生物每秒補多少、身體每秒耗多少
function energyHTML(){const j=ME,E=Math.round(j.E*100);if(j.st==='shell'||j.st==='dead')return '<div class="e0">沒有能量了</div>';
  const i=(j.inR||0)*100,f=KEY.ShiftLeft&&Math.hypot(...vel)>60?1.2:0,o=(j.outR||0)*100+f,full=E>=100,net=i-o,
    w=full?'吃飽了':net>0.05?'在增加':net<-0.05?'在減少':'持平';
  return `<div class="e0"><span>能量</span><b>${E}</b><span class="w">${w}</span></div><div class="bar"><i style="width:${E}%"></i></div>
  <div class="e1"><span>吃浮游生物</span><span>＋${i.toFixed(1)}</span></div><div class="e1"><span>${f?'身體與衝刺':'身體與游動'}</span><span>−${o.toFixed(1)}</span></div>
  ${j.st==='leaf'?`<div class="e1"><span>下一個空八面體</span><span>${j.E>SIM.PAR.OCT_E?Math.round(j.grow*100)+'%':'能量要過 '+SIM.PAR.OCT_E*100}</span></div>`:''}`}
function drawUI(){if(!ME)return;const dt=deltaTime/1000;HINT_T-=dt;
  if(frameCount%6===0){el('chain').innerHTML=chainSVG();
    el('energy').innerHTML=energyHTML();
    const o=option();let t=HINT_T>0?HINT:'';if(!t&&o)t=o.ok?`E　${o.t}`:o.t;if(!t&&ME.st==='leaf'&&ME.n<16&&SIM.canFuse(ME)&&SIM.fuseMates(ME).length>=3)t='Q　融合';
    if(DEADMSG)t=DEADMSG;el('line').textContent=t;el('line').className=DEADMSG?'big':''}
  if(SIM.T>=HIST_T||SIM.T<HIST_T-3){HIST_T=SIM.T+2;HIST.push(Object.assign(SIM.census(),geneMean()));if(HIST.length>200){HIST=HIST.filter((x,i)=>i===0||i%2)}}   // 太長就隔一筆留一筆，保留最早的起點
  if(document.body.classList.contains('tab')&&frameCount%20===0)el('log').innerHTML=logHTML();
  if(frameCount%3===0){drawMap();drawDepth()}}
// 族群的平均基因（不算國王和護衛，牠們有糧倉養）與最高世代
function geneMean(){let n=0,s=0,v=0,t=0,g=0,ga=0,gl=0;for(const j of SIM.JEL)if((j.st==='leaf'||j.st==='primal')&&!j.king&&!j.guard){n++;s+=j.g.size;v+=j.g.speed;t+=j.g.tone;g=Math.max(g,j.gen);ga=(ga||0)+(j.g.aspect||1);gl=(gl||0)+(j.g.tent||1)}return n?{gs:s/n,gv:v/n,gt:t/n,ga:ga/n,gl:gl/n,gen:g,yr:SIM.T}:{gs:0,gv:0,gt:0,ga:0,gl:0,gen:0,yr:SIM.T}}
// 演化：兩條線從同一個起點（虛線＝開場的平均）出發，看往哪裡漂
function driftSVG(){const W=300,H=64,A=HIST.filter(x=>x.gs);if(A.length<2)return '';const a=A[0],T1=A[A.length-1].yr||1,f=k=>A.map(x=>[x.yr/T1*W,H/2-Math.max(-1,Math.min(1,(x[k]/a[k]-1)/0.3))*(H/2-4)].map(n=>n.toFixed(1)).join(',')).join(' ');
  return `<svg width="${W}" height="${H}"><line x1="0" x2="${W}" y1="${H/2}" y2="${H/2}" stroke="#cfe6ff" stroke-opacity=".4" stroke-dasharray="3 4"/><polyline fill="none" stroke="#cfe6ff" stroke-width="2.2" points="${f('gv')}"/><polyline fill="none" stroke="#cfe6ff" stroke-opacity=".65" stroke-width="1.2" points="${f('gs')}"/></svg>`}
// 五區各自的平均長相（看各區有沒有演化出不同的樣子）
function zoneGenes(){const Z={};for(const j of SIM.JEL){if(!(j.st==='leaf'||j.st==='primal')||j.king||j.guard)continue;const z=zoneQ(j.s,j.w);if(!z)continue;const o=Z[z]||(Z[z]={n:0,s:0,a:0,t:0,v:0});o.n++;o.s+=j.g.size;o.a+=j.g.aspect||1;o.t+=j.g.tent||1;o.v+=j.g.speed}
  let s='<table><tr><th>區</th><td>隻數</td><td>大小</td><td>傘形</td><td>觸手</td><td>速度</td></tr>';for(let z=1;z<=5;z++){const o=Z[z];if(!o)continue;s+=row(ZONES[z].k,o.n,(o.s/o.n).toFixed(2),(o.a/o.n).toFixed(2),(o.t/o.n).toFixed(2),(o.v/o.n).toFixed(2))}return s+'</table><p class="key">傘形大於 1 是細長流線，小於 1 是圓厚寬傘</p>'}
// 每隻正在做什麼（只給族群紀錄看）
function goalText(){const N={eat:'覓食',flock:'跟群',alone:'獨處',roam:'巡遊',dive:'下潛',rise:'上浮',rest:'休息',peek:'看閃光'},c={};for(const j of SIM.JEL){if(j.me||j.st==='dead'||j.st==='shell'||j.king)continue;const k=j.guard?'護衛':j.tgt?(j.flee?'逃':j.st==='zero'?'求葉':j.tgt.st==='leaf'?(j.tgt.n<j.n?'追獵':'找融合'):'感染'):j.goal?N[j.goal.k]:'換念頭';c[k]=(c[k]||0)+1}return Object.entries(c).sort((a,b)=>b[1]-a[1]).map(e=>e[0]+' '+e[1]).join('、')}
function row(a,...b){return `<tr><th>${a}</th>${b.map(x=>`<td>${x}</td>`).join('')}</tr>`}
function popCurve(){const W=300,H=60,mx=Math.max(10,...HIST.map(o=>o.n)),ln=(f,w,d,o)=>`<polyline fill="none" stroke="#cfe6ff" stroke-opacity="${o}" stroke-width="${w}" ${d?`stroke-dasharray="${d}"`:''} points="${HIST.map((x,i)=>(i*W/199).toFixed(1)+','+(H-2-f(x)/mx*(H-6)).toFixed(1)).join(' ')}"/>`;
  return `<svg width="${W}" height="${H}">${ln(o=>o[1]+o[4]+o[16],2.2,'',1)}${ln(o=>o.primal,1.2,'',0.6)}${ln(o=>o.zero+o.shell,1.2,'3 3',0.7)}</svg>`}
function logHTML(){const c=SIM.census(),E=SIM.EV,A=SIM.JEL.filter(j=>j.st==='primal'||j.st==='leaf'),g=k=>{const v=A.map(j=>j.g[k]);return v.length?[(v.reduce((a,b)=>a+b,0)/v.length).toFixed(2),Math.min(...v).toFixed(2),Math.max(...v).toFixed(2)]:['','','']};
  return `<p class="lead">第 ${Math.floor(SIM.T)} 年，湖裡有 <b>${c.n}</b> 隻</p>${popCurve()}<p class="key">粗線是有葉片的，細線是原初，虛線是零葉水母與空殼</p>
  <div class="two"><table>${row('原絲水母',c.primal)}${row('一葉',c[1])}${row('四葉',c[4])}${row('十六葉',c[16])}${row('零葉水母',c.zero)}${row('空殼',c.shell)}</table>
  <table>${row('出生',E.birth)}${row('感染',E.infect)}${row('被吃',E.eat)}${row('融合',E.fuse)}${row('老死',E.old)}${row('餓死',E.starve)}</table></div>
  <table><tr><th></th><td>平均</td><td>最小</td><td>最大</td></tr>${row('大小',...g('size'))}${row('速度',...g('speed'))}${row('光色',...g('tone'))}${row('傘形',...g('aspect'))}${row('觸手',...g('tent'))}</table>${(()=>{const A=HIST.filter(x=>x.gs);if(A.length<2)return '';const a=A[0],b=A[A.length-1],p=k=>((b[k]/a[k]-1)*100).toFixed(0);return driftSVG()+`<p class="key">平均基因和開場比，第 ${b.gen} 代。粗線是速度 ${p('gv')>0?'+':''}${p('gv')}%，細線是大小 ${p('gs')>0?'+':''}${p('gs')}%，圖的上下緣是 ±30%。傘形 ${p('ga')>0?'+':''}${p('ga')}%（正＝變細長），觸手 ${p('gl')>0?'+':''}${p('gl')}%</p>${zoneGenes()}`})()}<p class="key">此刻在做的事　${goalText()}</p><p class="key">${Math.round(frameRate())} fps</p>`}
// 右上角的湖圖：湖岸、分區線、你的位置與面向（箭頭）。不標別隻。按 M 放大
function drawMap(){const cv=el('mapc'),big=document.body.classList.contains('map'),dpr=Math.min(2,devicePixelRatio||1),W=Math.round((big?300:150)*dpr),H=Math.round((big?600:300)*dpr);
  if(cv.width!==W){cv.width=W;cv.height=H}
  const x=cv.getContext('2d'),k=H/268,a=15*Math.PI/180,P_=(s,w)=>{const S=s-125;return [W/2+k*(w*Math.cos(a)+S*Math.sin(a)),H/2+k*(S*Math.cos(a)-w*Math.sin(a))]};
  x.clearRect(0,0,W,H);x.lineJoin='round';x.beginPath();for(let s=0;s<=250;s+=2){const p=P_(s,hwE(s));s?x.lineTo(...p):x.moveTo(...p)}for(let s=250;s>=0;s-=2)x.lineTo(...P_(s,-hwW(s)));x.closePath();
  x.fillStyle='rgba(8,22,48,.72)';x.fill();x.lineWidth=1.5*dpr;x.strokeStyle='#cfe6ff';x.stroke();
  x.beginPath();for(let t=0;t<6.3;t+=0.3)x.lineTo(...P_(LAKE.ISL.s+Math.cos(t)*LAKE.ISL.a,LAKE.ISL.w+Math.sin(t)*LAKE.ISL.b));x.closePath();x.fillStyle='#cfe6ff';x.fill();
  x.strokeStyle='rgba(160,198,240,.5)';x.lineWidth=dpr;for(const s of [76,114]){x.beginPath();x.moveTo(...P_(s,-hwW(s)));x.lineTo(...P_(s,hwE(s)));x.stroke()}
  x.beginPath();for(let s=114;s<=222;s+=2)x.lineTo(...P_(s,-hwW(s)*0.5));x.stroke();x.beginPath();for(let s=114;s<=212;s+=2)x.lineTo(...P_(s,hwE(s)*0.45));x.stroke();
  x.fillStyle='#a9cbf0';x.font=`${(big?17:12)*dpr}px "Noto Sans TC",sans-serif`;x.textAlign='center';x.textBaseline='middle';for(const [t,s,w] of [['A',42,0],['B',165,-17],['C',96,2],['D',205,0],['E',165,18]])x.fillText(t,...P_(s,w));
  // 堡壘畫成菱形，不標國王在不在；箭頭：先把面向換成螢幕方向，再畫一個三角
  const p=P_(ME.s,ME.w),c=Math.cos(LOOK.yaw),n=Math.sin(LOOK.yaw),q=P_(ME.s-n*10,ME.w+c*10),A=Math.atan2(q[1]-p[1],q[0]-p[0]),r=(big?13:10)*dpr;
  x.save();x.translate(...p);x.rotate(A);x.beginPath();x.moveTo(r*1.25,0);x.lineTo(-r*0.75,r*0.75);x.lineTo(-r*0.35,0);x.lineTo(-r*0.75,-r*0.75);x.closePath();x.lineWidth=3*dpr;x.strokeStyle='#020610';x.stroke();x.fillStyle='#fff';x.fill();x.restore();
  // 食物：現在浮游生物多的地方點比較密，很淡，被吃少了點也跟著變少（點的位置固定，不會閃）
  x.fillStyle='rgba(150,195,245,.30)';const L=SIM.PLK,dr=(big?1.15:0.75)*dpr,per=big?7:4;for(let i=0;i<L.NS;i++)for(let j=0;j<L.NW;j++){const v=L.v[i*L.NW+j];if(v<0.12)continue;for(let m=0;m<per;m++){if(hash2(i*3+m*17,j*5-m*7)>v*0.95)continue;const s=L.S0+(i+hash2(i+m*31,j))*L.G,w=L.W0+(j+hash2(j+m*13,i+5))*L.G;if(!zoneQ(s,w))continue;const q=P_(s,w);x.fillRect(q[0]-dr/2,q[1]-dr/2,dr,dr)}}
  const fp=P_(SIM.FORT.s,SIM.FORT.w),fr=(big?6:4)*dpr;x.beginPath();x.moveTo(fp[0],fp[1]-fr*1.4);x.lineTo(fp[0]+fr,fp[1]);x.lineTo(fp[0],fp[1]+fr*1.4);x.lineTo(fp[0]-fr,fp[1]);x.closePath();x.lineWidth=1.5*dpr;x.strokeStyle='#cfe6ff';x.stroke();
  const z=zoneQ(ME.s,ME.w),fd=Math.hypot(ME.s-SIM.FORT.s,ME.w-SIM.FORT.w);if(z)el('place').textContent=fd<SIM.FORT.R?'A　國王的堡壘':ZONES[z].k+'　'+ZONES[z].place.replace(' · ','，')}

// 上下標示：直線上端是冰、下端是湖底，箭頭是你的高度；箭頭朝上＝正在往上，朝下＝往下，橫線＝持平
var VZ=0;
function drawDepth(){VZ+=((vel[2]||0)-VZ)*0.25;const cv=el('depthc'),dpr=Math.min(2,devicePixelRatio||1),W=Math.round(64*dpr),H=Math.round(300*dpr);if(cv.width!==W){cv.width=W;cv.height=H}
  const x=cv.getContext('2d'),top=CFG.ICE_Z-320,bot=bedMesh(ME.s,ME.w,zoneQ(ME.s,ME.w)||4)+620,f=Math.max(0,Math.min(1,(top-pos[2])/Math.max(1,top-bot))),y0=26*dpr,y1=H-26*dpr,cx=W/2,y=y0+(y1-y0)*f,up=VZ>45,dn=VZ<-45,r=9*dpr;
  x.clearRect(0,0,W,H);x.font=`${13*dpr}px "Noto Sans TC",sans-serif`;x.textAlign='center';x.textBaseline='middle';x.fillStyle='#a9cbf0';x.fillText('冰',cx,11*dpr);x.fillText('湖底',cx,H-11*dpr);
  x.strokeStyle='rgba(175,208,245,.65)';x.lineWidth=1.5*dpr;x.beginPath();x.moveTo(cx,y0);x.lineTo(cx,y1);x.stroke();
  x.beginPath();if(up||dn){const d=up?-1:1;x.moveTo(cx,y+d*r*1.4);x.lineTo(cx-r,y-d*r*0.6);x.lineTo(cx,y-d*r*0.1);x.lineTo(cx+r,y-d*r*0.6);x.closePath()}else x.rect(cx-r,y-2.5*dpr,2*r,5*dpr);
  x.lineWidth=3*dpr;x.strokeStyle='#020610';x.stroke();x.fillStyle='#fff';x.fill();
  el('dtext').textContent=(up?'往上':dn?'往下':'持平')+`\n${Math.max(0,Math.round((ZICE-320-pos[2])/ZM))} m`}
