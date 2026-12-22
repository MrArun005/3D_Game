/**
 * What the place you are in is called. The plan's districts end at the last
 * block; the railway goes on to the beach, and there "the last district you
 * were in" is wrong. `rail` is world/tokyoRail.js or null.
 *
 * On a platform: the station. At the terminus, its forecourt and the sand:
 * HALSTEAD SANDS. In a train or beside the track, past the last block: the
 * line. Otherwise the district, or null (over water, off the plan).
 */
const LAST = 560;                                   // metres along the line to its last city block
const inPoly = (x, z, ring) => { let on = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [ax, az] = ring[i], [bx, bz] = ring[j]; if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) on = !on; } return on; };
const BESIDE = 260;                                 // metres from the track that still count as beside it (railLand.js: the meadow is 250 m)
export function placeAt(district, rail, x, z) {
  if (rail?.place?.name) return rail.place.name;
  { const b = district.base; if (b) { const dx = x - b.x, dz = z - b.z, c = Math.cos(b.angle), s = Math.sin(b.angle); if (Math.abs(dx * c + dz * s) < b.hw && Math.abs(-dx * s + dz * c) < b.hd) return b.name; } }      // the army base (militaryBase.js)
  if (district.railEnd && inPoly(x, z, district.railEnd)) return 'HALSTEAD SANDS';
  const name = district.districtAt?.(x, z) ?? null;
  if (name || !rail?.route) return name;
  if (rail.at === 'car') return rail.ride?.id === 'metro' ? 'BAY METRO' : 'HARBOUR LINE';
  const line = rail.route.line, s = line.near(x, z).s, p = line.at(s);
  return s > LAST && Math.hypot(p.x - x, p.z - z) < BESIDE ? 'HARBOUR LINE' : null;
}
