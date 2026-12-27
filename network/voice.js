import { checkMic } from './check-mic.js?v=4.14.113';
import { MAX_PLAYERS } from '../game-config.js?v=4.14.113';
// One consent boundary per room. Media never goes through the room transport.
export function installRoomVoice({connectionSystem:net,lifecycleSystem,sessionSystem,settingsSystem}){
  if(!globalThis.RTCPeerConnection||!navigator.mediaDevices?.getUserMedia)return;
  const root=document.createElement('div'),bar=document.createElement('div'),panel=document.createElement('div');
  root.id='roomVoice';root.hidden=true;root.append(bar,panel);document.body.append(root);
  const peers=new Map(),silenced=new Set();
  let ws,room,stream,session,epoch=0,joining=false,muted=false,deaf=false,open=false;
  let error='',timer,deadline,turn,ctx,localMeter,retryAt=0;
  function button(parent,text,action){
    const b=document.createElement('button');b.type='button';b.textContent=text;
    b.onclick=e=>{e.stopPropagation();action();b.blur();};parent.append(b);return b;
  }
  const mic=button(bar,'Join Voice',()=>{if(joining)leave();else if(!stream)join();else if(deaf){deaf=false;mix();}else{muted=!muted;mix();}});
  mic.title='Room-wide open mic. Direct calls can reveal your IP to other participants.';
  const more=button(bar,'•••',()=>{open=!open;render();});more.ariaLabel='Voice options';
  let cancelTest,resultTimer;
  const test=button(bar,"Test mic",()=>{
    if(cancelTest)return cancelTest();
    if(stream||joining||!ws||!lifecycleSystem.shell.inLobby)return;
    clearTimeout(resultTimer);
    cancelTest=checkMic(msg=>{if(error!==msg){error=msg;render();}},()=>{
      cancelTest=null;render();
      const result=error;
      resultTimer=setTimeout(()=>{if(!stream&&error===result){error="";render();}},5500);
    });
    render();
  });
  document.addEventListener("visibilitychange",()=>{if(document.hidden)cancelTest?.();});
  const status=document.createElement('div');status.role='status';root.append(status);
  for(const type of ['pointerdown','pointerup','mousedown','mouseup','touchstart','touchend'])
    root.addEventListener(type,e=>e.stopPropagation());
  function send(op,extra={}){
    if(!ws||ws!==net.socket||ws.readyState!==1||ws.bufferedAmount>65536&&op==='signal')return false;
    try{ws.send(JSON.stringify({t:'voice',op,...extra}));return true;}catch{return false;}
  }
  function meter(media){
    if(!ctx)return;
    try{
      const src=ctx.createMediaStreamSource(media),node=ctx.createAnalyser(),buf=new Uint8Array(256);
      node.fftSize=256;src.connect(node);
      return {active(){node.getByteTimeDomainData(buf);return buf.some(n=>Math.abs(n-128)>9);},
        close(){src.disconnect();node.disconnect();}};
    }catch{}
  }
  function drop(id){
    const p=peers.get(id);if(!p)return;
    peers.delete(id);clearTimeout(p.timeout);p.pc.close();p.meter?.close();
    p.audio.pause();p.audio.srcObject=null;p.audio.remove();
  }
  function suspend(){
    cancelTest?.();
    clearTimeout(deadline);ws=null;session=null;turn=null;
    for(const id of peers.keys())drop(id);
    if(stream)stream.getAudioTracks()[0].enabled=false;
    if(joining&&!stream)leave();
    render();
  }
  function leave(reason=''){
    cancelTest?.();
    epoch++;clearTimeout(deadline);mic.dataset.talking="no";
    if(session||joining||stream)send('leave');
    session=null;joining=false;turn=null;open=muted=deaf=false;silenced.clear();
    for(const id of peers.keys())drop(id);
    stream?.getTracks().forEach(t=>t.stop());stream=null;
    localMeter?.close();localMeter=null;ctx?.close().catch(()=>{});ctx=null;
    error=reason;render();
  }
  function register(){
    if(!stream||!ws)return;
    session=null;turn=null;mix();
    for(const id of peers.keys())drop(id);
    if(!send('join'))return leave('Voice unavailable');
    clearTimeout(deadline);deadline=setTimeout(()=>leave('Voice unavailable'),10000);
  }
  async function join(){
    if(!ws||joining||!lifecycleSystem.shell.inLobby||!room)return;
    const token=++epoch;joining=true;error='';render();
    try{
      try{if(globalThis.AudioContext){ctx=new AudioContext();ctx.resume().catch(()=>{});}}catch{}
      const media=await navigator.mediaDevices.getUserMedia({video:false,audio:{
        echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1}});
      if(epoch!==token||!ws||room!==sessionSystem.currentRoom){media.getTracks().forEach(t=>t.stop());return;}
      stream=media;localMeter=meter(stream);
      stream.getAudioTracks()[0].onended=()=>{if(epoch===token)leave('Microphone disconnected');};
      register();
    }catch(e){if(epoch===token)leave(e.name==='NotAllowedError'?'Allow microphone to join':'Microphone unavailable');}
  }
  function output(p){
    const volume=settingsSystem.playerSettings?.masterVolume??1;
    const off=deaf||silenced.has(p.id)||settingsSystem.masterMuted||volume===0;
    if(p.audio.muted!==!!off)p.audio.muted=!!off;
    if(p.volume!==volume){p.volume=volume;try{p.audio.volume=volume;}catch{}}
  }
  function mix(){
    if(stream)stream.getAudioTracks()[0].enabled=!!session&&!muted&&!deaf&&!document.hidden;
    for(const p of peers.values())output(p);
    render();
  }
  function config(){return {iceServers:[{urls:'stun:stun.cloudflare.com:3478'},...(turn?[turn]:[])]};}
  function retry(p){
    if(peers.get(p.session)!==p)return;
    p.failed=true;render();
    if(session<p.session&&p.tries<2){
      clearTimeout(p.timeout);
      p.timeout=setTimeout(()=>{
        if(peers.get(p.session)!==p||p.pc.connectionState==='connected')return;
        p.tries++;p.pc.restartIce();offer(p).catch(()=>retry(p));
      },1500*p.tries+1200);
    }
  }
  async function describe(p){
    await p.pc.setLocalDescription();
    if(peers.get(p.session)!==p)return;
    send('signal',{from:session,to:p.session,data:p.pc.localDescription.toJSON()});
  }
  async function offer(p){if(p.pc.signalingState==='stable')await describe(p);}
  function connect(member){
    const pc=new RTCPeerConnection(config()),audio=new Audio();
    const p={...member,pc,audio,tries:0,queue:Promise.resolve(),ice:[]};
    peers.set(p.session,p);
    audio.autoplay=true;output(p);
    pc.ontrack=e=>{
      if(peers.get(p.session)!==p||e.track.kind!=='audio')return;
      const media=new MediaStream([e.track]);audio.srcObject=media;
      p.meter?.close();p.meter=meter(media);
      audio.play().catch(()=>{p.blocked=true;render();});
    };
    pc.onicecandidate=e=>{
      if(e.candidate&&peers.get(p.session)===p)send('signal',{from:session,to:p.session,data:e.candidate.toJSON()});
    };
    pc.onconnectionstatechange=()=>{
      if(peers.get(p.session)!==p)return;
      if(pc.connectionState==='failed')retry(p);
      if(pc.connectionState==='disconnected'){
        clearTimeout(p.timeout);p.timeout=setTimeout(()=>retry(p),5000);
      }
      if(pc.connectionState==='connected'){p.failed=false;clearTimeout(p.timeout);}
      render();
    };
    pc.addTrack(stream.getAudioTracks()[0],stream);
    if(session<p.session)offer(p).catch(()=>retry(p));
    p.timeout=setTimeout(()=>{if(pc.connectionState!=='connected')retry(p);},12000);
  }
  async function signal(p,data){
    if(peers.get(p.session)!==p)return;
    const pc=p.pc;
    if(data.candidate){
      if(!pc.remoteDescription){if(p.ice.length<24)p.ice.push(data);return;}
      return pc.addIceCandidate(data);
    }
    if(data.type==='offer'?(session<p.session||pc.signalingState!=='stable'):
       (session>p.session||pc.signalingState!=='have-local-offer'))return;
    await pc.setRemoteDescription(data);
    if(data.type==='offer')await describe(p);
    else if(p.needTurn){p.needTurn=false;pc.restartIce();await offer(p);}
    for(const c of p.ice.splice(0))await pc.addIceCandidate(c);
  }
  function receive(m){
    if(!stream||!ws||ws!==net.socket)return;
    try{
      if(m.op==='full'||m.op==='busy')return leave(m.op==='full'?'Voice full · '+MAX_PLAYERS+' max':'Try again shortly');
      if(m.op==='roster'){
        if(!m.members.some(v=>v.session===m.self))return;
        clearTimeout(deadline);session=m.self;joining=false;
        for(const id of peers.keys())if(!m.members.some(v=>v.session===id))drop(id);
        for(const member of m.members)if(member.session!==session&&!peers.has(member.session))connect(member);
        mix();
      }else if(m.op==='signal'&&m.to===session){
        const p=peers.get(m.from);if(p)p.queue=p.queue.then(()=>signal(p,m.data)).catch(()=>retry(p));
      }else if(m.op==='turn'&&session===m.session){
        turn={urls:m.urls,username:m.username,credential:m.credential};
        for(const p of peers.values()){
          p.pc.setConfiguration(config());
          if(session<p.session&&p.pc.connectionState!=='connected'){
            if(p.pc.signalingState==='have-local-offer')p.needTurn=true;
            else if(p.pc.localDescription){p.pc.restartIce();offer(p).catch(()=>retry(p));}
          }
        }
      }
    }catch{leave('Voice unavailable');}
  }
  function render(){
    const shell=lifecycleSystem.shell;
    root.hidden=!(shell.inLobby&&ws&&!shell.panel||stream||joining);
    root.className=shell.inMatch?'playing':'';
    if(root.hidden)cancelTest?.();
    mic.disabled=!!cancelTest;test.hidden=!!stream||joining;test.textContent=cancelTest?"Stop":"Test mic";
    mic.textContent=joining?'Cancel mic':!stream?'Join Voice':!session?'Connecting…':deaf?'Restore':muted?'Unmute':document.hidden?'Mic paused':'Mute mic';
    if(stream&&shell.inMatch&&matchMedia('(pointer:fine)').matches)mic.textContent+=' · U';
    more.hidden=!stream;panel.hidden=!open||!stream;
    status.textContent=error;status.hidden=!error;
    if(panel.hidden)return;
    panel.replaceChildren();
    const title=document.createElement('strong');title.textContent='ROOM VOICE · '+(peers.size+1)+'/'+MAX_PLAYERS;panel.append(title);
    button(panel,deaf?'Restore audio':'Deafen',()=>{deaf=!deaf;mix();});
    for(const p of peers.values()){
      p.button=button(panel,'',()=>{if(silenced.has(p.id))silenced.delete(p.id);else silenced.add(p.id);mix();});
      p.button.textContent=(silenced.has(p.id)?'Unmute ':'Mute ')+p.name;
    }
    button(panel,'Leave voice',()=>leave());
  }
  function tick(){
    if(!room)return;
    if(room!==sessionSystem.currentRoom){suspend();leave();room=null;ws=null;clearInterval(timer);root.hidden=true;return;}
    const shell=lifecycleSystem.shell;
    if(root.className!==(shell.inMatch?'playing':'')||root.hidden===!!(shell.inLobby&&ws&&!shell.panel||stream||joining))render();
    if(!stream||document.hidden)return;
    let label=error;
    const talking=[];
    for(const p of peers.values()){
      output(p);
      const active=!p.audio.muted&&p.meter?.active();
      if(active)talking.push(p.name);
      if(p.button)p.button.dataset.talking=active?'yes':'no';
      if(p.failed)label='Voice link failed';
      if(p.blocked)label='Tap to hear voice';
    }
    mic.dataset.talking=stream.getAudioTracks()[0].enabled&&localMeter?.active()?'yes':'no';
    const next=label||talking.join(', ');
    if(status.textContent!==next)status.textContent=next;
    status.hidden=!next;
  }
  status.onclick=()=>{ctx?.resume().catch(()=>{});for(const p of peers.values())if(p.blocked)p.audio.play().then(()=>p.blocked=false).catch(()=>{});};
  function welcome(socket,code){
    if(room&&room!==code)leave();
    room=code;ws=socket;clearInterval(timer);timer=setInterval(tick,stream?150:400);
    if(stream)register();render();
  }
  function sync(id){
    if(session&&session!==id&&Date.now()>retryAt){retryAt=Date.now()+5000;register();}
  }
  document.addEventListener('visibilitychange',()=>{if(stream)mix();});
  window.addEventListener('pagehide',()=>{leave();clearInterval(timer);});
  window.addEventListener('keydown',e=>{
    if(stream&&session&&document.pointerLockElement&&lifecycleSystem.shell.canPlay&&
       e.code==='KeyU'&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
      e.preventDefault();mic.click();
    }
  });
  net.voice={welcome,suspend,receive,sync,leave,get session(){return session;}};
}
