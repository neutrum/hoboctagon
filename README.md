# Hoboctagon

A browser deathmatch for two to eight players in an original, fictionalized Bratislava courtyard. Solo practice includes a CPU opponent. All players get the same stats.

## Play locally

Use Node.js 24 and npm. From this directory run

```sh
npm ci
npm run build
npm start
```

Open [localhost:8787](http://localhost:8787) in a WebGL 2 browser. Mouse and keyboard players can share rooms with players on phones and tablets. For development, run `npm run dev` instead of building and starting separately. Restart it after editing server or shared simulation code.

- **Solo practice** starts an untimed fight against Rudo with The Landlord in slot 2 and the Slovak Railgun in slot 3. Drop an equipped gun with G or the **Drop** button in **Craft** to free a slot.
- **Create room** starts a private warmup. Press Esc or tap the pause icon to copy an invite link or read the six-character room code. The second player starts a fresh round.
- **Join room** accepts the code on the same server. An invite URL pre-fills it. Each round ends at 30 frags or ten minutes. A tie continues until one player leads. The results stay up for 15 seconds before the next round.

An invitation with `localhost` only works on that computer. For LAN play, open the host computer's LAN address on port 8787 before copying the link. Internet play requires a reachable host. No public game service or accounts are included.

## Touch controls

On phones and tablets with a primary touch screen, the game shows touch controls automatically. Both orientations work. Landscape gives you more room to see approaching players.

- Drag the left stick to move. Push it to the outer ring to sprint.
- Drag on open space to aim. You can also drag on **Fire** or **Alt** while shooting. **Alt** is the slower heavy attack. Adjust aim sensitivity in Settings.
- Tap **Jump** to jump or **Load** to reload. Aim down and fire The Landlord at your feet to rocket jump.
- Tap a numbered weapon along the bottom to equip it. Open **Craft** to select parts and build. To free a slot, equip a gun and tap **Drop** inside **Craft**. Hold **Take** as you approach a dropped weapon.
- Hold the trophy for scores. Tap the pause icon for the invite link, settings or the option to leave. The server keeps running while the menu is open.

## Mouse and keyboard

| Input | Action |
| --- | --- |
| Mouse, WASD | Aim and move |
| Left Shift, Space | Sprint and jump |
| Left / right mouse | Primary / slower heavy attack. Railgun fires instantly |
| Q | Open or close crafting. Keep moving with WASD |
| Enter | Build the selected combination |
| 1 / 2 / 3 | Wrench / first gun / second gun |
| R / G | Reload / drop the equipped gun |
| E | Take a dropped gun when a slot is free |
| Tab | Hold to see frags, deaths, K/D and ping |
| Esc | Match menu, settings and invite link |

Click inside the game if the mouse is free after returning to the tab. Opening a menu doesn't pause the server.

## Crafting

In multiplayer you start with a wrench, a pipe and a scrap shooter. Press **Q then Enter** or tap **Craft** and **Build** to make your first gun. Crafting takes 0.75 seconds. Walk over cases to collect more parts, health, armor or ammo. Use the wheel to select a base, a module and optionally a modifier. Click the selected modifier again to remove it. You can carry two crafted guns. Drop one before making a third.

| Base | Scrap shooter | Pressure blaster | Electric coil |
| --- | --- | --- | --- |
| Pipe | Dôchodca 3000 | Bratislava Blaster | Tesco Thunder |
| Umbrella | Rainmaker | Storm Drain | Slovak Railgun |
| Cart frame | Cart Cannon | The Landlord | Plasma Vortex |

Tape increases magazine capacity, a spring increases fire rate and a battery increases damage. Aim The Landlord at your feet to rocket jump. Jump just before shooting for extra height or aim slightly behind you to carry speed across the courtyard. The blast costs health. Click once with the Slovak Railgun to pierce aligned fighters. Solid cover stops the beam. Tesco Thunder chains to nearby opponents. Plasma Vortex fires fast violet orbs.

Eliminations give one frag. Self-eliminations cost one. Death drops the active gun and half of unused scrap rounded down. You respawn immediately with two seconds of protection that ends on attack.

## Run one server

`npm start` serves the production bundle and accepts WebSockets at `/play`. Set `PORT` to change 8787 and `HOST` to change the default binding of `0.0.0.0`. Use `HOST=127.0.0.1` for loopback only. A container build is included.

```sh
docker build -t hoboctagon .
docker run --rm -p 8787:8787 hoboctagon
```

For remote friends, use an HTTPS reverse proxy that supports WebSocket upgrades and forwards both paths to the same process. Use a single instance. Rooms live in memory. An unexpected disconnect reserves a seat for 30 seconds for automatic reconnection. Leaving via the menu releases it immediately. Server restarts discard matches. `GET /health` reports the number of rooms.

This is a prototype for friend groups. Room codes are invitations, not authentication. Before opening an unrestricted public service, add edge rate limits, moderation and an appropriate identity system.

## Check the game

- `npm test` runs the simulation suite without a running server.
- Run the following against a separate, running production server at the default URL or set the `URL` environment variable.
- `npm run smoke` uses headless Chromium and saves screenshots under `test-results/`. Run `npx playwright install chromium` first if the browser is missing.
- `npm run touch` runs touch-enabled Chromium in both orientations, checks simultaneous movement, aiming, jumping and shooting, and joins a touch player and a desktop player in one room.
- `npm run network` checks two clients with 100 ms artificial round-trip delay, a shared frag, reconnects and room capacity. Set `FULL_MATCH=1` for a 30-frag round and automatic restart.
- `npm run soak` runs eight scripted clients for 30 minutes plus room cleanup. Set `SECONDS` to override the duration. Run against an idle test instance so the before/after room counts are meaningful.

Run `npm run arsenal` against the server to check single-click firing, jumping and the crafting sprites in Chromium. See [the combat and pacing plan](PACING.md) for the next playtest.

Run `node tests/poses.mjs` with the development server running to compare all nine guns at rest and at peak recoil. See [the design research](SIGNATURE.md) for a proposed bottle-return launch pad.

## Implementation notes

The browser predicts local motion and interpolates remote players. The authoritative Node process simulates 60 fixed steps per second and sends 20 snapshots per second. Both sides use the same arena solids. The client renders the world using Three.js, layered pixel weapons, directional sprites and synthesized Web Audio. Optional spoken lines use a local English system voice when available.

`packages/shared.ts` defines the protocol and the results sink for future persistent profiles. Nicknames, selected fighters and preferences stay in the local browser. Scores are session-only. Battle royale and permanent profiles are deferred.

The [municipal building record](https://zastupitelstvo.bratislava.sk/data/att/70313.pdf#page=13) and [Pentagon photo collection](https://commons.wikimedia.org/wiki/Category:Pentagon_(Bratislava)) informed the setting. The map uses invented combat routes and compressed elevations. The fighters and stories are fictional. All menu, character and weapon illustrations are original generated assets. Environment textures and sounds are procedural.
