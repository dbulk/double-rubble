export default `
.start { --fg: #fff; --bg: #1b2130; --key: #2c3446; --line: #4b566c; }
.start h1 svg { width: min(82cqw, 84cqh); }
header button { min-width: calc(66 * var(--px)); }
.page { height: 100%; display: flex; flex-direction: column; padding: calc(10 * var(--px)); }
.page canvas { flex: 1; width: 100%; min-height: 0; touch-action: none; user-select: none; -webkit-user-select: none; }

.walls { display: flex; align-items: center; justify-content: center; }
.walls p { width: calc(190 * var(--px)); margin: 0; }
.walls :is(b, small) { display: block; }
.walls small { opacity: .85; }
.under .walls button { width: calc(44 * var(--px)); padding: 0; font-size: calc(26 * var(--px)); }
.climbers p { width: 100%; margin: 0; font-size: calc(15 * var(--px)); opacity: .85; }
.under .climbers button { width: calc(52 * var(--px)); height: calc(52 * var(--px)); padding: 0; overflow: hidden; }
.start .climbers canvas { position: static; display: block; border-radius: calc(2 * var(--px)); }
.under .climbers button { border: calc(4 * var(--px)) solid transparent; background: #8d979f; }
.under .climbers [aria-pressed=true] { border-color: var(--accent); background: #cfe2f7; }
@container (max-height: 400px) {
  .climbers p { display: none; }
  .under .climbers button { width: calc(44 * var(--px)); height: calc(44 * var(--px)); }
}

/* Held down, so it has to be easy to find without looking */
.rope {
  align-self: center;
  min-width: calc(180 * var(--px));
  min-height: calc(56 * var(--px));
  margin-top: calc(8 * var(--px));
  font-size: calc(18 * var(--px));
  touch-action: none;
  -webkit-touch-callout: none;
}

/* In a wide box the name and buttons go beside the wall, which gets the whole height */
@container (min-aspect-ratio: 16/10) {
  header { position: absolute; flex-direction: column; align-items: flex-start; padding: calc(8 * var(--px)); }
  header h1 { color: #fff; text-shadow: 0 1px 4px rgb(0 0 0 / .7); }
  .rope { position: absolute; right: calc(10 * var(--px)); bottom: calc(10 * var(--px)); min-width: calc(110 * var(--px)); min-height: calc(80 * var(--px)); }
}
`;
