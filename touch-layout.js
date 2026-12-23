// Positions use the safe viewport, so a browser toolbar or camera cutout
// never becomes part of a saved control's offset.
export const touchLabels = {
  fire: 'Fire',
  aim: 'Aim',
  jump: 'Jump',
  crouch: 'Crouch',
  reload: 'Reload',
  swap: 'Switch',
  leftFire: 'Left fire',
  flash: 'Tactical',
  sticky: 'Lethal',
  mode: 'Mode / hold',
  melee: 'Melee',
};
const ids = Object.keys(touchLabels);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export function readButtons(value) {
  const result = {};
  for (const id of ids) {
    const p = value?.[id];
    if (
      p &&
      [p.x, p.y, p.r].every(Number.isFinite) &&
      p.x >= 0 &&
      p.x <= 1 &&
      p.y >= 0 &&
      p.y <= 1 &&
      p.r >= 22 &&
      p.r <= 54
    )
      result[id] = { x: p.x, y: p.y, r: p.r };
  }
  return result;
}
function clearOf(p, b) {
  return Math.hypot(p.x - clamp(p.x, b.x, b.x + b.w), p.y - clamp(p.y, b.y, b.y + b.h)) >= p.r + 2;
}
export function findMeleePosition(layout, preferred = layout.melee) {
  const {left,top,w,h}=layout.bounds,r=preferred?.r||22;
  const clear=p=>p.x-r>=left+3 && p.x+r<=left+w-3 && p.y-r>=top+50 && p.y+r<=top+h-3 &&
    Math.hypot(p.x-left-w/2,p.y-top-h/2)>=r+30 &&
    Math.hypot(p.x-layout.joy.x,p.y-layout.joy.y)>=r+layout.joy.r*.65+2 &&
    [layout.map,layout.menu,layout.chat,layout.streak].every(b=>clearOf(p,b)) &&
    ids.filter(id=>id!=='melee').every(id=>!layout[id]||Math.hypot(p.x-layout[id].x,p.y-layout[id].y)>=r+layout[id].r+2);
  if(preferred&&clear(preferred))return preferred;
  let best=null,score=Infinity;
  const anchor=preferred||{x:left+w*.73,y:top+h*.35};
  for(let y=top+50+r;y<=top+h-r-3;y+=4)for(let x=left+r+3;x<=left+w-r-3;x+=4){
    const p={x,y,r};if(!clear(p))continue;
    const d=(x-anchor.x)**2+(y-anchor.y)**2;
    if(d<score){best=p;score=d;}
  }
  return best;
}
export function fitButtons(layout, buttons, { migrateMelee = true } = {}) {
  const { left, top, w, h } = layout.bounds;
  const next = { ...layout };
  for (const id of ids) {
    const p = buttons[id];
    if (!p) continue;
    const c = { x: left + p.x * w, y: top + p.y * h, r: p.r };
    if (
      c.x - c.r < left + 3 ||
      c.x + c.r > left + w - 3 ||
      c.y - c.r < top + 50 ||
      c.y + c.r > top + h - 3 ||
      Math.hypot(c.x - left - w / 2, c.y - top - h / 2) < c.r + 30 ||
      Math.hypot(c.x - layout.joy.x, c.y - layout.joy.y) < c.r + layout.joy.r * 0.65 + 2 ||
      ![layout.map, layout.menu, layout.chat, layout.streak].every((b) => clearOf(c, b))
    )
      return null;
    next[id] = c;
  }
  if (migrateMelee && !buttons.melee && next.melee) {
    next.melee=findMeleePosition(next,next.melee);
    if(!next.melee)return null;
  }
  for (const id of ids)
    if (buttons[id]) {
      const c = next[id];
      for (const key of ids) {
        const b = next[key];
        if (key !== id && b && Math.hypot(c.x - b.x, c.y - b.y) < c.r + b.r + 2) return null;
      }
    }
  // Hold breath and fire mode are mutually exclusive.
  next.steady = next.mode;
  return next;
}
export function placeButton(base, buttons, id, x, y, r) {
  if (!(id in touchLabels) || !Number.isFinite(x + y + r) || r < 22 || r > 54) return null;
  const { left, top, w, h } = base.bounds;
  const pos = {
    x: (clamp(x, left + 4 + r, left + w - 4 - r) - left) / w,
    y: (clamp(y, top + 51 + r, top + h - 4 - r) - top) / h,
    r,
  };
  const result = { ...buttons, [id]: pos };
  return fitButtons(base, result,{migrateMelee:false}) ? result : null;
}

// Firing and aiming are separate actions owned by the same pointer. Ignore
// small tap jitter. An existing free-look finger always takes precedence.
export function dragAim(gesture, p, busy) {
  const a = gesture?.aim;
  if (!a) return null;
  const dx = p.x - a.x,
    dy = p.y - a.y;
  if (!busy && !a.dragging && Math.hypot(dx, dy) < 5) return null;
  a.x = p.x;
  a.y = p.y;
  if (busy) {
    a.dragging = false;
    return null;
  }
  const gain = a.dragging ? 1 : 1 - 4 / Math.max(5, Math.hypot(dx, dy));
  a.dragging = true;
  return { dx: dx * gain, dy: dy * gain };
}
