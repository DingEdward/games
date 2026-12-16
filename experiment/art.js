// Pixel skyline is rasterized only on resize. Draw the floating weapon on a
// separate transparent layer and stop both animation and painting in combat.
function createShowcase() {
  const sky = Mt('sky'),
    art = Mt('relic'),
    ctx = art.getContext('2d');
  const tau = Math.PI * 2;
  let x, y, w, h, scale, angle;
  function layout() {
    const small = matchMedia('(max-width:850px),(max-height:500px)').matches;
    if (!art.clientWidth) return;
    w = art.width = art.clientWidth;
    h = art.height = art.clientHeight;
    const top = small
      ? h * 0.91
      : h - Mt('forge').offsetHeight - parseFloat(getComputedStyle(Mt('forge')).bottom);
    x = w * (small ? 0.59 : w <= 1060 ? 0.71 : 0.698);
    y = small ? h * 0.555 : top * 0.565;
    const L = Math.min(w * (small ? 0.83 : 0.47), top * 1.34);
    scale = L / 564;
    angle = -Math.asin(Math.min(0.79, (top * (small ? 0.58 : 0.68)) / L));
    const u = Math.max(1, w / 780);
    const W = (sky.width = Math.ceil(w / u)),
      H = (sky.height = Math.ceil(h / u));
    const cx = x / u,
      cy = y / u,
      R = Math.min((top * 0.398) / u, W * (small ? 0.31 : 0.164));
    const c = sky.getContext('2d'),
      rand = Qe(364);
    function rect(color, ...args) {
      c.fillStyle = color;
      c.fillRect(...args);
    }
    function path(color, pts) {
      c.fillStyle = color;
      c.beginPath();
      for (const [a, b] of pts) c.lineTo(a, b);
      c.closePath();
      c.fill();
    }
    function fade(stops, grad) {
      stops.forEach(([p, color]) => grad.addColorStop(p, color));
      rect(grad, 0, 0, W, H);
    }
    fade(
      [
        [0, '#080d24'],
        [0.16, '#272344'],
        [0.33, '#973557'],
        [0.48, '#f46350'],
        [0.61, '#ff9961'],
        [0.86, '#411739'],
        [1, '#0a1128'],
      ],
      c.createLinearGradient(0, 0, 0, H),
    );
    fade(
      [
        [0, '#ffa669'],
        [0.46, '#f64a3482'],
        [1, '#cc223000'],
      ],
      c.createRadialGradient(cx, cy, 0, cx, cy, 2.12 * R),
    );
    for (let i = 0; i < 250; i++) {
      rect(rand() > 0.5 ? '#ffcacd61' : '#f8edff96', ~~(rand() * W), ~~(rand() * H * 0.35), 1, 1);
    }
    for (let i = 0; i < 44; i++) {
      const sx = rand() * W,
        sy = rand() * H * 0.53,
        light = rand() > 0.48;
      for (let j = 0; j < 30; j++) {
        const d = rand() * 95,
          rise = Math.sin((d / 95) * Math.PI) * rand() * 10;
        rect(
          light ? '#ff905320' : '#3615461c',
          ~~(sx + d),
          ~~(sy - rise),
          ~~(rand() * 52) + 12,
          ~~(rand() * 3) + 1,
        );
      }
    }
    const sun = c.createLinearGradient(0, cy - R, 0, cy + R);
    sun.addColorStop(0, '#fff2b0');
    sun.addColorStop(0.46, '#ffb765');
    sun.addColorStop(1, '#ff385f');
    for (let i = -Math.floor(R); i <= R; i++) {
      const span = ~~Math.sqrt(R * R - i * i);
      if (i > -R * 0.2 && (i + 2000) % 10 < 1 + (4 * i) / R) continue;
      rect(sun, ~~(cx - span), ~~(cy + i), span * 2, 1);
    }
    for (let j = 0; j < 4; j++) {
      const color = ['#a83957', '#732747', '#461f40', '#241834'][j];
      let r = 0;
      for (let i = 0; i < W; i++) {
        r = r * 0.94 + (rand() - 0.5) * 4;
        const elev =
          0.055 * Math.sin(i * 0.021 + j * 2) +
          0.024 * Math.cos(0.057 * i + j) +
          0.009 * Math.sin(i * 0.131 + j);
        const line = ~~(H * (0.475 + 0.055 * j + elev) + r);
        rect(color, i, line, 1, H - line);
      }
    }
    function tower(tx, ty, sz, color) {
      const X = (v) => Math.round(tx + v * sz),
        Y = (v) => Math.round(ty + v * sz);
      rect(color, X(-10), Y(8), 20 * sz, H);
      rect(color, X(-0.6), Y(-27), 1.2 * sz, 34 * sz);
      for (let k = 0; k < 4; k++) rect(color, X(-2), Y(-15 + k * 3), 4 * sz, sz);
      for (let k = 0; k < 4; k++) {
        const z = 18 * k,
          b = 22 + k * 4;
        rect(color, X(-b * 0.51), Y(z + 9), b * sz, 18 * sz);
        for (let n = -2; n <= 2; n++) rect('#ff8051', X(n * 3), Y(z + 14), sz, 3 * sz);
        path(
          color,
          [
            [-b, z + 6],
            [-b + 5, z + 8],
            [-b * 0.59, z + 6],
            [0, z - 4],
            [b * 0.59, z + 6],
            [b - 5, z + 8],
            [b, z + 6],
            [b - 4, z + 11],
            [b * 0.4, z + 12],
            [0, z + 13],
            [-b * 0.45, z + 12],
            [-b + 4, z + 11],
          ].map(([a, v]) => [X(a), Y(v)]),
        );
      }
    }
    tower(0.482 * W, 0.38 * H, H / 510, '#32172f');
    tower(0.925 * W, 0.323 * H, H / 430, '#24152c');
    for (let j = 0; j < 3; j++) {
      const col = ['#311836', '#18142d', '#0a0d20'][j];
      for (let i = 0; i < W;) {
        let b = ~~(rand() * 21) + 7,
          t = ~~((0.52 + j * 0.125 + rand() * 0.18) * H);
        rect(col, i, t, b, H);
        rect(col, i + 4, t - 5, ~~(b * 0.55), 6);
        rect(col, i + 5, t - 17, 1, 16);
        if (rand() < 0.55) rect('#ff5851', i + 5, t - 18, 1, 2);
        for (let a = i + 3; a < i + b - 2; a += 4)
          for (let v = t + 3; v < t + H * 0.2; v += 5)
            if (rand() > 0.74) rect(rand() > 0.33 ? '#ff825782' : '#45f6ec88', a, v, 2, 2);
        i += b;
      }
    }
    for (const [px, py, b] of [
      [0.43, 0.33, 3],
      [0.97, 0.17, 4],
      [1.03, 0.25, 5],
    ]) {
      const a = ~~(W * px),
        v = ~~(H * py);
      rect('#090b1b', a, v, b, H);
      for (let j = 0; j < 3; j++) {
        rect('#090b1b', a - 4 * b, v + 5 + j * 12, b * 9, 2);
        for (let k = -1; k <= 1; k += 2) {
          const p = a + k * b * 3;
          rect('#090b1b', p, v + j * 12 + 2, 2, 4);
          c.lineWidth = 0.8;
          c.strokeStyle = '#0a0a1edb';
          c.beginPath();
          c.moveTo(p, v + j * 12 + 4);
          c.quadraticCurveTo(
            p - W * 0.16,
            v + H * (0.39 + j * 0.03),
            p - W * 0.55,
            v + H * (0.49 + k * 0.08),
          );
          c.stroke();
        }
      }
    }
    fade(
      [
        [0, '#04071320'],
        [0.49, '#04071300'],
        [1, '#040713fa'],
      ],
      c.createLinearGradient(0, 0, 0, H),
    );
    if (!small)
      fade(
        [
          [0, '#050817fe'],
          [0.25, '#070918f9'],
          [0.37, '#090918e3'],
          [0.58, '#09081b11'],
          [0.8, '#14091800'],
          [1, '#03061566'],
        ],
        c.createLinearGradient(0, 0, W, 0),
      );
    paint(0);
  }
  function paint(t) {
    const rune = loadout.active,
      color = rune.color,
      plain = rune.id === 'plain',
      star = loadout.star;
    const c = ctx;
    c.clearRect(0, 0, w, h);
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    function shape(fill, P, stroke, width = 1) {
      c.beginPath();
      for (let i = 0; i < P.length; i += 2) c.lineTo(P[i], P[i + 1]);
      if (fill) {
        c.closePath();
        c.fillStyle = fill;
        c.fill();
      }
      if (stroke) {
        c.strokeStyle = stroke;
        c.lineWidth = width;
        c.stroke();
      }
    }
    function halo(r, col) {
      const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, col);
      g.addColorStop(1, col.slice(0, 7) + '00');
      c.fillStyle = g;
      c.fillRect(-r, -r, 2 * r, 2 * r);
    }
    const rnd = Qe(91263);
    for (let i = 0; i < 100; i++) {
      const a = rnd() * 1100 - 550,
        b = 300 - ((rnd() * 670 + t * (10 + rnd() * 20)) % 670);
      c.fillStyle = i % 3 ? '#ffac76' : color;
      c.globalAlpha = 0.6 + 0.38 * Math.sin(i + t * 2);
      c.fillRect(a, b, rnd() * 3 + 1, 2);
    }
    c.globalAlpha = 1;
    c.translate(0, Math.sin(t * 1.65) * 5);
    c.rotate(star ? t * 0.16 - 0.32 : angle + 0.014 * Math.sin(t));
    c.save();
    if (!star) c.scale(1, 0.35);
    halo(star ? 206 : 340, '#040718ca');
    if (!plain) halo(star ? 191 : 302, color + '96');
    c.restore();
    const metal = '#17152a',
      mid = '#424660',
      edge = '#efedf7',
      gold = '#ffb875',
      glow = plain ? '#ccd0d8' : color;
    c.shadowColor = '#09071a';
    c.shadowBlur = 9;
    if (!star) {
      shape(metal, [-288, -10, -145, -13, -145, 13, -288, 10], metal, 4);
      c.shadowBlur = 0;
      shape(mid, [-287, -10, -148, -12, -150, -6, -287, -5]);
      for (let i = -280; i < -160; i += 14) {
        shape('#060b1a', [i, -10, i + 8, -10, i + 15, 10, i + 7, 10]);
        shape(i % 3 ? glow : gold, [i + 5, 0, i + 9, -6, i + 13, 0, i + 9, 6]);
        shape('#45465a', [i, -10, i + 3, -10, i + 5, -6, i + 3, -3]);
      }
      for (let i of [-290, -170, -158]) {
        shape(metal, [i, -14, i + 9, -13, i + 9, 13, i, 14], gold, 2);
        shape(edge, [i, -13, i + 9, -13, i + 9, -9, i, -9]);
      }
      shape(metal, [-143, -15, 125, -21, 245, -31, 289, -39, 257, -9, 150, 1, -143, 14], metal, 4);
      shape(mid, [-143, -12, 130, -20, 245, -29, 289, -39, 244, -18, 140, -9, -143, 8]);
      shape('#8d9aad', [-136, -12, 129, -20, 245, -30, 289, -39, 197, -19, -136, -4]);
      shape('#131b32', [-136, -6, 136, -15, 246, -25, 282, -36, 249, -16, -136, 6]);
      c.shadowBlur = plain ? 0 : 13;
      c.shadowColor = glow;
      shape(glow, [-140, 3, 141, -10, 240, -20, 281, -34, 246, -17, 141, -7, -140, 6]);
      shape(glow, [-136, 7, 143, -6, 249, -15, 289, -39, 257, -7, 139, 5, -136, 17]);
      shape('#eaffff', [-136, 11, 142, -2, 251, -11, 288, -38, 257, -7, 139, 4, -136, 16]);
      c.shadowBlur = 0;
      for (let i = 0; i < 5; i++)
        shape(edge, [-110 + 8 * i, -10, -102 + 8 * i, -10, -111 + 8 * i, 0, -115 + 8 * i, 0]);
      shape(
        metal,
        [
          -165, -8, -151, -25, -154, -48, -141, -38, -135, -19, -121, -14, -118, 14, -134, 19, -146,
          42, -161, 52, -152, 27,
        ],
        metal,
        4,
      );
      shape(mid, [-164, -9, -150, -19, -154, -47, -141, -32, -134, -5, -150, 21], gold, 2);
      shape(gold, [-136, -15, -116, -16, -111, -12, -112, 13, -120, 18, -138, 16]);
      shape(metal, [-127, -12, -119, -12, -118, 13, -126, 14]);
      shape(glow, [-150, 13, -138, 14, -154, 43, -147, 24]);
      shape(metal, [-172, 1, -148, -15, -126, 0, -148, 15], gold, 2);
      shape(glow, [-162, 1, -148, -9, -135, 0, -148, 10]);
      shape(edge, [-155, 1, -148, -4, -141, 0, -148, 5]);
    } else {
      c.scale(0.88, 0.88);
      for (let i = 0; i < 4; i++) {
        c.rotate(tau / 4);
        shape(metal, [-49, -31, -27, -105, 26, -173, 32, -98, 54, -44, 30, 0], metal, 6);
        c.shadowBlur = 0;
        shape(mid, [-49, -34, -27, -105, 26, -173, 2, -94, 4, -51]);
        shape('#a0bfd8', [-45, -45, -27, -105, 26, -173, -12, -95, 0, -90]);
        c.shadowBlur = plain ? 0 : 13;
        c.shadowColor = glow;
        shape(glow, [-50, -38, -29, -106, 26, -173, -10, -99, -34, -46]);
        shape(edge, [-51, -38, -30, -107, 26, -173, -20, -103, -45, -38]);
        shape(glow, [9, -93, 23, -133, 20, -84, 8, -62]);
        c.shadowBlur = 0;
        shape(gold, [-39, -35, -22, -62, 13, -55, 43, -42, 33, -30, 0, -44]);
      }
      for (let [r, col] of [
        [52, metal],
        [43, mid],
        [36, glow],
        [30, metal],
        [23, gold],
        [18, '#08091d'],
      ]) {
        c.beginPath();
        c.arc(0, 0, r, 0, tau);
        c.fillStyle = col;
        c.fill();
      }
    }
    if (!plain) {
      c.shadowBlur = 9;
      c.shadowColor = glow;
      const noise = Qe(Math.floor(t * 9));
      for (let j = 0; j < 5; j++) {
        const points = [];
        for (let i = 0; i <= 55; i++) {
          const k = i / 55,
            phase = t * 2 + 11 * k + 1.4 * j;
          const radius = Math.sin(k * Math.PI) * (17 + 5 * j);
          const jitter =
            (rune.fx === 1 ? noise() - 0.5 : Math.sin(k * 36 + t * 5 + j) * 0.15) * radius * 0.64;
          if (star) {
            const a = k * 4.6 + t + j * 1.6,
              r = 107 + j * 12 + radius * 0.5 + jitter;
            points.push(Math.cos(a) * r, Math.sin(a) * r);
          } else
            points.push(-140 + k * 427, -22 * k * k - 12 * k + Math.sin(phase) * radius + jitter);
        }
        shape(null, points, glow + '74', j < 2 ? 4 : 1.6);
        if (j < 3) shape(null, points, '#f2ffffde', j ? 1 : 1.8);
      }
      for (let i = 0; i < 48; i++) {
        const k = (rnd() + t * 0.19) % 1,
          a = rnd() * tau;
        const xx = star ? Math.cos(a) * (60 + k * 125) : -132 + 420 * k,
          yy = star ? Math.sin(a) * (60 + k * 125) : (rnd() - 0.5) * 160 - 23 * k;
        c.globalAlpha = Math.sin(k * Math.PI);
        shape(rune.tier === 2 && i % 4 === 0 ? '#ffcc80' : i % 2 ? glow : edge, [
          xx,
          yy,
          xx + 3,
          yy - 3,
          xx + rnd() * 13 + 4,
          yy - 1,
          xx + 3,
          yy + 2,
        ]);
      }
    }
    c.restore();
  }
  new ResizeObserver(() => {
    if (art.clientWidth) layout();
  }).observe(Mt('forge'));
  addEventListener('resize', layout);
  document.fonts.ready.then(layout);
  layout();
  return paint;
}
