# Lost in Space — 3D Survival Adventure

A web 3D survival adventure built with Next.js and React Three Fiber. Crash-landed
on a hostile sector, you salvage spaceship parts across three maps, manage your
oxygen, fight alien wildlife and machines, and escape — if the Overlord lets you.

**Play:** https://lost-in-space-pi.vercel.app

## What's new in v2.0 (Professional Upgrade)

- **Realistic PBR look** — procedural stone/metal/planet textures generated on canvas
  (no external assets), ACES tone mapping, soft shadows, a locally generated
  environment map, bloom + vignette post-processing, sky dome, gas giant with rings,
  and dust drifting through every sector.
- **Three distinct biomes** — a rusty crash site with debris field, an enclosed alien
  cave with stalactites and mineral crystals, sandstone ruins with broken pillars,
  arches and obelisks. Floating rock islands with tapered undersides replace the old slabs.
- **CoD-style combat** — aim down sights (right mouse) with over-shoulder camera and
  tightened spread, sprint with FOV kick, combat slide, jetpack boost with fuel gauge,
  30-round pulse rifle with recoil, muzzle flash, tracers, reloads, hitmarkers
  (white / amber headshot / clang on armor), kill confirmations and score popups.
- **Darkness Beam ultimate (`Q`)** — when the meter is full, charge a crimson orb ringed
  by orbiting shards, then unleash a sustained beam: solid white-hot core, rotating
  red streak layers, shard cone spraying from the muzzle, impact light wash, and a
  flickering dashed decay. The meter fills from hits, headshots, kills and slowly over time.
- **Four enemy variants + a three-phase boss:**
  - **Crawler** — quadruped rusher that lunges at you.
  - **Wasp** — hovering gun-drone that strafes and fires bolts.
  - **Spitter** — artillery creature lobbing arcing acid globules.
  - **Brute** — armored heavy; frontal armor deflects damage, slam attacks hurt.
  - **Alien Overlord (boss)** — shoulder cannons, telegraphed charge dashes, slams,
    burst fire, and a radial barrage when enraged below 33% HP.
- **Layered procedural audio** — gunshots, footsteps, reload foley, hitmarker ticks,
  explosions, jetpack loop and boss roars synthesized through a compressor + generated
  convolution reverb. No audio files.
- **Rebuilt astronaut** — articulated rig with named joints, gold visor, chest plate,
  twin-tank backpack with jet flames, helmet spotlight, and a detailed pulse rifle.
- **Game feel** — coyote time, jump buffering, landing squash, camera shake/dip,
  sprint/ADS FOV changes, magnet pickups, pooled particles for every explosion.
- **Performance settings** — Auto / Ultra / Lite quality (resolution scaling + effects),
  reduced-shake toggle, and an adaptive default that keeps mobile playable.

## Maps & objectives

1. **Crash Site** — Collect 3 spaceship parts. Watch for crawlers and a wasp drone.
2. **Alien Cave** — Recover the Energy Core from the crystal caverns.
3. **Space Ruins** — Gather 3 parts, defeat the Alien Overlord, and escape by ship.

Oxygen drains constantly and on every hit. Refill at oxygen stations, grab ammo and
health cases, and activate checkpoints so respawns stay close.

## Controls

| Action | Desktop | Mobile |
| --- | --- | --- |
| Move | `WASD` / arrows | Left stick |
| Sprint | `Shift` | — |
| Combat slide / dash | `C` | Dash button |
| Jump | `Space` | Jump button |
| Jetpack (hold in air) | Hold `Space` | Hold Jet |
| Fire (hold) | `F` / Left mouse | Fire button |
| Aim down sights | Hold right mouse | Aim toggle |
| Reload | `R` | Automatic on empty |
| Ultimate (full meter) | `Q` | Ult button |
| Camera | Drag mouse / `Q` `E` | Drag right side |
| Settings | `Esc` | Settings button |

## Tech stack

- **Next.js 14** + React 18 (App Router)
- **Three.js 0.169**, **@react-three/fiber 8**, **@react-three/drei 9**
- **@react-three/postprocessing 2** (bloom, vignette)
- Tailwind CSS, Lucide icons, Web Audio API

All textures, models (built from articulated geometry) and sounds are generated
procedurally at runtime — the game ships with zero binary assets.

## Run locally

```bash
yarn install
yarn dev        # http://localhost:3000
yarn build      # production build
yarn start
```

Deployed on Vercel; pushing to `main` triggers a production deploy.
