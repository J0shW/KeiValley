# Kei Truck Island

You've inherited your grandfather's house, and the only truck on the island. Word gets round. Haul
rice, parcels and fish for the neighbours in a rusty Subaru Sambar, grow a few vegetables, cast a line,
and get to know everyone. Three.js, TypeScript, Vite and Rapier. Every model, texture, tune and sound
is generated in code.

```sh
npm install
npm run dev      # then open the printed address
npm run build    # type-check and build to dist/
```

## Controls

| | On foot | Driving |
|---|---|---|
| WASD / arrows | Walk | Accelerate, brake/reverse, steer |
| Mouse, wheel | Look, zoom | Look around, zoom |
| E | Talk, pick up, set down, get in | Get out (when nearly stopped) |
| Space | Jump | Handbrake |
| Shift | Run | |
| R | Turn the box you're carrying, switch seeds | Reset the truck |
| Esc | Menu: quests, map, bag, people, ledger, options. The game waits | Same |
| L, B, J | Straight to quests, bag or map | Same |
| F | Follow the next quest | Same |
| V | | Change view: close, further back, driver's seat, front bumper |
| Q | | Radio |
| H | | Horn |
| T | Skip to morning, noon, evening or night | Same |

On a phone or tablet, touch controls appear instead: the left thumb moves or steers (push the stick
to its edge to run), dragging elsewhere looks around, and the buttons on the right change with what
you're doing. Menu is always there, and tapping the quest note opens the list. Tap the prompt to pick up, set down, get in or get out.

Tab hides the guide and M mutes. While carrying, aim with the mouse: the outline shows where the
box will rest. Over the truck it squares up to the bed and snaps beside other boxes.

## A day on the island

- **The story** runs to four chapters and 22 quests, from two crates of mikan to the harbour festival. The
  slip in the top corner says what to do and points the way. Goods for a quest or a job are put out when you
  accept it, and only then. The first chapter teaches you each part of the game as you need it.
- **Deliveries** are the point of everything else. Take notes from the board outside the community hall,
  or stop for anyone with a speech bubble. Load the truck, set the goods down inside the chalk ring at
  the other end, and you're paid. Nothing is ever late or lost; some jobs pay extra if you're quick.
- **Growing, fishing and gathering** make cargo. Beds are beside the house, fish are off the quay, beach,
  rocks and mountain pool, and the hedgerows have the rest. Box things up in the notebook or at the shed.
- **People** keep their own hours, walk the roads, stop to chat and step out of the way of the truck. They remember a daily chat, a present they like and a job done. Friends share stories, leave you
  presents and lend a hand.
- **Money** goes on seeds and rods at the shop, upgrades and decorations at Daigo Motors, and the house.
- **Sleep** at your front door to start the next day. The game saves itself in the browser.

## Time and weather

A day lasts about 22 minutes. The weather drifts between fair, cloudy, overcast, rain, storm and
mist, and wet roads have less grip. `?time=21&weather=rain` in the address starts you there. On a phone, tap the
clock to skip ahead.

## Where things live

| Path | What it does |
|---|---|
| `src/world/layout.ts` | **The map**: coast, hills, roads, paddies, buildings, groves, place names |
| `src/world/` | Turns that layout into terrain, roads, buildings, plants, sea and sky |
| `src/world/Land.ts` | Works out the ground, one 128 m tile at a time, from the layout alone (in a web worker when it can) |
| `src/world/Terrain.ts` | Draws those tiles finely up close and coarsely far off, and makes them solid near anything that moves |
| `src/world/ageing.ts` | Rust, flaking plaster, moss and worn edges on every building, and the rooms behind the windows |
| `src/world/Details.ts` | Gutters, meters, gas bottles, bicycles: the small things around a house |
| `src/world/Weather.ts` | **Clock and weather**: what each kind does, what follows what, light through the day |
| `src/vehicle/Truck.ts` | Driving physics. `HANDLING` at the top holds every tuning value |
| `src/vehicle/TruckModel.ts` | The truck's look and shared dimensions (`TRUCK`), modelled on a 1992 Sambar |
| `src/vehicle/wear.ts` | Rust, scratches, dents and dust on the truck |
| `src/people/cast.ts` | **Who lives here**: looks, places, small talk |
| `src/people/days.ts`, `Paths.ts`, `Villager.ts` | **Where everyone goes and when**, route finding, and how they behave on the way |
| `src/story/quests.ts` | **The story**: chapters, quests, goods, places and dialogue, all as data |
| `src/story/Story.ts`, `Coach.ts` | Runs the quests; gives the first-chapter hints |
| `src/people/bonds.ts` | **Friendship**: tastes, stories, presents |
| `src/game/State.ts` | Everything that is saved, in one plain object |
| `src/game/Deliveries.ts` | **The delivery board**: job templates, pay, drop-offs |
| `src/game/Settings.ts` | View, quest notes, sound and so on, kept apart from the save |
| `src/camera/CameraRig.ts` | The one camera; `VIEWS` lists every driving view |
| `src/game/fares.ts` | What a trip pays: by road distance and climb, for jobs and story alike |
| `src/game/goods.ts`, `garage.ts` | **Prices, crops, upgrades and decorations**, all as data |
| `src/game/Garden.ts`, `Fishing.ts`, `Gathering.ts` | The three ways of finding cargo |
| `src/game/Menus.ts` | What each counter and notebook page says; `src/ui/Panel.ts` draws them |
| `tools/people/` | **What people look like**: faces, hair, hats and clothes, sculpted from soft shapes ahead of time. After changing someone's look in `cast.ts`, run `npm run people -- <id>`; `npm run dev` then `/tools/people/look.html?genzo,haru` shows them up close |
| `src/people/bodies/` | The finished sculpts, fetched as people come near. Made by the above; don't edit |
| `src/player/rig.ts` | Skeleton, proportions, and everything a look can say |
| `src/player/` | The rest of a person: sculpting tools, animation, cloth and skin, and the character controller |
| `src/vehicle/Engine.ts` | **How strong the truck is**: torque, gear ratios, shifts. `HANDLING` in `Truck.ts` has grip, brakes and steering |
| `src/cargo/` | Package types and sizes, carrying, placement preview, bed stability |
| `src/interaction/` | Decides the one thing E does right now |
| `src/camera/` | One orbit camera that blends between walking and driving |
| `src/ui/`, `src/style.css` | Delivery slips, speech, letters, portraits, map, and the touch controls |
| `src/Game.ts` | Wires the systems together; where you and the truck start |

The lettering is Zen Maru Gothic (SIL Open Font License, `src/fonts/OFL.txt`), cut down to the characters
the game uses. New Japanese text may need the subset making again.

To bring in real art, replace the insides of `TruckModel`, `CharacterModel` or `createCargoModel`
with a loaded glTF. The rest of the game only uses their small public methods.

Opening the game with `?debug` exposes it as `window.game` and doesn't start the loop, so tests can
step it with `game.update(1 / 60)`. That always starts a fresh game; `?debug=keep` uses the saved one.
