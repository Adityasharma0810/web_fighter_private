# Brawl Buds

Open [Brawl-Buds.html](Brawl-Buds.html) in a browser to play offline. This single file includes the arena, all six fighters, their moves, sounds, and fonts.

Pick a fighter, choose an opponent or leave it on Random, and select Easy, Normal, or Hard. On a phone, swipe across the roster or tap either neighboring card. Landscape gives you a wider view of the fight.

Every fighter starts with **200 HP**. Win by knockout or finish the 60-second round with more health. Each fighter has a segmented Special bar under their health. It starts empty, fills over time and builds faster when you deal or take damage. At 100%, press **U** or tap **Special** to spend the bar. The round clock pauses during these moves.

Each fighter also has a Skill on **L** that recharges every 5.5 seconds, independently of the Special bar.

| Action | Keyboard |
| --- | --- |
| Pick a fighter | Left or right arrow |
| Start the match | Enter |
| Move | A / D or left / right |
| Jump | W or up |
| Block | Hold S, down, or space |
| Light attack | J |
| Heavy attack | K |
| Skill | L |
| Special at full charge | U |
| Controls | C |
| Pause | Esc or P |

## Moves

| Fighter | Light | Heavy | Skill |
| --- | --- | --- | --- |
| Akshat | Flirt Jab | Heartbreaker | Flying Kiss sends a heart across the rooftop. Time a jump to dodge it. |
| Adwika | Wild Slap | Pounce & Bite | Hair Snatch breaks a block at close range and pulls the opponent down. |
| Shantanu | Snack Attack | Gut Punch | Feast Kick restores up to seven health points before a flying kick. |
| Saatvika | Palm Thrust | Belly Bump | Sumo Splash targets the opponent’s position at takeoff. Jump or move clear of the landing to dodge it. |
| Raj | Spine Jab | Hardcover Slam | Book Toss sends a spinning textbook across the rooftop. Jump over it or block. |
| Sharma | Cold Jab | Belt Snap | Every third jab uses the leather belt for extra reach. Ghost Rush dashes through incoming kisses and books before a flying kick. |

## Specials

| Fighter | Move | Effect |
| --- | --- | --- |
| Saatvika | Sumo Sling | Stun the opponent, pull back the slingshot and launch yourself. A hit deals 80 damage and a bullseye deals 110. |
| Adwika | Feral Frenzy | Grab the opponent's head and scratch seven times for 90 total damage. |
| Shantanu | Buffet Burst | Feed the opponent four burgers, then send them flying in a burst of burgers and fries for 95 total damage. |
| Akshat | Sword Storm | Launch six swords from a heart-shaped belt buckle. The final sword knocks out an unguarded opponent. Hold block before the first hit to take 24 total damage instead. |
| Raj | Swat Team | Three living books swoop in for 14 damage each. Raj follows with a giant fly swatter for another 56, dealing 98 total damage. |
| Sharma | Love Bomb | Sharma uses his stunt partner as a human chair, clips the heart bomb to her harness and throws her across the roof for 36 damage. She lands safely while he rushes in with a 64-damage grenade finisher. |

For Sumo Sling, use **A/D** or the left and right arrows to adjust the landing point. Aim for a green reticle, then press **U** again or tap **Launch**. You can also drag back on the arena to increase range and release to launch. The sling fires automatically after five seconds. A miss uses the full bar.

## Source and tests

Open [index.html](index.html) to play from the editable source. The game runs without a development server. Keep the JavaScript files, stylesheet, and assets directory alongside index.html. Only the generated Brawl-Buds.html file can be moved on its own.

- Edit fighter names, dialogue and move names in [fighters.js](fighters.js).
- Tune attack ranges, damage, timing and bot behavior in [battle.js](battle.js).
- Edit the Special animations and props in [specials.js](specials.js).
- See [ART.md](ART.md) for the art files and generation prompts. Font licenses are in [assets/fonts](assets/fonts).

With Node.js installed, run `npm run build` to regenerate the portable copy after changes. Run `npm test` for combat tests. For the offline browser checks, run `npm ci` and then `npm run test:browser`. These checks use Chrome. Set `CHROME_PATH` to the browser executable to use another local Chromium installation.
