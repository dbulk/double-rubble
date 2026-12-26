export default `
.page { height: 100%; display: flex; flex-direction: column; padding: calc(10 * var(--px)); }
.page canvas { flex: 1; width: 100%; min-height: 0; touch-action: none; user-select: none; -webkit-user-select: none; }

/* In a wide box the name and buttons go beside the wall, which gets the whole height */
@container (min-aspect-ratio: 16/10) {
  .page { flex-direction: row; gap: calc(10 * var(--px)); }
  header { flex-direction: column; align-items: flex-start; }
  .page canvas { width: 0; height: 100%; }
}
`;
