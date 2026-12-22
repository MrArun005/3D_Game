import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve: (id, c, next) => next(id === 'three' ? 'three/webgpu' : id, c) });
const { Weapon } = await import('../src/game/weapon.js');
const { ARSENAL, WEAPON_KINDS, carries } = await import('../src/game/weapons.js');

test('a new player has the pistol; a save keeps every gun it had; a purchase loads the gun', () => {
  const w = new Weapon({ add() {} });
  assert.deepEqual(WEAPON_KINDS.filter((k) => carries(w, k)), ['pistol']); assert.equal(w.ammo + w.reserveNow, 60);
  w.addMag('rifle'); w.addMag('rifle'); assert.equal(w.mags.rifle, ARSENAL.rifle.mag); assert.equal(w.reserve.rifle, ARSENAL.rifle.mag);
  const old = new Weapon({ add() {} }), full = Object.fromEntries(WEAPON_KINDS.map((k) => [k, ARSENAL[k].mag])); old.restore({ kind: 'smg', mags: full, reserve: full });
  assert.deepEqual(WEAPON_KINDS.filter((k) => carries(old, k)), WEAPON_KINDS); assert.equal(old.kind, 'smg');
});
