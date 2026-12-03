// 保齡球 2D 物理模擬（俯視）。單位：公尺、秒。
// x：沿球道方向，0 = 犯規線，18.29 = 1 號瓶；y：橫向，正 = 投球者右手邊。
(function (root) {
  const LANE_HALF = 0.527, BOARD = 1.054 / 39;
  const HEAD_X = 18.29, DECK_START = 18.0, PIT_X = 19.45, WALL = 0.62;
  // 三層聖誕樹油圖：重油區（完全打滑）、薄油區（一點摩擦）、乾區（完整摩擦）
  // 邊界都是 x = L − s|y|：中線最長，往兩側越短
  const HEAVY_L = 11.0, HEAVY_S = 8.0, LIGHT_L = 13.4, LIGHT_S = 6.0, KAPPA = 0.35;
  const OIL_C = LIGHT_L, OIL_S = LIGHT_S, OIL_END = LIGHT_L;
  // 摩擦係數 μ(x, y)：0（重油）、KAPPA（薄油）、1（乾）
  const mu = (x, y, d) => x < HEAVY_L + d - HEAVY_S * Math.abs(y) ? 0 : x < LIGHT_L + d - LIGHT_S * Math.abs(y) ? KAPPA : 1;
  const BR = 0.109, BM = 7.0;        // 球半徑、質量
  const PR = 0.06, PM = 1.55;        // 瓶半徑、質量
  const ROW = 0.264, COL = 0.1525;
  const PIN0 = [[0, 0], [1, -1], [1, 1], [2, -2], [2, 0], [2, 2], [3, -3], [3, -1], [3, 1], [3, 3]]
    .map(([r, c]) => ({ x: HEAD_X + r * ROW, y: c * COL }));

  const randn = () => { let u = 0; while (!u) u = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random()); };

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
    const pins = PIN0.map((p, k) => ({ x: p.x + n * 0.004 * randn(), y: p.y + n * 0.004 * randn(), vx: 0, vy: 0, gone: !standing[k] }));
    const eBP = 0.75 + n * 0.03 * randn(), ePP = 0.8 + n * 0.03 * randn();
    const dt = 0.0004, every = Math.round(1 / 60 / dt);
    const frames = [];
    let t = 0, i = 0, quiet = 0;
    const push = () => frames.push({ b: [ball.x, ball.y], p: pins.map(p => p.gone ? null : [p.x, p.y]) });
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
    const down = pins.map((p, k) => !standing[k] || p.gone || Math.hypot(p.x - PIN0[k].x, p.y - PIN0[k].y) > 0.04);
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

  root.Bowling = { simulate, mu, PIN0, LANE_HALF, BOARD, HEAD_X, DECK_START, PIT_X, OIL_END, OIL_C, OIL_S, HEAVY_L, HEAVY_S, LIGHT_L, LIGHT_S, KAPPA, BR, PR, WALL };
})(typeof window !== 'undefined' ? window : globalThis);
