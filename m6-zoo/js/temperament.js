/* ================= 每隻水母對訪客的反應不一樣（2026-12-23 Claude Code） =================
   使用者：「每個水母個體都有隨機性，有不同性格，開鏡頭時有的想靠近、有的遠離、有的用光語言嘗試溝通、有的保持敵意」。
   設定（故事設定整理.md「意識與自我」）：
     性格＝出生就有的膽量、好奇、愛群（rules.js 的 bold／cur／soc），一輩子不變。
     意識＝看現在的感覺決定。原絲和零葉：餓了才過來，飽了就避開；被嚇只是縮一下，而且越來越習慣。
     自我＝看以前的事決定。有葉片的記得是你嚇牠，越嚇躲越久；你停著不動，牠才慢慢放心。
   只換掉 icecore-visitor.js 的 icvReact；拿掉這個檔案就回到原本的反應。要放在 icecore-visitor.js、sound.js、lore.js 後面。
   全域名稱以 PSY／psy 開頭。 */
var PSY = { say: 0, calm: 0, tj: null, name: { cur: '好奇', shy: '怕生', talk: '愛說話', foe: '不好惹' } };

/* 四種性格由三個天生數值算出來，算一次就固定。派系只推一點點 */
function psyOf(j) {
  if (j._psy) return j._psy;
  const b = j.bold, c = j.cur, s = j.soc, f = j.fac;
  const v = { cur: c * 0.6 + b * 0.4, shy: (1 - b) * 0.6 + (1 - c) * 0.4, talk: s * 0.6 + c * 0.4, foe: b * 0.6 + (1 - s) * 0.4 };
  if (f === 'copy') v.talk += 0.10;
  if (f === 'ice') v.shy += 0.06;
  if (f === 'royal') v.foe += 0.06;
  if (j.guard) v.foe += 1;
  let k = 'cur'; for (const q in v) if (v[q] > v[k]) k = q;
  return (j._psy = k);
}
function psyNote(t) { const n = icvNow(); if (n < (PSY.noteT || 0)) return; PSY.noteT = n + 7; ICV.note = t; ICV.noteUntil = n + 4.5; }
function psyOn(g) { return !!g && (g.k === 'cur' || g.k === 'alien' || g.k === 'foe' || g.k === 'shy'); }

/* 訪客旁邊的位子：x 是畫面左右、y 是往畫面深處（公里），讓來的那幾隻都在鏡頭裡。同一個位子不重複 */
var PSY_SLOT = [[0.74, 0.22], [-0.74, 0.22], [0.42, 0.85], [-0.42, 0.85], [1.12, 0.45], [-1.12, 0.45], [0.05, 1.15]];
function psySlot(first) {
  const used = new Set(); for (const o of SIM.JEL) if (o.st !== 'dead' && o.goal && o.goal.sl != null) used.add(o.goal.sl);
  for (let i = first || 0; i < PSY_SLOT.length; i++) if (!used.has(i)) return i;
  return Math.floor(Math.random() * PSY_SLOT.length);
}
function psyBase() {
  const E = EYEW, f = [target[0] - E[0], target[1] - E[1]], l = Math.hypot(f[0], f[1]) || 1, x = f[0] / l * 1600, y = f[1] / l * 1600;
  const o = toSW(ICV.P[0], ICV.P[1]), a = toSW(ICV.P[0] + y, ICV.P[1] - x), b = toSW(ICV.P[0] + x, ICV.P[1] + y);
  PSY.R = [a[0] - o[0], a[1] - o[1]]; PSY.F = [b[0] - o[0], b[1] - o[1]];
}
/* 游到訪客旁邊的 (x, y)；到了就停住，面向訪客。steer() 走到離目標 0.7 公里內會清掉目標，所以目標永遠放在前方 1.5 公里 */
function psyGo(j, g, s, w, x, y, dt) {
  const m = 1 + 0.22 * ((j.k || 1) - 1), ts = s + (PSY.R[0] * x + PSY.F[0] * y) * m, tw = w + (PSY.R[1] * x + PSY.F[1] * y) * m;
  g.zt = g.z;
  let a = ts - j.s, b = tw - j.w, e = Math.hypot(a, b);
  if (e < 0.2) { a = s - j.s; b = w - j.w; j.v *= Math.exp(-dt * 3.2); } else if (e > 0.8) j.v += dt * 0.75;
  j.tgt = null; j.tT = Math.max(j.tT || 0, 0.3);                     /* 來看你的時候先不管吃和追 */
  let q = Math.atan2(b, a) - j.th; q = Math.atan2(Math.sin(q), Math.cos(q)); j.th += q * Math.min(1, dt * 1.5);
  if (g.zt != null) j.z += (g.zt - j.z) * Math.min(1, dt * 0.22);
  const l = Math.hypot(a, b) || 1; g.p = [j.s + a / l * 1.5, j.w + b / l * 1.5];
  return e;
}

icvClearGoals = function() {
  if (typeof SIM === 'undefined' || !SIM.JEL) return;
  for (const j of SIM.JEL) if (j.goal && (psyOn(j.goal) || j.goal.k === 'hide')) j.goal = null;
  ICV.cleared = true;
};

/* 訪客在，但旁邊有葉片的不到 5 隻：鏡頭換到牠們最多的地方（護衛、國王不算，牠們不會離開堡壘） */
function psyStage(s, w, z, dt) {
  const L = SIM.JEL.filter(j => j.st === 'leaf' && !j.me && !j.king && !j.guard && !j._lo);
  const near = (a, b, c, r) => { let n = 0; for (const j of L) if (Math.hypot(j.s - a, j.w - b) < r && Math.abs(j.z - c) < 3200) n++; return n; };
  PSY.lone = near(s, w, z, 4.5) < 5 ? (PSY.lone || 0) + dt : 0;
  const now = icvNow(); if (PSY.lone < 1.2 || now < (PSY.stT || 0)) return;
  let best = null, bn = near(s, w, z, 4.5) + 1;
  for (const j of L) { const n = near(j.s, j.w, j.z, 3.2); if (n > bn) { bn = n; best = j; } }
  PSY.stT = now + 14; PSY.lone = 0; if (!best) return;
  const p = toXY(best.s, best.w); exPickShot('flock', null, [p[0], p[1], best.z], 30); PSY.moved = bn;
}

icvReact = function(dt) {
  const now = icvNow(), N = { cur: 0, alien: 0, foe: 0 };
  ICV.nPeek = ICV.nHide = 0;
  for (const j of SIM.JEL) {
    if (j.dim) j.dim *= Math.exp(-dt / 3);
    if (j._fear) j._fear *= Math.exp(-dt / 140);
    if (j._hab) j._hab *= Math.exp(-dt / 60);
    if (j.st === 'dead') continue;
    const k = j.goal && j.goal.k;
    if (k in N) N[k]++;
    if (k === 'cur' || k === 'alien') ICV.nPeek++; else if (k === 'hide') ICV.nHide++;
  }
  if (!ICV.P || ICV.pres < 0.3) { PSY.calm = 0; if (ICV.gone > 2 && !ICV.cleared) icvClearGoals(); return; }
  ICV.cleared = false;
  PSY.calm = ICV.spd < 0.5 ? PSY.calm + dt : 0;
  const s0 = toSW(ICV.P[0], ICV.P[1]), q = s0, s = q[0], w = q[1], z = ICV.P[2];
  psyStage(s, w, z, dt);
  psyBase();
  const push = icvClamp((ICV.spd - 0.55) / 1.1, 0, 1), still = ICV.still > 1.2;

  for (const j of SIM.JEL) {
    if (j.me || j.king || j._lo || j.st === 'dead' || j.st === 'shell') continue;
    const ds = j.s - s, dw = j.w - w, d = Math.hypot(ds, dw);
    if (d > 7 || Math.abs(j.z - z) > 4200) { if (psyOn(j.goal)) j.goal = null; continue; }
    const a = Math.atan2(dw, ds), leaf = j.st === 'leaf', G = j.goal;
    const away = (r, t, k) => { j.goal = { k, p: [s + Math.cos(a) * (d + r), w + Math.sin(a) * (d + r)], z: j.z + (j.z >= z ? 900 : -900), t }; };

    /* ---- 沒有葉片：只有現在的感覺 ---- */
    if (!leaf) {
      if (G && (G.k === 'alien' || G.k === 'foe')) { j.goal = null; continue; }   /* 剛失去葉片，不會說話了 */
      if (push > 0 && d < 3.2) {
        const x = push * (0.45 + 0.55 * (1 - j.bold)) * Math.exp(-(j._hab || 0)) * (1 - d / 3.2);
        if (x > 0.10 && !(G && G.k === 'hide')) { away(1.6, icvRand(1.5, 3), 'hide'); j.v += x * 1.6; j.ph = 0.06; j.wait = 0; j._hab = (j._hab || 0) + 0.6; }
      } else if (still && !psyOn(G) && !(G && G.k === 'hide')) {
        if (j.E < 0.5 && d < 5 && N.cur < 6 && Math.random() < dt * 0.35) j.goal = { k: 'cur', p: [s, w], z, t: icvRand(8, 16) };
        else if (j.E > 0.7 && d < 1.8 && Math.random() < dt * 0.6) away(2, icvRand(4, 7), 'shy');
      }
      if (j.goal && j.goal.k === 'cur') { const g = j.goal; if (g.sl == null) g.sl = psySlot(2); psyGo(j, g, s, w, PSY_SLOT[g.sl][0], PSY_SLOT[g.sl][1], dt); g.z = z - 260; }
      continue;
    }

    /* ---- 有葉片：性格加上記得的事 ---- */
    const T = psyOf(j), big = j.n === 16 ? 0.35 : j.n === 4 ? 0.6 : 1, F = j._fear || 0;
    if (push > 0 && d < 3.2) {
      const x = push * (0.45 + 0.55 * (1 - j.bold)) * big * (j.guard ? 0.5 : 1) * (1 + 0.9 * F) * (1 - d / 3.2);
      if (x > 0.16 && !(G && G.k === 'hide')) {
        if (T === 'foe' && F < 0.9 && x < 0.6 && (N.foe < 2 || G && G.k === 'foe')) {
          if (!(G && G.k === 'foe')) { j.goal = { k: 'foe', p: [s, w], z, t: 40, ph: 'in', n: 0 }; N.foe++; }
        } else {
          away(4.5 + 2 * F, icvRand(5, 10) * (1 + F), 'hide'); j.th = a; j.v += x * 2.4; if (x > 0.3 || F > 0.3) j.dim = 1;
          if (F > 0.3 && d < 2.6) psyNote('有一隻記得你嚇過牠');
        }
        j._fear = Math.min(1.6, F + 0.35 + 0.4 * x);
      }
      continue;
    }
    if (G && G.k === 'hide') continue;
    if (still && F > 0 && d < 4) j._fear = F * Math.exp(-dt / 18);   /* 你不動，牠慢慢放心 */
    if (j.guard) continue;

    const scared = F > 0.35, kind = scared ? 'shy' : T;
    if (still && d < 5 && !psyOn(G) && now > (j._psyT || 0)) {
      const r = Math.random() / dt * (0.5 + d / 4);   /* 近的比較容易注意到你 */
      if (kind === 'shy') {
        if (!scared && PSY.calm > 14 && j.bold > 0.15 && r < 0.25) { j.goal = { k: 'cur', p: [s, w], z, t: icvRand(10, 16), far: 1 }; psyNote('有一隻怕生的慢慢靠過來了'); }
        else if (d < 3.4 && r < 1.2) { away(2.6, icvRand(4, 8), 'shy'); j.dim = 0.9; }
      } else if (kind === 'cur' && N.cur < 6 && r < 0.20 + 0.45 * j.cur) { j.goal = { k: 'cur', p: [s, w], z, t: icvRand(14, 26) }; N.cur++; }
      else if (kind === 'talk' && N.alien < 2 && r < 0.45) { j.goal = { k: 'alien', p: [s, w], z, t: 45, step: 0, next: 0 }; N.alien++; SD.cd.set(j.id, now + 60); }
      else if (kind === 'foe' && N.foe < 1 && r < 0.30) { j.goal = { k: 'foe', p: [s, w], z, t: 40, ph: 'in', n: 0 }; N.foe++; }
    }

    const g = j.goal; if (!psyOn(g) || g.k === 'shy') continue;
    j._psyT = now + 14;
    if (g.sl == null) g.sl = psySlot(g.k === 'cur' ? 2 : 0);
    const Q = PSY_SLOT[g.sl], sd = Q[0] < 0 ? -1 : 1;
    if (g.k === 'cur') {                       /* 好奇：繞著看 */
      if (g.far) psyGo(j, g, s, w, sd * 1.05, 0.7, dt);
      else { g.o = (g.o || 0) + dt * 0.38; psyGo(j, g, s, w, sd * 0.85 * Math.cos(g.o), 0.45 + 0.4 * Math.sin(g.o * 1.3), dt); }
      g.z = z + ((j.id % 3) - 1) * 420;
    } else if (g.k === 'alien') {              /* 想溝通：停在一段距離外說一句，等你 */
      const e = psyGo(j, g, s, w, Q[0] * (g.ans ? 0.8 : 1.12), Q[1], dt); g.z = z + (j.id % 2 ? 160 : -160);
      if (g.said && !g.ans && now - g.said > 2.5 && now - g.said < 12 && ICV.spd > 0.18 && ICV.spd < 0.5) { g.ans = 1; g.next = now + 0.8; g.t = Math.max(g.t, 20); psyNote('你輕輕動了一下，牠回應你了'); }
      if (e < 0.45 && now > g.next && now >= SD.fullLockUntil && now > PSY.say) {
        loSay(j, [[2, 6], [1, 6], [1, 7, 15]][g.step % 3]); g.step++; g.said = now; g.next = now + 10; PSY.say = now + 5;
        if (g.step === 1) psyNote('有一隻在對你說話');
      }
    } else {                                   /* 敵意：擋在前面，衝過來又停住，不碰到你 */
      g.z = z;
      if (g.ph === 'in') {
        const e = psyGo(j, g, s, w, sd * (g.go ? 0.5 : 1.25), 0.12, dt);
        if (!g.go && e < 0.4) { g.go = 1; j.v += 1.0; sdAlarm(j); psyNote('有一隻不讓你靠近'); }
        else if (g.go && e < 0.25) { g.ph = 'hold'; g.u = now + 2.4; sdAlarm(j); }
      } else if (g.ph === 'hold') { psyGo(j, g, s, w, sd * 0.5, 0.12, dt); if (now > g.u) { g.ph = 'out'; g.u = now + 5; } }
      else if (psyGo(j, g, s, w, sd * 1.25, 0.25, dt) < 0.35 || now > g.u) { g.ph = 'in'; g.go = 0; if (++g.n >= 3) { j.goal = null; j._psyT = now + 25; } }
    }
  }
};

/* 左下角的標籤加上性格 */
var psyTag0 = exJellyTag, psyTrait0 = exTraitTag;
exTraitTag = function(g) { const t = psyTrait0(g), j = PSY.tj, n = j && j.st === 'leaf' && !j.king ? PSY.name[psyOf(j)] : ''; return n ? n + (t ? ' · ' + t.split(' · ').slice(0, 2).join(' · ') : '') : t; };
exJellyTag = function(j) { PSY.tj = j; try { psyTag0(j); } finally { PSY.tj = null; } };
