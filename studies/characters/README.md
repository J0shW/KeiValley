# Character study

Three design directions for the islanders, shown beside the real truck. Separate from the game: nothing in `src/` uses it.

    npx rolldown bake/run.ts --platform node --format esm -o .tmp/run.mjs
    for p in real neat; do for w in genzo haru mika; do node .tmp/run.mjs $p-$w; done; done
    npx vite          # look.html?real-genzo shows one sculpt on its own
                      # scene.html?s=carved&p=yard&l=day&m=1 is one still of the island
                      # now.html shows the models the game has today
    npx vite build

| | |
|---|---|
| `bake/real.ts`, `bake/neat.ts` | The lifelike and refined sculpts, worked out ahead of time into `data/` |
| `carved.ts` | The carved set, cut in the browser |
| `cloth.ts` | Skin, cloth, wool, rubber and hair in one material |
| `world.ts`, `match.ts` | The game's own island with the people in it, and a run-time sketch of a world remade to suit the carved set |
| `physics.ts` | Stands in for the physics engine, which a view doesn't need |
| `model.ts`, `stage.ts`, `main.ts` | Skeletons, the lighting and truck, the page |
