# The models behind the pictures

A hundred things, sculpted in code, for the pictures in the menus. These files are the originals: keep them, even
though the game never loads them. Anything here can be photographed again, or made light enough to go in the game.

- `food.ts` crops, fish, wild things, snacks and shaved ice
- `things.ts` the first few: tomato, persimmon, aubergine, daikon, mushrooms, tyres, rice, paint
- `goods.ts` seeds, everything bought by the load, parts and extras for the truck, things for the house
- `trinkets.ts` the toys and keepsakes along the dashboard
- `shapes.ts`, `kit.ts` what they're all made with
- `boxes.ts` the crate, the basket and the fish box, and the slips pasted on them
- `list.ts` every one by name, and how far down to look at it from

    node tools/pictures/take.mjs src/ui/items webp            # every picture again, as the game uses them
    node tools/pictures/take.mjs src/ui/items webp duck       # or just some
    QUICK=1 node tools/pictures/take.mjs /tmp/look cut tea    # a rough look at one
    node tools/pictures/lighten.mjs                           # light copies for the dashboard
    node tools/pictures/lighten.mjs produce                   # crops and fish, one of each, and their crates
    node tools/pictures/lighten.mjs loads                     # and for what you carry on the truck bed

`lighten.mjs` keeps the shape, puts the painted detail and the shade into one small picture shared by all of them, and
writes `src/vehicle/trinkets/`. To add something, put it in `LIGHT` in `light.ts`.

What's bought by the load is the same model in the picture and on the truck, so change both together: take the picture again
and run `lighten.mjs loads`, which writes `src/cargo/loads/`. Each is stretched to fill its box in `CARGO`, and the script
says by how much: keep the three numbers near 1, or it won't look like its picture.

`src/cargo/produce.ts` fills each crate when the game starts, from one of whatever it is: how many, and how they lie, is in `PACKS`.
