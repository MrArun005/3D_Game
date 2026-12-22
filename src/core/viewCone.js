/**
 * "Can the lens see this ball?" in one dot product (2026-12-22): a cone round
 * the camera's own direction, wide enough for the corners of the picture plus
 * `pad` radians. Pure numbers, no allocation after the first call.
 */
export class ViewCone {
  constructor(pad = 0.06) { this.pad = pad; this.on = false; this.x = this.y = this.z = this.fx = this.fy = this.fz = 0; this.cos = -1; this.sin = 0; }
  /** Read a three camera whose matrixWorld is up to date. */
  from(camera) {
    const e = camera.matrixWorld.elements, t = Math.tan((camera.fov * Math.PI) / 360) / (camera.zoom || 1);
    const half = Math.min(Math.PI / 2, Math.atan(t * Math.hypot(1, camera.aspect)) + this.pad), n = Math.hypot(e[8], e[9], e[10]) || 1;
    this.x = e[12]; this.y = e[13]; this.z = e[14]; this.fx = -e[8] / n; this.fy = -e[9] / n; this.fz = -e[10] / n;
    this.cos = Math.cos(half); this.sin = Math.sin(half); this.on = true;
    return this;
  }
  /** False only when a ball of radius r at (x, y, z) is wholly outside the cone. */
  sees(x, y, z, r) {
    if (!this.on) return true;
    const dx = x - this.x, dy = y - this.y, dz = z - this.z, along = dx * this.fx + dy * this.fy + dz * this.fz;
    const d2 = dx * dx + dy * dy + dz * dz; if (d2 <= r * r) return true;
    const side = Math.sqrt(Math.max(0, d2 - along * along));
    return side * this.cos - along * this.sin <= r;
  }
}
