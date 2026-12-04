// 保齡球 2D 物理模擬（俯視）。單位：公尺、秒。
// x：沿球道方向，0 = 犯規線，18.29 = 1 號瓶；y：橫向，正 = 投球者右手邊。
(function (root) {
  const LANE_HALF = 0.527, BOARD = 1.054 / 39;
  const HEAD_X = 18.29, DECK_START = 18.0, PIT_X = 19.45, WALL = 0.62;
  // 油圖：Kegel「Easy Street V2」（39 呎、比例 12:1）。
  // 依照官方給油資料（每一趟從第幾板到第幾板、幾次給油、機器速度），算出每一板、每一段距離的油量。
  // d = 離球道邊緣第幾板（2L–2R 代表 d ≥ 2 的板子都有上油）
  const FT = 0.3048, PATTERN_FT = 39;
  const LOADS = [
    // 去程（forward）：from, to（呎）, 最外側板 d, 給油次數, 速度（吋/秒）
    [0, 3, 2, 2, 18], [3, 13, 10, 4, 18], [13, 18, 11, 2, 18], [18, 28, 13, 4, 18],
    // 回程（reverse）
    [28, 33, 14, 2, 18], [18, 28, 13, 4, 18], [10, 18, 12, 4, 14], [6, 10, 11, 2, 14]
  ];
  const CUTS = [0, 3, 6, 10, 13, 18, 28, 33, 39];
  // OIL[d][i]：第 d 板在第 i 段（CUTS[i]–CUTS[i+1] 呎）的相對油量（給油次數 ÷ 速度）
  const OIL = Array.from({ length: 21 }, (_, d) => CUTS.slice(0, -1).map((c0, i) => {
    const mid = (c0 + CUTS[i + 1]) / 2;
    let o = 0;
    for (const [f, t, dmin, n, v] of LOADS) if (mid >= f && mid < t && d >= dmin) o += n / v;
    // 刷子把油往後帶（carry-down）：28–39 呎中間板子留一層薄油；外側只有很薄的一層
    if (mid >= 28 && d >= 10) o += 0.03;
    if (d >= 1) o += 0.008;
    return o;
  }));
  const oilAt = (x, y, shift) => {
    const ft = (x - shift) / FT;
    if (ft < 0 || ft >= PATTERN_FT) return 0;
    const k = Math.min(39, Math.max(1, Math.floor((LANE_HALF - y) / BOARD) + 1));   // 板號（由右數 1–39）
    const d = Math.min(k, 40 - k);
    let i = 0; while (ft >= CUTS[i + 1]) i++;
    return OIL[Math.min(d, 20)][i];
  };
  // 摩擦係數 μ：油越多越滑。μ = 1 / (1 + (油量 / 0.05)²)，沒油時 μ = 1
  const OIL0 = 0.05;
  const mu = (x, y, shift) => { const o = oilAt(x, y, shift); return 1 / (1 + (o / OIL0) ** 2); };
  const OIL_C = PATTERN_FT * FT, OIL_S = 0, OIL_END = OIL_C;
  const BR = 0.109, BM = 7.0;        // 球半徑、質量
  const PR = 0.06, PM = 1.55;        // 瓶半徑、質量
  const ROW = 0.264, COL = 0.1525;
  const PIN0 = [[0, 0], [1, -1], [1, 1], [2, -2], [2, 0], [2, 2], [3, -3], [3, -1], [3, 1], [3, 3]]
    .map(([r, c]) => ({ x: HEAD_X + r * ROW, y: c * COL }));

  const randn = () => { let u = 0; while (!u) u = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random()); };

  const FALL_V = 0.35;   // m/s：被撞到超過這個速度，瓶子就會倒
  function simulate(o, standing) {
    standing = standing || PIN0.map(() => true);
    // o: { board (1–39, 由右數), angle (度，正 = 往右), speed (km/h), spin (0–10), noise (預設 true) }
    // noise：出手手感誤差、球道油況、球瓶擺放位置的隨機差異
    const n = o.noise === false ? 0 : 1;
    const real = {
      board: o.board + n * 0.6 * randn(),
      angle: o.angle + n * 0.12 * randn(),
      speed: o.speed + n * 0.5 * randn(),
      spin: Math.max(0, o.spin + n * 0.35 * randn())
    };
    const oilShift = n * 0.35 * randn();   // 整片油圖前後移動
    const y0 = LANE_HALF - real.board * BOARD;
    const v = real.speed / 3.6, th = real.angle * Math.PI / 180;
    const ball = { x: 0, y: y0, vx: v * Math.cos(th), vy: v * Math.sin(th), gutter: false };
    const hook = 0.12 * real.spin;
    const pins = PIN0.map((p, k) => ({ x: p.x + n * 0.004 * randn(), y: p.y + n * 0.004 * randn(), vx: 0, vy: 0, gone: !standing[k], fell: false }));
    const eBP = 0.75 + n * 0.03 * randn(), ePP = 0.8 + n * 0.03 * randn();
    const dt = 0.0004, every = Math.round(1 / 60 / dt);
    const frames = [];
    let t = 0, i = 0, quiet = 0;
    const push = () => frames.push({ b: [ball.x, ball.y], p: pins.map(p => p.gone ? null : [p.x, p.y, p.fell ? 1 : 0]) });
    push();
    while (t < 6) {
      // ball
      if (!ball.gutter && ball.x < HEAD_X + 0.9) ball.vy -= hook * mu(ball.x, ball.y, oilShift) * dt;
      ball.x += ball.vx * dt; ball.y += ball.vy * dt;
      if (!ball.gutter && ball.x > DECK_START && Math.abs(ball.y) > WALL - BR) { ball.y = Math.sign(ball.y) * (WALL - BR); ball.vy = -0.3 * ball.vy; }
      if (!ball.gutter && ball.x < DECK_START && Math.abs(ball.y) > LANE_HALF) {
        ball.gutter = true; ball.vy = 0; ball.y = Math.sign(ball.y) * (LANE_HALF + 0.09);
      }
      // pins
      for (const p of pins) {
        if (p.gone) continue;
        p.x += p.vx * dt; p.y += p.vy * dt;
        const damp = Math.exp(-1.6 * dt); p.vx *= damp; p.vy *= damp;
        if (Math.abs(p.y) > WALL - PR && p.x > DECK_START) { p.y = Math.sign(p.y) * (WALL - PR); p.vy = -0.55 * p.vy; }
        if (p.x > PIT_X || p.x < DECK_START - 0.3 || (p.x < DECK_START && Math.abs(p.y) > LANE_HALF)) p.gone = true;
      }
      // 倒瓶判定：瓶子一旦被撞到明顯的速度或位移就算倒，之後不會再「站回去」
      for (let k = 0; k < 10; k++) { const p = pins[k]; if (!p.gone && !p.fell && (Math.hypot(p.vx, p.vy) > FALL_V || Math.hypot(p.x - PIN0[k].x, p.y - PIN0[k].y) > 0.04)) p.fell = true; }
      // collisions
      if (!ball.gutter) for (const p of pins) if (!p.gone) hit(ball, BR, BM, p, PR, PM, eBP);
      for (let a = 0; a < 10; a++) for (let b = a + 1; b < 10; b++)
        if (!pins[a].gone && !pins[b].gone) hit(pins[a], PR, PM, pins[b], PR, PM, ePP);
      t += dt; i++;
      if (i % every === 0) push();
      const moving = pins.some(p => !p.gone && Math.hypot(p.vx, p.vy) > 0.03);
      if (ball.x > PIT_X + 0.3) { quiet = moving ? 0 : quiet + dt; if (quiet > 0.25) break; }
    }
    push();
    const down = pins.map((p, k) => !standing[k] || p.gone || p.fell);
    const knocked = pins.filter((p, k) => standing[k] && down[k]).length;
    const yAtHead = interpY(frames, HEAD_X);
    return { frames, down, knocked, count: down.filter(Boolean).length, gutter: ball.gutter, yAtHead, real, oilShift };
  }

  function interpY(frames, X) {
    for (let k = 1; k < frames.length; k++) if (frames[k].b[0] >= X) return frames[k].b[1];
    return null;
  }

  function hit(a, ra, ma, b, rb, mb, e) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = ra + rb;
    if (d >= min || d === 0) return;
    const nx = dx / d, ny = dy / d;
    const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    const over = min - d, tot = ma + mb;
    a.x -= nx * over * mb / tot; a.y -= ny * over * mb / tot;
    b.x += nx * over * ma / tot; b.y += ny * over * ma / tot;
    if (rel >= 0) return;
    const j = -(1 + e) * rel / (1 / ma + 1 / mb);
    a.vx -= j * nx / ma; a.vy -= j * ny / ma;
    b.vx += j * nx / mb; b.vy += j * ny / mb;
  }

  root.Bowling = { simulate, mu, oilAt, OIL, CUTS, FT, PATTERN_FT, PIN0, LANE_HALF, BOARD, HEAD_X, DECK_START, PIT_X, OIL_END, OIL_C, OIL_S, BR, PR, WALL };
})(typeof window !== 'undefined' ? window : globalThis);
