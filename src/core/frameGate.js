// Limit the number of frames queued on WebGPU. A busy GPU must slow
// simulation and the DOM speedometer together with the 3D scene.
export function frameGate(device, onStall) {
  const queue = device?.queue;
  let pending = 0, lastProgress = 0, stalled = false, lost = false;
  const fail = () => {
    if (!lost) onStall('lost');
    lost = true;
  };
  device?.lost?.then(fail, fail);
  function complete() {
    pending--;
    lastProgress = performance.now();
    if (stalled && !lost) onStall(null);
    stalled = false;
  }
  return {
    blocked(now) {
      if (lost) return true;
      if (pending < 2) return false;
      if (!stalled && now - lastProgress > 3000) {
        stalled = true;
        onStall('waiting');
      }
      return true;
    },
    submitted() {
      if (!queue?.onSubmittedWorkDone || lost) return;
      if (!pending++) lastProgress = performance.now();
      queue.onSubmittedWorkDone().then(complete, fail);
    }
  };
}
