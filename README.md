# Brawl Buds

Open [Brawl-Buds.html](Brawl-Buds.html) in a browser to play offline. This single file includes the arena, all three fighters, their moves, sounds, and fonts.

Pick a fighter, choose an opponent or leave it on Random, and select Easy, Normal, or Hard. On a phone, swipe across the roster or tap either neighboring card. Landscape gives you a wider view of the fight.

Win by knockout or finish the 60-second round with more health. The colored bar under each health bar shows how close the special is to recharging. It takes 5.5 seconds.

| Action | Keyboard |
| --- | --- |
| Pick a fighter | Left or right arrow |
| Start the match | Enter |
| Move | A / D or left / right |
| Jump | W or up |
| Block | Hold S, down, or space |
| Light attack | J |
| Heavy attack | K |
| Special | L |
| Controls | C |
| Pause | Esc or P |

## Moves

| Fighter | Light | Heavy | Special |
| --- | --- | --- | --- |
| Akshat | Flirt Jab | Heartbreaker | Flying Kiss sends a heart across the rooftop. Time a jump to dodge it. |
| Adwika | Wild Slap | Pounce & Bite | Hair Snatch breaks a block at close range and pulls the opponent down. |
| Shantanu | Snack Attack | Gut Punch | Feast Kick restores up to seven health points before a flying kick. |

## Source and tests

Open [index.html](index.html) to play from the editable source. The game runs without a development server. Keep the JavaScript files, stylesheet, and assets directory alongside index.html. Only the generated Brawl-Buds.html file can be moved on its own.

- Edit fighter names, dialogue and move names in [fighters.js](fighters.js).
- Tune attack ranges, damage, timing and bot behavior in [battle.js](battle.js).
- See [ART.md](ART.md) for the art files and generation prompts. Font licenses are in [assets/fonts](assets/fonts).

With Node.js installed, run `npm run build` to regenerate the portable copy after changes. Run `npm test` for combat tests. For the offline browser checks, run `npm ci` and then `npm run test:browser`. These checks use Chrome. Set `CHROME_PATH` to the browser executable to use another local Chromium installation.
