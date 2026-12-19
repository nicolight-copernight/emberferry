// Chase view over the crater lake at first light. The terrain is a real
// heightfield mesh projected every frame; the ferry is drawn large in frame
// with its lantern cargo lit, because the screenshots must read at a glance.

import { terrainHeight, terrainColour, VILLAGES, RINGS, OPTIONAL_RINGS, ASH_CLOUDS, RUNWAY, VOLCANO, fbm } from './world.js';
import { shakeOffset, juice } from './feedback.js';

export function makeCamera(f, W, H, time) {
  const back = 34;
  const shake = shakeOffset(time);
  const portrait = H > W;
  return {
    x: f.x - Math.sin(f.heading) * back,
    z: f.z + Math.cos(f.heading) * back,
    alt: f.alt + 20 - f.pitchVis * 5,
    heading: f.heading + shake.roll * 2,
    // Portrait: horizon a little higher and focal length from the WIDTH.
    // Focal from height on a tall phone is a telephoto tunnel: no ground,
    // no objective, no idea which way is up. A player said so plainly.
    horizon: H * ((portrait ? 0.36 : 0.44) + f.pitchVis * 0.05) + shake.y,
    focal: (portrait ? W * 1.02 : H * 0.92) * (1 + juice.zoomPulse),
    cx: W / 2 + shake.x,
    bank: f.bank,
    portrait,
  };
}

function project(cam, x, alt, z) {
  const dx = x - cam.x, dz = z - cam.z;
  const sin = Math.sin(cam.heading), cos = Math.cos(cam.heading);
  const fwd = dx * sin - dz * cos;
  const right = dx * cos + dz * sin;
  if (fwd < 6) return null;
  const scale = cam.focal / fwd;
  // The horizon tilts against the bank, the way a real chase camera feels.
  const tilt = -cam.bank * 0.34;
  const sx = cam.cx + right * scale;
  const sy = cam.horizon - (alt - cam.alt) * scale + (sx - cam.cx) * tilt;
  return { x: sx, y: sy, scale, fwd };
}

function drawSky(ctx, W, H, cam, f) {
  const dawn = f.villagesLit.filter(Boolean).length / 3;
  const grad = ctx.createLinearGradient(0, 0, 0, cam.horizon * 1.25);
  grad.addColorStop(0, '#171233');
  grad.addColorStop(0.42, '#33245e');
  grad.addColorStop(0.72, dawn > 0.3 ? '#8a4a6b' : '#6e3d63');
  grad.addColorStop(0.92, '#e07a3e');
  grad.addColorStop(1, '#ffb45e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Stars thinning as dawn is delivered.
  ctx.fillStyle = 'rgba(255,244,214,0.8)';
  for (let i = 0; i < 90; i++) {
    const sx = ((i * 733) % 1280) / 1280 * W;
    const sy = ((i * 389) % 300) / 300 * cam.horizon * 0.75;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(f.time * 0.7 + i));
    ctx.globalAlpha = tw * (1 - dawn * 0.75) * (1 - sy / (cam.horizon + 1));
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  // The sun is still below the rim: a glow where the light will come from.
  const sun = project(cam, 5200, 60, -2600);
  if (sun) {
    const glow = ctx.createRadialGradient(sun.x, cam.horizon, 10, sun.x, cam.horizon, H * 0.55);
    glow.addColorStop(0, 'rgba(255,196,110,0.85)');
    glow.addColorStop(0.25, 'rgba(255,140,70,0.35)');
    glow.addColorStop(1, 'rgba(255,120,60,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, cam.horizon + 4);
    ctx.fillStyle = '#ffd9a0';
    ctx.beginPath();
    ctx.arc(sun.x, cam.horizon + 14, H * 0.038, Math.PI, 0);
    ctx.fill();
  }
  // Layered cloud silhouettes, indigo against the ember sky.
  ctx.fillStyle = 'rgba(43,32,84,0.34)';
  for (let i = 0; i < 7; i++) {
    const cy = cam.horizon * (0.3 + i * 0.1);
    const cx = ((i * 431 + f.time * (2 + i)) % (W + 500)) - 250;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 190 + i * 26, 13 + i * 2.4, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 120, cy + 7, 130, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTerrain(ctx, W, H, cam) {
  const rows = 34, cols = 44;
  const grid = [];
  for (let r = 0; r <= rows; r++) {
    const dist = 55 * Math.pow(1.155, r); // ~55 m to ~6.5 km
    const halfWidth = dist * 1.25 + 90;
    const row = [];
    for (let c = 0; c <= cols; c++) {
      const side = (c / cols - 0.5) * 2 * halfWidth;
      const wx = cam.x + Math.sin(cam.heading) * dist + Math.cos(cam.heading) * side;
      const wz = cam.z - Math.cos(cam.heading) * dist + Math.sin(cam.heading) * side;
      const h = terrainHeight(wx, wz);
      row.push({ p: project(cam, wx, h, wz), h, wx, wz });
    }
    grid.push(row);
  }
  // Far to near so nearer ground paints over the lake behind it.
  for (let r = rows - 1; r >= 0; r--) {
    for (let c = 0; c < cols; c++) {
      const a = grid[r][c], b = grid[r][c + 1];
      const d = grid[r + 1][c + 1], e = grid[r + 1][c];
      if (!a.p || !b.p || !d.p || !e.p) continue;
      const hAvg = (a.h + b.h + d.h + e.h) / 4;
      const slope = Math.abs(e.h - a.h) / 90 + Math.abs(b.h - a.h) / 90;
      const shade = 0.9 + 0.16 * fbm(a.wx * 0.0016, a.wz * 0.0016, 2) + Math.min(0.14, hAvg * 0.00035);
      ctx.fillStyle = terrainColour(hAvg, slope, shade);
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y);
      ctx.lineTo(b.p.x, b.p.y);
      ctx.lineTo(d.p.x, d.p.y);
      ctx.lineTo(e.p.x, e.p.y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1.4; ctx.stroke();
      // Coffee-tree speckle on the green shoulder, denser near the camera.
      if (hAvg > 12 && hAvg < 280 && r < 16 && ((a.wx * 31 + a.wz * 17) % 89 + 89) % 89 < 26) {
        ctx.fillStyle = 'rgba(28,58,34,0.5)';
        const tx = (a.p.x + d.p.x) / 2, ty = (a.p.y + d.p.y) / 2;
        const tr = Math.max(1.2, a.p.scale * 5);
        ctx.beginPath(); ctx.arc(tx, ty - tr * 0.6, tr, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(tx + tr * 1.5, ty - tr * 0.3, tr * 0.7, 0, Math.PI * 2); ctx.fill();
      }
      // Dawn glints on the water.
      if (hAvg < 3.2 && ((a.wx * 7 + a.wz * 13) % 97 + 97) % 97 < 9) {
        ctx.fillStyle = 'rgba(255,178,102,0.35)';
        ctx.fillRect((a.p.x + d.p.x) / 2, (a.p.y + d.p.y) / 2, Math.max(2, a.p.scale * 14), 1.6);
      }
    }
  }
}

function drawRunway(ctx, cam, f) {
  const sin = Math.sin(RUNWAY.heading), cos = Math.cos(RUNWAY.heading);
  const corner = (along, across, lift = 2.5) => {
    const x = RUNWAY.x + sin * along + cos * across;
    const z = RUNWAY.z - cos * along + sin * across;
    return project(cam, x, terrainHeight(x, z) + lift, z);
  };
  const quad = (a0, a1, half, fill) => {
    const pts = [corner(a0, -half), corner(a1, -half), corner(a1, half), corner(a0, half)];
    if (pts.some((p) => !p)) return;
    ctx.fillStyle = fill;
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath(); ctx.fill();
  };
  const isGoal = f.objective >= 5;
  // Approach corridor: big chevrons on the ground leading to the threshold,
  // drawn segment by segment so the way home is visible even when low.
  for (let a = -RUNWAY.length / 2 - 780; a < -RUNWAY.length / 2; a += 130) {
    const blink = 0.45 + 0.55 * Math.abs(Math.sin(f.time * 2.4 + a * 0.01));
    quad(a, a + 62, RUNWAY.width * 0.85, `rgba(255,205,110,${(isGoal ? 0.34 : 0.16) * blink})`);
    const tip = corner(a + 108, 0, 3);
    const left = corner(a + 40, -RUNWAY.width * 0.7, 3);
    const right = corner(a + 40, RUNWAY.width * 0.7, 3);
    if (tip && left && right) {
      ctx.fillStyle = `rgba(255,230,170,${(isGoal ? 0.95 : 0.5) * blink})`;
      ctx.beginPath();
      ctx.moveTo(left.x, left.y); ctx.lineTo(tip.x, tip.y); ctx.lineTo(right.x, right.y);
      ctx.closePath(); ctx.fill();
    }
  }
  // The strip itself, in short segments: no corner behind the camera can
  // make the whole runway disappear the way it did on a real phone.
  for (let a = -RUNWAY.length / 2; a < RUNWAY.length / 2; a += 92) {
    quad(a, a + 94, RUNWAY.width / 2, '#45414f');
    quad(a, a + 94, RUNWAY.width / 2 + 7, 'rgba(255,220,150,0.14)');
  }
  // Centreline dashes and blinking edge lights, big enough to read low.
  for (let a = -RUNWAY.length / 2 + 40; a <= RUNWAY.length / 2 - 20; a += 86) {
    const p = corner(a, 0, 3);
    if (p) {
      ctx.fillStyle = 'rgba(255,244,210,0.95)';
      ctx.fillRect(p.x - Math.max(2, p.scale * 3), p.y - 1.5, Math.max(4, p.scale * 6), Math.max(2, p.scale * 1.8));
    }
    for (const side of [-1, 1]) {
      const lamp = corner(a, side * RUNWAY.width * 0.66, 5);
      if (!lamp) continue;
      const blink = 0.35 + 0.65 * Math.abs(Math.sin(f.time * 3.2 + a * 0.02 + side));
      ctx.fillStyle = `rgba(255,190,90,${blink})`;
      ctx.beginPath();
      ctx.arc(lamp.x, lamp.y, Math.max(2.4, Math.min(13, lamp.scale * 4.2)), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Pillar of light + label with distance, clamped on screen when in front.
  const groundY = terrainHeight(RUNWAY.x, RUNWAY.z);
  const home = project(cam, RUNWAY.x, groundY, RUNWAY.z);
  const homeTop = project(cam, RUNWAY.x, groundY + 460, RUNWAY.z);
  if (home && homeTop) {
    const pw = Math.max(6, Math.min(52, home.scale * 46));
    const col = ctx.createLinearGradient(0, homeTop.y, 0, home.y);
    col.addColorStop(0, 'rgba(255,205,120,0)');
    col.addColorStop(1, isGoal ? 'rgba(255,205,120,0.6)' : 'rgba(255,205,120,0.28)');
    ctx.fillStyle = col;
    ctx.fillRect(home.x - pw / 2, homeTop.y, pw, Math.max(0, home.y - homeTop.y));
    if (isGoal) {
      const dist = Math.round(Math.hypot(f.x - RUNWAY.x, f.z - RUNWAY.z));
      ctx.font = 'bold 22px Georgia, serif';
      ctx.textAlign = 'center';
      const label = `🛬 PISTA · ${dist} m`;
      const tw = ctx.measureText(label).width + 30;
      const lx = Math.max(tw / 2 + 6, Math.min(cam.cx * 2 - tw / 2 - 6, home.x));
      const ly = Math.max(168, Math.min(home.y - 70, homeTop.y + 120));
      ctx.fillStyle = 'rgba(30,20,8,0.85)';
      ctx.beginPath(); ctx.roundRect(lx - tw / 2, ly - 28, tw, 40, 10); ctx.fill();
      ctx.fillStyle = '#ffe9bd';
      ctx.fillText(label, lx, ly);
    }
  }
}

function drawVillage(ctx, cam, f, village, index) {
  const lit = f.villagesLit[index];
  const base = terrainHeight(village.x, village.z);
  const centre = project(cam, village.x, base, village.z);
  if (!centre || centre.fwd > 5200) return;
  // Twelve little houses with pitched roofs, arranged by a fixed seed.
  for (let i = 0; i < 12; i++) {
    const ox = Math.sin(i * 2.39) * (60 + (i % 4) * 34);
    const oz = Math.cos(i * 1.71) * (55 + (i % 3) * 38);
    const hx = village.x + ox, hz = village.z + oz;
    const ground = terrainHeight(hx, hz);
    const p = project(cam, hx, ground, hz);
    if (!p) continue;
    const w = Math.max(2.4, p.scale * 26), hgt = Math.max(2.4, p.scale * 18);
    ctx.fillStyle = lit ? '#5a4038' : '#332c40';
    ctx.fillRect(p.x - w / 2, p.y - hgt, w, hgt);
    ctx.fillStyle = lit ? '#7a4a34' : '#241f33';
    ctx.beginPath();
    ctx.moveTo(p.x - w * 0.62, p.y - hgt);
    ctx.lineTo(p.x, p.y - hgt * 1.55);
    ctx.lineTo(p.x + w * 0.62, p.y - hgt);
    ctx.closePath(); ctx.fill();
    if (lit) {
      const flicker = 0.75 + 0.25 * Math.sin(f.time * 7 + i * 3.1);
      ctx.fillStyle = `rgba(255,205,110,${flicker})`;
      ctx.fillRect(p.x - w * 0.22, p.y - hgt * 0.62, w * 0.16, hgt * 0.3);
      ctx.fillRect(p.x + w * 0.1, p.y - hgt * 0.62, w * 0.16, hgt * 0.3);
    }
  }
  if (lit) {
    const glow = ctx.createRadialGradient(centre.x, centre.y, 4, centre.x, centre.y, Math.max(30, centre.scale * 260));
    glow.addColorStop(0, 'rgba(255,190,95,0.4)');
    glow.addColorStop(1, 'rgba(255,190,95,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(centre.x - centre.scale * 260, centre.y - centre.scale * 260, centre.scale * 520, centre.scale * 520);
  }
  if (!lit && f.objective - 2 === index) {
    const top = project(cam, village.x, base + 380, village.z);
    if (top) {
      const pw = Math.max(5, Math.min(40, centre.scale * 38));
      const col = ctx.createLinearGradient(0, top.y, 0, centre.y);
      col.addColorStop(0, 'rgba(255,214,130,0)');
      col.addColorStop(1, 'rgba(255,214,130,0.5)');
      ctx.fillStyle = col;
      ctx.fillRect(centre.x - pw / 2, top.y, pw, Math.max(0, centre.y - top.y));
    }
  }
  if (!lit && f.objective - 2 === index && centre.fwd < 4200) {
    ctx.font = 'bold 20px Georgia, serif';
    ctx.textAlign = 'center';
    const label = `${village.name} · pasá bajo`;
    const tw = ctx.measureText(label).width + 26;
    const ly = centre.y - Math.max(34, centre.scale * 90);
    ctx.fillStyle = 'rgba(16,12,36,0.78)';
    ctx.beginPath(); ctx.roundRect(centre.x - tw / 2, ly - 26, tw, 36, 10); ctx.fill();
    ctx.fillStyle = '#ffe9bd';
    ctx.fillText(label, centre.x, ly);
  }
  if (!lit) {
    // One cold blue window: somebody is awake, waiting.
    ctx.fillStyle = 'rgba(150,190,255,0.85)';
    ctx.fillRect(centre.x - 2, centre.y - Math.max(3, centre.scale * 10), 3.4, 4.4);
  }
}

function drawRing(ctx, cam, f, ring, opts) {
  // The objective ring big and labelled; optional rings the same green
  // gates, quieter, no repeated labels. None at all during landing.
  const { hit, isObjective, magnet, index } = opts;
  if (hit) return;
  const p = project(cam, ring.x, ring.alt, ring.z);
  if (!p || p.fwd > 4200) return;
  const radius = Math.max(14, p.scale * 86);
  const pulse = 1 + Math.sin(f.time * 2.6 + index) * 0.04;
  // Pillar of light from the ring down to the ground: a standing gate
  // you fly THROUGH, never a hoop lying flat whose plane you must guess.
  const ground = project(cam, ring.x, terrainHeight(ring.x, ring.z), ring.z);
  if (ground && !hit) {
    const pw = Math.max(4, p.scale * 16);
    const col = ctx.createLinearGradient(0, p.y, 0, ground.y);
    col.addColorStop(0, isObjective ? 'rgba(110,255,150,0.5)' : 'rgba(110,255,150,0.22)');
    col.addColorStop(1, 'rgba(110,255,150,0.02)');
    ctx.fillStyle = col;
    ctx.fillRect(p.x - pw / 2, p.y, pw, Math.max(0, ground.y - p.y));
    ctx.fillStyle = 'rgba(170,255,190,0.5)';
    ctx.beginPath();
    ctx.ellipse(ground.x, ground.y, pw * 1.7, pw * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Thick glowing hoop, taller than wide so "standing up" reads instantly.
  const rx = radius * 0.92 * pulse, ry = radius * 1.08 * pulse;
  ctx.save();
  ctx.shadowColor = 'rgba(90,255,140,0.95)';
  ctx.shadowBlur = isObjective ? 26 : 12;
  ctx.strokeStyle = hit ? 'rgba(140,255,180,0.55)' : (isObjective ? '#7dff9a' : 'rgba(125,255,154,0.75)');
  ctx.lineWidth = Math.max(5, p.scale * 13);
  ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = Math.max(2, p.scale * 4);
  ctx.beginPath(); ctx.ellipse(p.x, p.y, rx * 0.88, ry * 0.9, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  if (magnet && !hit) {
    // Magnet lines converging on the centre: the ring is pulling you in.
    ctx.strokeStyle = 'rgba(190,255,205,0.9)';
    ctx.lineWidth = 2.6;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + f.time * 1.6;
      const march = (f.time * 1.8 + i * 0.13) % 1;
      const r0 = radius * (1.9 - march * 0.9);
      const r1 = radius * (1.55 - march * 0.9);
      ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(a) * r0 * 0.92, p.y + Math.sin(a) * r0 * 1.08);
      ctx.lineTo(p.x + Math.cos(a) * r1 * 0.92, p.y + Math.sin(a) * r1 * 1.08);
      ctx.stroke();
    }
    ctx.font = 'bold 20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#c9ffd6';
    ctx.fillText('¡El aro te jala!', p.x, p.y - ry * 0.52);
  }
  if (!hit && isObjective && p.fwd < 2600) {
    ctx.font = `bold ${Math.max(15, Math.min(24, radius * 0.34))}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,30,16,0.72)';
    const label = 'ARO VERDE · +luz 💛 ▲';
    const tw = ctx.measureText(label).width + 24;
    const lx = Math.max(tw / 2 + 6, Math.min(cam.cx * 2 - tw / 2 - 6, p.x));
    ctx.beginPath(); ctx.roundRect(lx - tw / 2, p.y - ry - 44, tw, 32, 9); ctx.fill();
    ctx.fillStyle = '#c9ffd6';
    ctx.fillText(label, lx, p.y - ry - 22);
  }
  if (!hit) {
    // Four chevrons marching toward the centre: "come through here".
    const march = (f.time * 0.9) % 1;
    ctx.fillStyle = isObjective ? '#eaffea' : 'rgba(200,255,210,0.85)';
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      const d = radius * (1.45 - march * 0.35);
      const cxp = p.x + Math.cos(a) * d * 0.92;
      const cyp = p.y + Math.sin(a) * d * 1.08;
      const cs = Math.max(7, radius * 0.20);
      ctx.save();
      ctx.translate(cxp, cyp);
      ctx.rotate(a + Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, -cs); ctx.lineTo(cs * 0.75, cs * 0.55); ctx.lineTo(0, cs * 0.1); ctx.lineTo(-cs * 0.75, cs * 0.55);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // Rising motes inside: lift lives here.
    ctx.fillStyle = 'rgba(215,255,220,0.95)';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + f.time * 0.8;
      const rr = radius * (0.3 + 0.42 * ((f.time * 0.4 + i * 0.37) % 1));
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * rr * 0.7, p.y + Math.sin(a) * rr * 0.6, Math.max(1.6, p.scale * 4), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawAshAndThermals(ctx, cam, f) {
  for (const c of ASH_CLOUDS) {
    const cx = c.x + Math.sin(f.time * 0.05 * c.drift) * 130;
    const p = project(cam, cx, c.alt, c.z);
    if (!p || p.fwd > 4600) continue;
    const r = Math.max(18, p.scale * c.r);
    for (let i = 0; i < 6; i++) {
      const ox = Math.sin(i * 2.7 + f.time * 0.1) * r * 0.45;
      const oy = Math.cos(i * 1.9) * r * 0.16;
      const puff = ctx.createRadialGradient(p.x + ox, p.y + oy, 2, p.x + ox, p.y + oy, r * 0.55);
      puff.addColorStop(0, 'rgba(52,46,62,0.72)');
      puff.addColorStop(1, 'rgba(74,66,84,0)');
      ctx.fillStyle = puff;
      ctx.fillRect(p.x + ox - r * 0.55, p.y + oy - r * 0.55, r * 1.1, r * 1.1);
    }
  }
  if (!f.ashSeen && f.phase === 'flying') {
    // Name the dark cloud before it can hurt: rodeala.
    let nearest = null, nd = 1e9;
    for (const c of ASH_CLOUDS) {
      const cx = c.x + Math.sin(f.time * 0.05 * c.drift) * 130;
      const d = Math.hypot(f.x - cx, f.z - c.z);
      if (d < nd) { nd = d; nearest = { x: cx, z: c.z, alt: c.alt }; }
    }
    if (nearest && nd < 1700) {
      const p = project(cam, nearest.x, nearest.alt + 230, nearest.z);
      if (p) {
        ctx.font = 'bold 20px Georgia, serif';
        ctx.textAlign = 'center';
        const label = '☁ Nube de ceniza: rodeala';
        const tw = ctx.measureText(label).width + 28;
        ctx.fillStyle = 'rgba(24,20,34,0.85)';
        ctx.beginPath(); ctx.roundRect(p.x - tw / 2, p.y - 27, tw, 38, 10); ctx.fill();
        ctx.fillStyle = '#e8e2f2';
        ctx.fillText(label, p.x, p.y);
      }
    }
  }
  for (const t of f.thermals) {
    const ground = terrainHeight(t.x, t.z);
    const bottom = project(cam, t.x, ground, t.z);
    const top = project(cam, t.x, ground + 340, t.z);
    if (!bottom || !top) continue;
    const w = Math.max(8, Math.min(120, bottom.scale * t.r * 0.42));
    const fade = Math.min(1, (t.life - t.age) / 3) * Math.min(1, t.age * 2);
    const col = ctx.createLinearGradient(0, top.y, 0, bottom.y);
    col.addColorStop(0, 'rgba(255,255,255,0)');
    col.addColorStop(0.7, `rgba(255,255,255,${0.20 * fade})`);
    col.addColorStop(1, `rgba(255,255,255,${0.34 * fade})`);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(bottom.x - w, bottom.y);
    ctx.lineTo(top.x - w * 0.55, top.y);
    ctx.lineTo(top.x + w * 0.55, top.y);
    ctx.lineTo(bottom.x + w, bottom.y);
    ctx.closePath(); ctx.fill();
    // A spiral of ▲ climbing the column: rising air you can SEE.
    const heightPx = Math.max(0, bottom.y - top.y);
    for (let i = 0; i < 13; i++) {
      const phase = (f.time * 0.55 + i / 13) % 1;
      const yy = bottom.y - phase * heightPx;
      const xx = bottom.x + (top.x - bottom.x) * phase
        + Math.sin(phase * Math.PI * 4 + f.time * 2.2) * w * 0.55 * (1 - phase * 0.4);
      const cs = Math.max(5, Math.min(13, w * 0.22)) * (0.7 + phase * 0.5);
      ctx.fillStyle = `rgba(255,255,255,${(0.3 + phase * 0.7) * fade})`;
      ctx.beginPath();
      ctx.moveTo(xx, yy - cs);
      ctx.lineTo(xx + cs * 0.85, yy + cs * 0.6);
      ctx.lineTo(xx - cs * 0.85, yy + cs * 0.6);
      ctx.closePath(); ctx.fill();
    }
    if (f.time < f.liftLabelUntil && bottom.fwd < 2400) {
      ctx.font = 'bold 21px Georgia, serif';
      ctx.textAlign = 'center';
      const label = '▲ aire que sube ▲';
      const tw = ctx.measureText(label).width + 28;
      const ly = top.y - 14;
      ctx.fillStyle = 'rgba(30,20,8,0.78)';
      ctx.beginPath(); ctx.roundRect(top.x - tw / 2, ly - 27, tw, 38, 10); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, top.x, ly);
    }
  }
  // Volcano smoke, always breathing.
  for (let i = 0; i < 9; i++) {
    const rise = ((f.time * 14 + i * 67) % 420);
    const p = project(cam, VOLCANO.x + rise * 0.55, VOLCANO.height + 40 + rise, VOLCANO.z - rise * 0.2);
    if (!p) continue;
    const r = Math.max(6, p.scale * (60 + rise * 0.5));
    const puff = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, r);
    puff.addColorStop(0, 'rgba(96,84,104,0.4)');
    puff.addColorStop(1, 'rgba(96,84,104,0)');
    ctx.fillStyle = puff;
    ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
  }
}

function drawParticles(ctx, cam, f) {
  for (const p of f.particles) {
    const s = project(cam, p.x, p.alt, p.z);
    if (!s || s.fwd > 2400) continue;
    const alpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = `rgba(${p.colour},${alpha * 0.9})`;
    const r = Math.min(5, Math.max(1.2, s.scale * 3.2));
    ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, Math.PI * 2); ctx.fill();
  }
}

// The ferry itself: a brass-and-canvas lantern glider, seen from behind and
// above, wings flexing with the bank, cargo lantern swinging underneath.
function drawFerry(ctx, W, H, f) {
  const portrait = H > W;
  const cx = W / 2;
  // Pitch you can SEE: nose up climbs the frame, nose down drops it.
  const cy = H * (portrait ? 0.62 : 0.62) + Math.sin(f.time * 2.1) * 4 - f.pitchVis * H * 0.045;
  const size = portrait ? Math.min(H * 0.185, W * 0.27) : Math.min(H * 0.30, W * 0.40);
  // Ground shadow: height above the world, readable at a glance.
  const above = Math.max(0, f.alt - terrainHeight(f.x, f.z));
  const shadowScale = Math.max(0.25, 1 - above / 520);
  ctx.fillStyle = `rgba(8,8,24,${0.34 * shadowScale})`;
  ctx.beginPath();
  ctx.ellipse(cx + f.bank * size * 0.7, cy + size * (0.85 + above / 300),
    size * 1.05 * shadowScale, size * 0.13 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(cx, cy);
  // Bank exaggerated past the physics and body pitched with the stick,
  // so "acostado / subiendo / picando" is never a guess.
  ctx.rotate(f.bank * 0.62);
  ctx.transform(1, f.pitchVis * 0.10, 0, 1 - Math.abs(f.pitchVis) * 0.10, 0, 0);
  const flex = Math.sin(f.time * 3.2) * 0.012 + Math.abs(f.bank) * 0.05;
  // Wings: long canvas sails with rib stitching and ember tips.
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.rotate(-flex);
    const wing = ctx.createLinearGradient(0, 0, size * 1.05, 0);
    wing.addColorStop(0, '#e8d9b8');
    wing.addColorStop(0.75, '#d9b77c');
    wing.addColorStop(1, '#b06a3b');
    ctx.fillStyle = wing;
    ctx.beginPath();
    ctx.moveTo(size * 0.06, -size * 0.05);
    ctx.quadraticCurveTo(size * 0.55, -size * 0.16, size * 1.08, -size * 0.10);
    ctx.quadraticCurveTo(size * 1.12, -size * 0.02, size * 1.02, size * 0.03);
    ctx.quadraticCurveTo(size * 0.5, size * 0.10, size * 0.06, size * 0.09);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(120,78,40,0.55)';
    ctx.lineWidth = 1.4;
    for (let i = 1; i <= 6; i++) {
      const t = i / 7;
      ctx.beginPath();
      ctx.moveTo(size * (0.08 + t * 0.95), -size * (0.05 + t * 0.05));
      ctx.quadraticCurveTo(size * (0.1 + t * 0.95), size * 0.02, size * (0.08 + t * 0.9), size * 0.07);
      ctx.stroke();
    }
    // Ember tip lamp.
    const tipGlow = ctx.createRadialGradient(size * 1.06, -size * 0.05, 1, size * 1.06, -size * 0.05, size * 0.14);
    tipGlow.addColorStop(0, 'rgba(255,205,120,0.95)');
    tipGlow.addColorStop(1, 'rgba(255,160,70,0)');
    ctx.fillStyle = tipGlow;
    ctx.fillRect(size * 0.9, -size * 0.2, size * 0.32, size * 0.3);
    ctx.restore();
  }
  // Tailplane and fin.
  ctx.fillStyle = '#c9a061';
  ctx.beginPath();
  ctx.moveTo(-size * 0.34, size * 0.30);
  ctx.lineTo(size * 0.34, size * 0.30);
  ctx.lineTo(size * 0.24, size * 0.40);
  ctx.lineTo(-size * 0.24, size * 0.40);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a4f2e';
  ctx.beginPath();
  ctx.moveTo(0, size * 0.16);
  ctx.lineTo(size * 0.035, size * 0.42);
  ctx.lineTo(-size * 0.035, size * 0.42);
  ctx.closePath(); ctx.fill();
  // Fuselage: a brass boat hull, riveted, with a glass canopy.
  const hull = ctx.createLinearGradient(-size * 0.14, 0, size * 0.14, 0);
  hull.addColorStop(0, '#6e4526');
  hull.addColorStop(0.38, '#c98d4e');
  hull.addColorStop(0.55, '#eec27f');
  hull.addColorStop(1, '#7a4c28');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.34);
  ctx.quadraticCurveTo(size * 0.15, -size * 0.1, size * 0.11, size * 0.22);
  ctx.quadraticCurveTo(size * 0.06, size * 0.42, 0, size * 0.44);
  ctx.quadraticCurveTo(-size * 0.06, size * 0.42, -size * 0.11, size * 0.22);
  ctx.quadraticCurveTo(-size * 0.15, -size * 0.1, 0, -size * 0.34);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(80,48,20,0.6)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 5; i++) {
    const y = -size * 0.18 + i * size * 0.13;
    ctx.beginPath();
    ctx.moveTo(-size * 0.11, y);
    ctx.quadraticCurveTo(0, y + size * 0.035, size * 0.11, y);
    ctx.stroke();
  }
  // Canopy with the pilot's silhouette and lit instruments inside.
  const canopy = ctx.createRadialGradient(-size * 0.03, -size * 0.16, 2, 0, -size * 0.1, size * 0.17);
  canopy.addColorStop(0, 'rgba(190,230,255,0.95)');
  canopy.addColorStop(0.6, 'rgba(90,140,190,0.85)');
  canopy.addColorStop(1, 'rgba(40,60,110,0.9)');
  ctx.fillStyle = canopy;
  ctx.beginPath();
  ctx.ellipse(0, -size * 0.11, size * 0.085, size * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(30,24,40,0.9)';
  ctx.beginPath();
  ctx.arc(0, -size * 0.13, size * 0.038, 0, Math.PI * 2); // head
  ctx.fill();
  ctx.fillRect(-size * 0.045, -size * 0.10, size * 0.09, size * 0.07); // shoulders
  ctx.fillStyle = 'rgba(255,205,110,0.95)';
  ctx.fillRect(-size * 0.055, -size * 0.235, size * 0.028, size * 0.02);
  ctx.fillRect(size * 0.027, -size * 0.235, size * 0.028, size * 0.02);
  // The cargo lantern, swinging on its cable: the dawn itself.
  const swing = Math.sin(f.time * 1.7) * 0.16 - f.bank * 0.5;
  const lx = Math.sin(swing) * size * 0.30;
  const ly = size * 0.30 + Math.cos(swing) * size * 0.30;
  ctx.strokeStyle = 'rgba(50,36,24,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.30);
  ctx.lineTo(lx, ly - size * 0.07);
  ctx.stroke();
  const lampGlow = 0.35 + (f.light / 100) * 0.65;
  const lamp = ctx.createRadialGradient(lx, ly, 2, lx, ly, size * 0.30);
  lamp.addColorStop(0, `rgba(255,226,160,${lampGlow})`);
  lamp.addColorStop(0.35, `rgba(255,170,80,${lampGlow * 0.55})`);
  lamp.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = lamp;
  ctx.fillRect(lx - size * 0.3, ly - size * 0.3, size * 0.6, size * 0.6);
  ctx.fillStyle = '#3a2a1c';
  ctx.fillRect(lx - size * 0.045, ly - size * 0.085, size * 0.09, size * 0.03);
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.ellipse(lx, ly, size * 0.042, size * 0.06, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,58,28,0.9)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(lx, ly, size * 0.055, size * 0.075, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

// Speed you can feel: streaks rushing past when diving or fast.
function drawWindLines(ctx, W, H, f) {
  // Crosswind you can see: streaks sliding sideways, the way it pushes.
  if (f.phase === 'flying' && Math.abs(f.windCross) > 4 && !f.rollout) {
    const dir = Math.sign(f.windCross);
    ctx.strokeStyle = 'rgba(205,232,255,0.5)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 18; i++) {
      const lane = ((i * 173) % 100) / 100;
      const travel = (f.time * 0.55 + lane) % 1;
      const x = dir > 0 ? travel * W : W - travel * W;
      const y = H * 0.18 + ((i * 211) % 100) / 100 * H * 0.5;
      const len = 44 + Math.abs(f.windCross) * 5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dir * len, y + 4);
      ctx.stroke();
    }
  }
  const intensity = Math.max(0, Math.min(1, (f.speed - 62) / 42))
    + (f.climb < -7 ? 0.45 : 0);
  if (intensity <= 0.03 || f.phase !== 'flying') return;
  ctx.strokeStyle = `rgba(230,244,255,${0.16 + intensity * 0.4})`;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const seed = i * 137.5;
    const side = i % 2 ? 1 : -1;
    const lane = ((seed * 7) % 100) / 100;
    const travel = (f.time * (0.9 + intensity) + lane) % 1;
    const x = W / 2 + side * (W * 0.16 + lane * W * 0.36) * (0.55 + travel * 0.7);
    const y = H * 0.16 + ((seed * 13) % 100) / 100 * H * 0.62 + travel * H * 0.10;
    const len = 26 + intensity * 90 * travel;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + side * len * 0.35, y + len);
    ctx.stroke();
  }
}

export function renderWorld(ctx, W, H, f) {
  const cam = makeCamera(f, W, H, f.time);
  drawSky(ctx, W, H, cam, f);
  drawTerrain(ctx, W, H, cam);
  drawRunway(ctx, cam, f);
  VILLAGES.forEach((v, i) => drawVillage(ctx, cam, f, v, i));
  RINGS.forEach((r, i) => {
    const step = f.objective;
    if (step !== i * 2) return;   // only the objective ring, ever
    drawRing(ctx, cam, f, r, {
      hit: f.ringsHit[i], index: i,
      isObjective: step === i * 2, magnet: f.magnetRing === i,
    });
  });
  // Optional rings: freedom on the way, gone once landing starts.
  if (f.objective < 6 && !f.rollout) {
    OPTIONAL_RINGS.forEach((r, i) => drawRing(ctx, cam, f, r, {
      hit: f.optionalHit[i], index: 10 + i,
      isObjective: false, magnet: f.magnetOptional === i,
    }));
  }
  drawAshAndThermals(ctx, cam, f);
  drawParticles(ctx, cam, f);
  drawWindLines(ctx, W, H, f);
  drawFerry(ctx, W, H, f);
  if (juice.flash > 0.01) {
    ctx.fillStyle = `rgba(${juice.flashColour},${juice.flash * 0.5})`;
    ctx.fillRect(0, 0, W, H);
  }
  return cam;
}

export { project };
