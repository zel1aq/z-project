/* ================= 湖景重做：冰頂、珊瑚堡壘、垂冰、岩柱、湖底（2026-12-23 Claude Code） ================= */
/* 使用者：「先優化場景，冰頂、堡壘那些，做漂亮一點」。只改畫法和裝飾，碰撞、房間、湖形、規則都沒動。
   接在 biomes.js 後面載入，用覆寫鏈換掉 world3d.js／exhibit.js／cover.js 的畫法；編譯失敗會自動退回原本的。
   參考：Icefin 水下機器人在羅斯冰棚拍到的冰底（扇貝狀凹坑、裂隙裡的垂直溶蝕溝、混濁與透明的冰交錯）；冷水珊瑚的枝狀骨骼與層狀珊瑚。
   1 著色器：3D 雜訊貼圖（存好梯度，一次取樣就有法線）；燈掛在鏡頭旁邊，才有明暗；八隻最近的水母會照亮周圍的冰和珊瑚；遠處融進水色，不再是黑底硬邊
   2 冰頂：凹坑有真的起伏，稜脊薄、會透光；冰裡有不同深度的雲霧和顆粒
   3 堡壘：塔身和房間照舊，外面換成層狀珊瑚、枝狀珊瑚和花瓣狀的頂冠；枝尖微光，窗口透出國王的光
   4 垂冰、岩柱：平滑高解析，有溶蝕溝和岩層。全域名稱以 SN／sn 開頭 */

var SN = { ok: false, li: new Float32Array(32), nz: null, wo: null, bg: null, fort: null, base: {} };

/* ---- 1. 雜訊貼圖 ---- */
function snNoise() {
  const N = 64, D = new Uint8Array(N * N * N * 4), G = [], P = [];
  let sd = 90210; const rd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 256; i++) { const z = rd() * 2 - 1, a = rd() * 6.2832, r = Math.sqrt(1 - z * z); G.push([r * Math.cos(a), r * Math.sin(a), z]); P.push(Math.floor(rd() * 256)); }
  const V = new Float32Array(N * N * N);
  const oct = (F, A) => {
    const H = (x, y, z) => G[P[(P[(P[x % F] + y % F) & 255] + z % F) & 255]];
    for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const X = x * F / N, Y = y * F / N, Z = z * F / N, i = Math.floor(X), j = Math.floor(Y), k = Math.floor(Z), u = X - i, v = Y - j, w = Z - k;
      const fu = u * u * u * (u * (u * 6 - 15) + 10), fv = v * v * v * (v * (v * 6 - 15) + 10), fw = w * w * w * (w * (w * 6 - 15) + 10);
      let s = 0;
      for (let c = 0; c < 8; c++) { const a = c & 1, b = c >> 1 & 1, d = c >> 2, g = H(i + a, j + b, k + d); s += (a ? fu : 1 - fu) * (b ? fv : 1 - fv) * (d ? fw : 1 - fw) * (g[0] * (u - a) + g[1] * (v - b) + g[2] * (w - d)); }
      V[(z * N + y) * N + x] += s * A;
    }
  };
  oct(6, 1); oct(13, 0.42);
  const at = (x, y, z) => V[(((z + N) % N) * N + (y + N) % N) * N + (x + N) % N];
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = ((z * N + y) * N + x) * 4, q = v => Math.max(0, Math.min(255, 127.5 + 127.5 * v));
    D[o] = q((at(x + 1, y, z) - at(x - 1, y, z)) * 3.2); D[o + 1] = q((at(x, y + 1, z) - at(x, y - 1, z)) * 3.2); D[o + 2] = q((at(x, y, z + 1) - at(x, y, z - 1)) * 3.2); D[o + 3] = q(at(x, y, z) * 1.25);
  }
  return snTex3(N, D);
}
/* 細胞雜訊：r 到最近點的距離、g 第二近減最近（稜脊）、b 每格編號、a 平滑的凹坑高度 */
function snWorley() {
  const N = 64, F = 7, D = new Uint8Array(N * N * N * 4), Q = [];
  let sd = 4711; const rd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < F * F * F; i++) Q.push([rd(), rd(), rd(), rd()]);
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const X = x * F / N, Y = y * F / N, Z = z * F / N, i = Math.floor(X), j = Math.floor(Y), k = Math.floor(Z);
    let d1 = 9, d2 = 9, id = 0;
    for (let c = -1; c <= 1; c++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const q = Q[(((k + c + F) % F) * F + (j + b + F) % F) * F + (i + a + F) % F], ex = i + a + q[0] - X, ey = j + b + q[1] - Y, ez = k + c + q[2] - Z, d = Math.sqrt(ex * ex + ey * ey + ez * ez);
      if (d < d1) { d2 = d1; d1 = d; id = q[3]; } else if (d < d2) d2 = d;
    }
    const o = ((z * N + y) * N + x) * 4; D[o] = Math.min(255, d1 * 200); D[o + 1] = Math.min(255, (d2 - d1) * 255); D[o + 2] = id * 255; D[o + 3] = Math.min(255, d1 * d1 * 200);
  }
  return snTex3(N, D);
}
function snTex3(N, D) {
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_3D, t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, N, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, D); gl.generateMipmap(gl.TEXTURE_3D);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, w, gl.REPEAT);
  gl.bindTexture(gl.TEXTURE_3D, null); gl.activeTexture(gl.TEXTURE0); return t;
}

/* ---- 2. 著色器 ---- */
var SN_HAZE = `
uniform vec3 uFwd;uniform float uHz;
/* 水色：燈照進水裡的散射，正前方亮一點、往上（冰的那一側）略藍 */
vec3 haze(vec3 v){float c=max(dot(v,uFwd),0.0);return (vec3(0.0020,0.0075,0.0215)+vec3(0.0050,0.0190,0.0500)*pow(c,5.0)+vec3(0.0010,0.0050,0.0130)*max(v.z,0.0))*uHz;}`;
var SN_VS = `#version 300 es
precision highp float;in vec3 aP;in vec3 aN;uniform mat4 uVP;out vec3 vP;out vec3 vN;void main(){vP=aP;vN=aN;gl_Position=uVP*vec4(aP,1.0);}`;
var SN_FS = `#version 300 es
precision highp float;precision highp sampler3D;in vec3 vP;in vec3 vN;out vec4 oC;
uniform vec3 uEye,uKP,uLamp;uniform float uL,uIce,uK,uPow,uFog,uRg,uT;uniform vec2 uCt;uniform sampler3D uNz,uWo;uniform vec4 uLi[8];` + SN_HAZE + `
vec4 nz(vec3 p){vec4 t=texture(uNz,p);return vec4(t.xyz*2.0-1.0,t.w);}
vec3 bend(vec3 N,vec3 g){return normalize(N-(g-N*dot(g,N)));}
void main(){
  vec3 E=uEye-vP;float d=length(E);vec3 V=E/d,Lv=uLamp-vP;float dl=length(Lv);vec3 L=Lv/dl;
  float cone=0.15+0.85*smoothstep(0.70,0.985,dot(-V,uFwd));
  float fall=1.0/(1.0+pow(dl/((1700.0+700.0*uL)*uRg),1.7));
  vec3 lamp=vec3(0.80,0.92,1.0)*exp(-dl/uRg*vec3(2.1e-4,1.2e-4,0.8e-4))*cone*fall*uPow;
  if(uIce<2.5)lamp*=1.0+1.6*clamp((uRg-1.0)/1.0,0.0,1.0);
  float tl=length(vN)-1.0;vec3 G=normalize(vN);if(dot(G,V)<0.0)G=-G;
  vec3 col=vec3(0.0),glow=vec3(0.0);
  if(uIce>0.5&&uIce<1.5){
    /* ---- 冰 ---- */
    vec3 q=vP+(nz(vP/5200.0).xyz)*260.0;
    float melt=smoothstep(0.40,0.62,nz(vP/9000.0+0.3).w);
    vec3 sc=q*vec3(1.0,1.0,0.55)/3300.0;vec4 w=texture(uWo,sc),w2=texture(uWo,q/1250.0+0.37);
    float e=0.006;vec3 gw=vec3(texture(uWo,sc+vec3(e,0,0)).a,texture(uWo,sc+vec3(0,e,0)).a,texture(uWo,sc+vec3(0,0,e)).a)-w.a;
    float e2=0.008;vec3 gw2=vec3(texture(uWo,q/1250.0+0.37+vec3(e2,0,0)).a,texture(uWo,q/1250.0+0.37+vec3(0,e2,0)).a,texture(uWo,q/1250.0+0.37+vec3(0,0,e2)).a)-w2.a;
    vec4 n1=nz(vP/1700.0),n2=nz(vP/420.0);
    vec3 N=bend(G,gw*(7.0+9.0*melt)+gw2*3.2*(0.3+0.7*melt)+n1.xyz*0.30+n2.xyz*0.10);
    float ndl=dot(N,L),dif=max(ndl,0.0),wrap=max((ndl+0.55)/1.55,0.0);
    /* 稜脊薄，光穿得過去；凹坑底厚，顏色深 */
    float ridge=(1.0-smoothstep(0.0,0.46,w.g))*(0.30+0.70*melt),ridge2=(1.0-smoothstep(0.0,0.42,w2.g))*0.14*melt;
    float thin=clamp(ridge*0.80+ridge2+0.22*w.a,0.0,1.0)*(0.55+0.45*smoothstep(0.35,0.62,n1.w));
    /* 冰裡面：沿視線往裡走，三個深度的雲霧與顆粒（有視差） */
    vec3 rd=refract(-V,N,0.76);float cloud=0.0,spk=0.0;
    for(int k=0;k<3;k++){vec3 p=vP+rd*(140.0+260.0*float(k));float a=1.0-0.27*float(k);cloud+=a*smoothstep(0.42,0.80,nz(p/1500.0+0.11*float(k)).w);
      vec4 b=texture(uWo,p/(620.0+170.0*float(k)));spk+=a*(1.0-smoothstep(0.03,0.09,b.r))*step(0.60,b.b);}
    vec3 deep=vec3(0.014,0.062,0.165),mid=vec3(0.085,0.280,0.560),pale=vec3(0.60,0.77,1.00);
    vec3 body=mix(deep,mid,clamp(0.18+0.55*wrap+0.35*cloud*0.4,0.0,1.0));body=mix(body,pale,clamp(thin*thin*0.55+cloud*0.075,0.0,0.75));
    float sp=pow(max(dot(reflect(-L,N),V),0.0),70.0)*1.5+pow(max(dot(reflect(-L,N),V),0.0),12.0)*0.12,fr=pow(1.0-max(dot(N,V),0.0),4.0);
    col=lamp*(body*(0.30+1.25*wrap)+pale*thin*thin*wrap*0.45+vec3(0.80,0.92,1.0)*sp*(0.9+0.6*melt)+vec3(0.62,0.80,1.0)*spk*near(0.0)*0.025*wrap+mid*fr*0.35);
    vec3 jl=vec3(0.0);for(int i=0;i<8;i++){vec3 r=uLi[i].xyz-vP;float r2=dot(r,r);jl+=uLi[i].w/(1.0+r2/1.44e6)*(0.35+0.65*max(dot(N,r)/sqrt(r2+1.0),0.0))*(0.6+0.9*thin);}
    col+=jl*vec3(0.085,0.290,0.700);
  }else if(uIce>2.5){
    /* ---- 珊瑚 ---- */
    float tip=clamp(tl,0.0,1.0);
    vec4 n0=nz(vP/7600.0+0.2),n1=nz(vP/2600.0),n2=nz(vP/700.0),n3=nz(vP/190.0);
    vec3 pc=vP/330.0;vec4 c=texture(uWo,pc);
    float px=fwidth(vP.x)+fwidth(vP.y)+fwidth(vP.z),det=1.0-smoothstep(7.0,26.0,px),mdet=1.0-smoothstep(40.0,120.0,px);
    /* 腦珊瑚的迴溝：只長在幾塊區域，寬窄不一 */
    vec3 mq=(vP+n1.xyz*150.0)/1050.0;vec4 m=nz(mq);float mz=1.0-abs(2.0*m.w-1.0)*3.4,area=smoothstep(0.38,0.56,n0.w)*(1.0-tip);
    float groove=smoothstep(0.25,0.95,mz)*area*mdet;vec3 gm=m.xyz*sign(0.5-m.w)*area*mdet*step(0.0,mz);
    float spot=(1.0-smoothstep(0.06,0.17,c.r))*step(0.45,c.b);
    vec3 N=bend(G,n1.xyz*0.42+n2.xyz*0.30+n3.xyz*0.16*det-gm*1.25);
    vec3 K=uKP-vP;float dk=length(K);K/=dk;
    float dif=max(dot(N,L),0.0),wrap=max((dot(N,L)+0.5)/1.5,0.0);
    float cav=smoothstep(0.24,0.80,n1.w*0.45+n2.w*0.30+n3.w*0.25);
    vec3 sk=mix(vec3(0.050,0.095,0.200),vec3(0.36,0.50,0.72),cav*0.62+0.45*tip);sk*=1.0-0.62*groove;
    col=lamp*sk*(0.05+0.95*dif*dif+0.30*wrap)*0.95;
    col+=lamp*pow(max(dot(reflect(-L,N),V),0.0),26.0)*0.05;
    float fr=pow(1.0-max(dot(N,V),0.0),3.0);
    col+=vec3(0.040,0.115,0.270)*fr*(0.25+0.45*uK);
    /* 國王的光從裡面照出來；水母經過時照亮牠旁邊 */
    float kl=max((dot(N,K)+0.25)/1.25,0.0)/(1.0+pow(dk/2100.0,2.4));col+=sk*vec3(0.42,0.72,1.0)*kl*uK*4.6;
    vec3 jl=vec3(0.0);for(int i=0;i<8;i++){vec3 r=uLi[i].xyz-vP;float r2=dot(r,r);jl+=uLi[i].w/(1.0+r2/8.1e5)*max((dot(N,r)/sqrt(r2+1.0)+0.25)/1.25,0.0);}
    col+=sk*jl*vec3(0.60,1.15,2.30);
    /* 共生的微光：枝尖和片緣最亮，迴溝裡和零星的珊瑚蟲淡淡發亮；一片一片慢慢明暗 */
    float gw_=0.52+0.62*smoothstep(0.36,0.66,nz(vP/4300.0+vec3(0.6,0.1,uT*0.010)).w),kk=0.45+0.60*uK,ff=exp(-d/(15000.0*uRg));
    glow=(vec3(0.10,0.34,0.95)*pow(tip,1.5)*0.75+vec3(0.55,0.78,1.0)*pow(tip,4.5)*0.95+vec3(0.035,0.130,0.400)*groove*0.55+vec3(0.30,0.60,1.0)*spot*area*det*0.65)*gw_*kk*ff*(1.0+1.3*smoothstep(3500.0,11000.0,d));
    glow+=vec3(0.50,0.76,1.0)*max(tl-1.0,0.0)*1.5*(0.45+0.55*max(dot(G,V),0.0))*uK*ff;
    /* 東岸滲出點的絲狀菌膜：離堡壘很遠，只淡淡發亮 */
    if(distance(vP,uKP)>24000.0){float fz=nz(vP/260.0).w;glow=vec3(0.10,0.22,0.42)*(0.25+0.9*fz)*ff;col*=0.55;}
  }else{
    /* ---- 岩石（0）與湖底沉積物（2） ---- */
    bool bed=uIce>1.5;
    vec4 n0=nz(vP/7000.0),n1=nz(vP/2300.0),n2=nz(vP/640.0),n3=nz(vP/180.0),n4=nz(vP/52.0);
    float px=length(fwidth(vP)),det=1.0-smoothstep(6.0,26.0,px);
    vec3 N=bed?bend(G,n1.xyz*0.22+n2.xyz*0.30+n3.xyz*0.15+n4.xyz*0.14*det):bend(G,n1.xyz*0.75+n2.xyz*0.85+n3.xyz*0.55+n4.xyz*0.25*det);
    float dif=max(dot(N,L),0.0),up=smoothstep(0.35,0.85,N.z*0.7+G.z*0.3);
    float lay=nz(vec3(vP.xy/9000.0,vP.z/620.0)+n1.xyz*0.02).w;
    vec3 rk=mix(vec3(0.035,0.055,0.090),vec3(0.17,0.23,0.32),smoothstep(0.30,0.72,n2.w*0.5+n3.w*0.3+lay*0.35));rk*=0.65+0.7*smoothstep(0.35,0.60,n1.w);
    vec3 silt=mix(vec3(0.070,0.100,0.150),vec3(0.165,0.215,0.290),n0.w*0.6+n2.w*0.4)*(0.80+0.35*n4.w*det+0.10);
    vec3 a=bed?silt:mix(rk,silt,up*0.75);
    col=lamp*a*(0.14+1.45*dif)*2.1;
    vec3 jl=vec3(0.0);for(int i=0;i<8;i++){vec3 r=uLi[i].xyz-vP;float r2=dot(r,r);jl+=uLi[i].w/(1.0+r2/1.0e6)*max((dot(N,r)/sqrt(r2+1.0)+0.15)/1.15,0.0);}
    col+=a*jl*vec3(0.80,1.70,3.10);
  }
  col/=1.0+0.62*max(col.r,max(col.g,col.b));col+=glow;
  float f=1.0-exp(-pow(d/uFog,1.35));
  /* 地形只建鏡頭附近一塊，靠近邊緣就融進水色，看不到切邊 */
  if(uIce<2.5)f=max(f,smoothstep(6200.0,9200.0,distance(vP.xy,uCt)));
  oC=vec4(mix(col,haze(-V),f),1.0);
}`.replace('*near(0.0)', '');
var SN_BVS = `#version 300 es
precision highp float;in vec2 aP;uniform vec3 uR,uU,uFw;out vec3 vD;void main(){vD=uFw+aP.x*uR+aP.y*uU;gl_Position=vec4(aP,1.0,1.0);}`;
var SN_BFS = `#version 300 es
precision highp float;in vec3 vD;out vec4 oC;` + SN_HAZE + `void main(){vec3 v=normalize(vD);vec3 c=haze(v);float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);oC=vec4(c+(n-0.5)*0.0012,1.0);}`;

var snEnv0 = exDrawLakeEnv;
function snInit() {
  if (SN.tried) return SN.ok; SN.tried = true;
  try {
    if (!isGL2) return false;
    SN.nz = snNoise(); SN.wo = snWorley();
    SN.P = compile(SN_VS, SN_FS); SN.bg = compile(SN_BVS, SN_BFS);
    SN.ok = !!(SN.P && SN.P.p && gl.getProgramParameter(SN.P.p, gl.LINK_STATUS) && gl.getProgramParameter(SN.bg.p, gl.LINK_STATUS));
    if (!SN.ok) SN.err = gl.getProgramInfoLog(SN.P.p);
  } catch (e) { SN.err = String(e && e.message || e); SN.ok = false; }
  if (SN.ok) { EX.rockP = SN.P; ROCK.P = SN.P; } else { FORT3.org = ''; console.warn('scene.js 退回原本畫法：' + SN.err); }
  return SN.ok;
}
exDrawLakeEnv = function(VP, eye) {
  if (!snInit()) { snEnv0(VP, eye); return; }
  const o = SN.P, u = o.u, f = [target[0] - eye[0], target[1] - eye[1], target[2] - eye[2]], fl = Math.hypot(f[0], f[1], f[2]) || 1;
  const F = f.map(x => x / fl), rl = Math.hypot(F[0], F[1]) || 1, R = [F[1] / rl, -F[0] / rl, 0], Up = [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]];
  /* 燈掛在鏡頭左上方，離得越遠架得越開 */
  const k = Math.min(1500, 260 + EX.dist * 0.24), A = SN.li; A.fill(0);
  let n = 0;
  for (let i = 0; i < FARLIST.length && n < 8 && i < 40; i++) {
    const c = FARLIST[i], j = c.j; if (j.st !== 'leaf' || j.dark) continue;
    if (j.king) continue;
    const s = n++ * 4, fli = Math.max(j._exFl || 0, (j.fl || 0) * 0.65); A[s] = c.p[0]; A[s + 1] = c.p[1]; A[s + 2] = c.p[2]; A[s + 3] = (0.42 + 0.34 * Math.pow(j.n || 1, 0.5)) * (1 + 1.5 * fli);
  }
  const bind = q => {
    gl.useProgram(q.p); if (q.u.uFwd) gl.uniform3f(q.u.uFwd, F[0], F[1], F[2]); if (q.u.uHz) gl.uniform1f(q.u.uHz, 1);
  };
  bind(o);
  gl.uniform3f(u.uLamp, eye[0] - R[0] * k + Up[0] * k * 0.8, eye[1] - R[1] * k + Up[1] * k * 0.8, eye[2] - R[2] * k + Up[2] * k * 0.8);
  /* 五區巡覽看的是遠處的地形，燈要照得遠一點；慢慢過渡，不會突然變亮 */
  const wide = EX.shot && EX.shot.k === 'biome' ? 1.5 : 1, rg = Math.max(wide, EX.dist / 3400); SN.rg = SN.rg ? SN.rg + (rg - SN.rg) * Math.min(1, (EX.lastDt || 0.016) * 3) : rg;
  gl.uniform1f(u.uFog, 9500 * Math.max(1.1, SN.rg * 0.82)); gl.uniform1f(u.uRg, SN.rg); gl.uniform2f(u.uCt, OBS.c[0], OBS.c[1]);
  gl.uniform1f(u.uT, tm); gl.uniform4fv(u['uLi[0]'] || u.uLi, A);
  gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_3D, SN.nz); gl.uniform1i(u.uNz, 5);
  gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_3D, SN.wo); gl.uniform1i(u.uWo, 6);
  gl.activeTexture(gl.TEXTURE0);
  snEnv0(VP, eye);
  if (!EX.depthOK) return;
  snDrawFort(VP);
  /* 沒有東西的地方補上水色 */
  const b = SN.bg, ty = Math.tan(Math.PI / 8.4), tx = ty * FB.W / FB.H; bind(b);
  gl.uniform3f(b.u.uR, R[0] * tx, R[1] * tx, 0); gl.uniform3f(b.u.uU, Up[0] * ty, Up[1] * ty, Up[2] * ty); gl.uniform3f(b.u.uFw, F[0], F[1], F[2]);
  gl.depthMask(false); attr(b.a.aP, QB, 2); gl.drawArrays(gl.TRIANGLES, 0, 3); off(b); gl.depthMask(true);
};

/* ---- 3. 冰頂與湖底：範圍加大，遠端融進水色；冰頂多了真的凹坑 ---- */
function snCell(x, y, sd) {   /* 二維細胞：[最近, 第二近] */
  const i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9;
  for (let m = -1; m <= 1; m++) for (let n = -1; n <= 1; n++) { const u = i + m + hash2(i + m + sd, j + n) - x, v = j + n + hash2(j + n, i + m + sd * 3) - y, d = Math.sqrt(u * u + v * v); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
  return [a, b];
}
function snIceRelief(s, w) {
  const x = s * 1.05 + 0.5 * vn3(s * 0.8, w * 0.8, 3), y = w * 1.05 + 0.5 * vn3(s * 0.8 + 9, w * 0.8, 5), c = snCell(x, y, 7), d = snCell(x * 2.6 + 3, y * 2.6, 19), m = vn3(s * 0.22, w * 0.22, 1);
  return (0.45 + 0.9 * m) * (330 * (1 - Math.min(1, c[0] * c[0])) - 150) + 80 * m * (1 - Math.min(1, d[0] * d[0]));
}
EXT_GEN.ice = function*(cs, cw) {
  return yield* exGridGen(152, 152, (i, j, t) => { const s = cs - 7.2 + i * 0.09474, w = cw - 7.2 + j * 0.09474; exXY(s, w, iceZ(s, w) + 40 + snIceRelief(s, w), t); });   /* 冰蓋到湖岸外面還在，不在岸邊切斷 */
};
EXT_GEN.bed = function*(cs, cw) {
  return yield* exGridGen(92, 92, (i, j, t) => { const s = cs - 7.2 + i * 0.1565, w = cw - 7.2 + j * 0.1565; exXY(s, w, bedMesh(s, w, zoneQ(s, w)), t); return s > -4 && s < 254; });
};

/* 岸壁：往下接到湖底（原本固定停在一個高度，水深的地方會懸空），長度跟著地形範圍加長 */
EXT_GEN.rock = function*(cs) {
  const s0 = Math.max(0.5, cs - 7.6), s1 = Math.min(249.5, cs + 7.6), n = Math.round((s1 - s0) / 0.15), I = LAKE.ISL, all = [], ds = (s1 - s0) / n;
  const wall = (W, k, sg) => { let zb = 1e9; for (let i = 0; i <= n; i += 3) { const s = s0 + i * ds; for (const m of [0.3, 1.5]) zb = Math.min(zb, bedMesh(s, W(s) - sg * m, zoneQ(s, W(s) - sg * m) || 1)); } zb -= 500; const nz = Math.ceil((CFG.ICE_Z + 640 - zb) / 210); return [nz, (i, j, t) => { const s = s0 + i * ds, z = zb + j * 210; exXY(s, W(s) + sg * (0.24 + 0.30 * rockN(s * 3.4, z * 0.004, k)), z, t); }]; };
  for (const [nz, f] of [wall(hwE, 1, 1), wall(s => -hwW(s), 4, -1)]) all.push(yield* exGridGen(n, nz, f));
  if (Math.abs(cs - I.s) < 16) { const z0 = bedMesh(I.s, I.w, 3) - 3000, nz = Math.ceil((CFG.ICE_Z + 640 - z0) / 210); all.push(yield* exGridGen(126, nz, (i, j, t) => { const a = i * 0.05, z = z0 + j * 210, r = 0.88 + 0.07 * rockN(a * 8, z * 0.004, 7); exXY(I.s + Math.cos(a) * I.a * r, I.w + Math.sin(a) * I.b * r, z, t); })); }
  const out = new Float32Array(all.reduce((a, b) => a + b.length, 0)); let o = 0; for (const a of all) { out.set(a, o); o += a.length; }
  return out;
};

/* ---- 4. 垂冰與岩柱：平滑高解析 ---- */
cvPushColumn = function(out, o) {
  if (!o._sn) o._sn = snColumn(o);
  const G = o._sn, c = toXY(o.s, o.w); for (let i = 0; i < G.length; i += 6) out.push(G[i] + c[0], G[i + 1] + c[1], G[i + 2], G[i + 3], G[i + 4], G[i + 5]);
};
function snColumn(o) {
  const ice = o.ice === 1, NS = 48, NR = 34, R0 = o.r * U, H = o.z1 - o.z0, sd = o.seed * 0.37, g = [];
  for (let r = 0; r <= NR; r++) {
    const t = r / NR, row = [];
    for (let i = 0; i < NS; i++) {
      const a = i / NS * 6.28318, cx = Math.cos(a), sy = Math.sin(a), z = t * H; let k;
      if (ice) {
        /* 往下漸細，表面是融水沖出來的豎溝；根部往外攤開接上冰頂 */
        const fl = fbm3(cx * 2.3 + sd, sy * 2.3, z * 0.00035 + sd), run = Math.pow(Math.abs(Math.sin(a * 4.5 + 3.2 * fl + sd)), 0.7);
        k = 1.06 * Math.pow(Math.max(0, 1 - Math.pow(t, 1.9)), 0.62) * (0.80 + 0.34 * fl) * (0.88 + 0.13 * run) + 0.95 * Math.exp(-t * 13) ;
        k *= 1 + 0.07 * Math.sin(z * 0.006 + 5 * fl);
      } else {
        const st = fbm3(sd, 1.7, z * 0.0021), n = fbm3(cx * 1.5 + sd, sy * 1.5, z * 0.0009), led = st - Math.floor(st * 9) / 9;
        k = (1.02 - 0.42 * Math.pow(t, 1.5)) * (0.62 + 0.62 * n) * (0.90 + 1.3 * led) + 0.55 * Math.exp(-t * 9);
        if (t > 0.86) k *= Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.86) / 0.14, 2)));
      }
      const R = R0 * Math.max(0.0, k), bx = 90 * Math.sin(t * 2.6 + sd), by = 80 * Math.cos(t * 2.1 + sd);
      row.push([cx * R + bx * t, sy * R + by * t, ice ? o.z1 - z : o.z0 + z]);
    }
    g.push(row);
  }
  return snGrid(g, true, ice);
}
/* 格點 → 平滑法線三角形。wrap：左右相接；flip：法線反向；tip(r,c)：發光量（寫進法線長度） */
function snGrid(g, wrap, flip, tip) {
  const R = g.length, C = g[0].length, N = new Float32Array(R * C * 3), M = wrap ? C : C - 1, out = new Float32Array((R - 1) * M * 36); let o = 0;
  const add = (a, b, c) => { const A = g[a / C | 0][a % C], B = g[b / C | 0][b % C], D = g[c / C | 0][c % C], ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = D[0] - A[0], vy = D[1] - A[1], vz = D[2] - A[2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { N[q * 3] += x; N[q * 3 + 1] += y; N[q * 3 + 2] += z; } };
  for (let r = 0; r < R - 1; r++) for (let c = 0; c < M; c++) { const c2 = (c + 1) % C, a = r * C + c, b = r * C + c2, d = a + C, e = b + C; add(a, b, e); add(a, e, d); }
  const put = (r, c) => { const q = (r * C + c) * 3, p = g[r][c], l = (Math.hypot(N[q], N[q + 1], N[q + 2]) || 1) * (flip ? -1 : 1) / (1 + (tip ? tip(r, c) : 0)); out[o++] = p[0]; out[o++] = p[1]; out[o++] = p[2]; out[o++] = N[q] / l; out[o++] = N[q + 1] / l; out[o++] = N[q + 2] / l; };
  for (let r = 0; r < R - 1; r++) for (let c = 0; c < M; c++) { const c2 = (c + 1) % C; put(r, c); put(r, c2); put(r + 1, c2); put(r, c); put(r + 1, c2); put(r + 1, c); }
  return out;
}

/* ---- 5. 堡壘塔身：沿用 world3d.js 的塔（外皮、豎井、房間、平台、坡道），拿掉頂上的粗柱、瘤和層板，改長珊瑚 ---- */
var snBuildFort=function(){const out=[],c0=toXY(SIM.FORT.s,SIM.FORT.w),zb=bedZ(SIM.FORT.s,SIM.FORT.w);let seed=7;const rd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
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
  skin(320,44,-300,TW3.TOP+400,false,topAt);skin(176,64,-260,9100,true);
  // 開口的側壁（往裡長的骨骼），淺的孔有底，裡面放房間的東西
  for(const q of ROOMS){const L=outline(q),open=DOORS[q.kind],Rq=towR(q.a,q.z),dep=open?Rq-Math.min(Rq,2000)+TW3.W+40:Math.min(300,q.w*1.6);
    for(let i=0;i<L.length;i++){const a=L[i],b=L[(i+1)%L.length];quad(at(q,a[0],a[1],-20),at(q,b[0],b[1],-20),at(q,b[0]*0.92,b[1]*0.92,dep),at(q,a[0]*0.92,a[1]*0.92,dep),0)}
    if(open)continue;const C_=at(q,0,0,dep);for(let i=0;i<L.length;i++){const a=L[i],b=L[(i+1)%L.length];tri(C_,at(q,b[0]*0.92,b[1]*0.92,dep),at(q,a[0]*0.92,a[1]*0.92,dep),0)}
    const pin=(u,v,d)=>at(q,u,v,d);
    if(q.kind==='food')for(let n=0;n<4;n++)ball(pin((n%2-0.5)*q.w*0.8,-q.h*0.5+(n>1?100:0),dep*0.62),46+14*rd(),1.55,6);
    if(q.kind==='young')for(let n=0;n<3;n++)ball(pin((rd()-0.5)*q.w*0.8,(-0.4+0.3*rd())*q.h,dep*0.6),26+12*rd(),0.9,6);
    if(q.kind==='mem')ball(pin(0,0,dep*0.55),42,1.7,6)}
  // 頂上：生長棚頂面，一顆顆高矮不一、往外歪的珊瑚頭，中間凹下去（取代人造的垛口）
  {const N=80;for(let n=0;n<N;n++){const a=n/N*6.2832,b=(n+1)/N*6.2832,za=topAt(a),zb2=topAt(b),Ra=towR(a,za),Rb=towR(b,zb2),zc=TW3.TOP-700;quad(P3(a,za,Ra),P3(a,za-300,Ra*0.55),P3(b,zb2-300,Rb*0.55),P3(b,zb2,Rb),0);quad(P3(a,za-300,Ra*0.55),P3(a,zc,0),P3(b,zc,0),P3(b,zb2-300,Rb*0.55),0)}}
  // 國王那一格的地面：一圈環形平台，中間留洞讓觸手垂進豎井
  {const z=TW3.ZK-1120,Ri=1050,N=72;for(let n=0;n<N;n++){const a=n/N*6.2832,b=(n+1)/N*6.2832,Ro=x=>Math.min(towR(x,z),2000)-TW3.W+60;quad(P3(a,z,Ri),P3(b,z,Ri),P3(b,z,Ro(b)),P3(a,z,Ro(a)),0);quad(P3(a,z-170,Ri),P3(a,z-170,Ro(a)),P3(b,z-170,Ro(b)),P3(b,z-170,Ri),0);tube(P3(a,z-40,Ri),P3(b,z-40,Ri),95,95,0.25,0.25,6)}
    for(let n=0;n<16;n++){const a=(n+0.5)/16*6.2832;ball(P3(a,z+70,Ri+30),52,1.5,6)}}
  // 兵房：四個崗位下面各一塊長出來的平台，護衛就停在上面
  for(let i=0;i<4;i++){const a=TW3.F+i*Math.PI/2,c=P3(a,TW3.ZG-560,1120);for(let n=0;n<10;n++){const x=n/10*6.2832,y=(n+1)/10*6.2832,r=x=>400+60*Math.sin(x*3+i);quad([c[0]+Math.cos(x)*r(x),c[1]+Math.sin(x)*r(x),c[2]],[c[0]+Math.cos(y)*r(y),c[1]+Math.sin(y)*r(y),c[2]],[c[0]+Math.cos(y)*r(y)*0.7,c[1]+Math.sin(y)*r(y)*0.7,c[2]-260],[c[0]+Math.cos(x)*r(x)*0.7,c[1]+Math.sin(x)*r(x)*0.7,c[2]-260],0);tri(c,[c[0]+Math.cos(y)*r(y),c[1]+Math.sin(y)*r(y),c[2]],[c[0]+Math.cos(x)*r(x),c[1]+Math.sin(x)*r(x),c[2]],0)}}
  // 豎井裡一圈往上繞的坡道
  for(let n=0;n<150;n++){const z=-100+n*34,a=n*0.21,R=Math.min(towR(a,z),2000)-TW3.W-60;tube(P3(a,z,R),P3(a+0.21,z+34,Math.min(towR(a+0.21,z+34),2000)-TW3.W-60),85,85,0,0,5)}
  if(!FORT3.buf)FORT3.buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,FORT3.buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(out),gl.STATIC_DRAW);FORT3.n=out.length/6;FORT3.org=ORG.join()};
/* 層狀珊瑚：一片往外長的扇形薄片，邊緣起伏，走上面到邊緣再從下面繞回來 */
function snPlate(p, az, R, cup, half, sd, tilt) {
  const NT = 10, NA = Math.max(26, Math.round(half * 18)), g = [], full = half > 3.1, rows = [];
  for (let i = 0; i <= NT; i++) rows.push([Math.pow(i / NT, 0.8), 1]); for (let i = NT - 1; i >= 0; i -= 2) rows.push([Math.pow(i / NT, 0.8), 0]);
  for (const [t, top] of rows) {
    const row = [];
    for (let j = 0; j <= NA; j++) {
      const f = j / NA * 2 - 1, a = az + f * half, e = full ? 1 : Math.pow(Math.max(0, 1 - Math.pow(Math.abs(f), 5)), 0.6), n = fbm3(Math.cos(a) * 1.7 + sd, Math.sin(a) * 1.7, sd * 1.3), n2 = vn3(Math.cos(a) * 4.5 + sd, Math.sin(a) * 4.5, 2 + sd);
      const r = R * t * e * (0.60 + 0.68 * n + 0.05 * n2), wav = Math.sin(a * 4 + sd * 3 + 4 * n) * 0.12 + (n2 - 0.5) * 0.10;
      const z = R * (cup * Math.pow(t, 2.1) + wav * t * t) + tilt * r - (top ? 0 : (0.085 - 0.065 * t) * R) + 10 * vn3(t * 9 + sd, a * 5, 4) * t;
      row.push([p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r, p[2] + z]);
    }
    g.push(row);
  }
  return snGrid(g, false, false, r => { const t = rows[r][0]; return t > 0.72 ? 0.95 * Math.pow((t - 0.72) / 0.28, 2) : 0; });
}
/* 枝狀珊瑚：往上彎的枝條，分兩到三叉，枝尖圓而亮 */
function snBranch(out, p, dir, len, r, dep, D0, rd) {
  const NS = dep >= D0 - 1 ? 8 : 6, last = dep <= 1, M = last ? 6 : 4, g = []; let q = p.slice(), d = dir.slice();
  const lat = [(rd() - 0.5) * 0.35, (rd() - 0.5) * 0.35], e = r * (last ? 0.42 : 0.74), T = [];
  for (let i = 0; i <= M; i++) {
    const t = i / M, rr = last && i === M ? 0.5 : last && i === M - 1 ? e * 0.95 : r + (e - r) * t;
    const u = vnorm(Math.abs(d[2]) < 0.92 ? [-d[1], d[0], 0] : [0, -d[2], d[1]]), v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], row = [], kn = 1 + 0.16 * (rd() - 0.5);
    for (let k = 0; k < NS; k++) { const a = k / NS * 6.2832, x = Math.cos(a) * rr * kn, y = Math.sin(a) * rr * kn; row.push([q[0] + u[0] * x + v[0] * y, q[1] + u[1] * x + v[1] * y, q[2] + u[2] * x + v[2] * y]); }
    g.push(row); T.push(Math.pow(Math.max(0, 1 - (dep - t) / D0), 3.2));
    if (i < M) { const s = last && i === M - 1 ? e * 0.7 : len / M; q = [q[0] + d[0] * s, q[1] + d[1] * s, q[2] + d[2] * s]; d = vnorm([d[0] + lat[0] * 0.5, d[1] + lat[1] * 0.5, d[2] + 0.13]); }
  }
  out.push(snGrid(g, true, false, i => T[i])); if (last) return;
  const n = rd() < 0.42 ? 3 : 2, a0 = rd() * 6.283;
  for (let k = 0; k < n; k++) { const a = a0 + k / n * 6.283 + (rd() - 0.5) * 0.9, s = 0.55 + 0.35 * rd(); snBranch(out, [q[0] - d[0] * e * 0.4, q[1] - d[1] * e * 0.4, q[2] - d[2] * e * 0.4], vnorm([d[0] + Math.cos(a) * s, d[1] + Math.sin(a) * s, d[2] + 0.12]), len * (0.72 + 0.24 * rd()), e, dep - 1 - (rd() < 0.16 ? 1 : 0), D0, rd); }
}
function snFortDecor() {
  const out = []; let seed = 20261223; const rd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const P3 = (th, z, r) => { const c = towC(z); return [c[0] + Math.cos(th) * r, c[1] + Math.sin(th) * r, z]; };
  const big = ROOMS.filter(q => DOORS[q.kind] || q.kind === 'front');
  const clear = (a, z, ra, zd, zu) => !big.some(q => z - zd < q.z + q.h * 1.15 && z + zu > q.z - q.h * 1.15 && Math.abs(Math.atan2(Math.sin(a - q.a), Math.cos(a - q.a))) * 2000 < q.w * 1.1 + ra);
  const bush = (p, d, len, r, dep) => snBranch(out, p, vnorm(d), len, r, dep, dep, rd);
  /* 每個開口外圍長一圈粗細不一的珊瑚唇，蓋住格點切出來的鋸齒 */
  for (const q of ROOMS) {
    const L = outline(q), n = L.length, w = DOORS[q.kind] ? 56 : 36, at = (i, f) => { const [u, v] = L[(i + n) % n], th = q.a + u * f / towR(q.a, q.z), z = q.z + v * f; return P3(th, z, towR(th, z) + 12); }, g = [];
    for (let i = 0; i <= n; i++) {
      const p = at(i, 1.08), t = vnorm(sub(at(i + 1, 1.08), at(i - 1, 1.08))), o = vnorm([Math.cos(q.a), Math.sin(q.a), 0]), b = vnorm([t[1] * o[2] - t[2] * o[1], t[2] * o[0] - t[0] * o[2], t[0] * o[1] - t[1] * o[0]]), k = i % n, R = w * (0.72 + 0.75 * vn3(Math.cos(k / n * 6.2832) * 2 + q.s1, Math.sin(k / n * 6.2832) * 2, q.s2)), row = [];
      for (let j = 0; j < 9; j++) { const a = j / 9 * 6.2832; row.push([0, 1, 2].map(x => p[x] + (o[x] * Math.cos(a) * 0.8 + b[x] * Math.sin(a) * 1.25) * R)); }
      g.push(row);
    }
    out.push(snGrid(g, true, true));
  }
  /* 沿著塔身三條鬆散的旋帶往上長，離大窗遠一點 */
  for (let h = 0; h < 3; h++) for (let z = 260 + h * 210, a = h * 2.1 + 0.4; z < 8500; z += 120 + 150 * rd(), a += 0.30 + 0.36 * rd()) {
    const R = 380 + 820 * Math.pow(rd(), 1.7) + 260 * Math.exp(-z / 1800);
    if (!clear(a, z, R * 0.95, 120, R * 0.7)) continue;
    const wall = towR(a, z), p = P3(a, z, wall - 90), k = rd() < 0.35 ? 2 : 1;
    for (let i = 0; i < k; i++) out.push(snPlate([p[0], p[1], z + i * 130], a + (rd() - 0.5) * 0.4, R * (1 - 0.28 * i), 0.10 + 0.22 * rd(), 1.35 + 0.25 * rd(), rd() * 40, 0.10 + 0.16 * rd()));
    if (rd() < 0.7) { const q = P3(a, z + R * 0.10, wall + R * 0.32); bush(q, [Math.cos(a) * 0.35, Math.sin(a) * 0.35, 1], 70 + 60 * rd(), 26 + 12 * rd(), 4); }
  }
  /* 牆上零星的小枝 */
  for (let n = 0; n < 120; n++) { const a = rd() * 6.2832, z = 200 + rd() * 8300; if (!clear(a, z, 170, 60, 260)) continue; bush(P3(a, z, towR(a, z) - 25), [Math.cos(a), Math.sin(a), 0.55], 55 + 60 * rd(), 18 + 14 * rd(), 3 + (rd() < 0.4 ? 1 : 0)); }
  /* 頂冠：兩圈往外開的大片珊瑚，像一朵打開的花；中間一叢高枝 */
  for (let t = 0; t < 2; t++) { const N = t ? 7 : 10; for (let i = 0; i < N; i++) { const a = i / N * 6.2832 + t * 0.4 + (rd() - 0.5) * 0.3, z = topAt(a) - 160 + t * 120, R = (t ? 900 : 1080) * (0.78 + 0.45 * rd()); out.push(snPlate(P3(a, z, towR(a, z) - (t ? 760 : 330)), a, R, 0.42 + 0.25 * rd() + 0.22 * t, 1.05 + 0.25 * rd(), rd() * 40, 0.22 + 0.30 * t)); } }
  for (let i = 0; i < 26; i++) { const a = rd() * 6.2832, r = 1500 * Math.sqrt(rd()), z = topAt(a) - 330; bush(P3(a, z, r), [Math.cos(a) * 0.35 * r / 1500, Math.sin(a) * 0.35 * r / 1500, 1], 200 + 170 * rd() * (1.3 - r / 1500), 58 + 26 * rd(), 5); }
  /* 塔腳的礁：越靠近塔越密，四個入口前面留路 */
  const zb = bedZ(SIM.FORT.s, SIM.FORT.w), gz = (x, y) => { const s = SIM.FORT.s - y / U, w = SIM.FORT.w + x / U; return bedMesh(s, w, zoneQ(s, w) || 1) - zb; };
  for (let n = 0; n < 150; n++) {
    const a = rd() * 6.2832, r = 2750 + 5600 * Math.pow(rd(), 1.7), da = Math.min(...[0, 1, 2, 3].map(i => Math.abs(Math.atan2(Math.sin(a - TW3.F - i * 1.5708), Math.cos(a - TW3.F - i * 1.5708))))); if (da * r < 620) continue;
    const x = Math.cos(a) * r, y = Math.sin(a) * r, z = gz(x, y) - 40, k = Math.exp(-(r - 2750) / 3200);
    if (rd() < 0.36 && r < 4700) { const R = (260 + 420 * rd()) * (0.6 + 0.6 * k); out.push(snPlate([x, y, z + R * 0.12], rd() * 6.28, R, 0.32 + 0.35 * rd(), 3.1416, rd() * 40, 0.1)); if (rd() < 0.5) out.push(snPlate([x, y, z + R * 0.40], rd() * 6.28, R * 0.62, 0.35, 3.1416, rd() * 40, 0.1)); }
    else bush([x, y, z], [(rd() - 0.5) * 0.5, (rd() - 0.5) * 0.5, 1], (120 + 170 * rd()) * (0.65 + 0.6 * k), (38 + 26 * rd()) * (0.7 + 0.5 * k), r < 5200 ? 5 : 4);
  }
  return out;
}
var snFort0 = null;
function snDrawFort(VP) {
  const sw = toSW(OBS.c[0], OBS.c[1]); if (Math.hypot(sw[0] - SIM.FORT.s, sw[1] - SIM.FORT.w) > 22) return;
  if (!SN.fort || SN.fort.org !== ORG.join()) {
    const L = snFortDecor(), c = toXY(SIM.FORT.s, SIM.FORT.w), zb = bedZ(SIM.FORT.s, SIM.FORT.w); let n = 0; for (const a of L) n += a.length;
    const A = new Float32Array(n); let o = 0; for (const a of L) { A.set(a, o); o += a.length; }
    for (let i = 0; i < n; i += 6) { A[i] += c[0]; A[i + 1] += c[1]; A[i + 2] += zb; }
    const b = SN.fort ? SN.fort.b : gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, A, gl.STATIC_DRAW); SN.fort = { b, n: n / 6, org: ORG.join() };
  }
  const o = SN.P; gl.useProgram(o.p); gl.uniform1f(o.u.uIce, 3); gl.uniform1f(o.u.uL, 1.85);
  attr(o.a.aP, SN.fort.b, 3, 24, 0); attr(o.a.aN, SN.fort.b, 3, 24, 12); gl.drawArrays(gl.TRIANGLES, 0, SN.fort.n); off(o);
}

/* 堡壘的鏡頭：全景和「從大窗看國王」輪流 */
var snPick0 = exPickShot; exPickShot = function(kind, j, p, hold) {
  snPick0(kind, j, p, hold); if (kind !== 'fort' || (SN.tried && !SN.ok)) return;
  const far = (SN.turn = (SN.turn || 0) + 1) % 2, d = far ? 14800 : 4100;
  EX.shot.p = [p[0], p[1], far ? bedZ(SIM.FORT.s, SIM.FORT.w) + 5750 : FZ() - 60]; EX.shot.dist = d; EX.shot.snY = far ? -0.62 : -0.34; EX.shot.snP = far ? -0.04 : 0.02;
  if (EX.auto) { EX.tDist = d; EX.tYaw = EX.shot.snY; }
};
var snCam0 = exStepCam; exStepCam = function(dt, now) {
  snCam0(dt, now); const h = EX.shot; if (!EX.auto || !h || h.snY == null) return;
  h.snT = (h.snT || 0) + dt; EX.tYaw = h.snY + 0.026 * h.snT; EX.tPitch = h.snP;
};

/* 窗口和頂冠透出來的光：很淡的光暈，跟著國王的亮度起伏 */
var snComps0 = drawComps; drawComps = function(eye) {
  snComps0(eye); if (!SN.ok || !SIM.KING) return;
  const sw = toSW(OBS.c[0], OBS.c[1]); if (Math.hypot(sw[0] - SIM.FORT.s, sw[1] - SIM.FORT.w) > 16) return;
  const c = toXY(SIM.FORT.s, SIM.FORT.w), zb = bedZ(SIM.FORT.s, SIM.FORT.w), K = SIM.KING, a = 0.55 + 0.35 * K.E + 0.8 * Math.max(K._exFl || 0, K.fl || 0);
  for (const q of ROOMS) {
    if (q.kind === 'door' || q.kind === 'front' || q.kind === 'young') continue;
    const R = towR(q.a, q.z), t = towC(q.z), big = q.kind === 'king' ? 1 : q.kind === 'guard' ? 0.5 : 0, r = R + (big ? 40 : 10), p = [c[0] + t[0] + Math.cos(q.a) * r, c[1] + t[1] + Math.sin(q.a) * r, zb + q.z];
    /* 只畫朝向鏡頭的窗 */
    const f = Math.cos(q.a) * (eye[0] - p[0]) + Math.sin(q.a) * (eye[1] - p[1]), d = Math.hypot(eye[0] - p[0], eye[1] - p[1], eye[2] - p[2]) || 1, v = Math.max(0, f / d); if (v < 0.05) continue;
    if (big) { pushP(p, q.w * 2.4, [0.14, 0.40, 0.95], 0.52 * a * v * (0.4 + 0.6 * big)); pushP(p, q.w * 1.0, [0.45, 0.72, 1.0], 0.50 * a * v * big); }
    else pushP(p, q.kind === 'mem' ? 150 : 170, [0.35, 0.66, 1.0], (q.kind === 'mem' ? 0.85 : 0.45) * a * v);
  }
};

/* 塔的格點很多，每個房間的外牆半徑先記下來，不用每格重算（建塔時間從數秒降到一秒內） */
var snRoomR = q => q._R || (q._R = towR(q.a, q.z));
roomAt = function(th, z, g) { for (const q of ROOMS) { const dz = z - q.z; if (Math.abs(dz) > q.h * g * 1.3) continue; const d = Math.atan2(Math.sin(th - q.a), Math.cos(th - q.a)) * snRoomR(q); if (Math.abs(d) > q.w * g * 1.3) continue; if (rhoOf(q, d, dz, g) < 1) return q; } return null; };
lipAt = function(th, z) { let best = 0; for (const q of ROOMS) { const dz = z - q.z; if (Math.abs(dz) > q.h * 1.6) continue; const d = Math.atan2(Math.sin(th - q.a), Math.cos(th - q.a)) * snRoomR(q); if (Math.abs(d) > q.w * 1.6) continue; const r = rhoOf(q, d, dz, 1); if (r >= 1 && r < 1.45) best = Math.max(best, Math.sin((r - 1) / 0.45 * Math.PI) * (q.kind === 'king' || q.kind === 'door' ? 120 : q.kind === 'guard' ? 95 : 55)); } return best; };
var snFortOld = buildFort; buildFort = function() { if (isGL2 && (!SN.tried || SN.ok)) snBuildFort(); else snFortOld(); };
