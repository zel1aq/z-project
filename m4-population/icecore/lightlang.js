// ================= 光語言 =================
// 2026-12-01 改成 遊戲設計交接.md 2026-11-18 的定案（原本是更早的原型 v0.2：一個字 1 秒、派系＋階層暫定碼）。
//   光的三種狀態：微光（平常）、閃（說話）、熄光（看不見，耗）。零葉水母不發光。
//   一拍 2 秒；一個字＝4 位元：一葉 4 拍（每拍閃＝1、不閃＝0）、四葉 2 拍（每拍閃一片葉，數字 d＝第 d+1 片）、十六葉 1 拍（閃第 v+1 片）。
//   十六葉同一片葉閃兩下，兩下的間隔（125、250、500、1000 毫秒）告訴你是第幾組（光語言統一規則）。
//   每下閃光約 100 毫秒：約 30 毫秒亮起、之後指數衰減（2026-11-18 使用者定）。一句話＝句首雙閃＋幾個字，結尾回到微光。
//   身分句＝派系口號，一律兩個字根（2026-12-01 使用者同意）：保皇 9 12 去天、共和 1 2 我們、守冰 7 12 不天。
//     第一個字就分得出派系；階層不寫進句子，看每一拍的樣子就知道（一葉有暗拍、四葉每拍一下、十六葉每拍兩下）。
//     模仿者沒有自己的口號，報別派的。
//   遠近：遠處只看得到光點，一葉的亮暗讀得出來；四葉、十六葉是哪一片葉亮分不出，只看得出至少幾葉。靠近被你的光照到，才看得見葉片。
var LL={heard:new Map(),speech:new Map(),prevFl:new Map(),LIT:3000,FAR:12000,BEAT:2,HEAD:0.8};
var LL_FAC={royal:1,repub:2,ice:3},LL_FACN={1:'保皇',2:'共和',3:'守冰'},LL_TIER={1:1,4:2,16:3},LL_TIERN={1:'一葉',2:'四葉',3:'十六葉'};
var LL_SLOGAN={1:[9,12],2:[1,2],3:[7,12]},LL_SLOGANT={1:'去天',2:'我們',3:'不天'},LL_FIRST={9:1,1:2,7:3};
var LL_GAP=[0.125,0.25,0.5,1.0];
function llNow(){return performance.now()/1000}
// 這一句要說的字：派系口號。copycat 隨便報一個別派；asTier＝往下裝的階層
function llWord(j,asTier){if(j._say){const m=j._say;j._say=null;j._sayM=m;return m.words.slice()}let f=LL_FAC[j.fac];if(j.fac==='copy'||!f)f=1+Math.floor(Math.random()*3);return LL_SLOGAN[f].slice()}
function llDigits(w,L){return L===1?[3,2,1,0].map(i=>(w>>i)&1):L===4?[w>>2,w&3]:[w]}
function llSpeak(j,asTier){if(!j||j.st!=='leaf')return null;const L=asTier||j.n,words=llWord(j,asTier),per=L===1?4:L===4?2:1;
  const digits=[].concat(...words.map(w=>llDigits(w,L)));
  const s={t0:llNow(),L,words,word:words[0],digits,per,bl:LL.BEAT,head:LL.HEAD,dur:LL.HEAD+digits.length*LL.BEAT+0.3,j};if(j._sayM){s.say=j._sayM;j._sayM=null}LL.speech.set(j.id,s);j.sig={L,t:SIM.T};return s}
// 一下閃光的亮度：約 30 毫秒亮起，之後指數衰減
function llPulse(x){if(x<0)return 0;if(x<0.03){const u=x/0.03;return u*u*(3-2*u)}return Math.exp(-(x-0.03)/0.045)}
// 某一刻的亮度（0～1）：句首雙閃，再一拍一拍
function llBright(s,t){const u=t-s.t0;if(u<0||u>s.dur)return -1;if(u<s.head)return Math.max(llPulse(u),llPulse(u-0.25));
  const i=Math.floor((u-s.head)/s.bl),x=(u-s.head)-i*s.bl;if(i>=s.digits.length)return 0;const d=s.digits[i];
  if(s.L===1)return d?llPulse(x):0;if(s.L===4)return llPulse(x);return Math.max(llPulse(x),llPulse(x-LL_GAP[d>>2]))}
// 聽：每一句說完，聽得到的都記一筆
function llHear(s){if(!ME||s.j===ME)return;const c=SEEN.get(s.j.id);if(!c)return;const d=c.d;if(!(d<=LL.FAR))return;
  const near=d<LL.LIT&&!ME.dark&&ME.st!=='dead';   // 身體被你的光照到
  LL.heard.set(s.j.id,{t:llNow(),beats:s.digits.length,minTier:s.L,fac:LL_FIRST[s.words[0]]||0,words:s.words,digits:s.digits,L:s.L,near,say:s.say})}

// ---- 每一格：誰開始說話、亮度寫回去、熄光 ----
function llStep(dt){const t=llNow();
  for(const j of SIM.JEL){if(j.st!=='leaf'){LL.speech.delete(j.id);continue}
    const p=LL.prevFl.get(j.id)||0;let s=LL.speech.get(j.id);
    // rules.js 讓牠閃一下（自己想閃、回應別隻、吃到、融合）＝開口說一句身分句
    if(j!==ME&&!s&&j.fl>p+0.3&&!j.dark)s=llSpeak(j,j.disguise);
    if(j.alarm>0){j.fl=(t*7)%1<0.5?1:0.08;LL.speech.delete(j.id);s=null}   // 防盜鈴：急促頻閃
    else if(j.dark){j.fl=0;LL.speech.delete(j.id);s=null}
    else if(s){const b=llBright(s,t);if(b<0){LL.speech.delete(j.id);llHear(s);s=null}else j.fl=Math.max(0.04,b)}
    LL.prevFl.set(j.id,j.fl)}
  if(ME&&ME.alarm>0){ME.alarm-=dt}if(ME&&ME.alarmCd>0)ME.alarmCd-=dt;
  if(ME&&ME.dark){ME.fl=0;ME.E=Math.max(0,ME.E-0.02*dt);if(ME.E<0.05||ME.st!=='leaf'){ME.dark=false;say('能量不夠，撐不住熄光了')}}}

// ---- 判讀小窗：畫面中間附近、最近一隻正在說話或剛說完的 ----
var LLW=document.createElement('div');LLW.id='llw';document.getElementById('ui').appendChild(LLW);
function llTarget(){if(!LASTVP||!ME)return null;const M=LASTVP,W=innerWidth,H=innerHeight;let best=null,bv=1e9;
  for(const c of FARLIST){const j=c.j;if(j===ME||j.st!=='leaf'||c.d>LL.FAR||(c.occ||0)>0.5)continue;const s=LL.speech.get(j.id),h=LL.heard.get(j.id);if(!s&&!(h&&llNow()-h.t<4))continue;
    const p=c.p,w=M[3]*p[0]+M[7]*p[1]+M[11]*p[2]+M[15];if(w<200)continue;const x=((M[0]*p[0]+M[4]*p[1]+M[8]*p[2]+M[12])/w*0.5+0.5)*W,y=(1-((M[1]*p[0]+M[5]*p[1]+M[9]*p[2]+M[13])/w*0.5+0.5))*H;
    const v=Math.hypot(x-W/2,y-H/2)/W+c.d/LL.FAR*0.5+(s?0:0.3);if(x>-40&&x<W+40&&y>-40&&y<H+40&&v<bv){bv=v;best={c,s,h}}}return best}
function llRead(digits,L,near){// 這一句讀出來的意思：每 per 拍一個字；第一個字對上哪一派的口號就是那一派；階層看拍子的樣子
  const per=L===1?4:L===4?2:1,words=[];for(let i=0;i+per<=digits.length;i+=per){const g=digits.slice(i,i+per);words.push(L===1?g.reduce((a,b)=>a*2+b,0):L===4?g[0]*4+g[1]:g[0])}
  const code=LL_FIRST[words[0]]||0,fac=LL_FACN[code]||'？',tier=LL_TIERN[LL_TIER[L]]||'？',min=L===1?'至少一葉':L===4?'至少四葉':'十六葉';
  return {fac,tier,min,code,words,word:words[0],gloss:LL_SLOGANT[code]||''}}
function llPanel(){const T=llTarget();if(!T||OBS.on){LLW.style.display='none';return}
  const {c,s,h}=T,near=c.d<LL.LIT&&!ME.dark,L=s?s.L:h.L,digits=s?s.digits:h.digits,n=digits.length,per=L===1?4:L===4?2:1,u=s?llNow()-s.t0:99,cur=s?Math.floor((u-s.head)/s.bl):n;
  let cells='';for(let i=0;i<n;i++){if(i&&i%per===0)cells+='<i class="sp"></i>';const done=i<cur||!s,on=s&&i===cur&&llBright(s,llNow())>0.3;let lab='';
    if(done||on){if(L===1)lab=digits[i]?'閃':'·';else if(L===4)lab=near?'第 '+(digits[i]+1)+' 片':'▪';else lab=near?'第 '+(digits[i]+1)+' 片':'▪▪'}
    cells+=`<span class="${on?'on':done?'done':''}">${lab}</span>`}
  const r=llRead(digits,L,near),head=s&&u<s.head?'<span class="hd on">雙閃</span>':'<span class="hd">雙閃</span>';
  const canRead=L===1||near,firstDone=!s||cur>=per;
  let txt;if(!firstDone)txt=cur>=1?`第一拍：${L===1?'一葉（有暗拍）':near?LL_TIERN[LL_TIER[L]]:L===4?'至少四葉':'十六葉'}　讀取中`:'讀取中';   /* 2026-12-02：第一拍（2 秒）就給幾葉 */else if(canRead)txt=`${r.fac}・${r.tier}${r.gloss&&r.fac!=='？'?'　「'+r.gloss+'」':''}`;else txt=`${n} 拍，太遠，分不出哪一片葉亮　${r.min}`;
  const sm=s?s.say:h.say;if(sm&&firstDone&&typeof psSayText==='function')txt=psSayText(sm,L,near,r);   /* 2026-12-02：情境句（字根），不是派系口號 */
  if(near&&c.j.n!==L&&firstDone)txt+=`　<b>身體是${LL_TIERN[LL_TIER[c.j.n]]}，牠在裝</b>`;
  LLW.innerHTML=`<div class="row">${head}${cells}</div><div class="txt">${txt}<em>${(c.d/1600).toFixed(1)} km${near?'　看得到身體':''}</em></div>`;LLW.style.display='block'}
// ---- X：熄光；F：說自己的身分句（另外照原本呼叫同階） ----
var llAct0=act;act=function(k){
  if(k==='KeyX'&&ME){if(ME.st!=='leaf')return say('沒有葉片，本來就不發光');ME.dark=!ME.dark;say(ME.dark?'熄光：遠處看不到你，但一直在耗能量':'回到微光');return}
  if(k==='KeyG'&&ME){if(ME.st!=='leaf'||ME.n===1)return say('一葉沒有更低的可以裝，小的裝不了大的');const opts=ME.n===16?[0,4,1]:[0,1],i=(opts.indexOf(ME.disguise||0)+1)%opts.length;ME.disguise=opts[i];
    return say(ME.disguise?`之後說話只用一片葉的節拍，裝成${LL_TIERN[LL_TIER[ME.disguise]]}（遠處的看不出來，靠近就會被看穿）`:'不裝了，說話照自己的節拍')}
  if(k==='KeyV'&&ME){if(ME.st!=='leaf')return say('沒有葉片，發不了光');if(ME.alarmCd>0)return say('剛猛閃過，還沒恢復');ME.alarm=3;ME.alarmCd=20;ME.E=Math.max(0,ME.E-0.04);ME.dark=false;
    let n=0;for(const o of SIM.JEL)if(o!==ME&&o.st==='leaf'&&!o.guard&&!o.king&&o.n>(ME.n||1)&&o.E>0.3&&Math.hypot(o.s-ME.s,o.w-ME.w)<10){o.goal={k:'peek',p:[ME.s,ME.w],z:ME.z,t:8};n++}return say(`防盜鈴：你在猛閃，附近 ${n} 隻比你大的會被引過來`)}
  if(k==='KeyF'&&ME&&ME.st==='leaf'){if(ME.dark){ME.dark=false}llSpeak(ME,ME.disguise)}
  llAct0(k)};
var llDraw0=draw;draw=function(){llDraw0();if(!ME)return;llStep(Math.min(0.1,deltaTime/1000));if(frameCount%3===0)llPanel()};

// 熄光的身體不亮（M4 的染色外面再乘一層）
var llTint0=tintOf;tintOf=function(j){const c=llTint0(j);if(j.dark)c[3]*=0.12;return c};

// ================= 第三段：學語言、音高螺旋、聲音 =================
// 學語言（像 Chants of Sennaar，只做身分句這一個字）：自己派系的話一開始就懂（模式一的定案）。
//   別派的派系碼一開始讀成「？」。牠說話時你看得到牠的身體（靠近、被你的光照到），就記一筆「這串光＝這個身體的派系」；
//   同一個碼記滿 2 筆就學會，之後出字幕。copycat 會報別派的碼，從牠身上記到的會和別人對不上，所以筆記本會標出矛盾。
var LLN={known:{},ev:{},clash:{},open:false,sound:true,ac:null};   // known[碼]＝派系名；ev[碼][派系]＝次數
function llMyFac(){return ME&&LL_FAC[ME.fac]||1}
function llKnown(code){return code===llMyFac()||LLN.known[code]}
function llLearn(h,j){if(!h.near||!j||j.fac==='copy'&&false)return;const code=h.fac;if(code===llMyFac())return;
  const truth=j.fac==='copy'?'模仿者':LL_FACN[LL_FAC[j.fac]];const e=LLN.ev[code]||(LLN.ev[code]={});e[truth]=(e[truth]||0)+1;
  if(truth==='模仿者'){LLN.clash[code]=true;return}
  if(!LLN.known[code]&&e[truth]>=2){LLN.known[code]=truth;say(`你讀懂了一個詞：這串光是「${truth}」`)}}
var llHear0=llHear;llHear=function(s){llHear0(s);const h=LL.heard.get(s.j.id);if(h&&!h.say)llLearn(h,s.j)};   /* 情境句不拿來學派系口號 */
// 讀的時候，別派沒學會的派系碼顯示成「？」
var llRead0=llRead;llRead=function(d,L,near){const r=llRead0(d,L,near);if(!llKnown(r.code)){r.fac='？';r.gloss=''}return r};

// ---- 音高螺旋（2D 判讀畫面，光語言最終方案）：第 k 片葉是螺旋上第 k 個點，每片轉 90°，越外越高；
//   十六葉 16 點繞 4 圈，四葉用最外一圈（第 13～16 點），一葉只用最外面那一點。大的螺旋包含小的。
function llSpiral(word,L,size){const pts=[],cx=size/2,cy=size/2,R=size*0.44;for(let k=1;k<=16;k++){const a=-Math.PI/2+(k-1)*Math.PI/2,r=R*(0.22+0.78*(k-1)/15);pts.push([cx+Math.cos(a)*r,cy+Math.sin(a)*r])}
  const lit=L===1?[3,2,1,0].map(i=>(word>>i)&1?16:0):L===4?[13+(word>>2),13+(word&3)]:[word+1];
  let path='';for(let k=0;k<16;k++)path+=(k?'L':'M')+pts[k][0].toFixed(1)+' '+pts[k][1].toFixed(1);
  let s=`<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><path d="${path}" fill="none" stroke="rgba(200,214,240,.18)"/>`;
  pts.forEach((p,i)=>{const use=L===16||(L===4&&i>=12)||(L===1&&i===15);s+=`<circle cx="${p[0]}" cy="${p[1]}" r="${use?2.6:1.6}" fill="${use?'rgba(214,226,246,.55)':'rgba(214,226,246,.15)'}"/>`});
  lit.forEach((k,n)=>{if(!k)return;const p=pts[k-1];s+=`<circle cx="${p[0]}" cy="${p[1]}" r="6" fill="none" stroke="#eaf2ff" stroke-width="1.2"/><text x="${p[0]+8}" y="${p[1]-6}" font-size="9" fill="#cfe0ff">${n+1}</text>`});
  return s+'</svg>'}

// ---- 筆記本（N）：每個詞三種階層的樣子＋學到的意思 ----
var LLB=document.createElement('div');LLB.id='llbook';document.getElementById('ui').appendChild(LLB);
function llBits(w){return [3,2,1,0].map(i=>(w>>i)&1?'閃':'·').join(' ')}
function llBook(){if(!LLN.open){LLB.style.display='none';return}const my=llMyFac();let rows='';
  for(const code of [1,2,3]){const known=llKnown(code),name=known?(code===my?LL_FACN[code]+'（你的派系）':LLN.known[code]):'？',e=LLN.ev[code]||{},ev=Object.entries(e).map(([k,v])=>k+' ×'+v).join('　'),W=LL_SLOGAN[code];
    rows+=`<div class="w"><div class="h">${name}　<span class="sl">${W.join(' ')}${known?'　「'+LL_SLOGANT[code]+'」':''}</span>${LLN.clash[code]?'　<b>有一隻身體對不上（模仿者？）</b>':''}</div><div class="g">`;
    for(const w of W)rows+=`<div class="c">${llSpiral(w,16,92)}<div>${w}　十六葉 第 ${w+1} 片　四葉 第 ${(w>>2)+1}、${(w&3)+1} 片　一葉 ${llBits(w)}</div></div>`;
    rows+=`</div><div class="ev">${known&&code!==my?'已學會':code===my?'一開始就懂':'還沒學會：靠近看得到身體時聽牠說話（'+(Math.max(0,...Object.entries(e).filter(x=>x[0]!=='模仿者').map(x=>x[1]),0))+'/2）'}${ev?'　紀錄：'+ev:''}</div></div>`}
  LLB.innerHTML=`<div class="t">光語言筆記本<span>N 關閉　B 聲音${LLN.sound?'開':'關'}</span></div><p>一句話＝雙閃＋派系口號（兩個字）。一拍 2 秒；一個字一葉 4 拍（閃或不閃）、四葉 2 拍（每拍閃一片葉）、十六葉 1 拍（同一片葉閃兩下，間隔是第幾組）。聽第一個字就知道是哪一派，看每一拍的樣子就知道幾葉。圖是音高螺旋：第 k 片葉是螺旋上第 k 點，越外越高。</p>${rows}`;LLB.style.display='block'}
// ---- 聲音：照已定的小三度梯子，第 k 片葉＝440×2^((k−L)/4)；音色鋼琴為基礎，疊 30% 音樂盒（2026-11-17 使用者定） ----
function llAudio(){if(LLN.ac)return LLN.ac;try{LLN.ac=new (window.AudioContext||window.webkitAudioContext)();const g=LLN.ac.createGain();g.gain.value=0.5;g.connect(LLN.ac.destination);LLN.out=g}catch(e){LLN.ac=null}return LLN.ac}
addEventListener('mousedown',()=>{const a=llAudio();if(a&&a.state==='suspended')a.resume()},true);
function llNote(f,t,vol){const a=LLN.ac;if(!a||!isFinite(f)||!isFinite(t)||!isFinite(vol))return;   // 防護：無效數字會讓整個畫面停住
  const T=a.currentTime+Math.max(0,t);
  const v=(freq,amp,dec)=>{const o=a.createOscillator(),g=a.createGain();o.type='sine';o.frequency.value=freq;g.gain.setValueAtTime(0,T);g.gain.linearRampToValueAtTime(amp*vol,T+0.006);g.gain.exponentialRampToValueAtTime(0.0001,T+dec);o.connect(g);g.connect(LLN.out);o.start(T);o.stop(T+dec+0.05)};
  v(f,0.55,1.4);v(f*2.003,0.22,0.9);v(f*3.01,0.1,0.6);v(f*4.02,0.05,0.4);   // 鋼琴：基音＋幾個泛音，慢慢衰減
  v(f*4,0.3*0.35,0.5);v(f*4*2.756,0.3*0.12,0.25)}   // 音樂盒 30%：高兩個八度的短音＋不成倍的金屬泛音
function llPlay(s){if(!LLN.sound||!LLN.ac||!ME)return;const c=s.j===ME?{d:0}:SEEN.get(s.j.id);if(!c||c.d>LL.FAR)return;const vol=0.5/(1+Math.pow(c.d/4500,2));if(vol<0.03)return;
  llNote(880,0,vol*0.5);llNote(880,0.25,vol*0.5);   // 句首雙閃：兩下高音
  s.digits.forEach((d,i)=>{const t=s.head+i*s.bl;if(s.L===1){if(d)llNote(440,t,vol)}else{const f=440*Math.pow(2,(d+1-s.L)/4);llNote(f,t,vol);if(s.L===16)llNote(f,t+LL_GAP[d>>2],vol*0.8)}})}
var llSpeak0=llSpeak;llSpeak=function(j,as){const s=llSpeak0(j,as);if(s)llPlay(s);return s};

var llAct1=act;act=function(k){if(k==='KeyN'){LLN.open=!LLN.open;llBook();return}if(k==='KeyB'){LLN.sound=!LLN.sound;say(LLN.sound?'聲音開':'聲音關');llBook();return}llAct1(k)};
var llDraw1=draw;draw=function(){llDraw1();if(LLN.open&&frameCount%15===0)llBook()};
