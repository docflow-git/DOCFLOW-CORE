import test from 'node:test';
import assert from 'node:assert/strict';
import { bytesToMb, mbToBytes, percentToRate, rateToPercent } from './form.ts';

test('5% ⇄ 0.05', () => { assert.equal(percentToRate('5'), '0.05'); assert.equal(rateToPercent('0.0500'), '5'); });
test('7.25% ⇄ 0.0725', () => { assert.equal(percentToRate('7.25'), '0.0725'); assert.equal(rateToPercent('0.0725'), '7.25'); });
test('0% and bounds', () => { assert.equal(percentToRate('0'), '0'); assert.equal(percentToRate('100'), null); assert.equal(percentToRate('abc'), null); });
test('mb', () => { assert.equal(mbToBytes('5'), 5242880); assert.equal(bytesToMb(5242880), '5'); });
