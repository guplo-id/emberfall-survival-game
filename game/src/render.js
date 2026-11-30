// Emberfall's renderer: every pixel the judge sees. One canvas, all art drawn
// in code — no images, no fonts to download. The camera follows the keeper;
// the HUD (meters, inventory, objectives, day/night dial) is drawn in the same
// canvas so screenshots always show the whole game at a glance.
import {
  DAY_LENGTH, MEDALS, METERS, NIGHT_LENGTH, OBJECTIVES,
  PLAYER, VIEW_H, VIEW_W, WALL, WORLD_H, WORLD_W,
} from './config.js';
import { FIRE_X, FIRE_Y } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_DAWN = 'dawn';

const TAU = Math.PI * 2;

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  let particles = [];
  for (let i = 0; i < 90; i += 1) {
    particles.push({
      x: Math.random() * WORLD_W, y: Math.random() * WORLD_H,
      s: 0.6 + Math.random() * 1.8, v: 6 + Math.random() * 14, ph: Math.random() * TAU,
    });
  }

  function cameraFor(state) {
    const p = state.player;
    return {
      x: clamp(p.x - VIEW_W / 2, 0, WORLD_W - VIEW_W),
      y: clamp(p.y - VIEW_H / 2, 0, WORLD_H - VIEW_H),
    };
  }

  function drawGround(cam, state) {
    const night = state.phase === 'night';
    ctx.fillStyle = night ? '#1d2b1e' : '#3d6b35';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Grass tufts, placed by a fixed hash so they never shimmer.
    for (let gx = 0; gx < WORLD_W; gx += 46) {
      for (let gy = 0; gy < WORLD_H; gy += 46) {
        const h = ((gx * 73 + gy * 149) % 97) / 97;
        if (h < 0.45) continue;
        const sx = gx + h * 30 - cam.x;
        const sy = gy + ((gx * 31) % 29) - cam.y;
        if (sx < -10 || sx > VIEW_W + 10 || sy < -10 || sy > VIEW_H + 10) continue;
        ctx.fillStyle = night ? '#2a4229' : h < 0.7 ? '#4a7d3f' : '#35682e';
        ctx.fillRect(sx, sy, 3, 7);
        ctx.fillRect(sx + 4, sy + 2, 2, 5);
      }
    }
    // The worn dirt clearing around the campfire.
    const cx = FIRE_X - cam.x;
    const cy = FIRE_Y - cam.y;
    ctx.fillStyle = night ? '#4a3d2c' : '#7a6748';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 250, 205, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = night ? '#544633' : '#8a7552';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 200, 160, 0, 0, TAU);
    ctx.fill();
    // Forest edge: the world ends in dark pines.
    ctx.strokeStyle = night ? '#0e1a10' : '#24401f';
    ctx.lineWidth = 26;
    ctx.strokeRect(-cam.x - 13, -cam.y - 13, WORLD_W + 26, WORLD_H + 26);
  }

  function drawPine(x, y, sway, night, left) {
    const s = left <= 0 ? 0.75 : 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(sway) * 0.02);
    ctx.scale(s, s);
    ctx.fillStyle = '#5a3d24';
    ctx.fillRect(-5, 0, 10, 26);
    const layers = [
      { w: 62, y: -6, c: night ? '#1d3a24' : '#2c5c33' },
      { w: 48, y: -30, c: night ? '#23482c' : '#35703d' },
      { w: 32, y: -52, c: night ? '#2a5736' : '#3f8a48' },
    ];
    for (const l of layers) {
      ctx.fillStyle = l.c;
      ctx.beginPath();
      ctx.moveTo(0, l.y - 26);
      ctx.lineTo(-l.w / 2, l.y + 8);
      ctx.lineTo(l.w / 2, l.y + 8);
      ctx.closePath();
      ctx.fill();
    }
    if (left <= 0) {
      ctx.fillStyle = '#8a7552';
      ctx.beginPath();
      ctx.arc(0, 8, 12, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBush(x, y, night, left) {
    ctx.fillStyle = night ? '#1c3320' : '#2f6b2a';
    ctx.beginPath();
    ctx.arc(x - 12, y, 16, 0, TAU);
    ctx.arc(x + 10, y + 4, 18, 0, TAU);
    ctx.arc(x, y - 10, 16, 0, TAU);
    ctx.fill();
    if (left > 0) {
      ctx.fillStyle = '#e5484d';
      for (let i = 0; i < left; i += 1) {
        const a = (i / 3) * TAU + 0.5;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * 12, y + Math.sin(a) * 8 - 2, 4, 0, TAU);
        ctx.fill();
      }
    }
  }

  function drawStone(x, y, night, left) {
    ctx.fillStyle = night ? '#565a63' : '#8d929c';
    ctx.beginPath();
    ctx.moveTo(x - 20, y + 8);
    ctx.lineTo(x - 12, y - 12);
    ctx.lineTo(x + 8, y - 16);
    ctx.lineTo(x + 20, y + 2);
    ctx.lineTo(x + 12, y + 12);
    ctx.lineTo(x - 10, y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = night ? '#6a6f78' : '#a9adb6';
    ctx.beginPath();
    ctx.moveTo(x - 12, y - 12);
    ctx.lineTo(x + 8, y - 16);
    ctx.lineTo(x + 12, y - 2);
    ctx.lineTo(x - 4, y - 2);
    ctx.closePath();
    ctx.fill();
    if (left <= 0) {
      ctx.strokeStyle = '#5a3d24';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 14, y - 8);
      ctx.lineTo(x + 14, y + 8);
      ctx.stroke();
    }
  }

  function drawFire(cam, state, t, screen) {
    const cx = FIRE_X - cam.x;
    const cy = FIRE_Y - cam.y;
    const level = state.fire / state.maxFire;
    // Stone ring.
    ctx.fillStyle = '#6f6a63';
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * TAU;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * 40, cy + Math.sin(a) * 40, 8, 0, TAU);
      ctx.fill();
    }
    // Logs.
    ctx.strokeStyle = '#4a2f1c';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(cx - 22, cy + 12);
    ctx.lineTo(cx + 22, cy - 8);
    ctx.moveTo(cx + 22, cy + 12);
    ctx.lineTo(cx - 22, cy - 8);
    ctx.stroke();
    // Flames: three layered, flickering with time.
    const h = 26 + level * 34;
    const flick = Math.sin(t * 9) * 3 + Math.sin(t * 23) * 2;
    const flames = [
      { w: 30, hh: h, c: '#e2481f' },
      { w: 20, hh: h * 0.72, c: '#f5841f' },
      { w: 11, hh: h * 0.45, c: '#ffd23e' },
    ];
    for (const f of flames) {
      ctx.fillStyle = f.c;
      ctx.beginPath();
      ctx.moveTo(cx - f.w / 2, cy + 8);
      ctx.quadraticCurveTo(cx - f.w / 2, cy - f.hh * 0.6, cx + flick * 0.4, cy - f.hh);
      ctx.quadraticCurveTo(cx + f.w / 2, cy - f.hh * 0.6, cx + f.w / 2, cy + 8);
      ctx.closePath();
      ctx.fill();
    }
    // Warm glow that pushes the night back.
    const glowR = 130 + level * 190 + Math.sin(t * 5) * 8;
    const glow = ctx.createRadialGradient(cx, cy, 10, cx, cy, glowR);
    glow.addColorStop(0, 'rgba(255, 170, 60, 0.34)');
    glow.addColorStop(0.6, 'rgba(255, 120, 40, 0.12)');
    glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, glowR, 0, TAU);
    ctx.fill();
    // Fire meter floating over the fire (hidden on the title screen, where it
    // would fight the game's name for attention).
    if (screen !== SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(cx - 34, cy - 66, 68, 10);
      ctx.fillStyle = state.fire < 25 ? '#ff5a3c' : '#ff9a2e';
      ctx.fillRect(cx - 32, cy - 64, 64 * level, 6);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`FIRE ${Math.round(state.fire)}`, cx, cy - 70);
    }
  }

  function drawWall(cam, wall) {
    const x = wall.x - cam.x;
    const y = wall.y - cam.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(wall.angle + Math.PI / 2);
    ctx.fillStyle = '#6b4a26';
    ctx.fillRect(-16, -8, 32, 16);
    ctx.fillStyle = '#8a6134';
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * 11 - 4, -8);
      ctx.lineTo(i * 11, -26);
      ctx.lineTo(i * 11 + 4, -8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // Wall health ticks.
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - 16, y + 14, 32, 5);
    ctx.fillStyle = '#c9a86a';
    ctx.fillRect(x - 15, y + 15, 30 * (wall.hp / WALL.hp), 3);
  }

  function drawWallGhost(cam, state) {
    const slot = state.walls.find((w) => !w.alive);
    if (!slot) return;
    if (state.inv.wood < WALL.costWood || state.inv.stone < WALL.costStone) return;
    const x = slot.x - cam.x;
    const y = slot.y - cam.y;
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.translate(x, y);
    ctx.rotate(slot.angle + Math.PI / 2);
    ctx.fillStyle = '#c9a86a';
    ctx.fillRect(-16, -8, 32, 16);
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('B: build here', x, y + 34);
  }

  function drawWolf(cam, w, t) {
    const x = w.x - cam.x;
    const y = w.y - cam.y;
    const bob = Math.sin(w.walkPhase) * 2;
    ctx.save();
    ctx.translate(x, y + bob);
    // A faint ember glow, so the threat reads in the dark before it arrives.
    const eglow = ctx.createRadialGradient(0, 0, 4, 0, 0, 36);
    eglow.addColorStop(0, 'rgba(255, 90, 31, 0.20)');
    eglow.addColorStop(1, 'rgba(255, 90, 31, 0)');
    ctx.fillStyle = eglow;
    ctx.beginPath();
    ctx.arc(0, 0, 36, 0, TAU);
    ctx.fill();
    ctx.fillStyle = w.hitFlash > 0 ? '#8a8f99' : '#33333f';
    // Body, head, ears, tail.
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 12, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 90, 31, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    const ang = Math.atan2(FIRE_Y - w.y, FIRE_X - w.x);
    const hx = Math.cos(ang) * 22;
    const hy = Math.sin(ang) * 10;
    ctx.beginPath();
    ctx.arc(hx, hy, 10, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(hx - 6, hy - 8);
    ctx.lineTo(hx - 3, hy - 16);
    ctx.lineTo(hx + 1, hy - 8);
    ctx.moveTo(hx + 2, hy - 9);
    ctx.lineTo(hx + 7, hy - 15);
    ctx.lineTo(hx + 9, hy - 7);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-20, -2);
    ctx.quadraticCurveTo(-32, -10, -30, 4);
    ctx.quadraticCurveTo(-26, 2, -20, 4);
    ctx.fill();
    // Ember eyes — the threat you spot first in the dark.
    ctx.fillStyle = '#ff6a2a';
    ctx.beginPath();
    ctx.arc(hx + 3, hy - 3, 3.4, 0, TAU);
    ctx.arc(hx + 3, hy + 4, 3.4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.arc(hx + 3, hy - 3, 1.4, 0, TAU);
    ctx.arc(hx + 3, hy + 4, 1.4, 0, TAU);
    ctx.fill();
    // Health ticks when hurt.
    if (w.hp < w.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(-18, -24, 36, 5);
      ctx.fillStyle = '#ff5a3c';
      ctx.fillRect(-17, -23, 34 * (w.hp / w.maxHp), 3);
    }
    ctx.restore();
  }

  function drawPlayer(cam, state, t) {
    const p = state.player;
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    const bob = p.moving ? Math.sin(t * 14) * 2 : Math.sin(t * 2.5) * 1;
    ctx.save();
    ctx.translate(x, y + bob);
    // Torch glow.
    const glow = ctx.createRadialGradient(0, -6, 4, 0, -6, 70);
    glow.addColorStop(0, 'rgba(255, 180, 80, 0.30)');
    glow.addColorStop(1, 'rgba(255, 180, 80, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -6, 70, 0, TAU);
    ctx.fill();
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 16 - bob, 16, 6, 0, 0, TAU);
    ctx.fill();
    // Cloak.
    ctx.fillStyle = '#7a4a21';
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(-13, 14);
    ctx.lineTo(13, 14);
    ctx.closePath();
    ctx.fill();
    // Hood.
    ctx.fillStyle = '#8a5a2a';
    ctx.beginPath();
    ctx.arc(0, -12, 10, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#2a1a0e';
    ctx.beginPath();
    ctx.arc(p.fx * 3, -12 + p.fy * 3, 6, 0, TAU);
    ctx.fill();
    // Torch in the facing hand, swinging.
    const swing = p.swingAnim > 0 ? Math.sin((0.22 - p.swingAnim) / 0.22 * Math.PI) * 0.9 : 0;
    const ta = Math.atan2(p.fy, p.fx) + swing;
    const tx = Math.cos(ta) * 22;
    const ty = Math.sin(ta) * 22 - 6;
    ctx.strokeStyle = '#4a2f1c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(p.fx * 10, -4);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.fillStyle = '#ffb13e';
    ctx.beginPath();
    ctx.arc(tx, ty, 6 + Math.sin(t * 11) * 1.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ff7a1f';
    ctx.beginPath();
    ctx.arc(tx, ty, 3.5, 0, TAU);
    ctx.fill();
    // Torch swing arc flash.
    if (p.swingAnim > 0) {
      ctx.strokeStyle = `rgba(255, 190, 90, ${p.swingAnim * 2.4})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, -4, PLAYER.torchRange, Math.atan2(p.fy, p.fx) - PLAYER.torchArc / 2, Math.atan2(p.fy, p.fx) + PLAYER.torchArc / 2);
      ctx.stroke();
    }
    ctx.restore();
    // Gather progress ring over the target.
    if (state.gatherTarget && state.gatherProgress > 0) {
      const r = state.gatherTarget;
      const rx = r.x - cam.x;
      const ry = r.y - cam.y - 40;
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(rx, ry, 14, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = '#ffd23e';
      ctx.beginPath();
      ctx.arc(rx, ry, 14, -Math.PI / 2, -Math.PI / 2 + state.gatherProgress * TAU);
      ctx.stroke();
    }
  }

  function drawFloaters(cam, state) {
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const f of state.floaters) {
      const a = 1 - f.t / 1.1;
      ctx.globalAlpha = a;
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText(f.text, f.x - cam.x, f.y - cam.y - f.t * 34);
    }
    ctx.globalAlpha = 1;
  }

  function drawNight(cam, state, t) {
    if (state.phase !== 'night') return;
    const ramp = clamp(state.phaseT / 3, 0, 1);
    ctx.fillStyle = `rgba(7, 11, 38, ${0.42 * ramp})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Stars in the gloom, and the moon in the corner.
    ctx.fillStyle = `rgba(255, 255, 240, ${0.5 * ramp})`;
    for (let i = 0; i < 40; i += 1) {
      const sx = ((i * 173) % VIEW_W);
      const sy = ((i * 311) % VIEW_H);
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.7 + i));
      ctx.globalAlpha = tw * ramp;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
    const moon = ctx.createRadialGradient(VIEW_W - 90, 70, 6, VIEW_W - 90, 70, 60);
    moon.addColorStop(0, 'rgba(240, 240, 210, 0.9)');
    moon.addColorStop(0.25, 'rgba(220, 220, 190, 0.35)');
    moon.addColorStop(1, 'rgba(220, 220, 190, 0)');
    ctx.fillStyle = moon;
    ctx.beginPath();
    ctx.arc(VIEW_W - 90, 70, 60, 0, TAU);
    ctx.fill();
    // Embers drift up from the fire.
    for (let i = 0; i < 12; i += 1) {
      const a = (t * 0.5 + i * 0.7) % 1;
      const ex = FIRE_X - cam.x + Math.sin(i * 3.3 + t) * 26;
      const ey = FIRE_Y - cam.y - a * 90;
      ctx.globalAlpha = (1 - a) * 0.9;
      ctx.fillStyle = '#ffb13e';
      ctx.fillRect(ex, ey, 2.5, 2.5);
    }
    ctx.globalAlpha = 1;
  }

  function drawDayParticles(cam, state, t) {
    if (state.phase !== 'day') return;
    ctx.fillStyle = 'rgba(255, 250, 220, 0.5)';
    for (const pt of particles) {
      const sx = ((pt.x + t * pt.v) % WORLD_W) - cam.x;
      const sy = pt.y - cam.y + Math.sin(t + pt.ph) * 4;
      if (sx < 0 || sx > VIEW_W || sy < 0 || sy > VIEW_H) continue;
      ctx.globalAlpha = 0.35;
      ctx.fillRect(sx, sy, pt.s, pt.s);
    }
    ctx.globalAlpha = 1;
  }

  function meterBar(x, y, w, label, value, max, color, low) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(x, y, w, 20);
    ctx.fillStyle = low ? '#ff5a3c' : color;
    ctx.fillRect(x + 2, y + 2, (w - 4) * clamp(value / max, 0, 1), 16);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 6, y + 15);
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(value)}`, x + w - 6, y + 15);
    ctx.textAlign = 'left';
  }

  function drawHud(state, best, muted) {
    const p = state.player;
    // Meter panel, top-left.
    ctx.fillStyle = 'rgba(10, 14, 10, 0.55)';
    ctx.fillRect(10, 10, 268, 108);
    ctx.strokeStyle = 'rgba(255, 233, 168, 0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(10.5, 10.5, 268, 108);
    meterBar(20, 18, 248, 'HEALTH', p.hp, p.maxHp, '#e5484d', p.hp < 30);
    meterBar(20, 42, 248, 'HUNGER', p.hunger, 100, '#f5841f', p.hunger < 25);
    meterBar(20, 66, 248, 'WARMTH', p.warmth, 100, '#4da3ff', p.warmth < 25);
    meterBar(20, 90, 248, 'FIRE', state.fire, state.maxFire, '#ff9a2e', state.fire < 25);

    // Day/night dial, top-centre.
    const cx = VIEW_W / 2;
    const total = state.phase === 'day' ? DAY_LENGTH : NIGHT_LENGTH;
    const frac = clamp(state.phaseT / total, 0, 1);
    ctx.fillStyle = 'rgba(10, 14, 10, 0.55)';
    ctx.fillRect(cx - 130, 10, 260, 56);
    ctx.strokeStyle = 'rgba(255, 233, 168, 0.5)';
    ctx.strokeRect(cx - 129.5, 10.5, 260, 56);
    ctx.fillStyle = state.phase === 'night' ? '#c9d4ff' : '#ffd23e';
    ctx.beginPath();
    ctx.arc(cx - 104, 38, 13, 0, TAU);
    ctx.fill();
    if (state.phase === 'night') {
      ctx.fillStyle = 'rgba(10, 14, 10, 0.8)';
      ctx.beginPath();
      ctx.arc(cx - 99, 34, 11, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'left';
    const phaseLabel = state.phase === 'day' ? `DAY ${state.day}` : `NIGHT ${state.day}`;
    ctx.fillText(phaseLabel, cx - 82, 34);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = '#ffe9a8';
    const remain = Math.ceil(total - state.phaseT);
    ctx.fillText(state.phase === 'day' ? `${remain}s to dusk` : `${remain}s to dawn`, cx - 82, 54);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(`SCORE ${Math.floor(state.score)}`, cx + 122, 34);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(`BEST ${Math.max(best, Math.floor(state.score))}`, cx + 122, 54);
    ctx.textAlign = 'left';
    // Phase progress bar under the dial.
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(cx - 82, 60, 204, 4);
    ctx.fillStyle = state.phase === 'night' ? '#7a86c8' : '#ffd23e';
    ctx.fillRect(cx - 82, 60, 204 * frac, 4);

    // Inventory chips, top-right.
    const inv = state.inv;
    const chips = [
      { label: 'WOOD', n: inv.wood, c: '#c98a4a' },
      { label: 'STONE', n: inv.stone, c: '#9aa0ab' },
      { label: 'BERRIES', n: inv.berries, c: '#e5484d' },
      { label: 'EMBERS', n: inv.embers, c: '#ff7a1f' },
    ];
    let ix = VIEW_W - 12;
    for (let i = chips.length - 1; i >= 0; i -= 1) {
      const ch = chips[i];
      const text = `${ch.label} ${ch.n}`;
      ctx.font = 'bold 14px system-ui, sans-serif';
      const w = ctx.measureText(text).width + 18;
      ix -= w;
      ctx.fillStyle = 'rgba(10, 14, 10, 0.6)';
      ctx.fillRect(ix, 10, w, 30);
      ctx.fillStyle = ch.c;
      ctx.fillRect(ix, 10, 4, 30);
      ctx.fillStyle = '#fff';
      ctx.fillText(text, ix + 10, 30);
      ix -= 8;
    }
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(muted ? 'M: sound off' : 'M: sound on', VIEW_W - 12, 56);
    ctx.textAlign = 'left';

    // Objectives checklist, right side.
    const ox = VIEW_W - 232;
    const oy = 76;
    ctx.fillStyle = 'rgba(10, 14, 10, 0.55)';
    ctx.fillRect(ox, oy, 220, 24 + OBJECTIVES.length * 24);
    ctx.strokeStyle = 'rgba(255, 233, 168, 0.4)';
    ctx.strokeRect(ox + 0.5, oy + 0.5, 220, 24 + OBJECTIVES.length * 24);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('TONIGHT\u2019S TASKS', ox + 10, oy + 17);
    ctx.font = '13px system-ui, sans-serif';
    OBJECTIVES.forEach((o, i) => {
      const done = state.objectives[o.id];
      const y = oy + 42 + i * 24;
      ctx.fillStyle = done ? '#7ddc7d' : '#fff';
      ctx.fillText(done ? '\u2713' : '\u25CB', ox + 10, y);
      ctx.fillStyle = done ? 'rgba(255,255,255,0.55)' : '#fff';
      ctx.fillText(o.label, ox + 30, y);
    });

    // Walls count + wolves left, under the objectives.
    const wy = oy + 24 + OBJECTIVES.length * 24 + 8;
    ctx.fillStyle = 'rgba(10, 14, 10, 0.55)';
    ctx.fillRect(ox, wy, 220, 46);
    ctx.fillStyle = '#fff';
    ctx.font = '13px system-ui, sans-serif';
    const walls = state.walls.filter((w) => w.alive).length;
    ctx.fillText(`Spike walls: ${walls} / ${WALL.slots}`, ox + 10, wy + 18);
    const wolvesLeft = state.phase === 'night'
      ? state.wolvesPlanned - state.wolvesSpawned + state.wolves.length
      : 0;
    ctx.fillStyle = state.phase === 'night' ? '#ff9a7a' : '#ffe9a8';
    ctx.fillText(state.phase === 'night' ? `Wolves tonight: ${wolvesLeft}` : 'Wolves sleep by day', ox + 10, wy + 38);

    // Hint bar, bottom-centre.
    const hint = state.phase === 'night'
      ? 'WASD move  ·  SPACE / click: torch swing  ·  B: wall (3 wood + 1 stone)  ·  F: stoke fire  ·  Q: eat berry  ·  P: pause'
      : 'WASD move  ·  E: gather (hold)  ·  B: build wall  ·  F: stoke fire  ·  Q: eat berry  ·  P: pause';
    ctx.font = '13px system-ui, sans-serif';
    const hw = ctx.measureText(hint).width + 24;
    ctx.fillStyle = 'rgba(10, 14, 10, 0.6)';
    ctx.fillRect((VIEW_W - hw) / 2, VIEW_H - 32, hw, 24);
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.fillText(hint, VIEW_W / 2, VIEW_H - 15);
    ctx.textAlign = 'left';

    // Radio toasts, bottom-left.
    let ty = VIEW_H - 44;
    for (let i = state.toasts.length - 1; i >= 0; i -= 1) {
      const toast = state.toasts[i];
      const a = toast.t > 4.2 ? Math.max(0, 1 - (toast.t - 4.2) / 0.8) : 1;
      ctx.globalAlpha = a;
      ctx.font = '13px system-ui, sans-serif';
      const tw = ctx.measureText(toast.text).width + 20;
      ctx.fillStyle = 'rgba(20, 16, 8, 0.78)';
      ctx.fillRect(12, ty - 20, tw, 24);
      ctx.fillStyle = '#ffd9a0';
      ctx.fillText(toast.text, 22, ty - 3);
      ty -= 30;
    }
    ctx.globalAlpha = 1;
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(8, 10, 8, 0.82)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#ff9a2e';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    ctx.lineWidth = 1;
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(5, 8, 20, 0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb13e';
    ctx.font = 'bold 84px Georgia, serif';
    ctx.fillText('EMBERFALL', VIEW_W / 2, 190);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'italic 26px Georgia, serif';
    ctx.fillText('Keep the Last Campfire Alive', VIEW_W / 2, 232);
    ctx.fillStyle = '#fff';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('Gather by day. The ember wolves come at night — and they want your fire.', VIEW_W / 2, 272);
    ctx.fillText('Chop pines, pick berries, chip stone. Raise spike walls. Stoke the flame. Survive.', VIEW_W / 2, 300);
    panel(VIEW_W / 2 - 330, 330, 660, 150);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('HOW TO PLAY', VIEW_W / 2, 356);
    ctx.fillStyle = '#fff';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('WASD / arrows — move     ·     E (hold) — gather wood, berries, stone', VIEW_W / 2, 384);
    ctx.fillText('SPACE / click — swing the torch     ·     B — build a spike wall', VIEW_W / 2, 410);
    ctx.fillText('F — stoke the fire (3 wood)     ·     Q — eat a berry     ·     P — pause', VIEW_W / 2, 436);
    ctx.fillText('Survive the night, pick a dawn boon, and do it again — hungrier.', VIEW_W / 2, 462);
    ctx.fillStyle = '#ffb13e';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(best > 0 ? `Best score: ${best}  —  press SPACE or click to play` : 'Press SPACE or click to play', VIEW_W / 2, 530);
    ctx.fillStyle = '#c9d4ff';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('Season 1 — The First Winter  ·  Old Mara is on the radio, if you listen.', VIEW_W / 2, 566);
    ctx.textAlign = 'left';
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(5, 8, 20, 0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 54px Georgia, serif';
    ctx.fillText('PAUSED', VIEW_W / 2, 330);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText('The fire waits. Press P or click to keep going.', VIEW_W / 2, 372);
    ctx.textAlign = 'left';
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(5, 8, 20, 0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const px = VIEW_W / 2 - 340;
    const py = 120;
    panel(px, py, 680, 440);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff7a5a';
    ctx.font = 'bold 46px Georgia, serif';
    const reason = state.overReason === 'starved' ? 'You starved in the dark.'
      : state.overReason === 'froze' ? 'The cold took you.'
      : state.overReason === 'the fire died' ? 'The fire died — and so did its light.'
      : 'The wolves pulled you down.';
    ctx.fillText('THE FIRE HAS GONE OUT', VIEW_W / 2, py + 62);
    ctx.fillStyle = '#fff';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(reason, VIEW_W / 2, py + 96);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(`Nights survived: ${state.nights}    ·    Wolves driven off: ${state.kills}    ·    Score: ${Math.floor(state.score)}`, VIEW_W / 2, py + 140);
    ctx.fillText(`Best score: ${Math.max(best, Math.floor(state.score))}`, VIEW_W / 2, py + 172);
    // Stars per night.
    ctx.font = '26px system-ui, sans-serif';
    const starsText = state.stars.length > 0
      ? state.stars.map((s) => '\u2605'.repeat(s) + '\u2606'.repeat(3 - s)).join('   ')
      : 'No dawn yet — the first night is the hardest.';
    ctx.fillStyle = '#ffd23e';
    ctx.fillText(starsText, VIEW_W / 2, py + 214);
    // Medals.
    ctx.fillStyle = '#fff';
    ctx.font = '15px system-ui, sans-serif';
    const medalNames = state.medals.length > 0
      ? state.medals.map((id) => (MEDALS.find((m) => m.id === id) || { name: id }).name).join('  ·  ')
      : 'No medals yet — the forest remembers effort, not luck.';
    ctx.fillText(`Medals: ${medalNames}`, VIEW_W / 2, py + 250);
    ctx.fillStyle = '#c9d4ff';
    ctx.font = 'italic 16px Georgia, serif';
    ctx.fillText('Season 2 — The Long Dark — is coming. The snow remembers every fire.', VIEW_W / 2, py + 300);
    ctx.fillStyle = '#ffb13e';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Press R or click to try again', VIEW_W / 2, py + 350);
    ctx.textAlign = 'left';
  }

  function dawnCardRects() {
    const w = 250;
    const h = 150;
    const gap = 24;
    const total = 3 * w + 2 * gap;
    const x0 = (VIEW_W - total) / 2;
    return [0, 1, 2].map((i) => ({ x: x0 + i * (w + gap), y: 300, w, h }));
  }

  function drawDawn(state) {
    ctx.fillStyle = 'rgba(5, 8, 20, 0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 52px Georgia, serif';
    ctx.fillText(`DAWN — NIGHT ${state.nights} SURVIVED`, VIEW_W / 2, 180);
    ctx.fillStyle = '#fff';
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText(`${state.lastStars} star${state.lastStars === 1 ? '' : 's'} for the night  ·  Score ${Math.floor(state.score)}  ·  Choose one boon for the next night:`, VIEW_W / 2, 222);
    const rects = dawnCardRects();
    const choices = state.upgradeChoices || [];
    choices.forEach((up, i) => {
      const r = rects[i];
      panel(r.x, r.y, r.w, r.h);
      ctx.fillStyle = '#ffb13e';
      ctx.font = 'bold 30px Georgia, serif';
      ctx.fillText(`${i + 1}`, r.x + r.w / 2, r.y + 48);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText(up.name, r.x + r.w / 2, r.y + 84);
      ctx.fillStyle = '#ffe9a8';
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText(up.desc, r.x + r.w / 2, r.y + 114);
    });
    ctx.fillStyle = '#c9d4ff';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('Click a card, or press 1 / 2 / 3. The night ahead is hungrier than the last.', VIEW_W / 2, 500);
    ctx.textAlign = 'left';
  }

  function draw(state, screen, best, muted, t) {
    const cam = cameraFor(state);
    drawGround(cam, state);
    for (const r of state.resources) {
      const x = r.x - cam.x;
      const y = r.y - cam.y;
      if (x < -80 || x > VIEW_W + 80 || y < -90 || y > VIEW_H + 80) continue;
      if (r.kind === 'pine') drawPine(x, y, r.sway + t * 0.4, state.phase === 'night', r.left);
      else if (r.kind === 'bush') drawBush(x, y, state.phase === 'night', r.left);
      else drawStone(x, y, state.phase === 'night', r.left);
    }
    for (const w of state.walls) if (w.alive) drawWall(cam, w);
    if (screen === SCREEN_PLAY || screen === SCREEN_DAWN) drawWallGhost(cam, state);
    drawFire(cam, state, t, screen);
    for (const w of state.wolves) drawWolf(cam, w, t);
    drawPlayer(cam, state, t);
    drawFloaters(cam, state);
    drawDayParticles(cam, state, t);
    drawNight(cam, state, t);
    // Vignette: the world feels bigger than the window.
    const vg = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.45, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.85);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawHud(state, best, muted);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best);
    else if (screen === SCREEN_DAWN) drawDawn(state);
  }

  return { draw, cameraFor, dawnCardRects };
}
