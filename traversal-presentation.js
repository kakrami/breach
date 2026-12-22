// A single presentation clock, tied to the same plan as physical movement.
// Hands reach before the pull, leave the ledge as hips cross, and return to
// the normal weapon grips. No anonymous replacement mesh for human climbs.
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (v) => { const t = clamp01(v); return t*t*(3-2*t); };
export function traversalPresentation(plan, progress) {
  const p = clamp01(progress),
    mantle = plan.mode === 'mantle',
    lower = ease(p / .18) * (1-ease((p-.77)/.23)),
    reach = ease(p / .17) * (1-ease((p-.39)/.40)),
    rise = Math.max(0, plan.endY-plan.startY),
    brace = Math.sin(Math.PI*p)**2,
    gripLook = ease(p/.18)*(1-ease((p-.32)/.50));
  return {
    lower, reach,
    cameraDip: mantle ? Math.min(.53,.33+rise*.17)*gripLook : (plan.role==='window'?.24:.12)*brace,
    cameraPitch: mantle ? -(Math.min(.62,.43+Math.max(0,1.15-rise)*.22))*gripLook : -.055*brace,
    knee: (mantle?.8:.55)*brace,
    lean: (mantle?.35:.25)*brace,
  };
}

export function traversalGrip(T, camera, plan, progress, side, outPosition, outRotation) {
  const pose = traversalPresentation(plan, progress);
  // The hands use the traversal heading, not the camera yaw. Turning the
  // camera no longer drags the support contact across the screen.
  const dx=plan.endX-plan.startX, dz=plan.endZ-plan.startZ,
    distance=Math.hypot(dx,dz)||1, ux=dx/distance, uz=dz/distance;
  const found = [plan.contactX,plan.contactY,plan.contactZ].every(Number.isFinite);
  const target = new T.Vector3(
    (found?plan.contactX:plan.startX+dx*.48)-uz*side*.14,
    (found?plan.contactY:Math.max(plan.startY,plan.endY)+.85)+.047,
    (found?plan.contactZ:plan.startZ+dz*.48)+ux*side*.14,
  );
  camera.worldToLocal(target);
  const shoulder = new T.Vector3(side*.24,-.30,-.10);
  // Reach only as far as the actual arm can extend. At low ledges and
  // after the body passes over the edge, the hand naturally leaves view.
  const delta=target.clone().sub(shoulder);
  if(delta.length()>.64)delta.setLength(.64);
  target.copy(shoulder).add(delta);
  // Stay in front of the eye plane, including when looking sideways.
  target.z=Math.min(-.22,target.z);
  outPosition.copy(target);
  const worldRotation=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.atan2(-ux,-uz));
  const inv=camera.getWorldQuaternion(new T.Quaternion()).invert();
  outRotation.copy(inv.multiply(worldRotation));

  return pose;
}
