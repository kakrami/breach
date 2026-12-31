import {roomRules} from './match-model.js?v=4.14.136';
import { normalizeWorldSettings, normalizeMapId, normalizeGameMode, MAX_BOTS_PER_TEAM, MAX_MATCH_BOTS } from './game-config.js?v=4.14.136';

const key = 'breach.roomPresets.v1';
const count = n => Math.min(MAX_BOTS_PER_TEAM, Math.max(0, Math.floor(Number(n)||0)));
const title = name => String(name||'').replace(/[<>\u0000-\u001f]/g,'').trim().replace(/\s+/g,' ').slice(0,24);

// Explicit allowlist shared by disk and wire. Never spread a lobby/start packet here.
export function roomConfig(value) {
  if (!value || typeof value !== 'object' || !value.settings || !value.mode || !value.mapId)
    throw Error('Incomplete room setup');
  const mode=normalizeGameMode(value.mode), mapId=normalizeMapId(value.mapId);
  if(mode!==value.mode || mapId!==value.mapId || (mapId==='custom-map' && !value.customMapDefinition))
    throw Error('Map or mode unavailable');
  const blueBots=count(value.blueBots), redBots=count(value.redBots);
  if(blueBots+redBots>MAX_MATCH_BOTS)throw Error('Too many bots');
  const {movement,combat,weapons,mod}=normalizeWorldSettings(value.settings);
  return {
    ...roomRules(value),mode,mapId,blueBots,redBots,
    difficulty:['easy','normal','hard','elite'].includes(value.difficulty)?value.difficulty:'normal',
    scoreLimit:Number(value.scoreLimit)||0,timeLimitMs:Number(value.timeLimitMs)||0,
    minimapRevealAll:!!value.minimapRevealAll,minimapDirectional:!!value.minimapDirectional,
    settings:{movement,combat,weapons,mod},
    ...(mapId==='custom-map'?{customMapDefinition:value.customMapDefinition}:{})
  };
}
export function presetStore(notify) {
  let rows=[], active='', unavailable=false;
  try {
    const list=JSON.parse(localStorage.getItem(key)||'[]');
    if(!Array.isArray(list))throw Error();
    for(const {id,name,config} of list) {
      if(typeof id!=='string'||!title(name)||rows.some(r=>r.id===id))throw Error();
      rows.push({id,name:title(name),config:roomConfig(config)});
    }
  } catch { unavailable=true; }
  function save(next,selected=active) {
    try{
      if(unavailable)throw Error();
      localStorage.setItem(key,JSON.stringify(next));
      rows=next;active=selected;
      return true;
    }catch{notify('Cannot save presets · Check device storage');return false;}
  }
  return {
    get rows(){return rows;},get unavailable(){return unavailable;},
    get current(){return rows.find(r=>r.id===active);},
    select(id){active=id;},
    remove(id){return save(rows.filter(r=>r.id!==id),active===id?'':active);},
    write(name,config,id=''){
      name=title(name);
      if(!name||rows.some(r=>r.id!==id&&r.name.toLowerCase()===name.toLowerCase())){
        notify(name?'Preset name already in use':'Enter a preset name');return false;
      }
      const existing=rows.find(r=>r.id===id);
      if(id&&!existing)return false;
      const row={name,id:id||crypto.randomUUID(),config:config?roomConfig(config):existing.config};
      return save(id?rows.map(r=>r===existing?row:r):[row,...rows],config?row.id:active);
    },
  };
}
