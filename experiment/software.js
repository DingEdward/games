// Fallback only for browsers without a WebGL 2 context. Rasterize the same
// meshes, poses and room textures. The original HUD, physics and AI are shared.
function softwareScreen(canvas, opts) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const textures = new WeakMap(),
    colors = new WeakMap();
  let w, h, image, pixels, depth, near;
  const matrix = new se(),
    clipA = new Float32Array(25),
    clipB = new Float32Array(25);
  let vertices = new Float32Array(0);
  const screen = { resize, render, target: {}, software: true };
  function resize() {
    screen.limit = Math.min(480, innerHeight);
    h = screen.target.height =
      opts.quality === -1
        ? tuner.height(screen.limit)
        : Math.min(opts.quality || 480, screen.limit);
    w = Math.max(1, Math.round((h * innerWidth) / innerHeight));
    canvas.width = w;
    canvas.height = h;
    image = ctx.createImageData(w, h);
    pixels = new Uint32Array(image.data.buffer);
    depth = new Float32Array(w * h);
  }
  function getMap(map) {
    const source = map.image;
    if (!source?.getContext) return null;
    if (!textures.has(map)) {
      const { width, height } = source;
      const data = source.getContext('2d').getImageData(0, 0, width, height).data;
      textures.set(map, { width, height, data: new Uint32Array(data.buffer) });
    }
    return textures.get(map);
  }
  function color(r, g, b) {
    return (
      0xff000000 |
      Math.min(255, Math.sqrt(r) * 259) |
      (Math.min(255, Math.sqrt(g) * 259) << 8) |
      (Math.min(255, Math.sqrt(b) * 259) << 16)
    );
  }
  function palette(attr) {
    let saved = colors.get(attr);
    if (!saved || saved.version !== attr.version) {
      const data = new Uint32Array(attr.count);
      for (let i = 0; i < data.length; i++)
        data[i] = color(attr.getX(i), attr.getY(i), attr.getZ(i));
      saved = { version: attr.version, data };
      colors.set(attr, saved);
    }
    return saved.data;
  }
  function triangle(v, a, b, d, rgb, map) {
    const za = 1 / v[a + 2],
      zb = 1 / v[b + 2],
      zd = 1 / v[d + 2];
    const ax = v[a] * za + w / 2,
      ay = v[a + 1] * za + h / 2;
    const bx = v[b] * zb + w / 2,
      by = v[b + 1] * zb + h / 2;
    const dx = v[d] * zd + w / 2,
      dy = v[d + 1] * zd + h / 2;
    const minX = Math.max(0, Math.ceil(Math.min(ax, bx, dx))),
      maxX = Math.min(w - 1, Math.floor(Math.max(ax, bx, dx)));
    const minY = Math.max(0, Math.ceil(Math.min(ay, by, dy))),
      maxY = Math.min(h - 1, Math.floor(Math.max(ay, by, dy)));
    if (minX > maxX || minY > maxY) return;
    const area = (by - dy) * (ax - dx) + (dx - bx) * (ay - dy);
    if (Math.abs(area) < 0.02) return;
    const da = (by - dy) / area,
      db = (dy - ay) / area;
    for (let y = minY; y <= maxY; y++) {
      let u = (minX - dx) * da + ((dx - bx) * (y - dy)) / area;
      let t = (minX - dx) * db + ((ax - dx) * (y - dy)) / area;
      for (let x = minX, p = y * w + x; x <= maxX; x++, p++, u += da, t += db) {
        const q = 1 - u - t;
        if (u < -0.000001 || t < -0.000001 || q < -0.000001) continue;
        const z = u * za + t * zb + q * zd;
        if (depth[p] >= z) continue;
        let value = rgb;
        if (map) {
          const sx =
            (((v[a + 3] * za * u + v[b + 3] * zb * t + v[d + 3] * zd * q) * (map.width - 1)) / z) |
            0;
          const sy =
            (((v[a + 4] * za * u + v[b + 4] * zb * t + v[d + 4] * zd * q) * (map.height - 1)) / z) |
            0;
          value = map.data[sy * map.width + sx];
          if (value >>> 24 < 64) continue;
        }
        depth[p] = z;
        pixels[p] = value;
      }
    }
  }
  function clipped(v, a, b, d, rgb, map) {
    // Clip against the near plane before perspective division.
    let n = 0;
    for (let i = 0; i < 5; i++) {
      clipA[i] = v[a + i];
      clipA[5 + i] = v[b + i];
      clipA[10 + i] = v[d + i];
    }
    for (let i = 0, j = 10; i < 15; j = i, i += 5) {
      const s = clipA[j + 2],
        t = clipA[i + 2];
      if (s >= near !== t >= near) {
        const k = (near - s) / (t - s);
        for (let f = 0; f < 5; f++) clipB[n++] = clipA[j + f] + (clipA[i + f] - clipA[j + f]) * k;
      }
      if (t >= near) for (let f = 0; f < 5; f++) clipB[n++] = clipA[i + f];
    }
    if (n >= 15) triangle(clipB, 0, 5, 10, rgb, map);
    if (n === 20) triangle(clipB, 0, 10, 15, rgb, map);
  }
  function mesh(obj, cam) {
    const m = obj.material;
    if (!obj.isMesh || obj.matrixWorld.determinant() < 0 || m.opacity < 0.18) return;
    const blade = m.uniforms?.tint;
    if (m.isShaderMaterial && !blade) return;
    const geo = obj.geometry,
      { position: pos, uv, color: col } = geo.attributes,
      index = geo.index?.array;
    const map = uv && m.map ? getMap(m.map) : null;
    const colors = col ? palette(col) : null;
    const base = m.color ? color(m.color.r, m.color.g, m.color.b) : 0xff54402d;
    const edge = blade ? color(blade.value.r, blade.value.g, blade.value.b) : 0;
    const n = pos.count;
    if (vertices.length < n * 5) vertices = new Float32Array(n * 5);
    const v = vertices,
      e = matrix.multiplyMatrices(cam.matrixWorldInverse, obj.matrixWorld).elements;
    const focal = cam.projectionMatrix.elements[5] * h * 0.5;
    let out = 31;
    for (let j = 0; j < n; j++) {
      const i = j * 5,
        x = pos.getX(j),
        y = pos.getY(j),
        z = pos.getZ(j);
      const X = (v[i] = (e[0] * x + e[4] * y + e[8] * z + e[12]) * focal);
      const Y = (v[i + 1] = -(e[1] * x + e[5] * y + e[9] * z + e[13]) * focal);
      const Z = (v[i + 2] = -(e[2] * x + e[6] * y + e[10] * z + e[14]));
      if (map || blade) {
        v[i + 3] = uv.getX(j);
        v[i + 4] = 1 - uv.getY(j);
      }
      out &=
        (Z < near ? 1 : 0) |
        (X < -w * 0.5 * Z ? 2 : 0) |
        (X > w * 0.5 * Z ? 4 : 0) |
        (Y < -h * 0.5 * Z ? 8 : 0) |
        (Y > h * 0.5 * Z ? 16 : 0);
    }
    if (out) return;
    const end = index ? index.length : n;
    for (let i = 0; i < end; i += 3) {
      const a = (index ? index[i] : i) * 5,
        b = (index ? index[i + 1] : i + 1) * 5,
        d = (index ? index[i + 2] : i + 2) * 5;
      const min = Math.min(v[a + 2], v[b + 2], v[d + 2]);
      if (min < near && Math.max(v[a + 2], v[b + 2], v[d + 2]) < near) continue;
      let rgb = colors ? colors[a / 5] : base;
      if (blade) {
        const s = (v[a + 3] + v[b + 3] + v[d + 3]) / 3;
        rgb = s < 0.16 ? 0xffffffff : s < 0.42 ? 0xffe4c5a7 : s < 0.7 ? edge : 0xff392219;
      }
      if (min < near) clipped(v, a, b, d, rgb, map);
      else triangle(v, a, b, d, rgb, map);
    }
  }
  const point = new z();
  function accents(scene, camera, hand) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const dot = (x, y, r, col) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    };
    scene.traverseVisible((o) => {
      if (!o.isPoints || !o.material.uniforms?.age) return;
      const { age, tint } = o.material.uniforms,
        t = age.value;
      const { position, velocity } = o.geometry.attributes;
      ctx.globalAlpha = Math.max(0, 1 - t / 0.43);
      for (let i = 0; i < position.count; i++) {
        point.fromBufferAttribute(velocity, i).multiplyScalar(t).add(o.position);
        point.y += position.getY(i) - 7 * t * t;
        point.project(camera);
        if (point.z > 0 && point.z < 1)
          dot((1 + point.x) * w * 0.5, (1 - point.y) * h * 0.5, 1.6, tint.value.getStyle());
      }
    });
    if (opts.aura) {
      const star = hand.palm.visible,
        rune = star ? loadout.disc : loadout.blade;
      ctx.globalAlpha = 0.72;
      ctx.shadowBlur = 10;
      ctx.shadowColor = rune.color;
      ctx.strokeStyle = rune.color;
      ctx.lineWidth = 1.5;
      const phase = opts.motion ? performance.now() * 0.004 : 0;
      if (rune.fx && star && hand.star.visible) {
        point.set(0, 0, 0).applyMatrix4(hand.star.matrixWorld).project(hand.camera);
        const x = (point.x + 1) * w * 0.5,
          y = (1 - point.y) * h * 0.5;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc(
            x,
            y,
            hand.star.scale.x * h * (1.71 + i * 0.18),
            phase + i * 2,
            phase + 2 + i * 2,
          );
          ctx.stroke();
        }
      } else if (rune.fx && !star) {
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          for (let j = 0; j <= 36; j++) {
            const t = j / 36,
              f = phase + t * 17 + k * 2;
            const r = 0.031 + 0.011 * Math.sin(t * 5);
            point
              .set(0.085 * t * t + r * Math.cos(f), 0.14 + t * 0.98, r * Math.sin(f))
              .applyMatrix4(hand.grip.matrixWorld)
              .project(hand.camera);
            if (Math.abs(point.z) > 1) continue;
            ctx.lineTo((point.x + 1) * w * 0.5, (1 - point.y) * h * 0.5);
          }
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }
  function pass(scene, cam) {
    cam.updateMatrixWorld();
    scene.updateMatrixWorld();
    near = cam.near;
    depth.fill(0);
    scene.traverseVisible((obj) => mesh(obj, cam));
  }
  function render(scene, cam, hand) {
    for (let i = 0; i < h; i++)
      pixels.fill(
        color(0.045 + (0.35 * i) / h, 0.035 + (0.045 * i) / h, 0.125 + (0.06 * i) / h),
        i * w,
        (i + 1) * w,
      );
    pass(scene, cam);
    pass(hand.scene, hand.camera);
    ctx.putImageData(image, 0, 0);
    accents(scene, cam, hand);
  }
  return screen;
}
