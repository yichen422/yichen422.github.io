// 首頁小遊戲：保齡球曲球模擬、哪條是真股價
{
  const C = {
    ink: '#ecebf0', mute: '#9a99a6', line: '#24252d', card: '#15161c', bg: '#0e0f13',
    blue: '#8fb4ff', warm: '#f2b880', red: '#ff8a80', green: '#7fd6a4',
    wood: '#3a2a19', wood2: '#46331e', oil: 'rgba(143,180,255,.07)', gutter: '#111217', deck: '#4d3921'
  };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = id => document.getElementById(id);
  // 只有尺寸改變時才重新配置畫布：iOS Safari 對畫布記憶體很敏感，每一格都重設尺寸可能讓畫布失效
  const setupCanvas = cv => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), W = cv.clientWidth, H = cv.clientHeight;
    const pw = Math.round(W * dpr), ph = Math.round(H * dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    const g = cv._g || (cv._g = cv.getContext('2d'));
    if (!g) return { g: null, W: 0, H: 0 };
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { g, W, H };
  };

  /* ---------- 排行榜後端（Google 試算表 + Apps Script） ---------- */
  const API = window.SCORE_API || '';
  const LB = {
    on: !!API,
    data: null,
    listeners: [],
    async get() {
      if (!API) return null;
      try { const j = await (await fetch(API)).json(); if (j.ok) this.set(j.data); return j; } catch (e) { console.error(e); return null; }
    },
    // 同一個瀏覽器的請求排隊一個一個送，失敗（例如伺服器忙碌）自動再試一次
    q: Promise.resolve(),
    post(d) {
      const run = async () => {
        if (!API) return { ok: false, error: '排行榜尚未啟用' };
        for (let t = 0; t < 2; t++) {
          try {
            const j = await (await fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(d) })).json();
            if (j.ok) { this.set(j.data); return j; }
            if (t === 1 || !/忙碌|鎖定|Lock|lock|timed out/.test(j.error || '')) return j;
          } catch (e) { console.error(e); if (t === 1) return { ok: false, error: '連線失敗，請稍後再試' }; }
          await new Promise(r => setTimeout(r, 1500));
        }
      };
      const p = this.q.then(run, run);
      this.q = p.catch(() => {});
      return p;
    },
    set(d) { this.data = d; this.listeners.forEach(f => f(d)); }
  };
  const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // 暱稱表單：按下「計入排行榜」才出現，送出後呼叫 onSubmit(name)
  const nameForm = (box, label, onSubmit) => {
    box.innerHTML = `<button type="button" class="btn pri lb-open">${esc(label)}</button>`;
    box.hidden = false;
    box.querySelector('.lb-open').addEventListener('click', () => {
      box.innerHTML = `<form class="lb-form"><label>暱稱 <input maxlength="12" required autocomplete="nickname" placeholder="最多 12 個字"></label><button class="btn pri" type="submit">送出</button><button class="btn" type="button" data-x>取消</button><span class="small lb-msg">暱稱和成績會公開顯示在排行榜上；同一個暱稱只保留最好的成績</span></form>`;
      const f = box.querySelector('form'), inp = f.querySelector('input'), msg = f.querySelector('.lb-msg');
      inp.focus();
      f.querySelector('[data-x]').addEventListener('click', () => nameForm(box, label, onSubmit));
      f.addEventListener('submit', async e => {
        e.preventDefault();
        const name = inp.value.trim(); if (!name) return;
        f.querySelectorAll('button,input').forEach(x => x.disabled = true); msg.textContent = '送出中⋯⋯';
        const j = await onSubmit(name);
        if (j && j.ok) {
          const t = j.result === 'kept' ? `「${name}」原本的成績（${j.old}）比較好，排行榜保留原本的成績。`
            : j.result === 'better' ? `已更新「${name}」的成績，比原本的 ${j.old} 更好！`
            : '已計入排行榜，謝謝！';
          box.innerHTML = `<span class="small">${esc(t)}</span>`;
        }
        else { msg.textContent = (j && j.error) || '送出失敗'; f.querySelectorAll('button,input').forEach(x => x.disabled = false); }
      });
    });
  };
  const lbTable = (rows, head, row, empty) => rows && rows.length
    ? `<table class="lb"><thead><tr>${head}</tr></thead><tbody>${rows.map(row).join('')}</tbody></table>`
    : `<p class="small">${empty}</p>`;

  /* ---------- 分頁 ---------- */
  const tabs = [...document.querySelectorAll('.tabs [role=tab]')];
  const tabBox = document.querySelector('.tabs'), hint = $('lab-hint'), more = $('lab-more'), moreList = $('lab-more-list');
  // 實驗最下面列出其他實驗，看完一個可以直接換下一個
  const fillMore = id => {
    moreList.innerHTML = '';
    tabs.filter(t => t.getAttribute('aria-controls') !== id).forEach(t => {
      const b = document.createElement('button'); b.type = 'button';
      ['ic', 'tt', 'ds'].forEach(c => { const e = t.querySelector('.' + c); if (e) b.appendChild(e.cloneNode(true)); });
      b.addEventListener('click', () => { t.click(); $('play').scrollIntoView(); t.focus({ preventScroll: true }); });
      moreList.appendChild(b);
    });
  };
  const show = id => {
    tabBox.classList.remove('cards');   // 選了之後，卡片縮成一排小按鈕
    tabs.forEach(t => {
      const on = t.getAttribute('aria-controls') === id;
      t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
      $(t.getAttribute('aria-controls')).hidden = !on;
    });
    hint.hidden = more.hidden = false; fillMore(id);
    window.dispatchEvent(new Event('resize'));
  };
  // 回到一開始的六張大卡片
  $('lab-all').addEventListener('click', () => {
    tabBox.classList.add('cards');
    tabs.forEach((t, i) => { t.setAttribute('aria-selected', false); t.tabIndex = i ? -1 : 0; $(t.getAttribute('aria-controls')).hidden = true; });
    hint.hidden = more.hidden = true; tabs[0].focus();
  });
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => show(t.getAttribute('aria-controls')));
    t.addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      n.focus(); n.click();
    });
  });

  /* ---------- 1. 保齡球 ---------- */
  {
    const B = window.Bowling, cv = $('lane');
    const ctl = { board: $('b-board'), angle: $('b-angle'), speed: $('b-speed'), spin: $('b-spin') };
    const outs = { board: $('b-board-v'), angle: $('b-angle-v'), speed: $('b-speed-v'), spin: $('b-spin-v') };
    const fmt = {
      board: v => `第 ${v} 板`,
      angle: v => (v > 0 ? `往右 ${v}°` : v < 0 ? `往左 ${-v}°` : '正前方'),
      speed: v => `${v} km/h`,
      spin: v => (v == 0 ? '直球' : `${v}`)
    };
    const val = () => ({ board: +ctl.board.value, angle: +ctl.angle.value, speed: +ctl.speed.value, spin: +ctl.spin.value });
    // 左手：把整個球道左右鏡射。物理一律用右手座標算，再把結果翻回來。
    let lefty = false;
    const MIR = [0, 2, 1, 5, 4, 3, 9, 8, 7, 6];   // 左右對稱的球瓶編號（2↔3、4↔6、7↔10、8↔9）
    const startY = v => (lefty ? -1 : 1) * (B.LANE_HALF - v.board * B.BOARD);
    const simulate = (v, st) => {
      if (!lefty) return B.simulate(v, st);
      const s = B.simulate({ ...v, angle: -v.angle }, MIR.map(k => st[k]));
      return { ...s,
        frames: s.frames.map(f => ({ b: [f.b[0], -f.b[1]], p: MIR.map(k => f.p[k] && [f.p[k][0], -f.p[k][1], f.p[k][2]]) })),
        down: MIR.map(k => s.down[k]),
        yAtHead: s.yAtHead == null ? s.yAtHead : -s.yAtHead,
        real: { ...s.real, angle: -s.real.angle } };
    };
    const sync = () => { for (const k in ctl) outs[k].textContent = fmt[k](ctl[k].value); if (!anim) draw(null, 0); };
    let shot = null, anim = 0, frame = 0, pending = null, rollId = 0, standing = Array(10).fill(true), rolls = [], splits = [], fi = 0, ri = 0, over = false, rackNew = true;   // rackNew：這一球是不是打在剛排好的整組瓶上

    // 兩個視角：左邊是整條球道（比例固定，橫向放大），右邊是球瓶區放大圖（等比例）
    const DX0 = 17.85, DX1 = B.PIT_X + 0.2;
    const views = (W, H) => {
      const pad = 8, gap = 14, laneH = H - 28, cy = H / 2 + 6;
      let s2 = laneH / (2 * B.WALL);
      let bw = (DX1 - DX0) * s2;
      if (bw > W * 0.34) { s2 = W * 0.34 / (DX1 - DX0); bw = W * 0.34; }
      const aw = W - 2 * pad - gap - bw, sx = aw / DX1, sy = Math.min(laneH / (2 * B.WALL), sx * 3.5);
      const L = { X: x => pad + x * sx, Y: y => cy + y * sy, sx, sy, x0: pad, w: aw };
      const left2 = pad + aw + gap;
      const Z = { X: x => left2 + (x - DX0) * s2, Y: y => cy + y * s2, sx: s2, sy: s2, x0: left2, w: bw };
      return { L, Z, cy, laneH };
    };
    const paintLane = (g, V, full) => {
      const { X, Y, sy } = V;
      const x0 = full ? 0 : DX0;
      g.fillStyle = C.gutter; g.fillRect(X(x0), Y(-B.LANE_HALF - 0.11), X(Math.max(x0, B.DECK_START)) - X(x0), (2 * B.LANE_HALF + 0.22) * sy);
      g.fillStyle = C.deck; g.fillRect(X(B.DECK_START), Y(-B.WALL), X(B.PIT_X) - X(B.DECK_START), 2 * B.WALL * sy);
      g.fillStyle = C.wood; g.fillRect(X(x0), Y(-B.LANE_HALF), X(B.DECK_START) - X(x0), 2 * B.LANE_HALF * sy);
      g.fillStyle = C.wood2;
      for (let k = 0; k < 39; k += 2) g.fillRect(X(x0), Y(-B.LANE_HALF + k * B.BOARD), X(B.DECK_START) - X(x0), B.BOARD * sy);
      if (full) {   // 油圖熱度：每一板、每一段的油量（越藍越多油）
        for (let k = 1; k <= 39; k++) {
          const d = Math.min(k, 40 - k), y1 = B.LANE_HALF - (k - 1) * B.BOARD;
          for (let i = 0; i < B.CUTS.length - 1; i++) {
            const o = B.OIL[Math.min(d, 20)][i];
            g.fillStyle = `rgba(143,180,255,${Math.min(0.55, o * 1.1).toFixed(3)})`;
            g.fillRect(X(B.CUTS[i] * B.FT), Y(y1 - B.BOARD), X(B.CUTS[i + 1] * B.FT) - X(B.CUTS[i] * B.FT) + 0.5, B.BOARD * sy + 0.5);
          }
        }
        g.setLineDash([3, 4]); g.strokeStyle = 'rgba(143,180,255,.6)';
        g.beginPath(); g.moveTo(X(B.OIL_C), Y(-B.LANE_HALF)); g.lineTo(X(B.OIL_C), Y(B.LANE_HALF)); g.stroke(); g.setLineDash([]);
      }
      g.fillStyle = '#000'; g.fillRect(X(B.PIT_X), Y(-B.WALL), X(DX1) - X(B.PIT_X), 2 * B.WALL * sy);
    };
    const paintPins = (g, V, cur, minR) => {
      const pr = Math.max(minR, B.PR * V.sx);
      B.PIN0.forEach((p0, k) => {
        if (!cur && !standing[k]) return;
        const p = cur ? cur.p[k] : [p0.x, p0.y];
        if (!p) return;
        const moved = cur && (p[2] || Math.hypot(p[0] - p0.x, p[1] - p0.y) > 0.04);
        g.globalAlpha = moved ? 0.45 : 1;
        g.fillStyle = '#f4f1ea'; g.beginPath(); g.ellipse(V.X(p[0]), V.Y(p[1]), pr, Math.max(minR, B.PR * V.sy), 0, 0, 7); g.fill();
        if (pr > 4) { g.strokeStyle = '#d0453a'; g.lineWidth = Math.max(1, pr * 0.28); g.beginPath(); g.arc(V.X(p[0]), V.Y(p[1]), pr * 0.55, 0, 7); g.stroke(); }
        g.globalAlpha = 1; g.lineWidth = 1;
      });
    };
    const paintBall = (g, V, b, minR) => {
      const rx = Math.max(minR, B.BR * V.sx), ry = Math.max(minR, B.BR * V.sy), x = V.X(b[0]), y = V.Y(b[1]);
      g.fillStyle = C.blue; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill();
      if (rx > 6) { g.fillStyle = C.bg; [[-0.3, -0.3], [0.15, -0.42], [-0.02, 0.05]].forEach(([a, c]) => { g.beginPath(); g.arc(x + a * rx, y + c * ry, rx * 0.15, 0, 7); g.fill(); }); }
    };
    const paintPath = (g, V, f, upto, from) => {
      g.strokeStyle = 'rgba(143,180,255,.55)'; g.lineWidth = 2; g.beginPath(); let on = false;
      for (let k = 0; k <= upto; k++) { const [bx, by] = f[k].b; if (bx < from) continue; on ? g.lineTo(V.X(bx), V.Y(by)) : g.moveTo(V.X(bx), V.Y(by)); on = true; }
      g.stroke(); g.lineWidth = 1;
    };
    const draw = (f, upto) => {
      const { g, W, H } = setupCanvas(cv);
      if (!W) return;
      const { L, Z } = views(W, H);
      g.clearRect(0, 0, W, H);
      const v = val(), cur = f ? f[upto] : null, b = cur ? cur.b : [0, startY(v)];
      // 整條球道
      paintLane(g, L, true);
      g.strokeStyle = C.red; g.lineWidth = 2; g.beginPath(); g.moveTo(L.X(0), L.Y(-B.LANE_HALF)); g.lineTo(L.X(0), L.Y(B.LANE_HALF)); g.stroke(); g.lineWidth = 1;
      g.fillStyle = 'rgba(236,235,240,.55)';
      for (let k = 5; k <= 35; k += 5) { const yy = L.Y(B.LANE_HALF - k * B.BOARD), xx = L.X(4.57); g.beginPath(); g.moveTo(xx + 5, yy); g.lineTo(xx - 3, yy - 3); g.lineTo(xx - 3, yy + 3); g.fill(); }

      g.fillStyle = C.mute; g.font = '11px Inter, "Noto Sans TC", sans-serif'; g.textAlign = 'left';
      const ty = L.Y(-B.WALL) - 6;
      if (L.w > 300) {
        g.fillText('油圖：Kegel Easy Street V2（39 呎，12:1）', L.X(0.3), ty);
        g.fillText('乾區', L.X(B.OIL_C) + 4, ty);
      }

      g.textAlign = 'center'; g.fillText('球瓶區放大', Z.X((DX0 + DX1) / 2), Z.Y(-B.WALL) - 5); g.textAlign = 'left';
      // 放大框位置提示
      g.strokeStyle = 'rgba(236,235,240,.25)'; g.strokeRect(L.X(DX0), L.Y(-B.WALL), L.X(DX1) - L.X(DX0), 2 * B.WALL * L.sy);
      if (!f) {
        const y0 = b[1], th = v.angle * Math.PI / 180;
        g.setLineDash([2, 5]); g.strokeStyle = 'rgba(143,180,255,.55)';
        g.beginPath(); g.moveTo(L.X(0), L.Y(y0)); g.lineTo(L.X(7), L.Y(y0 + 7 * Math.tan(th))); g.stroke(); g.setLineDash([]);
      } else paintPath(g, L, f, upto, 0);
      paintPins(g, L, cur, 1.6);
      if (b[0] <= DX1) paintBall(g, L, b, 3.5);
      // 放大圖
      g.save(); g.beginPath(); g.rect(Z.x0, Z.Y(-B.WALL), Z.w, 2 * B.WALL * Z.sy); g.clip();
      paintLane(g, Z, false);
      if (f) paintPath(g, Z, f, upto, DX0 - 0.5);
      paintPins(g, Z, cur, 3);
      if (b[0] > DX0 - 0.3) paintBall(g, Z, b, 4);
      g.restore();
      g.strokeStyle = 'rgba(236,235,240,.25)'; g.strokeRect(Z.x0, Z.Y(-B.WALL), Z.w, 2 * B.WALL * Z.sy);
    };
    // ---- 計分：一局 10 格 ----
    const frameStart = [];               // 每一格第一球在 rolls 裡的位置
    const frameRolls = () => {          // 把 rolls 切成每一格
      const out = []; let i = 0;
      for (let f = 0; f < 10; f++) {
        frameStart[f] = i;
        if (f < 9) {
          if (rolls[i] === 10) { out.push([10]); i += 1; }
          else { out.push(rolls.slice(i, i + 2)); i += 2; }
        } else out.push(rolls.slice(i, i + 3));
      }
      return out;
    };
    const scores = () => {              // 每格的累計分數（還不能算的回傳 null）
      const res = []; let i = 0, tot = 0;
      for (let f = 0; f < 10; f++) {
        const r0 = rolls[i], r1 = rolls[i + 1], r2 = rolls[i + 2];
        if (r0 === undefined) { res.push(null); continue; }
        if (f === 9) {
          const need = (r0 === 10 || r0 + (r1 ?? 0) === 10) ? 3 : 2;
          if (rolls.length - i < need) { res.push(null); continue; }
          tot += r0 + r1 + (need === 3 ? r2 : 0); res.push(tot); continue;
        }
        if (r0 === 10) { if (r2 === undefined) { res.push(null); i += 1; continue; } tot += 10 + r1 + r2; i += 1; }
        else { if (r1 === undefined) { res.push(null); i += 2; continue; }
          if (r0 + r1 === 10) { if (r2 === undefined) { res.push(null); i += 2; continue; } tot += 10 + r2; }
          else tot += r0 + r1; i += 2; }
        res.push(tot);
      }
      return res;
    };
    const marks = (fr, f) => {          // 計分板上每一球的符號
      const m = [];
      for (let k = 0; k < fr.length; k++) {
        const v = fr[k];
        if (f < 9) {
          if (k === 0 && v === 10) { m.push('X', ''); break; }
          if (k === 1 && fr[0] + v === 10) { m.push('/'); continue; }
        } else {
          const prev = fr[k - 1], pprev = fr[k - 2];
          const fresh = k === 0 || prev === 10 || (k === 2 && pprev !== 10 && pprev + prev === 10) || (k === 2 && pprev === 10 && prev === 10);
          if (v === 10 && fresh) { m.push('X'); continue; }
          if (k > 0 && !fresh && prev + v === 10) { m.push('/'); continue; }
        }
        const txt = v === 0 ? '–' : String(v);
        m.push(splits[frameStart[f] + k] ? `<b class="sp">S</b>${txt}` : txt);
      }
      return m;
    };
    const board = () => {
      const fr = frameRolls(), sc = scores();
      let html = '<table class="score"><thead><tr>';
      for (let f = 0; f < 10; f++) html += `<th class="${f === fi && !over ? 'cur' : ''}">${f + 1}</th>`;
      html += '<th>總分</th></tr></thead><tbody><tr>';
      for (let f = 0; f < 10; f++) {
        const m = marks(fr[f], f), n = f === 9 ? 3 : 2;
        html += `<td class="${f === fi && !over ? 'cur' : ''}"><div class="balls b${n}">` + Array.from({ length: n }, (_, k) => `<span>${m[k] ?? ''}</span>`).join('') + `</div><div class="tot">${sc[f] ?? ''}</div></td>`;
      }
      const last = sc.filter(v => v !== null).pop();
      html += `<td class="grand">${last ?? 0}</td></tr></tbody></table>`;
      $('b-board-tbl').innerHTML = html;
      $('b-turn').textContent = over ? `一局結束，總分 ${last}` : `第 ${fi + 1} 格・第 ${ri + 1} 球` + (standing.every(Boolean) ? '' : `（補中：剩 ${standing.map((s, k) => s ? k + 1 : null).filter(Boolean).join('、')} 號瓶）`);
    };
    // 技術瓶（split）：1 號瓶倒了、剩下至少兩支，而且剩下的瓶子彼此不相連
    // 相連：同一排相鄰、前後排斜對角相鄰，或正前正後（例如 2-8、1-5）
    const PIN_RC = [[0, 0], [1, -1], [1, 1], [2, -2], [2, 0], [2, 2], [3, -3], [3, -1], [3, 1], [3, 3]];
    const isSplit = left => {
      if (left.length < 2 || left.includes(1)) return false;
      const near = (a, b) => { const [r1, c1] = PIN_RC[a - 1], [r2, c2] = PIN_RC[b - 1], dr = Math.abs(r1 - r2), dc = Math.abs(c1 - c2);
        return (dr === 0 && dc === 2) || (dr === 1 && dc === 1) || (dr === 2 && dc === 0); };
      const seen = new Set([left[0]]), st = [left[0]];
      while (st.length) { const p = st.pop(); for (const q of left) if (!seen.has(q) && near(p, q)) { seen.add(q); st.push(q); } }
      return seen.size < left.length;
    };
    const advance = r => {
      const n = r.knocked; rolls.push(n);
      const fresh = rackNew, left = r.down.map((d, k) => d ? null : k + 1).filter(Boolean);
      splits.push(fresh && isSplit(left));
      rackNew = false;
      standing = standing.map((s, k) => s && !r.down[k]);
      const reset = () => { standing = Array(10).fill(true); rackNew = true; };
      if (fi < 9) {
        if (ri === 0 && n === 10) { fi++; ri = 0; reset(); }
        else if (ri === 0) ri = 1;
        else { fi++; ri = 0; reset(); }
      } else {
        const fr = rolls.slice(rolls.length - ri - 1);
        if (ri === 0) { ri = 1; if (n === 10) reset(); }
        else if (ri === 1) {
          if (fr[0] === 10 || fr[0] + fr[1] === 10) { ri = 2; if (standing.every(s => !s)) reset(); }
          else over = true;
        } else over = true;
      }
      if (over) {
        const tot = scores()[9];
        let best = 0; try { best = +localStorage.getItem('bowl-best') || 0; if (tot > best) localStorage.setItem('bowl-best', tot); } catch (e) {}
        $('b-best').textContent = `最高分 ${Math.max(best, tot)}`;
        $('b-roll').disabled = true;
        if (LB.on) {
          const myRolls = rolls.slice(), mySplits = splits.slice();
          nameForm($('b-submit'), '將此分數計入排行榜', name => LB.post({ action: 'bowl', name, rolls: myRolls, splits: mySplits }));
        }
      }
    };
    const result = r => {
      try { showResult(r); } catch (e) { console.error(e); }
      try { advance(r); board(); } catch (e) { console.error(e); }
      afterRoll();
    };
    const showResult = r => {
      const el = $('b-result');
      const left = r.down.map((d, k) => d ? null : k + 1).filter(Boolean);
      const first = rackNew;
      if (r.gutter && r.knocked === 0) el.textContent = '洗溝了⋯⋯';
      else if (left.length === 0) el.textContent = first ? '全倒！STRIKE 🎳' : '補中！SPARE';
      else if (first && left.length === 2 && left.includes(7) && left.includes(10)) el.textContent = '7–10 技術瓶（大開花），最難補的那種';
      else if (first && isSplit(left)) el.textContent = `技術瓶！剩 ${left.join('、')} 號瓶`;
      else el.textContent = `打倒 ${r.knocked} 支，剩 ${left.join('、')} 號瓶`;
      const R = r.real, a = Math.round(R.angle * 100) / 100;
      $('b-real').textContent = `這一球實際出手：第 ${R.board.toFixed(1)} 板、${a > 0 ? '往右 ' + a : a < 0 ? '往左 ' + (-a) : '正前方 0'}°、${R.speed.toFixed(1)} km/h、旋轉 ${R.spin.toFixed(1)}`;
    };
    const afterRoll = () => {
      pending = null;
      setTimeout(() => { if (!anim) { shot = null; try { draw(null, 0); } catch (e) { console.error(e); } } if (!over) $('b-roll').disabled = false; }, reduce ? 0 : 1100);
    };
    const roll = () => {
      if (anim || over) return;
      $('b-roll').disabled = true;
      shot = simulate(val(), standing);
      $('b-result').textContent = '　'; $('b-real').textContent = '　';
      if (reduce) { draw(shot.frames, shot.frames.length - 1); result(shot); return; }
      // 依經過的時間決定畫哪一格；另外設一個保險計時器，萬一動畫被瀏覽器暫停也一定會結算
      const F = shot.frames, t0 = performance.now(), cur = shot, id = ++rollId;
      let done = false;
      const finish = () => {
        if (done || id !== rollId) return; done = true;
        if (anim) cancelAnimationFrame(anim); anim = 0;
        clearTimeout(guard);
        try { draw(F, F.length - 1); } catch (e) { console.error(e); }
        result(cur);
      };
      const tick = now => {
        if (done) return;
        frame = Math.min(Math.floor((now - t0) / (1000 / 60)), F.length - 1);
        try { draw(F, frame); } catch (e) { console.error(e); }
        if (frame < F.length - 1) anim = requestAnimationFrame(tick); else finish();
      };
      const guard = setTimeout(finish, F.length * (1000 / 60) + 1500);
      pending = finish;
      anim = requestAnimationFrame(tick);
    };
    const newGame = () => {
      if (anim) { cancelAnimationFrame(anim); anim = 0; }
      pending = null;
      rollId++; rolls = []; splits = []; fi = 0; ri = 0; over = false; rackNew = true; standing = Array(10).fill(true); shot = null;
      $('b-roll').disabled = false; $('b-result').textContent = '　'; $('b-real').textContent = '　';
      $('b-submit').hidden = true; $('b-submit').innerHTML = '';
      board(); draw(null, 0);
    };
    // 保齡球排行榜（前 10 名，含每一格的分數）
    LB.listeners.push(d => {
      if (d.bowl && d.bowl.length) $('st-bowl').textContent = `目前最高 ${d.bowl[0].total} 分，挑戰看看`;
      const fr = f => { const [m, c] = String(f).split('｜'); return `<td><span class="lm">${esc(m || '').replace(/S/g, '<b class="sp">S</b>')}</span><span class="lc">${esc(c || '')}</span></td>`; };
      $('b-lb').innerHTML = lbTable(d.bowl,
        '<th>名次</th><th>暱稱</th>' + Array.from({ length: 10 }, (_, i) => `<th>${i + 1}</th>`).join('') + '<th>總分</th>',
        (r, i) => `<tr><td class="rk">${i + 1}</td><td class="nm">${esc(r.name)}</td>${r.frames.map(fr).join('')}<td class="tt">${esc(r.total)}</td></tr>`,
        '還沒有人登上排行榜，打完一局來當第一個吧！');
    });
    $('b-new').addEventListener('click', newGame);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && pending) pending(); });
    try { const best = +localStorage.getItem('bowl-best'); if (best) $('b-best').textContent = `最高分 ${best}`; } catch (e) {}
    // 動畫進行中調整拉桿：只更新數值，不打斷這一球
    for (const k in ctl) ctl[k].addEventListener('input', () => { if (!anim) shot = null; sync(); });
    $('b-roll').addEventListener('click', roll);
    $('b-preset').addEventListener('click', () => {
      ctl.board.value = 21; ctl.angle.value = lefty ? -1.5 : 1.5; ctl.speed.value = 29; ctl.spin.value = 5; if (!anim) shot = null; sync();
    });
    document.querySelectorAll('input[name="b-hand"]').forEach(r => r.addEventListener('change', () => {
      const was = lefty; lefty = r.value === 'L' && r.checked ? true : r.value === 'R' && r.checked ? false : lefty;
      if (was !== lefty) ctl.angle.value = -ctl.angle.value;   // 換手時把角度一起鏡射，保持同樣的打法
      $('b-board-l').textContent = lefty ? '站位（由左數）' : '站位（由右數）';
      if (!anim) shot = null; sync();
    }));
    new ResizeObserver(() => { if (!anim) shot ? draw(shot.frames, shot.frames.length - 1) : draw(null, 0); }).observe(cv);
    sync(); board();
  }

  /* ---------- 2. 哪條是真股價 ---------- */
  {
    const W8 = window.TAIEX_WINDOWS;
    let round = null, right = 0, total = 0, order = [];
    const randn = () => { let u = 0; while (!u) u = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random()); };
    const fake = p => {
      const r = []; for (let i = 1; i < p.length; i++) r.push(Math.log(p[i] / p[i - 1]));
      const mu = r.reduce((a, b) => a + b, 0) / r.length;
      const sd = Math.sqrt(r.reduce((a, b) => a + (b - mu) ** 2, 0) / (r.length - 1));
      const out = [100]; for (let i = 1; i < p.length; i++) out.push(out[i - 1] * Math.exp(mu + sd * randn()));
      return out.map(v => Math.round(v * 10) / 10);
    };
    const plot = (cv, p, color) => {
      const { g, W, H } = setupCanvas(cv);
      if (!W) return;
      g.clearRect(0, 0, W, H);
      const lo = Math.min(...p), hi = Math.max(...p), pad = 10, span = hi - lo || 1;
      const top = 20, bot = 18, X = i => pad + (W - 2 * pad - 40) * i / (p.length - 1), Y = v => H - bot - (H - top - bot) * (v - lo) / span;
      g.strokeStyle = C.line; g.setLineDash([3, 4]);
      g.beginPath(); g.moveTo(pad, Y(100)); g.lineTo(W - pad - 40, Y(100)); g.stroke(); g.setLineDash([]);
      g.strokeStyle = color; g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath();
      p.forEach((v, i) => i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v))); g.stroke(); g.lineWidth = 1;
      g.fillStyle = C.mute; g.font = '11px Inter, sans-serif'; g.textAlign = 'right';
      g.fillText(hi.toFixed(1), W - 4, Y(hi) + 4); g.fillText(lo.toFixed(1), W - 4, Y(lo) + 4);
    };
    const next = () => {
      if (!order.length) order = W8.map((_, i) => i).sort(() => Math.random() - 0.5);
      const w = W8[order.pop()];
      const realIsA = Math.random() < 0.5;
      round = { w, realIsA, a: realIsA ? w.p : fake(w.p), b: realIsA ? fake(w.p) : w.p, done: false };
      $('s-a-tag').textContent = 'A'; $('s-b-tag').textContent = 'B';
      $('s-msg').textContent = '哪一條是台股的真實走勢？'; $('s-next').hidden = true;
      $('s-pick-a').disabled = $('s-pick-b').disabled = false;
      draw();
    };
    const draw = () => {
      if (!round) return;
      const rc = round.done ? C.warm : C.blue, fc = round.done ? C.mute : C.blue;
      plot($('s-a'), round.a, round.realIsA ? rc : fc);
      plot($('s-b'), round.b, round.realIsA ? fc : rc);
    };
    let streak = 0, best = 0;
    // 只記「這個瀏覽器是不是第一次回答」，用來累計回答過的人數，不留任何代號
    let counted = false; try { counted = localStorage.getItem('stock-counted') === '1'; } catch (e) {}
    const pick = a => {
      if (!round || round.done) return;
      round.done = true; total++;
      const ok = a === round.realIsA; if (ok) right++;
      const first = !counted; counted = true; try { localStorage.setItem('stock-counted', '1'); } catch (e) {}
      LB.post({ action: 'guess', ok, first });
      if (ok) { streak++; best = Math.max(best, streak); $('s-submit').hidden = true; }
      else {
        const ended = streak; streak = 0;
        if (LB.on && ended >= 1) nameForm($('s-submit'), `將剛剛的連勝（${ended} 次）計入排行榜`, name => LB.post({ action: 'streak', name, streak: ended }));
        else $('s-submit').hidden = true;
      }
      $('s-streak').textContent = `目前連續猜中 ${streak} 次（這次最高 ${best} 次）`;
      const real = `真實：台股加權指數，${round.w.from} 到 ${round.w.to}`, rnd = '假的：電腦用隨機漫步產生';
      $('s-a-tag').textContent = 'A ' + (round.realIsA ? real : rnd);
      $('s-b-tag').textContent = 'B ' + (round.realIsA ? rnd : real);
      $('s-msg').textContent = ok ? '答對了！' : '猜錯了，真的那條是橘色的。';
      $('s-score').textContent = `答對 ${right} / ${total}（${Math.round(100 * right / total)}%）` + (total >= 5 ? (Math.abs(right / total - 0.5) < 0.2 ? '，跟丟銅板差不多' : right / total >= 0.7 ? '，眼力不錯' : '') : '');
      $('s-pick-a').disabled = $('s-pick-b').disabled = true; $('s-next').hidden = false;
      draw();
    };
    $('s-pick-a').addEventListener('click', () => pick(true));
    $('s-pick-b').addEventListener('click', () => pick(false));
    $('s-next').addEventListener('click', next);
    LB.listeners.push(d => {
      const st = d.stock, p = st.total ? Math.round(100 * st.correct / st.total) : 0;
      if (st.players) $('st-stock').textContent = `已有 ${st.players} 人挑戰，平均答對 ${p}%`;
      $('s-global').textContent = `全站累計：${st.players} 人回答過，共 ${st.total} 題，答對 ${st.correct} 題（${p}%）`;
      $('s-lb').innerHTML = lbTable(d.streak, '<th>名次</th><th>暱稱</th><th>連續猜中</th>',
        (r, i) => `<tr><td class="rk">${i + 1}</td><td class="nm">${esc(r.name)}</td><td class="tt">${esc(r.streak)} 次</td></tr>`,
        '還沒有人登記連勝紀錄。');
    });
    new ResizeObserver(draw).observe($('s-a'));
    next();
  }

  /* ---------- 留言板 ---------- */
  {
    const form = $('gb-form'), list = $('gb-list'), msg = $('gb-msg');
    if (form) {
      const when = t => { const d = new Date(t); return isNaN(d) ? '' : `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
      const render = d => {
        const ms = (d && d.msgs) || [];
        list.textContent = '';
        if (!ms.length) { const li = document.createElement('li'); li.innerHTML = '<p class="small">還沒有人留言，來當第一個吧！</p>'; list.append(li); return; }
        ms.forEach(m => {
          const li = document.createElement('li'), who = document.createElement('div'), n = document.createElement('span'), t = document.createElement('time'), p = document.createElement('p');
          who.className = 'who'; n.textContent = m.name; t.textContent = when(m.t); p.textContent = m.text;
          who.append(n, t); li.append(who, p);
          if (m.reply) { const r = document.createElement('div'), h = document.createElement('b'), q = document.createElement('p'); r.className = 'reply'; h.textContent = '奕辰回覆'; q.textContent = m.reply; r.append(h, q); li.append(r); }
          list.append(li);
        });
      };
      LB.listeners.push(render);
      if (!LB.on) { form.hidden = true; list.innerHTML = '<li><p class="small">留言板暫時關閉。</p></li>'; }
      form.addEventListener('submit', async e => {
        e.preventDefault();
        const name = $('gb-name').value.trim(), text = $('gb-text').value.trim();
        if (!name || !text) return;
        if (/https?:|www\./i.test(text)) { msg.textContent = '留言裡不能放網址喔。'; return; }
        form.querySelectorAll('input,textarea,button').forEach(x => x.disabled = true); msg.textContent = '送出中⋯⋯';
        const j = await LB.post({ action: 'msg', name, text });
        form.querySelectorAll('input,textarea,button').forEach(x => x.disabled = false);
        if (j && j.ok) { $('gb-text').value = ''; msg.textContent = '已送出，謝謝你的留言！'; }
        else msg.textContent = (j && j.error) || '送出失敗，請稍後再試';
      });
    }
  }

  if (LB.on) LB.get(); else document.querySelectorAll('.lb-wrap').forEach(e => e.hidden = true);
}
