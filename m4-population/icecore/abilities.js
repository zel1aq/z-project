// ================= 每種身體的專屬能力、南端結凍區、隱者（2026-12-02） =================
// 來源：機制設計.md 待確認第 8、14、15 題（agy 提案），使用者：「你都做完再報告給我」。數字都是起點，要實測再調。全域名稱以 AB／ab 開頭。
// 一、E 鍵＝專屬能力（第 8 題；E 原本是「吃」，現在吃是自動的，空出來了）
//   一葉｜瞬收噴射：往看的方向猛推一下（冷卻 8 秒），扣能量 8、人格穩定度 3；劇烈收縮會讓葉片反射性亮一下，熄光會被打斷
//         （交接檔「受劇烈機械刺激會觸發葉片不自主閃光」）。和 Shift 衝刺的差別：Shift 是一直加速，E 是一下閃開。
//   四葉｜全葉照明：4 片葉同時全亮 1.8 秒（冷卻 12 秒），看清身體的距離從 1.9 km 變 3.8 km，熄光的也照出來；
//         扣能量 10、人格穩定度 4，20 km 內的十六葉會看到你、游過來。
//   十六葉｜代謝湧流：3 秒內 4 km 內比你小的被水流拖慢、往你這邊拉，零葉被吹開（冷卻 18 秒）；
//         期間能量消耗變 3 倍、老得快一倍，附近的零葉會知道你在哪。
// 二、南端結凍區（第 14 題後半；前半的窄縫要改地形，還沒做）：D 區南端（s＞225 km）靠近冰底，游得慢（約 0.8 倍）；
//   熄光靜止超過 15 秒開始結霜，人格穩定度往下掉。
// 三、隱者（第 15 題）：不能出生。十六葉、等級 4、熄光不說話 20 秒，就脫離原本的派系。
//   之後目標是吃掉 6 隻有葉片的、收走牠們的段，再到南端結凍區熄光靜止 20 秒，凍住（隱者 的結局，交接檔「凍住」）。
var AB={cd:0,on:0,kind:0,still:0,frostIn:false,frostSaid:false,ghost:false,darkT:0,spokeT:0,eat0:0,freeze:0};
var AB_NAME={1:'瞬收噴射',4:'全葉照明',16:'代謝湧流'},AB_CD={1:8,4:12,16:18};
function abFwd(){const cp=Math.cos(LOOK.pitch);return [cp*Math.cos(LOOK.yaw),cp*Math.sin(LOOK.yaw),Math.sin(LOOK.pitch)]}
function abUse(){const j=ME;if(!j||SP.over)return;if(j.st!=='leaf')return say('沒有葉片，用不了');if(AB.cd>0)return say(`${AB_NAME[j.n]}還要 ${Math.ceil(AB.cd)} 秒才能再用`);
  const n=j.n;AB.cd=AB_CD[n];AB.kind=n;
  if(n===1){const f=abFwd(),sp=Math.max(1500,0.8*Math.hypot(...vel));for(let k=0;k<3;k++)vel[k]+=f[k]*sp;AB.on=0.6;j.E=Math.max(0.02,j.E-0.08);j.qc=Math.max(1,(j.qc||1)-3);
    const wasDark=j.dark;j.dark=false;j.fl=1;j.sig={L:1,t:SIM.T};say(wasDark?'瞬收噴射：劇烈收縮讓葉片亮了一下，熄光被打斷了':'瞬收噴射：葉片反射性亮了一下')}
  else if(n===4){AB.on=1.8;LL.LIT=6000;j.dark=false;j.fl=1;j.sig={L:4,t:SIM.T};j.E=Math.max(0.02,j.E-0.10);j.qc=Math.max(1,(j.qc||1)-4);let lit=0;
    for(const b of SIM.JEL){if(b===j||b.st!=='leaf')continue;const d=Math.hypot(b.s-j.s,b.w-j.w);if(d<3.8&&b.dark){b.dark=false;b.darkT=0;lit++}if(b.n===16&&!b.king&&d<20)b.goal={k:'peek',p:[j.s,j.w],z:j.z,t:12}}
    say(`全葉照明：3.8 km 內看得清身體${lit?'，照出 '+lit+' 隻熄光的':''}。遠處的十六葉也看到你了`)}
  else{AB.on=3;j.fl=1;j.sig={L:16,t:SIM.T};for(const b of SIM.JEL)if(b!==j&&b.st==='zero'&&Math.hypot(b.s-j.s,b.w-j.w)<15)b.tgt=j;say('代謝湧流：4 km 內比你小的被拖住了，但你老得更快、零葉知道你在哪')}}
function abStep(dt){const j=ME;if(!j||SP.over)return;if(AB.cd>0)AB.cd-=dt;
  if(AB.on>0){AB.on-=dt;
    if(AB.kind===16&&j.st==='leaf'){j.E=Math.max(0.02,j.E-0.02*dt);j.life-=dt;
      for(const b of SIM.JEL){if(b===j||b.st==='dead'||b.st==='shell')continue;const ds=j.s-b.s,dw=j.w-b.w,d=Math.hypot(ds,dw);if(d>4||d<0.3)continue;
        if(b.st==='leaf'&&b.n<16&&!b.king){b.v*=Math.exp(-dt*2.5);const v=0.25*dt/d;if(inLake(b.s+ds*v,b.w+dw*v)){b.s+=ds*v;b.w+=dw*v}}
        else if(b.st==='zero'){const v=0.6*dt/d;if(inLake(b.s-ds*v,b.w-dw*v)){b.s-=ds*v;b.w-=dw*v}}}}
    if(AB.on<=0&&AB.kind===4)LL.LIT=3000}
  // 南端結凍區
  const fz=j.s>225&&zoneQ(j.s,j.w)===4&&pos[2]>CFG.ICE_Z-2600;
  if(fz&&!AB.frostIn&&!AB.frostSaid){AB.frostSaid=true;say('南端結凍區：水溫很低，游得慢；熄光靜止太久會結霜')}AB.frostIn=fz;
  if(fz){const k=Math.exp(-dt*0.35);for(let i=0;i<3;i++)vel[i]*=k}
  const still=fz&&j.dark&&Math.hypot(...vel)<150;AB.still=still?AB.still+dt:0;
  if(AB.still>15&&!AB.ghost){j.qc=Math.max(j.st==='leaf'?1:0,(j.qc||0)-0.6*dt);if(AB.still<15.2)say('開始結霜了：人格穩定度在掉，動一動或亮起來')}
  // 隱者：十六葉、等級 4、熄光不說話 20 秒
  if(!AB.ghost&&j.st==='leaf'&&j.n===16&&spLv(j)>=4&&j.dark&&SIM.T-AB.spokeT>20){AB.darkT+=dt;if(AB.darkT>20){AB.ghost=true;j.ghost=true;AB.eat0=PL_LIFE.eat;
      BN.innerHTML='<b>隱者</b><span>你離開了派系</span><em>不再發光、不再融合。吃掉 6 隻有葉片的，收走牠們的段，再到 D 區南端的冰底熄光靜止 20 秒，凍住</em>';BN.classList.add('on');clearTimeout(SP.bt);SP.bt=setTimeout(()=>BN.classList.remove('on'),9000)}}
  else if(!j.dark)AB.darkT=0;
  if(AB.ghost&&PL_LIFE.eat-AB.eat0>=6&&AB.still>=20&&typeof mdWin==='function'){mdWin('凍住：你把收來的段帶進了冰裡')}}
var abSpeak0=llSpeak;llSpeak=function(j,as){if(j===ME&&AB.ghost){say('隱者不再發光');return null}const s=abSpeak0(j,as);if(s&&j===ME)AB.spokeT=SIM.T;return s};
var abAct0=act;act=function(k){if(k==='KeyE'){abUse();return}abAct0(k)};
var abBecome0=become;become=function(j){abBecome0(j);AB.cd=0;AB.on=0;AB.still=0;AB.ghost=false;AB.darkT=0;AB.spokeT=SIM.T;AB.frostSaid=false;if(LL.LIT!==3000)LL.LIT=3000};
// 底部狀態列多一行：能力冷卻
var abHud0=spHud;spHud=function(){abHud0();const j=ME;if(!j||SP.over||j.st!=='leaf')return;HB.insertAdjacentHTML('beforeend',`<div class="k">${j.n===1?'Shift 點一下':'E'} ${AB_NAME[j.n]}　${AB.cd>0?Math.ceil(AB.cd)+' 秒':'可用'}${AB.ghost?'　隱者：吃 '+Math.min(6,PL_LIFE.eat-AB.eat0)+'/6　到南端冰底熄光靜止':''}${AB.frostIn?'　結凍區':''}</div>`)};
var abDraw0=draw;draw=function(){abDraw0();if(!ME)return;abStep(Math.min(0.1,deltaTime/1000))};
