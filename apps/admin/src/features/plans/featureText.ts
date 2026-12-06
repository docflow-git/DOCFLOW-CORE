import type { FeatureValue } from './api';

/**
 * A plan's features are typed one per line, as "Name: value":
 *   Team members: 5        a quantity (whole number)
 *   Priority support: on   on / yes
 *   Dedicated manager: off off / no
 *   API access             no value = on
 */
export interface ParsedFeature { key: string; label: string; value: FeatureValue }
export interface FeatureLineError { line: number; text: string; message: string }

const ON = ['on', 'yes', 'true', 'included'];
const OFF = ['off', 'no', 'false'];
const KEY = /^[a-z][a-z0-9_]{1,40}$/;
const slug = (v: string) => v.toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
const humanize = (key: string) => { const s = key.replace(/_/g, ' '); return s[0]!.toUpperCase() + s.slice(1); };

export const valueLabel = (v: FeatureValue) => (v === true ? 'On' : v === false ? 'Off' : v.toLocaleString('en-US'));

export function featuresToText(features: Record<string, FeatureValue>): string {
  return Object.entries(features).map(([key, v]) => `${humanize(key)}: ${typeof v === 'number' ? v : v ? 'on' : 'off'}`).join('\n');
}

export function parseFeatureText(text: string): { features: ParsedFeature[]; errors: FeatureLineError[] } {
  const features: ParsedFeature[] = [];
  const errors: FeatureLineError[] = [];
  const seen = new Map<string, number>();

  text.split('\n').forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    const fail = (message: string) => errors.push({ line: i + 1, text: line, message });

    let label = line;
    let value: FeatureValue = true;
    const colon = line.lastIndexOf(':');
    if (colon > 0) {
      label = line.slice(0, colon).trim();
      const v = line.slice(colon + 1).trim().toLowerCase();
      if (/^\d{1,10}$/.test(v)) value = Number(v);
      else if (ON.includes(v)) value = true;
      else if (OFF.includes(v)) value = false;
      else return fail('After the colon write a whole number, or on / off.');
    }
    if (label.length < 2 || label.length > 60) return fail('The name must be 2 to 60 characters.');
    const key = slug(label);
    if (!KEY.test(key)) return fail('Start the name with a letter.');
    const dup = seen.get(key);
    if (dup) return fail(`Same feature as line ${dup}.`);
    seen.set(key, i + 1);
    features.push({ key, label, value });
  });
  return { features, errors };
}
