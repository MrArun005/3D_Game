// Limit the number of frames queued on WebGPU. A busy GPU must slow
// simulation and the DOM speedometer together with the 3D scene.
export function frameGate(device, onStall, resume) {
  const queue = device?.queue;
  let sent = 0, done = 0, lastProgress = 0, checked = 0;
  let missed = false, stalled = false, lost = false;
  const fail = () => {
    if (!lost) onStall('lost');
    lost = true;
  };
  device?.lost?.then(fail, fail);
  function watch(id) {
    queue.onSubmittedWorkDone().then(() => complete(id), fail);
  }
  function complete(id) {
    // A fence covers all earlier submissions. A late notification must
    // never free a slot being used by a newer frame.
    if (lost || id <= done) return;
    done = id;
    lastProgress = performance.now();
    if (stalled && !lost) onStall(null);
    stalled = false;
    // Coalesce missed display ticks. Only wake a loop that had to skip
    // rendering, so a fast GPU never drives an unbounded render loop.
    if (missed && !lost) {
      missed = false;
      resume?.();
    }
  }
  return {
    blocked(now) {
      if (lost) return true;
      if (sent - done < 2) return false;
      missed = true;
      // Check the queue once more if the original callbacks are delayed.
      // Never submit extra frames on timeout alone.
      if (now - lastProgress > 250 && checked !== sent) {
        checked = sent;
        watch(sent);
      }
      if (!stalled && now - lastProgress > 3000) {
        stalled = true;
        onStall('waiting');
      }
      return true;
    },
    submitted() {
      if (!queue?.onSubmittedWorkDone || lost) return;
      if (sent === done) lastProgress = performance.now();
      watch(++sent);
    }
  };
}
