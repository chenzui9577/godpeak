# GODPEAK — Climb the Sleeping God

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/chenzui9577/godpeak/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/chenzui9577/godpeak/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

The world is a sleeping god. Its body is the mountain, its eye is set into
the summit, and a lantern route zigzags from the shore village through
jungle, desert, pine dark and snowline to the Temple of the Eye. The eye
opens as you climb. It is watching you the whole way up.

![cover](screenshots/1-cover.jpg)

## How to climb

- **Enter** — start the climb
- **WASD / arrows** — move · **drag mouse** — look · **wheel** — camera distance
- **Shift** — run (stamina) · **Space** — jump, hold in the air to glide
- **E** — talk / light the shrine · **F** or click — swing your blade
- **M** — parchment map of the whole island · **P** — pause · **N** — mute

OPEN-WORLD: one seamless island, 5 stacked biomes (beach, jungle, desert,
pine dark, snowline), 12-chapter quest chain, 7 NPCs with dialogue, a dog
companion who climbs with you, wolf packs, a great-bear miniboss, a summit
guardian boss, glide traversal, branch trails off the lantern route, 15
named places, 90 collectible god-embers, parchment map + minimap + compass,
day-night cycle with god rays, altitude weather (fireflies, snowfall),
combo combat, synthesized audio, save/load, ranked ending.

Follow the quest from Elder Mara at Lantern Shore to the guardian at the
summit: gather god-embers, drive wolves from the oasis, face the bear of
Pinewatch, walk the wide island to the Crystal Grotto and the Drowned Bell,
light the snowline shrine, and strike the guardian's eye-heart. Discover
the Ribcage, the Broken Watchtower, the Stone Hand, the God's Tears Falls
with its rainbow, the Sunken Pyramid, the Toes of the God in the surf and
the glowing Embercap Grove. Progress saves between visits.

## Run it

Static files, no build step, no network. Serve the folder and open the game:

```
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` in any desktop browser. Sound is synthesized
(wind, birdsong, footsteps, ember chimes, the guardian's drum) — no assets.

## Tech

Hand-written software 3D on canvas 2D, zero dependencies: a heightfield
island rendered as shaded polygons with biome bands and fog, painted
billboard villagers, wolves, houses and landmarks, and the god's eye
tracking your climb. Source is split by job in `game/src/` — `world.js`
(terrain, biomes, route, places), `render.js` (sky, terrain, props, eye),
`actors.js` (climber, villagers, wolves, bear, dog, guardian), `hud.js` (compass,
quest card, minimap, parchment map), `audio.js` (synthesized sound) and
`main.js` (quests, movement, combat, camera).

Entered in [make.fun's open world game competition](https://make.fun/bounty/best-open-world-game-20261224-0000).

MIT licensed.
