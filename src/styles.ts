export default `
.start { --fg: #fff; --bg: #1b2130; --key: #2c3446; --line: #4b566c; }
.start h1 svg { width: min(82cqw, 84cqh); }
header button { min-width: calc(66 * var(--px)); border: calc(2 * var(--px)) solid #4b566c; }
.page { --fg: #fff; --key: #2c3446; height: 100%; background: #1b2130; color: var(--fg); display: flex; flex-direction: column; padding: calc(10 * var(--px)); }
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

/* Held down, so it has to be easy to find without looking: in the corner by a thumb, whatever the shape of the box */
.page .rope {
  position: absolute;
  right: calc(20 * var(--px));
  bottom: calc(34 * var(--px));
  width: calc(88 * var(--px));
  height: calc(88 * var(--px));
  padding: 0;
  border-radius: 50%;
  background: none;
  touch-action: none;
  -webkit-touch-callout: none;
}
.rope svg { display: block; width: 100%; height: 100%; filter: drop-shadow(0 calc(3 * var(--px)) calc(3 * var(--px)) rgb(0 0 0 / .5)); }
.rope:active svg { transform: scale(.93); }
.page .rope[aria-disabled=true] { opacity: 1; }
.rope[aria-disabled=true] svg { filter: grayscale(1) brightness(.75); opacity: .7; }
.rope :is(.up, .down) { display: none; }
.rope.pulls .up, .rope.lowers .down { display: inline; }
.rope.pulls.lowers .up { transform: translate(-7px) rotate(180deg) scale(.7); }
.rope.pulls.lowers .down { transform: translate(7px) scale(.7); }
.rope.paying .turns { animation: pay 1.2s linear infinite; }
@keyframes pay { to { transform: rotate(-360deg); } }
@media (prefers-reduced-motion: reduce) { .rope.paying .turns { animation: none; } }
.rope span {
  position: absolute;
  top: calc(100% - 4 * var(--px));
  left: 50%;
  transform: translateX(-50%);
  color: #fff;
  font-size: calc(14 * var(--px));
  line-height: 1.5;
  white-space: nowrap;
  padding: 0 calc(7 * var(--px));
  border-radius: calc(4 * var(--px));
  background: #23282d;
}
.rope kbd {
  position: absolute;
  top: 0;
  left: 0;
  min-width: calc(26 * var(--px));
  border: calc(2 * var(--px)) solid #23282d;
  border-bottom-width: calc(5 * var(--px));
  border-radius: calc(6 * var(--px));
  background: #fff;
  color: #23282d;
  font: 700 calc(14 * var(--px))/1.4 system-ui, sans-serif;
}
@media not (any-hover: hover) { .rope kbd { display: none; } } /* a phone has no keys */
/* Clear of the hint along the bottom, which takes the whole width of a narrow box */
@container (max-width: 800px) and (max-aspect-ratio: 16/10) { .page .rope { bottom: calc(80 * var(--px)); } }

/* In a wide box the name and buttons go beside the wall, which gets the whole height */
@container (min-aspect-ratio: 16/10) {
  header { position: absolute; flex-direction: column; align-items: flex-start; padding: calc(8 * var(--px)); }
  header h1 { color: #fff; text-shadow: 0 1px 4px rgb(0 0 0 / .7); }
}
`;
