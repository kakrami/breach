// A defeated arcade character's cosmetic flight; never moves a live actor or changes combat.
export function createSoccerLaunch(position, impulse) {
  if (!position || !impulse) return null;
  const {x,y,z}=position;
  if (![x,y,z,impulse.x,impulse.y,impulse.z].every(Number.isFinite)) return null;
  return {x,y,z,vx:impulse.x,vy:Math.max(0,impulse.y),vz:impulse.z,age:0,settled:false};
}
export function advanceSoccerLaunch(p, dt, world) {
  if (!p || p.settled || !world) return p;
  const duration=Math.min(.15,Math.max(0,dt||0));
  let remaining=duration;
  // Small collision steps stop the body at walls and ceilings even during
  // a long rendering frame; ground support also works on elevated floors.
  while(remaining>1e-6 && !p.settled){
    const h=Math.min(remaining,1/90);remaining-=h;p.age+=h;
    const oldY=p.y, nx=p.x+p.vx*h,nz=p.z+p.vz*h;
    const height=.85,radius=.45;
    let ny=p.y+p.vy*h-10*h*h;p.vy-=20*h;
    if(ny>oldY){const c=world.resolveCeilingCollision(oldY,ny,p.x,p.z,height,radius);ny=c.y;if(c.hit)p.vy=-Math.abs(p.vy)*.24;}
    // No sliding along walls or tunnelling through them, including corners.
    if(world.worldMoveBlockedAt(nx,nz,ny,p.x,p.z,height,radius,oldY) || world.worldMoveBlockedAt(nx,nz,oldY,p.x,p.z,height,radius,oldY)){
      p.vx=p.vz=0;p.vy=Math.min(0,p.vy);
      ny=oldY;
    }else{p.x=nx;p.z=nz;}
    const floor=world.worldFootingHeight(p.x,p.z,ny,oldY,false,radius);
    if(p.vy<=0 && ny<=floor){ny=floor;p.vy=0;p.vx=p.vz=0;p.settled=true;}
    p.y=ny;
    if(p.age>3){p.vx=p.vy=p.vz=0;p.settled=true;}
  }
  return p;
}
