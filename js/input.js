// The start gate and the cm/360 mouse. Games only ever see normal pointer events.
//
// cm/360 needs the mouse's own movement, so the pointer is locked while playing. The crosshair is then
// drawn on the page, and moves and clicks are passed on to the games as if they came from a normal cursor.
import { clamp } from './util.js';

const page = document.documentElement, stage = document.getElementById('stage'), crosshair = document.getElementById('aim');
let scale = 0; // CSS pixels per mouse count, or 0 for the normal pointer
let playing = false, gate = null;
let x = 0, y = 0, under = null;

export const locked = () => document.pointerLockElement === page;
export const wantsLock = () => scale > 0;

// The same turn as in a first-person game, laid flat: a small turn moves the crosshair as far as it
// would move the middle of the screen at a 103 degree field of view, the usual one in shooters.
const FOV = 103;
export function pixelsPerCount({ cm360, dpi }) {
  const turn = 2 * Math.PI / (cm360 / 2.54 * dpi); // radians per count
  return turn * screen.width / 2 / Math.tan(FOV / 2 * Math.PI / 180);
}

export function setMouse(settings, image) {
  scale = settings.sens === 'cm360' && page.requestPointerLock && matchMedia('(pointer: fine)').matches ? pixelsPerCount(settings) : 0;
  crosshair.src = image.src;
  crosshair.style.margin = `${-Math.floor(image.size / 2)}px`;
  if (!scale) release();
}

// Asks for the movement the system sends, with its sensitivity applied, because that is the DPI people enter.
// If locking fails, the normal pointer still works.
const lock = async () => { try { await page.requestPointerLock(); } catch { /* keep the normal pointer */ } };

export function release() {
  playing = false;
  if (locked()) document.exitPointerLock();
}

// Holds the game back until a click, or until open() is called. Locks the mouse if cm/360 is on.
export function hold(onOpen) { gate = onOpen; }
export function open(e) {
  gate = null;
  playing = true;
  if (!scale || locked()) return;
  const box = stage.getBoundingClientRect();
  x = e?.clientX ?? box.x + box.width / 2;
  y = e?.clientY ?? box.y + box.height / 2;
  lock();
}

function draw() { crosshair.style.transform = `translate(${x}px, ${y}px)`; }

// Passes an event on to whatever is under the crosshair, with the time the mouse really reported it.
function send(type, from, target) {
  const event = new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, button: type === 'pointerdown' ? from.button : -1, buttons: from.buttons, pointerType: 'mouse' });
  Object.defineProperty(event, 'timeStamp', { value: from.timeStamp });
  target.dispatchEvent(event);
}

function move(e) {
  const box = stage.getBoundingClientRect();
  x = clamp(x + e.movementX * scale, box.left, box.right - 1);
  y = clamp(y + e.movementY * scale, box.top, box.bottom - 1);
  draw();
  if (gate) return;
  const target = document.elementFromPoint(x, y) ?? stage;
  if (target !== under) {
    under?.classList.remove('over');
    under = target;
    under.classList.add('over');
    send('pointerover', e, target);
  }
  send('pointermove', e, target);
}

function handle(e) {
  if (!e.isTrusted) return; // one of ours
  if (locked()) {
    e.stopImmediatePropagation();
    if (e.type === 'mousemove') move(e);
    else if (e.type === 'pointerdown') { if (gate) gate(e); else send('pointerdown', e, document.elementFromPoint(x, y) ?? stage); }
    return;
  }
  const inside = stage.contains(e.target);
  if (gate) {
    if (e.type !== 'pointerdown') e.stopImmediatePropagation();
    else if (inside) { e.stopImmediatePropagation(); gate(e); }
  } else if (scale && playing && inside && e.type === 'pointerdown') open(e); // take the mouse back after Esc
}
for (const type of ['mousemove', 'pointermove', 'pointerover', 'pointerdown']) addEventListener(type, handle, true);

document.addEventListener('pointerlockchange', () => {
  crosshair.hidden = !locked();
  under?.classList.remove('over');
  under = null;
  if (locked()) draw();
});
