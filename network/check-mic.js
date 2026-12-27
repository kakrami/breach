// Local only. No signaling, ICE servers, storage or room stream.
export function checkMic(show,finish){
  let sink,ctx,media,tx,rx,done=false,interval,timeout;
  const stopMic=()=>media?.getTracks().forEach(t=>t.stop());
  function end(message=''){
    if(done)return;
    done=true;clearInterval(interval);clearTimeout(timeout);
    if(sink){sink.pause();sink.srcObject=null;}stopMic();tx?.close();rx?.close();ctx?.close().catch(()=>{});
    show(message);finish();
  }
  const arm=(ms,label)=>{clearTimeout(timeout);timeout=setTimeout(()=>end(label),ms);};
  async function run(){
    show('Private · internet link untested\nAllow microphone');
    ctx=new (window.AudioContext||window.webkitAudioContext)();
    const ready=ctx.resume().then(()=>true,()=>false);
    arm(30000,'Mic permission timed out');
    media=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false},video:false});
    if(done)return stopMic();
    arm(14000,'Test timed out · tap Test mic again');
    if(!await ready||ctx.state!=='running')return end('Playback blocked · retry');
    if(done)return;
    show('Mic open · local WebRTC connecting\nPlayback waiting');
    let remote;
    try{
      tx=new RTCPeerConnection({iceServers:[]});
      rx=new RTCPeerConnection({iceServers:[]});
      const link=async()=>{
        for(const [a,b] of [[tx,rx],[rx,tx]]){
          const queue=[];
          a.onicecandidate=e=>{
            if(!e.candidate||done)return;
            if(b.remoteDescription)b.addIceCandidate(e.candidate).catch(()=>{});
            else queue.push(e.candidate);
          };
          b.onsignalingstatechange=()=>{
            if(b.remoteDescription)for(const c of queue.splice(0))b.addIceCandidate(c).catch(()=>{});
          };
        }
        tx.addTrack(media.getAudioTracks()[0],media);
        await tx.setLocalDescription(await tx.createOffer());
        await rx.setRemoteDescription(tx.localDescription);
        await rx.setLocalDescription(await rx.createAnswer());
        await tx.setRemoteDescription(rx.localDescription);
        for(let i=0;i<40&&!done;i++){
          if([... (await rx.getStats()).values()].some(r=>r.type==='inbound-rtp'&&r.packetsReceived>0))
            return new MediaStream([rx.getReceivers()[0].track]);
          await new Promise(resolve=>setTimeout(resolve,60));
        }
      };
      remote=await link();
    }catch{}
    if(done)return;
    if(!remote){tx?.close();rx?.close();}
    if(remote){sink=new Audio();sink.muted=true;sink.srcObject=remote;sink.play().catch(()=>{});}
    const transport=remote?'Local WebRTC · received':'Local WebRTC unavailable · direct test';
    const input=ctx.createScriptProcessor(2048,1,1),output=ctx.createAnalyser();
    const clip=ctx.createBuffer(1,3*ctx.sampleRate,ctx.sampleRate),samples=clip.getChannelData(0);
    let offset=0;
    input.onaudioprocess=e=>{
      const chunk=e.inputBuffer.getChannelData(0);
      const n=Math.min(chunk.length,samples.length-offset);
      if(n>0){samples.set(chunk.subarray(0,n),offset);offset+=n;}
    };
    const src=ctx.createMediaStreamSource(remote||media);
    src.connect(input).connect(ctx.destination);output.connect(ctx.destination);
    const capture=ctx.createAnalyser();ctx.createMediaStreamSource(media).connect(capture);capture.fftSize=8192;
    const start=ctx.currentTime,buf=new Float32Array(8192);output.fftSize=8192;
    const signal=node=>{node.getFloatTimeDomainData(buf);return buf.some(v=>Math.abs(v)>.003);};
    let heard=false,played=false,closed=false;
    interval=setInterval(()=>{
      const t=ctx.currentTime-start;
      if(ctx.state!=='running')return end('Playback interrupted · retry');
      if(!closed)heard=heard||signal(capture);
      if(t>=3&&!closed){src.disconnect();input.disconnect();input.onaudioprocess=null;
        stopMic();closed=true;heard=heard||samples.some(v=>Math.abs(v)>.003);
        const player=ctx.createBufferSource();player.buffer=clip;
        player.connect(output);player.start(ctx.currentTime+.45);}
      played=played||signal(output);
      const mic=closed?(heard?'Mic · signal':'Mic · quiet'):'Speak now · '+Math.ceil(3-t)+'s';
      const playback=t<3.6?'Playback waiting':t<6.8?'Playing back':played?'Playback · signal':'Playback · quiet';
      const label=mic+'\n'+transport+'\n'+playback;
      if(t>=6.8)return end(label);
      show(label);
    },80);
  }
  run().catch(e=>end(e.name==='NotAllowedError'?'Allow microphone access to test':'Mic test unavailable · retry'));
  return ()=>end();
}
