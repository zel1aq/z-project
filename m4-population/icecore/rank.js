/* ================= 常駐排行榜（全湖前 5 名＋我的名次） ================= */
/* 全域名稱一律以 RK / rk 開頭，避免與其他腳本撞名；樣式由本檔插入 <style>，不改 index.html 樣式區。 */

var RK_NAME = {0: '零葉水母', 1: '一葉', 4: '四葉', 16: '十六葉'};
var RK_EL = null;
var RK_READY = false;
var RK_SHOWN = false;

function rkInit() {
  if (RK_READY) return;
  RK_READY = true;

  var st = document.createElement('style');
  st.id = 'rkStyle';
  st.textContent =
    '#rkBoard{position:fixed;top:58px;right:22px;z-index:5;width:196px;pointer-events:none;' +
    'padding:10px 12px;box-sizing:border-box;' +
    'background:rgba(4,9,24,.48);border:1px solid rgba(190,220,255,.16);' +
    'font:300 12.5px/1.65 var(--sans);color:rgba(200,220,245,.72);' +
    'font-variant-numeric:tabular-nums;text-shadow:0 0 6px #020610}' +
    '#rkBoard .rk-h{display:flex;justify-content:space-between;align-items:baseline;' +
    'margin:0 0 6px;padding-bottom:4px;border-bottom:1px solid rgba(190,220,255,.14);' +
    'font-family:var(--serif);font-weight:500;font-size:13px;letter-spacing:.08em;color:#e6f1ff}' +
    '#rkBoard .rk-r{display:flex;align-items:baseline;gap:6px;white-space:nowrap}' +
    '#rkBoard .rk-n{width:18px;font-family:var(--mono);font-size:11px;color:rgba(160,195,235,.65);text-align:right;flex:none}' +
    '#rkBoard .rk-t{flex:1;overflow:hidden;text-overflow:ellipsis}' +
    '#rkBoard .rk-e{font-family:var(--mono);font-size:11px;color:rgba(175,210,245,.55);flex:none}' +
    '#rkBoard .rk-me{color:#fff;font-weight:400;text-shadow:0 0 10px rgba(160,200,255,.75)}' +
    '#rkBoard .rk-me .rk-n,#rkBoard .rk-me .rk-e{color:#dcecff}' +
    '#rkBoard .rk-sep{margin-top:5px;padding-top:5px;border-top:1px solid rgba(190,220,255,.14)}' +
    'body.menu #rkBoard,body.over #rkBoard,body.obs #rkBoard,body.tab #rkBoard{display:none!important}' +
    'body.map #rkBoard{right:296px}';
  document.head.appendChild(st);

  var host = document.getElementById('ui') || document.body;
  RK_EL = document.createElement('div');
  RK_EL.id = 'rkBoard';
  host.appendChild(RK_EL);
}

function rkLabel(j) {
  var s = RK_NAME[j.n] || (j.n + '葉');
  if (j.king) s += '　國王';
  else if (j.guard) s += '　護衛';
  if (typeof ME !== 'undefined' && j === ME) s += '　你';
  return s;
}

function rkRow(rankText, labelText, energyVal, cls) {
  return '<div class="rk-r' + (cls ? ' ' + cls : '') + '">' +
    '<span class="rk-n">' + rankText + '</span>' +
    '<span class="rk-t">' + labelText + '</span>' +
    '<span class="rk-e">' + energyVal + '</span></div>';
}

function rkUpdate() {
  if (!RK_EL || typeof SIM === 'undefined' || !SIM || !SIM.JEL) return;
  var bd = document.body;
  if (bd.classList.contains('menu') || bd.classList.contains('over')) return;

  var list = [];
  for (var i = 0; i < SIM.JEL.length; i++) {
    var j = SIM.JEL[i];
    if (j && j.st === 'leaf') list.push(j);
  }
  var hasMe = typeof ME !== 'undefined' && ME;
  if (hasMe && ME.st === 'leaf' && list.indexOf(ME) < 0) list.push(ME);

  list.sort(function(a, b) {
    return (b.n - a.n) || ((b.E || 0) - (a.E || 0)) || ((a.id || 0) - (b.id || 0));
  });

  var html = '<div class="rk-h"><span>全湖最大</span><span class="rk-e">能量</span></div>';   /* 2026-12-02 Claude：右邊的數字補上標示 */
  var topN = Math.min(5, list.length);
  for (var k = 0; k < topN; k++) {
    var it = list[k];
    var isMe = hasMe && it === ME;
    html += rkRow(k + 1, rkLabel(it), Math.round((it.E || 0) * 100), isMe ? 'rk-me' : '');
  }

  if (hasMe) {
    if (ME.st === 'leaf') {
      var meIdx = list.indexOf(ME);
      if (meIdx >= 5) {
        html += rkRow(meIdx + 1, rkLabel(ME), Math.round((ME.E || 0) * 100), 'rk-me rk-sep');
      }
    } else if (ME.st === 'zero') {
      html += rkRow('—', '零葉水母　你', Math.round((ME.E || 0) * 100), 'rk-me rk-sep');
    }
  }

  RK_EL.innerHTML = html;
}

rkInit();

var rkDraw0 = draw;
draw = function() {
  rkDraw0();
  if (typeof frameCount === 'undefined') return;
  var bd = document.body;
  var hidden = bd.classList.contains('menu') || bd.classList.contains('over');
  if (hidden) { RK_SHOWN = false; return; }
  if (!RK_SHOWN || frameCount % 30 === 0) { RK_SHOWN = true; rkUpdate(); }
};
