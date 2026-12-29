export default `
.page { height: 100%; display: flex; flex-direction: column; padding: calc(10 * var(--px)); }
.page canvas { flex: 1; width: 100%; min-height: 0; touch-action: none; user-select: none; -webkit-user-select: none; }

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
  header { position: absolute; flex-direction: column; align-items: flex-start; }
  .rope { position: absolute; right: calc(10 * var(--px)); bottom: calc(10 * var(--px)); min-width: calc(110 * var(--px)); min-height: calc(80 * var(--px)); }
}
`;
