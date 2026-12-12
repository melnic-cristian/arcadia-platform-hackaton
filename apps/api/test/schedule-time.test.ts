import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bucharestSinceMidnight, parseTimes, secondsUntilNext } from '../src/scout/schedule-time';

const at = (h: number, m = 0, s = 0) => h * 3600 + m * 60 + s;

test('parses and sorts times, ignoring bad entries', () => {
  assert.deepEqual(parseTimes('18:00, 06:00,25:00,abc,6:30'), [at(6), at(6, 30), at(18)]);
  assert.deepEqual(parseTimes(''), []);
});

test('picks the next time today, or the first one tomorrow', () => {
  const times = parseTimes('06:00,18:00');
  assert.equal(secondsUntilNext(at(12, 50), times), at(5, 10));
  assert.equal(secondsUntilNext(at(19), times), at(11));
  assert.equal(secondsUntilNext(at(5, 59), times), 60);
  assert.equal(secondsUntilNext(at(1), parseTimes('06:00')), at(5));
});

test('a run that just fired is not fired again', () => {
  const times = parseTimes('06:00,18:00');
  assert.equal(secondsUntilNext(at(18, 0, 0), times), at(12));
  assert.equal(secondsUntilNext(at(18, 0, 1), times), at(12) - 1);
  assert.equal(secondsUntilNext(at(6), parseTimes('06:00')), 86_400);
  assert.equal(secondsUntilNext(at(6), []), null);
});

test('reads the clock in Europe/Bucharest', () => {
  // 16:00 UTC on 12 Dec is 18:00 in Bucharest (UTC+2 in winter).
  assert.equal(bucharestSinceMidnight(new Date('2026-12-12T16:00:00Z')), at(18));
  assert.equal(bucharestSinceMidnight(new Date('2026-07-01T15:00:00Z')), at(18));
});
