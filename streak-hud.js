// Server deadlines only. Never start a new timer on receipt or on a rejoin.
export function updateStreakClocks(clocks,m,owner){
  if(!m.id)return;
  if(m.phase==='end'||m.phase==='claimed'||m.phase==='destroyed'){clocks.delete(m.id);return;}
  if(m.phase==='damage'&&m.kind==='ufo'){
    const clock=clocks.get(m.id);
    if(clock&&m.ownerId===owner&&Number.isFinite(m.health))clock.health=m.health;
    return;
  }
  if(m.phase!=='start'||m.ownerId!==owner||!Number.isFinite(m.endsAt))return;
  if(!['resupply','ufo','earthquake','lightning','asteroids','solarnuke'].includes(m.kind))return;
  clocks.set(m.id,{kind:m.kind,health:m.health,endsAt:m.endsAt,blastAt:m.blastAt,landedAt:m.landedAt});
}
export function drawStreakMeter(c,right,y,label,ms,hp=null,width=122,tint='#cfefa3'){
  if(!(ms>0))return;
  const seconds=Math.ceil(ms/1000),time=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
  const x=right-width,health=hp==null?null:Math.min(1,Math.max(0,hp));
  const color=health==null?tint:health<=.25?'#ff7362':health<=.5?'#ffcb67':tint;
  c.save();c.textBaseline='middle';c.fillStyle='rgba(9,16,22,.86)';
  c.beginPath();c.roundRect(x,y,width,health==null?18:25,4);c.fill();
  c.fillStyle=color;c.textAlign='left';c.font='800 10px system-ui';
  c.fillText(label,x+6,y+9,width-(health==null?49:83));
  c.textAlign='right';c.font='bold 11px monospace';
  if(health!=null){
    c.fillText(Math.ceil(health*100)+'%',right-48,y+9);
    c.fillStyle='#ffffff38';c.fillRect(x+6,y+18,width-12,4);
    c.fillStyle=color;c.fillRect(x+6,y+18,(width-12)*health,4);
  }
  c.fillStyle='#eefaff';c.fillText(time,right-6,y+9);
  c.restore();
}
