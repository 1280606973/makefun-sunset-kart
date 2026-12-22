# Sunset Coast Kart Grand Prix

[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/1280606973/makefun-sunset-kart/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/1280606973/makefun-sunset-kart/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

A pseudo-3D kart racer built for the [make.fun best kart racer game bounty](https://make.fun/bounty/best-kart-racer-game-20261222-1600).
Eight karts, three laps around a coastal circuit at sunset: beach curves, harbour
esses, a cliff crest and a hairpin descent, with star pickups, boost pads,
rubber-banding AI rivals, a live minimap and standings, synthesized engine audio
and touch controls. Static files only — no build step, no network requests,
no libraries.

![Cover](screenshots/1-cover.jpg)

## Play

Serve the game folder with any static server, or use the bundled one:

```sh
node serve.ts        # http://localhost:8080
```

| Key | Action |
| --- | --- |
| ↑ / W | accelerate |
| ↓ / S | brake |
| ← → / A D | steer |
| Space | spend boost meter |
| P | pause |
| R | restart race |
| M | mute |

Grab ★ stars to fill the boost meter, hit the blue chevron pads to launch,
and stay off the grass and sand — they slow you down. First across the line
after 3 laps wins; the results board shows every racer's time.

## Layout

- `game/` — the game itself (`index.html` plus ES modules in `game/src/`:
  `config`, `track`, `render`, `hud`, `input`, `audio`, `main`)
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts`
  (with a runtime PNG fallback if screenshots are missing)
- `screenshots/` — four real renders of the game (cover, race, boost, finish)
- `serve.ts` — tiny static server for local play

## License

MIT — see [LICENSE](LICENSE).
