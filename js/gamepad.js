// Gamepad reading (Gamepad API, "standard" layout): buttons A B X Y, LB RB LT RT, Back Start, D-pad, two sticks.
// main.js polls it every frame and decides what each button does (gameplay or menus).

const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };

// Names shown on screen for each button, by controller family
export const PAD_LABELS = {
  xbox: { A: "A", B: "B", X: "X", Y: "Y", LB: "LB", RB: "RB", LT: "LT", RT: "RT", BACK: "Back", START: "Start" },
  ps: { A: "✕", B: "○", X: "□", Y: "△", LB: "L1", RB: "R1", LT: "L2", RT: "R2", BACK: "Share", START: "Options" },
};

export function padFamily(id) {
  if (/xbox|xinput|045e/i.test(id || "")) return "xbox";
  return /054c|sony|playstation|dualshock|dualsense|wireless controller/i.test(id || "") ? "ps" : "xbox";
}

const dead = (v) => (Math.abs(v) < 0.22 ? 0 : v);

// The TV app reads the controller itself and sends it here, because an Android WebView may not pass
// gamepads to the page: bit i of mask = button i of the standard layout, then the two sticks, then its name.
const native = { on: false, id: "", buttons: [], axes: [0, 0, 0, 0] };
window.__padNative = (mask, lx, ly, rx, ry, id) => {
  native.on = true;
  for (let i = 0; i < 17; i++) native.buttons[i] = { pressed: !!(mask & (1 << i)), value: mask & (1 << i) ? 1 : 0 };
  native.axes = [lx, ly, rx, ry];
  if (id) native.id = id;
};

export class PadInput {
  constructor() {
    this.prev = [];
    this.navDir = null;
    this.navT = 0;
    this.id = "";
  }

  // Returns null when no controller is connected
  poll(dt) {
    let gp = native.on ? native : null;
    const list = gp || !navigator.getGamepads ? [] : navigator.getGamepads();
    for (const g of list) if (g && g.connected) { gp = g; break; }
    if (!gp) return null;
    this.id = gp.id;
    const down = gp.buttons.map((b) => !!b && (b.pressed || b.value > 0.5));
    const pressed = new Set(), held = new Set();
    for (const [name, i] of Object.entries(BTN)) {
      if (down[i]) held.add(name);
      if (down[i] && !this.prev[i]) pressed.add(name);
    }
    this.prev = down;
    const lx = dead(gp.axes[0] || 0), ly = dead(gp.axes[1] || 0);
    const rx = dead(gp.axes[2] || 0), ry = dead(gp.axes[3] || 0);
    // Menu direction from the D-pad or the left stick, repeating while held
    const dir = held.has("UP") || ly < -0.6 ? "up" : held.has("DOWN") || ly > 0.6 ? "down"
      : held.has("LEFT") || lx < -0.6 ? "left" : held.has("RIGHT") || lx > 0.6 ? "right" : null;
    let nav = null;
    if (dir !== this.navDir) {
      this.navDir = dir;
      this.navT = 0.35;
      nav = dir;
    } else if (dir) {
      this.navT -= dt;
      if (this.navT <= 0) {
        this.navT = 0.11;
        nav = dir;
      }
    }
    return {
      pressed, held, nav,
      move: { x: lx, y: ly },
      aim: Math.hypot(rx, ry) > 0.35 ? Math.atan2(ry, rx) : null,
      active: pressed.size > 0 || lx !== 0 || ly !== 0 || rx !== 0 || ry !== 0,
      family: padFamily(gp.id),
    };
  }
}
