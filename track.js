// 點擊統計：記「哪個東西被點了幾次」，不記是誰、不記輸入的文字。
// 用法：<script src="/track.js" data-page="首頁" defer></script>
// data-visit="review-econ" 會順便記這一頁的瀏覽次數；data-skiphash 不記頁內跳轉（講義的交叉引用太多）。
// 網址加上 ?nostat 可以讓這個瀏覽器以後都不被計入。
(() => {
  const me = document.currentScript;
  const API = 'https://script.google.com/macros/s/AKfycbwunzOayTuf1Zo7PGJcb4UZ_p7SBkJs6LsbA52wLP80X7aUo8tiSJxAckXvCsfkXlKF/exec';
  try {
    if (location.protocol === 'file:') return;
    if (/[?&]nostat\b/.test(location.search)) localStorage.setItem('nostat', '1');
    if (localStorage.getItem('nostat')) return;
  } catch (e) { return; }
  const page = me.dataset.page || document.title, skipHash = me.hasAttribute('data-skiphash');
  const post = body => fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), keepalive: true }).catch(() => {});

  if (me.dataset.visit) {
    try {
      const k = 'seen-' + me.dataset.visit, today = new Date().toLocaleDateString('sv');
      const uniq = localStorage.getItem(k) !== today; localStorage.setItem(k, today);
      post({ action: 'visit', page: me.dataset.visit, uniq });
    } catch (e) {}
  }

  let q = [], timer = null;
  const last = {};
  const flush = () => { clearTimeout(timer); while (q.length) post({ action: 'click', items: q.splice(0, 10) }); };
  addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });

  const clean = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 32);
  const add = name => {
    const label = page + '｜' + name, t = Date.now();
    if (last[label] && t - last[label] < 3000) return;   // 同一個東西 3 秒內連點只算一次
    last[label] = t; q.push(label);
    clearTimeout(timer); timer = setTimeout(flush, 2000);
  };

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-track],a[href],button,summary,[role=tab]');
    if (!el || el.closest('[data-notrack]')) return;
    let name = el.dataset.track;
    if (!name) {
      const title = el.querySelector('.tt,b,strong,h3');
      const txt = clean(el.getAttribute('aria-label') || (title && title.textContent) || el.textContent);
      if (el.matches('a[href]')) {
        const h = el.getAttribute('href');
        if (h.startsWith('#')) { if (skipHash) return; name = '跳到：' + txt; }
        else name = '連結：' + (txt || h.split('?')[0]);
      } else if (el.matches('summary')) {
        const box = el.closest('article,section'), head = box && box.querySelector('h3,h2');
        name = '展開：' + (head && !el.contains(head) ? clean(head.textContent) + '・' : '') + txt;
      } else if (el.matches('[role=tab]')) name = '分頁：' + txt;
      else {
        const panel = el.closest('[role=tabpanel]'), tab = panel && document.getElementById(panel.getAttribute('aria-labelledby') || '');
        const tt = tab && (tab.querySelector('.tt') || tab);
        name = '按鈕：' + (tt ? clean(tt.textContent) + '・' : '') + txt;
      }
    }
    if (name && name.length > 3) add(name.slice(0, 50));
  }, true);
})();
