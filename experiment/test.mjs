import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { build } from './build.mjs';

const html = build(),
  code = html.split('<script>')[1].split('</script>')[0];
// Exercise the actual patched simulation and Three.js types, stopping before
// the browser boot sequence. No debug API is shipped to the player.
const boot = code.slice(0, code.indexOf('var Mt=i=>document.getElementById'));
const rules = readFileSync(new URL('rules.js', import.meta.url), 'utf8');
const nav = readFileSync(new URL('navigation.js', import.meta.url), 'utf8');
const fx = readFileSync(new URL('fx.js', import.meta.url), 'utf8');
const types = code.slice(code.indexOf('const labTypes'), code.indexOf('const loadout'));
const gameAPI = runInNewContext(
  boot +
    rules +
    nav +
    fx +
    types +
    `
  let loadout;
  return {
    newGame(params,diff,seed,level,events){
      loadout=createLoadout(params);
      const game=new ur(seed,diff,kind=>events.push(kind),level);
      loadout.start(game);return {game,loadout};
    },
    createTuner,createLoadout,rollEnchant,forgeOdds,
    view(){
      const hand=new Io(),scene=new Hn();
      const effects=createEffects(hand,loadout);
      effects.equip();
      const batch=createBurst(scene);
      return {hand,scene,batch,effects};
    }
  }
})();`,
  { console },
);

function room(params = {}, diff = 0) {
  const events = [];
  const { game: g, loadout } = gameAPI.newGame(params, diff, 125, 1, events);
  g.room.blocks = [];
  g.x = 0;
  g.z = 0;
  g.yaw = 0;
  g.pitch = 0;
  g.foes.forEach((f, i) => Object.assign(f, { kind: 'red', x: i * 4, z: -2, y: 0 }));
  return { g, loadout, events };
}

test('production storage keys are unreachable and element IDs are unique', () => {
  assert.ok(!html.includes('blitz.arcade.'));
  assert.ok(html.includes('blitz.lab.v1.'));
  const ids = [...html.split('<script>')[0].matchAll(/\sid="([^"]+)"/g)].map((x) => x[1]);
  assert.equal(new Set(ids).size, ids.length);
  assert.match(html, /Try Experimental Version/);
  assert.ok(html.includes('Three.js Authors'));
});
test('forge weights match their disclosed odds for both weapon pools', () => {
  const { createLoadout, rollEnchant, forgeOdds } = gameAPI;
  assert.equal(Array.from(forgeOdds, ({ weight }) => weight).join(','), '60,30,10');
  for (const [options, names] of [
    [createLoadout().blades, ['Voltaic', 'Rime', 'Cinder']],
    [createLoadout().stars, ['Relay', 'Eclipse', 'Phoenix']],
  ]) {
    const counts = new Map();
    for (let n = 0; n < 100; n++) {
      const rune = rollEnchant(options, () => (n + 0.5) / 100);
      counts.set(rune.name, (counts.get(rune.name) ?? 0) + 1);
    }
    assert.deepEqual(names.map((name) => counts.get(name)), [60, 30, 10]);
    assert.equal(counts.has('Plain'), false);
    assert.equal(rollEnchant(options, () => 0.6).name, names[1]);
    assert.equal(rollEnchant(options, () => 0.9).name, names[2]);
  }
});

test('a forge roll does not replace either equipped enchant on its own', () => {
  const loadout = gameAPI.createLoadout({ blade: 'plain', disc: 'arc', star: true });
  assert.equal(gameAPI.rollEnchant(loadout.options, () => 0.95).name, 'Phoenix');
  assert.equal(loadout.blade.name, 'Plain');
  assert.equal(loadout.disc.name, 'Relay');
});

test('legendary embers are attached to the existing weapon effect', () => {
  const { loadout } = room({ blade: 'fire', disc: 'void' });
  const { hand } = gameAPI.view();
  const shader = (obj) => obj.children.find((child) => child.material?.uniforms?.gilded);
  assert.equal(shader(hand.grip).material.uniforms.gilded.value, 1);
  assert.equal(shader(hand.star).material.uniforms.gilded.value, 0);
  loadout.disc = loadout.stars.find((r) => r.name === 'Phoenix');
  const { hand: newHand } = gameAPI.view();
  assert.equal(shader(newHand.star).material.uniforms.gilded.value, 1);
});

test('plain and unpowered sword kills have no chain', () => {
  for (const blade of ['plain', 'arc']) {
    const { g } = room({ blade });
    g.attack();
    assert.equal(g.cuts, 1);
  }
});
test('Voltaic jumps once per dash even if the next target has a neighbor', () => {
  const { g } = room({ blade: 'arc' });
  g.dashNow({ w: true });
  g.attack();
  assert.equal(g.cuts, 2);
  assert.equal(g.left, 1);
  assert.ok(g.foes[1].dead);
  assert.equal(g.foes[2].dead, false);
});
test('Relay cannot pass through a wall or bypass Apex armor', () => {
  const { g } = room({ disc: 'arc', star: true }, 2);
  g.foes[1].kind = 'gold';
  g.foes[2].x = -4;
  g.room.blocks = [{ x: -2, z: -2, w: 0.2, d: 2, height: 4 }];
  g.kill(g.foes[0], 'shuriken');
  assert.equal(g.cuts, 1);
});
test('Relay uses the actual throw and finishes a room exactly once', () => {
  const { g, events } = room({ disc: 'arc', star: true });
  g.foes[2].dead = true;
  g.cuts = 1;
  g.attack();
  g.advanceStar(0.05);
  assert.equal(g.over, 'won');
  assert.equal(g.left, 0);
  assert.equal(events.filter((x) => x === 'won').length, 1);
});
test('Rime freezes nearby guards only and they thaw', () => {
  const { g } = room({ blade: 'frost' });
  g.attack();
  const f = g.foes[1],
    cd = f.cool;
  assert.equal(f.frozenUntil, 1.4);
  assert.equal(g.foes[2].frozenUntil, undefined);
  g.enemies(0.01);
  assert.equal(f.cool, cd);
  g.time = 1.5;
  g.enemies(0.01);
  assert.notEqual(f.cool, cd);
});
test('Cinder guard expires and does not stack', () => {
  const { g } = room({ blade: 'fire' });
  g.attack();
  g.kill(g.foes[1], 'parry');
  g.takeHit('Pulse');
  assert.equal(g.hp, 3);
  assert.equal(g.guard, 0.65);
  for (let i = 0; i < 90; i++) g.step(1 / 120, {});
  g.takeHit('Pulse');
  assert.equal(g.hp, 2);
});
test('Eclipse clears pulses, leaves beams alone and refills Focus', () => {
  const { g } = room({ disc: 'void', star: true }, 2);
  g.shots.push({});
  g.beams.push({});
  g.energy = 0.03;
  g.attack();
  g.advanceStar(0.05);
  assert.equal(g.cuts, 1);
  assert.equal(g.shots.length, 0);
  assert.equal(g.beams.length, 1);
  assert.equal(g.energy, 1);
  assert.equal(g.focusLock, false);
});
test('Phoenix extends throws, Q cancels, and a late hit cannot restore the star', () => {
  const { g } = room({ disc: 'phoenix', star: true });
  g.attack();
  g.advanceStar(0.05);
  assert.equal(g.starTime, 6.5);
  assert.equal(g.throwCd, 0);
  g.sword();
  g.kill(g.foes[1], 'shuriken');
  assert.equal(g.starTime, 0);
});
test('shuriken starter expires back to the saved blade and retries start clean', () => {
  const { g, loadout } = room({ star: true, disc: 'plain', blade: 'frost' });
  g.foes.forEach((f) => (f.cool = 60));
  g.start();
  for (let i = 0; i < 601; i++) g.step(1 / 120, {});
  assert.equal(g.starTime, 0);
  assert.equal(loadout.blade.id, 'frost');
  g.reset();
  loadout.start(g);
  assert.equal(g.starTime, 5);
  assert.equal(g.cuts, 0);
  assert.ok(g.foes.every((f) => !f.frozenUntil));
});
test('adaptive scaling backs off, ignores pauses and requires sustained recovery', () => {
  const tune = gameAPI.createTuner();
  const feed = (fps, n) => {
    for (let j = 0; j < n; j++) tune.sample(1 / fps, 1080);
  };
  assert.equal(tune.height(1080), 720);
  feed(30, 32);
  assert.equal(tune.height(1080), 600);
  tune.sample(0.4, 1080);
  feed(60, 122);
  assert.equal(tune.height(1080), 600);
  feed(60, 125);
  assert.equal(tune.height(1080), 720);
  feed(20, 300);
  assert.equal(tune.height(1080), 270);
  assert.equal(tune.height(180), 180);
});
test('the impact pool holds 85 sparks in exactly one draw object and resets on retry', () => {
  const { loadout } = room();
  const { scene, batch, hand, effects } = gameAPI.view();
  assert.equal(scene.children.length, 1);
  const cloud = scene.children[0];
  assert.equal(cloud.isPoints, true);
  assert.equal(cloud.geometry.attributes.position.count, 85);
  for (const blade of loadout.blades) {
    loadout.blade = blade;
    effects.equip();
    batch.trigger({ x: 0, y: 1, z: 0 }, blade);
    assert.equal(cloud.visible, true);
    batch.step(0.45, 720);
    assert.equal(cloud.visible, false);
  }
  assert.equal(hand.grip.children.filter((c) => c.material?.uniforms?.kind).length, 1);
  assert.equal(scene.children.length, 1);
});
test('seeded runs across difficulties and layouts stay finite', () => {
  for (let diff = 0; diff < 3; diff++)
    for (let level = 1; level <= 12; level++) {
      const { game: g } = gameAPI.newGame(
        { star: level % 2 === 0 },
        diff,
        level * 12345,
        level,
        [],
      );
      for (let i = 0; i < 240 && !g.over; i++) {
        if (i === 30) g.dashNow({ w: true });
        g.step(1 / 120, { w: true, slash: true });
        assert.ok(Number.isFinite(g.x + g.y + g.z + g.energy));
        assert.equal(g.left, g.foes.filter((f) => !f.dead).length);
      }
    }
});
test('cached guard paths match original waypoints over 288 moving queries', () => {
  const source = readFileSync(new URL('../index.html', import.meta.url), 'utf8').split(
    '<script>',
  )[1];
  const Original = runInNewContext(source.slice(0, source.indexOf('/**')) + 'return ur;})();');
  for (let level = 1; level <= 12; level++) {
    const { game: g } = gameAPI.newGame({}, 2, 12 + level, level, []);
    const ref = new Original(12 + level, 2, () => {}, level);
    for (let i = 0; i < 24; i++) {
      const j = i % g.foes.length;
      g.world = ref.world = i;
      g.x = ref.x = Math.cos(i * 0.7) * 7;
      g.z = ref.z = Math.sin(i * 0.7) * 8;
      const a = g.detour(g.foes[j]),
        b = ref.detour(ref.foes[j]);
      assert.deepEqual([a.x, a.z], [b.x, b.z]);
    }
  }
});

test('the new room pickup returns after ten seconds with enchant intact', () => {
  const events = [];
  const { game: g, loadout } = gameAPI.newGame({ disc: 'phoenix' }, 0, 9911, 1, events);
  const first = g.pickup;
  assert.ok(first);
  Object.assign(g, first);
  g.collectStar();
  assert.equal(g.pickup, null);
  assert.equal(g.starTime, 5);
  assert.equal(g.starRespawn, 10);
  g.start();
  for (const f of g.foes) f.cool = 99;
  for (let i = 0; i < 1198; i++) g.step(1 / 120, {});
  assert.equal(g.pickup, null);
  for (let i = 0; i < 6; i++) g.step(1 / 120, {});
  assert.ok(g.pickup);
  assert.notDeepEqual(g.pickup, first);
  assert.equal(loadout.disc.id, 'phoenix');
  assert.equal(events.filter((s) => s === 'starRespawn').length, 1);
});
