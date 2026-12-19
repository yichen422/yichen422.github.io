/**
 * 奕辰的角落：遊戲排行榜後端（Google Apps Script，綁在試算表上）
 *
 * 安裝步驟：
 *   1. 到 script.google.com 新增專案，把這整份程式貼上，取代原本的內容，按儲存。
 *   2. 上方函式選單選 setup，按「執行」，依照畫面授權（只會用到 SS_ID 這份試算表）。
 *   3. 右上角「部署 → 新增部署作業」，類型選「網頁應用程式」：
 *        執行身分：我　／　誰可以存取：所有人
 *      按「部署」，複製「網頁應用程式網址」（https://script.google.com/macros/s/.../exec）。
 *
 * 試算表會有三個分頁：
 *   保齡球排行榜：每一筆登記的分數（時間、暱稱、總分、每一格的分數）
 *   股價作答統計：只有三個數字（多少人回答過、累計幾題、答對幾題），不留每一題的紀錄
 *   股價連勝排行榜：登記的連續猜中次數
 *   留言板：訪客留言（時間、暱稱、留言、顯示）。想隱藏某一則，把它的「顯示」改成 FALSE，或直接刪掉那一列
 *   瀏覽統計：每天每個頁面被打開幾次、有幾個不同的訪客（同一個瀏覽器一天只算一次）。不記錄 IP 或任何個人資料
 *   TAIEX日資料：網站內建資料（到 2026/12/4）之後的加權指數每日收盤，由網站自動向證交所抓取
 *
 * 同一個暱稱只會留一筆：新成績比較好才覆蓋，否則保留原本的成績。
 */

// 資料存在這份試算表（奕辰的角落｜遊戲排行榜資料）
const SS_ID = '1CknA0zNt6AZhLCbN4ymQt-JQWlfDQ3R6vhSR_rYaqZU';
const ss_ = () => SpreadsheetApp.openById(SS_ID);

const SHEET = { bowl: '保齡球排行榜', stat: '股價作答統計', streak: '股價連勝排行榜', msg: '留言板', tx: 'TAIEX日資料', visit: '瀏覽統計', click: '點擊統計' };
const HEAD = {
  bowl: ['時間', '暱稱', '總分', '第1格', '第2格', '第3格', '第4格', '第5格', '第6格', '第7格', '第8格', '第9格', '第10格', 'rolls', 'splits'],
  stat: ['回答過的人數', '累計題數', '答對題數', '更新時間'],
  streak: ['時間', '暱稱', '連續猜中'],
  msg: ['時間', '暱稱', '留言', '顯示', '奕辰回覆'],
  tx: ['日期', '收盤指數'],
  visit: ['日期', '頁面', '瀏覽次數', '不重複訪客'],
  click: ['日期', '項目', '點擊次數']
};

function setup() {
  const ss = ss_();
  Object.keys(SHEET).forEach(k => sheet_(ss, k));
  const st = sheet_(ss, 'stat');
  if (st.getLastRow() < 2) st.appendRow([0, 0, 0, new Date()]);
  const first = ss.getSheets()[0];
  if (first.getName() !== SHEET.bowl && first.getLastRow() === 0 && ss.getSheets().length > 3) ss.deleteSheet(first);
}

function sheet_(ss, key) {
  let sh = ss.getSheetByName(SHEET[key]);
  if (!sh) {
    sh = ss.insertSheet(SHEET[key]);
    sh.appendRow(HEAD[key]);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HEAD[key].length).setFontWeight('bold');
  }
  return sh;
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  if (e && e.parameter && e.parameter.tx) {
    try { return json_({ ok: true, tx: taiex_(String(e.parameter.tx)) }); }
    catch (err) { return json_({ ok: false, error: String(err && err.message || err) }); }
  }
  return json_({ ok: true, data: stats_() });
}

// ---- 台股加權指數每日收盤：網站內建資料只到 TX_BASE，之後的日子由這裡補 ----
// 有人打開網頁時檢查一次；同一小時內最多向證交所抓一次，抓到的資料存在「TAIEX日資料」分頁
const TX_BASE = 20261204;
function taiex_(since) {
  const from = Math.max(TX_BASE, Number(since) || TX_BASE);
  const cache = CacheService.getScriptCache();
  if (!cache.get('txchk')) {
    const lock = LockService.getScriptLock();
    if (lock.tryLock(20000)) {
      try { if (!cache.get('txchk')) { txUpdate_(); cache.put('txchk', '1', 3600); } }
      catch (err) { console.error(err); cache.put('txchk', '1', 600); }   // 抓失敗就 10 分鐘後再試
      finally { lock.releaseLock(); }
    }
  }
  const sh = sheet_(ss_(), 'tx'), n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, 2).getValues().map(r => [Number(r[0]), Number(r[1])]).filter(r => r[0] > from && r[1] > 0);
}

function txUpdate_() {
  const sh = sheet_(ss_(), 'tx'), n = sh.getLastRow();
  const last = n < 2 ? TX_BASE : Number(sh.getRange(n, 1).getValue());
  const now = new Date(Utilities.formatDate(new Date(), 'Asia/Taipei', "yyyy-MM-dd'T'00:00:00"));
  let y = Math.floor(last / 10000), m = Math.floor(last / 100) % 100;
  const rows = [];
  while (y < now.getFullYear() || (y === now.getFullYear() && m <= now.getMonth() + 1)) {
    const url = 'https://www.twse.com.tw/rwd/zh/TAIEX/MI_5MINS_HIST?response=json&date=' + y + String(m).padStart(2, '0') + '01';
    const res = UrlFetchApp.fetch(url, { muteHttpExceptions: true, headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (res.getResponseCode() !== 200) throw new Error('證交所回應 ' + res.getResponseCode());
    const j = JSON.parse(res.getContentText());
    (j.data || []).forEach(r => {
      const p = String(r[0]).split('/').map(Number), d = (p[0] + 1911) * 10000 + p[1] * 100 + p[2];
      const c = Number(String(r[4]).replace(/,/g, ''));
      if (d > last && c > 0) rows.push([d, c]);
    });
    if (++m > 12) { m = 1; y++; }
    Utilities.sleep(400);
  }
  rows.sort((a, b) => a[0] - b[0]);
  if (rows.length) sh.getRange(sh.getLastRow() + 1, 1, rows.length, 2).setValues(rows);
}

function doPost(e) {
  try {
    // 先在鎖外面把資料檢查好，鎖只包住「讀寫試算表」這一小段
    const d = JSON.parse(e.postData.contents || '{}');
    const now = new Date();
    if (d.action === 'visit') return json_(visit_(d));
    if (d.action === 'click') return json_(click_(d));
    let job, extra = {};
    if (d.action === 'bowl') {
      const g = score_(d.rolls, d.splits);
      const frames = g.marks.map((m, i) => `${m}｜${g.cum[i]}`);
      const name = name_(d.name);
      const row = [now, name, g.total].concat(frames, [JSON.stringify(d.rolls), JSON.stringify(g.splits)]);
      job = ss => Object.assign(extra, upsert_(sheet_(ss, 'bowl'), name, 3, g.total, row));
    } else if (d.action === 'guess') {
      const ok = d.ok === true, first = d.first === true;
      job = ss => {
        const sh = sheet_(ss, 'stat');
        if (sh.getLastRow() < 2) sh.appendRow([0, 0, 0, now]);
        const v = sh.getRange(2, 1, 1, 3).getValues()[0].map(Number);
        sh.getRange(2, 1, 1, 4).setValues([[v[0] + (first ? 1 : 0), v[1] + 1, v[2] + (ok ? 1 : 0), now]]);
      };
    } else if (d.action === 'streak') {
      const n = Number(d.streak);
      if (!Number.isInteger(n) || n < 1 || n > 500) throw new Error('連勝次數不合理');
      const name = name_(d.name);
      job = ss => Object.assign(extra, upsert_(sheet_(ss, 'streak'), name, 3, n, [now, name, n]));
    } else if (d.action === 'msg') {
      const name = name_(d.name), text = text_(d.text);
      job = ss => { msgLimit_(); sheet_(ss, 'msg').appendRow([now, safe_(name), safe_(text), true]); };
    } else {
      throw new Error('未知的動作');
    }
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(25000)) throw new Error('伺服器忙碌中，請再按一次送出');
    try {
      rateLimit_();
      job(ss_());
      SpreadsheetApp.flush();
    } finally {
      lock.releaseLock();
    }
    return json_(Object.assign({ ok: true, data: stats_() }, extra));
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  }
}

// 同一個暱稱只留一筆：新成績（第 col 欄）比較好才覆蓋，否則保留原本的
function upsert_(sh, name, col, value, row) {
  const n = sh.getLastRow();
  const names = n < 2 ? [] : sh.getRange(2, 2, n - 1, 1).getValues().map(r => String(r[0]));
  const i = names.indexOf(name);
  if (i < 0) { sh.appendRow(row); return { result: 'new' }; }
  const old = Number(sh.getRange(i + 2, col).getValue());
  if (value > old) { sh.getRange(i + 2, 1, 1, row.length).setValues([row]); return { result: 'better', old }; }
  return { result: 'kept', old };
}

// 一次性整理舊資料：把逐題紀錄換成統計數字、刪掉逐題紀錄；排行榜同暱稱只留最好的一筆
function migrate() {
  const ss = ss_();
  const old = ss.getSheetByName('股價作答紀錄');
  const st = sheet_(ss, 'stat');
  if (old) {
    const n = old.getLastRow();
    const rows = n < 2 ? [] : old.getRange(2, 1, n - 1, 3).getValues();
    const players = new Set(rows.map(r => r[1])).size;
    const correct = rows.filter(r => r[2] === '對').length;
    if (st.getLastRow() < 2) st.appendRow([players, rows.length, correct, new Date()]);
    else st.getRange(2, 1, 1, 4).setValues([[players, rows.length, correct, new Date()]]);
    ss.deleteSheet(old);
  } else if (st.getLastRow() < 2) st.appendRow([0, 0, 0, new Date()]);
  ['bowl', 'streak'].forEach(k => {
    const sh = sheet_(ss, k), n = sh.getLastRow();
    if (n < 3) return;
    const rows = sh.getRange(2, 1, n - 1, sh.getLastColumn()).getValues();
    const best = new Map();
    rows.forEach(r => { const p = best.get(r[1]); if (!p || Number(r[2]) > Number(p[2])) best.set(r[1], r); });
    const keep = [...best.values()];
    sh.getRange(2, 1, n - 1, sh.getLastColumn()).clearContent();
    if (keep.length) sh.getRange(2, 1, keep.length, keep[0].length).setValues(keep);
  });
}

// 全站每分鐘最多 120 次寫入，避免被灌爆
function rateLimit_() {
  const c = CacheService.getScriptCache();
  const k = 'rl' + Math.floor(Date.now() / 60000);
  const n = Number(c.get(k) || 0) + 1;
  if (n > 120) throw new Error('太多人同時送出，請稍後再試');
  c.put(k, String(n), 120);
}

// ---- 瀏覽統計：只記每天每頁的次數，不記任何個人資料 ----
const PAGES = { home: '首頁', sa: '數學系學會', modeling: '數學建模講義', probability: '機率論講義', 'review-econ': '經濟學作業詳解', 'review-econ-final': '經濟學期末複習', 'review-modeling-hw': '數學建模 HW7–8 詳解', 'review-business': '企業概論段考關鍵字', 'review-nla': '數值線性代數期末複習' };
function visit_(d) {
  const page = PAGES[d.page]; if (!page) return { ok: false, error: '未知的頁面' };
  const cache = CacheService.getScriptCache(), k = 'v' + Math.floor(Date.now() / 60000), c = Number(cache.get(k) || 0) + 1;
  if (c > 300) return { ok: false, error: 'busy' };   // 每分鐘最多記 300 次，避免被灌爆
  cache.put(k, String(c), 120);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return { ok: false, error: 'busy' };
  try {
    const sh = sheet_(ss_(), 'visit'), day = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy/MM/dd'), n = sh.getLastRow();
    const from = Math.max(2, n - 29), rows = n >= 2 ? sh.getRange(from, 1, n - from + 1, 4).getDisplayValues() : [];
    const i = rows.findIndex(r => r[0] === day && r[1] === page);
    if (i < 0) sh.appendRow(["'" + day, page, 1, d.uniq === true ? 1 : 0]);
    else { const r = from + i, v = sh.getRange(r, 3, 1, 2).getValues()[0]; sh.getRange(r, 3, 1, 2).setValues([[Number(v[0]) + 1, Number(v[1]) + (d.uniq === true ? 1 : 0)]]); }
  } finally { lock.releaseLock(); }
  return { ok: true };
}

// 點擊統計：只記「哪個東西被點了幾次」（按日期加總），不記誰點的、也不記輸入的文字
function click_(d) {
  const items = (Array.isArray(d.items) ? d.items : []).slice(0, 10)
    .map(s => String(s).replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60))
    .filter(s => s && !/https?:|www\./i.test(s));
  if (!items.length) return { ok: false, error: '沒有項目' };
  const cache = CacheService.getScriptCache(), k = 'c' + Math.floor(Date.now() / 60000), c = Number(cache.get(k) || 0) + 1;
  if (c > 300) return { ok: false, error: 'busy' };
  cache.put(k, String(c), 120);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return { ok: false, error: 'busy' };
  try {
    const sh = sheet_(ss_(), 'click'), day = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy/MM/dd'), n = sh.getLastRow();
    const from = Math.max(2, n - 499), rows = n >= 2 ? sh.getRange(from, 1, n - from + 1, 3).getDisplayValues() : [];
    const count = {}; items.forEach(s => count[s] = (count[s] || 0) + 1);
    const add = [];
    Object.keys(count).forEach(s => {
      const i = rows.findIndex(r => r[0] === day && r[1] === s);
      if (i < 0) add.push(["'" + day, safe_(s), count[s]]);
      else { const cell = sh.getRange(from + i, 3); cell.setValue(Number(cell.getValue()) + count[s]); }
    });
    if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, 3).setValues(add);
  } finally { lock.releaseLock(); }
  return { ok: true };
}

// 留言：去掉控制字元、限制 120 字，不接受網址（擋廣告）
function text_(s) {
  const t = String(s || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t) throw new Error('留言不能是空的');
  if (t.length > 120) throw new Error('留言最多 120 個字');
  if (/https?:|www\.|\.(com|net|org|io|cc|xyz)\b/i.test(t)) throw new Error('留言裡不能放網址');
  return t;
}

// 以 = + - @ 開頭的文字前面加 '，避免被試算表當成公式
function safe_(s) { return /^[=+\-@]/.test(s) ? "'" + s : s; }

// 留言板另外限制：全站每分鐘最多 10 則
function msgLimit_() {
  const c = CacheService.getScriptCache();
  const k = 'msg' + Math.floor(Date.now() / 60000);
  const n = Number(c.get(k) || 0) + 1;
  if (n > 10) throw new Error('留言的人太多了，請過一分鐘再試');
  c.put(k, String(n), 120);
}

function name_(s) {
  const t = String(s || '').replace(/[<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12);
  return t || '匿名';
}

// 依照每一球的倒瓶數重算分數，並檢查是不是合法的一局
function score_(rolls, splits) {
  if (!Array.isArray(rolls) || rolls.length < 11 || rolls.length > 21) throw new Error('球數不合理');
  rolls.forEach(v => { if (!Number.isInteger(v) || v < 0 || v > 10) throw new Error('倒瓶數不合理'); });
  splits = Array.isArray(splits) && splits.length === rolls.length ? splits.map(Boolean) : rolls.map(() => false);
  const sym = (v, k) => (splits[k] ? 'S' : '') + (v === 0 ? '-' : String(v));
  const marks = [], cum = [];
  let i = 0, tot = 0;
  const need = n => { if (i + n > rolls.length) throw new Error('這一局還沒打完'); };
  for (let f = 0; f < 9; f++) {
    need(1);
    if (rolls[i] === 10) {
      need(3); tot += 10 + rolls[i + 1] + rolls[i + 2]; marks.push('X'); i += 1;
    } else {
      need(2);
      const a = rolls[i], b = rolls[i + 1];
      if (a + b > 10) throw new Error('第 ' + (f + 1) + ' 格倒瓶數超過 10');
      if (a + b === 10) { need(3); tot += 10 + rolls[i + 2]; marks.push(sym(a, i) + ' /'); }
      else { tot += a + b; marks.push(sym(a, i) + ' ' + sym(b, i + 1)); }
      i += 2;
    }
    cum.push(tot);
  }
  const r = rolls.slice(i);
  const [a, b, c] = r;
  if (r.length < 2) throw new Error('這一局還沒打完');
  if (a < 10 && a + b > 10) throw new Error('第 10 格倒瓶數超過 10');
  const bonus = a === 10 || a + b === 10;
  if (r.length !== (bonus ? 3 : 2)) throw new Error('第 10 格球數不對');
  if (a === 10 && b < 10 && b + c > 10) throw new Error('第 10 格倒瓶數超過 10');
  let m = a === 10 ? 'X' : sym(a, i);
  m += ' ' + (b === 10 && a === 10 ? 'X' : a < 10 && a + b === 10 ? '/' : sym(b, i + 1));
  if (bonus) {
    const fresh = (a === 10 && b === 10) || (a < 10 && a + b === 10);
    m += ' ' + (c === 10 && fresh ? 'X' : !fresh && b + c === 10 ? '/' : sym(c, i + 2));
  }
  tot += a + b + (bonus ? c : 0);
  marks.push(m); cum.push(tot);
  if (tot > 300) throw new Error('分數不合理');
  return { total: tot, marks, cum, splits };
}

function stats_() {
  const ss = ss_();
  const rows = sh => { const n = sh.getLastRow(); return n < 2 ? [] : sh.getRange(2, 1, n - 1, sh.getLastColumn()).getValues(); };
  const bowl = rows(sheet_(ss, 'bowl'))
    .map(r => ({ t: new Date(r[0]).getTime(), name: String(r[1]), total: Number(r[2]), frames: r.slice(3, 13).map(String) }))
    .sort((x, y) => y.total - x.total || x.t - y.t).slice(0, 10);
  const st = sheet_(ss, 'stat');
  const v = st.getLastRow() < 2 ? [0, 0, 0] : st.getRange(2, 1, 1, 3).getValues()[0].map(Number);
  const streak = rows(sheet_(ss, 'streak'))
    .map(r => ({ t: new Date(r[0]).getTime(), name: String(r[1]), streak: Number(r[2]) }))
    .sort((x, y) => y.streak - x.streak || x.t - y.t).slice(0, 10);
  const msgs = rows(sheet_(ss, 'msg'))
    .filter(r => r[3] !== false && String(r[3]).toUpperCase() !== 'FALSE' && String(r[2]).trim())
    .map(r => ({ t: new Date(r[0]).getTime(), name: String(r[1]), text: String(r[2]), reply: String(r[4] == null ? '' : r[4]).trim().slice(0, 500) }))
    .sort((x, y) => y.t - x.t).slice(0, 30);
  return {
    bowl,
    stock: { players: v[0], total: v[1], correct: v[2] },
    streak,
    msgs
  };
}

// 手動測試：在編輯器選這個函式按「執行」，第一次會要求授權連到外部網站（證交所）
function testTaiex() {
  txUpdate_();
  console.log(taiex_(String(TX_BASE)));
}

// ---- 每週報告：每週一早上 8 點寄一封信，整理過去 7 天的使用情況 ----
// 第一次使用：在編輯器選 setupWeeklyReport 按「執行」並授權（會順便立刻寄一封試寄的信）
function setupWeeklyReport() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'weeklyReport').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('weeklyReport').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(8).inTimezone('Asia/Taipei').create();
  weeklyReport();
}

function weeklyReport() {
  const ss = ss_(), tz = 'Asia/Taipei', now = new Date(), DAY = 864e5;
  const fmt = (d, p) => Utilities.formatDate(new Date(d), tz, p || 'yyyy/MM/dd');
  const end = new Date(fmt(now, "yyyy-MM-dd'T'00:00:00") + '+08:00'), start = new Date(end.getTime() - 7 * DAY), prev = new Date(start.getTime() - 7 * DAY);
  const inWeek = t => t >= start && t < end, inPrev = t => t >= prev && t < start;
  const rows = sh => { const n = sh.getLastRow(); return n < 2 ? [] : sh.getRange(2, 1, n - 1, sh.getLastColumn()).getValues(); };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const toDate = v => v instanceof Date ? v : new Date(String(v).replace(/^'/, '').replace(/\//g, '-') + 'T00:00:00+08:00');

  // 瀏覽統計
  const vis = rows(sheet_(ss, 'visit')), pages = ['首頁', '數學系學會', '數學建模講義', '機率論講義', '經濟學作業詳解', '經濟學期末複習', '數學建模 HW7–8 詳解', '企業概論段考關鍵字', '數值線性代數期末複習'];
  const sum = (f, p, col) => vis.filter(r => f(toDate(r[0])) && r[1] === p).reduce((a, r) => a + Number(r[col] || 0), 0);
  let vt = 0, ut = 0, vp = 0;
  const vRows = pages.map(p => { const v = sum(inWeek, p, 2), u = sum(inWeek, p, 3), pv = sum(inPrev, p, 2); vt += v; ut += u; vp += pv;
    return `<tr><td>${p}</td><td align="right">${v}</td><td align="right">${u}</td><td align="right">${pv}</td></tr>`; }).join('');

  // 點擊
  const clk = {}, clkPrev = {};
  rows(sheet_(ss, 'click')).forEach(r => { const t = toDate(r[0]), k = String(r[1]).replace(/^'/, ''), v = Number(r[2] || 0);
    if (inWeek(t)) clk[k] = (clk[k] || 0) + v; else if (inPrev(t)) clkPrev[k] = (clkPrev[k] || 0) + v; });
  const clkList = Object.keys(clk).sort((a, b) => clk[b] - clk[a]), clkTotal = clkList.reduce((a, k) => a + clk[k], 0);
  const cHtml = clkList.length ? `<p>這週一共點了 <b>${clkTotal}</b> 下，下面是前 ${Math.min(40, clkList.length)} 名（完整清單在試算表「點擊統計」分頁）。</p><table cellpadding="5" style="border-collapse:collapse" border="1"><tr><th>項目</th><th>點擊次數</th><th>上週</th></tr>` +
    clkList.slice(0, 40).map(k => `<tr><td>${esc(k)}</td><td align="right">${clk[k]}</td><td align="right">${clkPrev[k] || 0}</td></tr>`).join('') + '</table>' : '<p>這週還沒有點擊紀錄。</p>';

  // 留言
  const msgs = rows(sheet_(ss, 'msg')).filter(r => inWeek(new Date(r[0])));
  const mHtml = msgs.length ? '<ul>' + msgs.map(r => `<li>${fmt(r[0], 'MM/dd HH:mm')}　<b>${esc(r[1])}</b>：${esc(r[2])}${r[3] === false || String(r[3]).toUpperCase() === 'FALSE' ? '（已隱藏）' : ''}${String(r[4] || '').trim() ? '<br><span style="color:#0f4c9e">↳ 你的回覆：' + esc(r[4]) + '</span>' : ''}</li>`).join('') + '</ul>' : '<p>這週沒有新留言。</p>';

  // 遊戲
  const bowl = rows(sheet_(ss, 'bowl')).filter(r => inWeek(new Date(r[0])));
  const streak = rows(sheet_(ss, 'streak')).filter(r => inWeek(new Date(r[0])));
  const st = sheet_(ss, 'stat'), sv = st.getLastRow() < 2 ? [0, 0, 0] : st.getRange(2, 1, 1, 3).getValues()[0].map(Number);
  const props = PropertiesService.getScriptProperties(), last = JSON.parse(props.getProperty('reportStock') || 'null');
  const dq = last ? sv[1] - last[1] : null, dc = last ? sv[2] - last[2] : null, dp = last ? sv[0] - last[0] : null;
  props.setProperty('reportStock', JSON.stringify(sv));

  // TAIEX 資料
  const tx = sheet_(ss, 'tx'), txLast = tx.getLastRow() >= 2 ? String(tx.getRange(tx.getLastRow(), 1).getValue()) : '20261204';

  const range = `${fmt(start)}–${fmt(end.getTime() - DAY)}`;
  const html = `<div style="font-family:sans-serif;line-height:1.6;color:#222">
<h2 style="margin:0 0 4px">奕辰的角落｜每週報告</h2><p style="color:#666;margin:0 0 16px">${range}</p>
<h3>瀏覽</h3><p>這週一共被打開 <b>${vt}</b> 次，約 <b>${ut}</b> 位不重複訪客（上週 ${vp} 次）。</p>
<table cellpadding="6" style="border-collapse:collapse" border="1"><tr><th>頁面</th><th>瀏覽次數</th><th>不重複訪客</th><th>上週瀏覽</th></tr>${vRows}</table>
<h3>點擊</h3>${cHtml}
<h3>留言板（${msgs.length} 則新留言）</h3>${mHtml}
<p style="color:#666;font-size:13px">想回覆某一則：到試算表「留言板」分頁，在那一列的「奕辰回覆」欄打字，網站上就會出現在留言下面。想隱藏某一則：把「顯示」改成 FALSE。</p>
<h3>遊戲</h3><ul>
<li>保齡球排行榜這週有 ${bowl.length} 筆登記${bowl.length ? '：' + bowl.map(r => `${esc(r[1])} ${r[2]} 分`).join('、') : ''}</li>
<li>股價連勝排行榜這週有 ${streak.length} 筆登記${streak.length ? '：' + streak.map(r => `${esc(r[1])} ${r[2]} 次`).join('、') : ''}</li>
<li>哪條是真股價：累計 ${sv[1]} 題、答對 ${sv[2]} 題、${sv[0]} 人回答過${last ? `（這週新增 ${dq} 題、答對 ${dc} 題、${dp} 位新玩家）` : '（從下週開始會顯示這週新增多少）'}</li>
</ul>
<h3>其他</h3><ul><li>網站的加權指數資料目前更新到 ${txLast.slice(0, 4)}/${txLast.slice(4, 6)}/${txLast.slice(6, 8)}</li></ul>
<p style="color:#999;font-size:12px">這封信由「奕辰的角落 排行榜後端」每週一早上 8 點自動寄出。不想再收到：在 Apps Script 左邊的「觸發條件」刪掉 weeklyReport。</p></div>`;
  MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail(), subject: `奕辰的角落 每週報告 ${range}`, htmlBody: html });
}
