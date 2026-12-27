// Presentation only. Pick once per life event, including recorded events.
const styles = {
  stagger: [690,.32,.18,'land',.56,.86,'DOWN'],
  fold: [575,.25,-.21,'sprint_gear',.53,.83,'DOWN'],
  sweep: [790,.39,.32,'slide',.36,.81,'KNOCKED DOWN'],
  lunar: [1130,.18,-.14,'land',.42,.65,'LOW GRAVITY'],
  tumble: [610,.31,-.39,'slide',.37,.92,'OFF BALANCE'],
  surge: [490,.21,.12,'metal_hit',.35,.74,'SURGE'],
  burrow: [530,.14,-.24,'sprint_gear',.29,.84,'SWALLOWED'],
  beam: [650,0,0,'sprint_gear',.25,1,'ABDUCTED'],
  wave: [620,.28,-.32,'sprint_gear',.46,.71,'OVERRUN'],
  frost: [550,.22,.29,'infectionFrost',.31,.87,'OUTBREAK'],
  arc: [850,.25,-.28,'sprint_gear',.31,.78,'KNOCKED BACK'],
  ash: [810,.29,.2,'land',.45,.68,'SOLAR IMPACT'],
};
export function fallStyle(mode,kind,at,id,blast=false) {
  const seed=(Math.floor(at||0)%997)+(String(id||'').charCodeAt(0)||0);
  const key=kind==='ufo'?'beam':kind==='devourer'?'burrow':kind==='soccerBall'?'arc':
    kind==='lightning'?'surge':kind==='solarnuke'?'ash':
    mode==='moon'?'lunar':mode==='infection'?'frost':mode==='zombies'?'wave':
    ['sword','commando','fist'].includes(kind)?'tumble':
    blast||['asteroids','earthquake','vehicle','frag','rpg','sticky','grenadeLauncher','infectionBomb'].includes(kind)?'sweep':
    seed%3===0?'fold':'stagger';
  const [ms,roll,tilt,cue,gain,rate,label]=styles[key];
  return {key,ms,roll,tilt,cue,gain,rate:rate+(seed%5)*.022,label,side:seed%2?1:-1};
}
export function ease(t){
  t=Math.min(1,Math.max(0,t));
  return t*t*(3-2*t);
}
