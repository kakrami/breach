// Keep voice history across scene resets so that a rejoin cannot replay old calls.
export function createRadio({play, blocked, now=()=>performance.now(), random=Math.random}) {
  const history=new Map(), seen=new Set();
  const cooldown={tango_down:30000,headshot:12000,double_kill:6000,triple_kill:6000,
    enemy_infected:15000,streak_ready:10000,announcer:5000};
  let current,priority=0,quietUntil=0;
  function fresh(id){
    if(!id)return true;
    if(seen.has(id))return false;
    seen.add(id);
    if(seen.size>512)seen.delete(seen.values().next().value);
    return true;
  }
  function say(line,rank=4,id){
    if(!line||!fresh(id&&line+':'+id)||blocked())return;
    const t=now();
    if(t-(history.get(line)??-Infinity)<(cooldown[line]??2200))return;
    if(rank<5 && t<quietUntil)return;
    if(current&&!current.cancelled&&(!current.started||current.source)){
      if(rank<=priority)return;
      current.stop();
    }
    const generic=line==='announcer';
    current=play(generic?line:'radio_'+line,generic?1:.85,{priority:rank,maxAgeMs:generic?200:500});
    if(!current||current.cancelled)return;
    priority=rank;
    history.set(line,t);
    quietUntil=t+3500;
  }
  function kill(m,session){
    const key=m.at??m.attacker?.kills;
    if(!fresh(key==null?null:['kill',session,m.victim.id,key].join(':'))||blocked())return false;
    const count=m.multiKill||1;
    if(count===3)say('triple_kill',6);
    else if(count===2)say('double_kill',5);
    else if(count===1&&m.headshot)say('headshot',4);
    else if(count===1&&!m.finalKill&&random()<.125)say('tango_down',2);
    return true;
  }
  function stop(){current?.stop();current=null;}
  return {say,kill,stop};
}

