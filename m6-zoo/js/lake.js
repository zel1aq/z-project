// ================= 沃斯托克湖的形狀與五區 =================
// 和網頁族群地圖、Godot 遊戲（vostok_game/scripts/lake_data.gd）同一套數字。
// 座標：s＝沿長軸往南的距離（km，北端 0、南端 250），w＝往東的距離（km，西岸為負）。
const LAKE={
  LEN:250,
  HW:[[0,0],[6,5.5],[20,10.5],[45,15],[68,14],[88,11.5],[104,13],[128,20.5],[158,25.5],[184,26.5],[210,23.5],[232,17],[244,9],[250,0]],
  MAXD:[[0,40],[15,300],[40,450],[62,420],[84,240],[97,200],[112,320],[140,720],[168,950],[192,1000],[218,760],[238,320],[250,40]],
  ISL:{s:101,w:-5.5,a:2.6,b:1.6},                 // 中央山脊西側的小島（2005 年發現）
  SEEPS:[[124,2.4],[147,2.8],[171,2.2],[190,3.0]], // 東岸的化學滲出點（本作設定）：[s, 離東岸多遠]
};
// 五區：代號、族群名、地點、出生的派系（2026-11-19 定案）
const ZONES=[null,
  {k:'A',name:'北端群',place:'北盆 · 融化區',fac:['royal']},
  {k:'B',name:'沿岸群',place:'西岸 · 接地線',fac:['royal']},
  {k:'C',name:'中央群',place:'中央山脊',fac:['repub']},
  {k:'D',name:'南端群',place:'南盆 · 深水結凍區',fac:['ice']},
  {k:'E',name:'混居群',place:'東岸',fac:['royal','repub','ice','copy']},
];

function lakeInterp(pts,y){if(y<=pts[0][0])return pts[0][1];
  for(let i=1;i<pts.length;i++){const b=pts[i];if(y<=b[0]){const a=pts[i-1],t=(y-a[0])/(b[0]-a[0]),s=t*t*(3-2*t);return a[1]+(b[1]-a[1])*s}}
  return pts[pts.length-1][1]}
function hwW(s){return lakeInterp(LAKE.HW,s)*(1+0.08*Math.sin(s*0.21+0.6)+0.04*Math.sin(s*0.67+1.9)+0.02*Math.sin(s*1.7))}
function hwE(s){return lakeInterp(LAKE.HW,s)*(1+0.025*Math.sin(s*0.13+2.0)+0.01*Math.sin(s*0.9))}
function islR(s,w){const u=(s-LAKE.ISL.s)/LAKE.ISL.a,v=(w-LAKE.ISL.w)/LAKE.ISL.b;return Math.sqrt(u*u+v*v)}
function inLake(s,w){return s>0&&s<LAKE.LEN&&w>-hwW(s)&&w<hwE(s)&&islR(s,w)>=1}
function depthAt(s,w){if(!inLake(s,w))return 0;const md=lakeInterp(LAKE.MAXD,s);let f;
  if(w<0){const t=-w/hwW(s);f=Math.pow(Math.max(0,1-t*t),1.15)}else{const t=w/hwE(s);f=Math.pow(Math.max(0,1-Math.pow(t,5)),0.9)*(1-0.12*t)}
  const di=islR(s,w);if(di<3)f*=0.3+0.7*(di-1)/2;return Math.max(12,md*f)}
function zoneAt(s,w){if(!inLake(s,w))return 0;if(s<76)return 1;if(s<114)return 3;
  if(s<222&&w<0&&-w>hwW(s)*0.5)return 2;if(s<212&&w>hwE(s)*0.45)return 5;return 4}
function smooth01(a,b,x){const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
// 食物指數 0～1：北端融水帶出的微生物團塊、西岸接地線外的窄帶、東岸滲出點、中央山脊卡住的碎屑
function foodAt(s,w){if(!inLake(s,w))return 0;const d=depthAt(s,w),he=hwE(s);
  let f=0.05+0.05*(1-Math.min(1,d/1000));
  f+=0.8*Math.exp(-s/50)*(1-smooth01(62,98,s));
  const dw=w+hwW(s);f+=0.62*Math.exp(-Math.pow(dw/4.5,2))*smooth01(28,60,s)*(1-smooth01(214,236,s));
  for(const q of LAKE.SEEPS){const ds=s-q[0],dq=w-(he-q[1]);f+=0.7*Math.exp(-(ds*ds+dq*dq)/16)}
  f+=0.07*Math.exp(-Math.pow((s-96)/9,2));return Math.min(1,f)}

// 查表（每 0.5 km 一格），個體每格都要問食物和分區，先算好
const GRID={S0:-4,S1:254,W0:-30,W1:30,GS:0.5};
GRID.NS=Math.round((GRID.S1-GRID.S0)/GRID.GS)+1;GRID.NW=Math.round((GRID.W1-GRID.W0)/GRID.GS)+1;
GRID.food=new Float32Array(GRID.NS*GRID.NW);GRID.zone=new Uint8Array(GRID.NS*GRID.NW);GRID.depth=new Float32Array(GRID.NS*GRID.NW);
for(let i=0;i<GRID.NS;i++){const s=GRID.S0+i*GRID.GS;for(let j=0;j<GRID.NW;j++){const w=GRID.W0+j*GRID.GS,k=i*GRID.NW+j;
  GRID.food[k]=foodAt(s,w);GRID.zone[k]=zoneAt(s,w);GRID.depth[k]=depthAt(s,w)}}
function gridK(s,w){const i=Math.round((s-GRID.S0)/GRID.GS),j=Math.round((w-GRID.W0)/GRID.GS);
  if(i<0||j<0||i>=GRID.NS||j>=GRID.NW)return -1;return i*GRID.NW+j}
function foodQ(s,w){const k=gridK(s,w);return k<0?0:GRID.food[k]}
function zoneQ(s,w){const k=gridK(s,w);return k<0?0:GRID.zone[k]}
