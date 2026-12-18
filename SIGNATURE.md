# Hoboctagon design research • The 15-cent launch

**Prototype Zálohomat first.** A can goes into a bottle-return machine and a fighter comes flying out of the courtyard. It costs fifteen cents to launch yourself onto the gallery. It costs nothing to steal someone else's ride.

This is a proposal for a playtest. Version 0.2.3 includes the weapon changes, not these mechanics.

## The moment we want players to retell

Fero shoots an empty can across the parking lot. It bounces off a dumpster into the machine. A scanner beeps. A display lights up **+0,15 €**. Before Fero gets there, Boris steps on the pad and shoots up to the balcony, trailing a tremendous strip of receipt paper. Fero still gets the printed receipt, which reads **VYPLATENÉ INÉMU** — paid to someone else.

Then Fero pulls out the railgun. Boris is still in the air.

## Why this fits

- **A recognizable local joke.** Slovakia's [deposit system administrator](https://slovenskozalohuje.sk/en/o-zalohovani/) confirms the 15-cent return on eligible bottles and cans. Give the machine a familiar scanner sound and a tiny monetary reward for a spectacular physical result. The launch, receipt and theft are fictional. The joke is on the machine and the rivalry, with no caricature of real residents.
- **A setup another player can ruin.** The [official Cashout rules for The Finals](https://www.reachthefinals.com/cash-out) give opponents an opportunity to steal a deposit. Borrow the tension for a second or two. Keep frags as the only win condition and never make players guard a timer.
- **A consequence players discover.** [SMG Studio's account of Moving Out playtests](https://blog.playstation.com/2020/04/27/how-playtesting-improved-moving-out-out-on-ps4-today/) describes how observing players led to the co-throw mechanic. Watch whether people deliberately set up a second theft, try bank shots or bait a rival onto the pad. Those behaviors matter more than a first laugh.
- **Sound that responds to skill.** [The audio designers of Nour](https://blog.playstation.com/2021/03/17/nour-play-with-your-foods-sous-chef-an-interactive-soundtrack/) describe using the frequency and sequence of player actions to shape music. Use a scanner beep for the deposit, a cash drawer clack on launch and one descending register chirp on a theft. Keep gunfire audible and make every cue readable with sound muted.

These are design inferences from the sources, not evidence that the proposed combination will work. No claim of worldwide novelty is intended.

## First playable experiment

1. Place one machine and a painted yellow pad at the courtyard edge near the east gallery. Put three bright, oversized empty cans in sight, separate from canned food. No inventory slot, menu or new key.
2. Shots and wrench hits push a can along the ground. Rockets add lateral force. Use a forgiving intake a metre wide. Simulate cans on the server, with limited bounce, no player collision and a reset if stranded. Ordinary shots must still hit fighters behind a can.
3. A deposit arms the pad for four seconds. The first player to **enter** the lit pad launches toward the gallery. A player already standing on it has to step off and back on. One deposit powers one ride. Reject extra cans while lit, reward no extra frags and reset the machine after six seconds.
4. Reuse the game's existing airborne control. Start with 13 units per second upward and 6 toward the gallery. Test ceiling clearance and landing before tuning. No self-damage, stun, forced camera rotation or invulnerability. The pad is predictable enough to invite an airborne rail shot.
5. On a stolen ride, print the receipt beside the machine for two seconds. Give the depositor a small on-screen receipt without covering the sights. Keep it out of the kill feed. The receipt is cosmetic, generated locally from one server event.
6. Resolve simultaneous entries by earliest swept crossing time, breaking exact ties by stable player ID. Remove armed states on round reset. Leave the feature disabled outside the test room until it passes.

## Other candidates

| Rank | Idea | What the player can do | Main risk |
| --- | --- | --- | --- |
| 1 | Zálohomat | Bank a can, steal a launch or ambush the thief | Intake must be easy to hit at full speed |
| 2 | The Last Shopping Cart | Shoot a runaway cart to redirect a pile of dropped loot. A squeaky wheel gives away its position. | Moving loot can frustrate players who just earned it |
| 3 | Domová schôdza, the residents' meeting | A fictional building loudspeaker issues a dry noise complaint after a spectacular sequence of blasts. The round-end board itemizes the property damage. | Repeating a line quickly kills the joke. Cap it at one per round |

Start with one machine. The cart is the fallback if players enjoy redirecting objects but rarely use the pad. Save the loudspeaker for a later sound pass.

## Decide after six short rounds

Use the same four to eight players in alternating three-minute rounds with and without the machine. Give no spoken instructions in the first round. Ask each player privately what they remember and what caused it.

- Keep it if at least half the group can explain it unaided, two different people deliberately repeat a trick and at least one player retells a theft or midair ambush.
- Retune if median time between fights rises by more than 10%, players wait on the pad, or one spawn consistently controls it. Move the cans before increasing the reward.
- Cut it if it only works as a scripted gag. Do not solve low engagement by adding score multipliers or longer interruptions.
