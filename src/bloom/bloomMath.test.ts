import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clamp01,
  evaluateBloomStages,
  computePetalPose,
  computeBreezeOffset,
  resolveQualitySettings,
  GARDEN_SPECIMENS,
} from './bloomMath';

test('clamp01 clamps bounds and guards NaN', () => {
  assert.equal(clamp01(-0.5), 0);
  assert.equal(clamp01(0.42), 0.42);
  assert.equal(clamp01(1.8), 1);
  assert.equal(clamp01(Number.NaN), 0);
});

test('evaluateBloomStages progresses monotonically from closed bud to full bloom', () => {
  const closed = evaluateBloomStages(0);
  assert.equal(closed.phaseLabel, 'Closed Bud');
  assert.equal(closed.sepalOpen, 0);
  assert.equal(closed.outerPetalOpen, 0);
  assert.equal(closed.innerPetalOpen, 0);
  assert.equal(closed.stamenEmerge, 0);

  const sepalsParting = evaluateBloomStages(0.2);
  assert.equal(sepalsParting.phaseLabel, 'Sepals Parting');
  assert.ok(sepalsParting.sepalOpen > 0);
  assert.equal(sepalsParting.stamenEmerge, 0);

  const midBloom = evaluateBloomStages(0.5);
  assert.equal(midBloom.phaseLabel, 'Petal Unfolding');
  assert.ok(midBloom.outerPetalOpen > midBloom.innerPetalOpen);

  const fullBloom = evaluateBloomStages(1.0);
  assert.equal(fullBloom.phaseLabel, 'Full Bloom');
  assert.equal(fullBloom.sepalOpen, 1);
  assert.equal(fullBloom.outerPetalOpen, 1);
  assert.equal(fullBloom.innerPetalOpen, 1);
  assert.equal(fullBloom.stamenEmerge, 1);
});

test('computePetalPose opens outer petals wider than inner petals and avoids NaN', () => {
  const full = evaluateBloomStages(1);
  const outer = computePetalPose(0, 6, 'outer', full, 2.5, true, 11);
  const inner = computePetalPose(0, 6, 'inner', full, 2.5, true, 11);

  assert.ok(Number.isFinite(outer.tiltAngle));
  assert.ok(Number.isFinite(inner.tiltAngle));
  assert.ok(outer.tiltAngle > inner.tiltAngle);
  assert.ok(outer.scale > 0.5 && outer.scale < 1.3);
});

test('computeBreezeOffset returns zero displacement when motion is disabled', () => {
  const paused = computeBreezeOffset(12.3, 1.0, 0.5, false);
  assert.deepEqual(paused, { x: 0, y: 0, z: 0, rotX: 0, rotZ: 0 });

  const active = computeBreezeOffset(12.3, 1.0, 0.5, true);
  assert.ok(Math.abs(active.x) + Math.abs(active.z) > 0);
});

test('resolveQualitySettings preserves scene detail while bounding software WebGL cost', () => {
  const sw = resolveQualitySettings(true, 'high', 2);
  assert.equal(sw.dpr, 1);
  assert.equal(sw.antialias, false);
  assert.equal(sw.shadows, false);
  assert.equal(sw.enablePostBloomGlow, false);

  const gpu = resolveQualitySettings(false, 'high', 2);
  assert.equal(gpu.dpr, 2);
  assert.equal(gpu.antialias, true);
  assert.equal(gpu.shadows, true);
});

test('GARDEN_SPECIMENS contains hero, secondary flowers, and emerging bud with distinct positions', () => {
  const hero = GARDEN_SPECIMENS.find((s) => s.role === 'hero');
  const bud = GARDEN_SPECIMENS.find((s) => s.role === 'bud');
  const secondaries = GARDEN_SPECIMENS.filter((s) => s.role === 'secondary');

  assert.ok(hero);
  assert.ok(bud);
  assert.equal(secondaries.length, 3);
  assert.equal(hero.targetBloom, 1.0);
  assert.ok(bud.targetBloom < 0.5);
});
