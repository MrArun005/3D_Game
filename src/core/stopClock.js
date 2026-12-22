/**
 * The world's clock, for a real pause. Lap times, cooldowns, who saw you when:
 * a dozen modules read performance.now(), and none of it may run while the menu
 * is up. stop() holds it, start() goes on from the same millisecond, so a pause
 * takes no time at all for anyone who asks. Boot never touches it.
 */
export function stopClock(perf = globalThis.performance) {
  const real = perf.now.bind(perf);
  let off = 0, held = null;
  return {
    get held() { return held !== null; },
    stop() {
      if (held !== null) return;
      held = real() - off;
      perf.now = () => held ?? real() - off;
    },
    start() {
      if (held === null) return;
      off = real() - held; held = null;
    },
  };
}
