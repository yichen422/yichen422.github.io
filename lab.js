// 首頁實驗室：策略回測、股價模擬（幾何布朗運動）
{
  const $ = id => document.getElementById(id);
  const C = {
    ink: '#ecebf0', mute: '#9a99a6', line: '#24252d', grid: '#2a2b34', card: '#15161c', bg: '#0e0f13',
    s1: '#338ced', s2: '#e76624', s3: '#00a888', s4: '#d28e05'
  };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const setupCanvas = cv => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), W = cv.clientWidth, H = cv.clientHeight;
    const pw = Math.round(W * dpr), ph = Math.round(H * dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    const g = cv._g || (cv._g = cv.getContext('2d'));
    if (!g) return { g: null, W: 0, H: 0 };
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { g, W, H };
  };
  const shown = el => el && el.offsetParent !== null;
  const nf = (v, d = 0) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  const pct = (v, d = 1) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v * 100).toFixed(d) + '%';
  const FONT = '11px Inter, "Noto Sans TC", sans-serif';
  const randn = () => { let u = 0; while (!u) u = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random()); };
  const erf = x => { const s = Math.sign(x); x = Math.abs(x); const t = 1 / (1 + 0.3275911 * x);
    return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x)); };
  const Phi = z => 0.5 * (1 + erf(z / Math.SQRT2));
  const hex = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };

  // 共用的提示框（tooltip）
  const tip = document.createElement('div'); tip.className = 'lab-tip'; tip.setAttribute('aria-hidden', 'true'); document.body.append(tip);
  const showTip = (x, y, head, rows) => {
    tip.textContent = '';
    const h = document.createElement('div'); h.className = 'th'; h.textContent = head; tip.append(h);
    rows.forEach(([color, name, val]) => {
      const r = document.createElement('div'); r.className = 'tr';
      const k = document.createElement('i'); k.style.background = color;
      const v = document.createElement('b'); v.textContent = val;
      const n = document.createElement('span'); n.textContent = name;
      r.append(k, v, n); tip.append(r);
    });
    tip.classList.add('on');
    const w = tip.offsetWidth, hh = tip.offsetHeight;
    let left = x + 14; if (left + w > innerWidth - 8) left = x - w - 14;
    let top = y - hh / 2; top = Math.max(8, Math.min(innerHeight - hh - 8, top));
    tip.style.left = Math.max(8, left) + 'px'; tip.style.top = top + 'px';
  };
  const hideTip = () => tip.classList.remove('on');
  addEventListener('scroll', hideTip, { passive: true });

  // 座標軸刻度：取 1、2、5 × 10^k
  const niceTicks = (min, max, n = 4) => {
    const span = max - min || 1, raw = span / n, mag = 10 ** Math.floor(Math.log10(raw)), e = raw / mag;
    const step = (e >= 7.5 ? 10 : e >= 3.5 ? 5 : e >= 1.5 ? 2 : 1) * mag, out = [];
    for (let v = Math.ceil(min / step) * step; v <= max + step * 1e-9; v += step) out.push(+v.toFixed(10));
    return out;
  };
  const tickFmt = (v, maxAbs) => maxAbs >= 10000 ? nf(v / 1000, v % 1000 ? 1 : 0) + 'K' : nf(v, Math.abs(v) < 10 && v % 1 ? 1 : 0);

  // 折線圖：o = { n, series:[{name,color,v,w,alpha}], yMin, yMax, xTicks:[{i,label}], shade(i), band:{lo,hi,color}, hover, endLabels }
  const lineChart = (cv, o) => {
    const { g, W, H } = setupCanvas(cv); if (!W) return null;
    const pl = 46, pr = o.pr ?? (o.endLabels ? 74 : 12), pt = 10, pb = 22, iw = W - pl - pr, ih = H - pt - pb;
    const X = i => pl + (o.n > 1 ? i / (o.n - 1) : 0) * iw;
    const Y = v => pt + (1 - (v - o.yMin) / (o.yMax - o.yMin)) * ih;
    g.clearRect(0, 0, W, H); g.font = FONT; g.lineJoin = 'round'; g.lineCap = 'round';
    if (o.shade) {
      g.fillStyle = hex(C.s1, 0.12);
      let a = -1;
      for (let i = 0; i <= o.n; i++) {
        const on = i < o.n && o.shade(i);
        if (on && a < 0) a = i;
        if (!on && a >= 0) { g.fillRect(X(a), pt, Math.max(1, X(i - 1) - X(a)), ih); a = -1; }
      }
    }
    const ticks = niceTicks(o.yMin, o.yMax, Math.max(2, Math.round(ih / 45))), maxAbs = Math.max(Math.abs(o.yMin), Math.abs(o.yMax));
    g.strokeStyle = C.grid; g.lineWidth = 1; g.fillStyle = C.mute; g.textAlign = 'right'; g.textBaseline = 'middle';
    ticks.forEach(t => { const y = Math.round(Y(t)) + 0.5; g.beginPath(); g.moveTo(pl, y); g.lineTo(pl + iw, y); g.stroke(); g.fillText(o.yPct ? Math.round(t * 100) + '%' : tickFmt(t, maxAbs), pl - 6, y); });
    g.textAlign = 'center'; g.textBaseline = 'top';
    (o.xTicks || []).forEach(t => g.fillText(t.label, Math.min(pl + iw - 14, Math.max(pl + 14, X(t.i))), pt + ih + 6));
    if (o.ref != null) { g.strokeStyle = 'rgba(236,235,240,.35)'; const y = Math.round(Y(o.ref)) + 0.5; g.beginPath(); g.moveTo(pl, y); g.lineTo(pl + iw, y); g.stroke(); }
    if (o.band) {
      g.fillStyle = o.band.color; g.beginPath();
      for (let i = 0; i < o.n; i++) g.lineTo(X(i), Y(o.band.hi[i]));
      for (let i = o.n - 1; i >= 0; i--) g.lineTo(X(i), Y(o.band.lo[i]));
      g.closePath(); g.fill();
    }
    o.series.forEach(s => {
      g.strokeStyle = s.color; g.lineWidth = s.w || 2; g.globalAlpha = s.alpha ?? 1; g.beginPath();
      const step = Math.max(1, Math.floor(o.n / (iw * 1.5)));
      for (let i = 0; i < o.n; i += step) { const v = s.v[i]; if (v == null || isNaN(v)) continue; g.lineTo(X(i), Y(v)); }
      if ((o.n - 1) % step) g.lineTo(X(o.n - 1), Y(s.v[o.n - 1]));
      g.stroke(); g.globalAlpha = 1;
    });
    // 線尾直接標名稱與數值；兩個標籤靠太近就不標，交給圖例和提示框
    if (o.endLabels) {
      const ls = o.series.filter(s => s.label).map(s => ({ s, y: Y(s.v[o.n - 1]) }));
      const ok = ls.every((a, i) => ls.every((b, j) => i === j || Math.abs(a.y - b.y) > 26));
      if (ok) ls.forEach(({ s, y }) => {
        g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = C.ink;
        g.fillText(s.label, pl + iw + 8, y - 7); g.fillStyle = C.mute; g.fillText(s.labelValue, pl + iw + 8, y + 7);
      });
    }
    (o.marks || []).forEach(m => {   // 事件標記（例如斷頭）：直線＋圓點＋文字
      const x = X(m.i), y = Y(m.v);
      const col = m.color || '#eb6263', icon = m.icon ?? '⚠ ', ty = m.line === false ? (m.below ? Math.min(pt + ih - 16, y + 10) : Math.max(pt, y - 26)) : pt + 4 + (m.row || 0) * 20;
      if (m.line !== false) { g.strokeStyle = m.color ? 'rgba(236,235,240,.35)' : 'rgba(235,98,99,.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(Math.round(x) + 0.5, pt); g.lineTo(Math.round(x) + 0.5, pt + ih); g.stroke(); }
      g.fillStyle = C.card; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill();
      g.fillStyle = col; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill();
      g.font = '12px Inter, "Noto Sans TC", sans-serif'; g.textBaseline = 'top'; const tw = g.measureText(icon + m.text).width;
      const tx = x + 8 + tw > pl + iw ? x - 8 - tw : x + 8;
      g.fillStyle = C.card; g.fillRect(tx - 3, ty - 2, tw + 6, 18); g.fillStyle = C.ink; g.textAlign = 'left'; g.fillText(icon + m.text, tx, ty); g.font = FONT;
    });
    if (o.hover != null) {
      const x = Math.round(X(o.hover)) + 0.5;
      g.strokeStyle = 'rgba(236,235,240,.45)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, pt); g.lineTo(x, pt + ih); g.stroke();
      o.series.filter(s => !s.noDot).forEach(s => {
        const v = s.v[o.hover]; if (v == null || isNaN(v)) return;
        g.fillStyle = C.card; g.beginPath(); g.arc(X(o.hover), Y(v), 6, 0, 7); g.fill();
        g.fillStyle = s.color; g.beginPath(); g.arc(X(o.hover), Y(v), 4, 0, 7); g.fill();
      });
    }
    return { pl, iw, n: o.n };
  };
  // 滑鼠／鍵盤找最近的資料點，畫十字線並顯示提示框
  const hoverable = (cv, render, tipFor) => {
    let cur = null, geo = null;
    const at = i => { cur = i; geo = render(i); if (i == null) { hideTip(); return; } const r = cv.getBoundingClientRect(); const [head, rows] = tipFor(i);
      showTip(r.left + geo.pl + (geo.n > 1 ? i / (geo.n - 1) : 0) * geo.iw, r.top + r.height / 2, head, rows); };
    cv.addEventListener('pointermove', e => { geo = geo || render(null); if (!geo) return; const r = cv.getBoundingClientRect();
      const i = Math.round((e.clientX - r.left - geo.pl) / geo.iw * (geo.n - 1)); at(Math.max(0, Math.min(geo.n - 1, i))); });
    cv.addEventListener('pointerleave', () => at(null));
    cv.addEventListener('blur', () => at(null));
    cv.addEventListener('keydown', e => {
      if (!geo) geo = render(null); if (!geo) return;
      const d = { ArrowRight: 1, ArrowLeft: -1, PageUp: 20, PageDown: -20 }[e.key]; if (!d) return;
      e.preventDefault(); at(Math.max(0, Math.min(geo.n - 1, (cur ?? geo.n - 1) + d)));
    });
    return { redraw: () => { geo = render(cur); } };
  };

  /* ---------- 台股資料 ---------- */
  const TX = (() => {
    const s = window.TAIEX_DAILY; if (!s) return null;
    const [d0, c0, gaps, dl] = s.split('|');
    const close = [+c0]; dl.split(',').forEach(x => close.push(close[close.length - 1] + parseInt(x, 36)));
    let t = Date.UTC(+d0.slice(0, 4), +d0.slice(4, 6) - 1, +d0.slice(6, 8)); const time = [t];
    for (const ch of gaps) { t += parseInt(ch, 36) * 864e5; time.push(t); }
    const label = i => { const d = new Date(time[i]); return `${d.getUTCFullYear()}/${d.getUTCMonth() + 1}/${d.getUTCDate()}`; };
    const T = { close, time, label, n: close.length };
    // 把網站內建資料之後的新交易日接上去：rows = [[yyyymmdd, 收盤], ...]
    T.extend = rows => {
      let added = 0;
      rows.forEach(([d, c]) => { const t = Date.UTC(Math.floor(d / 10000), Math.floor(d / 100) % 100 - 1, d % 100);
        if (t > T.time[T.n - 1] && c > 0) { T.time.push(t); T.close.push(c); T.n++; added++; } });
      return added;
    };
    T.ymd = () => { const d = new Date(T.time[T.n - 1]); return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); };
    return T;
  })();
  const yearTicks = (i0, i1) => {
    const out = [], span = (TX.time[i1] - TX.time[i0]) / 864e5 / 365.25, every = span > 8 ? 2 : 1;
    let last = -1;
    for (let i = i0; i <= i1; i++) { const y = new Date(TX.time[i]).getUTCFullYear(); if (y !== last && (i > i0 || span < 1.5)) { if (y % every === 0 || span < 1.5) out.push({ i: i - i0, label: span < 1.5 ? `${y}/${new Date(TX.time[i]).getUTCMonth() + 1}` : String(y) }); last = y; } }
    if (span < 1.5) { out.length = 0; let lm = -1; for (let i = i0; i <= i1; i++) { const d = new Date(TX.time[i]), m = d.getUTCMonth(); if (m !== lm) { if (m % 3 === 0 && i > i0) out.push({ i: i - i0, label: `${d.getUTCFullYear()}/${m + 1}` }); lm = m; } } }
    return out;
  };

  /* ---------- 2. 策略回測 ---------- */
  {
    const eq = $('bt-eq'), px = $('bt-px');
    if (eq && TX) {
      const ctl = { strat: $('bt-strat'), ma: $('bt-ma'), hi: $('bt-hi'), lo: $('bt-lo'), s: $('bt-short'), l: $('bt-long'), per: $('bt-period'), cost: $('bt-cost') };
      let pre = [];
      const rebuild = () => { pre = [0]; TX.close.forEach(v => pre.push(pre[pre.length - 1] + v)); };
      rebuild();
      addEventListener('taiex-updated', () => { rebuild(); run(); if (OF) runOF(); });
      const sma = (i, k) => i + 1 < k ? NaN : (pre[i + 1] - pre[i + 1 - k]) / k;
      const BUY = 0.001425, SELL = 0.001425 + 0.001;   // 手續費 0.1425%；賣出另收 ETF 證交稅 0.1%
      const RATE = 0.065;                               // 融資年利率 6.5%（券商常見 6.45%–6.5%）
      const CUT = Date.UTC(2026, 10, 24);               // 2026/11/24 起追繳門檻由 130% 降為 120%
      // 回測引擎（用股數記帳）：pos(i) 是第 i 天收盤後想要的持股倍數，只在訊號改變時調整部位，
      // 所以槓桿會隨漲跌自然變動，跟真的融資一樣。超過 1 倍的部分向券商借錢，每天計息；
      // 融資維持率（股票市值 ÷ 融資金額）跌破門檻就視為斷頭：全部賣出，等下一次訊號改變才重新進場。
      const engine = (pos, a, b, cost, sig = pos) => {
        const n = b - a + 1, E = new Float64Array(n);
        let cash = 100, sh = 0, loan = 0, trades = 0, expo = 0, calls = 0, minM = Infinity, prevT = null, prevS = null, blocked = false, callK = null, callM = null, final = 100;
        const eqv = i => cash + sh * TX.close[i] - loan;
        const setT = (i, lev) => {
          const p = TX.close[i], dv = lev * eqv(i) - sh * p;
          if (Math.abs(dv) < 1e-9) return; trades++;
          if (dv > 0) { sh += dv / p; cash -= dv * (1 + (cost ? BUY : 0)); if (cash < 0) { loan -= cash; cash = 0; } }
          else { sh += dv / p; const pr = -dv * (1 - (cost ? SELL : 0)), pay = Math.min(loan, pr); loan -= pay; cash += pr - pay; }
        };
        for (let k = 0; k < n; k++) {
          const i = a + k, p = TX.close[i];
          if (k > 0 && loan > 0) loan *= 1 + RATE * (TX.time[i] - TX.time[i - 1]) / 864e5 / 365;
          if (callK !== null) { E[k] = NaN; continue; }   // 已經斷頭：遊戲結束
          if (loan > 0) { const m = sh * p / loan; minM = Math.min(minM, m); if (m < (TX.time[i] >= CUT ? 1.2 : 1.3)) { calls++; setT(i, 0); callK = k; callM = m; E[k] = final = eqv(i); continue; } }
          if (k < n - 1) { const t = pos(i), sg = sig(i); if (prevS !== null && sg !== prevS) blocked = false; if ((t !== prevT || sg !== prevS) && !blocked) setT(i, t); prevT = t; prevS = sg; }
          E[k] = final = eqv(i); if (E[k] > 0) expo += sh * p / E[k];
        }
        return { E, trades, expo: expo / ((callK ?? n - 1) + 1), calls, minM, callK, callM, final };
      };
      const stat = (v, years) => {
        const n = v.length; let peak = v[0], dd = 0, m = 0, m2 = 0;
        for (let k = 1; k < n; k++) { peak = Math.max(peak, v[k]); dd = Math.min(dd, v[k] / peak - 1); const r = v[k] / v[k - 1] - 1; m += r; m2 += r * r; }
        const mean = m / (n - 1), sd = Math.sqrt(Math.max(0, m2 / (n - 1) - mean * mean));
        return { tot: v[n - 1] / v[0] - 1, cagr: (v[n - 1] / v[0]) ** (1 / years) - 1, dd, vol: sd * Math.sqrt(252), sharpe: sd ? mean / sd * Math.sqrt(252) : NaN };
      };
      const lev = () => ctl.strat.value === 'lev';
      let R = null;
      const run = () => {
        const isLev = lev();
        document.querySelectorAll('[data-strat]').forEach(el => el.hidden = el.dataset.strat !== ctl.strat.value);
        let S = +ctl.s.value, L = +ctl.l.value;
        if (S >= L) { L = Math.min(+ctl.l.max, S + 5); ctl.l.value = L; }
        const N = +ctl.ma.value, hi = +ctl.hi.value, lo = +ctl.lo.value;
        $('bt-short-v').textContent = S + ' 日'; $('bt-long-v').textContent = L + ' 日';
        $('bt-ma-v').textContent = N + ' 日'; $('bt-hi-v').textContent = hi.toFixed(1) + ' 倍'; $('bt-lo-v').textContent = lo.toFixed(1) + ' 倍';
        const end = TX.n - 1, yrs = +ctl.per.value;
        let start = 0;
        if (yrs) { const t = TX.time[end] - yrs * 365.25 * 864e5; while (TX.time[start] < t) start++; }
        const need = isLev ? N : L, i0 = Math.max(start, need - 1), n = end - i0 + 1, cost = ctl.cost.checked;
        const up = i => isLev ? TX.close[i] > sma(i, N) : sma(i, S) > sma(i, L);
        const pos = isLev ? (i => up(i) ? hi : lo) : (i => up(i) ? 1 : 0);
        const A = engine(pos, i0, end, cost, up), Bh = engine(() => 1, i0, end, cost);
        const P = new Float64Array(n), m1 = new Float64Array(n), m2 = new Float64Array(n), on = new Uint8Array(n);
        for (let k = 0; k < n; k++) { const i = i0 + k; P[k] = TX.close[i]; m1[k] = isLev ? sma(i, N) : sma(i, S); m2[k] = isLev ? NaN : sma(i, L); on[k] = up(i) ? 1 : 0; }
        const years = (TX.time[end] - TX.time[i0]) / 864e5 / 365.25, cK = A.callK, yA = cK != null ? Math.max(1 / 365, (TX.time[i0 + cK] - TX.time[i0]) / 864e5 / 365.25) : years;
        R = { i0, n, E: A.E, B: Bh.E, callK: cK, callM: A.callM, P, m1, m2, on, isLev, S, L, N, hi, lo, a: stat(cK != null ? A.E.slice(0, cK + 1) : A.E, yA), b: stat(Bh.E, years), trades: A.trades, expo: A.expo, calls: A.calls, minM: A.minM };
        const a = R.a, b = R.b, name = isLev ? '均線＋槓桿' : '均線交叉';
        const cell = (v, f) => `<td class="n">${f(v)}</td>`, f1 = v => (v * 100).toFixed(1) + '%';
        $('bt-stats').innerHTML = `<table class="mini"><thead><tr><th></th><th class="n"><i style="background:${C.s1}"></i>${name}</th><th class="n"><i style="background:${C.s2}"></i>買進持有</th></tr></thead><tbody>
          <tr><td>總報酬${R.callK != null ? `（策略算到 ${TX.label(i0 + R.callK)} 斷頭為止）` : ''}</td>${cell(a.tot, pct)}${cell(b.tot, pct)}</tr>
          <tr><td>年化報酬（CAGR）</td>${cell(a.cagr, pct)}${cell(b.cagr, pct)}</tr>
          <tr><td>最大回檔（max drawdown）</td>${cell(a.dd, pct)}${cell(b.dd, pct)}</tr>
          <tr><td>年化波動度（volatility）</td>${cell(a.vol, f1)}${cell(b.vol, f1)}</tr>
          <tr><td>夏普值（Sharpe，無風險利率 0）</td>${cell(a.sharpe, v => v.toFixed(2))}${cell(b.sharpe, v => v.toFixed(2))}</tr>
          <tr><td>調整部位的次數</td><td class="n">${nf(R.trades)}</td><td class="n">1</td></tr>
          <tr><td>平均持股倍數</td><td class="n">${R.expo.toFixed(2)} 倍</td><td class="n">1.00 倍</td></tr>` +
          (isFinite(R.minM) ? `<tr><td>最低融資維持率</td><td class="n">${(R.minM * 100).toFixed(0)}%</td><td class="n">—</td></tr><tr><td>被斷頭</td><td class="n">${R.callK != null ? '是，' + TX.label(i0 + R.callK) : '沒有'}</td><td class="n">—</td></tr>` : '') + `</tbody></table>`;
        const rule = (isLev ? `指數站上 ${N} 日線時持有 ${hi.toFixed(1)} 倍、跌破時${lo < hi ? '降到' : lo > hi ? '提高到' : '一樣'} ${lo.toFixed(1)} 倍${Math.max(hi, lo) > 1 ? '（超過 1 倍的部分用融資）' : ''}：` : `${S} 日線在 ${L} 日線上面時持有、下面時空手：`);
        $('bt-sum').textContent = `回測期間 ${TX.label(i0)}–${TX.label(end)}（約 ${years.toFixed(1)} 年）。` + rule + (cK != null
          ? `${TX.label(i0 + cK)} 融資維持率跌破 ${TX.time[i0 + cK] >= CUT ? 120 : 130}%（剩 ${(A.callM * 100).toFixed(1)}%），被券商斷頭。斷頭時資產剩 ${nf(A.final, 1)}（起點 100，報酬 ${pct(a.tot)}）；同一天一直抱著是 ${nf(Bh.E[cK], 1)}，抱到現在是 ${pct(b.tot)}。`
          : `${a.tot >= b.tot ? '這段期間贏過' : '這段期間輸給'}一直抱著，報酬 ${pct(a.tot)} 對 ${pct(b.tot)}，最大回檔 ${pct(a.dd)} 對 ${pct(b.dd)}。`);
        $('bt-px-t').textContent = isLev ? `加權指數與 ${N} 日線` : '加權指數與均線';
        $('bt-px-lg').innerHTML = isLev
          ? `<span><i style="background:#b9b8c2"></i>加權指數</span><span><i style="background:${C.s4}"></i>${N} 日線</span><span><i class="blk" style="background:rgba(51,140,237,.25)"></i>站上均線（${hi.toFixed(1)} 倍）</span>`
          : `<span><i style="background:#b9b8c2"></i>加權指數</span><span><i style="background:${C.s3}"></i>${S} 日線</span><span><i style="background:${C.s4}"></i>${L} 日線</span><span><i class="blk" style="background:rgba(51,140,237,.25)"></i>持有期間</span>`;
        $('bt-eq-lg').innerHTML = `<span><i style="background:${C.s1}"></i>${name}</span><span><i style="background:${C.s2}"></i>買進持有</span>`;
        eqH.redraw(); pxH.redraw();
      };
      const xt = () => yearTicks(R.i0, R.i0 + R.n - 1);
      const eqH = hoverable(eq, h => {
        if (!R) return null; let lo = Infinity, hi = -Infinity; for (let k = 0; k < R.n; k++) { lo = Math.min(lo, R.B[k]); hi = Math.max(hi, R.B[k]); if (!isNaN(R.E[k])) { lo = Math.min(lo, R.E[k]); hi = Math.max(hi, R.E[k]); } }
        const pad = (hi - lo) * 0.06, nm = R.isLev ? '均線＋槓桿' : '均線交叉';
        return lineChart(eq, { n: R.n, yMin: Math.max(0, lo - pad), yMax: hi + pad, xTicks: xt(), hover: h, ref: 100, endLabels: true,
          series: [{ name: '買進持有', color: C.s2, v: R.B, label: '買進持有', labelValue: nf(R.B[R.n - 1]) }, { name: nm, color: C.s1, v: R.E, label: R.callK != null ? null : nm, labelValue: nf(R.E[R.n - 1]) }],
          marks: R.callK != null ? [{ i: R.callK, v: R.E[R.callK], text: `斷頭 ${TX.label(R.i0 + R.callK)}` }] : [] });
      }, k => [TX.label(R.i0 + k), [[C.s1, R.isLev ? '均線＋槓桿' : '均線交叉', isNaN(R.E[k]) ? '已斷頭出場' : nf(R.E[k], 1)], [C.s2, '買進持有', nf(R.B[k], 1)]]]);
      const pxH = hoverable(px, h => {
        if (!R) return null; let lo = Infinity, hi = -Infinity; for (let k = 0; k < R.n; k++) { lo = Math.min(lo, R.P[k]); hi = Math.max(hi, R.P[k]); }
        const pad = (hi - lo) * 0.06;
        const series = R.isLev ? [{ color: '#b9b8c2', v: R.P, w: 1.5 }, { color: C.s4, v: R.m1, w: 1.5 }] : [{ color: '#b9b8c2', v: R.P, w: 1.5 }, { color: C.s3, v: R.m1, w: 1.5 }, { color: C.s4, v: R.m2, w: 1.5 }];
        return lineChart(px, { n: R.n, pr: 74, yMin: lo - pad, yMax: hi + pad, xTicks: xt(), hover: h, shade: k => R.callK == null || k <= R.callK ? R.on[k] : 0, series,
          marks: R.callK != null ? [{ i: R.callK, v: R.P[R.callK], text: `斷頭 ${TX.label(R.i0 + R.callK)}` }] : [] });
      }, k => [TX.label(R.i0 + k) + (R.isLev ? `・持有 ${(R.on[k] ? R.hi : R.lo).toFixed(1)} 倍` : R.on[k] ? '・持有中' : '・空手'),
        R.isLev ? [['#b9b8c2', '加權指數', nf(R.P[k])], [C.s4, `${R.N} 日線`, nf(R.m1[k])]]
          : [['#b9b8c2', '加權指數', nf(R.P[k])], [C.s3, `${R.S} 日線`, nf(R.m1[k])], [C.s4, `${R.L} 日線`, nf(R.m2[k])]]]);
      Object.values(ctl).forEach(c => c.addEventListener('input', run));
      $('bt-preset').addEventListener('click', () => { ctl.ma.value = 200; ctl.hi.value = 2.5; ctl.lo.value = 0.5; ctl.s.value = 20; ctl.l.value = 60; run(); });
      new ResizeObserver(() => { if (R) { eqH.redraw(); pxH.redraw(); } }).observe(eq);
      $('t-bt').addEventListener('click', () => requestAnimationFrame(() => { run(); drawOF(); }));
      run();

      /* 過度擬合示範：跟上面選的策略一樣，前半段（訓練）挑最佳參數，後半段（測試）驗證 */
      const A0 = 249, MID = TX.time.findIndex(t => new Date(t).getUTCFullYear() >= 2021), END = TX.n - 1;
      const range = (a, b, st) => { const o = []; for (let v = a; v <= b + 1e-9; v += st) o.push(+v.toFixed(2)); return o; };
      // 每種策略要掃的兩個參數：rows 是縱軸、cols 是橫軸
      const grids = {
        lev: () => { const lo = +ctl.lo.value; return { rows: range(1, 2.5, 0.1), cols: range(20, 250, 10), rowName: '站上均線時的倍數', colName: '均線天數（日）',
          rowFmt: v => v.toFixed(1), valid: () => true, pos: (h, N) => i => TX.close[i] > sma(i, N) ? h : lo, sig: (h, N) => i => TX.close[i] > sma(i, N),
          label: (h, N) => `${N} 日線・${h.toFixed(1)} 倍`, cur: [+ctl.hi.value, +ctl.ma.value], what: `「均線＋槓桿」（跌破時固定 ${lo.toFixed(1)} 倍）的均線天數（20–250 日）和站上時的倍數（1.0–2.5 倍）` }; },
        cross: () => ({ rows: range(5, 60, 5), cols: range(20, 240, 10), rowName: '短均線（日）', colName: '長均線（日）',
          rowFmt: v => String(v), valid: (S, L) => S < L, pos: (S, L) => i => sma(i, S) > sma(i, L) ? 1 : 0,
          label: (S, L) => `${S}／${L} 日`, cur: [+ctl.s.value, +ctl.l.value], what: '「均線交叉」的短均線（5–60 日）和長均線（20–240 日）' })
      };
      let OF = null, ofHover = null;
      const nearest = (arr, v) => arr.reduce((bi, x, i) => Math.abs(x - v) < Math.abs(arr[bi] - v) ? i : bi, 0);
      const runOF = () => {
        const G = grids[ctl.strat.value]();
        const ret = x => x[x.length - 1] / 100 - 1;
        const bTr = ret(engine(() => 1, A0, MID, true).E), bTe = ret(engine(() => 1, MID, END, true).E);
        const tr = [], te = [], trC = [], teC = [];   // trC/teC：被斷頭的日期（沒有就是 null）
        G.rows.forEach((rv, r) => { tr[r] = []; te[r] = []; trC[r] = []; teC[r] = []; G.cols.forEach((cv, c) => {
          trC[r][c] = teC[r][c] = null;
          if (!G.valid(rv, cv)) { tr[r][c] = te[r][c] = null; return; }
          const pos = G.pos(rv, cv), sg = G.sig ? G.sig(rv, cv) : pos;
          const x = engine(pos, A0, MID, true, sg), y = engine(pos, MID, END, true, sg);
          tr[r][c] = x.final / 100 - 1; te[r][c] = y.final / 100 - 1;
          if (x.callK != null) trC[r][c] = TX.label(A0 + x.callK);
          if (y.callK != null) teC[r][c] = TX.label(MID + y.callK);
        }); });
        const ranks = data => { const v = []; data.forEach((row, r) => row.forEach((x, c) => { if (x != null) v.push([x, r, c]); })); v.sort((p, q) => q[0] - p[0]);
          const out = data.map(row => row.map(() => null)); v.forEach(([, r, c], k) => { out[r][c] = k + 1; }); return out; };
        const rTr = ranks(tr), rTe = ranks(te);
        let best = null; G.rows.forEach((_, r) => G.cols.forEach((_, c) => { if (rTr[r][c] === 1) best = [r, c]; }));
        const total = tr.flat().filter(v => v != null).length, beatTe = te.flat().filter(v => v != null && v > bTe).length;
        const x = [], y = []; rTr.forEach((row, r) => row.forEach((v, c) => { if (v != null) { x.push(v); y.push(rTe[r][c]); } }));
        const m = (total + 1) / 2; let nu = 0, dx = 0, dy = 0; x.forEach((v, i) => { nu += (v - m) * (y[i] - m); dx += (v - m) ** 2; dy += (y[i] - m) ** 2; });
        const cur = [nearest(G.rows, G.cur[0]), nearest(G.cols, G.cur[1])];
        OF = { G, tr, te, trC, teC, rTr, rTe, bTr, bTe, best, total, cur, rho: nu / Math.sqrt(dx * dy) };
        const nTrC = trC.flat().filter(Boolean).length, nTeC = teC.flat().filter(Boolean).length;
        const [br, bc] = best, [cr, cc] = cur, L = G.label;
        const curOk = tr[cr][cc] != null;
        $('of-out').innerHTML = '';
        const p = document.createElement('p'); p.className = 'bt-sum';
        p.textContent = `在 2016–2020 年（訓練資料）試了 ${total} 組參數，最賺的是 ${L(G.rows[br], G.cols[bc])}，報酬 ${pct(tr[br][bc])}（大盤 ${pct(bTr)}）。` +
          `同一組拿到 2021–2026 年（測試資料）：${teC[br][bc] ? `在 ${teC[br][bc]} 被斷頭，` : ''}報酬 ${pct(te[br][bc])}（大盤 ${pct(bTe)}），在 ${total} 組裡排第 ${rTe[br][bc]} 名。` +
          (nTrC || nTeC ? `被斷頭的組合（圖上打叉）：訓練期間 ${nTrC} 組、測試期間 ${nTeC} 組，報酬算到斷頭當天為止。` : '這次沒有任何一組被斷頭。') +
          `兩段期間的排名相關係數（Spearman）是 ${OF.rho.toFixed(2).replace('-', '−')}。` +
          (curOk ? `你現在上面選的 ${L(G.rows[cr], G.cols[cc])}：訓練期間 ${trC[cr][cc] ? `${trC[cr][cc]} 斷頭、` : ''}${pct(tr[cr][cc])}、排第 ${rTr[cr][cc]} 名，測試期間 ${teC[cr][cc] ? `${teC[cr][cc]} 斷頭、` : ''}${pct(te[cr][cc])}、排第 ${rTe[cr][cc]} 名。` : '');
        $('of-out').append(p);
        $('of-what').textContent = G.what;
        $('of-ylab').textContent = `縱軸：${G.rowName}`;
        $('of-maps').hidden = false; drawOF();
      };
      const div = (v, m) => { // 發散色階：橘（排名後段）— 灰（中間）— 藍（排名前段）
        const t = Math.max(-1, Math.min(1, v / m)), mid = [58, 59, 69], to = t > 0 ? [51, 140, 237] : [231, 102, 36], a = Math.abs(t) ** 0.8;
        return `rgb(${mid.map((x, i) => Math.round(x + (to[i] - x) * a)).join(',')})`;
      };
      const mapGeo = cv => { const { g, W, H } = setupCanvas(cv); const G = OF.G, pl = 40, pt = 6, pb = 30; return { g, W, H, pl, pt, pb, cw: (W - pl - 4) / G.cols.length, ch: (H - pt - pb) / G.rows.length }; };
      const drawMap = (cv, data, rk, calls) => {
        const M = mapGeo(cv); if (!M.W) return; const { g, W, H, pl, pt, cw, ch } = M, G = OF.G;
        g.clearRect(0, 0, W, H); g.font = FONT;
        G.rows.forEach((_, r) => G.cols.forEach((_, c) => { if (data[r][c] == null) return;
          g.fillStyle = div(1 - 2 * (rk[r][c] - 1) / (OF.total - 1), 1); g.fillRect(pl + c * cw + 1, pt + r * ch + 1, cw - 2, ch - 2); }));
        g.strokeStyle = 'rgba(236,235,240,.85)'; g.lineWidth = 1.5;   // 被斷頭的格子打叉
        G.rows.forEach((_, r) => G.cols.forEach((_, c) => { if (!calls[r][c]) return; const x0 = pl + c * cw + 3, y0 = pt + r * ch + 3, x1 = pl + (c + 1) * cw - 3, y1 = pt + (r + 1) * ch - 3;
          g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.moveTo(x1, y0); g.lineTo(x0, y1); g.stroke(); }));
        const [br, bc] = OF.best, [cr, cc] = OF.cur;
        g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(pl + bc * cw + 0.5, pt + br * ch + 0.5, cw - 1, ch - 1);
        if (data[cr][cc] != null) { g.fillStyle = C.ink; g.beginPath(); g.arc(pl + (cc + 0.5) * cw, pt + (cr + 0.5) * ch, Math.min(4, cw / 3, ch / 3), 0, 7); g.fill(); }
        if (ofHover && ofHover.cv === cv) { g.strokeStyle = 'rgba(236,235,240,.6)'; g.lineWidth = 1; g.strokeRect(pl + ofHover.c * cw + 1.5, pt + ofHover.r * ch + 1.5, cw - 3, ch - 3); }
        g.fillStyle = C.mute; g.textAlign = 'right'; g.textBaseline = 'middle';
        const rs = Math.ceil(G.rows.length / 6), cs = Math.ceil(G.cols.length / 6);
        G.rows.forEach((v, r) => { if (r % rs === 0) g.fillText(G.rowFmt(v), pl - 6, pt + (r + 0.5) * ch); });
        g.textAlign = 'center'; g.textBaseline = 'top';
        G.cols.forEach((v, c) => { if (c % cs === 0) g.fillText(v, pl + (c + 0.5) * cw, pt + G.rows.length * ch + 4); });
        g.fillText(G.colName, pl + (W - pl) / 2, H - 13);
      };
      const drawOF = () => { if (!OF) return; drawMap($('of-tr'), OF.tr, OF.rTr, OF.trC); drawMap($('of-te'), OF.te, OF.rTe, OF.teC); };
      ['of-tr', 'of-te'].forEach(id => {
        const cv = $(id);
        cv.addEventListener('pointermove', e => {
          if (!OF) return; const M = mapGeo(cv), r0 = cv.getBoundingClientRect(), G = OF.G;
          const c = Math.floor((e.clientX - r0.left - M.pl) / M.cw), r = Math.floor((e.clientY - r0.top - M.pt) / M.ch);
          const tr = id === 'of-tr', data = tr ? OF.tr : OF.te, base = tr ? OF.bTr : OF.bTe, rk = tr ? OF.rTr : OF.rTe, calls = tr ? OF.trC : OF.teC;
          if (r < 0 || c < 0 || r >= G.rows.length || c >= G.cols.length || data[r][c] == null) { ofHover = null; hideTip(); drawOF(); return; }
          ofHover = { cv, r, c }; drawOF();
          showTip(e.clientX, e.clientY, `${G.label(G.rows[r], G.cols[c])}・${tr ? '訓練 2016–2020' : '測試 2021–2026'}`,
            [[div(1 - 2 * (rk[r][c] - 1) / (OF.total - 1), 1), '策略報酬', pct(data[r][c])], ['#9a99a6', '排名', `第 ${rk[r][c]} / ${OF.total} 名`], [C.s2, '同期間大盤', pct(base)], ...(calls[r][c] ? [['#eb6263', '斷頭', calls[r][c]]] : [])]);
        });
        cv.addEventListener('pointerleave', () => { ofHover = null; hideTip(); drawOF(); });
      });
      new ResizeObserver(drawOF).observe($('of-tr'));
      const go = () => { $('of-run').disabled = true; $('of-run').textContent = '計算中⋯⋯'; setTimeout(() => { runOF(); $('of-run').disabled = false; $('of-run').textContent = '用目前的設定重新計算'; }, 30); };
      $('of-run').addEventListener('click', go);
      // 換策略後舊的示範就不適用了，收起來等使用者重新按
      ctl.strat.addEventListener('input', () => { OF = null; $('of-maps').hidden = true; $('of-out').innerHTML = ''; $('of-run').textContent = '開始示範';
        $('of-what').textContent = grids[ctl.strat.value]().what; });
      $('of-what').textContent = grids[ctl.strat.value]().what;
    }
  }

  /* ---------- 3. 股價模擬：幾何布朗運動 ---------- */
  {
    const cv = $('gbm'), hist = $('gbm-hist');
    if (cv) {
      const ctl = { mu: $('gbm-mu'), sig: $('gbm-sig'), T: $('gbm-T'), N: $('gbm-N') };
      const S0 = 100, PTS = 252;
      let R = null;
      // 用台股 2015–2026 的日報酬估計 μ 和 σ
      let est = null;
      const estimate = () => {
        let m = 0, m2 = 0; const n = TX.n - 1;
        for (let i = 1; i < TX.n; i++) { const r = Math.log(TX.close[i] / TX.close[i - 1]); m += r; m2 += r * r; }
        const mean = m / n, sd = Math.sqrt(m2 / n - mean * mean), years = (TX.time[TX.n - 1] - TX.time[0]) / 864e5 / 365.25, perYear = n / years;
        const sig = sd * Math.sqrt(perYear), mu = mean * perYear + sig * sig / 2;
        est = { mu, sig };
        $('gbm-est').textContent = `台股加權指數 ${TX.label(0)}–${TX.label(TX.n - 1)} 的日報酬估計：μ ≈ ${(mu * 100).toFixed(1)}%、σ ≈ ${(sig * 100).toFixed(1)}%（不含股息）`;
      };
      if (TX) { estimate(); addEventListener('taiex-updated', estimate); }
      // 正 2 分析：用 GBM 的封閉解比較 1 倍和每天 2 倍
      const gG = $('lev-g');
      let LV = null;
      const lev = () => {
        if (!gG) return;
        const mu = +ctl.mu.value / 100, sig = +ctl.sig.value / 100, T = +ctl.T.value, c = +$('lev-c').value / 100;
        $('lev-c-v').textContent = (c * 100).toFixed(1) + '% / 年';
        const z = 1.6448536, s2 = sig * sig;
        // 只有超過 1 倍的部分要付成本 c；低於 1 倍時多的錢放現金（假設沒有利息）
        const k1 = mu / s2, kelly = k1 <= 1 ? Math.max(0, k1) : Math.max(1, (mu - c) / s2), kb = kelly;
        // β 倍（每天再平衡）：log 報酬 ~ N((βμ − (β−1)c − β²σ²/2)T, β²σ²T)
        const G = bt => { const cc = Math.max(0, bt - 1) * c; return { m: (bt * mu - cc - bt * bt * s2 / 2) * T, s: bt * sig * Math.sqrt(T), mean: Math.exp((bt * mu - cc) * T), g: bt * mu - cc - bt * bt * s2 / 2 }; };
        const cols = [G(1), G(2), G(kb)];
        const f = v => nf(100 * v, 1), q = (o, zz) => o.s ? f(Math.exp(o.m + zz * o.s)) : f(Math.exp(o.m));
        const row = (name, fn) => `<tr><td>${name}</td>${cols.map(o => `<td class="n">${fn(o)}</td>`).join('')}</tr>`;
        $('lev-stats').innerHTML = `<table class="mini"><thead><tr><th>投入 100 元，${T} 年後</th><th class="n"><i style="background:${C.s1}"></i>指數（1 倍）</th><th class="n"><i style="background:${C.s2}"></i>正 2</th><th class="n"><i style="background:${C.ink}"></i>最佳槓桿（${kb.toFixed(2)} 倍${kb === 0 ? '，全放現金' : ''}）</th></tr></thead><tbody>` +
          row('平均數', o => f(o.mean)) +
          row('中位數', o => f(Math.exp(o.m))) +
          row('5% 分位數（運氣差的時候）', o => q(o, -z)) +
          row('95% 分位數（運氣好的時候）', o => q(o, z)) +
          row('賠錢的機率', o => o.s ? (Phi(-o.m / o.s) * 100).toFixed(1) + '%' : (o.m < 0 ? '100%' : '0%')) +
          row('中位數年成長率', o => pct(o.g)) + '</tbody></table>';
        const need = c + 1.5 * s2;
        $('lev-sum').textContent = `目前的設定 μ = ${(mu * 100).toFixed(0)}%、σ = ${(sig * 100).toFixed(0)}%、c = ${(c * 100).toFixed(1)}%：正 2 要划算，μ 至少要 ${(need * 100).toFixed(1)}%，` +
          (Math.abs(mu - need) < 0.003 ? `現在的 μ 剛好差不多，正 2 和指數的中位數幾乎一樣，但正 2 的波動大一倍。` : mu > need ? `現在的 μ 有超過，所以正 2 的中位數比較高。` : `現在的 μ 不夠，所以正 2 的中位數反而比較低。`) +
          `凱利公式算出最佳槓桿是 ${kelly.toFixed(2)} 倍${kelly === 0 ? '，也就是在這組假設下連股票都不該買' : kelly < 1 ? '，比 1 倍還低：一部分放現金比全部買指數好' : '；它的中位數最高，但 5% 分位數也最慘，代價是更大的波動'}。` +
          (cols[1].mean > cols[0].mean && cols[1].m < cols[0].m ? '注意：正 2 的平均數比較高、中位數卻比較低，平均是被少數大賺的情況拉高的。' : '');
        // 橫軸跟著最佳槓桿縮放：大約畫到 β* 的兩倍，看得到拋物線的頂點和右邊往下掉的部分
        const xmax = Math.min(20, Math.max(3, Math.ceil(kelly * 2))), B = 161, step = xmax / (B - 1);
        const bs = Array.from({ length: B }, (_, k) => k * step), gv = bs.map(b => b * mu - Math.max(0, b - 1) * c - b * b * s2 / 2);
        LV = { bs, gv, kelly, mu, c, s2, xmax, step, B };
        gH.redraw();
      };
      const gAt = b => b * LV.mu - Math.max(0, b - 1) * LV.c - b * b * LV.s2 / 2;
      const gH = gG ? hoverable(gG, h => {
        if (!LV) return null; const lo = Math.min(...LV.gv), hi = Math.max(...LV.gv), pad = (hi - lo) * 0.15 || 0.01;
        const at = b => Math.round(b / LV.step), close = (a, b) => Math.abs(at(a) - at(b)) < 4;
        const crowd = (at(2) - at(1)) / LV.B < 0.15;   // 1 倍和正 2 靠太近時，把 1 倍的標籤放到點的下方
        const marks = [{ i: at(1), v: gAt(1), text: `1 倍 ${pct(gAt(1))}`, color: C.s1, icon: '', line: false, below: crowd }, { i: at(2), v: gAt(2), text: `正 2 ${pct(gAt(2))}`, color: C.s2, icon: '', line: false, row: 1 }];
        if (!close(LV.kelly, 1) && !close(LV.kelly, 2)) marks.push({ i: at(LV.kelly), v: gAt(at(LV.kelly) * LV.step), text: `最佳槓桿 ${LV.kelly.toFixed(2)} 倍`, color: C.ink, icon: '', row: 2 });
        const ticks = niceTicks(0, LV.xmax, 5).filter(b => b <= LV.xmax + 1e-9);
        return lineChart(gG, { n: LV.B, yMin: Math.min(lo - pad, -0.02), yMax: hi + pad, ref: 0, hover: h, xTicks: ticks.map(b => ({ i: at(b), label: b + ' 倍' })),
          series: [{ name: 'g', color: C.s1, v: LV.gv.map(v => v * 100 / 100) }], marks, yPct: true });
      }, k => [`槓桿 ${LV.bs[k].toFixed(2)} 倍`, [[C.s1, '中位數年成長率', pct(LV.gv[k])]]]) : null;
      if (gG) { $('lev-c').addEventListener('input', lev); new ResizeObserver(() => gH && gH.redraw()).observe(gG); $('lev2').addEventListener('toggle', () => gH.redraw()); }
      const sim = () => {
        const mu = +ctl.mu.value / 100, sig = +ctl.sig.value / 100, T = +ctl.T.value, N = +ctl.N.value;
        $('gbm-mu-v').textContent = (mu >= 0 ? '' : '−') + Math.abs(mu * 100).toFixed(0) + '% / 年';
        $('gbm-sig-v').textContent = (sig * 100).toFixed(0) + '% / 年';
        const K = Math.min(PTS * T, 400), dt = T / K, drift = (mu - sig * sig / 2) * dt, vol = sig * Math.sqrt(dt);
        // 用精確解一步一步走：S(t+Δt) = S(t)·exp((μ − σ²/2)Δt + σ√Δt·Z)，沒有離散化誤差
        const paths = Array.from({ length: N }, () => { const p = new Float64Array(K + 1); p[0] = S0; for (let k = 1; k <= K; k++) p[k] = p[k - 1] * Math.exp(drift + vol * randn()); return p; });
        const lo = new Float64Array(K + 1), hi = new Float64Array(K + 1), med = new Float64Array(K + 1), mean = new Float64Array(K + 1), col = new Float64Array(N);
        for (let k = 0; k <= K; k++) {
          for (let j = 0; j < N; j++) col[j] = paths[j][k];
          col.sort(); const q = f => col[Math.min(N - 1, Math.max(0, Math.round(f * (N - 1))))];
          lo[k] = q(0.05); hi[k] = q(0.95); med[k] = q(0.5); mean[k] = S0 * Math.exp(mu * k * dt);
        }
        const fin = paths.map(p => p[K]).sort((a, b) => a - b);
        R = { mu, sig, T, N, K, dt, paths, lo, hi, med, mean, fin };
        const avg = fin.reduce((a, b) => a + b, 0) / N, below = fin.filter(v => v < S0).length / N, q = f => fin[Math.min(N - 1, Math.round(f * (N - 1)))];
        const m = (mu - sig * sig / 2) * T, s = sig * Math.sqrt(T), z = 1.6448536;
        const row = (name, a, b) => `<tr><td>${name}</td><td class="n">${a}</td><td class="n">${b}</td></tr>`;
        $('gbm-stats').innerHTML = `<table class="mini"><thead><tr><th>${T} 年後的股價 S<sub>T</sub></th><th class="n">模擬（${nf(N)} 條）</th><th class="n">理論值</th></tr></thead><tbody>` +
          row('平均數 E[S<sub>T</sub>]', nf(avg, 1), nf(S0 * Math.exp(mu * T), 1)) +
          row('中位數', nf(q(0.5), 1), nf(S0 * Math.exp(m), 1)) +
          row('5% 分位數', nf(q(0.05), 1), nf(S0 * Math.exp(m - z * s), 1)) +
          row('95% 分位數', nf(q(0.95), 1), nf(S0 * Math.exp(m + z * s), 1)) +
          row('跌破起點 100 的機率', (below * 100).toFixed(1) + '%', (Phi(-m / s) * 100).toFixed(1) + '%') + '</tbody></table>';
        H.redraw(); drawHist(); lev();
      };
      const xt = () => { const out = []; const T = R.T, every = T <= 1 ? 0.25 : T <= 3 ? 0.5 : T <= 5 ? 1 : 2;
        for (let t = every; t <= T + 1e-9; t += every) out.push({ i: Math.round(t / R.dt), label: T <= 1 ? `${Math.round(t * 12)} 個月` : `${+t.toFixed(2)} 年` }); return out; };
      const H = hoverable(cv, h => {
        if (!R) return null;
        const show = R.paths.slice(0, 60), top = Math.min(R.hi[R.K] * 1.35, Math.max(...show.map(p => Math.max(...p)))) * 1.02;
        const bot = Math.max(0, Math.min(...R.lo) * 0.92);
        return lineChart(cv, { n: R.K + 1, yMin: bot, yMax: top, xTicks: xt(), hover: h, ref: S0,
          band: { lo: R.lo, hi: R.hi, color: hex(C.s1, 0.12) },
          series: [...show.map(p => ({ color: C.s1, v: p, w: 1, alpha: 0.28, noDot: true })),
            { name: '中位數', color: C.ink, v: R.med, w: 2 }, { name: '期望值', color: C.s2, v: R.mean, w: 2 }] });
      }, k => [k === 0 ? '起點' : `第 ${(k * R.dt).toFixed(2)} 年`, [[C.s2, '期望值 S₀e^{μt}', nf(R.mean[k], 1)], [C.ink, '中位數（模擬）', nf(R.med[k], 1)], [hex(C.s1, 0.6), '90% 區間', `${nf(R.lo[k], 1)}–${nf(R.hi[k], 1)}`]]]);
      // 到期股價的分布：直方圖 + 對數常態（lognormal）理論密度
      const drawHist = () => {
        const { g, W, H: Hh } = setupCanvas(hist); if (!W || !R) return;
        const fin = R.fin, lo = fin[Math.floor(fin.length * 0.005)], hi = fin[Math.ceil(fin.length * 0.995) - 1];
        const a = Math.max(0, lo * 0.9), b = hi * 1.05, bins = 36, w = (b - a) / bins, cnt = new Array(bins).fill(0);
        fin.forEach(v => { const k = Math.floor((v - a) / w); if (k >= 0 && k < bins) cnt[k]++; });
        const m = (R.mu - R.sig * R.sig / 2) * R.T, s = R.sig * Math.sqrt(R.T);
        const dens = x => x <= 0 ? 0 : Math.exp(-((Math.log(x / S0) - m) ** 2) / (2 * s * s)) / (x * s * Math.sqrt(2 * Math.PI));
        const pl = 46, pr = 12, pt = 10, pb = 22, iw = W - pl - pr, ih = Hh - pt - pb;
        let ymax = Math.max(...cnt) / (fin.length * w); for (let i = 0; i <= 200; i++) ymax = Math.max(ymax, dens(a + (b - a) * i / 200));
        const X = v => pl + (v - a) / (b - a) * iw, Y = d => pt + ih - d / ymax * ih * 0.95;
        g.clearRect(0, 0, W, Hh); g.font = FONT;
        g.strokeStyle = C.grid; g.beginPath(); g.moveTo(pl, pt + ih + 0.5); g.lineTo(pl + iw, pt + ih + 0.5); g.stroke();
        const bw = iw / bins;
        cnt.forEach((c, k) => { if (!c) return; const h = ih + pt - Y(c / (fin.length * w)); g.fillStyle = hex(C.s1, 0.75);
          const x = pl + k * bw + 1, y = pt + ih - h, ww = Math.max(1, bw - 2), r = Math.min(4, ww / 2, h);
          g.beginPath(); g.moveTo(x, pt + ih); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.lineTo(x + ww - r, y); g.quadraticCurveTo(x + ww, y, x + ww, y + r); g.lineTo(x + ww, pt + ih); g.fill(); });
        g.strokeStyle = C.s2; g.lineWidth = 2; g.beginPath(); for (let i = 0; i <= 200; i++) { const x = a + (b - a) * i / 200; g.lineTo(X(x), Y(dens(x))); } g.stroke();
        g.strokeStyle = 'rgba(236,235,240,.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(X(S0) + 0.5, pt); g.lineTo(X(S0) + 0.5, pt + ih); g.stroke();
        g.fillStyle = C.mute; g.textAlign = 'center'; g.textBaseline = 'top';
        niceTicks(a, b, Math.max(3, Math.round(iw / 80))).forEach(t => { if (t >= a && t <= b) g.fillText(nf(t), X(t), pt + ih + 6); });
        g.textAlign = 'left'; g.fillStyle = C.ink; g.fillText('起點 100', X(S0) + 5, pt);
      };
      Object.values(ctl).forEach(c => c.addEventListener('input', sim));
      $('gbm-run').addEventListener('click', sim);
      $('gbm-tw').addEventListener('click', () => { if (!est) return; ctl.mu.value = Math.round(est.mu * 100); ctl.sig.value = Math.round(est.sig * 100); sim(); });
      new ResizeObserver(() => { if (R) { H.redraw(); drawHist(); } }).observe(cv);
      $('t-gbm').addEventListener('click', () => requestAnimationFrame(() => { H.redraw(); drawHist(); }));
      sim();
    }
  }

  /* ---------- 4. 機器學習打保齡球：交叉熵法（cross-entropy method） ---------- */
  {
    const B = window.Bowling, cvL = $('ai-curve'), cvS = $('ai-cloud'), cvT = $('ai-lane');
    if (B && cvL) {
      const P = [{ k: 'board', name: '站位', lo: 3, hi: 36, step: 1, unit: ' 板' }, { k: 'angle', name: '角度', lo: -6, hi: 6, step: 0.25, unit: '°' },
        { k: 'speed', name: '球速', lo: 22, hi: 34, step: 1, unit: ' km/h' }, { k: 'spin', name: '旋轉', lo: 0, hi: 15, step: 1, unit: '' }];
      const N = 20, ELITE = 5;
      let mu, sd, gen, hist, cur, running = false, oneGen = false, timer = 0, token = 0, last = null;
      const clamp = (v, p) => Math.min(p.hi, Math.max(p.lo, v));
      const reset = () => {
        token++; clearTimeout(timer); running = false; oneGen = false;
        mu = P.map(p => (p.lo + p.hi) / 2); sd = P.map(p => (p.hi - p.lo) / 4);
        gen = 0; hist = []; cur = []; last = null; ui(); drawLane(null, 1);
      };
      // 球道動畫：左邊是整條球道，右邊放大球瓶區
      const drawLane = (r, t) => {
        const { g, W, H } = setupCanvas(cvT); if (!W) return;
        g.clearRect(0, 0, W, H);
        const split = Math.round(W * 0.68), gap = 12;
        const views = [{ x0: 0, x1: B.PIT_X + 0.05, px: 0, pw: split - gap }, { x0: B.DECK_START - 0.15, x1: B.PIT_X + 0.05, px: split, pw: W - split }];
        const fi = r ? Math.min(r.frames.length - 1, Math.floor(t * (r.frames.length - 1))) : 0;
        views.forEach((v, vi) => {
          const fitY = (H - 8) / (2 * B.WALL), sx = vi ? Math.min(v.pw / (v.x1 - v.x0), fitY) : v.pw / (v.x1 - v.x0), sy = vi ? sx : fitY, cy = H / 2;
          const ox = vi ? v.px + (v.pw - (v.x1 - v.x0) * sx) / 2 : v.px;
          const X = x => ox + (x - v.x0) * sx, Y = y => cy + y * sy;
          g.save(); g.beginPath(); g.rect(X(v.x0), cy - B.WALL * sy, (v.x1 - v.x0) * sx, 2 * B.WALL * sy); g.clip();
          const lx0 = Math.max(v.x0, 0), DS = B.DECK_START;
          g.fillStyle = '#111217'; g.fillRect(v.px, 0, v.pw, H);                                         // 溝
          g.fillStyle = '#4d3921'; g.fillRect(X(DS), Y(-B.WALL), X(B.PIT_X) - X(DS), 2 * B.WALL * sy);    // 瓶區
          if (lx0 < DS) {
            g.fillStyle = '#3a2a19'; g.fillRect(X(lx0), Y(-B.LANE_HALF), X(DS) - X(lx0), 2 * B.LANE_HALF * sy);
            g.fillStyle = '#46331e'; for (let k = 0; k < 39; k += 2) g.fillRect(X(lx0), Y(-B.LANE_HALF + k * B.BOARD), X(DS) - X(lx0), B.BOARD * sy);
            if (!vi) {   // 跟保齡球曲球同一張油圖（Kegel Easy Street V2）：越藍越多油
              for (let k = 1; k <= 39; k++) {
                const d = Math.min(k, 40 - k), y1 = B.LANE_HALF - (k - 1) * B.BOARD;
                for (let i = 0; i < B.CUTS.length - 1; i++) {
                  g.fillStyle = `rgba(143,180,255,${Math.min(0.55, B.OIL[Math.min(d, 20)][i] * 1.1).toFixed(3)})`;
                  g.fillRect(X(B.CUTS[i] * B.FT), Y(y1 - B.BOARD), X(B.CUTS[i + 1] * B.FT) - X(B.CUTS[i] * B.FT) + 0.5, B.BOARD * sy + 0.5);
                }
              }
            }
          }
          g.fillStyle = '#000'; g.fillRect(X(B.PIT_X), Y(-B.WALL), X(v.x1) - X(B.PIT_X), 2 * B.WALL * sy);
          if (r) {
            g.strokeStyle = 'rgba(143,180,255,.9)'; g.lineWidth = vi ? 2 : 1.5; g.beginPath();
            for (let k = 0; k <= fi; k++) { const [x, y] = r.frames[k].b; if (x >= v.x0 - 0.2) g.lineTo(X(x), Y(y)); }
            g.stroke();
          }
          const f = r ? r.frames[fi] : null, pr = Math.max(2.5, B.PR * sx * (vi ? 1 : 0)), rr = vi ? Math.max(3, B.PR * sx) : 2;
          B.PIN0.forEach((p0, k) => {
            const q = f ? f.p[k] : [p0.x, p0.y, 0]; if (!q) return;
            g.globalAlpha = q[2] ? 0.3 : 1; g.fillStyle = '#f4f1ea'; g.beginPath(); g.arc(X(q[0]), Y(q[1]), rr, 0, 7); g.fill();
            if (vi) { g.strokeStyle = '#d64545'; g.lineWidth = 1.5; g.beginPath(); g.arc(X(q[0]), Y(q[1]), rr * 0.55, 0, 7); g.stroke(); }
            g.globalAlpha = 1;
          });
          if (f) { g.fillStyle = '#338ced'; g.beginPath(); g.arc(X(f.b[0]), Y(f.b[1]), vi ? Math.max(4, B.BR * sx) : 3.5, 0, 7); g.fill(); }
          g.restore();
        });
      };
      const animate = (r, done) => {
        const my = token, dur = reduce ? 0 : 550, t0 = performance.now();
        const fr = () => { if (my !== token) return; const t = dur ? Math.min(1, (performance.now() - t0) / dur) : 1; drawLane(r, t);
          if (t < 1) requestAnimationFrame(fr); else timer = setTimeout(done, reduce ? 120 : 200); };
        fr();
      };
      // 一球：從目前的常態分布抽一組參數丟出去；湊滿 N 球就挑最好的 ELITE 球，用它們的平均和標準差當下一代的分布
      const step = () => {
        if (!running) return;
        const my = token;
        const x = P.map((p, j) => clamp(mu[j] + sd[j] * randn(), p));
        const r = B.simulate({ board: x[0], angle: x[1], speed: x[2], spin: x[3] }, Array(10).fill(true));
        cur.push({ x, pins: r.count }); last = { r, n: cur.length };
        const after = () => {
          if (my !== token) return;
          if (cur.length >= N) {
            const el = [...cur].sort((a, b) => b.pins - a.pins).slice(0, ELITE);
            const avg = cur.reduce((a, c) => a + c.pins, 0) / N, strikes = cur.filter(c => c.pins === 10).length;
            hist.push({ avg, strikes, pts: cur });
            mu = P.map((_, j) => el.reduce((a, c) => a + c.x[j], 0) / ELITE);
            sd = P.map((p, j) => Math.max((p.hi - p.lo) * 0.01, Math.sqrt(el.reduce((a, c) => a + (c.x[j] - mu[j]) ** 2, 0) / ELITE)));
            gen++; cur = [];
            if (oneGen) { running = false; oneGen = false; }
          }
          ui();
          if (running) timer = setTimeout(step, 0);
        };
        ui();
        if ($('ai-watch').checked) animate(r, after); else { if (cur.length % 5 === 0 || cur.length >= N) drawLane(r, 1); after(); }
      };
      const ui = () => {
        $('ai-run').textContent = running && !oneGen ? '暫停' : gen ? '繼續連續訓練' : '開始連續訓練';
        $('ai-one').disabled = running;
        $('ai-gen').textContent = String(gen);
        $('ai-now').textContent = last ? `第 ${gen + (cur.length ? 1 : 0) || 1} 代・第 ${cur.length || N} 球：擊倒 ${last.r.count} 支${last.r.count === 10 ? '，全倒！' : ''}` : '還沒開始練習';
        const h = hist[hist.length - 1];
        $('ai-avg').textContent = h ? h.avg.toFixed(1) + ' 支' : '—';
        $('ai-str').textContent = h ? `${h.strikes} / ${N}` : '—';
        $('ai-par').innerHTML = P.map((p, j) => `<tr><td>${p.name}</td><td class="n">${(+mu[j].toFixed(2))}${p.unit}</td><td class="n">± ${sd[j].toFixed(2)}</td></tr>`).join('');
        $('ai-use').disabled = !gen;
        cH.redraw(); drawCloud();
      };
      const cH = hoverable(cvL, h => {
        const n = Math.max(20, hist.length) + 1, v = [NaN, ...hist.map(x => x.avg)], s = [NaN, ...hist.map(x => x.strikes / N * 10)];
        while (v.length < n) { v.push(NaN); s.push(NaN); }
        const ticks = niceTicks(0, n - 1, 4).filter(t => t > 0 && t <= n - 1 && t % 1 === 0);
        return lineChart(cvL, { n, yMin: 0, yMax: 10, hover: h != null && !isNaN(v[h]) ? h : null, xTicks: ticks.map(i => ({ i, label: `第 ${i} 代` })),
          series: [{ name: '平均擊倒瓶數', color: C.s1, v }, { name: '全倒率', color: C.s2, v: s }] });
      }, k => [`第 ${k} 代`, hist[k - 1] ? [[C.s1, '平均擊倒', hist[k - 1].avg.toFixed(1) + ' 支'], [C.s2, '全倒', `${hist[k - 1].strikes} / ${N}（${(hist[k - 1].strikes / N * 100).toFixed(0)}%）`]] : []]);
      // 參數雲：這一代每一球的站位（橫軸）和角度（縱軸），看分布怎麼慢慢縮小
      const drawCloud = () => {
        const { g, W, H } = setupCanvas(cvS); if (!W) return;
        const pl = 46, pr = 12, pt = 10, pb = 34, iw = W - pl - pr, ih = H - pt - pb;
        const X = v => pl + (v - 3) / 33 * iw, Y = v => pt + (1 - (v + 6) / 12) * ih;
        g.clearRect(0, 0, W, H); g.font = FONT;
        g.strokeStyle = C.grid; g.fillStyle = C.mute; g.lineWidth = 1; g.textAlign = 'right'; g.textBaseline = 'middle';
        [-6, -3, 0, 3, 6].forEach(t => { const y = Math.round(Y(t)) + 0.5; g.beginPath(); g.moveTo(pl, y); g.lineTo(pl + iw, y); g.stroke(); g.fillText(t + '°', pl - 6, y); });
        g.textAlign = 'center'; g.textBaseline = 'top';
        [5, 10, 15, 20, 25, 30, 35].forEach(t => g.fillText(t, X(t), pt + ih + 6));
        g.fillText('站位（由右數第幾板）', pl + iw / 2, pt + ih + 20);
        g.strokeStyle = 'rgba(236,235,240,.5)'; g.lineWidth = 1.5; g.beginPath();
        g.ellipse(X(mu[0]), Y(mu[1]), Math.max(2, sd[0] / 33 * iw), Math.max(2, sd[1] / 12 * ih), 0, 0, 7); g.stroke();
        const pts = cur.length ? cur : hist.length ? hist[hist.length - 1].pts : [];
        pts.forEach(c => { g.fillStyle = C.card; g.beginPath(); g.arc(X(c.x[0]), Y(c.x[1]), 6, 0, 7); g.fill();
          g.fillStyle = c.pins === 10 ? C.s1 : C.s2; g.beginPath(); g.arc(X(c.x[0]), Y(c.x[1]), 4, 0, 7); g.fill(); });
      };
      $('ai-run').addEventListener('click', () => { if (running) { running = false; oneGen = false; token++; clearTimeout(timer); ui(); if (last) drawLane(last.r, 1); return; } running = true; oneGen = false; ui(); step(); });
      $('ai-one').addEventListener('click', () => { if (running) return; running = true; oneGen = true; ui(); step(); });
      $('ai-reset').addEventListener('click', reset);
      $('ai-use').addEventListener('click', () => {
        const ids = ['b-board', 'b-angle', 'b-speed', 'b-spin'];
        P.forEach((p, j) => { const el = $(ids[j]); el.value = Math.round(mu[j] / p.step) * p.step; el.dispatchEvent(new Event('input', { bubbles: true })); });
        $('t-bowl').click(); $('t-bowl').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      });
      new ResizeObserver(() => { cH.redraw(); drawCloud(); drawLane(last && last.r, 1); }).observe(cvL);
      $('t-ai').addEventListener('click', () => requestAnimationFrame(() => { cH.redraw(); drawCloud(); drawLane(last && last.r, 1); }));
      reset();
    }
  }

  /* ---------- 5. 機器學習能預測台股嗎？ ---------- */
  {
    const cvC = $('ml-cx'), cvE = $('ml-eq');
    if (TX && cvC) {
      const ctl = { model: $('ml-model'), depth: $('ml-depth'), k: $('ml-k') };
      let D = null, R = null;
      // 特徵：最近 5 天每天的報酬、20 日動能、離 20／60 日線多遠、20 日波動度；目標：明天收盤比今天高嗎？
      const FEAT = ['今天的報酬', '昨天的報酬', '前天的報酬', '3 天前的報酬', '4 天前的報酬', '20 日動能', '離 20 日線', '離 60 日線', '20 日波動度'];
      const build = () => {
        const c = TX.close, n = TX.n, lr = i => Math.log(c[i] / c[i - 1]), sma = (i, k) => { let s = 0; for (let j = i - k + 1; j <= i; j++) s += c[j]; return s / k; };
        const rows = [];
        for (let i = 60; i < n - 1; i++) {
          let m = 0, m2 = 0; for (let j = i - 19; j <= i; j++) { const r = lr(j); m += r; m2 += r * r; }
          const v = Math.sqrt(Math.max(0, m2 / 20 - (m / 20) ** 2));
          rows.push({ i, x: [lr(i), lr(i - 1), lr(i - 2), lr(i - 3), lr(i - 4), Math.log(c[i] / c[i - 20]), c[i] / sma(i, 20) - 1, c[i] / sma(i, 60) - 1, v], y: c[i + 1] > c[i] ? 1 : 0 });
        }
        const cut = TX.time.findIndex(t => new Date(t).getUTCFullYear() >= 2021);
        const tr = rows.filter(r => r.i < cut - 1), te = rows.filter(r => r.i >= cut - 1);
        const d = FEAT.length, mean = Array(d).fill(0), sdv = Array(d).fill(0);
        tr.forEach(r => r.x.forEach((v, j) => mean[j] += v / tr.length));
        tr.forEach(r => r.x.forEach((v, j) => sdv[j] += (v - mean[j]) ** 2 / tr.length));
        const z = r => ({ ...r, z: r.x.map((v, j) => (v - mean[j]) / (Math.sqrt(sdv[j]) || 1)) });
        D = { tr: tr.map(z), te: te.map(z), d, mean, sd: sdv.map(v => Math.sqrt(v) || 1) };
        D.base = D.te.filter(r => r.y).length / D.te.length; D.baseTr = D.tr.filter(r => r.y).length / D.tr.length;
        // k-NN：先把每個點到所有訓練點的距離排好，之後換 k 不用重算
        const nb = set => set.map(a => D.tr.map((b, j) => { let s = 0; for (let q = 0; q < d; q++) s += (a.z[q] - b.z[q]) ** 2; return [s, j]; }).sort((p, q) => p[0] - q[0]).slice(0, 151).map(p => D.tr[p[1]].y));
        D.nbTr = nb(D.tr); D.nbTe = nb(D.te);
      };
      // 決策樹（CART，用 Gini 不純度挑切點）
      const tree = (set, depth) => {
        const n = set.length, p = set.reduce((a, r) => a + r.y, 0) / n;
        if (depth === 0 || n < 10 || p === 0 || p === 1) return { leaf: p > 0.5 ? 1 : 0, n, p };
        let best = null;
        for (let q = 0; q < D.d; q++) {
          const s = [...set].sort((a, b) => a.z[q] - b.z[q]); let l1 = 0, ln = 0; const tot1 = p * n;
          for (let k = 0; k < n - 1; k++) {
            l1 += s[k].y; ln++; if (s[k].z[q] === s[k + 1].z[q] || ln < 5 || n - ln < 5) continue;
            const r1 = tot1 - l1, rn = n - ln, gl = 1 - (l1 / ln) ** 2 - (1 - l1 / ln) ** 2, gr = 1 - (r1 / rn) ** 2 - (1 - r1 / rn) ** 2, g = (ln * gl + rn * gr) / n;
            if (!best || g < best.g) best = { g, q, t: (s[k].z[q] + s[k + 1].z[q]) / 2 };
          }
        }
        if (!best) return { leaf: p > 0.5 ? 1 : 0, n, p };
        return { q: best.q, t: best.t, n, p, l: tree(set.filter(r => r.z[best.q] <= best.t), depth - 1), r: tree(set.filter(r => r.z[best.q] > best.t), depth - 1) };
      };
      const predTree = (t, r) => { while (t.leaf == null) t = r.z[t.q] <= t.t ? t.l : t.r; return t.leaf; };
      // 邏輯迴歸：梯度下降，加一點 L2 正則化
      const logit = () => {
        const w = Array(D.d + 1).fill(0), lr = 0.1;
        for (let it = 0; it < 400; it++) {
          const g = Array(D.d + 1).fill(0);
          D.tr.forEach(r => { let s = w[D.d]; for (let q = 0; q < D.d; q++) s += w[q] * r.z[q]; const e = 1 / (1 + Math.exp(-s)) - r.y; for (let q = 0; q < D.d; q++) g[q] += e * r.z[q]; g[D.d] += e; });
          for (let q = 0; q <= D.d; q++) w[q] -= lr * (g[q] / D.tr.length + (q < D.d ? 1e-3 * w[q] : 0));
        }
        const f = r => { let s = w[D.d]; for (let q = 0; q < D.d; q++) s += w[q] * r.z[q]; return s > 0 ? 1 : 0; }; f.w = w; return f;
      };
      // 把模型實際學到的東西寫成人看得懂的樣子
      const raw = (q, t) => t * D.sd[q] + D.mean[q];
      const fmtF = (q, v) => q === 8 ? (v * 100).toFixed(2) + '%' : (v >= 0 ? '+' : '−') + Math.abs(v * 100).toFixed(2) + '%';
      const QTXT = ['今天的漲跌幅', '昨天的漲跌幅', '前天的漲跌幅', '3 天前的漲跌幅', '4 天前的漲跌幅', '最近 20 個交易日的漲跌幅', '收盤價離 20 日均線', '收盤價離 60 日均線', '最近 20 天每日報酬的標準差'];
      const esc = t => String(t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
      const explain = (model, p, prm) => {
        const box = $('ml-explain');
        if (model === 'tree') {
          const node = (t, lvl) => {
            if (t.leaf != null) return `<li class="leaf ${t.leaf ? 'up' : 'dn'}">猜<b>${t.leaf ? '漲' : '跌'}</b><span>（訓練資料裡有 ${t.n} 天落在這裡，其中 ${(t.p * 100).toFixed(0)}% 隔天上漲）</span></li>`;
            if (lvl >= 4) return `<li class="more">⋯⋯ 下面還有 ${prm - lvl} 層，越問越細</li>`;
            const th = fmtF(t.q, raw(t.q, t.t));
            return `<li><span class="qq">${esc(QTXT[t.q])} ≤ ${th}？</span><ul><li class="br">是 →</li>${node(t.l, lvl + 1)}<li class="br">否 →</li>${node(t.r, lvl + 1)}</ul></li>`;
          };
          box.innerHTML = `<p class="ex-h">這棵 ${prm} 層的樹實際在問的問題${prm > 4 ? '（只顯示前 4 層）' : ''}：</p><ul class="tree">${node(p.tree, 0)}</ul>`;
        } else if (model === 'logit') {
          const rows = FEAT.map((f, q) => [f, p.w[q], QTXT[q]]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
          const mx = Math.max(...rows.map(r => Math.abs(r[1])));
          box.innerHTML = `<p class="ex-h">邏輯迴歸學到的權重（每個線索先標準化，權重越大代表影響越大）：</p><table class="mini wt"><thead><tr><th>線索</th><th>權重</th><th>意思</th></tr></thead><tbody>` +
            rows.map(([f, w, t]) => `<tr><td>${f}</td><td class="n"><span class="bar" style="--w:${(Math.abs(w) / mx * 60).toFixed(0)}px;--c:${w > 0 ? C.s1 : C.s2}"></span>${w > 0 ? '+' : '−'}${Math.abs(w).toFixed(3)}</td><td class="small">${esc(t)}越大，越傾向猜${w > 0 ? '漲' : '跌'}</td></tr>`).join('') +
            `</tbody></table><p class="small">權重都很小，代表這 9 個線索跟明天漲跌的關係都很弱，加起來大多數時候還是猜「漲」。</p>`;
        } else {
          box.innerHTML = `<p class="ex-h">k 近鄰怎麼判斷「哪些日子最像今天」：</p><p class="small">把 9 個線索都標準化（減掉平均、除以標準差，讓單位不同的線索可以放在一起比），當成 9 維空間裡的一個點，用歐氏距離找出訓練資料裡最近的 ${prm} 天，再看那 ${prm} 天隔天是漲多還是跌多。</p>`;
        }
      };
      const knn = (nbs, k) => nbs.map(l => { let s = 0; for (let j = 0; j < k; j++) s += l[j]; return s * 2 > k ? 1 : 0; });
      const acc = (pred, set) => pred.reduce((a, p, i) => a + (p === set[i].y ? 1 : 0), 0) / set.length;
      const fit = (model, prm) => {
        if (model === 'tree') { const t = tree(D.tr, prm); return { tr: D.tr.map(r => predTree(t, r)), te: D.te.map(r => predTree(t, r)), tree: t }; }
        if (model === 'knn') return { tr: knn(D.nbTr, prm), te: knn(D.nbTe, prm) };
        const f = logit(); return { tr: D.tr.map(f), te: D.te.map(f), w: f.w };
      };
      const run = () => {
        if (!D) build();
        const model = ctl.model.value, prm = model === 'tree' ? +ctl.depth.value : model === 'knn' ? +ctl.k.value : 0;
        document.querySelectorAll('[data-ml]').forEach(e => e.hidden = e.dataset.ml !== model);
        $('ml-depth-v').textContent = ctl.depth.value + ' 層'; $('ml-k-v').textContent = ctl.k.value + ' 個鄰居';
        const p = fit(model, prm), aTr = acc(p.tr, D.tr), aTe = acc(p.te, D.te);
        // 回測：模型猜漲就持有到明天收盤，猜跌就空手（計入 ETF 交易成本）
        const te = D.te, E = [100], Bh = [100]; let e = 100, prev = 0;
        te.forEach((r, k) => {
          const pos = p.te[k]; if (pos !== prev) { e *= 1 - (pos ? 0.001425 : 0.002425); prev = pos; }
          const ret = TX.close[r.i + 1] / TX.close[r.i] - 1; e *= 1 + pos * ret; E.push(e); Bh.push(Bh[Bh.length - 1] * (1 + ret));
        });
        // 複雜度曲線：同一個模型換不同參數，訓練和測試準確率怎麼變
        let cx = null;
        if (model === 'tree') cx = { xs: Array.from({ length: 12 }, (_, i) => i + 1), name: '樹的深度' };
        if (model === 'knn') cx = { xs: [151, 101, 75, 51, 35, 25, 15, 9, 5, 3, 1], name: '鄰居數 k（越右越複雜）' };
        if (cx && (!R || R.model !== model)) { cx.tr = []; cx.te = []; cx.xs.forEach(v => { const q = fit(model, v); cx.tr.push(acc(q.tr, D.tr)); cx.te.push(acc(q.te, D.te)); }); }
        else if (cx) { cx.tr = R.cx.tr; cx.te = R.cx.te; }
        R = { model, prm, aTr, aTe, E, Bh, cx, ups: p.te.reduce((a, b) => a + b, 0) / p.te.length };
        const se = Math.sqrt(0.25 / D.te.length);
        $('ml-stats').innerHTML = `<table class="mini"><tbody>
          <tr><td>訓練資料準確率（2015–2020，${nf(D.tr.length)} 天）</td><td class="n">${(aTr * 100).toFixed(1)}%</td></tr>
          <tr><td>測試資料準確率（2021 以後，${nf(D.te.length)} 天）</td><td class="n"><b>${(aTe * 100).toFixed(1)}%</b></td></tr>
          <tr><td>對照：每天都猜「漲」</td><td class="n">${(D.base * 100).toFixed(1)}%</td></tr>
          <tr><td>對照：擲硬幣（±2 個標準誤差）</td><td class="n">50% ± ${(2 * se * 100).toFixed(1)}%</td></tr>
          <tr><td>測試期間猜「漲」的比例</td><td class="n">${(R.ups * 100).toFixed(0)}%</td></tr>
          <tr><td>照模型進出場的報酬（測試期間）</td><td class="n">${pct(E[E.length - 1] / 100 - 1)}</td></tr>
          <tr><td>同期間一直抱著</td><td class="n">${pct(Bh[Bh.length - 1] / 100 - 1)}</td></tr></tbody></table>`;
        const gap = aTr - aTe;
        $('ml-sum').textContent = `訓練資料上答對 ${(aTr * 100).toFixed(1)}%，換到沒看過的測試資料${aTe < aTr ? '只剩' : '是'} ${(aTe * 100).toFixed(1)}%` +
          (gap > 0.08 ? '，落差很大：模型把訓練資料的雜訊背起來了（過度擬合）。' : '。') +
          (aTe < D.base ? `還不如每天都猜「漲」（${(D.base * 100).toFixed(1)}%）——這段期間台股上漲的日子本來就比較多。` : `比每天都猜「漲」（${(D.base * 100).toFixed(1)}%）高一點，但差距在隨機誤差範圍內很難說是真的學到東西。`);
        $('ml-cx-box').hidden = !cx;
        explain(model, p, prm);
        if (cx) $('ml-cx-x').textContent = `（橫軸：${cx.name}）`;
        eH.redraw(); if (cx) cH.redraw();
      };
      const cH = hoverable(cvC, h => R && R.cx ? lineChart(cvC, { n: R.cx.xs.length, yMin: 0.4, yMax: 1, hover: h, ref: 0.5, yPct: true,
        xTicks: R.cx.xs.map((v, i) => ({ i, label: String(v) })).filter((_, i) => R.cx.xs.length < 12 || i % 2 === 0),
        series: [{ name: '訓練', color: C.s2, v: R.cx.tr }, { name: '測試', color: C.s1, v: R.cx.te }] }) : null,
        k => [`${R.cx.name}：${R.cx.xs[k]}`, [[C.s2, '訓練準確率', (R.cx.tr[k] * 100).toFixed(1) + '%'], [C.s1, '測試準確率', (R.cx.te[k] * 100).toFixed(1) + '%']]]);
      const eH = hoverable(cvE, h => {
        if (!R) return null; const all = [...R.E, ...R.Bh], lo = Math.min(...all), hi = Math.max(...all), pad = (hi - lo) * 0.06;
        return lineChart(cvE, { n: R.E.length, yMin: lo - pad, yMax: hi + pad, ref: 100, hover: h, endLabels: true, xTicks: yearTicks(D.te[0].i, D.te[D.te.length - 1].i + 1),
          series: [{ name: '買進持有', color: C.s2, v: R.Bh, label: '買進持有', labelValue: nf(R.Bh[R.Bh.length - 1]) }, { name: '照模型', color: C.s1, v: R.E, label: '照模型', labelValue: nf(R.E[R.E.length - 1]) }] });
      }, k => [TX.label(D.te[Math.min(k, D.te.length - 1)].i + (k ? 1 : 0)), [[C.s1, '照模型進出場', nf(R.E[k], 1)], [C.s2, '買進持有', nf(R.Bh[k], 1)]]]);
      const go = () => { $('ml-sum').textContent = '計算中⋯⋯'; setTimeout(run, 20); };
      ctl.model.addEventListener('input', go); ctl.depth.addEventListener('input', run); ctl.k.addEventListener('input', run);
      new ResizeObserver(() => { if (R) { eH.redraw(); if (R.cx) cH.redraw(); } }).observe(cvE);
      $('t-ml').addEventListener('click', () => { if (!R) go(); else requestAnimationFrame(() => { eH.redraw(); if (R.cx) cH.redraw(); }); });
      addEventListener('taiex-updated', () => { D = null; R = null; if (shown(cvE)) go(); });
    }
  }

  /* ---------- 自動補上最新的台股資料 ---------- */
  // 網站內建資料只到 2026/12/4；之後的交易日由後端向證交所抓（同一小時內最多抓一次），這裡接上去
  if (TX && window.SCORE_API) {
    const asof = () => { const el = $('tx-asof'); if (el) el.textContent = `資料到 ${TX.label(TX.n - 1)}。`; };
    asof();
    fetch(window.SCORE_API + '?tx=' + TX.ymd()).then(r => r.json()).then(j => {
      if (j && j.ok && Array.isArray(j.tx) && TX.extend(j.tx)) { asof(); dispatchEvent(new Event('taiex-updated')); }
    }).catch(e => console.error(e));
  }
}
