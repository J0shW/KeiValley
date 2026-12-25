# Kei Truck Island

A cozy driving prototype: walk around a small Japanese island, load crates into a rusty
Subaru Sambar, run favours for the villagers, and take the coast road. Three.js, TypeScript, Vite and Rapier. Every model, texture and
sound is generated in code.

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
| R | Turn the box you're carrying | Reset the truck |
| H | | Horn |
| T | Skip to morning, noon, evening or night | Same |
| N | Change the weather | Same |

On a phone or tablet, touch controls appear instead: the left thumb moves or steers (push the stick
to its edge to run), dragging elsewhere looks around, and the buttons on the right change with what
you're doing. Tap the prompt to pick up, set down, get in or get out.

Tab hides the guide and M mutes. While carrying, aim with the mouse: the outline shows where the
box will rest. Over the truck it squares up to the bed and snaps beside other boxes.

## Favours

People with a speech bubble need something moved. The note in the corner lists what, who it's for
and which way; set the goods down inside the chalk circle, then tell the person waiting. Start with
Haru, next to where you begin. Seven favours lead to the harbour festival. Progress isn't saved.

## Time and weather

A day lasts about 22 minutes. The weather drifts between fair, cloudy, overcast, rain, storm and
mist, and wet roads have less grip. `?time=21&weather=rain` in the address starts you there. On a phone, tap the
clock to skip ahead.

## Where things live

| Path | What it does |
|---|---|
| `src/world/layout.ts` | **The map**: coast, hills, roads, paddies, buildings, groves, place names |
| `src/world/` | Turns that layout into terrain, roads, buildings, plants, sea and sky |
| `src/world/Weather.ts` | **Clock and weather**: what each kind does, what follows what, light through the day |
| `src/vehicle/Truck.ts` | Driving physics. `HANDLING` at the top holds every tuning value |
| `src/vehicle/TruckModel.ts` | The truck's look and shared dimensions (`TRUCK`), modelled on a 1992 Sambar |
| `src/vehicle/wear.ts` | Rust, scratches, dents and dust on the truck |
| `src/people/cast.ts` | **Who lives here**: looks, places, small talk |
| `src/people/favours-list.ts` | **The favours**: goods, places and dialogue, all as data |
| `src/player/` | Character controller, and the procedurally animated model |
| `src/cargo/` | Package types and sizes, carrying, placement preview, bed stability |
| `src/interaction/` | Decides the one thing E does right now |
| `src/camera/` | One orbit camera that blends between walking and driving |
| `src/ui/` | Prompts and guide, and the on-screen touch controls |
| `src/Game.ts` | Wires the systems together; spawn points for cargo |

To bring in real art, replace the insides of `TruckModel`, `CharacterModel` or `createCargoModel`
with a loaded glTF. The rest of the game only uses their small public methods.

Opening the game with `?debug` exposes it as `window.game` and doesn't start the loop, so tests can
step it with `game.update(1 / 60)`.
