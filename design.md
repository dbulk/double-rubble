# Design notes

What the game is meant to be, and how to get there. Nothing is settled until the prototype shows it works.

## The idea

You control two climbers on one rope. One holds on while the other climbs, then you swap. The choice is where the one climbing goes:

- Straight above, the rubble lands on their partner.
- Off to the side, a fall swings them across the face.
- Far above means fewer swaps, but a longer fall and a harder jolt on the hold below.

**Pace:** thoughtful, with sudden panics. On good holds you can stop and plan. It shouldn't be very hard.

## Where it is now

Twenty walls, from 17 to 52 meters high, and simple jointed climbers. A wall is everything about a level: holds, spikes and scenery. `src/wall.ts` says what's in one, and `src/walls.ts` has them all. `src/mountain.ts` draws the mountains, `src/cliff.ts` the face, in sections 2 meters tall so a wall can be any height, and `src/rocks.ts` the holds. The face is calm and dark around the holds, and only they have a dark line round them. Each kind of hold has its own shape as well as color. Holds far out to the sides, too far to climb to, keep it from looking like a track. Its holds are in groups too far apart to climb between.

- Hold the rope button to lower the climber who's below, and release to set the rope. They run to and fro, and the swing gets wider. Click the wall to let go, and they fly on as they were going, to a hold or to their death.
- So there are two choices, how far down and when, while the one holding on gets tired. Pull up, on the same button, calls it off: the other hangs just below, ready to swing again. It takes grip, more on a longer rope, so there's a point where it's too late. When the grip runs out, they drop the other. Two never share a hold, except a ledge.
- Only one has to jump. Once across, they tap the rope button to pull up the other, which costs grip. That was always possible by lowering and pulling up, so it's now the way it's meant to be done.
- Climbing takes grip and holding on gives it back, so swapping lets one rest. Someone hanging below slows the rest and limits it, and being pulled up doesn't refill it. A swing needs half a grip to start.
- Someone who just misses a hold gets one hand on it, and slips after 1.6 seconds without a click. Their partner may still catch them.
- A spike catches the rope, and they go on round it, running harder. It throws them nearly level with the one holding on, which no plain swing does. The way off the camp needs one, and there's a short cut round another.
- Three lives, back to three at a camp, but not by going back with the Camp button. Whoever dies comes back to hang below their partner, the same as when a swing is called off. That goes for a ledge too, which they then have to climb onto. With none left, it's back to the camp.
- A throw lands lower than the one holding on, unless there's a spike. Height comes from climbing the next group of holds.
- One rope with two limits, close together: 4.5 meters for a swing and 5.5 between two on the wall, so jumping off gains a little. Holds further than that from the one holding on fade during a swing, and can't be grabbed.
- The rope only gets longer while it's let out, and stops at the end. Full length works from every hold on the first wall that's high enough.
- `test/player.ts` works out how long there is to let go for each gap, which is 0.5 to 1 second at the best length of rope. Some come on the first pass, after about 1.5 seconds, and others only on the second, after 5 or 6.

The walls after the first get harder by leading the wrong way, more than by having less to hold:

- A tower with nothing at the top, so they climb back down to where the way on is. A camp can be up one of these too.
- A way that goes up, over and down before it goes on, or a camp where the only way is down.
- Bad holds that break behind them, with a choice before it. The wrong one is a dead end that only Camp gets them out of.
- A wall that needs its bad holds has `spares` set, so that random rockfall leaves them alone. Otherwise bad luck would send players back to camp, and not a wrong turn. What the climbers break still takes the holds below.
- `test/survey.ts` looks at every place both can get to. It finds how far down the way goes, how far back a wrong turn is, and how high a dead end goes. `test/each-wall.ts` holds each wall to what it's about, and to at least 0.3 seconds to let go in for each jump.
- They open one at a time: each wall climbed opens the next, and any that are open can be picked on the start screen.

Two versions didn't work: climbing from hold to hold with falls caught by themselves, which played as clicking in order, and working the rope in and out to build a swing, which nobody could control.

The numbers to change are at the top of `src/game.ts`, and of `src/swing.ts` for the swing.

How it moves is only drawing, in `src/motion.ts`, `src/rope.ts` and `src/figure.ts`, and follows the rules without changing them. In a swing and in flight the body is where the rules have it, as players time by that, and only the limbs and rope are for show. When both are on holds they're drawn within half a meter of where the rules have them, as that's how far off a click can be. The numbers for how it feels are at the top of `src/motion.ts`.

## First: is it fun?

Finish the gray prototype of one wall, with circles for climbers, the three kinds of hold, the rope and falling stones. If letting go of a swing isn't fun there, art won't fix it. It should also show whether swapping feels like a choice and not a chore, and whether both climbers fit on a phone held sideways.

## Play

- Tap a hold to climb to it, or pick one with the arrows. Hold the rope button to lower a climber, and tap the wall to let go.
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

- Whether the walls are in the right order. It goes by the simulated player, who always knows the way, so it can't say how confusing a wall is.
- Whether it's fun now, with spikes, one-handed grabs and a rest that matters. The simulated player says what can be done, not how it feels.
- Whether there are public scores, and for what. The game has none for now.
