// All speech, including reserved lines, is classified here. Unknown lines stay silent.
// Priority, family spacing (ms), exact repeat (ms), probability, allowed phase.
const groups={
  reaction:[2,45000,60000,.14,'active'],
  combat:[2,15000,30000,.125,'active'],
  milestone:[5,12000,20000,1,'active'],
  support:[4,12000,25000,1,'active'],
  objective:[6,8000,18000,1,'active'],
  danger:[8,1600,8000,1,'active'],
  critical:[9,1200,8000,1,'active'],
  start:[6,6000,12000,1,'warmup'],
  round:[9,4000,8000,1,'active'],
  finish:[10,3000,5000,1,'ended'],
};
export const families=Object.freeze({
  next:'reaction',exit:'reaction',
  tango_down:'combat',headshot:'combat',enemy_infected:'combat',
  double_kill:'milestone',triple_kill:'milestone',
  friendly_uav_online:'support',supply_drop_inbound:'support',streak_ready:'support',dinner_is_served:'support',
  secure_the_objective:'objective',objective_captured:'objective',objective_lost:'objective',
  enemy_uav_overhead:'danger',enemy_ufo_inbound:'danger',devourer_inbound:'danger',earthquake_detected:'danger',
  incoming_lightning:'critical',solar_strike_inbound:'critical',incoming_asteroids:'critical',
  match_starting:'start',round_lost:'round',round_won:'round',victory:'finish',defeat:'finish',
});
const tones={
  ui_navigate:['menu',180],menuConfirm:['menu',100],
  ui_recover:['notice',3000],ui_error:['notice',3000],ui_pickup:['notice',3000],
  ui_earned:['notice',4000],announcer:['notice',6000],
  ui_match:['transition',1500],ui_round:['transition',1500],ui_countdown:['tick',750],
};
export function createRadio({play,blocked,phase=()=> 'active',now=()=>performance.now(),random=Math.random}){
  const last=new Map(),seen=new Set(),recent=[];
  let current,priority=0,quietUntil=0,toneHandle;
  const elapsed=(key,t)=>t-(last.get(key)??-Infinity);
  const playing=h=>h&&!h.cancelled&&(!h.started||h.source);
  function fresh(id){
    if(!id)return true;
    if(seen.has(id))return false;
    seen.add(id);
    if(seen.size>512)seen.delete(seen.values().next().value);
    return true;
  }
  function say(line,id){
    const family=families[line];
    if(!Object.hasOwn(groups,family)||!fresh(id&&line+':'+id)||blocked())return false;
    const [rank,gap,repeat,chance,state]=groups[family];
    if(phase()!==state)return false;
    const t=now(),urgent=rank>=8;
    while(recent.length&&recent[0]<=t-30000)recent.shift();
    if(elapsed(line,t)<repeat||elapsed(family,t)<gap)return false;
    if(!urgent&&(recent.length>=3||t<quietUntil||elapsed("notice",t)<1400))return false;
    if(playing(current)&&(!urgent||rank<=priority))return false;
    if(chance<1&&random()>=chance)return false;
    if(playing(current))current.stop();
    toneHandle?.stop();
    current=play('radio_'+line,.85,{priority:rank,maxAgeMs:500});
    if(!current||current.cancelled)return false;
    priority=rank;
    last.set(line,t);last.set(family,t);
    if(!urgent)recent.push(t);
    // Space nonurgent starts even across different families.
    quietUntil=t+6000;
    return true;
  }
  function cue(id,volume,options){
    if(typeof id!=='string')return null;
    if(id.startsWith('radio_'))return say(id.slice(6));
    if(!Object.hasOwn(tones,id))return play(id,volume,options);
    const [family,delay]=tones[id],t=now(),menu=family==='menu';
    if(blocked(menu)||elapsed(family,t)<(family==='notice'?3000:delay)||elapsed(id,t)<delay)return null;
    if(!menu){
      if(family==='notice'&&(phase()!=='active'||t<quietUntil||playing(current)))return null;
      if(family==='tick'&&phase()!=='warmup')return null;
      if(playing(current))return null;
    }
    const h=play(id,volume,options);
    if(h&&!h.cancelled){
      last.set(id,t);last.set(family,t);
      if(!menu)toneHandle=h;
    }
    return h;
  }
  function kill(m,session){
    const key=m.at??m.attacker?.kills;
    if(!fresh(key==null?null:['kill',session,m.victim.id,key].join(':'))||blocked()||phase()!=='active')return false;
    const count=m.multiKill||1;
    if(count===3)say('triple_kill');
    else if(count===2)say('double_kill');
    else if(count===1&&!m.finalKill&&m.weapon!=='devourer'&&m.weapon!=='soccerBall')say(m.headshot?'headshot':'tango_down');
    return true;
  }
  function stop(){current?.stop();toneHandle?.stop();current=toneHandle=null;}
  function sync(){if(blocked())stop();}
  return {say,kill,cue,stop,sync};
}

