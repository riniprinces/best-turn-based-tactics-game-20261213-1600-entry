[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/riniprinces/best-turn-based-tactics-game-20261213-1600-entry/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/riniprinces/best-turn-based-tactics-game-20261213-1600-entry/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

# ⚑ Thornbanner — Ashes of the Vale

A complete, original turn-based tactics game in the browser. Five heroes of the
Thornbanner company — a knight, an archer, a pyromancer, a cleric and a rogue —
defend their vale against an ash-born host across a **3-map campaign**: the
Emberfall Hamlet skirmish, the Siltwater bridge crossing, and the ruined keep
of the **Ashen Warlord**, a boss who bursts the ground with ash-fire, raises
fresh thralls, and rages below half health.

Everything is drawn and synthesised in code: painterly canvas terrain, little
cloaked figures with distinct silhouettes per class, particles, projectiles,
damage numbers, and a WebAudio score of UI/combat effects over a gentle
ambient pad. No images, no audio files, no libraries, no network.

## How it plays

- **Initiative turns** — every unit acts in speed order (right-hand rail);
  each activation you may move once and act once, in either order.
- **Positioning matters** — thornwood and ruins grant DEF/evade, hills extend
  ranged reach and accuracy, shrines heal, rivers force bridge chokepoints,
  and flanking a foe an ally also threatens adds damage and hit chance.
- **Damage forecast** — click any enemy in reach to preview damage, hit %,
  crit % and the counterattack before you commit; misses explain themselves
  in the battle log ("41% to hit, thornwood cover").
- **10 abilities** with MP and cooldowns: Shield Wall, Banner Charge (stun),
  Thorn Volley, Pinning Shot, Ember Nova (burning cross), Cinder Lance, Mend,
  Dawn Ward, Backstab (auto-crit when flanking), Smoke Veil.
- **Enemy AI** pathfinds over terrain costs, scores every reachable firing
  position, focuses the wounded and the fragile, uses its own abilities, and
  the Warlord summons and enrages in phases.
- **Campaign progression** — XP, levels and wounds carry between maps (mended
  halfway); victory screens grade each battle S/A/B/C with full statistics
  and an MVP.

## Controls

| Input | Action |
|---|---|
| Mouse | Hover to inspect · click blue tile to move · click enemy to forecast, click again to strike |
| Arrows / WASD | Move the gold cursor |
| Enter | Confirm cursor tile / forecast |
| Esc | Cancel targeting or forecast |
| 1 / 2 / 3 | Attack / ability 1 / ability 2 |
| 4 or Space | Wait / end activation |
| Tab | Cycle inspected unit |
| H · P · M | Help · pause · mute |

## Run it

Open `game/index.html` in desktop Chrome, or serve the folder statically:

```sh
python3 -m http.server --directory game
# then visit http://localhost:8000/
```

To build the make.fun dossier (copies `game/` + `screenshots/` to the output
directory and writes `dossier.json`):

```sh
MAKEFUN_OUTPUT_DIR=/tmp/thornbanner-out node main.ts
```

## Layout

- `game/index.html` — page shell; loads the scripts below, nothing external.
- `game/js/data.js` — classes, abilities, terrain and the three campaign maps.
- `game/js/engine.js` — initiative, Dijkstra pathfinding, combat maths,
  abilities, enemy AI, campaign flow.
- `game/js/render.js` — canvas art: board, terrain, code-drawn unit figures.
- `game/js/ui.js` — HUD panels, forecast card, cover/briefing/victory screens.
- `game/js/input.js` — mouse + keyboard, frame loop, screenshot states.
- `game/js/audio.js` — WebAudio synthesis (effects + ambient pad).
- `main.ts` — entry packager; `vendor/makefun-game.ts` is the kit library.

Screenshot states used for `screenshots/` are built in:
`index.html?shot=cover|battle|ability|victory&seed=1`.
