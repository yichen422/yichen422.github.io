// 首頁實驗室：神經網路遊樂場、均線策略回測、股價模擬（幾何布朗運動）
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
    ticks.forEach(t => { const y = Math.round(Y(t)) + 0.5; g.beginPath(); g.moveTo(pl, y); g.lineTo(pl + iw, y); g.stroke(); g.fillText(tickFmt(t, maxAbs), pl - 6, y); });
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
      g.strokeStyle = 'rgba(235,98,99,.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(Math.round(x) + 0.5, pt); g.lineTo(Math.round(x) + 0.5, pt + ih); g.stroke();
      g.fillStyle = C.card; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill();
      g.fillStyle = '#eb6263'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill();
      g.font = '12px Inter, "Noto Sans TC", sans-serif'; g.textBaseline = 'top'; const tw = g.measureText('⚠ ' + m.text).width;
      const tx = x + 8 + tw > pl + iw ? x - 8 - tw : x + 8;
      g.fillStyle = C.card; g.fillRect(tx - 3, pt + 2, tw + 6, 18); g.fillStyle = C.ink; g.textAlign = 'left'; g.fillText('⚠ ' + m.text, tx, pt + 4); g.font = FONT;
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

  /* ---------- 1. 神經網路遊樂場 ---------- */
  {
    const cv = $('nn'), net = $('nn-net');
    if (cv) {
      let pts = [], cls = 1, model = null, opt = null, epoch = 0, running = false, started = false, raf = 0, lastLoss = NaN, lastAcc = NaN;
      const ctl = { layers: $('nn-layers'), width: $('nn-width'), lr: $('nn-lr') };
      const gen = {
        circle: () => Array.from({ length: 160 }, () => { const inner = Math.random() < 0.5, r = inner ? Math.random() * 0.45 : 0.65 + Math.random() * 0.3, t = Math.random() * 2 * Math.PI;
          return { x: r * Math.cos(t), y: r * Math.sin(t), c: inner ? 1 : 0 }; }),
        xor: () => Array.from({ length: 160 }, () => { let x, y; do { x = Math.random() * 1.8 - 0.9; y = Math.random() * 1.8 - 0.9; } while (Math.abs(x) < 0.08 || Math.abs(y) < 0.08);
          return { x, y, c: x * y > 0 ? 1 : 0 }; }),
        spiral: () => { const out = []; for (let c = 0; c < 2; c++) for (let k = 0; k < 90; k++) { const r = 0.08 + k / 90 * 0.85, t = k / 90 * 3.2 * Math.PI + c * Math.PI;
          out.push({ x: r * Math.cos(t) + randn() * 0.02, y: r * Math.sin(t) + randn() * 0.02, c }); } return out; },
        blobs: () => Array.from({ length: 140 }, (_, k) => { const c = k % 2; return { x: (c ? 0.4 : -0.4) + randn() * 0.22, y: (c ? 0.35 : -0.35) + randn() * 0.22, c }; })
      };
      // 網路：輸入 (x, y) → 幾層 tanh → sigmoid 輸出「是藍點的機率」
      const build = () => {
        const L = +ctl.layers.value, Wd = +ctl.width.value, sizes = [2, ...Array(L).fill(Wd), 1];
        model = sizes.slice(1).map((n, l) => ({ W: Array.from({ length: n }, () => Array.from({ length: sizes[l] }, () => randn() * Math.sqrt(1 / sizes[l]))), b: Array(n).fill(0) }));
        opt = model.map(ly => ({ mW: ly.W.map(r => r.map(() => 0)), vW: ly.W.map(r => r.map(() => 0)), mb: ly.b.map(() => 0), vb: ly.b.map(() => 0) }));
        epoch = 0; opt.t = 0; stats();
      };
      const forward = (x, y, keep) => {
        let a = [x, y]; const acts = keep ? [a] : null;
        model.forEach((ly, l) => {
          const last = l === model.length - 1;
          a = ly.W.map((row, j) => { let z = ly.b[j]; for (let k = 0; k < row.length; k++) z += row[k] * a[k]; return last ? 1 / (1 + Math.exp(-z)) : Math.tanh(z); });
          if (keep) acts.push(a);
        });
        return keep ? acts : a[0];
      };
      // 一次全批次（full batch）梯度下降，用 Adam 更新
      const step = () => {
        if (!pts.length) return;
        const gW = model.map(ly => ly.W.map(r => r.map(() => 0))), gb = model.map(ly => ly.b.map(() => 0));
        let loss = 0, hit = 0;
        for (const p of pts) {
          const acts = forward(p.x, p.y, true), out = acts[acts.length - 1][0];
          loss -= p.c ? Math.log(out + 1e-12) : Math.log(1 - out + 1e-12);
          if ((out > 0.5) === !!p.c) hit++;
          let delta = [out - p.c];                    // 交叉熵 + sigmoid 的梯度剛好是 ŷ − y
          for (let l = model.length - 1; l >= 0; l--) {
            const a = acts[l], ly = model[l];
            for (let j = 0; j < delta.length; j++) { gb[l][j] += delta[j]; for (let k = 0; k < a.length; k++) gW[l][j][k] += delta[j] * a[k]; }
            if (l > 0) delta = a.map((ak, k) => { let s = 0; for (let j = 0; j < delta.length; j++) s += ly.W[j][k] * delta[j]; return s * (1 - ak * ak); });
          }
        }
        const n = pts.length, lr = +ctl.lr.value, b1 = 0.9, b2 = 0.999; opt.t++;
        const c1 = 1 - b1 ** opt.t, c2 = 1 - b2 ** opt.t;
        const upd = (m, v, gr, set) => { const gg = gr / n; const mm = b1 * m + (1 - b1) * gg, vv = b2 * v + (1 - b2) * gg * gg; set(mm, vv, lr * (mm / c1) / (Math.sqrt(vv / c2) + 1e-8)); };
        model.forEach((ly, l) => {
          ly.W.forEach((row, j) => row.forEach((_, k) => upd(opt[l].mW[j][k], opt[l].vW[j][k], gW[l][j][k], (m, v, d) => { opt[l].mW[j][k] = m; opt[l].vW[j][k] = v; row[k] -= d; })));
          ly.b.forEach((_, j) => upd(opt[l].mb[j], opt[l].vb[j], gb[l][j], (m, v, d) => { opt[l].mb[j] = m; opt[l].vb[j] = v; ly.b[j] -= d; }));
        });
        epoch++; lastLoss = loss / n; lastAcc = hit / n;
      };
      const evalAll = () => { if (!pts.length) { lastLoss = NaN; lastAcc = NaN; return; } let loss = 0, hit = 0;
        for (const p of pts) { const o = forward(p.x, p.y); loss -= p.c ? Math.log(o + 1e-12) : Math.log(1 - o + 1e-12); if ((o > 0.5) === !!p.c) hit++; }
        lastLoss = loss / pts.length; lastAcc = hit / pts.length; };
      const stats = () => {
        $('nn-epoch').textContent = nf(epoch);
        $('nn-loss').textContent = isNaN(lastLoss) ? '—' : lastLoss.toFixed(3);
        $('nn-acc').textContent = isNaN(lastAcc) ? '—' : (lastAcc * 100).toFixed(1) + '%';
        $('nn-run').textContent = running ? '暫停訓練' : '開始訓練';
      };
      // 背景：每一格算一次網路輸出，藍色 = 判成藍點、橘色 = 判成橘點，顏色越深越有把握
      const G = 64, off = document.createElement('canvas'); off.width = off.height = G; const og = off.getContext('2d'), img = og.createImageData(G, G);
      const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
      const c0 = rgb(C.s2), c1 = rgb(C.s1), bg = rgb(C.card);
      const draw = () => {
        const { g, W, H } = setupCanvas(cv); if (!W) return;
        for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
          const p = forward(-1 + 2 * (i + 0.5) / G, 1 - 2 * (j + 0.5) / G), a = Math.min(1, Math.abs(p - 0.5) * 2) * 0.42, c = p > 0.5 ? c1 : c0, o = (j * G + i) * 4;
          img.data[o] = bg[0] + (c[0] - bg[0]) * a; img.data[o + 1] = bg[1] + (c[1] - bg[1]) * a; img.data[o + 2] = bg[2] + (c[2] - bg[2]) * a; img.data[o + 3] = 255;
        }
        og.putImageData(img, 0, 0);
        g.imageSmoothingEnabled = true; g.drawImage(off, 0, 0, W, H);
        g.strokeStyle = 'rgba(236,235,240,.12)'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(W / 2 + 0.5, 0); g.lineTo(W / 2 + 0.5, H); g.moveTo(0, H / 2 + 0.5); g.lineTo(W, H / 2 + 0.5); g.stroke();
        for (const p of pts) {
          const x = (p.x + 1) / 2 * W, y = (1 - p.y) / 2 * H;
          g.fillStyle = C.bg; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill();
          g.fillStyle = p.c ? C.s1 : C.s2; g.beginPath(); g.arc(x, y, 4.2, 0, 7); g.fill();
        }
        drawNet();
      };
      // 網路圖：線的顏色代表權重正負（藍 = 正、橘 = 負），粗細代表大小
      const drawNet = () => {
        const { g, W, H } = setupCanvas(net); if (!W) return;
        g.clearRect(0, 0, W, H);
        const sizes = [2, ...model.map(l => l.b.length)], cols = sizes.length, pad = 18;
        const pos = sizes.map((n, l) => Array.from({ length: n }, (_, k) => [pad + (W - 2 * pad) * l / (cols - 1), H / 2 + (k - (n - 1) / 2) * Math.min(18, (H - 20) / Math.max(1, n - 1))]));
        model.forEach((ly, l) => ly.W.forEach((row, j) => row.forEach((w, k) => {
          g.strokeStyle = w > 0 ? C.s1 : C.s2; g.globalAlpha = Math.min(1, 0.25 + Math.abs(w) / 3); g.lineWidth = Math.min(4, 0.5 + Math.abs(w) * 1.2);
          g.beginPath(); g.moveTo(...pos[l][k]); g.lineTo(...pos[l + 1][j]); g.stroke();
        })));
        g.globalAlpha = 1;
        pos.forEach((col, l) => col.forEach(([x, y]) => { g.fillStyle = C.bg; g.beginPath(); g.arc(x, y, 5.5, 0, 7); g.fill(); g.strokeStyle = l === 0 || l === cols - 1 ? C.ink : C.mute; g.lineWidth = 1.5; g.stroke(); }));
        g.fillStyle = C.mute; g.font = FONT; g.textAlign = 'center'; g.textBaseline = 'top';
        g.fillText('輸入 x, y', pos[0][0][0] + 10, H - 14); g.fillText('輸出', pos[cols - 1][0][0] - 6, H - 14);
      };
      const loop = () => {
        raf = 0;
        if (!running) return;
        if (!shown(cv)) { raf = requestAnimationFrame(loop); return; }   // 分頁沒打開時不浪費運算
        const t0 = performance.now();
        do step(); while (performance.now() - t0 < 12);
        draw(); stats();
        raf = requestAnimationFrame(loop);
      };
      const setRun = on => { running = on; if (running && !raf) raf = requestAnimationFrame(loop); if (!running) { evalAll(); draw(); } stats(); };
      const load = k => { pts = gen[k](); build(); evalAll(); draw(); stats(); document.querySelectorAll('[data-nn-set]').forEach(b => b.setAttribute('aria-pressed', b.dataset.nnSet === k)); };
      const sync = () => { $('nn-layers-v').textContent = ctl.layers.value + ' 層'; $('nn-width-v').textContent = ctl.width.value + ' 個'; };
      document.querySelectorAll('[data-nn-set]').forEach(b => b.addEventListener('click', () => load(b.dataset.nnSet)));
      $('nn-clear').addEventListener('click', () => { pts = []; build(); evalAll(); draw(); stats(); document.querySelectorAll('[data-nn-set]').forEach(b => b.setAttribute('aria-pressed', false)); });
      $('nn-run').addEventListener('click', () => setRun(!running));
      $('nn-reset').addEventListener('click', () => { build(); evalAll(); draw(); stats(); });
      [ctl.layers, ctl.width].forEach(e => e.addEventListener('input', () => { sync(); build(); evalAll(); draw(); stats(); }));
      document.querySelectorAll('input[name="nn-cls"]').forEach(r => r.addEventListener('change', () => { if (r.checked) cls = +r.value; }));
      const add = (e, c) => { const r = cv.getBoundingClientRect(); pts.push({ x: (e.clientX - r.left) / r.width * 2 - 1, y: 1 - (e.clientY - r.top) / r.height * 2, c }); evalAll(); draw(); stats(); };
      cv.addEventListener('click', e => add(e, e.shiftKey ? 1 - cls : cls));
      cv.addEventListener('contextmenu', e => { e.preventDefault(); add(e, 1 - cls); });
      new ResizeObserver(() => { if (model) draw(); }).observe(cv);
      // 第一次看到這個分頁才開始訓練
      sync(); build(); evalAll(); draw(); stats();   // 一開始是空的，讓使用者自己點或選範例
      new IntersectionObserver(es => { if (!started && es.some(x => x.isIntersecting) && shown(cv)) { started = true; setRun(!reduce); } }).observe(cv);
      $('t-nn').addEventListener('click', () => { if (!started) { started = true; setRun(!reduce); } else draw(); });
    }
  }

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
        H.redraw(); drawHist();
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
