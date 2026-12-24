// collision.js resolveObstacles when a hull circle and a solid share one centre.   node t8-same-spot.mjs <worktree>
import path from 'node:path'; const { resolveObstacles } = await import(path.resolve(process.argv[2]) + '/src/vehicle/collision.js');
for (const off of [0, 5e-5, 1e-3, 0.1, 0.5]) { const car = { x: off, z: 0, yaw: 0, vx: 0, vz: 0, yawRate: 0 }; resolveObstacles(car, [{ x: 0, z: 0, yaw: 0, offsets: [0], radius: 0.32, reach: 0.5, tag: 'prop' }]); console.log(`${off} m apart: pushed ${(car.x - off).toFixed(3)} m`); }
