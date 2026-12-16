const labTypes = {
  Mesh: Yt,
  Plane: nn,
  Shader: qe,
  Color: zt,
  Points: uo,
  Geometry: le,
  Attribute: Ie,
  Double: Me,
  Additive: rs,
};
const loadout = createLoadout(Li('loadout'));
const tuner = createTuner();
const preview = createShowcase();
const swordTab = Mt('swordTab'),
  starTab = Mt('starTab');
const rolls = { blade: null, disc: null };
const rollButton = Mt('rollRune'), equipButton = Mt('equipRoll'), rollResult = Mt('rollResult');
Mt('forgeOdds').textContent =
  'Free roll · ' + forgeOdds.map(({ name, weight }) => name + ' ' + weight + '%').join(' · ');
const selectedWeapon = () => loadout.star ? 'disc' : 'blade';

function showRoll() {
  const rune = rolls[selectedWeapon()];
  const equipped = rune === loadout.active;
  equipButton.disabled = !rune || equipped;
  rollResult.dataset.tier = rune?.tier ?? '';
  rollResult.textContent = rune
    ? 'Rolled ' + forgeOdds[rune.tier].name + ' ' + rune.name + (equipped ? ' · Equipped' : '')
    : 'Or pick any enchant above, no roll needed.';
}

rollButton.onclick = () => {
  rolls[selectedWeapon()] = rollEnchant(loadout.options);
  showRoll();
};
equipButton.onclick = () => {
  const weapon = selectedWeapon(), rune = rolls[weapon];
  if (!rune || rune === loadout.active) return;
  loadout[weapon] = rune;
  // Keep keyboard focus on a working control when Equip becomes disabled.
  rollButton.focus();
  showRune();
};
function chooseWeapon(star) {
  loadout.star = star;
  swordTab.setAttribute('aria-pressed', !star);
  starTab.setAttribute('aria-pressed', star);
  const buttons = loadout.options.map((r) => {
    const btn = document.createElement('button');
    btn.innerHTML =
      '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + r.icon + '"/></svg>' + r.name;
    if (r.tier !== undefined) btn.title = forgeOdds[r.tier].name + ' · ' + r.text;
    btn.style.setProperty('--rune', r.color);
    btn.onclick = () => {
      loadout[star ? 'disc' : 'blade'] = r;
      showRune();
    };
    return btn;
  });
  Mt('runes').replaceChildren(...buttons);
  showRune();
}
function showRune() {
  const { star, blade, disc, active, options } = loadout;
  const index = options.indexOf(active);
  Array.from(Mt('runes').children).forEach((btn, i) =>
    btn.setAttribute('aria-pressed', i === index),
  );
  Mt('perk').textContent = active.text;
  Mt('runeCount').textContent = gn(index + 1) + ' / ' + gn(options.length);
  Mt('starting').textContent = star ? 'Shuriken enchant · 5s' : 'Sword enchant';
  sr('loadout', { star, blade: blade.id, disc: disc.id });
  showRoll();
  preview(0);
}
swordTab.onclick = () => chooseWeapon(false);
starTab.onclick = () => chooseWeapon(true);
chooseWeapon(loadout.star);
for (const [name, color, , tip] of Object.values(tn)) {
  const p = document.createElement('p'),
    b = document.createElement('b');
  b.style.color = '#' + color.toString(16).padStart(6, '0');
  b.textContent = name + '  ';
  p.append(b, tip);
  Mt('intel').append(p);
}

function prepareRoom() {
  loadout.start(Q);
  mn.effects.equip();
  if (mn.loot) {
    const mesh = mn.loot.shot;
    mesh.geometry.attributes.color.copyArray(mn.hand.star.geometry.attributes.color.array);
    mesh.geometry.attributes.color.needsUpdate = true;
    mesh.children[0].material.color.set(loadout.disc.fx ? loadout.disc.color : 16755747);
  }
  tuner.reset();
  Mt('fpsReadout').textContent = '';
  Mt('level').textContent = Q.rule.name + '  /  Room ' + gn(Q.level) + '  /  ' + Q.room.name;
  Mt('streak').textContent = gn(Pi);
  Mt('extra').hidden = De !== 2;
  Q.arc = null;
  Q.hudLeft = Q.hudHP = -1;
}

function resizeGame(screen) {
  const height = Math.max(1, innerHeight),
    width = Math.max(1, innerWidth);
  const limit = (screen.limit = Math.max(1, Math.round(Math.min(height * devicePixelRatio, 1440))));
  const quality = Number(screen.opts.quality);
  // Bound the final pass too. A 270p target should not pay for a 1440p shader.
  const h = quality === -1 ? tuner.height(limit) : Math.min(quality || limit, limit);
  const w = Math.max(1, Math.round((h * width) / height));
  const present = quality === 0 ? limit : Math.min(limit, Math.max(h, 720));
  if (screen.present !== present || screen.width !== width || screen.height !== height) {
    screen.r.setPixelRatio(present / height);
    screen.r.setSize(width, height, false);
    screen.present = present;
    screen.width = width;
    screen.height = height;
  }
  screen.target.setSize(w, h);
  screen.shader.uniforms.screen.value.set(w, h);
  screen.shader.uniforms.amount.value =
    quality === 0 ? 0 : quality === -1 ? 0.26 : quality <= 320 ? 1 : 0.71;
}
function monitorFrame(dt) {
  const screen = mn.screen,
    sample = tuner.sample(dt, screen.limit);
  if (!sample) return;
  if (ue.quality === -1 && sample.resize) screen.resize();
  if (ue.meter)
    Mt('fpsReadout').textContent =
      sample.fps +
      ' FPS  /  ' +
      screen.target.height +
      'p' +
      (screen.software ? '  /  CPU' : '  /  WebGL 2');
}
function drawHud() {
  const g = Q;
  const set = (id, key, value) => {
    const el = Mt(id);
    if (el[key] !== value) el[key] = value;
  };
  set(
    'hud',
    'className',
    (g.slow ? 'focus ' : '') + (g.hurt ? 'damage ' : '') + (g.dash ? 'dash' : ''),
  );
  function pips(id, n) {
    const list = Mt(id).children;
    for (let j = 0; j < list.length; j++) list[j].classList.toggle('done', j >= n);
  }
  if (g.hudLeft !== g.left) {
    g.hudLeft = g.left;
    pips('pips', g.left);
    Mt('alive').textContent = g.left + (g.left === 1 ? ' guard' : ' guards');
  }
  if (g.hudHP !== g.hp) {
    g.hudHP = g.hp;
    pips('hp', g.hp);
  }
  const target = (g.frameTarget = g.target()),
    shield = g.shield(target);
  set('reticle', 'className', shield ? 'shield' : target ? 'lock' : '');
  set('armor', 'textContent', g.starTime ? 'Dash + throw' : 'Dash + slash');
  set('armor', 'hidden', !shield || (g.started && Tn > g.time));
  set('hitmark', 'hidden', g.hit < 0.12);
  set('toast', 'textContent', Tn > g.time ? Xn : '');
  set('slow', 'hidden', !g.traverse && !g.slow && !g.wall && !g.deck);
  set(
    'slow',
    'textContent',
    g.traverse
      ? g.traverse.kind === 'mantle'
        ? 'Mantle'
        : 'Grapple  /  Space to release'
      : g.airFocus
        ? g.charges
          ? 'Focus  /  Shift to dash'
          : 'Focus  /  A/D to strafe'
        : g.slow
          ? 'Focus'
          : g.wall
            ? 'Wall run'
            : 'Catwalk  /  C to drop',
  );
  set(
    'starStatus',
    'textContent',
    g.pickup ? '✦ Shuriken / Tab map' : '✦ Respawn ' + Math.ceil(g.starRespawn) + 's',
  );
  set('ready', 'hidden', g.started);
  set('nolock', 'hidden', Ms);
  set(
    'instruction',
    'textContent',
    g.starTime
      ? 'Click to throw  /  Q for sword'
      : 'Shift to dash  /  Click to slash  /  Hold right click for focus',
  );
  const active = g.starTime ? loadout.disc : loadout.blade;
  if (g.hudRune !== active) {
    g.hudRune = active;
    Mt('infusion').style.color = active.color;
  }
  set(
    'infusion',
    'textContent',
    active.name +
      '  /  ' +
      (g.noticeEnd > g.time ? g.enchantNotice : g.starTime ? 'Shuriken' : 'Sword'),
  );
  set('fpsReadout', 'hidden', !ue.meter);
}
