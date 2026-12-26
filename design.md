# Design notes

What the game is meant to be, and how to get there. Nothing is settled until the prototype shows it works.

## The idea

You control two climbers on one rope. One holds on while the other climbs, then you swap. The choice is where the one climbing goes:

- Straight above, the rubble lands on their partner.
- Off to the side, a fall swings them across the face.
- Far above means fewer swaps, but a longer fall and a harder jolt on the hold below.

**Pace:** thoughtful, with sudden panics. On good holds you can stop and plan. It shouldn't be very hard.

## Where it is now

A gray wall with solid holds. The climbers move and swap within reach of a hold and the length of the rope. Nobody can fall, and nothing comes loose.

## First: is it fun?

Finish the gray prototype of one wall, with circles for climbers, the three kinds of hold, the rope and falling stones. If catching a fall isn't fun there, art won't fix it. It should also show whether swapping feels like a choice and not a chore, and whether both climbers fit on a phone held sideways.

## Play

- Drag from the climber to a hold and let go, or pick one with the arrows. Tap the other climber to swap.
- Holds are solid, loose (go after a moment) or crumbling (go when you leave).
- The one holding catches a fall if their own hold is good enough, and the one falling can grab something mid-swing.
- Rubble can help too, by clearing the way or uncovering a hold.
- Grip is the short clock, and drains only away from good holds. Cloud rising from the valley is the long one. It could hide the holds instead of ending the climb. Oxygen is only for Everest.

## Peaks

- A handful of designed peaks, with ledges as camps. If both fall, they go back to the last camp, and the cost is the time lost to the cloud.
- Each peak adds one thing, such as loose rock, wind, ice, or kea that steal gear. An endless wall could come later.
- Easy, medium and hard versions of each peak, from one design. Lay out the hard one first, then add holds for the others: rests, second routes, and solid holds beside loose ones.
- Optional goals on each peak, such as no falls, few swaps, or beating the cloud. Few swaps rewards long, risky leads.

**Checking them:** a search over pairs of holds shows whether a peak can be climbed and by how many routes. `test/game.test.ts` has a small one for the first wall. A simulated player, with shaky aim and slow reactions, climbs it many times to show how hard it is: falls, time, and which camps it gets stuck after. It also checks that each version is easier than the last. This needs rules that run without a browser and replay from a seed. Real players still have to confirm what the numbers mean.

## Setting and look

- The Southern Alps, where the rock is known for being loose, with Everest as the last level.
- If Aoraki is a level, it ends just below the top, as Ngāi Tahu ask climbers not to stand on the summit.
- Inspired by Hillary and Tenzing, which the Credits can say. The climbers are fictional, and neither name is used in the game's name or play.
- Two small climbers with a few poses, in bright jackets with a bright rope. The mountain is drawn in code as flat layered ridges, with the light going from dawn to dusk.

## Open

- Whether there are public scores, and for what. The game has none for now.
