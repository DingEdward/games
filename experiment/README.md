# Voltfall Blitz experimental branch

This playtest was built against DingEdward/games at `ed82dd3`. The game at the repository root stays byte-for-byte intact. Everything in this branch's diff lives in `experiment/`. No GitHub Actions, production links into the experiment, or Pages changes are required.

## Play

With Node.js 20 or later, run these commands from the repository root. No packages or network connection are needed.

```sh
node experiment/build.mjs
node --test experiment/test.mjs
```

Open `experiment/dist/index.html` directly in a desktop browser. Pick a difficulty, starting weapon and enchant. Click **Try Experimental Version**. Use WASD and mouse, Shift to dash, click or F to attack, right click to focus, E to grapple, Q to return to the sword, R to retry, N to reroll, Esc to pause. The Controls panel includes movement details and guard intel.

Pick an enchant directly, or try the free **Roll enchant** button for the selected weapon. **Equip roll** applies the result only when you choose. Rolls are 60% Common (Voltaic or Relay), 30% Rare (Rime or Eclipse), and 10% Legendary (Cinder or Phoenix). Rarity changes the odds, not the ability's strength; every enchant, including Plain, remains directly selectable. Legendary auras have golden embers. Rolls don't use currency or change your high scores.

Each weapon retains its own enchant. Starting with shurikens gives you five seconds of active play. Every room still has the normal pickup, which respawns after ten seconds. Hold Tab to locate it. Pick Plain to turn off perks for a weapon. Settings lets you disable the animated in-game auras while keeping perks.

| Sword | Effect |
| --- | --- |
| Voltaic | A powered dash-slash kill arcs to one extra unarmored guard within 6 m, once per dash. |
| Rime | A cut or parry kill freezes nearby guards for 1.4 seconds within 6 m. Existing projectiles still move. |
| Cinder | A cut or parry kill gives 0.65 seconds of protection. Multiple kills refresh the duration. |

| Shuriken | Effect |
| --- | --- |
| Eclipse | Kills clear enemy pulses and restore Focus. Beams and ground hazards remain. |
| Relay | A kill arcs to one extra unarmored guard within 6 m. |
| Phoenix | Kills extend active shuriken time by 1.5 seconds and immediately ready another throw. |

Arcs and ice respect walls. An arc cannot create further arcs or bypass Apex gold armor. Trial records, unlocks, loadouts and preferences use the separate browser storage prefix `blitz.lab.v1.`. Scores within the experiment share a progression track per difficulty across loadouts.

## Rendering and performance

The game already uses Three.js with WebGL 2. The experiment adds shader effects in the existing pass for held weapons. A single cloud renders up to 85 impact particles. The HUD reuses one target query and writes changed values. Guards reuse a room-specific visibility graph for static corners, with fresh checks for player and guard positions.

Auto starts at up to 720p, steps down below 48 FPS and waits for four consecutive one-second windows at 58 FPS or higher before stepping up. The existing simulation remains fixed at 120 ticks per second. Turn on **Show FPS and resolution** to identify the active renderer. If WebGL 2 is unavailable, a CPU renderer projects the original room meshes and weapons, caps resolution at 480p and simplifies lighting, transparency and particles.

Run `node experiment/bench.mjs` for the guard routing microbenchmark. It compares the median of seven timed batches after warmup and checks matching route results. Actual frame rate also depends on the device and scene.

## Integration

The input is a minified, single-file game. The build verifies its SHA-256 and requires a unique match for every hook before emitting a separate, offline HTML file. After pulling a newer version of the game, review minified names, rendering and simulation hooks, update the expected hash, then rerun the tests. If editable source modules become available, moving the hooks into those modules would make future updates easier.

To host the playtest, serve only `experiment/dist/` from a separate preview origin. Ed can later link to that preview with a **Try Experimental Version** button if he chooses. Keep the existing Pages deployment pointed at the stable game. The launcher already links back to the original.
