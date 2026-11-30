// Keyboard + mouse, turned into one command per step. WASD or arrows move,
// E gathers, Space or click swings the torch, B builds a wall, F stokes the
// fire, Q eats a berry, P pauses, M mutes, 1/2/3 pick a dawn upgrade, R restarts.
// Movement keys are held; the rest are edge-triggered so one press is one act.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

export function createInput(canvas, audio) {
  const keys = new Set();
  const pressed = new Set();
  let mouse = { x: 0, y: 0, down: false, clicked: false };
  let clickedAt = null;

  function code(e) {
    return e.code;
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
    if (audio) audio.unlock();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    mouse.y = ((e.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (e) => {
    mouse.down = true;
    mouse.clicked = true;
    clickedAt = { x: mouse.x, y: mouse.y };
    if (audio) audio.unlock();
  });
  window.addEventListener('mouseup', () => {
    mouse.down = false;
  });

  function takeActions() {
    let out = 0;
    if (pressed.has('Enter') || pressed.has('Space') || mouse.clicked) out |= ACTION_CONFIRM;
    if (pressed.has('KeyP') || pressed.has('Escape')) out |= ACTION_PAUSE;
    if (pressed.has('KeyR')) out |= ACTION_RESTART;
    return out;
  }

  return {
    // A movement + action command for this step. `camera` converts the mouse
    // position into world coordinates so a click can aim the torch.
    command(camera) {
      let mx = 0;
      let my = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
      const len = Math.hypot(mx, my);
      if (len > 0) {
        mx /= len;
        my /= len;
      }
      // A mouse click aims the torch at that point in the world.
      let aim = null;
      if (mouse.clicked && camera) {
        aim = { x: camera.x + mouse.x, y: camera.y + mouse.y };
      }
      const cmd = {
        mx,
        my,
        gather: keys.has('KeyE'),
        attack: keys.has('Space') || mouse.down,
        aim,
        build: pressed.has('KeyB'),
        stoke: pressed.has('KeyF'),
        eat: pressed.has('KeyQ'),
        mute: pressed.has('KeyM'),
        upgrade: pressed.has('Digit1') ? 0 : pressed.has('Digit2') ? 1 : pressed.has('Digit3') ? 2 : -1,
      };
      return cmd;
    },
    actions() {
      return takeActions();
    },
    // The last click point in canvas pixels (for buttons), then it is spent.
    takeClick() {
      const at = clickedAt;
      clickedAt = null;
      mouse.clicked = false;
      return at;
    },
    endStep() {
      pressed.clear();
      mouse.clicked = false;
    },
  };
}
