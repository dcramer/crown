#!/usr/bin/env node
// Who holds the machine-wide sim slots and who is queued for one (tools/fastsim/slots.mjs).
import { status } from './fastsim/slots.mjs';

const s = status();
console.log(`${s.slots.length}/${s.total} slots in use · ${s.waiting.length} waiting · ${s.dir}`);
const tally = (entries) => {
  const by = new Map();
  for (const e of entries) {
    const [pid, , ...label] = e.split(' ');
    const k = `pid ${pid} ${label.join(' ')}`;
    by.set(k, (by.get(k) ?? 0) + 1);
  }
  return by;
};
for (const [who, n] of tally(s.slots)) console.log(`  holds ${n}: ${who}`);
for (const [who, n] of tally(s.waiting)) console.log(`  waits ${n}: ${who}`);
