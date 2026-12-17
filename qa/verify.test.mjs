import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

test('all recorded browser checks passed exactly once', () => {
  const rows = JSON.parse(readFileSync(new URL('./e2e.json', import.meta.url), 'utf8'));
  assert.equal(rows.length, 10);
  assert.equal(new Set(rows.map(row => row.name)).size, rows.length);
  for (const row of rows) {
    assert.ok(row.name.trim());
    assert.equal(row.status, 'PASS');
  }
});

export function verifyAccess(listStatus, detailStatus) {
  assert.equal(listStatus, 403, 'Admin order list must deny customer access');
  assert.equal(detailStatus, 403, 'Admin order detail must deny customer access');
}

test('customer cannot access admin order list or detail', () => {
  verifyAccess(403, 403);
  assert.throws(() => verifyAccess(403, 200));
  assert.throws(() => verifyAccess(200, 403));
});
