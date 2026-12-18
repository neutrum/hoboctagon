# Hoboctagon combat and pacing plan

The goal is a courtyard where you can hear a fight upstairs, blast onto the gallery, land one precise shot and dive into the pub before the return fire. Use Quake II as a reference for the contrast between momentum, heavy impacts and deliberate weapon timing. Keep the scavenging and improvisation central to Hoboctagon.

## What to play now in 0.2

In practice, press **2** on the open pavement. Point down, fire and strafe onto a balcony. Jump just before firing for extra lift. Angle the shot behind you for horizontal thrust. The blast costs health and can finish you off. Switch to **3**, line up two targets and click for an instant shot. Rail shots pass through fighters until they meet solid cover.

The three-metre galleries are the first route to master. The new rail, plasma, rocket and pellet effects are already live. Everything below is proposed tuning for playtests.

## Pass 1 — Get moving and keep moving

- Trial automatic running at 10 units per second, with Shift for quiet walking. Preserve diagonal normalization. Test a 100 ms jump buffer and keep horizontal speed across well-timed landings. Cap ordinary strafe acceleration at 13 units per second. Apply a separate 18-unit cap to blast-assisted horizontal motion.
- Put a marked launch spot just outside each gallery. Give it a clear landing, sightline and exit. Add a one-way drop from the roof to the pub. Block direct roof-to-spawn shots with sheet metal. Leave stairs accessible to anyone saving health.
- Keep instant respawns and the two-second shield that ends on attack. Prefer spawn points hidden from enemy sight. Score candidates by distance to a pickup and distance to combat after rejecting occupied or exposed points.
- Compare three-minute runs with and without the movement changes. Keep the changes if players reach a fight faster and can still reverse or stop precisely at a stair landing.

## Pass 2 — Build while fighting

- Give the starter scrap shooter a single-tap quick build. Tap Q to build the last affordable recipe, hold Q for 180 ms to open the existing wheel. Preview the selected recipe and missing component beside the HUD. Preserve Enter to confirm and Escape to cancel.
- Test a 0.35-second assembly time. Allow firing the old weapon until assembly finishes. Keep the server responsible for inventory and complete the swap atomically. Cancel on death. If both slots are full, require an explicit swap and drop the replaced gun.
- Place complementary parts on intersecting routes. Put an umbrella near the pub exit and a coil on the opposite gallery. Offer a cart frame near the wrecks and a pressure module near the stairwell. Stagger armor and battery spawns by 15 seconds. Use a short local pickup sound before a rare item returns.
- Keep the railgun accurate and loud, with its post-shot cooldown giving an opponent time to duck. Use plasma to deny a doorway, the pressure blaster to punish a rush and rockets for movement or splash. Compare direct-hit damage and self-damage separately.

## Pass 3 — Make hits readable

- Add a sharp local hit click, a lower armor crack and a distinct elimination sting. Play a short mechanical tail after the rail beam. Give incoming rockets an approaching whistle. Duck music briefly for these cues.
- Add a brief weapon kick and ejected brass on scrap fire. Cap persistent impact marks per room view and fade them after six seconds. Keep hit confirmation tied to server events. Keep the crosshair steady, obey screen-shake and blood settings and never freeze the multiplayer simulation for dramatic effect.
- After three quick eliminations, reveal the leader with a short audio callout. Award no damage bonus. Show the closest rival's frag gap beside the timer in the last minute.

## Playtest gates

Run the current build first, then change one pass at a time. Use the same players for paired rounds with two, four and eight participants. Alternate the order. Include a 100 ms round-trip network run. Record session-local counters without player names. These are proposed targets, not measurements.

| Measure | Target | Adjustment if missed |
| --- | --- | --- |
| Median respawn to dealing or receiving damage | 3–6 seconds at 4–8 players | Move spawn cover or shorten the route |
| Deaths within two seconds of spawn | Under 5% | Reject exposed spawn points before reducing protection |
| Three-metre gallery jumps after five attempts | At least 3 successful landings | Adjust impulse or widen the landing |
| Median first successful craft | Under 5 seconds | Improve the quick-build prompt and initial recipe |
| Median time from first hit to frag in one-on-one fights | 0.8–2.5 seconds | Tune damage and cooldowns one weapon at a time |
| Frame time at 640 × 360 on target hardware | 95th percentile below 20 ms | Reduce spark count before changing movement |

Keep tests for blast occlusion, self-eliminations, rail penetration, instant shots and respawns and simultaneous pickup claims. Repeat a 30-frag match and the eight-client soak after any simulation changes.
