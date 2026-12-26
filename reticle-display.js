import { attachmentSpec } from './game-config.js?v=4.14.101';

// This changes only the painted HUD. No camera, aiming, firing or network
// behavior is changed; the caller supplies the existing presentation radius.
const DEFAULT = Object.freeze({ shape: 'cross', color: '#fff', weight: 1.65 });
export function reticleDisplay(id) {
  return attachmentSpec(id)?.display || null;
}
export function drawReticleDisplay(c, x, y, radius, style = DEFAULT, flashColor = '') {
  const r = Math.max(3.5, Number(radius) || 3.5),
    width = style.weight || DEFAULT.weight, arm = Math.min(9, Math.max(5, r * .35)),
    color = flashColor || style.color || DEFAULT.color;
  c.save();
  c.strokeStyle = color;
  c.fillStyle = color;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.lineWidth = width;
  c.shadowColor = '#080b10';
  c.shadowBlur = 3;
  const segment = (ax, ay, bx, by) => { c.moveTo(x+ax, y+ay); c.lineTo(x+bx, y+by); };
  const point = (a,b,rr) => { c.beginPath(); c.arc(x+a, y+b,rr,0,Math.PI*2); c.fill(); };
  const axes = [[1,0],[-1,0],[0,1],[0,-1]];
  if (style.shape === 'dots') {
    for (const [dx,dy] of axes) point(dx*r,dy*r,width*.75);
  } else {
    c.beginPath();
    switch (style.shape) {
      case 'ring':
        for (let i=0;i<4;i++) {
          const angle = i*Math.PI/2;
          c.moveTo(x + Math.cos(angle-.31)*r, y + Math.sin(angle-.31)*r);
          c.arc(x,y,r,angle-.31,angle+.31);
        }
        break;
      case 'diagonal':
        for (const dx of [-1,1]) for (const dy of [-1,1])
          segment(dx*r*.707,dy*r*.707,dx*(r+arm)*.707,dy*(r+arm)*.707);
        break;
      case 'bracket':
        for (const dx of [-1,1]) for (const dy of [-1,1]) {
          const q = (r+arm*.5)*.707;
          segment(dx*(q-arm*.6),dy*q,dx*q,dy*q);
          segment(dx*q,dy*q,dx*q,dy*(q-arm*.6));
        }
        break;
      case 'focus':
        c.globalAlpha *= .55;
        for (const [dx,dy] of axes) segment(dx*r,dy*r,dx*(r+arm*.5),dy*(r+arm*.5));
        break;
      case 'double':
        for (const [dx,dy] of axes) {
          segment(dx*r,dy*r,dx*(r+arm*.5),dy*(r+arm*.5));
          segment(dx*(r+arm*.9),dy*(r+arm*.9),dx*(r+arm*1.4),dy*(r+arm*1.4));
        }
        break;
      default:
        for (const [dx,dy] of axes) segment(dx*r,dy*r,dx*(r+arm),dy*(r+arm));
    }
    if (width >= 2.5) {
      c.strokeStyle = '#121820';
      c.lineWidth = width+2;
      c.stroke();
      c.strokeStyle = color;
      c.lineWidth = width;
    }
    c.stroke();
    if (style.shape === 'focus') c.globalAlpha /= .55;
  }
  if (style.shape !== 'ring') point(0,0,style.shape === 'focus' ? 1.2 : Math.max(1.2,width*.65));
  c.restore();
}
