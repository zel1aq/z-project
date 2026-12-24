// ================= 同伴自己的觸手動作（2026-12-01 使用者：水母 NPC 身體主幹像電線桿都不會動，但牠是水體裡的生物） =================
// 原因：M3 的 kidJoints 讓每隻同伴借「主角自己幾秒前的觸手姿勢」。第一人稱的主角常停著，觸手垂直往下，
//   所以每隻同伴的觸手和口腕都擠成一根直柱，也不會跟著自己的游動方向拖。
// 改法（不改 m3-creature）：覆寫全域的 kidJoints，每隻同伴從靜止形狀出發，自己算觸手：
//   1. 游的時候往游動的反方向拖（越靠尾端拖越多），
//   2. 平常隨水慢慢擺（波從根部往尾端傳，每條相位不同），
//   3. 傘收縮時尾端往內收，
//   最後一節一節照靜止長度接回去，觸手不會被拉長。節點旋轉照 M3 uploadJoints 的算法重算。
var NM={tmp:null,frame:0};
function nmVel(c){const t=performance.now()/1000;if(!c.nmP){c.nmP=c.p.slice();c.nmT=t;c.nmV=[0,0,0];return c.nmV}
  const dt=Math.max(1e-3,t-c.nmT);if(dt>0.02){for(let a=0;a<3;a++){const v=(c.p[a]-c.nmP[a])/dt;c.nmV[a]+=(v-c.nmV[a])*Math.min(1,dt*3);c.nmP[a]=c.p[a]}c.nmT=t}return c.nmV}
kidJoints=function(c){if(typeof JD==='undefined'||!JD||!CH.length)return;
  if(!c.jt){c.jt=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,c.jt);
    if(isGL2)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,TW_,CH.length,0,gl.RGBA,gl.FLOAT,null);else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,TW_,CH.length,0,gl.RGBA,gl.FLOAT,null);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    c.nmD=new Float32Array(JD.length)}
  if(c.nmD.length!==JD.length)c.nmD=new Float32Array(JD.length);
  // 每三格算一次（遠的每六格），兼顧觸手流暢度與幀率
  c.nmF=(c.nmF||0)+1;if(c.nmF%((c.d||0)>5000?6:3)!==0&&c.nmOK){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,c.jt);gl.bindTexture(gl.TEXTURE_2D,JT);return}
  const D=c.nmD,W=TW_,H=CH.length,t=performance.now()/1000+c.seed*13,cc=Math.max(0,pulseAt(c.ph||0));
  // 游動方向換到這隻同伴自己的身體座標：世界 → 主角座標（qconj(qr)）→ 同伴座標（kidRot 的轉置）
  const vw=nmVel(c),vp=qv(qconj(qr),vw),R=kidRot({c,yaw:c.seed*1.7});
  let vl=[R[0]*vp[0]+R[1]*vp[1]+R[2]*vp[2],R[3]*vp[0]+R[4]*vp[1]+R[5]*vp[2],R[6]*vp[0]+R[7]*vp[1]+R[8]*vp[2]];
  const spd=Math.min(1,Math.hypot(vl[0],vl[1],vl[2])/(380*(c.k||1))),vn=Math.hypot(vl[0],vl[1],vl[2])||1;vl=[vl[0]/vn,vl[1]/vn,vl[2]/vn];
  const gj=c.j&&c.j.g||{},tl=(gj.tent||1)*Math.min(1.42,Math.pow(Math.max(1,(c.j&&c.j.nodes)||8)/8,0.3)),sk=Math.sqrt(gj.speed||1),ga=gj.aspect||1,flare=Math.max(0.75,Math.min(1.26,1+0.55*(1-ga)+0.16*((gj.tent||1)-1)));
  const P=NM.P||(NM.P=[]),Jr=NM.J||(NM.J=[]),Q=NM.Q||(NM.Q=new Float64Array((NJ-1)*4));
  for(let ci=0;ci<H;ci++){
    for(let j=0;j<NJ;j++){const o=(ci*W+NJ+j)*4;Jr[j]=[JD[o],JD[o+1],JD[o+2]]}
    let L=0;const cl=[0];for(let j=1;j<NJ;j++){L+=Math.hypot(Jr[j][0]-Jr[j-1][0],Jr[j][1]-Jr[j-1][1],Jr[j][2]-Jr[j-1][2]);cl.push(L)}L=L||1;
    const ph=ci*0.73+c.seed*2.1,amp=(0.10+0.05*Math.sin(ci*1.7+c.seed))*(0.8+0.35*flare);
    P[0]=Jr[0].slice();
    for(let j=1;j<NJ;j++){const s=cl[j]/L,r=Jr[j],s13=Math.pow(s,1.3),s15=Math.pow(s,1.5);
      const w=t*(0.9+0.15*Math.sin(ph))-s*3.2+ph;
      const spread=1+(flare-1)*Math.pow(s,0.85);
      let x=r[0]*spread,y=r[1]*spread,z=r[2];
      x+=L*amp*s13*Math.cos(w);y+=L*amp*s13*Math.sin(w*0.83+1.3);   // 隨水擺
      x-=vl[0]*spd*L*0.75*sk*s15;y-=vl[1]*spd*L*0.75*sk*s15;z-=vl[2]*spd*L*0.6*sk*s15;   // 往游動反方向拖
      x-=r[0]*0.16*cc*s;y-=r[1]*0.16*cc*s;z+=L*0.04*cc*s;   // 收縮時往內收
      const pr=P[j-1],dx=x-pr[0],dy=y-pr[1],dz=z-pr[2],dl=Math.hypot(dx,dy,dz)||1,rl=(cl[j]-cl[j-1])*tl;   // 照靜止長度接回去（乘上這隻的觸手長短）
      P[j]=[pr[0]+dx/dl*rl,pr[1]+dy/dl*rl,pr[2]+dz/dl*rl]}
    for(let k=0;k<NJ-1;k++){let ax=Jr[k+1][0]-Jr[k][0],ay=Jr[k+1][1]-Jr[k][1],az=Jr[k+1][2]-Jr[k][2],bx=P[k+1][0]-P[k][0],by=P[k+1][1]-P[k][1],bz=P[k+1][2]-P[k][2];
      const la=Math.hypot(ax,ay,az)||1,lb=Math.hypot(bx,by,bz)||1;ax/=la;ay/=la;az/=la;bx/=lb;by/=lb;bz/=lb;
      const qx=ay*bz-az*by,qy=az*bx-ax*bz,qz=ax*by-ay*bx,qw=1+ax*bx+ay*by+az*bz,l=Math.hypot(qx,qy,qz,qw)||1,o=k*4;Q[o]=qx/l;Q[o+1]=qy/l;Q[o+2]=qz/l;Q[o+3]=qw/l}
    for(let j=0;j<NJ;j++){const ia=Math.max(j-1,0)*4,ib=Math.min(j,NJ-2)*4,sg=(Q[ia]*Q[ib]+Q[ia+1]*Q[ib+1]+Q[ia+2]*Q[ib+2]+Q[ia+3]*Q[ib+3])<0?-1:1;
      const q0=Q[ia]+sg*Q[ib],q1=Q[ia+1]+sg*Q[ib+1],q2=Q[ia+2]+sg*Q[ib+2],q3=Q[ia+3]+sg*Q[ib+3],l=Math.hypot(q0,q1,q2,q3)||1;
      let o=(ci*W+j)*4;D[o]=P[j][0];D[o+1]=P[j][1];D[o+2]=P[j][2];D[o+3]=JD[o+3];
      o=(ci*W+NJ+j)*4;D[o]=Jr[j][0];D[o+1]=Jr[j][1];D[o+2]=Jr[j][2];D[o+3]=0;
      o=(ci*W+2*NJ+j)*4;D[o]=q0/l;D[o+1]=q1/l;D[o+2]=q2/l;D[o+3]=q3/l}}
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,c.jt);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,W,H,gl.RGBA,gl.FLOAT,D);gl.bindTexture(gl.TEXTURE_2D,JT);c.nmOK=true};
