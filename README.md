# Night Shift Operator — Mission Patch

[![make.fun](https://make.fun/badge/u-tidy-panda-57-1115-night-shift-operator-retro-f06b832e.svg)](https://make.fun/bounty/u-tidy-panda-57-1115-night-shift-operator-retro-f06b832e?utm_source=github&utm_medium=readme&utm_campaign=u-tidy-panda-57-1115-night-shift-operator-retro-f06b832e)
[![rank](https://make.fun/badge/u-tidy-panda-57-1115-night-shift-operator-retro-f06b832e/cholick0/night-shift-operator-patch/rank.svg)](https://make.fun/bounty/u-tidy-panda-57-1115-night-shift-operator-retro-f06b832e/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-tidy-panda-57-1115-night-shift-operator-retro-f06b832e)
[![reward](https://make.fun/badge/u-tidy-panda-57-1115-night-shift-operator-retro-f06b832e/cholick0/night-shift-operator-patch/reward.svg)](https://make.fun/bounty/u-tidy-panda-57-1115-night-shift-operator-retro-f06b832e?utm_source=github&utm_medium=readme&utm_campaign=u-tidy-panda-57-1115-night-shift-operator-retro-f06b832e)

A retro-futuristic mission patch for an autonomous night-shift AI operator,
drawn procedurally by `main.ts` for the make.fun bounty above: a helmeted
operator with a headset microphone under a crescent moon, an orbit ring with a
small satellite, screen-print horizon bands, and rim lettering that stays
readable at sleeve-patch size.

No dependencies. Run with Node 22:

```sh
OUTPUT_DIR=/output node main.ts   # writes /output/entry.png (1024x1024)
```

Shapes are rasterised at 2x and box-downsampled for clean edges; the PNG is
encoded with node's built-in zlib.
