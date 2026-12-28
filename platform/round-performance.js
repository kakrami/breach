import { APP_VERSION, BUILD_ID } from '../game-config.js?v=4.14.117';
import { createTimings } from '../timings.js?v=4.14.117';

const KEY='breachGameplayV1', LIMIT=300;
const round=n=>Math.round(n*100)/100;

// Only aggregate timings and counters leave the live recorder. No input,
// names, coordinates, raw messages, or browser identity in the checkpoint.
export function createRoundPerformance(doc=globalThis.document, host=globalThis){
  let lastCost=null,data,dirty=false,armed=false,previous=false,row,scheduled=false,nextSave=0;
  let storage,saveState='memory-only',timer,consoleMode=false;
  const blank=key=>({roundKey:key,windows:[],events:[],gpu:[]});
  data=blank('');
  try{
    storage=host.sessionStorage;
    const saved=JSON.parse(storage?.getItem(KEY)||'null');
    if(saved?.roundKey && saved.roundKey===storage.getItem('breachNetworkIncidentsV1:round') &&
       ['windows','events','gpu'].every(k=>Array.isArray(saved[k])&&saved[k].length<=LIMIT))
      data=saved;
    if(storage)saveState='available';
  }catch{}
  function flush(){
    if(!dirty||!storage)return;
    try{
      if(storage.getItem('breachNetworkIncidentsV1:round')!==data.roundKey)return;
      storage.setItem(KEY,JSON.stringify(data));
      dirty=false;saveState='saved';
    }catch{saveState='memory-only';storage=null;}
  }
  function checkpoint(now){
    dirty=true;
    if(!storage||scheduled||now<nextSave)return;
    nextSave=now+5000;scheduled=true;
    const save=()=>{scheduled=false;flush();};
    if(host.requestIdleCallback)host.requestIdleCallback(save,{timeout:1500});
    else host.setTimeout(save,50);
  }
  function boundary(type){
    previous=false;row=null;
    if(!armed)return;
    data.events.push({epochMs:Date.now(),type,hidden:!!doc?.hidden});
    if(data.events.length>64)data.events.shift();
    dirty=true;
    if(type==='pagehide'||type==='lobby'||doc?.hidden)flush();
  }
  doc?.addEventListener?.('visibilitychange',()=>boundary('visibility'));
  for(const type of ['pagehide','pageshow','focus','blur'])
    host.addEventListener?.(type,()=>boundary(type));
  function start(key){
    if(armed&&key===data.roundKey)return;
    timer?.reset();timer=null;consoleMode=false;
    const resumed=data.roundKey===key;
    if(!resumed){
      nextSave=0;
      data=blank(key);
      try{storage?.removeItem(KEY);}catch{}
    }
    armed=true;
    boundary(resumed?'resume':'round');
  }
  function pause(inMatch){
    if(previous)boundary('suspended');
    if(armed&&!inMatch){boundary('lobby');armed=false;timer?.reset();timer=null;}
    previous=false;
  }
  function beginGpu(renderer,now,disabled){
    if(!armed||disabled){consoleMode=!!disabled;if(armed)data.gpuStatus='console-disabled';return;}
    consoleMode=false;
    timer??=createTimings((at,ms)=>{
      data.gpu.push({epochMs:Math.round(performance.timeOrigin+at),ms:round(ms)});
      if(data.gpu.length>LIMIT)data.gpu.shift();
      dirty=true;
    });
    const end=timer.begin(renderer,now);
    data.gpuStatus=timer.gpuStatus;
    return end;
  }
  function frame(dt,raf,start,updated,hud,end,g,actors,map,mode,quality,input,net){
    if(!armed||doc?.hidden)return;
    const continuous=previous;
    previous=true;
    if(!continuous||!(dt>0)){lastCost=round(end-start);return;}
    const world=g.worldStats||{}, epochMs=Date.now();
    if(!row||epochMs-row.epochMs>=1000||row.dtMs.length>=240||
       row.width!==world.width||row.height!==world.height||row.input!==input||row.quality!==quality||row.map!==map||row.mode!==mode||row.players!==actors.remotes.size+1){
      const a=actors.remotes;
      let bots=0;
      for(const remote of a.values())if(remote.bot)bots++;
      row={epochMs,version:APP_VERSION,build:BUILD_ID,map,mode,quality,input,
        tier:g.diagnosticTier?.(),width:world.width,height:world.height,
        players:a.size+1,bots,focused:doc?.hasFocus?.(),hidden:!!doc?.hidden,
        dtMs:[],updateTotalMs:0,hudTotalMs:0,submitTotalMs:0,callbackMaxMs:0,
        rafDelayMaxMs:0,callsTotal:0,trianglesTotal:0,rttMs:net?.rttMs||null};
      if(net?.lastTraffic&&data.windows.at(-1)?.traffic?.epochMs!==net.lastTraffic.epochMs&&
         epochMs-net.lastTraffic.epochMs<1800)row.traffic=net.lastTraffic;
      data.windows.push(row);
      if(data.windows.length>LIMIT)data.windows.shift();
    }
    row.dtMs.push(round(dt*1000));
    row.endEpochMs=epochMs;
    row.updateTotalMs=round(row.updateTotalMs+updated-start);
    row.hudTotalMs=round(row.hudTotalMs+hud-updated);
    row.submitTotalMs=round(row.submitTotalMs+end-hud);
    row.callbackMaxMs=round(Math.max(row.callbackMaxMs,end-start));
    row.rafDelayMaxMs=round(Math.max(row.rafDelayMaxMs,start-raf));
    row.callsTotal+=world.calls||0;row.trianglesTotal+=world.triangles||0;
    if(dt>=.1){
      data.events.push({type:'slow-frame',epochMs,intervalMs:round(dt*1000),rafDelayMs:round(start-raf),previousCallbackMs:lastCost,calls:world.calls,triangles:world.triangles});
      if(data.events.length>64)data.events.shift();
    }
    lastCost=round(end-start);
    checkpoint(end);
  }
  function snapshot(){
    flush();
    return {...data,saveState,gpuStatus:consoleMode?'console-disabled':timer?.gpuStatus||data.gpuStatus||'unavailable'};
  }
  return {start,pause,beginGpu,frame,snapshot};
}
