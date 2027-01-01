// Shared artwork for the front end, lobby and map editor.
const paths = new Map();
const icons = {
  pad:'M6 6h12q3 0 4 10c0 4-2 4-6 0H8c-4 4-6 4-6 0Q3 6 6 6M6 11h4M8 9v4m7-1h.3M18 10h.3',
  sound:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q7 7 0 14',
  screen:'M2 4h20v13H2zM8 21h8M12 17v4',
  restore:'M3 3v6h6M3 9a9 9 0 1 1 0 7M3 9h6',

  aimMark: 'M12 2v6m0 8v6M2 12h6m8 0h6',
  back: 'M20 12H4m7-7-7 7 7 7',
  arrow: 'M3 12h18M13 4l8 8-8 8',
  next: 'M8 4l8 8-8 8',
  prev: 'M16 4l-8 8 8 8',
  down: 'M5 9l7 7 7-7',
  close: 'M5 5l14 14M19 5L5 19',
  settings: 'M3 7h5m4 0h9M3 17h10m4 0h4M8 4h4v6H8zM13 14h4v6h-4z',
  room: 'M3 4h18v16H3zM8 9h8M8 14h4',
  builder: 'M12 2l10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5',
  kit: 'M3 7h18v13H3zM8 7V4h8v3M3 12h18M9 10v5h6v-5',
  user: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
  players: 'M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 21a7 7 0 0 1 14 0M16 4q7 4 0 8m1 2q5 1 5 7',
  bot: 'M3 7h18v13H3zM12 7V3M8 12v3m8-3v3',
  copy: 'M8 8h13v13H8zM4 16H3V3h13v2',
  check: 'M3 12l6 6L21 5',
  exit: 'M10 3H3v18h7M8 12h13m-6-6 6 6-6 6',
  admin: 'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
  god: 'M12 2l9 4v5q0 7-9 11-9-4-9-11V6zM12 7v9M8 11h8',
  kick: 'M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 21a7 7 0 0 1 14 0M15 9h8',
  swap: 'M3 7h17l-5-5m6 15H4l5 5',
  play: 'M6 3l14 9-14 9z',
  invite: 'M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 21a7 7 0 0 1 14 0M19 5v8m-4-4h8',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  gear: 'M12 2l9 5v10l-9 5-9-5V7zM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  menu: 'M3 5h18M3 12h13M3 19h18',
  undo: 'M9 4l-6 6 6 6M3 10h11a7 7 0 0 1 7 7v3',
  redo: 'M15 4l6 6-6 6M21 10H10a7 7 0 0 0-7 7v3',
  save: 'M4 3h13l4 4v14H3V3zM8 3v6h8V3M8 21v-8h8v8',
  verify: 'M9 5h11M9 12h11M9 19h11M2 4l2 2 3-4M2 11l2 2 3-4M2 18l2 2 3-4',
  size: 'M4 10V4h6M4 4l6 6m4 4 6 6m-6 0h6v-6',
  start: 'M12 2a10 10 0 1 1 0 20 10 10 0 1 1 0-20M12 7l4 9-4-2-4 2z',
  road: 'M3 22L8 2m8 0 5 20M12 2v4m0 3v5m0 3v5',
  ladder: 'M5 1v22M19 1v22M5 4h14M5 9h14M5 14h14M5 19h14',
  plus: 'M12 3v18M3 12h18',
  cube: 'M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10',
  terrain: 'M2 19l8-15 5 9 3-5 5 11zM7 10l3 2 2-3',
  select: 'M5 3l15 10-7 1-4 7z',
  multi: 'M4 11V4h7M4 16v4h5M16 4h4v5M11 11h10v10H11z',
  snap: 'M4 3h5v10a3 3 0 0 0 6 0V3h5v10a8 8 0 0 1-16 0zM4 8h5M15 8h5',
  fullscreen: 'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',
  fit: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6M9 9h6v6H9z',
  top: 'M3 3h18v18H3zM12 3v18M3 12h18',
  pen: 'M4 15L16 3l5 5L9 20l-6 1zM13 6l5 5',
  weather:
    'M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
  paint: 'M3 4h15v6H3zM18 7h3v6h-9v3M10 16h4v6h-4z',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3l-1 1v2m0 2v2',
  publish: 'M12 16V3M5 10l7-7 7 7M3 15v6h18v-6',
  delete: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  move: 'M12 2v20M2 12h20M8 6l4-4 4 4M8 18l4 4 4-4M6 8l-4 4 4 4M18 8l4 4-4 4',
  turn: 'M4 9a9 9 0 1 1 0 7M4 3v6h6',
  warning: 'M12 3L2 21h20zM12 9v6m0 2v2',
  wordmark:
    'M1 1H49L57 9V32L50 38L58 45V68L49 77H1ZM19 16V31H39V16ZM19 46V62H40V46ZM64 1H113L121 9V40L111 49L124 77H104L92 50H82V77H64ZM82 16V35H103V16ZM129 1H181V17H147V31H176L170 46H147V61H181V77H129ZM185 77L204 1H233L252 77H233L230 62H207L204 77ZM210 47H227L219 12ZM257 10L266 1H306L314 9V28H296V17H275V61H296V50H314V69L306 77H266L257 68ZM321 1H339V30H357V1H375V77H357V46H339V77H321Z',
};
function artPath(key) {
  if (typeof Path2D === 'undefined' || !icons[key]) return null;
  if (!paths.has(key)) paths.set(key, new Path2D(icons[key]));
  return paths.get(key);
}
export const T = {
  bg: '#0a1015',
  panel: '#19252e',
  line: '#31424e',
  accent: '#d0ff43',
  text: '#edf0e8',
  muted: '#a1b4c0',
  blue: '#98c9db',
  red: '#eb927e',
};
export function drawBrand(c, x, y, width) {
  const path = artPath('wordmark');
  c.save();
  c.translate(x, y);
  c.scale(width / 375, width / 375);
  c.fillStyle = T.text;
  if (path) c.fill(path, 'evenodd');
  else {
    c.font = '700 72px "Breach Display", sans-serif';
    c.textBaseline = 'top';
    c.fillText('BREACH', 0, 0, 375);
  }
  c.restore();
}
export function menuGlyph(ctx, key, x, y, size = 20, color = T.text) {
  const path = artPath(key);
  if (!path) return;
  ctx.save();
  ctx.translate(x - size / 2, y - size / 2);
  ctx.scale(size / 24, size / 24);
  ctx.lineWidth = 1.9;
  ctx.strokeStyle = color;
  ctx.lineCap='round';ctx.lineJoin='round';
  ctx.stroke(path);
  ctx.restore();
}

// Native canvas chrome for matching overlay and full-screen menu surfaces.
export function menuSurface(c,x,y,w,h,accent=T.accent){
  c.save();
  c.fillStyle='#00000055';c.fillRect(x+3,y+5,w,h);
  c.fillStyle='#101d28';c.fillRect(x,y,w,h);
  c.strokeStyle='#536c7c';c.lineWidth=1;c.strokeRect(x+.5,y+.5,w-1,h-1);
  c.fillStyle=accent;c.fillRect(x,y,4,42);
  c.fillStyle='#ffffff26';c.fillRect(x+12,y+43,w-24,1);
  c.restore();
}
export function menuBand(c,x,y,w,h,footer=false){
  c.save();
  const g=c.createLinearGradient(x,y,x+w,y);
  g.addColorStop(0,'#09131dfc');g.addColorStop(1,'#0c1924ef');
  c.fillStyle=g;c.fillRect(x,y,w,h);
  c.fillStyle=T.line;c.fillRect(x,footer?y:y+h-1,w,1);

  c.restore();
}

// Logical canvas units shared by the full-screen menus. Leave safe insets to the outer renderer.
export function menuFrame(w,h){
  const pad=w<650?8:16,gap=8,full=w-2*pad;
  const top=h>=336?60:52,fy=h-50,end=h-top,space=end-top;
  const side=Math.min(252,Math.max(136,Math.round(full*.273)));
  return {pad,gap,full,top,fy,end,space,side,fieldX:pad+side+gap,fieldW:full-side-gap};
}
export function menuRail(c,x,y,w,h,active=false){
  c.save();
  c.fillStyle=active?'#223d4b':'#0c1823ea';c.fillRect(x,y,w,h);
  c.fillStyle=T.line;c.fillRect(x,y+h-1,w,1);
  if(active){c.fillStyle=T.blue;c.fillRect(x,y,3,h);}
  c.restore();
}
