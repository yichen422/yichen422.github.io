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

const SHEET = { bowl: '保齡球排行榜', stat: '股價作答統計', streak: '股價連勝排行榜', msg: '留言板', tx: 'TAIEX日資料', visit: '瀏覽統計' };
const HEAD = {
  bowl: ['時間', '暱稱', '總分', '第1格', '第2格', '第3格', '第4格', '第5格', '第6格', '第7格', '第8格', '第9格', '第10格', 'rolls', 'splits'],
  stat: ['回答過的人數', '累計題數', '答對題數', '更新時間'],
  streak: ['時間', '暱稱', '連續猜中'],
  msg: ['時間', '暱稱', '留言', '顯示'],
  tx: ['日期', '收盤指數'],
  visit: ['日期', '頁面', '瀏覽次數', '不重複訪客']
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
const PAGES = { home: '首頁', sa: '數學系學會', modeling: '數學建模講義', probability: '機率論講義' };
function visit_(d) {
  const page = PAGES[d.page]; if (!page) return { ok: false, error: '未知的頁面' };
  const cache = CacheService.getScriptCache(), k = 'v' + Math.floor(Date.now() / 60000), c = Number(cache.get(k) || 0) + 1;
  if (c > 300) return { ok: false, error: 'busy' };   // 每分鐘最多記 300 次，避免被灌爆
  cache.put(k, String(c), 120);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return { ok: false, error: 'busy' };
  try {
    const sh = sheet_(ss_(), 'visit'), day = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy/MM/dd'), n = sh.getLastRow();
    const from = Math.max(2, n - 9), rows = n >= 2 ? sh.getRange(from, 1, n - from + 1, 4).getDisplayValues() : [];
    const i = rows.findIndex(r => r[0] === day && r[1] === page);
    if (i < 0) sh.appendRow(["'" + day, page, 1, d.uniq === true ? 1 : 0]);
    else { const r = from + i, v = sh.getRange(r, 3, 1, 2).getValues()[0]; sh.getRange(r, 3, 1, 2).setValues([[Number(v[0]) + 1, Number(v[1]) + (d.uniq === true ? 1 : 0)]]); }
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
    .map(r => ({ t: new Date(r[0]).getTime(), name: String(r[1]), text: String(r[2]) }))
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
