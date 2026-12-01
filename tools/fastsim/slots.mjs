/**
 * Machine-wide CPU slots for sim games, shared by every session's runs: a game holds a slot while it
 * plays. Slots are lock files in one directory, and waiters queue first come, first served (a ticket
 * file each), so a big run can't starve a small one that asked first: each finished game goes to the
 * back of the line. Files of processes that died are swept. `node tools/sim-slots.mjs` shows who holds what.
 *
 *   CROWN_SIM_SLOTS   slots in all (default: three quarters of the cores)
 *   CROWN_SIM_DIR     where the files live (default: $TMPDIR/crown-sim-slots)
 */
import { availableParallelism, tmpdir } from 'node:os';
import { mkdirSync, openSync, closeSync, writeSync, readFileSync, readdirSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

export const SLOT_DIR = process.env.CROWN_SIM_DIR ?? join(tmpdir(), 'crown-sim-slots');
export const TOTAL = Math.max(1, Number(process.env.CROWN_SIM_SLOTS) || Math.floor(availableParallelism() * 0.75));

const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === 'EPERM';
  }
};
const held = new Set();
let seq = 0;
process.on('exit', () => {
  for (const f of held) {
    try {
      unlinkSync(f);
    } catch {}
  }
});
for (const sig of ['SIGINT', 'SIGTERM']) process.once(sig, () => process.exit(130));

/** Live entries of one kind ('slot' or 'wait'), sweeping the dead. */
function live(kind) {
  const out = [];
  for (const name of readdirSync(SLOT_DIR)) {
    if (!name.startsWith(kind + '-')) continue;
    const p = join(SLOT_DIR, name);
    // read once: another process may drop its file at any moment
    let text;
    try {
      text = readFileSync(p, 'utf8');
    } catch {
      continue;
    }
    const pid = Number(text.split(' ')[0]);
    if (pid && !alive(pid)) {
      try {
        unlinkSync(p);
      } catch {}
      continue;
    }
    out.push({ name, path: p, text });
  }
  return out;
}

function create(path, label) {
  try {
    const fd = openSync(path, 'wx');
    writeSync(fd, `${process.pid} ${Date.now()} ${label}`);
    closeSync(fd);
    held.add(path);
    return true;
  } catch (e) {
    if (e.code === 'EEXIST') return false;
    throw e;
  }
}

function drop(path) {
  held.delete(path);
  try {
    unlinkSync(path);
  } catch {}
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Wait for a slot (first come, first served across every process); resolves to its release function. */
export async function acquire(label = '') {
  mkdirSync(SLOT_DIR, { recursive: true });
  // the ticket's name orders the queue: time, then pid, then this process's count
  const ticket = join(SLOT_DIR, `wait-${String(Date.now()).padStart(15, '0')}-${String(process.pid).padStart(8, '0')}-${String(seq++).padStart(6, '0')}`);
  create(ticket, label);
  for (let tries = 0; ; tries++) {
    const waiting = live('wait')
      .map((w) => w.name)
      .sort();
    const rank = waiting.indexOf(ticket.slice(SLOT_DIR.length + 1));
    const taken = new Set(live('slot').map((s) => s.name));
    const free = TOTAL - taken.size;
    if (rank >= 0 && rank < free) {
      for (let k = 0; k < TOTAL; k++) {
        const slot = join(SLOT_DIR, `slot-${String(k).padStart(3, '0')}`);
        if (!taken.has(`slot-${String(k).padStart(3, '0')}`) && create(slot, label)) {
          drop(ticket);
          return () => drop(slot);
        }
      }
    }
    await sleep(150 + Math.random() * 150);
  }
}

/** Who holds and who waits, for `tools/sim-slots.mjs`. */
export function status() {
  mkdirSync(SLOT_DIR, { recursive: true });
  return { total: TOTAL, dir: SLOT_DIR, slots: live('slot').map((s) => s.text), waiting: live('wait').map((s) => s.text) };
}
