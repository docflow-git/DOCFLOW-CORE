import test from 'node:test';
import assert from 'node:assert/strict';
import { moneyError, parseUnlocks, unlocksText } from './form.ts';

test('parses typed values', () => assert.deepEqual(parseUnlocks('seats=5\nreports=true\ntier=gold\n\nratio=1.5').value, { seats: 5, reports: true, tier: 'gold', ratio: 1.5 }));
test('reports the bad line', () => assert.match(parseUnlocks('seats=5\nnonsense').error ?? '', /Line 2/));
test('round trips', () => assert.equal(unlocksText(parseUnlocks('a=1\nb=false').value), 'a=1\nb=false'));
test('money', () => { assert.equal(moneyError('42.50'), ''); assert.ok(moneyError('4,2')); assert.equal(moneyError('', false), ''); assert.ok(moneyError('')); });
