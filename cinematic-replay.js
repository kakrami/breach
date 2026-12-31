import {devourerCameraPose} from './devourer-visual.js?v=4.14.136';
import {solarVisualApproach} from './solar-cinematic.js?v=4.14.136';
import {SOLAR_PRESENTATION_MS} from './game-config.js?v=4.14.136';
// Presentation-only cinematic tracks, using recorded game events and clip time.
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const unit=(v)=>{const l=Math.hypot(...v)||1;return v.map(n=>n/l)};
const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
export function ballTrack(event){
 const points=(event?.points||[]).filter(p=>Array.isArray(p)&&p.length===4&&p.every(Number.isFinite)).sort((a,b)=>a[0]-b[0]);
 return points.length>=2?points:null;
}
export function ballAt(points,at){
 if(!points?.length)return null;
 let i=1;while(i<points.length-1&&points[i][0]<at)i++;
 const a=points[i-1],b=points[i],t=clamp((at-a[0])/Math.max(.001,b[0]-a[0]),0,1);
 const center=mix(a.slice(1),b.slice(1),t),direction=unit(b.slice(1).map((v,j)=>v-a[j+1]));
 return {center,direction};
}
export function selectCinematic(kill,events){
 if(kill.weapon==='soccerBall'){
  const track=ballTrack(kill.cinematic);
  return track?{kind:'soccerBall',points:track,start:track[0][0],impact:track.at(-1)[0]}:null;
 }
 const c=kill.cinematic;
 if(c?.kind&&c.kind===kill.weapon&&['ufo','asteroids','lightning','solarnuke','devourer'].includes(c.kind))
   return {...c,impact:kill.at};
 return null;
}
export function cinematicTiming(kind,killAt,cinematic){
 if(!cinematic)return null;
 const flight=cinematic.kind==='soccerBall';
 const start=flight?cinematic.start:cinematic.kind==='ufo'?(cinematic.startAt||killAt-3200):cinematic.kind==='asteroids'?(cinematic.warnAt||killAt-620):cinematic.kind==='solarnuke'?(cinematic.startedAt||killAt-SOLAR_PRESENTATION_MS):killAt-950;
 const clipStartAt=Math.max(killAt-3800,start-(flight?700:250));
 const slowStartAt=cinematic.kind==='solarnuke'?killAt:flight?cinematic.start:Math.max(clipStartAt,killAt-850);
 const slowEndAt=killAt+(flight?500:850),clipEndAt=killAt+(flight?2000:2100);
 const slowTimelineMs=slowEndAt-slowStartAt,slowWallMs=Math.min(5700,slowTimelineMs/(flight?.34:.46));
 const normalBeforeMs=slowStartAt-clipStartAt,normalAfterMs=clipEndAt-slowEndAt;
 return {focusAt:flight?cinematic.start:undefined,clipStartAt,clipEndAt,slowStartAt,slowEndAt,slowTimelineMs,slowWallMs,slowRate:slowTimelineMs/slowWallMs,normalBeforeMs,normalAfterMs,playbackDurationMs:normalBeforeMs+slowWallMs+normalAfterMs};
}
export function ballCamera(points,at,collision){
 const last=points.at(-1)[0],first=points[0][0],p=ballAt(points,at);
 const {center,direction}=p, near=clamp((at-first)/160,0,1);
 if(at<first)return null;
 const side=unit([-direction[2],0,direction[0]]);
 const position=center.map((v,i)=>v-direction[i]*(1.65+near*.65)+side[i]*.56+(i===1?.62:0));
 const t=collision?.segmentFirstWorldHitT(...center,...position,.12);
 const safe=t==null?position:mix(center,position,Math.max(.08,t-.08));
 return {position:safe,look:center.map((v,i)=>v+direction[i]*(at>last?.9:1.4)),center,finished:at>=last};
}
export function effectCamera(c,at,victim,worldLimit=80){
 const origin=[Number(c.x)||0,Number(c.y)||0,Number(c.z)||0];
 const p=clamp((at-(c.startAt||c.warnAt||c.impact-1000))/Math.max(1,c.impact-(c.startAt||c.warnAt||c.impact-1000)),0,1);
 const v=victim?[victim.x,victim.y+1.1,victim.z]:origin;
 if(c.kind==='solarnuke'){
  const limit=Math.max(72,worldLimit),start=c.startedAt||c.impact-SOLAR_PRESENTATION_MS,pre=clamp((at-start)/Math.max(1,c.impact-start),0,1);
  const sun=solarVisualApproach(limit,pre,origin[1]).position;
  const contact=solarVisualApproach(limit,1,origin[1]).position;
  const center=at<c.impact?mix(sun,v,.38):mix(mix(contact,v,.38),mix(origin,v,.50),clamp((at-c.impact)/650,0,1));
  return {position:[center[0]+limit*.72,Math.max(center[1]+limit*.62,38),center[2]+limit*.89],look:center};
 }
 if(c.kind==='asteroids'){
  const center=at<c.impact?[origin[0]+7*(1-p),origin[1]+42*(1-p*p),origin[2]-6*(1-p)]:origin;
  return {position:[center[0]+9,Math.max(origin[1]+4,center[1]+4),center[2]+10],look:at<c.impact?mix(center,v,.28):mix(origin,v,.6)};
 }
 if(c.kind==='devourer'){
   const h=Number(c.heading)||0,dx=-Math.sin(h),dz=-Math.cos(h);
   // A side-front replay view makes the mouth and its victim visible at impact.
   return {position:[origin[0]+dx*15+dz*18,origin[1]+12,origin[2]+dz*15-dx*18],look:[origin[0]+dx*2,origin[1]+3.5,origin[2]+dz*2]};
 }
 if(c.kind==='ufo'){
  const center=[origin[0],origin[1]+5+7*p,origin[2]];
  return {position:[origin[0]+15,origin[1]+8,origin[2]+17],look:mix(center,v,.35)};
 }
 return {position:[origin[0]+11,origin[1]+8,origin[2]+13],look:mix(origin,v,.52)};
}
