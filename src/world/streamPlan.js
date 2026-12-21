// Project three seconds of travel, limited to one extra row per axis.
// Never load an entire outer ring just because the driver stopped.
export function leadCell(position, velocity, size) {
  const current = Math.floor(position / size);
  if (Math.abs(velocity) < 2) return current;
  const ahead = Math.floor((position + 3 * velocity) / size);
  return Math.max(current - 1, Math.min(current + 1, ahead));
}

export function streamPlan(ix, iz, aheadX, aheadZ, radius) {
  const cells = [];
  for (let cx = Math.min(ix, aheadX) - radius; cx <= Math.max(ix, aheadX) + radius; cx++) {
    for (let cz = Math.min(iz, aheadZ) - radius; cz <= Math.max(iz, aheadZ) + radius; cz++) {
      const dx = cx - ix, dz = cz - iz;
      const near = Math.max(Math.abs(dx), Math.abs(dz)) <= radius;
      const ahead = Math.max(Math.abs(cx - aheadX), Math.abs(cz - aheadZ)) <= radius;
      if (!near && !ahead) continue;
      const d = dx * dx + dz * dz;
      // Complete the current neighbourhood first, then the centre of the next street.
      cells.push({ k: `${cx},${cz}`, cx, cz, d, priority: near ? d : 100 + (cx - aheadX) ** 2 + (cz - aheadZ) ** 2 });
    }
  }
  return cells.sort((a, b) => a.priority - b.priority);
}

// Keep recently crossed borders warm for turns and short reversals.
export function retainAxis(cell, position, ahead, radius, size) {
  const distance = Math.max(cell * size - position, position - (cell + 1) * size);
  return distance <= radius * size + 40 || Math.abs(cell - ahead) <= radius;
}

// A live WebGPU bundle may reference buffers from a retired neighbour.
// Invalidate one surviving recording per tick. Keep each batch's buffers
// until every dependent bundle has been invalidated, including hidden ones.
export class BlockRetirement {
  batches = [];
  enqueue(chunks, resources) {
    if (!resources.length) return;
    const bundles = Array.from(chunks.values()).filter(g => g.isBundleGroup);
    this.batches.push({bundles, resources});
  }
  tick(budgetMs = 0.7) {
    if (!this.batches.length) return;
    const deadline = performance.now() + budgetMs;
    const {bundles, resources} = this.batches[0];
    while (bundles.length) {
      const g = bundles.pop();
      if (g.userData.dead) continue;
      g.needsUpdate = true;
      return;
    }
    while (resources.length && performance.now() < deadline) resources.pop().dispose();
    if (!resources.length) this.batches.shift();
  }
}
