// The carpet a player designs during a run: six choices, drawn at any size.

import { t } from './i18n.js';

export const DESIGN_STEPS = [
  { key: 'field', ask: 'Pick your colour', options: [
    { id: '#8e1f2b', name: 'Crimson' }, { id: '#1e2c4c', name: 'Royal Navy' }, { id: '#14543f', name: 'Emerald' },
    { id: '#0f6b6e', name: 'Teal' }, { id: '#54285f', name: 'Plum' }, { id: '#9a4a24', name: 'Terracotta' },
  ] },
  { key: 'border', ask: 'Pick your border', options: [
    { id: 'teeth', name: 'Prestige Teeth' }, { id: 'petals', name: 'Lotus Petals' }, { id: 'steps', name: 'Temple Steps' }, { id: 'beads', name: 'Prayer Beads' },
  ] },
  { key: 'centre', ask: 'Pick your centrepiece', options: [
    { id: 'lotus', name: 'Lotus' }, { id: 'sun', name: 'Sun' }, { id: 'mandala', name: 'Mandala' }, { id: 'diamond', name: 'Diamond' },
  ] },
  { key: 'pattern', ask: 'Pick your pattern', options: [
    { id: 'lattice', name: 'Lattice' }, { id: 'blossom', name: 'Blossoms' }, { id: 'stars', name: 'Night Stars' }, { id: 'waves', name: 'Waves' },
  ] },
  { key: 'accent', ask: 'Pick your thread', options: [
    { id: '#e8b84b', name: 'Gold Thread' }, { id: '#f08a3c', name: 'Marigold Thread' }, { id: '#8fc9dc', name: 'Sky Thread' }, { id: '#e89aa0', name: 'Rose Thread' },
  ] },
  { key: 'corner', ask: 'Pick your corners', options: [
    { id: 'fan', name: 'Peacock Fans' }, { id: 'flower', name: 'Corner Flowers' }, { id: 'gem', name: 'Corner Gems' },
  ] },
];

// Undecided parts stay plain, so the carpet visibly grows with each choice
export const plainDesign = (skin) => ({ field: skin.primary, accent: skin.trim, border: '', centre: '', pattern: '', corner: '' });

export function designName(design) {
  const label = (i) => DESIGN_STEPS[i].options.find((o) => o.id === design[DESIGN_STEPS[i].key])?.name;
  return `${t(label(0) || 'Prestige')} ${t(label(2) || 'Classic')}`;
}

const DESIGN_IVORY = '#f6eeda';

export function paintCarpet(ctx, w, h, design, logo) {
  const u = Math.min(w, h) / 100; // all sizes are in hundredths of the short side
  const { field, accent } = design;
  const deep = '#141b30';
  const cx = w / 2;
  const cy = h / 2;
  const at = (x, y, turn, draw) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    draw();
    ctx.restore();
  };
  const poly = (colour, ...pts) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    pts.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.fill();
  };
  const disc = (x, y, r, colour) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  // A ring of pointed petals
  const petals = (x, y, count, inner, outer, width, colour, offset = 0) => {
    for (let k = 0; k < count; k++) {
      at(x, y, ((k + offset) / count) * Math.PI * 2, () => {
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.moveTo(0, -inner);
        ctx.quadraticCurveTo(width, -(inner + outer) / 2, 0, -outer);
        ctx.quadraticCurveTo(-width, -(inner + outer) / 2, 0, -inner);
        ctx.fill();
      });
    }
  };
  const star = (x, y, points, outer, inner, colour) =>
    at(x, y, 0, () => {
      poly(colour, ...Array.from({ length: points * 2 }, (_, k) => {
        const r = k % 2 ? inner : outer;
        const a = (k / points) * Math.PI;
        return [Math.sin(a) * r, -Math.cos(a) * r];
      }));
    });
  const gem = (x, y, r, colour) => poly(colour, [x, y - r], [x + r, y], [x, y + r], [x - r, y]);

  // Bands from the edge inwards: accent, deep, ivory border, accent line, field
  for (const [inset, colour] of [[0, accent], [2, deep], [5, DESIGN_IVORY], [15, accent], [16.5, field]]) {
    ctx.fillStyle = colour;
    ctx.fillRect(inset * u, inset * u, w - inset * 2 * u, h - inset * 2 * u);
  }

  const edge = 16.5 * u;
  ctx.save();
  ctx.beginPath();
  ctx.rect(edge, edge, w - edge * 2, h - edge * 2);
  ctx.clip();
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 0.7 * u;
  const cell = 14 * u;
  const cols = Math.ceil(w / cell / 2) + 1;
  const rows = Math.ceil(h / cell / 2) + 1;
  for (let r = -rows; r <= rows; r++) {
    for (let c = -cols; c <= cols; c++) {
      const x = cx + c * cell;
      const y = cy + r * cell;
      const odd = (r + c) & 1;
      if (design.pattern === 'lattice') {
        if (odd) continue;
        ctx.beginPath();
        for (const [px, py] of [[0, -1], [1, 0], [0, 1], [-1, 0], [0, -1]]) ctx.lineTo(x + px * cell, y + py * cell);
        ctx.stroke();
        gem(x, y, 1.6 * u, accent);
      } else if (design.pattern === 'blossom' && !odd) {
        petals(x, y, 6, 1 * u, 5.5 * u, 2.4 * u, accent);
        disc(x, y, 1.1 * u, DESIGN_IVORY);
      } else if (design.pattern === 'stars') {
        star(x, y, odd ? 4 : 8, (odd ? 2.4 : 4.4) * u, (odd ? 0.8 : 2) * u, odd ? DESIGN_IVORY : accent);
      } else if (design.pattern === 'waves') {
        for (const s of [6.4, 4.2, 2]) {
          ctx.beginPath();
          ctx.arc(x + (r & 1 ? cell / 2 : 0), y + cell / 2, s * u, Math.PI, 0);
          ctx.stroke();
        }
      }
    }
  }
  ctx.restore();

  // The border motif repeats a whole number of times along each side
  if (design.border) {
    const motif = () => {
      if (design.border === 'teeth') {
        poly(field, [-3.4 * u, 3.4 * u], [0, -3.4 * u], [3.4 * u, 3.4 * u]);
        disc(0, 1.4 * u, 0.9 * u, accent);
      } else if (design.border === 'petals') {
        petals(0, 3.6 * u, 1, 0, 7.4 * u, 3.4 * u, field);
        for (const a of [-0.85, 0.85]) at(0, 3.6 * u, a, () => petals(0, 0, 1, 0, 5 * u, 2 * u, accent));
      } else if (design.border === 'steps') {
        ctx.fillStyle = field;
        for (const [sw, sy] of [[6.6, 1.2], [4.2, -1], [1.8, -3.2]]) ctx.fillRect((-sw / 2) * u, sy * u, sw * u, 2.3 * u);
      } else {
        disc(0, 0, 3 * u, field);
        disc(0, 0, 1.5 * u, accent);
      }
    };
    const run = (length, place) => {
      const n = Math.max(3, Math.round(length / (8 * u)));
      for (let k = 0; k < n; k++) place(((k + 0.5) / n - 0.5) * length);
    };
    const mid = 10 * u;
    run(w - 30 * u, (d) => {
      at(cx + d, mid, 0, motif);
      at(cx + d, h - mid, Math.PI, motif);
    });
    run(h - 30 * u, (d) => {
      at(mid, cy + d, -Math.PI / 2, motif);
      at(w - mid, cy + d, Math.PI / 2, motif);
    });
    for (const x of [mid, w - mid]) for (const y of [mid, h - mid]) star(x, y, 8, 4.2 * u, 2.2 * u, field);
  }

  const corners = [[edge, edge, 0], [w - edge, edge, 1], [w - edge, h - edge, 2], [edge, h - edge, 3]];
  if (design.corner) {
    for (const [x, y, q] of corners) {
      at(x, y, (q * Math.PI) / 2, () => {
        if (design.corner === 'fan') {
          for (const [r, colour] of [[17, accent], [15, deep], [12.5, DESIGN_IVORY], [10, accent], [7.5, field]]) {
            ctx.fillStyle = colour;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.arc(0, 0, r * u, 0, Math.PI / 2);
            ctx.fill();
          }
        } else if (design.corner === 'flower') {
          poly(deep, [0, 0], [19 * u, 0], [0, 19 * u]);
          petals(7 * u, 7 * u, 8, 1.4 * u, 7 * u, 2.6 * u, DESIGN_IVORY);
          disc(7 * u, 7 * u, 2 * u, accent);
        } else {
          gem(8.5 * u, 8.5 * u, 8 * u, accent);
          gem(8.5 * u, 8.5 * u, 6 * u, deep);
          gem(8.5 * u, 8.5 * u, 3.4 * u, DESIGN_IVORY);
        }
      });
    }
  }

  if (design.centre) {
    if (design.centre === 'diamond') {
      for (const [r, colour] of [[27, accent], [25, deep], [20.5, DESIGN_IVORY], [18.5, field], [11, accent]]) gem(cx, cy, r * u, colour);
      star(cx, cy, 8, 9 * u, 4 * u, DESIGN_IVORY);
    } else {
      disc(cx, cy, 25 * u, accent);
      disc(cx, cy, 23.4 * u, deep);
      if (design.centre === 'lotus') {
        petals(cx, cy, 12, 4 * u, 22 * u, 6 * u, accent, 0.5);
        petals(cx, cy, 12, 3 * u, 19 * u, 5.4 * u, DESIGN_IVORY);
        petals(cx, cy, 8, 2 * u, 12 * u, 4.6 * u, field, 0.5);
      } else if (design.centre === 'sun') {
        star(cx, cy, 16, 22 * u, 14 * u, accent);
        star(cx, cy, 16, 17 * u, 11 * u, DESIGN_IVORY);
        disc(cx, cy, 9.5 * u, field);
      } else {
        for (let k = 0; k < 16; k++) disc(cx + Math.sin((k / 8) * Math.PI) * 20 * u, cy + Math.cos((k / 8) * Math.PI) * 20 * u, 2 * u, accent);
        petals(cx, cy, 16, 9 * u, 18 * u, 3 * u, DESIGN_IVORY);
        disc(cx, cy, 10.5 * u, accent);
        petals(cx, cy, 8, 1 * u, 9.5 * u, 4 * u, field);
      }
      disc(cx, cy, 3.4 * u, accent);
    }
  }

  // Woven maker's label
  if (logo) {
    const lw = 30 * u;
    const lh = lw * (logo.height / logo.width);
    ctx.fillStyle = DESIGN_IVORY;
    ctx.fillRect(cx - lw / 2 - 2 * u, h - 15 * u - lh - 4 * u, lw + 4 * u, lh + 3 * u);
    ctx.drawImage(logo, cx - lw / 2, h - 15 * u - lh - 2.5 * u, lw, lh);
  }

  ctx.fillStyle = 'rgba(0,0,0,0.07)';
  for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let x = 0; x < w; x += 3) ctx.fillRect(x, 0, 1, h);
}
