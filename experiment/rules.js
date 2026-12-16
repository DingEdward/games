// These weights live in one place: the launcher displays the same odds it uses.
const forgeOdds = [
  { name: 'Common', weight: 60 },
  { name: 'Rare', weight: 30 },
  { name: 'Legendary', weight: 10 },
];

function rollEnchant(options, random = Math.random) {
  let ticket = Math.floor(random() * 100);
  for (const [tier, { weight }] of forgeOdds.entries()) {
    if (ticket < weight) return options.find((rune) => rune.tier === tier);
    ticket -= weight;
  }
  return undefined;
}

// One enchant per weapon. Use the game's kill path for arc hits so the
// existing streaks, room transitions and hit feedback still run exactly once.
function createLoadout(saved = {}) {
  const plain = {
    id: 'plain',
    name: 'Plain',
    color: '#b4c1cf',
    fx: 0,
    icon: 'M5 5l14 14M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
    text: 'No enchant or aura. Use this to compare the original weapon feel.',
  };
  const arc = {
    id: 'arc',
    name: 'Voltaic',
    tier: 0,
    color: '#52ffe4',
    fx: 1,
    icon: 'M14 2 4 14h7l-1 8 10-13h-7z',
    text: 'A dash-slash kill arcs to one more unarmored guard within 6 m.',
  };
  const frost = {
    id: 'frost',
    name: 'Rime',
    tier: 1,
    color: '#7ac6ff',
    fx: 2,
    icon: 'M12 2v20M3.34 7l17.32 10M3.34 17 20.66 7M9 4l3 3 3-3M9 20l3-3 3 3M4 10l4-1-1-4m13 9-4 1 1 4M4 14l4 1-1 4m13-9-4-1 1-4',
    text: 'Sword kills freeze guards within 6 m for 1.4s. Incoming shots keep moving.',
  };
  const flame = {
    id: 'fire',
    name: 'Cinder',
    tier: 2,
    color: '#ff9855',
    fx: 3,
    icon: 'M12 2c1 6-7 7-7 13a7 7 0 0 0 14 0q0-4-3-7l-1 4Q16 6 12 2ZM12 14q-6 7 0 8 6-1 0-8Z',
    text: 'A slash or parry kill gives you 0.65s of protection from damage.',
  };
  const eclipse = {
    id: 'void',
    name: 'Eclipse',
    tier: 1,
    color: '#c391ff',
    fx: 4,
    icon: 'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12ZM17 2v7m-3-3h6',
    text: 'Shuriken kills clear all airborne enemy pulses and refill Focus.',
  };
  const blades = [arc, frost, flame, plain];
  const stars = [
    eclipse,
    { ...arc, name: 'Relay', text: 'A shuriken kill chains to one unarmored guard within 6 m.' },
    {
      ...flame,
      id: 'phoenix',
      name: 'Phoenix',
      text: 'Each kill adds 1.5s of shuriken time and readies your next throw instantly.',
    },
    plain,
  ];
  return {
    blades,
    stars,
    star: saved?.star === true,
    blade: blades.find((r) => r.id === saved?.blade) || blades[0],
    disc: stars.find((r) => r.id === saved?.disc) || stars[0],
    get active() {
      return this.star ? this.disc : this.blade;
    },
    get options() {
      return this.star ? stars : blades;
    },
    start(g) {
      g.arcUsed = false;
      g.enchantNotice = '';
      g.noticeEnd = 0;
      if (this.star) g.starTime = Ho;
    },
    proc(g, source, event) {
      if (event === 'chain' || !g.left) return;
      const thrown = event === 'shuriken';
      const rune = thrown ? this.disc : this.blade;
      let label = '';
      switch (rune.id) {
        case 'arc':
        case 'frost': {
          if (rune.id === 'arc' && !thrown && (event !== 'cut' || !g.power || g.arcUsed)) return;
          let nearest = null,
            distance = 6,
            frozen = 0;
          for (const f of g.foes) {
            if (f.dead || (rune.id === 'arc' && g.diff === 2 && f.kind === 'gold')) continue;
            const d = Math.hypot(f.x - source.x, f.z - source.z, f.y - source.y);
            if (
              d > distance ||
              xe(g.room, source.x, source.z, f.x, f.z, 0, source.y + 1.25, f.y + 1.25)
            )
              continue;
            if (rune.id === 'frost') {
              f.frozenUntil = g.time + 1.4;
              frozen++;
            } else {
              nearest = f;
              distance = d;
            }
          }
          if (nearest) {
            if (!thrown) g.arcUsed = true;
            g.arc = { a: source, b: nearest, until: g.time + 0.26 };
            g.kill(nearest, 'chain');
            label = 'Arc hit';
          }
          if (frozen) label = 'Frozen × ' + frozen;
          break;
        }
        case 'fire':
          g.guard = Math.max(g.guard, 0.65);
          label = 'Protected';
          break;
        case 'void':
          g.shots.length = 0;
          g.energy = 1;
          g.focusLock = false;
          label = 'Pulses cleared';
          break;
        case 'phoenix':
          if (!g.starTime) return;
          g.starTime += 1.5;
          g.throwCd = 0;
          label = '+1.5s';
          break;
      }
      if (label) {
        g.enchantNotice = label;
        g.noticeEnd = g.time + 0.65;
      }
    },
  };
}

// Scale only the 3D target. Keep the HUD and simulation independent.
// Require sustained headroom before upscaling to avoid toggling on borderline GPUs.
function createTuner() {
  const levels = [270, 360, 480, 600, 720, 900, 1080];
  let level = 4,
    seconds = 0,
    frames = 0,
    headroom = 0;
  return {
    height(limit) {
      return Math.min(levels[level], limit);
    },
    reset() {
      seconds = 0;
      frames = 0;
      headroom = 0;
    },
    sample(dt, limit) {
      if (dt <= 0 || dt >= 0.25) {
        this.reset();
        return;
      }
      seconds += dt;
      frames++;
      if (seconds < 1) return;
      const fps = frames / seconds;
      seconds = frames = 0;
      const prev = this.height(limit);
      headroom = fps >= 58 ? headroom + 1 : 0;
      if (fps < 48) {
        while (level > 0 && levels[level - 1] >= limit) level--;
        level = Math.max(0, level - 1);
      } else if (headroom >= 4 && level < levels.length - 1 && levels[level] < limit) {
        level++;
        headroom = 0;
      }
      return { fps: Math.round(fps), resize: prev !== this.height(limit) };
    },
  };
}
