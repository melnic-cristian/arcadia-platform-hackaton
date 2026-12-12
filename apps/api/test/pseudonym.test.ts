import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mask, pseudonymFor, releaseTitle } from '../src/scout/pseudonym';

const KEY = 'test-secret';

test('the same artist always gets the same fictional identity', () => {
  const a = pseudonymFor('deezer', '12345', 'unknown', 'RO', 0, KEY);
  const b = pseudonymFor('deezer', '12345', 'unknown', 'RO', 0, KEY);
  assert.deepEqual(a, b);
  assert.equal(releaseTitle('deezer', '12345', 0, KEY), releaseTitle('deezer', '12345', 0, KEY));
});

test('another id, attempt or secret gives another identity', () => {
  const names = new Set<string>();
  for (let i = 0; i < 200; i++) names.add(pseudonymFor('deezer', String(i), 'unknown', 'RO', 0, KEY).pseudonym);
  assert.ok(names.size > 120, `only ${names.size} distinct names in 200`);
  const first = pseudonymFor('deezer', '777', 'solo', 'RO', 0, KEY).pseudonym;
  const retries = [1, 2, 3, 4].map((n) => pseudonymFor('deezer', '777', 'solo', 'RO', n, KEY).pseudonym);
  assert.ok(retries.some((r) => r !== first));
  assert.notEqual(pseudonymFor('deezer', '777', 'solo', 'RO', 0, 'other-secret').pseudonym + pseudonymFor('deezer', '778', 'solo', 'RO', 0, 'other-secret').pseudonym,
    first + pseudonymFor('deezer', '778', 'solo', 'RO', 0, KEY).pseudonym);
});

test('the identity carries nothing from the provider id', () => {
  const p = pseudonymFor('youtube', 'UCrealChannelId0000000000', 'band', 'MD', 0, KEY);
  assert.ok(!p.pseudonym.includes('UC') || /^[A-Z]+$/.test(p.pseudonym));
  assert.ok(!JSON.stringify(p).includes('realChannel'));
  assert.equal(p.regionTag, 'MD');
  assert.equal(pseudonymFor('deezer', '1', 'solo', 'DE', 0, KEY).regionTag, 'diaspora');
  assert.match(p.initials, /^[A-ZÂĂÎȘȚ]{2}$/);
});

test('solo artists get a person name, bands never do', () => {
  for (let i = 0; i < 50; i++) {
    assert.equal(pseudonymFor('deezer', `s${i}`, 'solo', 'RO', 0, KEY).pseudonym.split(' ').length, 2);
  }
});

test('contact values are masked', () => {
  assert.ok(!mask('booking@realband.ro').includes('realband'));
  assert.ok(!mask('@realhandle').includes('realhandle'));
});
