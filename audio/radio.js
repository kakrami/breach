// All speech, including reserved lines, is classified here. Unknown lines stay silent.
// Priority, family spacing (ms), exact repeat (ms), probability, allowed phase.
const groups={
  reaction:[2,45000,60000,.14,'active'],
  combat:[2,15000,30000,.125,'active'],
  milestone:[5,12000,20000,1,'active'],
  signature:[7,20000,20000,1,'active'],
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
  friendly_uav_online:'support',supply_drop_inbound:'support',streak_ready:'support',dinner_is_served:'signature',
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
export function createRadio({play,blocked,hidden=blocked,phase=()=> 'active',now=()=>performance.now(),random=Math.random}){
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
  let pending, badge, chain, signature;
  const specials={ufo:['CLOSE ENCOUNTER','#90f7c7'],lightning:['CHAIN REACTION','#a4ceff'],devourer:['FEEDING FRENZY','#ffd085'],asteroids:['EXTINCTION EVENT','#ff9b6a'],solarnuke:['SUPERNOVA','#fff6a7']};
  const totals=new Map();
  function say(line,id,upgrade=false,valid){
    const family=families[line];
    if(!Object.hasOwn(groups,family)||!fresh(id&&line+':'+id)||blocked())return false;
    const [rank,gap,repeat,chance,state]=groups[family];
    if(phase()!==state)return false;
    const t=now(),urgent=rank>=8;
    while(recent.length&&recent[0]<=t-30000)recent.shift();
    if(elapsed(line,t)<repeat||(!upgrade&&elapsed(family,t)<gap))return false;
    if(family==='signature'&&playing(current)&&priority>=8){
      signature={until:t+2600};return false;
    }
    const featured=family==='signature'||family==='milestone';
    if(!urgent&&!featured&&(recent.length>=3||t<quietUntil||elapsed("notice",t)<1400))return false;
    if(family==='milestone'&&(recent.length>=3||elapsed('danger',t)<2200||elapsed('critical',t)<2200))return false;
    if(playing(current)&&((!urgent&&!featured)||rank<=priority))return false;
    if(chance<1&&random()>=chance)return false;
    if(playing(current))current.stop();
    toneHandle?.stop();
    current=play('radio_'+line,.85,{priority:rank,maxAgeMs:valid?1800:500,valid});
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
    if(!fresh(key==null?null:['kill',session,m.victim.id,key].join(':'))||hidden()||phase()!=='active')return false;
    const count=m.multiKill||1;
    const t=now(),special=specials[m.weapon],event=special&&m.cinematic?.id;
    if(count===1||!chain||chain.session!==session||t-chain.t>4700)chain={session,spoken:0};
    chain.t=t;
    let result;
    if(event){
      const key=session+':'+event;
      result=totals.get(key)||{n:0};
      result.n++;totals.set(key,result);
      if(totals.size>48)totals.delete(totals.keys().next().value);
    }
    const featured=result?.n>=3;
    if(count>=2||featured){
      const n=featured?result.n:count;
      badge={at:t,n,name:featured?special[0]:['','','DOUBLE KILL','TRIPLE KILL','QUAD KILL','FRENZY','ONSLAUGHT','ONSLAUGHT'][n]||'ANNIHILATION',tint:featured?special[1]:n>=4?'#ffd473':'#8ee7fa'};
      pending=blocked()?null:{at:t+550,until:t+2350,n,featured,result,chain};
    }

    else if(count===1&&!pending&&!special&&!m.finalKill&&m.weapon!=='devourer'&&m.weapon!=='soccerBall')say(m.headshot?'headshot':'tango_down');
    return true;
  }
  function stop(){pending=badge=chain=signature=null;current?.stop();toneHandle?.stop();current=toneHandle=null;}
  function sync(){
    if(blocked()){const keep=!hidden()?badge:null;stop();badge=keep;return;}
    const t=now();
    if(phase()!=='active'){pending=badge=chain=signature=null;return;}
    if(signature&&t>signature.until)signature=null;
    if(signature&&!playing(current)){signature=null;say('dinner_is_served');}
    if(!pending||t<pending.at)return;
    const p=pending;
    if(t>p.until){pending=null;return;}
    if(playing(current)&&priority>=5)return;
    pending=null;
    if(p.featured||p.n>=4){
      const mark=p.featured?p.result:p.chain;
      if(!mark.celebrated&&elapsed('celebrate',t)>6000){
        mark.celebrated=true;last.set('celebrate',t);
        play('ui_match',.63,{priority:5,playbackRate:Math.min(1.35,.86+p.n*.05)});
      }
    }else if(say(p.n===3?'triple_kill':'double_kill',null,p.chain.spoken===2&&p.n===3))p.chain.spoken=p.n;
  }
  let session;
  function begin(id){
    if(session===id)return;
    session=id;
    stop();
    last.clear();recent.length=0;quietUntil=0;totals.clear();
    // Keep seen event IDs across reconnects.
  }
  return {say,kill,cue,stop,sync,begin,medal:()=>badge};
}

