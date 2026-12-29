# Design notes

What the game is meant to be, and how to get there. Nothing is settled until the prototype shows it works.

## The idea

You control two climbers on one rope. One holds on while the other climbs, then you swap. The choice is where the one climbing goes:

- Straight above, the rubble lands on their partner.
- Off to the side, a fall swings them across the face.
- Far above means fewer swaps, but a longer fall and a harder jolt on the hold below.

**Pace:** thoughtful, with sudden panics. On good holds you can stop and plan. It shouldn't be very hard.

## Where it is now

A wall 22 meters high with a camp halfway and simple jointed climbers. `src/mountain.ts` draws the mountains, `src/cliff.ts` the face, once for each size it's shown at, and `src/rocks.ts` the holds. The face is calm and dark around the holds, and only they have a dark line round them. Each kind of hold has its own shape as well as color. Holds far out to the sides, too far to climb to, keep it from looking like a track. Its holds are in groups too far apart to climb between.

- Hold the Rope button to lower the climber who's below, and release to set the rope. They run to and fro, and the swing gets wider. Click the wall to let go, and they fly on as they were going, to a hold or to their death.
- So there are two choices, how far down and when, while the one holding on gets tired. Pull up, on the same button, calls it off: the other hangs just below, ready to swing again. It takes grip, more on a longer rope, so there's a point where it's too late. When the grip runs out, they drop the other. Two never share a hold, except a ledge.
- Three lives, back to three at a camp. Whoever dies comes back to hang below their partner, the same as when a swing is called off. That goes for a ledge too, which they then have to climb onto. With none left, it's back to the camp.
- A throw lands lower than the one holding on, or level at best. Height comes from climbing the next group of holds.
- One rope with two limits, close together: 4.5 meters for a swing and 5.5 between two on the wall, so jumping off gains a little. Holds further than that from the one holding on fade during a swing, and can't be grabbed.
- The rope only gets longer while it's let out, and stops at the end. Full length works from every hold on this wall that's high enough. A later one could need a shorter rope.
- `test/player.ts` works out how long there is to let go for each gap, which is about 0.4 seconds for most on a full rope.

Two versions didn't work: climbing from hold to hold with falls caught by themselves, which played as clicking in order, and working the rope in and out to build a swing, which nobody could control.

The numbers to change are at the top of `src/game.ts`.

How it moves is only drawing, in `src/motion.ts`, `src/rope.ts` and `src/figure.ts`, and follows the rules without changing them. In a swing and in flight the body is where the rules have it, as players time by that, and only the limbs and rope are for show. When both are on holds they're drawn within half a meter of where the rules have them, as that's how far off a click can be. The numbers for how it feels are at the top of `src/motion.ts`.

## First: is it fun?

Finish the gray prototype of one wall, with circles for climbers, the three kinds of hold, the rope and falling stones. If letting go of a swing isn't fun there, art won't fix it. It should also show whether swapping feels like a choice and not a chore, and whether both climbers fit on a phone held sideways.

## Play

- Tap a hold to climb to it, or pick one with the arrows. Hold the Rope button to lower a climber, and tap the wall to let go.
- Holds are solid, loose (go after a moment) or crumbling (go when you leave).
- The one holding catches a fall if their own hold is good enough, and the one falling can grab something mid-swing.
- Rubble can help too, by clearing the way or uncovering a hold.
- Grip is the short clock, and drains only away from good holds. Cloud rising from the valley is the long one. It could hide the holds instead of ending the climb. Oxygen is only for Everest.

## Peaks

- A handful of designed peaks, with ledges as camps. If both fall, they go back to the last camp, and the cost is the time lost to the cloud.
- Each peak adds one thing, such as loose rock, wind, ice, or kea that steal gear. An endless wall could come later.
- Easy, medium and hard versions of each peak, from one design. Lay out the hard one first, then add holds for the others: rests, second routes, and solid holds beside loose ones.
- Optional goals on each peak, such as no falls, few swaps, or beating the cloud. Few swaps rewards long, risky leads.

**Checking them:** a search over pairs of holds shows whether a peak can be climbed and by how many routes. `test/player.ts` has one, and a simple simulated player for the first wall. A better one, with shaky aim and slow reactions, climbs it many times to show how hard it is: falls, time, and which camps it gets stuck after. It also checks that each version is easier than the last. This needs rules that run without a browser and replay from a seed. Real players still have to confirm what the numbers mean.

## Setting and look

- The Southern Alps, where the rock is known for being loose, with Everest as the last level.
- If Aoraki is a level, it ends just below the top, as Ngāi Tahu ask climbers not to stand on the summit.
- Inspired by Hillary and Tenzing, which the Credits can say. The climbers are fictional, and neither name is used in the game's name or play.
- Two small climbers, picked from six with different builds, skin, hair and gear, in bright jackets with a bright rope. They only look different, and all climb the same. One looks like Hillary. Each is made of gear and a build first, with skin and hair mixed in, so nobody is one trait standing for a group. They're labeled by what they wear. The mountain is drawn in code as flat layered ridges, with the light going from dawn to dusk.

## Open

- Whether better movement is enough to make it fun, or the moves need more to them. If it feels alive now, the mountain, light and jackets come next. If not, it's the moves. Most of a swing is about 5 seconds of waiting for one click. Two ideas:
  - A spike that catches the rope, so the swing tightens and speeds up around it. That would also make walls where the longest rope is the wrong choice.
  - A grab at the edge of reach is one-handed, and they dangle until another click gets a proper hold. Near misses would be the exciting part.
- Whether there are public scores, and for what. The game has none for now.
