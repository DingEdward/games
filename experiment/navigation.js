// Wall corners never move. Cache their directed sight lines lazily and use
// per-room typed scratch buffers. The moving endpoints are checked every query.
function makeNavigation(room) {
  const nodes = [null, null];
  for (const b of room.blocks)
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const x = b.x + sx * (b.w + 0.69),
          z = b.z + sz * (b.d + 0.69);
        if (
          Math.abs(x) < room.w - 0.56 &&
          Math.abs(z) < room.d - 0.56 &&
          !xe(room, x, z, x, z, 0.556)
        ) {
          nodes.push({ x, z });
        }
      }
  const count = nodes.length;
  const weights = new Float64Array(count * count).fill(-1);
  const costs = new Float64Array(count),
    seen = new Uint8Array(count),
    parent = new Int32Array(count);
  return (guard, player) => {
    nodes[0] = guard;
    nodes[1] = player;
    costs.fill(1e6);
    seen.fill(0);
    parent.fill(0);
    costs[0] = 0;
    for (let n = 0; n < count; n++) {
      let from = -1;
      for (let i = 0; i < count; i++) {
        if (!seen[i] && (from < 0 || costs[i] < costs[from])) from = i;
      }
      if (from === 1 || costs[from] === 1e6) break;
      seen[from] = 1;
      const a = nodes[from];
      for (let i = 1; i < count; i++) {
        if (seen[i]) continue;
        const fixed = from > 1 && i > 1,
          key = from * count + i;
        let length = weights[key];
        if (!fixed || length < 0) {
          const b = nodes[i];
          length = oe(a, b);
          if (costs[from] + length >= costs[i]) continue;
          if (xe(room, a.x, a.z, b.x, b.z, i === 1 ? 0.35 : 0.54)) length = Infinity;
          if (fixed) weights[key] = length;
        }
        const next = costs[from] + length;
        if (next < costs[i]) {
          costs[i] = next;
          parent[i] = from;
        }
      }
    }
    let first = 1;
    while (parent[first]) first = parent[first];
    guard.way = nodes[first];
    guard.expire = player.world + 0.44;
    nodes[0] = nodes[1] = null;
    return guard.way;
  };
}
