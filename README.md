# Elemental Forge

A real-time tower defence in an isometric valley, where you make your own
towers. Extractors on the valley's nodes gather six raw materials. At the
Forge any material mixes with any other, its own mixtures included, and the
result comes from the materials' **properties** rather than from a recipe
list: properties blend, then react with each other ("Heat boils Fluidity into
Pressure"). A reaction learned once holds for every material. Each tower is
built from three materials: a **structure**, a **mechanism** and a **core**.
What they are made of decides how the tower fights. Waves of enemies with
their own resistances come down the path to the Heart. Hold for 15 waves,
then keep going as long as you can.

The game is a row of **worlds**, each with its own map, waves and twist.
Winning one opens the next. The Codex travels with you: the reactions
seen and the materials made are known in every world and every new game.
The stores start afresh each time.

| World | Twist |
|---|---|
| Ember Vale | One portal, one path. Open from the start |
| Marsh of Two Portals | Two portals, two paths that meet before the Heart. Where they meet the path is flooded: whatever walks it comes out wet (shock strikes it twice, frost freezes it, an Emberling sets nothing alight); what flies stays dry. Opens when the Vale is won |
| Gorge of Gates | One portal; the path forks round a lake and meets again before the Heart. A gate on each fork: each wave goes one way, the other gate shut. Between waves the open gate shows the next wave's way, and a message says when the gates move. Opens when the Marsh is won |

Play is free: no accounts, no leaderboard. The game saves itself every few
seconds, and when the tab is hidden. The progress across worlds (worlds won,
the Codex) is kept in a slot of its own. On CrazyGames (and on localhost,
where its SDK runs in `local` mode) the saves go only to the SDK's Data
module, at most once every 30 seconds plus once when the tab is hidden
(`js/platform/stores.js`); anywhere else, or with `?platform=local`, to the
browser's localStorage, under the same keys as before.

On CrazyGames the game also tells the SDK when the loading starts and ends,
and when play starts and stops (`gameplayStart` when the valley runs,
`gameplayStop` when any screen stands over it, in the pause, or with a phone
held upright; at least a second apart). The site's mute wins over the
game's sound switch, and CrazyGames says whether this is a phone or a tablet.
Alone, `?lang=it`, `?device=mobile` and `?mute=1` stand in for it
(`js/platform/LocalPlatform.js`).

It speaks English and Italian. It starts in the player's language (CrazyGames'
locale, or the browser's when alone); the
button at the top of the home and the settings switch it, and the choice is
kept.

The game opens on the **home**: continue the game left off, start a new one
(choose a world), the Codex of everything found so far, how to play (six
illustrated pages), and the settings (sound, volume, language, hints, wiping
the progress). In a game, the **pause** stands over the valley: resume, the
settings, how to play, restart the world, or back to the home. Restarting
and wiping ask first. A won or lost game ends on a box with its numbers.

The first game is **guided**: a card in the valley's corner says what to do
next and a gold ring and arrow show what to press (a Wood extractor, then a
Stone one, which open the outposts it then shows; forge, build a tower, call
the first wave). The first wave waits until it is called; extractors gather
meanwhile, and a tower the stores cannot pay yet is waited for.
Steps already done are passed by; "Skip" ends it, and "Tutorial in a game"
in how to play brings it back.

## Run it

```
npm install          # dev tools only: the game has no runtime dependencies
npm run serve        # http://localhost:8080
```

Any static server works too: it is one `index.html`, plain ES modules and
one canvas, with all the art drawn in code. The layout is landscape,
1280×720, scaled to fit. A longer screen (a phone's) gets a wider world
instead of black bars, up to 1760×720: the valley takes the width added,
and the field is drawn bigger to fill it.
On a phone the game goes full screen at the first touch (not on CrazyGames,
whose page has its own full-screen button: there the game has no switch
for it and never asks the browser; elsewhere a switch in the
settings turns it off; an iPhone's Safari has no full screen) and asks to
be turned when held upright.

Controls: tap or click everything. The wheel or two fingers zoom the valley
(about the point under them, from the whole valley up to 2.5×), and a drag
moves it; a tap on the valley chooses when lifted, so a drag never chooses.
Keys: **F** forge, **C** codex,
**S** speed (1x/2x), **N** call the next wave early, once the last is over (earns Essence for the time saved),
**Q**/**E** turn the valley (or the round arrows in its corner),
**Space** pause, **Esc** back (with nothing open: the pause menu). On the
menus, **Enter** presses the main button and the arrows turn the pages of
how to play.

The pause stops the world, not the player: enemies, waves and extractors
wait, while the forge, the stores and building all still work. Messages
stay at the top of the valley until you close them (tap one, or close all);
the red answers to a press that could not be done fade by themselves. A
greyed button, pressed, says what it lacks.

## How it plays

1. **Gather.** The land round the Heart holds only trees and rocks, away from
   the path where no enemy reaches: tap one and build an Extractor (2 Wood,
   2 Stone). A Wood extractor and a Stone one unlock **Outposts** (6 Wood,
   6 Stone), which claim the land where iron, springs, vents and crystals lie,
   nearer the path. Beaten enemies leave **Essence**.
2. **Forge.** Put 2 materials in (3 from wave 5), see the blend, then fuse.
   The result is a new material with a name made from its properties (Water + Fire
   makes "Steam", Water + Crystal "Ice", Iron + Crystal "Piezo Steel"). It goes to your stores and the Codex.
3. **Build.** Tap a free tile in your land, then pick the structure,
   mechanism and core. Each tower frame costs more stone than the last.
   Taking a tower down gives back its materials but not the frame.
4. **Defend.** Towers aim at the enemy nearest the Heart. Golems and
   the Colossus smash buildings near the path: each blow swipes red from the
   enemy to the building, rings its tile and shows the damage, and a fallen
   building's message names what brought it down. The Codex's Enemies page
   lists every enemy's weaknesses, resistances and threats.

### Properties (12)

Charge, Pressure, Arcana, Resonance, Frost, Life, Heat, Fuel, Fluidity,
Conductivity, Mass, Hardness. Each runs from 0 to 9, and a material keeps
its 4 strongest. Base materials (`config/materials.js`):

| Material | Properties | From |
|---|---|---|
| Wood | Life 3, Fuel 2, Hardness 1, Mass 1 | trees |
| Stone | Hardness 3, Mass 4 | rocks |
| Iron | Hardness 4, Mass 3, Conductivity 3 | iron veins |
| Water | Fluidity 4, Conductivity 1 | springs |
| Fire | Heat 4 | vents |
| Crystal | Resonance 3, Hardness 2 | crystals |
| Essence | Arcana 4 | beaten enemies |

### Forging (`sim/alchemy.js`)

- **Blend**: each property is the sum over the ingredients × 2/(n+1). Two
  ingredients keep about two thirds of their sum, so mixing is never free.
- **React**: the 13 reactions in `config/reactions.js` are tried once each,
  in order. A reaction needs some properties, and maybe the absence of
  others. Its amount is the weakest of the properties it needs. For example:
  - Combustion: Fuel turns into Heat ×1.5.
  - Steam: Heat + Fluidity turn into Pressure ×1.5.
  - Crystallise: Resonance + Fluidity turn into Frost, if there is no Heat.
  - Piezo Spark: Resonance in a conductor turns into Charge.
  - Plasma: Charge + Heat turn into Arcana.
  - Focus and Infusion feed the strongest property.
- **Keep** the 4 strongest properties, capped at 9. Identical results are
  the same material (same signature), whatever the path to them.

### Towers (`sim/towerSpec.js`, numbers in `config/towers.js`)

| Slot | What it reads |
|---|---|
| Structure | Health (Hardness, Mass, Life), healing (Life). Auras: Heat burns, Frost chills, Charge or Arcana zaps. Range from Resonance, rate from Pressure. Conductivity ≥ 3 links to neighbouring conductive towers for a damage bonus. Fuel makes it flammable; Fluidity ≥ 2 makes it fireproof. |
| Mechanism | Its strongest property picks the kind: Hardness → Bolt Thrower, Mass → Mortar, Fluidity/Fuel → Sprayer, Pressure → Repeater, Resonance/Arcana → Beam, Charge/Conductivity → Arc Coil, Life → Root Snare, Heat/Frost → Nova. Its power grows with that property's value, and every property tunes it (rate, range, area, chain jumps). |
| Core | The kinds of damage, in proportion (physical, fire, cold, shock, poison, arcane), plus effects on whoever is hit: burn, chill, soak, oil, poison, stun, knockback, critical hits. |

The tower panel shows the tower before it is built: damage per second,
range, health, and how well it does against each kind of enemy.

### On the battlefield (`sim/hits.js`)

| Condition | What happens |
|---|---|
| Wet + shock | Double damage, which jumps to wet enemies nearby |
| Frozen + physical blow | Shatters, ×2.5 |
| Fire on a wet enemy | Only dries it (steam) |
| Fire on an oiled enemy | Flares |
| Chill on a wet enemy | Freezes it |
| Water on a hot enemy (Emberling) | Hurts it |

### Enemies (`config/enemies.js`)

| Enemy | Notes |
|---|---|
| Bog Slime | Resists blows, burns well |
| Emberling | Fast and fireproof. Sets oily towers beside the path alight (not when wet); water hurts it |
| Iron Beetle | Armoured; shock doubles and runs through it |
| Wisp | Flies (roots miss it); immune to blows; weak to Arcana |
| Stone Golem | Big and armoured; smashes buildings; freeze it, then strike |
| Colossus | The boss: resists a little of everything; costs the Heart 10 |

Waves are in `config/waves.js`, each group out of a portal (`from`).
Enemy health grows 30% a wave. Wave 15,
the final battle, is fought alone: the next waves wait until it is won.
After it the waves repeat from wave 10 and keep growing.

## Code

```
js/
  main.js                composition root: canvas, fonts, input, audio, saves, loop
  core/                  GameLoop (fixed 60 Hz), Rng (seeded, serialisable), SaveSlot
  input/ render/ audio/  shared framework parts (Pointer, Viewport, Font, Synth)
  game/
    config/              data only: properties, materials, reactions, towers,
                         enemies, waves, map, worlds, tuning, palette, sounds
    text/                the words: en.js, it.js (one table each, same keys),
                         i18n.js (t(), names of things, the current language)
    sim/                 the game's rules: pure and deterministic, plain JSON
                         state, no DOM, no clock, no Math.random
    app/                 the screen's logic: UI state, the stack of screens
                         (nav.js), widgets as data, actions, descriptions,
                         messages, hints, tutorial (the first game's guide),
                         camera (the valley's zoom and drag)
      screens/           one module a screen: its widgets, its back, its keys
    render/              canvas drawing only: iso projection, tiles,
                         sprites, effects, HUD, panels, icons
      screens/           one view a screen: everything but its widgets
tests/                   node --test: alchemy, tower specs, sim, app, screens, text, balance bots
tools/                   serve, headless screenshots, alchemy matrix, balance runs
```

How the pieces fit:

- `sim/simulation.js` `step(state)` advances one tick and returns events.
  The app turns events into messages and sounds; the renderer turns them
  into effects.
- Where the player is, is a stack of screens (`app/nav.js`): the home or
  the game at the bottom, menus and dialogs over them. A screen marked
  `over` (the pause, the end of a game, a question) leaves the one beneath
  drawn and waiting under a veil. Back closes the front screen, unless it
  has its own step back (the game closes its panel first, then opens the
  pause). The world runs only while the game is in front.
- The app never draws: each screen in `app/screens/` lists its buttons with
  their rects and actions (built with `app/controls.js`), the renderer
  draws that list over the screen's view (`render/screens/`), and
  `App.press` hit-tests the same list. Rects come from `app/layout.js` (the
  game) and `app/menuLayout.js` (the menus).
- Rects are laid out for 1280 wide. On a wider world each part keeps to a
  side (`ANCHOR` in `app/layout.js`): a screen's `anchor` (the middle when
  not given), or a widget's own (`pin()`). `app/widgets.js` moves the
  widgets, the renderer moves the screen's view by the same amount, and
  views move their parts that keep elsewhere (the game's column, its
  panel) with `shiftedBy`. Backgrounds fill the whole canvas with
  `fillScreen`. The valley is `app.map` (`mapArea`), wider by the width
  added. The field is enlarged to fill it (`fitZoom` in `render/iso.js`,
  never below 1, so 16:9 is as designed): what stands on it is drawn
  through `iso.lens(ctx)`, and points pressed go back through
  `iso.unzoom` before `toTile`.
- The look is a refined cartoon, set in two places: `config/palette.js`
  (muted colours, `GLASS` for the dark matte panels, `TEXT` for the words'
  colours, `BUTTON_COLOURS`) and `render/ink.js` (`INK_WEIGHT`, how thick
  every outline is drawn; `inked()` for ink strokes drawn by hand). No glow:
  the only soft shadows are dark and fall down. Words on the glass have no
  outline; words over the valley ask for one.
- The saved game is the sim state as JSON (`sim/save.js`). Tower specs are
  computed again on load, so changing a tuning number never leaves stale
  towers. Games saved before the worlds load into the first world.
- `config/worlds.js` lists the worlds: map, waves, starting stores, and the
  world to win first. `sim/progress.js` keeps what carries over (worlds won,
  the Codex); `createWorld({ worldId, known })` starts a game knowing it.
- The sim holds no words. It names things by id: a reaction, an enemy kind,
  the reason a command was refused, and how a material is named (a base
  material, a special name, an adjective and a noun, or a grade and a
  noun). `text/i18n.js` turns ids into words, so a saved game reads in
  either language. Italian names put the noun first and make the adjective
  agree with it ("Lega Conduttiva", "Tonico Grezzo").

### Extending

Anything new that has a name also needs its words in every file of
`js/game/text/`. `tests/text.test.js` fails until it has them.

- **A material**: add it to `config/materials.js`, with a node letter in
  `config/map.js` if it is gathered.
- **A reaction**: add it to `config/reactions.js`. Order matters: each
  reaction runs once, on what the earlier ones left. Then run
  `npm run alchemy` to see what it changes across all the pairs.
- **A tower kind or effect**: `config/towers.js` (`MECHANISMS`,
  `MECHANISM_OF`, `CORE_EFFECTS`), then the art in `render/SpriteArt.js`.
- **An enemy**: `config/enemies.js` and `config/waves.js`, then the art in
  `render/SpriteArt.js`.
- **A world**: its map in `config/map.js` (as many `P` portals as it
  likes: each gets its route to the Heart in `sim/grid.js`; `=` is flooded
  path; `a` and `b` are gates where the path forks, and each portal gets a
  route through each, a wave's groups choosing with `way`; `look` tints its
  grass), its waves, and an entry in
  `config/worlds.js` (with `after`: the world that opens it), then its
  words under `worlds` in every text file. Its card's picture is in
  `EMBLEMS` in `render/screens/worlds.js`.
- **A screen**: a module in `app/screens/` (its widgets, and `over`,
  `back`, `keys` when it needs them), a view in `render/screens/`, and a
  line in each `index.js`; open it with the `go` action or
  `app.openScreen(id)`. `tests/screens.test.js` checks that every screen
  has a view and that no screen's widgets leave the screen or cover each
  other, in every language and at both widths: add the new one to its
  `visitAll`. A menu stays in the middle of a wide screen by itself; give
  a part that must hug an edge its `anchor`.
- **A language**: copy `text/en.js`, translate it (including `pair` and
  `graded`, which build material names in that language's word order), and
  add it to `LANGUAGES` in `text/i18n.js`.

## Commands

```
npm run check         # lint (ESLint + sonarjs, cognitive complexity ≤ 15), types (tsc --checkJs), tests
npm test              # tests only
npm run alchemy       # what every pair of base materials makes (--triples, --deep, --lang it)
node tools/measure.js [seeds] [world]  # balance: bots play whole games, report waves reached
node tools/shots.js "index.html?debug" out.png --size 1280x720 --eval "app.newGame()"
```

`?debug` exposes `app` and `renderer` on `window`, for screenshots and the
console. `?allworlds` opens every world, to try one without winning the one
before (nothing is saved as won).
