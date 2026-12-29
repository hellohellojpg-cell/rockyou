import assert from 'node:assert/strict';
import { restore, next, started, failed } from '../src/lib/bgmQueue.ts';
for (const n of [0, 1, 2, 8, 30]) {
  const ids = Array.from({ length: n }, (_, i) => String(i));
  let q = restore([...ids, ...ids]),
    last;
  for (let round = 0; round < 100; round++) {
    const seen = new Set();
    if (!n) assert.equal(next(q, ids), undefined);
    for (let i = 0; i < n; i++) {
      const id = next(q, ids, last);
      assert.equal(next(q, ids, last), id);
      assert(ids.includes(id));
      if (n > 1) assert.notEqual(id, last);
      started(q, id);
      seen.add(id);
      last = id;
      q = restore(ids, JSON.parse(JSON.stringify(q)));
    }
    assert.equal(seen.size, n);
  }
}
const q = restore(['a', 'b', 'c', 'd']);
started(q, 'd');
started(q, 'c');
started(q, 'd', true);
assert.deepEqual(q.history, ['d']);
assert.equal(q.remaining.length, 2);
failed(q, 'b');
assert.deepEqual(q.remaining, ['a']);
const migrated = restore(['a', 'd', 'e'], q);
assert.deepEqual(migrated.remaining.sort(), ['a', 'e']);
assert.deepEqual(migrated.played, ['d']);
assert.deepEqual(migrated.failed, []);
const bad = restore(['x', 'y']);
for (const id of ['x', 'y']) failed(bad, id);
assert.equal(next(bad, ['x', 'y']), undefined);
console.log('PASS 0/1/2/8/30 × 100 rounds, replay, failure, migration');
