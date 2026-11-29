// Small deterministic RNG (mulberry32) so staged screenshots and the CPU's
// scripted play reproduce exactly from a seed, while live play seeds from time.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A live-play RNG seeded from the clock. */
export function liveRng() {
  return mulberry32((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0);
}
