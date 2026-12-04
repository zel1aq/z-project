// ================= 遭遇頻率：身邊一直有比你大和比你小的（2026-12-01 使用者：像 agar、mope 那樣可以玩三小時；選了先做遭遇頻率） =================
// 自動試玩：湖很大、族群會往北集中，玩家常常游很久碰不到別的水母。agar 好玩的核心是身邊一直有比你大和比你小的。
// 做法：不憑空生水母（族群數量照模擬），而是每隔幾秒把一隻離你很遠（35 km 外）的水母「遷」到你附近 4～9 km 的地方，
//   放在你背後或側面，不會在眼前憑空冒出來。設定上可以說是牠們順著水流或追著食物游過來。
// 每種身體想維持的身邊數量（9 km 內）：
//   一葉：比你大的四葉 1（新手保護期間不帶大的來）、可感染或分葉的（原絲、零葉）3、同階一葉 3
//   四葉：比你大的十六葉 1、可以吃的一葉 4、同階四葉 1
//   十六葉：可以吃的四葉 2、一葉 4
var ENC={t:0,moved:0,log:[]};
var ENC_WANT={1:[['leaf4',1],['soft',3],['leaf1',3]],4:[['leaf16',1],['leaf1',4],['leaf4',1]],16:[['leaf4',2],['leaf1',4]]};   // 2026-12-01 實測：同伴給太多會 105 秒長成十六葉、一次都沒死，改成掠食者優先、同伴少一點；一葉身邊兩隻四葉又太難（5 分鐘還湊不到四隻），一葉回到掠食者 1、同伴 3
function enKind(b){if(b.st==='primal'||b.st==='zero')return 'soft';if(b.st==='leaf')return 'leaf'+b.n;return null}
function enFree(b){return b!==ME&&!b.me&&!b.king&&!b.guard&&!b.prince&&!(typeof PL_CALL!=='undefined'&&PL_CALL.includes(b))&&b.st!=='dead'&&b.st!=='shell'}
function enStep(dt){const j=ME;if(!j||SP.over||j.st!=='leaf'||(typeof OBS!=='undefined'&&OBS.on))return;
  ENC.t-=dt;if(ENC.t>0)return;ENC.t=2.5;
  const want=ENC_WANT[j.n]||ENC_WANT[1],near={},d=b=>Math.hypot(b.s-j.s,b.w-j.w);
  // 只算前方（往你看的方向）9 km 內、或身邊 3 km 內的；已經被你甩在背後的不算（2026-12-02）
  const xy0=toXY(j.s,j.w),fx=Math.cos(LOOK.yaw),fy=Math.sin(LOOK.yaw);
  for(const b of SIM.JEL){if(b===j)continue;const db=d(b);if(db>9)continue;if(db>3){const q=toXY(b.s,b.w);if((q[0]-xy0[0])*fx+(q[1]-xy0[1])*fy<0)continue}const k=enKind(b);if(k)near[k]=(near[k]||0)+1}
  for(const [k,n] of want){if((near[k]||0)>=n)continue;
    if((k==='leaf4'&&j.n===1||k==='leaf16'&&j.n===4)&&SP.prot>0)continue;   // 新手保護期間不帶大的來
    const far=SIM.JEL.filter(b=>enFree(b)&&enKind(b)===k&&d(b)>35);if(!far.length)continue;
    const b=far[Math.floor(Math.random()*far.length)];
    // 2026-12-02 使用者：玩很久都沒遇到水母。原本放在背後或側面，玩家一直往前游就越離越遠。
    //   改成放在前方 ±75° 的 6～10 km（看得到身體的距離約 4.7 km，所以只會先看到遠處的光點，不會在眼前冒出來），六成會往你前進的路上游過來
    let ok=false;
    for(let t=0;t<12&&!ok;t++){const a=LOOK.yaw+(Math.random()-0.5)*2.6,r=5+Math.random()*3.5,xy=toXY(j.s,j.w),px=xy[0]+Math.cos(a)*r*U,py=xy[1]+Math.sin(a)*r*U,q=toSW(px,py);
      if(!inLake(q[0],q[1]))continue;const lo=bedZ(q[0],q[1])+900,hi=CFG.ICE_Z-600;if(lo>=hi)continue;
      b.s=q[0];b.w=q[1];b.z=b.z0=Math.max(lo,Math.min(hi,j.z+(Math.random()-0.5)*1600));b.goal=null;b.tgt=null;ok=true;
      if(Math.random()<0.6){const f=toSW(xy[0]+Math.cos(LOOK.yaw)*2.5*U,xy[1]+Math.sin(LOOK.yaw)*2.5*U);if(inLake(f[0],f[1]))b.goal={k:'peek',p:f,z:j.z,t:25}}}
    if(ok){ENC.moved++;ENC.log.push(k);if(ENC.log.length>20)ENC.log.shift();return}}}   // 一次只遷一隻
var enDraw0=draw;draw=function(){enDraw0();if(!ME)return;enStep(Math.min(0.1,deltaTime/1000))};
