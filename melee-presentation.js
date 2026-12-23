// Presentation and input for the fictional arcade melee slot.
import { MELEE_SPECS, normalizeMelee } from './game-config.js?v=4.14.48';
import { GAMEPAD_BUTTON } from './gamepad-input.js?v=4.14.48';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function meleePose(kind,elapsed) {
  const spec=MELEE_SPECS[normalizeMelee(kind)];
  const p=clamp(elapsed/Math.min(680,spec.cooldownMs*.82),0,1);
  const enter=Math.min(1,p/.18), out=1-clamp((p-.72)/.28,0,1);
  const strike=Math.sin(Math.PI*clamp((p-.15)/.64,0,1));
  const weight=enter*out;
  if(kind==='soccerBall')return {visible:p<1,weight,strike,p,x:.18*(1-strike),y:-.64+.44*strike,z:-.64-.8*strike,rx:-.2-1.1*strike,ry:0,rz:-2.7*strike};
  if(kind==='sword')return {visible:p<1,weight,strike,p,x:.48-.78*strike,y:-.26+.14*strike,z:-.76-.22*strike,rx:-.25-.7*strike,ry:.1,rz:.85-2.05*strike};
  if(kind==='glove')return {visible:p<1,weight,strike,p,x:.28-.22*strike,y:-.32+.1*strike,z:-.77-.60*strike,rx:-.75-.75*strike,ry:0,rz:-.25};
  return {visible:p<1,weight,strike,p,x:.32-.30*strike,y:-.36+.09*strike,z:-.71-.55*strike,rx:-.7-.5*strike,ry:0,rz:.22};
}
export function createMeleeClick({chordMs=85}={}) {
  let started=null, context=null;
  return {
    reset(){started=null;context=null;},
    read(frame,now,scope) {
      if(!frame?.connected || (context!==null && context!==scope))this.reset();
      if(!frame?.connected)return false;
      const B=GAMEPAD_BUTTON, h=frame.physicalHeld||[], p=frame.pressed||[];
      if(h[B.LS] && (h[B.RS]||p[B.RS]||started!==null)){this.reset();return false;}
      if(p[B.RS]){started=now;context=scope;}
      if(started===null)return false;
      if(!h[B.RS]||now-started>=chordMs){this.reset();return true;}
      return false;
    }
  };
}
