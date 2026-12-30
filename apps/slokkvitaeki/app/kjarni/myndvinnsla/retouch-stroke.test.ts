import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dabPoints } from './retouch-stroke.ts';

test('punktar með jöfnu bili á beinni línu', () => {
  const step = dabPoints({ x: 0, y: 0 }, { x: 10, y: 0 }, 3, 0);
  assert.deepEqual(step.points.map((point) => point.x), [3, 6, 9]);
  assert.equal(step.carry, 1);
});

test('bilið helst jafnt yfir tvær hreyfingar', () => {
  const first = dabPoints({ x: 0, y: 0 }, { x: 10, y: 0 }, 3, 0);
  const second = dabPoints({ x: 10, y: 0 }, { x: 20, y: 0 }, 3, first.carry);
  assert.deepEqual(second.points.map((point) => point.x), [12, 15, 18]);
});

test('kyrr bendill gefur engan punkt og heldur stöðunni', () => {
  const step = dabPoints({ x: 5, y: 5 }, { x: 5, y: 5 }, 3, 2);
  assert.equal(step.points.length, 0);
  assert.equal(step.carry, 2);
});

test('stutt hreyfing safnast upp þar til bilinu er náð', () => {
  const first = dabPoints({ x: 0, y: 0 }, { x: 2, y: 0 }, 3, 0);
  assert.equal(first.points.length, 0);
  const second = dabPoints({ x: 2, y: 0 }, { x: 4, y: 0 }, 3, first.carry);
  assert.deepEqual(second.points, [{ x: 3, y: 0 }]);
});
