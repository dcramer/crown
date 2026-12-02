/**
 * Phones and tablets. A seat in a battle needs a mouse and keys, so a device with only a touchscreen
 * watches: Watch a Battle, replays and a room's observer seats. `html.touch` marks such a device for the
 * stylesheet (the title shows only what it can watch; the observer HUD goes compact).
 */

/** No mouse or trackpad at all: a phone, or a tablet without one. A tablet with a trackpad plays as a desktop. */
export const touchOnly = () => matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;

/** The note a touch-only device shows where a seat would be taken. */
export const WATCH_ONLY = 'Playing needs a mouse and keyboard. On a phone or tablet you can watch: a battle between the computers, your replays, or a friend’s room.';

/** Once per page: mark the device, and keep the browser's own touch gestures off the game. */
export function installTouch() {
  const html = document.documentElement;
  html.classList.toggle('touch', touchOnly());
  if (!touchOnly()) return;
  // iOS pinch-zooms the page and opens a callout on a long press whatever the viewport says
  for (const k of ['gesturestart', 'gesturechange']) document.addEventListener(k, (e) => e.preventDefault());
  document.addEventListener('contextmenu', (e) => {
    if (!(e.target instanceof HTMLInputElement)) e.preventDefault();
  });
}
