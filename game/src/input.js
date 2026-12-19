// Keyboard, mouse and touch all feed one small state object.
//
// Touch is a drag, not a position: put your thumb anywhere, drag up to
// climb, down to dive, sideways to bank. The first version read the
// finger's absolute position on screen, so climbing meant hunting for
// the top of the glass — a player on a phone told us plainly: "quiero
// subir y no sé dónde pulsar". Dragging relative to where the thumb
// landed is what every phone game teaches, so that is what we do now.
// ONE on-screen button: the bell. It does one thing — rising air.
// A player asked what brake and push were for, and whether the bell
// was multi-purpose. They are gone; the bell is the only special.

export const input = {
  left: false, right: false, up: false, down: false,
  bellQueued: false,
  mouseX: 0, mouseY: 0, mouseActive: false,
  touchRoll: 0, touchPitch: 0, touchActive: false,
  anyKey: false,
};

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'down', KeyW: 'down',      // push the nose down, like a stick
  ArrowDown: 'up', KeyS: 'up',        // pull back to climb
};

const clamp = (v) => Math.max(-1, Math.min(1, v));
// Pixels of drag for full deflection, and the dead zone around the
// landing point so a resting thumb does not steer by accident.
const DRAG_FULL = 85;
const DRAG_DEAD = 7;

function dragAxis(delta) {
  if (Math.abs(delta) < DRAG_DEAD) return 0;
  return clamp((delta - Math.sign(delta) * DRAG_DEAD) / DRAG_FULL);
}

export function installInput(canvas, hooks) {
  window.addEventListener('keydown', (e) => {
    input.anyKey = true;
    hooks.wake();
    if (e.code === 'Space') { input.bellQueued = true; e.preventDefault(); }
    if (e.code === 'KeyM') hooks.mute();
    if (e.code === 'KeyR') hooks.restart();
    if (e.code === 'Enter') hooks.confirm();
    const slot = KEYMAP[e.code];
    if (slot) { input[slot] = true; e.preventDefault(); }
  });
  window.addEventListener('keyup', (e) => {
    const slot = KEYMAP[e.code];
    if (slot) input[slot] = false;
  });

  // Mouse: position from centre steers, as before.
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const r = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - r.left) / r.width) * 2 - 1;
    input.mouseY = ((e.clientY - r.top) / r.height) * 2 - 1;
    input.mouseActive = true;
  });
  canvas.addEventListener('pointerleave', () => { input.mouseActive = false; });

  // Touch: relative drag from wherever the thumb lands.
  let dragId = null, startX = 0, startY = 0;
  canvas.addEventListener('pointerdown', (e) => {
    hooks.wake();
    input.anyKey = true;
    if (e.pointerType === 'touch') {
      showTouchUi();
      if (dragId === null) {
        dragId = e.pointerId;
        startX = e.clientX;
        startY = e.clientY;
        input.touchActive = true;
        input.touchRoll = 0;
        input.touchPitch = 0;
        canvas.setPointerCapture?.(e.pointerId);
      }
      hooks.confirm(); // tap starts / restarts; dragging then steers
    } else if (e.button === 0) {
      hooks.confirm();
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'touch' || e.pointerId !== dragId) return;
    input.touchRoll = dragAxis(e.clientX - startX);
    // Drag up (negative dy) climbs. No hunting for a zone.
    input.touchPitch = dragAxis(startY - e.clientY);
  });
  const endDrag = (e) => {
    if (e.pointerId !== dragId) return;
    dragId = null;
    input.touchActive = false;
    input.touchRoll = 0;
    input.touchPitch = 0;
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  installTouchButtons(hooks);
}

// --- On-screen touch UI: help pill + the one bell button. ---
let touchUi = null;
let helpTimer = 0;

function showTouchUi() {
  if (!touchUi) return;
  touchUi.style.display = 'block';
  const help = touchUi.querySelector('.ef-help');
  if (help) {
    help.style.opacity = '1';
    clearTimeout(helpTimer);
    helpTimer = setTimeout(() => { help.style.opacity = '0'; }, 7000);
  }
}

function installTouchButtons(hooks) {
  const coarse = window.matchMedia?.('(pointer: coarse)').matches;
  const wrap = document.createElement('div');
  wrap.id = 'touch-ui';
  wrap.innerHTML = `
    <button class="ef-btn ef-bell" aria-label="Campana: aire que sube">🔔<span>Campana</span><small>aire que sube ▲</small></button>`;
  const style = document.createElement('style');
  style.textContent = `
    #touch-ui { display: ${coarse ? 'block' : 'none'}; position: fixed; inset: 0;
      pointer-events: none; z-index: 5; font-family: Georgia, serif; }
    #touch-ui .ef-help { position: absolute; top: max(168px, env(safe-area-inset-top));
      left: 50%; transform: translateX(-50%); max-width: 92vw; text-align: center;
      background: rgba(20,16,42,.78); color: #ffe9c4; border: 1px solid rgba(255,205,130,.55);
      border-radius: 999px; padding: 8px 16px; font-size: 15px; line-height: 1.25;
      transition: opacity .8s; pointer-events: none; }
    #touch-ui .ef-btn { position: absolute; pointer-events: auto; touch-action: none;
      border-radius: 50%; border: 2px solid rgba(255,205,130,.8);
      background: rgba(38,28,64,.72); color: #ffe9c4; font-family: Georgia, serif;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      -webkit-tap-highlight-color: transparent; user-select: none; }
    body:not([data-phase='flying']) #touch-ui .ef-btn { display: none; }
    #touch-ui .ef-btn:active { background: rgba(255,170,70,.85); color: #241a3e; }
    #touch-ui .ef-bell { right: max(16px, env(safe-area-inset-right));
      bottom: max(204px, env(safe-area-inset-bottom)); width: 104px; height: 104px; font-size: 36px; }
    #touch-ui .ef-bell span { font-size: 15px; font-weight: bold; margin-top: 2px; }
    #touch-ui .ef-bell small { font-size: 11px; opacity: .9; }`;
  document.head.appendChild(style);
  document.body.appendChild(wrap);
  touchUi = wrap;
  if (coarse) showTouchUi();

  wrap.querySelector('.ef-bell').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    hooks.wake();
    input.anyKey = true;
    input.bellQueued = true;
  });
}

// Combined steering: keys win, then touch drag, then mouse position.
export function steerAxes() {
  let roll = 0, pitch = 0;
  if (input.left) roll -= 1;
  if (input.right) roll += 1;
  if (input.up) pitch += 1;
  if (input.down) pitch -= 1;
  if (roll === 0 && input.touchActive) roll = input.touchRoll;
  if (pitch === 0 && input.touchActive) pitch = input.touchPitch;
  if (roll === 0 && !input.touchActive && input.mouseActive) roll = clamp(input.mouseX * 1.5);
  if (pitch === 0 && !input.touchActive && input.mouseActive) pitch = clamp(-input.mouseY * 1.2);
  return { roll, pitch };
}
