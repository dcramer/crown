/**
 * The replays kept in this browser: watch one, export it as a file, import one, or let it go. Opened
 * from the title screen.
 */
import { pushLayer } from '../ui/layer';
import { confirmDialog } from '../ui/dialogs';
import { shell } from '../shell';
import { buildTag } from '../build';
import { clock, matchName } from './log';
import { fromFile, list, put, remove, toFile, type Stored } from './store';

const RESULT = { won: 'Victory', lost: 'Defeat', unfinished: 'Left early' };
const DIFF = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };

export function openArchive() {
  const el = document.createElement('div');
  el.className = 'modal shell-modal archive';
  el.innerHTML = `<div class="panel"><h2>Replays</h2>
    <div class="ar-list"></div>
    <div class="confirm-actions"><button class="ar-import">Import…</button><button class="close back">Close</button></div>
    <input class="ar-file" type="file" accept=".crownreplay,.json,.gz" hidden/></div>`;
  document.body.appendChild(el);
  const close = () => {
    el.remove();
    pop();
  };
  const pop = pushLayer({ el, back: close });
  el.querySelector<HTMLButtonElement>('.close')!.onclick = close;
  const box = el.querySelector<HTMLElement>('.ar-list')!;

  const describe = (r: Stored) => {
    const o = r.opts;
    const how = o.online ? 'Online' : o.spectate ? `AI battle · ${DIFF[o.difficulty]}` : DIFF[o.difficulty];
    const when = new Date(r.at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
    return `<div class="ar-what"><b>${matchName(o)}</b><small>${how} · ${clock(r.frames)} · ${RESULT[r.result]} · ${when}</small>${r.build !== buildTag ? '<small class="ar-old">Recorded by another build: it may not play out the same</small>' : ''}</div>`;
  };

  const draw = async () => {
    let items: Stored[];
    try {
      items = await list();
    } catch (e) {
      box.innerHTML = `<p class="ar-empty bad">This browser won't keep replays (${e instanceof Error ? e.message : e}).</p>`;
      return;
    }
    box.innerHTML = items.length
      ? items.map((r) => `<div class="ar-row" data-id="${r.id}">${describe(r)}<button class="primary" data-a="watch">Watch</button><button data-a="export">Export</button><button class="danger" data-a="del">Delete</button></div>`).join('')
      : `<p class="ar-empty">No replays yet. Every battle you play is kept here.</p>`;
    box.querySelectorAll<HTMLButtonElement>('[data-a]').forEach((b) => {
      const id = Number(b.closest<HTMLElement>('.ar-row')!.dataset.id);
      const r = items.find((x) => x.id === id)!;
      b.onclick = async () => {
        if (b.dataset.a === 'watch') {
          close();
          shell.watch(id);
        } else if (b.dataset.a === 'export') {
          const a = document.createElement('a');
          a.href = URL.createObjectURL(await toFile(r));
          a.download = `crown-${matchName(r.opts).replace(/\W+/g, '-').toLowerCase()}-${new Date(r.at).toISOString().slice(0, 16).replace(/\D/g, '')}.crownreplay`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        } else confirmDialog('Delete this replay?', 'Delete', () => void remove(id).then(draw));
      };
    });
  };

  const file = el.querySelector<HTMLInputElement>('.ar-file')!;
  el.querySelector<HTMLButtonElement>('.ar-import')!.onclick = () => file.click();
  file.onchange = async () => {
    const f = file.files?.[0];
    file.value = '';
    if (!f) return;
    try {
      await put(await fromFile(f));
    } catch (e) {
      console.warn(e);
      box.insertAdjacentHTML('afterbegin', `<p class="ar-empty bad">That file isn't a Crown replay.</p>`);
      return;
    }
    void draw();
  };
  void draw();
}
