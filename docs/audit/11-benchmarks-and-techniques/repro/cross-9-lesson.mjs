/* 9-14: four tries in a row at several frame rates. First: git show origin/fix/find-the-features:src/game/tryIt.js > tryIt.mjs beside this file. */
import { TryIt } from './tryIt.mjs';
const F = { foot: true, riding: true, air: false, ramp: false, flip: 0, crashed: false, wet: false, speed: 9, fast: false, gone: 0 };
for (const [n, dts] of [['120', [1/120]], ['60', [1/60]], ['51', [1/51]], ['50', [1/50]], ['30', [1/30]], ['30 with one 10 ms frame as the wheel meets the ramp', [1/30], .010]]) {
  const t = new TryIt(), out = []; const short = n.includes('one') ? .010 : null;
  for (let k = 0; k < 4; k++) { t.start('stunts'); let s = 0, dt = dts[0], r = null, seen = 0; for (let i = 0; i < 2000 && !['landed', 'flat', 'crash'].includes(r); i++) { const ramp = s > 1 && s <= 1.4, air = s > 1.4 && s < 2.4, flip = s <= 1.4 ? 0 : Math.min(6.2, (s - 1.4) * 6.5); const d = short && t.step === 'flip' && !seen++ ? short : dt; r = t.update(d, { ...F, ramp, air, flip }); s += d; } out.push(`${r}@${s.toFixed(2)}s`); }
  console.log(n, 'fps:', out.join(', '));
}
