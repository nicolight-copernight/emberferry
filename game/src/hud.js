// Instruments in plain words: Altura, Velocidad, a big SUBIENDO/BAJANDO
// sign nobody can miss, and the light you carry. No jargon gauges.
// and a compass ribbon. The objective banner answers "what do I do next?"
// at a glance, in portrait as well as landscape: a player on a vertical
// phone told us the title text was unreadable and he never knew whether
// to ring the bell, so the mission is three numbered steps and the next
// step is always on screen with an arrow and a distance.

import { objectiveTarget, SORTIE, PHASE } from './flight.js';
import { terrainHeight, VILLAGES } from './world.js';
import { project } from './render.js';

const BRASS = '#c98d4e';
const LIT = '#ffd98a';
const DIM = 'rgba(255,217,138,0.62)';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(22,16,40,0.86)';
  ctx.strokeStyle = 'rgba(201,141,78,0.8)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = BRASS;
  for (const [rx, ry] of [[x + 9, y + 9], [x + w - 9, y + 9], [x + 9, y + h - 9], [x + w - 9, y + h - 9]]) {
    ctx.beginPath(); ctx.arc(rx, ry, 2.6, 0, Math.PI * 2); ctx.fill();
  }
}

function dial(ctx, cx, cy, r, value, min, max, label, unit) {
  ctx.fillStyle = '#171226';
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    const inner = i % 5 === 0 ? r * 0.72 : r * 0.82;
    ctx.strokeStyle = DIM;
    ctx.lineWidth = i % 5 === 0 ? 2.2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92);
    ctx.stroke();
  }
  const t = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const a = Math.PI * 0.75 + t * Math.PI * 1.5;
  ctx.strokeStyle = '#ffb45e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8);
  ctx.stroke();
  ctx.fillStyle = LIT;
  ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
  ctx.font = `bold ${Math.round(r * 0.42)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(value)), cx, cy + r * 0.48);
  ctx.fillStyle = DIM;
  ctx.font = `${Math.round(r * 0.3)}px Georgia, serif`;
  ctx.fillText(`${label} ${unit}`, cx, cy + r * 0.74);
}

function compassRibbon(ctx, W, f, portrait) {
  const w = portrait ? Math.min(W - 24, 300) : Math.min(400, W * 0.34);
  const x = portrait ? (W - w) / 2 : W - w - 16;
  const y = portrait ? 118 : 14;
  panel(ctx, x, y, w, 38);
  const deg = ((f.heading * 180 / Math.PI) % 360 + 360) % 360;
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  ctx.textAlign = 'center';
  const range = portrait ? 45 : 60;
  for (let d = -range; d <= range; d += 15) {
    const heading = ((Math.round((deg + d) / 15) * 15) % 360 + 360) % 360;
    const offset = ((heading - deg + 540) % 360) - 180;
    const px = x + w / 2 + (offset / range) * (w / 2 - 22);
    ctx.fillStyle = names[heading] ? LIT : DIM;
    ctx.font = names[heading] ? 'bold 16px Georgia, serif' : '12px Georgia, serif';
    ctx.fillText(names[heading] || String(heading), px, y + 25);
  }
  ctx.fillStyle = '#ffb45e';
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - 7, y + 38);
  ctx.lineTo(x + w / 2 + 7, y + 38);
  ctx.lineTo(x + w / 2, y + 28);
  ctx.closePath(); ctx.fill();
}

// The next step, always: number, plain words, an arrow that turns with
// the target's bearing, and the distance. Never a riddle.
function objectiveBanner(ctx, W, H, f, portrait) {
  const step = SORTIE[f.objective];
  const target = objectiveTarget(f);
  const bw = portrait ? W - 20 : Math.min(520, W * 0.46);
  const bx = portrait ? 10 : 16;
  const by = 10;
  const bh = portrait ? 96 : 84;
  panel(ctx, bx, by, bw, bh);
  ctx.textAlign = 'left';
  ctx.fillStyle = DIM;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText(step ? `OBJETIVO ${f.objective + 1} DE ${SORTIE.length}` : 'MISIÓN CUMPLIDA', bx + 16, by + 24);
  ctx.fillStyle = '#ffe9bd';
  ctx.font = `bold ${portrait ? 25 : 23}px Georgia, serif`;
  ctx.fillText(step ? step.label : 'Amanecer entregado', bx + 16, by + (portrait ? 56 : 52), bw - 118);
  // Village lanterns + score, small under the words.
  VILLAGES.forEach((v, i) => {
    const lx = bx + 24 + i * 30, ly = by + bh - 16;
    ctx.fillStyle = f.villagesLit[i] ? '#ffd98a' : 'rgba(160,160,190,0.45)';
    ctx.beginPath(); ctx.ellipse(lx, ly, 6, 8, 0, 0, Math.PI * 2); ctx.fill();
    if (f.villagesLit[i]) {
      ctx.fillStyle = 'rgba(255,190,95,0.3)';
      ctx.beginPath(); ctx.arc(lx, ly, 14, 0, Math.PI * 2); ctx.fill();
    }
  });
  ctx.fillStyle = DIM;
  ctx.font = '14px Georgia, serif';
  ctx.fillText(`puntos ${f.score}`, bx + 118, by + bh - 11);
  if (!target) return;
  const dist = Math.round(Math.hypot(f.x - target.x, f.z - target.z));
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${dist} m`, bx + bw - 16, by + (portrait ? 56 : 52));
  ctx.textAlign = 'left';
}

// The guide arrow lives big at centre-low, where the eyes already are:
// point the nose where it points. Behind you, it says so in words.
function guideArrow(ctx, W, H, f, portrait) {
  const target = objectiveTarget(f);
  if (!target) return;
  const dist = Math.round(Math.hypot(f.x - target.x, f.z - target.z));
  const bearing = Math.atan2(target.x - f.x, -(target.z - f.z));
  let rel = bearing - f.heading;
  rel = ((rel + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  const cx = W * (portrait ? 0.30 : 0.30);
  const cy = H - (portrait ? 246 : 252);
  const behind = Math.abs(rel) > Math.PI * 0.62;
  ctx.save();
  ctx.fillStyle = 'rgba(22,16,40,0.78)';
  ctx.strokeStyle = behind ? '#ffb45e' : 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(cx, cy, 46, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.translate(cx, cy);
  ctx.rotate(rel);
  ctx.fillStyle = behind ? '#ffb45e' : '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -34); ctx.lineTo(19, 10); ctx.lineTo(7, 10);
  ctx.lineTo(7, 30); ctx.lineTo(-7, 30); ctx.lineTo(-7, 10); ctx.lineTo(-19, 10);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillStyle = behind ? '#ffb45e' : '#ffffff';
  ctx.fillText(behind ? '¡Girá! El objetivo está atrás' : 'Seguí la flecha', cx, cy + 68);
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillStyle = '#ffe9bd';
  ctx.fillText(`faltan ${dist} m`, cx, cy + 90);
}

// A diamond pinned on the objective itself when it is in view, so the
// eye lands on the ring / village / runway, not on empty sky.
function objectiveMarker(ctx, W, H, cam, f) {
  const target = objectiveTarget(f);
  if (!target) return;
  const p = project(cam, target.x, target.alt, target.z);
  if (!p || p.x < 30 || p.x > W - 30 || p.y < 130 || p.y > H - 190) return;
  const pulse = 1 + Math.sin(f.time * 3.4) * 0.15;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.2;
  const s = 20 * pulse;
  ctx.strokeRect(-s / 2, -s / 2, s, s);
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2); ctx.fill();
}

export function drawHud(ctx, W, H, cam, f) {
  const portrait = H > W;
  objectiveBanner(ctx, W, H, f, portrait);
  compassRibbon(ctx, W, f, portrait);
  // Crosswind named in plain words when it actually pushes you.
  if (Math.abs(f.windCross) > 4 && !f.rollout) {
    const text = f.windCross > 0 ? 'Viento → te empuja' : '← Viento te empuja';
    ctx.font = 'bold 17px Georgia, serif';
    const tw = ctx.measureText(text).width + 30;
    const ty = portrait ? 168 : 64;
    ctx.fillStyle = 'rgba(22,16,40,0.82)';
    ctx.strokeStyle = 'rgba(190,220,255,0.75)';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.roundRect((W - tw) / 2, ty - 24, tw, 36, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d9ecff';
    ctx.textAlign = 'center';
    ctx.fillText(text, W / 2, ty);
  }
  objectiveMarker(ctx, W, H, cam, f);
  guideArrow(ctx, W, H, f, portrait);

  // Contextual bell hint: only when losing height, so the bell reads as
  // the answer to a problem the player can feel, not a mystery button.
  const aboveGround = Math.max(0, f.alt - terrainHeight(f.x, f.z));
  const stepNow = SORTIE[f.objective];
  const distRunway = stepNow && stepNow.kind === 'runway'
    ? Math.hypot(f.x + 450, f.z - 650) : 9999;
  if (f.rollout) {
    ctx.font = 'bold 21px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9bd';
    ctx.fillText(`Frenando en la pista… aterrizaje ${f.landingGrade}`, W / 2, portrait ? 216 : H * 0.24);
  } else if (stepNow && stepNow.kind === 'runway' && distRunway < 800 && aboveGround < 150) {
    const text = aboveGround > 42 ? 'Bajá suave hacia la pista…' : '¡Ahora nivelá! Arrastrá ↑ suave';
    ctx.font = 'bold 21px Georgia, serif';
    const tw = Math.min(W - 24, ctx.measureText(text).width + 36);
    const ty = portrait ? 216 : H * 0.24;
    ctx.fillStyle = 'rgba(22,16,40,0.88)';
    ctx.strokeStyle = 'rgba(255,205,130,0.9)';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.roundRect((W - tw) / 2, ty - 30, tw, 46, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe9bd';
    ctx.textAlign = 'center';
    ctx.fillText(text, W / 2, ty, tw - 20);
  } else if (f.climb < -2.5 && aboveGround < 320 && f.bellCooldown <= 0 && f.light >= 7 && f.objective < SORTIE.length - 1) {
    const text = 'Tocá la campana 🔔 para subir ▲';
    ctx.font = 'bold 20px Georgia, serif';
    const tw = Math.min(W - 24, ctx.measureText(text).width + 36);
    const ty = portrait ? 176 : H * 0.20;
    ctx.fillStyle = 'rgba(22,16,40,0.85)';
    ctx.strokeStyle = 'rgba(255,205,130,0.8)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.roundRect((W - tw) / 2, ty - 30, tw, 46, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe9bd';
    ctx.textAlign = 'center';
    ctx.fillText(text, W / 2, ty, tw - 20);
  } else if (f.message && f.time < f.messageUntil) {
    ctx.font = 'italic bold 20px Georgia, serif';
    ctx.textAlign = 'center';
    const tw = Math.min(W - 24, ctx.measureText(f.message).width + 36);
    const ty = portrait ? 176 : H * 0.20;
    ctx.fillStyle = 'rgba(22,16,40,0.8)';
    ctx.beginPath(); ctx.roundRect((W - tw) / 2, ty - 30, tw, 46, 12); ctx.fill();
    ctx.fillStyle = '#ffe9bd';
    ctx.fillText(f.message, W / 2, ty, tw - 20);
  }

  // Instrument panel, bottom centre; full width and shorter in portrait
  // so the touch buttons sit above it without covering the dials.
  const pw = portrait ? W - 16 : Math.min(640, W * 0.62);
  const ph = portrait ? 118 : 128;
  const px = (W - pw) / 2, py = H - ph - 30;
  panel(ctx, px, py, pw, ph);
  const r = portrait ? 36 : 44;
  dial(ctx, px + pw * 0.14, py + ph * 0.52, r, aboveGround, 0, 600, 'Altura', 'm');
  dial(ctx, px + pw * 0.37, py + ph * 0.52, r, f.speed * 3.6, 0, 400, 'Velocidad', 'km/h');

  // SUBIENDO / BAJANDO, huge and coloured: the one question a new
  // player always asks, answered without reading a needle.
  const climbing = f.climb > 0.8, sinking = f.climb < -0.8;
  const bx2 = px + pw * 0.50, bw2 = pw * 0.30, by2 = py + 12, bh2 = ph - 30;
  ctx.fillStyle = climbing ? 'rgba(24,84,44,0.92)' : sinking ? 'rgba(96,34,28,0.92)' : 'rgba(38,34,64,0.92)';
  ctx.strokeStyle = climbing ? '#7dff9a' : sinking ? '#ff9a7a' : BRASS;
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.roundRect(bx2, by2, bw2, bh2, 10); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = climbing ? '#c9ffd6' : sinking ? '#ffd2c2' : LIT;
  ctx.font = `bold ${portrait ? 21 : 24}px Georgia, serif`;
  ctx.fillText(climbing ? '▲ SUBIENDO' : sinking ? '▼ BAJANDO' : '— NIVELADO', bx2 + bw2 / 2, by2 + bh2 * 0.52, bw2 - 8);
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText(`${f.climb > 0 ? '+' : ''}${f.climb.toFixed(1)} m/s`, bx2 + bw2 / 2, by2 + bh2 * 0.82);

  const gx = px + pw * 0.845, gy = py + 16, gw = 34, gh = ph - 42;
  ctx.fillStyle = '#171226';
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(gx, gy, gw, gh, 8); ctx.fill(); ctx.stroke();
  const lightH = (Math.min(130, f.lightShown) / 130) * (gh - 6);
  const lightGrad = ctx.createLinearGradient(0, gy + gh, 0, gy);
  lightGrad.addColorStop(0, '#c94f1e');
  lightGrad.addColorStop(0.6, '#f08a2e');
  lightGrad.addColorStop(1, '#ffd98a');
  ctx.fillStyle = lightGrad;
  ctx.beginPath(); ctx.roundRect(gx + 3, gy + gh - 3 - lightH, gw - 6, lightH, 5); ctx.fill();
  const flashing = f.time < f.lightFlashUntil;
  if (flashing) {
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.roundRect(gx - 4, gy - 4, gw + 8, gh + 8, 10); ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('+luz 💛', gx + gw / 2, gy - 12);
  }
  ctx.fillStyle = f.light < 22 ? '#ff9a7a' : LIT;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('LUZ', gx + gw / 2, py + ph - 7);
  if (!flashing) ctx.fillText(String(Math.round(f.light)), gx + gw / 2, gy - 4);

  ctx.fillStyle = 'rgba(22,16,40,0.8)';
  ctx.fillRect(px, py + ph + 4, pw, 7);
  ctx.fillStyle = f.hull > 45 ? '#9fd08a' : f.hull > 20 ? '#ffb45e' : '#ff7a5e';
  ctx.fillRect(px, py + ph + 4, pw * (f.hull / 100), 7);
  ctx.fillStyle = DIM;
  ctx.font = '11px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('TU AVIÓN', px + 2, py + ph + 3);

  if (!portrait) {
    const bx = W - 150, by = H - 92;
    panel(ctx, bx, by, 134, 76);
    const ready = f.bellCooldown <= 0 && f.light >= 6;
    ctx.fillStyle = ready ? LIT : DIM;
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('🔔 ESPACIO', bx + 67, by + 30);
    ctx.font = '12.5px Georgia, serif';
    ctx.fillText(ready ? 'campana = aire que sube ▲' : 'la campana descansa…', bx + 67, by + 50);
    ctx.fillStyle = DIM;
    ctx.fillText('gasta un poco de tu luz', bx + 67, by + 66);
  }
}

function fitFont(ctx, text, maxWidth, startPx, weight = 'bold') {
  let px = startPx;
  ctx.font = `${weight} ${px}px Georgia, serif`;
  while (ctx.measureText(text).width > maxWidth && px > 12) {
    px -= 2;
    ctx.font = `${weight} ${px}px Georgia, serif`;
  }
  return px;
}

export function drawTitle(ctx, W, H, f) {
  const portrait = H > W;
  ctx.fillStyle = 'rgba(14,10,32,0.55)';
  ctx.fillRect(0, 0, W, H);
  const cardW = Math.min(W - 24, portrait ? W - 24 : 760);
  const cardX = (W - cardW) / 2;
  const cardY = portrait ? H * 0.055 : H * 0.035;
  const cardH = portrait ? H * 0.80 : H * 0.93;
  panel(ctx, cardX, cardY, cardW, cardH);
  const cx = W / 2;
  ctx.textAlign = 'center';
  let y = cardY + (portrait ? 64 : 62);
  ctx.fillStyle = '#ffd98a';
  fitFont(ctx, 'EMBERFERRY', cardW - 36, portrait ? 52 : 64);
  ctx.fillText('EMBERFERRY', cx, y);
  y += portrait ? 38 : 44;
  ctx.fillStyle = '#ffe9bd';
  fitFont(ctx, 'Llevá el amanecer a tres pueblos.', cardW - 36, portrait ? 21 : 25, 'italic');
  ctx.fillText('Llevá el amanecer a tres pueblos.', cx, y);

  // The mission in three numbered steps, big enough to read on a phone.
  const steps = [
    ['1', 'Pasá por los aros verdes', 'Cada aro te jala y te da luz 💛 y aire que sube.'],
    ['2', 'Pasá bajo sobre 3 pueblos', 'Les dejás luz y tu tanque se rellena 💛'],
    ['3', 'Aterrizá en la pista del lago', 'Bajá suave, nivelá al final y frená rodando.'],
  ];
  y += portrait ? 30 : 34;
  const stepH = portrait ? 92 : 68;
  for (const [num, head, sub] of steps) {
    const sy = y;
    ctx.fillStyle = 'rgba(255,205,130,0.16)';
    ctx.beginPath(); ctx.roundRect(cardX + 16, sy, cardW - 32, stepH - 12, 12); ctx.fill();
    ctx.fillStyle = '#ffb45e';
    ctx.beginPath(); ctx.arc(cardX + 48, sy + (stepH - 12) / 2, 21, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#241a3e';
    ctx.font = 'bold 24px Georgia, serif';
    ctx.fillText(num, cardX + 48, sy + (stepH - 12) / 2 + 8);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe9bd';
    fitFont(ctx, head, cardW - 110, portrait ? 23 : 24);
    ctx.fillText(head, cardX + 82, sy + (portrait ? 36 : 32));
    ctx.fillStyle = DIM;
    fitFont(ctx, sub, cardW - 110, portrait ? 17 : 18, 'normal');
    ctx.fillText(sub, cardX + 82, sy + (portrait ? 62 : 56));
    ctx.textAlign = 'center';
    y += stepH;
  }

  y += portrait ? 10 : 6;
  // Legend: one colour = one thing, in plain words.
  ctx.fillStyle = '#c9ffd6';
  fitFont(ctx, '🟢 aro verde = te jala, te da luz y te sube', cardW - 36, portrait ? 19 : 20);
  ctx.fillText('🟢 aro verde = te jala, te da luz y te sube', cx, y);
  y += portrait ? 30 : 32;
  ctx.fillStyle = '#ffffff';
  fitFont(ctx, '🔔 campana = aire que sube ▲', cardW - 36, portrait ? 19 : 20);
  ctx.fillText('🔔 campana = aire que sube ▲', cx, y);
  y += portrait ? 30 : 32;
  ctx.fillStyle = '#ffd98a';
  fitFont(ctx, '💛 luz amarilla = lo que llevás a los pueblos', cardW - 36, portrait ? 19 : 20);
  ctx.fillText('💛 luz amarilla = lo que llevás a los pueblos', cx, y);
  y += portrait ? 29 : 31;
  ctx.fillStyle = '#d9ecff';
  fitFont(ctx, '💨 viento te empuja · nube gris de ceniza: rodeala', cardW - 36, portrait ? 18 : 19);
  ctx.fillText('💨 viento te empuja · nube gris de ceniza: rodeala', cx, y);
  y += portrait ? 29 : 31;
  ctx.fillStyle = '#ffd98a';
  fitFont(ctx, '🟢 aros en el camino: pasalos si querés, +luz', cardW - 36, portrait ? 18 : 19);
  ctx.fillText('🟢 aros en el camino: pasalos si querés, +luz', cx, y);
  y += portrait ? 34 : 36;
  ctx.fillStyle = '#ffffff';
  fitFont(ctx, 'Arrastrá para volar · Campana = aire que sube (gasta luz)', cardW - 36, portrait ? 20 : 21);
  ctx.fillText('Arrastrá para volar · Campana = aire que sube (gasta luz)', cx, y);
  y += portrait ? 32 : 34;
  ctx.fillStyle = '#ffe9bd';
  fitFont(ctx, '↑ arrastrar sube · ↓ pica y acelera · ↔ gira', cardW - 36, portrait ? 19 : 20);
  ctx.fillText('↑ arrastrar sube · ↓ pica y acelera · ↔ gira', cx, y);
  y += portrait ? 28 : 30;
  ctx.fillStyle = DIM;
  fitFont(ctx, 'Cada campanada gasta un poco de tu luz.', cardW - 36, portrait ? 16 : 17, 'normal');
  ctx.fillText('Cada campanada gasta un poco de tu luz.', cx, y);

  const pulse = 0.7 + 0.3 * Math.sin(f.time * 3);
  ctx.fillStyle = `rgba(255,205,120,${pulse})`;
  fitFont(ctx, portrait ? 'TOCÁ PARA VOLAR' : 'ENTER o clic para volar', cardW - 36, portrait ? 30 : 30);
  ctx.fillText(portrait ? 'TOCÁ PARA VOLAR' : 'ENTER o clic para volar', cx, cardY + cardH - 30);
}

export function drawEnd(ctx, W, H, f) {
  const portrait = H > W;
  ctx.fillStyle = 'rgba(14,10,32,0.6)';
  ctx.fillRect(0, 0, W, H);
  const cardW = Math.min(W - 24, 680);
  const cardX = (W - cardW) / 2;
  const cardY = H * 0.16;
  const cardH = portrait ? H * 0.58 : H * 0.62;
  panel(ctx, cardX, cardY, cardW, cardH);
  ctx.textAlign = 'center';
  const won = f.phase === PHASE.WON;
  ctx.fillStyle = won ? '#ffd98a' : '#ffb09a';
  fitFont(ctx, won ? 'AMANECER ENTREGADO' : 'LA FAROLA SE APAGA', cardW - 36, portrait ? 34 : 44);
  ctx.fillText(won ? 'AMANECER ENTREGADO' : 'LA FAROLA SE APAGA', W / 2, cardY + 70);
  ctx.fillStyle = '#ffe9bd';
  fitFont(ctx, won ? 'Tres pueblos despiertan con luz.' : f.endReason, cardW - 40, 20, 'italic');
  ctx.fillText(won ? 'Tres pueblos despiertan con luz.' : f.endReason, W / 2, cardY + 112);
  const lit = f.villagesLit.filter(Boolean).length;
  ctx.font = '20px Georgia, serif';
  const mins = Math.floor((f.finalTime || f.time) / 60);
  const secs = Math.round((f.finalTime || f.time) % 60);
  ctx.fillText(`Pueblos con luz: ${lit} / 3 · Aros: ${f.ringsHit.filter(Boolean).length} / 3`, W / 2, cardY + 158);
  ctx.fillText(`Tiempo: ${mins}:${String(secs).padStart(2, '0')} · Luz sobrante: ${Math.round(f.light)}`, W / 2, cardY + 190);
  if (won && f.landingGrade) {
    ctx.fillStyle = '#c9ffd6';
    ctx.fillText(`Aterrizaje: ${f.landingGrade} 🛬`, W / 2, cardY + 222);
    ctx.fillStyle = '#ffe9bd';
  }
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillStyle = '#ffd98a';
  ctx.fillText(`Puntos ${f.score}`, W / 2, cardY + 268);
  const pulse = 0.7 + 0.3 * Math.sin(f.time * 3);
  ctx.fillStyle = `rgba(255,205,120,${pulse})`;
  fitFont(ctx, portrait ? 'TOCÁ PARA VOLAR OTRA VEZ' : 'R o ENTER para volar otra vez', cardW - 36, 24);
  ctx.fillText(portrait ? 'TOCÁ PARA VOLAR OTRA VEZ' : 'R o ENTER para volar otra vez', W / 2, cardY + cardH - 34);
}
