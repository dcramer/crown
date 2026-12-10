/**
 * Open Games: the rooms hosts have listed (src/net/session.ts `advertise`, the signaling API's public list), to
 * join a seat or watch a match under way. Opened from the title; it reads the list again every few seconds while open.
 */
import { pushLayer } from './layer';
import { listRooms } from '../net/transport';
import type { RoomAd } from '../net/signal-protocol';
import { mapById, type MapId } from '../world/maps';
import { modeById, numbered, type ModeId } from '../world/modes';

const EVERY_MS = 4000;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** `join` goes to a room by its code (a seat if one is open, else to watch). */
export function openGames(join: (code: string) => void) {
  const el = document.createElement('div');
  el.className = 'modal shell-modal open-games';
  el.innerHTML = `<div class="panel"><h2>Open Games</h2>
    <p class="og-note">Rooms their hosts have listed. Take an open seat, or watch a battle already under way.</p>
    <div class="og-list" aria-live="polite"><p class="og-empty">Looking for games…</p></div>
    <div class="confirm-actions"><button class="close back">Close</button></div></div>`;
  document.body.appendChild(el);
  const box = el.querySelector<HTMLElement>('.og-list')!;
  let timer = 0;
  const close = () => {
    clearTimeout(timer);
    el.remove();
    pop();
  };
  const pop = pushLayer({ el, back: close });
  el.querySelector<HTMLButtonElement>('.close')!.onclick = close;

  const row = (r: RoomAd) => {
    const map = mapById(r.map as MapId)?.name ?? r.map;
    const mode = numbered(modeById(r.mode as ModeId).name);
    const who = r.playing ? `Under way · ${r.filled} sides` : `${r.filled} of ${r.seats} seats${r.open ? ` · ${r.open} open` : ''}`;
    const watch = r.watchers ? ` · ${r.watchers} watching` : '';
    const act = r.playing || !r.open ? 'Watch' : 'Join';
    return `<div class="og-row${r.playing ? ' playing' : ''}" data-room="${r.room}"><div class="og-what"><b>${esc(r.host)}</b><small>${mode} · ${esc(map)}</small><small>${who}${watch}</small></div><button class="${act === 'Join' ? 'primary' : ''}">${act}</button></div>`;
  };

  const draw = async () => {
    let rooms: RoomAd[];
    try {
      rooms = await listRooms();
    } catch (e) {
      const off = e instanceof Error && e.message === 'unconfigured';
      box.innerHTML = `<p class="og-empty bad">${off ? 'Online play is not set up on this server.' : 'The list could not be reached. Trying again…'}</p>`;
      if (!off && el.isConnected) timer = window.setTimeout(draw, EVERY_MS);
      return;
    }
    if (!el.isConnected) return;
    // lobbies with open seats first, then the rest, newest first within each
    rooms.sort((a, b) => Number(b.open > 0 && !b.playing) - Number(a.open > 0 && !a.playing));
    const html = rooms.length ? rooms.map(row).join('') : `<p class="og-empty">No games are listed right now. Open a seat in the War Council and start a room to host one.</p>`;
    if (box.dataset.k !== html) {
      box.dataset.k = html;
      box.innerHTML = html;
      box.querySelectorAll<HTMLButtonElement>('.og-row button').forEach((b) => {
        b.onclick = () => {
          close();
          join(b.closest<HTMLElement>('.og-row')!.dataset.room!);
        };
      });
    }
    timer = window.setTimeout(draw, EVERY_MS);
  };
  void draw();
  return { close };
}
