# Character study

Three design directions for the islanders, shown beside the real truck. Separate from the game: nothing in `src/` uses it.

    npx rolldown bake/run.ts --platform node --format esm -o .tmp/run.mjs
    for p in real cute; do for w in genzo haru mika; do node .tmp/run.mjs $p-$w; done; done
    npx vite          # look.html?real-genzo shows one sculpt on its own
    npx vite build

| | |
|---|---|
| `bake/real.ts`, `bake/cute.ts` | The lifelike and soft toy sculpts, worked out ahead of time into `data/` |
| `carved.ts` | The carved set, cut in the browser |
| `cloth.ts` | Skin, cloth, wool, rubber and hair in one material |
| `model.ts`, `stage.ts`, `main.ts` | Skeletons, the lighting and truck, the page |
