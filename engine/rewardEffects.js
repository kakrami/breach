import {drawStreakMeter,updateStreakClocks} from '../streak-hud.js?v=4.14.131';
import {shadowCraft,mist,shadowCloud,rollCloud,CLOUD_BLOOM_MS} from '../shadow-craft.js?v=4.14.131';
import {NULLIFIER as N,UFO,veilAllows} from '../game-config.js?v=4.14.131';
import {SOLAR_PRESENTATION_MS,SOLAR_AFTERGLOW_MS} from '../game-config.js?v=4.14.131';
import {createDevourerVisual,poseDevourer} from '../devourer-visual.js?v=4.14.131';
import {solarVisualScale,solarVisualApproach,solarSurfacePatch,solarParticleVisible} from '../solar-cinematic.js?v=4.14.131';
import { baseGameplayQuality } from './adaptive-quality.js?v=4.14.131';
import { earthquakeAimOffset } from '../earthquake-motion.js?v=4.14.131';
import { SMOKE_DURATION_MS, KILLSTREAK_SPECS, normalizeKillstreak, SUPPLY_FLIGHT_MS, SUPPLY_CLAIM_RADIUS } from '../game-config.js?v=4.14.131';
export function installRewardEffectsSystem({
  combatSystem,equipmentSystem,scenerySystem,replaysSystem,avatarsSystem,opticsSystem,lifecycleSystem,
  widgetsSystem,
  mapsSystem,
  graphicsSystem,
  rulesSystem,
  identitySystem,
  settingsSystem,
  matchSystem,
  playerSystem,
  movementSystem,
  scoresSystem,
  feedbackSystem,
  soundSystem,
  actorsSystem,
  effectsSystem,
  rewardsSystem,
  minimapSystem,
  controllerSystem,
  rewardEffectsSystem,
}) {
  const quietMotion=()=>!!avatarsSystem?.reduceMotion?.matches;
  const clamp01=t=>Math.min(1,Math.max(0,t));
  const ramp=t=>{const p=clamp01(t);return p*p*(3-2*p);};
  const weather={start:0,end:0,nextThunder:0,glow:0,source:null,after:0};
  const quietAudio=()=>!!(replaysSystem.replayPlayback || widgetsSystem?.tree?.hidden ||
    settingsSystem?.masterMuted || lifecycleSystem?.shell?.connecting || lifecycleSystem?.shell?.paused);
  let savedOrigin,savedTint;
  // Scope all temporary light changes to the world draw. Camera history, solar
  // baselines and the next frame always see the unmodified environment.
  function withAtmosphere(draw){
    const replay=replaysSystem.replayPlayback, fx=effectsSystem.killstreakFx;
    if (!replay && !weather.end && !fx.length) return draw();
    if (opticsSystem?.thermalOpticWorldAmount?.()>.01) return draw();
    const t=matchSystem.serverNow(), u=scenerySystem?.modSkyRoot?.material?.uniforms;
    let storm=0, glow=0, source=null, aurora=0, ember=0, gold=0;
    if(replay){
      const c=replay.cinematic;
      if(c?.kind==='lightning'){
        const age=replay.playAt-c.impact;
        storm=ramp((age+1250)/980)*(1-ramp((age-700)/1400));
        glow=age<0?0:1-ramp(age/500);source=c;
      }else if(c?.kind==='asteroids')ember=.55;
      else if(c?.kind==='ufo')aurora=.6;
    }else{
      if(weather.end>t){
        storm=ramp((t-weather.start)/2450)*ramp((weather.end-t)/1400);
        glow=weather.glow;source=weather.source;
      }
      for(const f of fx){
        if(f.type==='ufoFlyby'&&f.index===0)aurora=ramp((t-f.start)/1350)*ramp((f.end-t)/1200);
        if(f.type==='asteroidZone')ember=ramp((t-f.start)/1250)*ramp((f.end-t)/1200);
        if(f.type==='solarnuke'&&!f.blasted)gold=ramp((t-f.start)/2400)*ramp((f.blastAt-t)/950);
      }
    }
    if(!(storm||glow||aurora||ember||gold))return draw();
    const sun=graphicsSystem.worldSunLight,hemi=graphicsSystem.worldHemiLight,
      s=sun?.intensity,h=hemi?.intensity, light=effectsSystem.sceneLight;
    const flash=quietMotion()?0:glow;
    const local=flash>0&&source&&light?.origin&&light?.tint;
    if(u?.storm){
      u.storm.value=storm;u.stormGlow.value=flash*.52;
      u.skySign.value.set(.16*ember+.22*gold,.096*aurora+.042*ember+.116*gold,.087*aurora+.018*gold);
    }
    if(sun)sun.intensity=s*(Math.max(.35,1-.56*storm-.12*aurora-.14*gold));
    if(hemi)hemi.intensity=h*(1-.23*storm+.13*flash);
    if(local){
      savedOrigin??=light.origin.value.clone();savedTint??=light.tint.value.clone();
      savedOrigin.copy(light.origin.value);savedTint.copy(light.tint.value);
      light.origin.value.set(source.x||0,(source.y||0)+3,source.z||0,1/324);
      light.tint.value.setRGB(.35*flash,.72*flash,1.2*flash);
    }
    try{return draw();}finally{
      if(sun)sun.intensity=s;
      if(hemi)hemi.intensity=h;
      if(local){light.origin.value.copy(savedOrigin);light.tint.value.copy(savedTint);}
      if(u?.storm){u.storm.value=u.stormGlow.value=0;u.skySign.value.set(0,0,0);}
    }
  }
  function lightningLine(points, color = 0xeaf8ff, opacity = 1) {
    const material = new graphicsSystem.THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: graphicsSystem.THREE.AdditiveBlending,
    });
    material.userData.baseOpacity = opacity;
    return new graphicsSystem.THREE.Line(
      new graphicsSystem.THREE.BufferGeometry().setFromPoints(points),
      material,
    );
  }
  function lightningScorchTexture() {
    const q = widgetsSystem.tree.createElement('canvas');
    q.width = 128;
    q.height = 128;
    const c = q.getContext('2d'),
      g = c.createRadialGradient(64, 64, 5, 64, 64, 62);
    g.addColorStop(0, 'rgba(8,5,4,.92)');
    g.addColorStop(0.34, 'rgba(24,15,10,.84)');
    g.addColorStop(0.68, 'rgba(46,30,19,.52)');
    g.addColorStop(1, 'rgba(34,22,15,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 70; i++) {
      const a = Math.random() * Math.PI * 2,
        r = 10 + Math.random() * 49,
        rr = 0.5 + Math.random() * 2.8;
      c.fillStyle = `rgba(${18 + Math.floor(Math.random() * 24)},${10 + Math.floor(Math.random() * 15)},${7 + Math.floor(Math.random() * 10)},${0.18 + Math.random() * 0.35})`;
      c.beginPath();
      c.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, rr, 0, Math.PI * 2);
      c.fill();
    }
    const tex = new graphicsSystem.THREE.CanvasTexture(q);
    tex.colorSpace = graphicsSystem.THREE.SRGBColorSpace;
    tex.minFilter = graphicsSystem.THREE.LinearFilter;
    tex.magFilter = graphicsSystem.THREE.LinearFilter;
    return tex;
  }
  function buildLightningVisual(m) {
    const x = Number(m.x) || 0,
      y = Number(m.y) || 0,
      z = Number(m.z) || 0,
      root = new graphicsSystem.THREE.Group(),
      boltGroup = new graphicsSystem.THREE.Group(),
      structureGroup = new graphicsSystem.THREE.Group(),
      boltMaterials = [],
      structureMaterials = [];
    root.add(boltGroup, structureGroup);
    const strike = new graphicsSystem.THREE.Vector3(x, y, z),
      sky = new graphicsSystem.THREE.Vector3(
        x + (Math.random() - 0.5) * 5,
        y + 52,
        z + (Math.random() - 0.5) * 5,
      ),
      mainPoints = effectsSystem.jaggedLightningPoints(sky, strike, 24, 2.4),
      main = lightningLine(mainPoints, 0xf4fbff, 1);
    boltGroup.add(main);
    boltMaterials.push(main.material);
    const glow = lightningLine(mainPoints, 0x62bfff, 0.48);
    boltGroup.add(glow);
    boltMaterials.push(glow.material);
    for (const idx of [5, 8, 11, 14, 17, 20]) {
      const origin = mainPoints[Math.min(idx, mainPoints.length - 2)],
        drop = 8 + Math.random() * 14,
        end = origin
          .clone()
          .add(new graphicsSystem.THREE.Vector3((Math.random() - 0.5) * 10, -drop, (Math.random() - 0.5) * 10)),
        branch = lightningLine(effectsSystem.jaggedLightningPoints(origin, end, 7, 0.95), 0xaedfff, 0.62);
      boltGroup.add(branch);
      boltMaterials.push(branch.material);
    }
    // Do not add transient PointLights here. Three.js bakes NUM_POINT_LIGHTS into
    // lit-material shader programs, so changing that count during a strike forces
    // synchronous recompilation of world/weapon/player MeshStandardMaterials.
    const flash = new graphicsSystem.THREE.Mesh(
      new graphicsSystem.THREE.SphereGeometry(2.9, 12, 8),
      new graphicsSystem.THREE.MeshBasicMaterial({
        color: 0xbfe8ff,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        blending: graphicsSystem.THREE.AdditiveBlending,
      }),
    );
    flash.position.copy(strike).add(new graphicsSystem.THREE.Vector3(0, 1.25, 0));
    boltGroup.add(flash);
    const hit = new graphicsSystem.THREE.Mesh(
      new graphicsSystem.THREE.SphereGeometry(0.72, 12, 8),
      new graphicsSystem.THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
        blending: graphicsSystem.THREE.AdditiveBlending,
      }),
    );
    hit.position.copy(strike);
    boltGroup.add(hit);
    boltMaterials.push(hit.material);
    const sx = Number(m.structureX),
      sz = Number(m.structureZ),
      sw = Math.max(0.5, Number(m.structureW) || 1),
      sd = Math.max(0.5, Number(m.structureD) || 1),
      roof = Math.max(y, Number(m.structureRoofY) || y),
      base = mapsSystem.terrainHeight(Number.isFinite(sx) ? sx : x, Number.isFinite(sz) ? sz : z),
      sh = Math.max(0.45, roof - base),
      structureX = Number.isFinite(sx) ? sx : x,
      structureZ = Number.isFinite(sz) ? sz : z;
    if (Number.isFinite(sw) && Number.isFinite(sd)) {
      const boxGeometry = new graphicsSystem.THREE.BoxGeometry(sw + 0.12, sh + 0.12, sd + 0.12),
        edgeGeometry = new graphicsSystem.THREE.EdgesGeometry(boxGeometry);
      boxGeometry.dispose();
      const edges = new graphicsSystem.THREE.LineSegments(
        edgeGeometry,
        new graphicsSystem.THREE.LineBasicMaterial({
          color: 0x6edfff,
          transparent: true,
          opacity: 0.78,
          depthWrite: false,
          blending: graphicsSystem.THREE.AdditiveBlending,
        }),
      );
      edges.position.set(structureX, base + sh / 2, structureZ);
      structureGroup.add(edges);
      structureMaterials.push(edges.material);
      const halfW = sw / 2,
        halfD = sd / 2;
      for (let i = 0; i < 7; i++) {
        const side = i % 4,
          ex =
            side === 0
              ? structureX - halfW
              : side === 1
                ? structureX + halfW
                : structureX + (Math.random() - 0.5) * sw,
          ez =
            side === 2
              ? structureZ - halfD
              : side === 3
                ? structureZ + halfD
                : structureZ + (Math.random() - 0.5) * sd,
          ey = base + Math.random() * sh,
          end = new graphicsSystem.THREE.Vector3(ex, ey, ez),
          arc = lightningLine(effectsSystem.jaggedLightningPoints(strike, end, 8, 0.48), 0x8de8ff, 0.7);
        structureGroup.add(arc);
        structureMaterials.push(arc.material);
      }
    }
    const scorch = new graphicsSystem.THREE.Mesh(
      new graphicsSystem.THREE.PlaneGeometry(
        Math.min(4.2, Math.max(2.1, Math.min(sw, sd) * 0.42)),
        Math.min(4.2, Math.max(2.1, Math.min(sw, sd) * 0.42)),
      ),
      new graphicsSystem.THREE.MeshBasicMaterial({
        map: lightningScorchTexture(),
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );
    scorch.rotation.x = -Math.PI / 2;
    scorch.rotation.z = Math.random() * Math.PI * 2;
    scorch.position.set(x, y + 0.035, z);
    root.add(scorch);
    const smokeSprites = [],
      smokeTex = effectsSystem.getSharedSmokeTexture();
    for (let i = 0; i < 5; i++) {
      const mat = new graphicsSystem.THREE.SpriteMaterial({
          map: smokeTex,
          color: 0x5b6265,
          transparent: true,
          opacity: 0.36,
          depthWrite: false,
        }),
        sprite = new graphicsSystem.THREE.Sprite(mat);
      sprite.scale.set(1.7 + Math.random() * 1.5, 1.7 + Math.random() * 1.5, 1);
      sprite.position.set(
        x + (Math.random() - 0.5) * 0.8,
        y + 0.4 + Math.random() * 0.8,
        z + (Math.random() - 0.5) * 0.8,
      );
      sprite.userData = {
        phase: Math.random() * Math.PI * 2,
        baseX: sprite.position.x,
        baseZ: sprite.position.z,
        rise: 0.28 + Math.random() * 0.22,
      };
      root.add(sprite);
      smokeSprites.push(sprite);
    }
    return {
      root,
      boltGroup,
      structureGroup,
      boltMaterials,
      structureMaterials,
      flash,
      scorch,
      smokeSprites,
    };
  }
  function earthquakeMapPoint(seed, index, cycle, limit) {
    const a = Math.sin((seed % 100003) * 0.00017 + index * 12.9898 + cycle * 4.1414) * 43758.5453,
      b = Math.sin((seed % 99991) * 0.00019 + index * 78.233 + cycle * 9.173) * 24634.6345,
      u = a - Math.floor(a),
      v = b - Math.floor(b),
      span = Math.max(8, Number(limit) || 24) * 0.92;
    return {
      x: (u * 2 - 1) * span,
      z: (v * 2 - 1) * span,
    };
  }
  function buildEarthquakeVisual(m) {
    const root = new graphicsSystem.THREE.Group(),
      seed = Math.floor(Number(m.seed) || effectsSystem.tracerHash(String(m.id || 'quake'))),
      limit = Math.max(24, minimapSystem.minimapWorldLimit()),
      centerY = mapsSystem.worldSupportHeight(0, 0, 1000, false),
      count = identitySystem.isTouch ? 28 : 52,
      geometry = new graphicsSystem.THREE.BoxGeometry(0.3, 0.23, 0.34),
      material = new graphicsSystem.THREE.MeshBasicMaterial({
        color: 0x67584a,
        transparent: true,
        opacity: 0,
      }),
      debris = new graphicsSystem.THREE.InstancedMesh(geometry, material, count),
      dummy = new graphicsSystem.THREE.Object3D(),
      items = [];
    debris.instanceMatrix.setUsage(graphicsSystem.THREE.DynamicDrawUsage);
    root.add(debris);
    for (let i = 0; i < count; i++) {
      const pt = earthquakeMapPoint(seed, i, 0, limit),
        ground = mapsSystem.worldSupportHeight(pt.x, pt.z, 1000, false),
        a = ((seed + i * 977) % 6283) / 1000,
        scale = 0.62 + ((seed + i * 43) % 115) / 100,
        spin = 1.05 + ((seed + i * 67) % 220) / 100;
      items.push({
        x: pt.x,
        z: pt.z,
        y: ground + 10 + ((seed + i * 211) % 1600) / 100,
        vx: Math.sin(a * 1.7) * 0.95,
        vz: Math.cos(a * 1.3) * 0.95,
        vy: -(8.8 + ((seed + i * 89) % 520) / 100),
        rx: a,
        ry: a * 0.7,
        rz: a * 0.3,
        spin,
        scale,
        cycle: 0,
      });
      dummy.position.set(pt.x, items[i].y, pt.z);
      dummy.scale.setScalar(scale);
      dummy.rotation.set(items[i].rx, items[i].ry, items[i].rz);
      dummy.updateMatrix();
      debris.setMatrixAt(i, dummy.matrix);
    }
    debris.instanceMatrix.needsUpdate = true;
    const dustCount = identitySystem.isTouch ? 84 : 160,
      dustGeo = new graphicsSystem.THREE.BufferGeometry(),
      dustPos = new Float32Array(dustCount * 3),
      dustItems = [];
    for (let i = 0; i < dustCount; i++) {
      const pt = earthquakeMapPoint(seed + 317, i, 0, limit),
        y = mapsSystem.worldSupportHeight(pt.x, pt.z, 1000, false) + 0.12 + ((seed + i * 73) % 220) / 100;
      dustPos[i * 3] = pt.x;
      dustPos[i * 3 + 1] = y;
      dustPos[i * 3 + 2] = pt.z;
      dustItems.push({
        x: pt.x,
        z: pt.z,
        baseY: y,
        speed: 0.22 + ((seed + i * 29) % 60) / 100,
        phase: ((seed + i * 97) % 6283) / 1000,
        drift: 0.55 + ((seed + i * 31) % 90) / 100,
      });
    }
    dustGeo.setAttribute('position', new graphicsSystem.THREE.BufferAttribute(dustPos, 3));
    const dust = new graphicsSystem.THREE.Points(
      dustGeo,
      new graphicsSystem.THREE.PointsMaterial({
        color: 0x9a8064,
        size: identitySystem.isTouch ? 0.62 : 0.78,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        sizeAttenuation: true,
      }),
    );
    root.add(dust);
    return {
      root,
      debris,
      debrisDummy: dummy,
      debrisItems: items,
      dust,
      dustItems,
      seed,
      limit,
      centerY,
    };
  }
  function captureSolarEnvironment() {
    if (effectsSystem.solarEnvironmentBaseline) return effectsSystem.solarEnvironmentBaseline;
    if (replaysSystem.replayPlayback?.saved?.liveEnvironment) {
      effectsSystem.solarEnvironmentBaseline = { ...replaysSystem.replayPlayback.saved.liveEnvironment };
      return effectsSystem.solarEnvironmentBaseline;
    }
    effectsSystem.solarEnvironmentBaseline = {
      exposure: Number.isFinite(Number(graphicsSystem.renderer?.toneMappingExposure))
        ? Number(graphicsSystem.renderer.toneMappingExposure)
        : 1.05,
      sunIntensity: Number.isFinite(Number(graphicsSystem.worldSunLight?.intensity))
        ? Number(graphicsSystem.worldSunLight.intensity)
        : 2.15,
      hemiIntensity: Number.isFinite(Number(graphicsSystem.worldHemiLight?.intensity))
        ? Number(graphicsSystem.worldHemiLight.intensity)
        : 2.2,
    };
    return effectsSystem.solarEnvironmentBaseline;
  }
  // The falling sun physically meets the surface; the subsequent plasma bloom,
  // spreading molten fragments and ejecta are distinct world-space visuals.
  function buildSolarNukeVisual(m, replayOnly=false) {
    const T = graphicsSystem.THREE,
      baseline = replayOnly ? (replaysSystem.replayPlayback?.saved?.liveEnvironment||{exposure:1.05,sunIntensity:2.15,hemiIntensity:2.2}) : captureSolarEnvironment(),
      limit = Math.max(72, minimapSystem.minimapWorldLimit()),
      root = new T.Group(),
      sunRoot = new T.Group();
    const vertexShader = `
      varying vec3 vLocal;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vLocal = normalize(position);
        vNormal = normalize(normalMatrix * normal);
        vec4 pos = modelViewMatrix * vec4(position, 1.);
        vView = -pos.xyz;
        gl_Position = projectionMatrix * pos;
      }`;
    // A camera-facing luminous plasma head hides hard mesh silhouettes.
    // The soft edge is generated in shader space, so it remains smooth at any distance.
    const glowVertex=`
      varying vec2 vUv;
      void main(){
        vUv=uv;
        vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
        float sx=length(modelViewMatrix[0].xyz),sy=length(modelViewMatrix[1].xyz);
        center.xy+=position.xy*vec2(sx,sy);
        gl_Position=projectionMatrix*center;
      }`;
    const core=new T.Mesh(new T.PlaneGeometry(3.2,3.2),new T.ShaderMaterial({
      vertexShader:glowVertex,
      uniforms:{time:{value:0},charge:{value:0}},
      fragmentShader:`
        varying vec2 vUv;uniform float time;uniform float charge;
        void main(){
          vec2 p=vUv*2.-1.;float r=length(p);
          float a=atan(p.y,p.x);
          float jitter=.012*sin(a*5.+time*3.)+.014*sin(a*9.-time*4.);
          float plume=exp(-5.8*pow(max(0.,r+jitter),2.));
          float hot=exp(-24.*r*r);
          float alpha=(plume*.91+hot*.40)*(1.-smoothstep(.75,1.,r));
          vec3 rgb=mix(vec3(1.,.35,.055),vec3(1.,.99,.93),smoothstep(.12,.74,plume));
          gl_FragColor=vec4(rgb,clamp(alpha,0.,1.));
        }`,
      toneMapped:false,transparent:true,depthWrite:false,blending:T.AdditiveBlending
    }));
    const halo=new T.Mesh(new T.PlaneGeometry(5.4,5.4),new T.ShaderMaterial({
      vertexShader:glowVertex,
      uniforms:{time:{value:0},strength:{value:.5}},
      fragmentShader:`
        varying vec2 vUv;uniform float strength;
        void main(){
          vec2 p=vUv*2.-1.;float r=length(p);
          float haze=exp(-7.*r*r)*(1.-smoothstep(.72,1.,r));
          gl_FragColor=vec4(1.,.57,.17,haze*strength*.8);
        }`,
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false
    }));
    core.frustumCulled=halo.frustumCulled=false;
    sunRoot.add(halo,core);
    const impactX = 0, impactZ = 0,
      impactY = mapsSystem.worldSupportHeight(impactX, impactZ, 1000, false),
      impactRadius = solarVisualScale(limit),
      impactPos = new T.Vector3(impactX, Number.isFinite(impactY) ? impactY : 0, impactZ),
      endPos = impactPos.clone().add(new T.Vector3(0, impactRadius, 0));
    const initial=solarVisualApproach(limit,0,impactPos.y);
    sunRoot.position.set(...initial.position);
    sunRoot.scale.setScalar(initial.radius);
    // Crossed soft ribbons form a continuous tapered wake, with no cone edges
    // or hard rings. The physical flight direction remains in world space.
    const tail=new T.Group(),flight=new T.Vector3(...initial.direction).normalize();
    tail.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),flight);
    const tailMaterial=new T.ShaderMaterial({
      uniforms:{time:{value:0}},
      vertexShader:`varying vec2 vUv;void main(){
        vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader:`varying vec2 vUv;uniform float time;
        void main(){
          float t=vUv.y,edge=abs(vUv.x*2.-1.);
          float taper=pow(1.-t,.85);
          float w=max(.035,taper);
          float wav=.038*sin(t*18.-time*4.)+.026*sin(t*29.+time*2.);
          float across=abs(vUv.x*2.-1.+wav*t);
          float a=exp(-5.5*pow(across/w,2.))*pow(1.-t,1.5);
          a*=.78+.22*sin(t*32.-time*7.+across*4.);
          a*=1.-smoothstep(.92,1.,edge);
          vec3 color=mix(vec3(1.,.29,.025),vec3(1.,.96,.82),exp(-11.*pow(across/w,2.))*pow(1.-t,.4));
          gl_FragColor=vec4(color,a*.68);
        }`,
      transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false
    });
    for(let i=0;i<3;i++){
      const plume=new T.Mesh(new T.PlaneGeometry(2.3,9.0,1,1),tailMaterial);
      plume.rotation.y=i*Math.PI/3;plume.position.y=4.1;plume.frustumCulled=false;tail.add(plume);
    }
    sunRoot.add(tail);
    const shell = new T.Mesh(
      new T.SphereGeometry(1, 48, 28),
      new T.ShaderMaterial({
        vertexShader,
        uniforms: { opacity: { value: 0 } },
        fragmentShader: `
          uniform float opacity;
          varying vec3 vNormal;
          varying vec3 vView;
          varying vec3 vLocal;
          void main() {
            float facing = abs(dot(normalize(vNormal),normalize(vView)));
            float rim = pow(1.-facing,5.0);
            float strata = .68+.32*sin(vLocal.y*75.+sin(vLocal.x*30.)*2.);
            gl_FragColor=vec4(1.,.40+.46*rim,.07,
                              (rim*.80+.12)*strata*opacity);
          }`,
        transparent: true,
        blending: T.AdditiveBlending,
        side: T.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    shell.position.copy(impactPos);
    shell.visible = false;
    const ring = new T.Mesh(
      new T.RingGeometry(.87, 1, 64, 1),
      new T.ShaderMaterial({
        uniforms: { opacity: { value: 0 } },
        vertexShader: `varying vec2 p; void main(){
          p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `varying vec2 p; uniform float opacity;
          void main(){float d=length(p);
          float glow=smoothstep(.87,.97,d)*(1.-smoothstep(.986,1.,d));
          gl_FragColor=vec4(1.,.47+.46*glow,.10,glow*opacity);}`,
        transparent: true, depthWrite: false, side: T.DoubleSide,
        toneMapped: false, blending: T.AdditiveBlending,
      }),
    );
    ring.rotation.x = -Math.PI/2;
    ring.position.copy(impactPos);
    ring.position.y += .45;
    ring.visible = false;
    // A volumetric, roiling fireball rises as the approaching sun hits.
    // Use one sphere instead of dozens of intersecting transparent sprites.
    const bloom = new T.Mesh(new T.SphereGeometry(1, 36, 24), new T.ShaderMaterial({
      vertexShader,
      uniforms: { time: { value: 0 }, opacity: { value: 0 } },
      fragmentShader: `
        uniform float time; uniform float opacity;
        varying vec3 vLocal; varying vec3 vNormal; varying vec3 vView;
        void main() {
          vec3 p=normalize(vLocal);
          float n=sin(p.x*9.+sin(p.y*8.+time*2.)*3.)
                 *sin(p.z*10.+sin(p.x*7.-time*1.5)*2.)
                 +.32*sin((p.x+p.y+p.z)*27.-time*2.8);
          float cells=smoothstep(-.3,.8,n);
          float face=max(0.,dot(normalize(vNormal),normalize(vView)));
          float rim=pow(face,.4);
          vec3 hot=mix(vec3(.8,.055,.005),vec3(1.,.43,.02),cells);
          hot=mix(hot,vec3(1.,.94,.56),smoothstep(.3,1.,n)*rim);
          gl_FragColor=vec4(hot,opacity*rim*(.52+.48*cells));
        }`,
      toneMapped: false, transparent: true, depthWrite: false,
      blending: T.NormalBlending,
    }));
    bloom.visible = false;
    bloom.position.copy(impactPos);
    // Billowing column and terrain-sampled pressure front share the clip clock.
    const light=identitySystem.isTouch||identitySystem.performanceConsole||settingsSystem.playerSettings?.graphics==='low';
    const eruption=[],smoke=effectsSystem.getSharedSmokeTexture();
    const count=light?16:32;
    for(let i=0;i<count;i++){
      const wave=i>=count/2,angle=i*2.39996;
      const sprite=new T.Sprite(new T.SpriteMaterial({map:smoke,color:0xffb443,transparent:true,
        depthWrite:false,opacity:0,fog:wave,rotation:angle,toneMapped:false}));
      sprite.visible=false;root.add(sprite);eruption.push({sprite,angle,wave,i});
    }
    root.add(sunRoot,shell,ring,bloom);
    return {
      root, eruption, sunRoot, core, halo, tail, shell, ring, bloom, limit, impactPos, impactRadius,
      startPos: sunRoot.position.clone(), endPos,
      baseExposure: baseline.exposure,
      baseSunIntensity: baseline.sunIntensity,
      baseHemiIntensity: baseline.hemiIntensity,
      burnField: null,
    };
  }
  function erupt(f,ms){
    const t=Math.max(0,ms/1000),r=f.impactRadius;
    f.ring.visible=false;
    for(const {sprite:s,angle:a,wave,i} of f.eruption){
      const u=t-(i%5)*.044;
      s.visible=u>=0&&u<(wave?2.35:3.95);
      if(!s.visible)continue;
      const rise=1-Math.exp(-u*1.7),d=wave?f.limit*1.52*(1-Math.exp(-u*1.05)):r*rise*(.25+(i%4)*.25);
      const x=Math.cos(a)*d,z=Math.sin(a)*d;
      const size=wave?6+rise*18:r*(.21+rise*(.56+(i%3)*.22));
      s.position.set(x,wave?mapsSystem.terrainHeight(x,z)+size*.18:f.impactPos.y+r*rise*(.6+(i%5)*.55),z);
      s.scale.set(size*(wave?1.65:1),size*(wave?.55:1.15),1);
      s.material.rotation=a+u*.21;
      s.material.color.setHex(wave?0xe69145:i%3?0xff8124:0xffe285).lerp(
        f.ash??=new graphicsSystem.THREE.Color(0x42271f),Math.min(1,u*(wave?.28:i%3?.76:.42)));
      s.material.opacity=Math.min(1,u*8)*Math.min(1,(wave?2.35:3.95)-u)*(wave?.54:.89);
    }
  }
  function activeEarthquakeVisual() {
    const now = matchSystem.serverNow();
    for (let i = effectsSystem.killstreakFx.length - 1; i >= 0; i--) {
      const f = effectsSystem.killstreakFx[i];
      if (f.type === 'earthquake' && f.affectsLocal !== false && now >= f.start && now < f.end) return f;
    }
    return null;
  }
  function activeSolarNukeVisual() {
    const now = matchSystem.serverNow();
    for (let i = effectsSystem.killstreakFx.length - 1; i >= 0; i--) {
      const f = effectsSystem.killstreakFx[i];
      if (f.type === 'solarnuke' && now >= f.start && now < f.end) return f;
    }
    return null;
  }
  function restoreSolarEnvironment() {
    const baseline = effectsSystem.solarEnvironmentBaseline;
    if (!baseline) return;
    if (replaysSystem.replayPlayback) {
      replaysSystem.replayPlayback.saved.liveEnvironment = { ...baseline };
      effectsSystem.solarEnvironmentBaseline = null;
      return;
    }
    if (graphicsSystem.renderer && Number.isFinite(baseline.exposure))
      graphicsSystem.renderer.toneMappingExposure = baseline.exposure;
    if (graphicsSystem.worldSunLight && Number.isFinite(baseline.sunIntensity))
      graphicsSystem.worldSunLight.intensity = baseline.sunIntensity;
    if (graphicsSystem.worldHemiLight && Number.isFinite(baseline.hemiIntensity))
      graphicsSystem.worldHemiLight.intensity = baseline.hemiIntensity;
    effectsSystem.solarEnvironmentBaseline = null;
  }
  function solarBurnTexture(seed = 1) {
    const q = widgetsSystem.tree.createElement('canvas');
    q.width = 256;
    q.height = 256;
    const c = q.getContext('2d');
    c.clearRect(0, 0, 256, 256);
    c.save();
    c.translate(128, 128);
    const points = 34;
    c.beginPath();
    for (let i = 0; i < points; i++) {
      const a = (i / points) * Math.PI * 2,
        j = 0.78 + 0.12 * Math.sin(a * 5 + seed * 0.0017) + 0.07 * Math.sin(a * 11 + seed * 0.0031),
        r = 111 * j,
        x = Math.cos(a) * r,
        y = Math.sin(a) * r;
      if (i) c.lineTo(x, y);
      else c.moveTo(x, y);
    }
    c.closePath();
    c.clip();
    const g = c.createRadialGradient(-12, -10, 4, 0, 0, 118);
    g.addColorStop(0, 'rgba(5,4,3,.98)');
    g.addColorStop(0.32, 'rgba(17,10,6,.96)');
    g.addColorStop(0.66, 'rgba(96,21,5,.94)');
    g.addColorStop(0.86, 'rgba(169,48,8,.78)');
    g.addColorStop(1, 'rgba(122,54,16,.12)');
    c.fillStyle = g;
    c.fillRect(-128, -128, 256, 256);
    for (let i = 0; i < 46; i++) {
      const a = ((seed + i * 239) % 6283) / 1000,
        r = 18 + ((seed + i * 83) % 7600) / 100,
        rr = 1.2 + ((seed + i * 29) % 260) / 100;
      c.fillStyle = `rgba(${70 + ((i * 17) % 70)},${18 + ((i * 11) % 34)},${4 + ((i * 7) % 12)},${0.18 + (i % 5) * 0.055})`;
      c.beginPath();
      c.arc(Math.cos(a) * r, Math.sin(a) * r, rr, 0, Math.PI * 2);
      c.fill();
    }
    c.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const a = ((seed + i * 421) % 6283) / 1000,
        len = 28 + ((seed + i * 71) % 5200) / 100;
      c.strokeStyle = i % 3 === 0 ? 'rgba(255,212,64,.98)' : 'rgba(255,68,5,.95)';
      c.lineWidth = i % 3 === 0 ? 2.8 : 4.5;
      c.beginPath();
      let x = Math.cos(a) * 12,
        y = Math.sin(a) * 12;
      c.moveTo(x, y);
      for (let k = 1; k <= 4; k++) {
        const d = (len * k) / 4,
          aa = a + Math.sin(seed * 0.0003 + i * 1.7 + k) * 0.16;
        x = Math.cos(aa) * d;
        y = Math.sin(aa) * d;
        c.lineTo(x, y);
      }
      c.stroke();
    }
    c.restore();
    const tex = new graphicsSystem.THREE.CanvasTexture(q);
    tex.colorSpace = graphicsSystem.THREE.SRGBColorSpace;
    tex.minFilter = graphicsSystem.THREE.LinearFilter;
    tex.magFilter = graphicsSystem.THREE.LinearFilter;
    return tex;
  }
  function prepareSolarBurnField(solar, m = {}) {
    if (!graphicsSystem.scene || !graphicsSystem.THREE || !solar) return null;
    const seed = effectsSystem.tracerHash(
        `${m.id || 'solar'}:${Math.floor(Number(m.startedAt) || matchSystem.serverNow())}`,
      ),
      root = new graphicsSystem.THREE.Group(),
      texture = solarBurnTexture(seed),
      markMat = new graphicsSystem.THREE.MeshBasicMaterial({
        map: texture,color:0x503630,
        transparent: true,
        opacity: 0.76,
        depthWrite: false,
        side: graphicsSystem.THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        toneMapped: false,
      }),
      smokeTex = effectsSystem.getSharedSmokeTexture(),
      candidates = [];
    const magmaMat=new graphicsSystem.THREE.ShaderMaterial({
      uniforms:{time:{value:0},strength:{value:1}},
      vertexShader:'varying vec2 p;varying float dist;void main(){p=uv*2.-1.;vec4 eye=modelViewMatrix*vec4(position,1.);dist=-eye.z;gl_Position=projectionMatrix*eye;}',
      fragmentShader:`varying vec2 p;varying float dist;uniform float time;uniform float strength;
       void main(){float a=atan(p.y,p.x),r=length(p);float edge=.78+.10*sin(a*3.+1.)+.07*sin(a*7.)+.04*sin(a*13.);
       vec2 flow=p+.022*vec2(sin(p.y*18.+time*.9),cos(p.x*13.-time*.7));
       float fade=1.-smoothstep(edge-.12,edge,r);if(fade<.01)discard;
       float k=sin(flow.x*15.+sin(flow.y*11.+time*.6)*3.)+sin(flow.y*16.+sin(flow.x*12.-time*.38)*2.);
       float vein=1.-smoothstep(.055,.33,abs(k));float hot=smoothstep(.1,.8,vein);
       float cooling=smoothstep(1.,22.,time);
       float center=1.-smoothstep(.08,.82,r+.08*k);
       float melt=smoothstep(.25,.68,center+.21*k+.3*vein-cooling*.92);
       vec3 col=mix(vec3(.035,.016,.011),vec3(1.,.23,.006),melt);
       col+=vec3(.52,.29,.025)*vein*(1.-cooling);
       col=mix(col,vec3(1.,.92,.31),hot*.75*(1.-cooling));gl_FragColor=vec4(col,fade*strength*(1.-smoothstep(19.,72.+max(0.,time-6.)*5.,dist)));}`,
      transparent:true,depthWrite:false,side:graphicsSystem.THREE.DoubleSide,toneMapped:false,
      polygonOffset:true,polygonOffsetFactor:-1,
    });
    const addCandidate = (x, z, w, d, y, kind, index) => {
      if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(y)) return;
      const width = Math.max(4,Math.min(24,(Number(w)||4.2)*1.55)),
        depth = Math.max(4,Math.min(24,(Number(d)||4.2)*1.55)),
        yaw=((seed+index*313)%6283)/1000,
        support=(px,pz)=>mapsSystem.worldSupportHeight(px,pz,1000,false,.001),
        clear=(px,pz,py)=>!mapsSystem.worldBlockedAt?.(px,pz,py+.05,.18,.12),
        geo=solarSurfacePatch(graphicsSystem.THREE,support,x,z,width,depth,yaw,clear),
        mark=new graphicsSystem.THREE.Mesh(geo,markMat);
      if(!geo.attributes.position.count){geo.dispose();return;}
      // If the original patch center is a wall or elevated ledge, locate a
      // valid nearby triangle center for its smoke and airborne effects.
      if(!clear(x,z,y-.04)){
        const a=geo.attributes.position,mid=Math.floor(a.count/6)*3;
        x=(a.getX(mid)+a.getX(mid+1)+a.getX(mid+2))/3;
        z=(a.getZ(mid)+a.getZ(mid+1)+a.getZ(mid+2))/3;
        y=support(x,z)+.04;
      }
      mark.visible=false;root.add(mark);
      let pool=null;
      if(kind==='ground'){
        const terrain=(px,pz)=>mapsSystem.terrainHeight(px,pz);
        const open=(px,pz,py)=>Math.abs(support(px,pz)-py)<.09&&clear(px,pz,py)&&
          !mapsSystem.worldBlockedAt?.(px,pz,py+.13,.65,.36);
        const ground=solarSurfacePatch(graphicsSystem.THREE,terrain,x,z,width,depth,yaw,open);
        if(ground.attributes.position.count){
          pool=new graphicsSystem.THREE.Mesh(ground,magmaMat);
          pool.position.y=.009;pool.visible=false;root.add(pool);
        }else ground.dispose();
      }
      const smoke = [];
      const smokeCount = identitySystem.isTouch ? 1 : 2;
      for (let s = 0; s < smokeCount; s++) {
        const mat = new graphicsSystem.THREE.SpriteMaterial({
            map: smokeTex,
            color: 0x4b4540,
            transparent: true,
            opacity: 0,
            depthWrite: false,
          }),
          sprite = new graphicsSystem.THREE.Sprite(mat),
          size = 5.2 + Math.min(width, depth) * 0.52 + s * 1.1;
        sprite.scale.set(size, size, 1);
        sprite.position.set(
          x,
          y + 0.35,
          z,
        );
        sprite.visible = false;
        root.add(sprite);
        smoke.push(sprite);
      }
      // Heat ripples use the shared smoke atlas over open ground, with no screen copy.
      if(pool&&!identitySystem.isTouch&&!identitySystem.performanceConsole&&settingsSystem.playerSettings?.graphics!=='low'&&index%3===0&&clear(x,z,y)){
        const glint=new graphicsSystem.THREE.Sprite(new graphicsSystem.THREE.SpriteMaterial({map:smokeTex,color:0xff983d,transparent:true,depthWrite:false,blending:graphicsSystem.THREE.AdditiveBlending,opacity:0}));
        glint.position.set(x,y+.19,z);glint.scale.set(3,.44,1);root.add(glint);pool.userData.glint=glint;
      }
      const heatFactor = 0.88 + ((seed + index * 97) % 250) / 1000;
      candidates.push({
        x,
        y,
        z,
        width,
        depth,
        kind,
        mark,pool,
        smoke,
        heatFactor,
        burnAt: 0,
      });
    };
    const spreadPick = (items, count) => {
      if (items.length <= count) return items;
      const out = [];
      for (let i = 0; i < count; i++)
        out.push(
          items[Math.min(items.length - 1, Math.floor((i * (items.length - 1)) / Math.max(1, count - 1)))],
        );
      return out;
    };
    const buildingItems = [];
    for (let i = 0; i < mapsSystem.BUILDINGS.length; i++) {
      const b = mapsSystem.BUILDINGS[i];
      if (!b) continue;
      const x = Number(b.x),
        z = Number(b.z);
      if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
      buildingItems.push({
        x,
        z,
        w: Number(b.w) || 5,
        d: Number(b.d) || 5,
        y: mapsSystem.worldSupportHeight(x, z, 1000, false) + 0.04,
        kind: 'building',
        index: i,
      });
    }
    const propItems = [];
    for (let i = 0; i < mapsSystem.STATIC_BOXES.length; i++) {
      const o = mapsSystem.STATIC_BOXES[i];
      if (!o || Number(o.h) < 1.2 || String(o.kind || '') === 'boundary') continue;
      const x = Number(o.x),
        z = Number(o.z);
      if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
      propItems.push({
        x,
        z,
        w: Number(o.w) || 3,
        d: Number(o.d) || 3,
        y: mapsSystem.worldSupportHeight(x, z, 1000, false) + 0.04,
        kind: 'prop',
        index: 1000 + i,
      });
    }
    const groundItems = [],
      limit = Math.max(22, minimapSystem.minimapWorldLimit() * 0.88),
      groundCount = identitySystem.isTouch ? 24 : 38;
    for (let i = 0; i < groundCount * 2 && groundItems.length < groundCount; i++) {
      const a = i * 2.3999632297 + (seed % 6283) / 1000,
        r = 4 + Math.sqrt((i % groundCount + .5) / groundCount) * Math.max(8, limit - 4),
        x = Math.cos(a) * r,
        z = Math.sin(a) * r,
        ground = mapsSystem.terrainHeight(x, z),
        support = mapsSystem.worldSupportHeight(x, z, 1000, false);
      if (support - ground > 0.55) continue;
      groundItems.push({
        x,
        z,
        w: 10.2 + (i % 4) * 1.4,
        d: 9.8 + ((i + 2) % 4) * 1.15,
        y: ground + 0.04,
        kind: 'ground',
        index: 2000 + i,
      });
    }
    const selected = [
      ...spreadPick(buildingItems, identitySystem.isTouch ? 11 : 18),
      ...spreadPick(propItems, identitySystem.isTouch ? 8 : 12),
      ...groundItems,
      {x:solar.impactPos.x,z:solar.impactPos.z,y:solar.impactPos.y+.04,w:18,d:18,kind:'ground',index:3333},
    ];
    selected.forEach((item, i) =>
      addCandidate(item.x, item.z, item.w, item.d, item.y, item.kind, item.index + i * 17),
    );
    // Keep at most one scorch field, avoiding stacked decal/smoke work if
    // another player earns the reward in the same match.
    clearSolarBurnAftermath();
    const emberPositions = new Float32Array(candidates.length * 3 * 3);
    const emberGeometry = new graphicsSystem.THREE.BufferGeometry();
    emberGeometry.setAttribute('position',new graphicsSystem.THREE.BufferAttribute(emberPositions,3));
    const embers = new graphicsSystem.THREE.Points(emberGeometry,
      new graphicsSystem.THREE.PointsMaterial({
        size:.30,color:0xffa147,map:smokeTex,transparent:true,opacity:0,
        blending:graphicsSystem.THREE.AdditiveBlending,depthWrite:false,toneMapped:false,
      }));
    embers.frustumCulled = false;
    embers.visible = false;
    root.add(embers);
    // Central radial splash plus distributed lava fountains; a single point
    // draw call, bounded by graphics/input tier, with deterministic motion.
    const T = graphicsSystem.THREE, count = identitySystem.isTouch || settingsSystem.playerSettings?.graphics === 'low' ? 320 : 720,
      positions = new Float32Array(count * 3), sizes = new Float32Array(count),
      heat = new Float32Array(count), droplets = [],
      random = i => { const n=Math.sin(seed*.013+i*78.233)*43758.5453; return n-Math.floor(n); };
    const fountains=candidates.filter(c=>c.pool);
    for (let i=0;i<count;i++) {
      const central = i < count*.35,
        candidate = fountains[i % Math.max(1,fountains.length)],
        origin = central ? solar.impactPos : (candidate||solar.impactPos),
        a=random(i*7+1)*Math.PI*2,
        speed=central ? 22+random(i*7+2)*52 : 3+random(i*7+2)*14;
      droplets.push({
        x:origin.x, y:origin.y+.45, z:origin.z,
        vx:Math.cos(a)*speed, vz:Math.sin(a)*speed,
        vy:central ? 25+random(i*7+3)*42 : 10+random(i*7+3)*25,
        delay:central ? random(i*7+4)*.20 : Math.hypot(origin.x-solar.impactPos.x,origin.z-solar.impactPos.z)/Math.max(1,solar.limit)*.55+random(i*7+4)*.85,
        life:1.6+random(i*7+5)*2.8,
        size:central ? 1.1+random(i*7+6)*2.9 : .55+random(i*7+6)*1.4,
      });
    }
    const lavaGeo = new T.BufferGeometry();
    lavaGeo.setAttribute('position',new T.BufferAttribute(positions,3));
    lavaGeo.setAttribute('size',new T.BufferAttribute(sizes,1));
    lavaGeo.setAttribute('heat',new T.BufferAttribute(heat,1));
    const lava = new T.Points(lavaGeo,new T.ShaderMaterial({
      vertexShader:`
        attribute float size; attribute float heat; varying float vHeat;
        void main(){vHeat=heat; vec4 mv=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mv; gl_PointSize=clamp(size*330./max(1.,-mv.z),0.,72.);}
      `,
      fragmentShader:`
        varying float vHeat;
        void main(){
          if(vHeat<=0.) discard;
          vec2 p=gl_PointCoord*2.-1.;
          float r=length(p*(.9+.16*sin(p.yx*7.))), a=1.-smoothstep(.50,1.,r);
          float core=1.-smoothstep(.05,.64,r);
          vec3 c=mix(vec3(1.,.05,.002),vec3(1.,.62,.04),clamp(vHeat,0.,1.));
          c=mix(c,vec3(1.,.99,.66),core*vHeat);
          gl_FragColor=vec4(c,a*vHeat);
        }`,
      transparent:true, depthWrite:false, blending:T.NormalBlending, toneMapped:false,
    }));
    lava.frustumCulled=false; lava.visible=false; root.add(lava);
    effectsSystem.addLiveTransient(root, 'solar-aftermath');
    const field = {
      root,candidates,embers,lava,droplets,magmaMat,blastAt:solar.blastAt,
      createdAt: performance.now(),
      seed,
    };
    effectsSystem.solarBurnFx.push(field);
    return field;
  }
  function igniteSolarCandidate(candidate, now) {
    if (!candidate || candidate.burnAt) return;
    candidate.burnAt = now;
    candidate.mark.visible = true;
    for (const sprite of candidate.smoke) {
      sprite.visible = true;
      sprite.userData = {
        startX: sprite.position.x,
        startY: sprite.position.y,
        startZ: sprite.position.z,
        phase: candidate.x * 0.17 + candidate.z * 0.11 + candidate.smoke.indexOf(sprite) * 1.7,
        lifetime: 22000 + (candidate.kind === 'building' ? 5000 : 0),
      };
    }
  }
  function updateSolarBurnProgress(solar, approach, now = performance.now(), force = false) {
    const field = solar?.burnField;
    if (!field) return;
    const sun = solar.sunRoot.position,
      radius = Math.max(1, solar.sunRoot.scale.x),
      heatReach = force
        ? 170
        : graphicsSystem.THREE.MathUtils.lerp(
            4,
            138,
            playerSystem.smoothstep01(Math.max(0, (approach - 0.1) / 0.9)),
          );
    for (const candidate of field.candidates) {
      if (candidate.burnAt) continue;
      const dx = candidate.x - sun.x,
        dy = candidate.y - sun.y,
        dz = candidate.z - sun.z,
        shellDistance = Math.max(0, Math.hypot(dx, dy, dz) - radius);
      if (force || shellDistance <= heatReach * candidate.heatFactor) igniteSolarCandidate(candidate, now);
    }
  }
  function updateSolarBurnAftermath(dt, now = performance.now()) {
    for (const field of effectsSystem.solarBurnFx) {
      const ageSec=(matchSystem.serverNow()-field.blastAt)*.001;
      amber(field,ageSec);
      if(ageSec>=28){clearSolarBurnAftermath();return;}
      field.magmaMat.uniforms.time.value=Math.max(0,ageSec);
      field.magmaMat.uniforms.strength.value=1-playerSystem.smoothstep01(Math.max(0,(ageSec-12)/12));
      const lava = field.lava;
      if (lava) {
        const seconds = (matchSystem.serverNow()-field.blastAt)*.001;
        lava.visible=seconds>=0 && seconds<5;
        if (lava.visible) {
          const {position,size,heat}=lava.geometry.attributes;
          for(let j=0;j<field.droplets.length;j++){
            const d=field.droplets[j], t=seconds-d.delay;
            // Stylized arcs of molten sun plasma, not a simulation of real physics.
            const y=d.y+d.vy*t-17*t*t;
            const blocked=(x,y,z)=>y<mapsSystem.terrainHeight(x,z)+.12||!!mapsSystem.worldBlockedAt?.(x,z,y-.06,.16,.12);
            const active=solarParticleVisible(d,t,blocked);
            position.setXYZ(j,d.x+d.vx*t,y,d.z+d.vz*t);
            size.setX(j,active ? d.size*(1-.35*t/d.life) : 0);
            heat.setX(j,active ? Math.max(.1,1-t/d.life) : 0);
          }
          position.needsUpdate=size.needsUpdate=heat.needsUpdate=true;
        }
      }
      const attr = field.embers?.geometry.attributes.position;
      let emberAlpha = 0, emberIndex = 0;
      for (const candidate of field.candidates || []) {
        // Short-lived rising embers occupy one draw call across the whole map.
        if (attr) {
          const age = candidate.burnAt ? Math.max(0,now-candidate.burnAt) : Infinity;
          const alive = age < 5700;
          emberAlpha = Math.max(emberAlpha,alive ? Math.min(1,age/300,1-age/5700) : 0);
          for (let i=0;i<3;i++) {
            const phase = candidate.x*.17+candidate.z*.12+i*2.399,
              lift = alive ? ((age/760+i*.65)%3.5) : -1000,
              angle = phase+age*.0004;
            attr.setXYZ(emberIndex++,candidate.x+(alive ? Math.cos(angle)*(.3+lift*.11) : 0),
              candidate.y+lift,candidate.z+(alive ? Math.sin(angle)*(.3+lift*.11) : 0));
          }
        }
        if (!candidate.burnAt) continue;
        if(candidate.pool)candidate.pool.visible=ageSec>=0&&ageSec<24;
        const shimmer=candidate.pool?.userData.glint;
        if(shimmer){
          shimmer.visible=candidate.pool.visible;
          shimmer.material.opacity=(.09+.05*Math.sin(ageSec*9+candidate.z))*field.magmaMat.uniforms.strength.value;
          shimmer.position.y=candidate.y+.25+.08*Math.sin(ageSec*5+candidate.x);
        }
        const age = Math.max(0, now - candidate.burnAt),
          grow = playerSystem.smoothstep01(Math.min(1, age / 520));
        // Fixed world-space conforming decals cannot be scaled about a central plane.
        candidate.mark.visible=grow>.03;
        for (let i = 0; i < candidate.smoke.length; i++) {
          const sprite = candidate.smoke[i],
            u = sprite.userData || {},
            life = Math.max(1, u.lifetime || 22000),
            lifeP = Math.min(1, age / life),
            fade = lifeP < 0.72 ? 1 : Math.max(0, 1 - (lifeP - 0.72) / 0.28),
            smokeGrow = playerSystem.smoothstep01(Math.min(1, age / 900));
          sprite.material.opacity = 0.47 * smokeGrow * fade;
          sprite.position.x =
            (u.startX || candidate.x) + Math.sin(now * 0.00105 + (u.phase || 0)) * (0.24 + i * 0.08);
          sprite.position.z =
            (u.startZ || candidate.z) + Math.cos(now * 0.00092 + (u.phase || 0)) * (0.22 + i * 0.07);
          sprite.position.y = (u.startY || candidate.y) + Math.min(9.0, age * 0.00042 * (1 + i * 0.08));
          if (lifeP >= 1) sprite.visible = false;
        }
      }
      if (attr) {
        attr.needsUpdate = true;
        field.embers.visible = emberAlpha > .002;
        field.embers.material.opacity = .82*emberAlpha;
      }
    }
  }
  function amber(field,t){
    const scene=graphicsSystem.scene;
    if(!scene)return;
    const skyHeat=scenerySystem?.modSkyRoot?.material?.uniforms?.solarAsh;
    if(t<0||t>=22||replaysSystem.replayPlayback){
      if(skyHeat)skyHeat.value=0;
      if(field.air&&scene.fog===field.air.fog){
        scene.fog=field.air.previous;
        if(scene.background===field.air.sky)scene.background=field.air.background;
      }
      field.air=null;return;
    }
    const T=graphicsSystem.THREE;
    if(!field.air||field.air.fog!==scene.fog){
      const previous=scene.fog,background=scene.background;
      field.air={previous,background,fog:new T.Fog(0xe19343,5,69),sky:new T.Color(0xfda64c),amber:new T.Color(0xe19343)};
      scene.fog=field.air.fog;scene.background=field.air.sky;
    }
    const {previous,background,fog,sky,amber}=field.air;
    const weight=playerSystem.smoothstep01(Math.max(0,(t-.32)/1.75))*(1-playerSystem.smoothstep01(Math.max(0,(t-6)/16)));
    if(skyHeat)skyHeat.value=weight;
    fog.near=(previous?.near??100)*(1-weight)+5*weight;
    fog.far=(previous?.far??360)*(1-weight)+69*weight;
    fog.color.copy(previous?.color||background||amber).lerp(amber,weight);
    sky.copy(background||amber).lerp(amber,weight);
  }
  function clearSolarBurnAftermath() {
    const pending = effectsSystem.solarBurnFx.splice(0);
    for (const f of pending) {
      amber(f,23);
      effectsSystem.removeLiveTransient(f.root);
      effectsSystem.disposeObject3D(f.root);
    }
  }

  function streakSound(f, cue, range, gain, options = {}) {
    if (!f || replaysSystem.replayPlayback || widgetsSystem?.tree?.hidden || settingsSystem?.masterMuted) return;
    const p = f.root.position;
    if ((f.type === 'devourer'||f.type==='nullifier') && rewardsSystem.killstreakTargeting?.devourerId === f.id)
      return soundSystem.playSoundCue?.(cue, gain, options);
    return soundSystem.playSpatialCue?.(cue, p.x, p.y, p.z, range, gain, options);
  }
  function devourerSound(f, phase) {
    streakSound(f,phase==='swallow'?'Devourer_Swallow':phase==='rise'?'Devourer_Emergence':'Devourer_Dive',
      phase==='rise'?85:65,.92,{priority:6});
    if(phase==='dive')streakSound(f,'Devourer_Rubble',32,.28,{priority:2});
  }
  function updateDevourerAudio(f, srv, active) {
    if (!active || !f.moving || replaysSystem.replayPlayback || widgetsSystem?.tree?.hidden || settingsSystem?.masterMuted) {
      if (f.motionSound) { f.motionSound.stop?.(); f.motionSound = null; }
      f.nextMotionSound = 0;
      return;
    }
    if (srv < (f.nextMotionSound || 0)) return;
    f.nextMotionSound = srv + 150;
    const above = !!f.attack, p=f.root.position;
    const mine=rewardsSystem.killstreakTargeting?.devourerId===f.id;
    const spatial=mine?{volume:1,pan:0,lowpassHz:19000}:soundSystem.spatialAudioParams?.(p.x,p.y,p.z,90);
    if(!spatial||spatial.volume<=.004){f.motionSound?.stop?.();f.motionSound=null;return;}
    const mix={volume:spatial.volume*(above?.45:.32),pan:spatial.pan,lowpassHz:Math.min(spatial.lowpassHz,above?4800:1500),playbackRate:above?1.35:.82};
    if(f.motionSound?.cancelled || (f.motionSound?.source===null&&f.motionSound?.started))f.motionSound=null;
    if(!f.motionSound)f.motionSound=soundSystem.playSoundCue?.('Devourer_Burrow_Loop',mix.volume,{...mix,loop:true,priority:4});
    f.motionSound?.updateMix?.(mix);
  }
  function stopKillstreakAudio(entry) {
    if (entry?.motionSound) { entry.motionSound.stop?.(); entry.motionSound = null; }
    for (const handle of entry?.audioHandles || []) {
      try {
        handle?.stop?.();
      } catch {}
    }
    if (entry) entry.audioHandles = [];
  }
  function applyEarthquakeAimPull(dt) {
    if (matchSystem.serverNow() >= rewardsSystem.earthquakeControlUntil || playerSystem.hp <= 0) return;
    const at = matchSystem.serverNow(),
      seed = rewardsSystem.earthquakeControlSeed || 1,
      strength = rewardsSystem.earthquakeControlStrength || 1,
      previous = earthquakeAimOffset(at - Math.max(0, dt) * 1000, seed, strength),
      current = earthquakeAimOffset(at, seed, strength);
    controllerSystem.applyPlayerAimDelta(current.yaw - previous.yaw, current.pitch - previous.pitch);
  }
  function drawKillstreakEnvironmentOverlay(c, w, h, now) {
    const localCapture = effectsSystem.killstreakFx.find(f=>f.type==='ufoAbduct' &&
      identitySystem.samePlayerId(f.targetId,identitySystem.clientId));
    if (localCapture && (!localCapture.result || localCapture.result==='captured')) {
      const nowAt=matchSystem.serverNow(), p=Math.max(0,Math.min(1,(nowAt-localCapture.start)/
        Math.max(1,localCapture.killAt-localCapture.start))),
        charge=playerSystem.smoothstep01((p-.79)/.21),
        post=Math.max(0,nowAt-(localCapture.resolvedAt||localCapture.killAt)),
        captured=playerSystem.hp<=0 && rewardsSystem.ufoLocalDeath,
        veil=captured ? (quietMotion()?.15:.9)*(1-playerSystem.smoothstep01((post-150)/650)) : .26*charge;
      if (veil>0.005) {
        c.fillStyle=`rgba(175,255,240,${Math.max(0,Math.min(.9,veil))})`;
        c.fillRect(0,0,w,h);
      }
    }
    const quake = activeEarthquakeVisual();
    if (quake) {
      const p = graphicsSystem.THREE.MathUtils.clamp(
          (matchSystem.serverNow() - quake.start) / Math.max(1, quake.end - quake.start),
          0,
          1,
        ),
        fade = Math.min(1, p / 0.07, Math.max(0, (1 - p) / 0.14));
      c.fillStyle = `rgba(137,109,79,${0.082 * fade})`;
      c.fillRect(0, 0, w, h);
    }
    const solar = activeSolarNukeVisual();
    if (!solar) {
      // The world fog is applied in scene space, behind the HUD.
      return;
    }
    const srv = matchSystem.serverNow(),
      pre = graphicsSystem.THREE.MathUtils.clamp(
        (srv - solar.start) / Math.max(1, solar.blastAt - solar.start),
        0,
        1,
      ),
      lightRamp = playerSystem.smoothstep01(Math.max(0, (pre - 0.1) / 0.9)),
      post = Math.max(0, srv - solar.blastAt),
      heat = solar.blasted
        ? Math.max(0, 1 - playerSystem.smoothstep01(post / Math.max(1, solar.end - solar.blastAt)))
        : 0.72 * lightRamp,
      veil = Math.min(0.30, heat * (solar.blasted?.24:.18));
    if (veil > 0.002) {
      c.fillStyle = `rgba(255,117,34,${veil})`;
      c.fillRect(0, 0, w, h);
    }
    if (heat > 0.01) {
      const g = c.createRadialGradient(
        w / 2,
        h / 2,
        Math.min(w, h) * 0.06,
        w / 2,
        h / 2,
        Math.max(w, h) * 0.76,
      );
      g.addColorStop(0, 'rgba(255,236,184,0)');
      g.addColorStop(1, `rgba(116,24,0,${0.12 * heat})`);
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    }
    if (solar.blasted) {
      const flash = (quietMotion()?0:.57) * Math.pow(Math.max(0, 1 - post / 430), 2);
      if (flash > .002) {
        c.fillStyle = `rgba(255,236,185,${flash})`;
        c.fillRect(0, 0, w, h);
      }
    } else {
      drawStreakMeter(c,w/2+62,Math.max(49,Math.min(87,h*.145-9)),'SOLAR NUKE',solar.blastAt-srv,null,124,'#ffb052');
    }
  }
  function addKillstreakVisual(entry) {
    effectsSystem.killstreakFx.push(entry);
    if (entry.root) effectsSystem.addLiveTransient(entry.root, 'killstreak');
    return entry;
  }
  // The same footprint shown in the targeting UI is rendered on the terrain.
  // Sample the top walkable surface, including raised platforms, so a marker
  // does not disappear into a hill or float over an entire uneven map.
  function asteroidWarningRing(x, z, radius, color, opacity) {
    const positions = [], indices = [], count = 64,
      width = Math.min(0.28, radius * 0.022);
    for (let i = 0; i <= count; i++) {
      const a = i / count * Math.PI * 2;
      for (const r of [radius, radius - width]) {
        const px = x + Math.cos(a) * r,
          pz = z + Math.sin(a) * r,
          y = mapsSystem.worldSupportHeight(px, pz, 1000, false, 0.05) + 0.12;
        positions.push(px, y, pz);
      }
      if (i < count) indices.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2);
    }
    const geo = new graphicsSystem.THREE.BufferGeometry();
    geo.setAttribute('position', new graphicsSystem.THREE.Float32BufferAttribute(positions,3));
    geo.setIndex(indices);
    const mat = new graphicsSystem.THREE.MeshBasicMaterial({
      color, transparent: true, opacity, depthWrite: false,
      side: graphicsSystem.THREE.DoubleSide,
    });
    return new graphicsSystem.THREE.Mesh(geo, mat);
  }
  function revealSupply(f,reward){
    const name=KILLSTREAK_SPECS[reward]?.name;
    if(!f||!name||f.reward===reward)return;
    f.reward=reward;
    const G=graphicsSystem.THREE,canvas=widgetsSystem.tree?.createElement?.('canvas')||globalThis.document?.createElement?.('canvas');
    if(!canvas)return;
    canvas.width=384;canvas.height=80;
    const c=canvas.getContext('2d');if(!c)return;
    c.fillStyle='rgba(9,18,15,.92)';c.fillRect(0,0,384,80);
    c.strokeStyle='#9af5b8';c.lineWidth=3;c.strokeRect(2,2,380,76);
    c.fillStyle='#9af5b8';c.textAlign='center';c.textBaseline='middle';c.font='bold 14px system-ui';c.fillText('SUPPLY DROP',192,19);
    c.fillStyle='#fff';c.font='bold 26px system-ui';c.fillText(name,192,48,365);
    const texture=new G.CanvasTexture(canvas);texture.colorSpace=G.SRGBColorSpace;
    const tag=new G.Sprite(new G.SpriteMaterial({map:texture,transparent:true,depthWrite:false,toneMapped:false}));
    tag.position.set(0,2.5,0);tag.scale.set(4.65,.97,1);tag.visible=false;
    f.root.add(tag);f.rewardTag=tag;
  }
  function buildResupplyVisual(m) {
    const G = graphicsSystem.THREE, root = new G.Group(),
      rings = new G.Group(), radius = Math.max(1, Number(m.radius) || SUPPLY_CLAIM_RADIUS);
    root.position.set(Number(m.x) || 0, Number(m.y) || 0, Number(m.z) || 0);
    root.add(rings);
    for (let i = 0; i < 2; i++) {
      const ring = new G.Mesh(
        new G.RingGeometry(0.91, 1, 48),
        new G.MeshBasicMaterial({
          color: i ? 0xb7ffe1 : 0x68dfa9,
          transparent: true, opacity: 0, side: G.DoubleSide, depthWrite: false, toneMapped: false,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.12 + i * 0.035;
      rings.add(ring);
    }
    const crate = new G.Group();
    const bodyMat = new G.MeshBasicMaterial({color: 0x31463b}),
      trimMat = new G.MeshBasicMaterial({color: 0x92f6b4}),
      darkMat = new G.MeshBasicMaterial({color: 0x182b23});
    const box = (w, h, d, x, y, z, mat) => {
      const mesh = new G.Mesh(new G.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, y, z);
      crate.add(mesh);
    };
    box(1.6, .68, 1.0, 0, .34, 0, bodyMat);
    box(1.67, .1, 1.07, 0, .72, 0, trimMat);
    box(.16, .76, 1.08, -.53, .4, 0, darkMat);
    box(.16, .76, 1.08, .53, .4, 0, darkMat);
    box(.45, .09, 1.09, 0, .53, 0, trimMat);
    box(.09, .20, 1.09, .18, .40, 0, trimMat);
    box(.23, .09, 1.09, .08, .31, 0, trimMat);
    box(.09, .09, 1.09, -.03, .17, 0, trimMat);
    root.add(crate);
    // Tall, non-blocking beacon and persistent boundary identify the claim area.
    const marker = new G.Group(),
      markMaterial = new G.MeshBasicMaterial({ color: 0xa4ffe1, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false });
    const question = (w,h,x,y)=>{const m=new G.Mesh(new G.BoxGeometry(w,h,.13),markMaterial);m.position.set(x,y,0);marker.add(m);};
    question(.62,.14,0,.38);question(.14,.34,.24,.17);
    question(.38,.14,.06,.01);question(.14,.16,-.06,-.12);question(.15,.15,-.06,-.39);
    marker.position.y = 3.1;
    root.add(marker);
    const beacon = new G.Mesh(new G.CylinderGeometry(.035, .17, 3.1, 12),
      new G.MeshBasicMaterial({color: 0x79efaa, transparent: true, opacity: .38, depthWrite: false, toneMapped: false}));
    beacon.position.y = 1.55;
    root.add(beacon);
    const craft = effectsSystem.makeUfoVisual();
    craft.scale.setScalar(.9);
    root.add(craft);
    craft.position.set(-28,22,20);
    const beam = new G.Mesh(new G.CylinderGeometry(.45,1.6,9,20,1,true),
      new G.MeshBasicMaterial({color:0x90ffc9,transparent:true,opacity:.25,side:G.DoubleSide,depthWrite:false}));
    beam.position.y=-4.5;craft.add(beam);beam.visible=false;
    const signal=new G.Mesh(new G.CylinderGeometry(.11,.14,.25,10),
       new G.MeshStandardMaterial({color:0x8df7b2,emissive:0x38d889,emissiveIntensity:1.6}));
    root.add(signal);
    return { root, rings, marker, markMaterial, radius, crate, beacon, craft, beam, signal };

  }
  // UFO pose is deterministic at a server/clip timestamp. Replay evaluates
  // the same visual rather than the generic sideways collapse.
  function buildUfoCapture(m, replayMuted = false) {
      const targetX = Number(m.x) || 0,
        targetY = Number(m.y) || 0,
        targetZ = Number(m.z) || 0,
        root = effectsSystem.makeUfoVisual(),
        beam = new graphicsSystem.THREE.Mesh(
          new graphicsSystem.THREE.CylinderGeometry(0.55, 2.55, 12.2, 28, 1, true),
          new graphicsSystem.THREE.MeshBasicMaterial({
            color: 0x8ef5ff,
            transparent: true,
            opacity: 0,
            side: graphicsSystem.THREE.DoubleSide,
            depthWrite: false,
            blending: graphicsSystem.THREE.AdditiveBlending,
          }),
        ),
        beamGlow = new graphicsSystem.THREE.Mesh(
          new graphicsSystem.THREE.CircleGeometry(2.25, 28),
          new graphicsSystem.THREE.MeshBasicMaterial({
            color: 0xb8fbff,
            transparent: true,
            opacity: 0,
            side: graphicsSystem.THREE.DoubleSide,
            depthWrite: false,
            blending: graphicsSystem.THREE.AdditiveBlending,
          }),
        );
      beam.position.y = -6.1;
      beamGlow.rotation.x = -Math.PI / 2;
      beamGlow.position.y = -12.05;
      beam.visible = beamGlow.visible = false;
      const G = graphicsSystem.THREE,
        aperture = new G.Mesh(new G.RingGeometry(.48, .91, 32),
          new G.MeshBasicMaterial({color:0xd2fff7, transparent:true, opacity:0, side:G.DoubleSide, depthWrite:false,
            blending:G.AdditiveBlending, toneMapped:false})),
        captureFlash = new G.Mesh(new G.SphereGeometry(1.35, 18, 12),
          new G.MeshBasicMaterial({color:0xb3fff5, transparent:true, opacity:0, depthWrite:false,
            blending:G.AdditiveBlending, toneMapped:false}));
      aperture.rotation.x = -Math.PI/2;
      aperture.position.y = -.32;
      captureFlash.position.y = -.75;
      root.add(beam, beamGlow, aperture, captureFlash);
      captureFlash.visible = false;
      const seed = effectsSystem.tracerHash(`${m.id || ''}:${m.targetId || ''}`),
        angle = (seed % 6283) / 1000,
        distance = 58 + (seed % 17),
        startPos = new graphicsSystem.THREE.Vector3(
          targetX + Math.cos(angle) * distance,
          targetY + 30 + (seed % 9),
          targetZ + Math.sin(angle) * distance,
        );
      root.position.copy(startPos);
      const beamAudio = replayMuted
        ? null
        : soundSystem.playSpatialCue('ksUfoBeam', targetX, targetY, targetZ, 105, 0.92, {
            priority: 7,
            maxDuration: 3.4,
          });
      return {
        type: 'ufoAbduct',
        root,
        beam,
        beamGlow, aperture, captureFlash,
        id: String(m.id || ''),
        audioHandles: beamAudio ? [beamAudio] : [],
        targetId: String(m.targetId || ''),
        targetX,
        targetY,
        targetZ,
        startPos,
        start: Number(m.startAt) || matchSystem.serverNow(),
        killAt: Number(m.killAt) || matchSystem.serverNow() + 3200,
        end: (Number(m.killAt) || matchSystem.serverNow() + 3200) + 1450,
      };
  }
  function updateUfoCapture(f, at) {
    const smooth = playerSystem.smoothstep01,
      total = Math.max(1, f.killAt-f.start),
      p = Math.max(0,Math.min(1,(at-f.start)/total)),
      approach = smooth(p/UFO.approach),
      lift = 11.2*smooth((p-.12)/.88),
      charge = smooth((p-.84)/.16),
      hoverY = f.targetY+UFO.lift,
      finishAt = f.resolvedAt || f.killAt,
      finished = at >= finishAt,
      post = Math.max(0, at-finishAt),
      depart = smooth(post/Math.max(1,f.end-finishAt));
    f.root.position.lerpVectors(f.startPos, new graphicsSystem.THREE.Vector3(f.targetX,hoverY,f.targetZ),approach);
    if (finished) {
      f.root.position.x += (f.startPos.x-f.targetX)*depart*1.3;
      f.root.position.z += (f.startPos.z-f.targetZ)*depart*1.3;
      f.root.position.y += 36*depart;
      f.root.scale.setScalar(1-.28*depart);
    }
    f.root.rotation.y = (at-f.start)*.0018;
    f.root.rotation.z = finished ? Math.sin(depart*Math.PI)*.13 : (1-approach)*Math.sin(p*Math.PI*3)*.12;
    const beam = smooth(p/.13) * (finished ? 1-smooth(post/230) : 1);
    f.beam.visible = f.beamGlow.visible = beam>.01;
    f.beam.material.opacity = beam*(.27+.12*Math.sin(at*.013)+.17*charge);
    f.beamGlow.material.opacity = beam*(.23+.08*Math.sin(at*.017));
    f.aperture.material.opacity = beam*(.6+.38*charge);
    f.aperture.scale.setScalar(1+.32*charge);
    const flash = finished && f.result==='captured' ? Math.sin(Math.PI*Math.min(1,post/360)) : 0;
    f.captureFlash.visible = flash>.01;
    f.captureFlash.material.opacity = (quietMotion()?0:.72)*flash;
    f.captureFlash.scale.setScalar(.7+1.2*flash);
    if (f.root.userData.underGlow) f.root.userData.underGlow.material.opacity = .3+.2*beam;
    f.lift = finished ? 0 : lift;
    return f.lift;
  }
  function resolveUfoVisual(f, phase, at) {
    f.result = phase==='ufoCaptured'?'captured':'cancelled';
    f.resolvedAt = at;
    f.end = at+1450;
    stopKillstreakAudio(f);
  }
  function replayUfoVisuals(events, at, previous) {
    const active = new Map();
    for (const event of events) {
      if (event.type !== 'ufoVisual' || event.at > at) continue;
      const key = String(event.id)+':'+String(event.targetId);
      if (event.phase==='ufoAbduct') {
        if (at > Number(event.killAt)+1450) continue;
        const f = previous.get(key) || buildUfoCapture(event, true);
        f.result=''; f.resolvedAt=0; f.end=f.killAt+1450;
        f.root.scale.setScalar(1);
        if (!f.root.parent) graphicsSystem.scene.add(f.root);
        updateUfoCapture(f,at);
        active.set(key,f);
      } else {
        const f = active.get(key);
        if (f) {
          f.result=event.phase==='ufoCaptured'?'captured':'cancelled';
          f.resolvedAt=event.at;
          f.end=event.at+1450;
          updateUfoCapture(f,at);
        }
      }
    }
    for (const [key,f] of [...active]) {
      if (at > f.end) { active.delete(key); graphicsSystem.scene?.remove(f.root); effectsSystem.disposeObject3D(f.root); }
    }
    for (const [key,f] of previous)
      if (!active.has(key) && f.root.parent) { graphicsSystem.scene?.remove(f.root); effectsSystem.disposeObject3D(f.root); }
    return active;
  }
  function clearReplayUfoVisuals(active) {
    for (const f of active?.values() || []) { graphicsSystem.scene?.remove(f.root); effectsSystem.disposeObject3D(f.root); }
  }
  let holdId='', lastHold=0;
  function nearbySupply() {
    const pos=movementSystem.position, now=matchSystem.serverNow();
    if(!pos || playerSystem.hp<=0 || rewardsSystem.killstreakStatus?.bonus)return null;
    return effectsSystem.killstreakFx.filter(f=>f.type==='resupply'&&!f.claimedLocally&&now>=f.landedAt&&now<f.end&&
      Math.hypot(pos.x-f.root.position.x,pos.z-f.root.position.z)<=f.radius&&Math.abs(pos.y-f.root.position.y)<=1.4)
      .sort((a,b)=>Math.hypot(pos.x-a.root.position.x,pos.z-a.root.position.z)-Math.hypot(pos.x-b.root.position.x,pos.z-b.root.position.z))[0]||null;
  }
  function updateSupplyHold(held, send) {
    const zone=held?nearbySupply():null, now=performance.now();
    if(holdId&&holdId!==zone?.id){
      send({t:'supplyInteract',id:holdId,held:false});
      const old=effectsSystem.killstreakFx.find(f=>f.type==='resupply'&&f.id===holdId);
      if(old)old.claimProgress=0;
      holdId='';
    }
    if(zone && (holdId!==zone.id || now-lastHold>=200)){
      holdId=zone.id;lastHold=now;send({t:'supplyInteract',id:holdId,held:true});
    }
  }
  function removeResupplyVisuals(predicate = () => true) {
    for (let i = effectsSystem.killstreakFx.length - 1; i >= 0; i--) {
      const f = effectsSystem.killstreakFx[i];
      if (f.type !== 'resupply' || !predicate(f)) continue;
      stopKillstreakAudio(f);
      effectsSystem.removeLiveTransient(f.root);
      effectsSystem.disposeObject3D(f.root);
      effectsSystem.killstreakFx.splice(i, 1);
    }
  }
  function restoreResupplyZones(zones) {
    // The welcome snapshot is the complete active supply state for this
    // player. Rebuild on the current scene; no duplicate markers or old claims.
    removeResupplyVisuals();
    for (const m of zones || [])
      if (m.kind === 'resupply' && Number(m.endsAt) > matchSystem.serverNow())
        handleKillstreakFx({ ...m, phase: 'start', quiet: true });
  }
  const shadowCasts=new Set();
  function shadowEvent(m){
    const G=graphicsSystem.THREE,srv=matchSystem.serverNow(),mine=m.ownerId===identitySystem.clientId;
    const notify=(title,sub)=>{if(!replaysSystem.replayPlayback&&!lifecycleSystem.shell.connecting)scoresSystem.queueAnnouncer(title,sub,1350,2);};
    if(m.phase==='clear'){
      if(rewardsSystem.veils.delete(m.target)&&m.target===identitySystem.clientId&&!quietAudio())
        soundSystem.playSoundCue('shadowRelease',.32,{priority:2});
      if(m.assist&&mine)notify('NULLIFIER ASSIST','ALLY ELIMINATION');
      return;
    }
    if(m.phase==='cast'||m.phase==='bloom'||m.phase==='restore'){

      if(m.phase!=='restore'){
        const key=m.id+':'+m.phase+':'+m.at;
        if(shadowCasts.has(key))return;
        shadowCasts.add(key);
        if(shadowCasts.size>64)shadowCasts.delete(shadowCasts.values().next().value);
      }
      const pulseAt=m.phase==='bloom'?effectsSystem.killstreakFx.find(v=>v.type==='shadowPulse'&&v.id===m.id&&v.castAt===m.castAt):null;
      if(pulseAt)pulseAt.localStatus=m.targets.includes(identitySystem.clientId);
      const status={...m,visibleAt:m.phase==='cast'?srv+CLOUD_BLOOM_MS:Math.max(srv,pulseAt?pulseAt.start+CLOUD_BLOOM_MS:0)};
      for(const id of m.targets){
        rewardsSystem.veils.set(id,status);
        if(id===identitySystem.clientId){
          combatSystem.clearFireInput();
          const held=combatSystem.combatAction?.kind;
          if(held&&!veilAllows(held))equipmentSystem.cancelEquipmentAction();
        }
        if(!effectsSystem.killstreakFx.some(v=>v.type==='veil'&&v.target===id))
          {
            const root=mist(G);root.visible=false;
            addKillstreakVisual({type:'veil',root,target:id});
          }
      }
      if(m.phase!=='cast')return;
      const root=shadowCloud(G,widgetsSystem.tree),floor=m.surfaceY??mapsSystem.worldSupportHeight(m.x,m.z,1000,false);
      root.position.set(m.x,floor,m.z);
      const heading=(mine?rewardsSystem.killstreakTargeting?.viewYaw:m.heading)??0;
      const pulse=addKillstreakVisual({type:'shadowPulse',id:m.id,castAt:m.at,root,start:srv,end:srv+1550,
        height:Math.max(3,m.y-floor-5),dx:(m.originX??m.x)-m.x+Math.cos(heading)*1.2,dz:(m.originZ??m.z)-m.z-Math.sin(heading)*1.2});
      rollCloud(pulse,srv,quietMotion());
      replaysSystem.recordReplayEvent({type:'shadow',x:m.x,y:root.position.y,z:m.z,at:m.at});
      pulse.mine=mine;
      pulse.localStatus=m.targets.includes(identitySystem.clientId);
      pulse.audioHandles=[];
      if(!quietAudio()){
        pulse.audioHandles.push(mine?soundSystem.playSoundCue('shadowCast',.68,{priority:3}):
          soundSystem.playSpatialCue('shadowCast',m.originX??m.x,m.y,m.originZ??m.z,72,.43,{priority:1}));
      }
      if(mine){const t=rewardsSystem.killstreakTargeting;if(t?.devourerId===m.id){t.next=m.next;}}
      return;
    }
    let f=effectsSystem.killstreakFx.find(v=>v.type==='nullifier'&&v.id===m.id);
    if(m.phase==='end'||m.phase==='destroyed'){
      if(f&&!f.finished){
        f.finished=true;stopKillstreakAudio(f);f.end=srv;f.destroyed=m.phase==='destroyed';
        f.exit=srv+(f.destroyed?650:950);
        if(!m.cancelled&&!quietAudio())streakSound(f,f.destroyed?'vehicleExplosion':'departure',95,f.destroyed?.62:.51,{playbackRate:f.destroyed?.9:.73});
        if(f.destroyed){f.health=0;f.root.visible=true;const t=rewardsSystem.killstreakTargeting;
          if(mine&&t?.devourerId===f.id&&!quietMotion()&&playerSystem.hp>0){
            t.breakUntil=srv+560;t.next=t.readyAt=t.breakUntil;
          }}
      }
      if(mine&&!rewardsSystem.killstreakTargeting?.breakUntil)rewardsSystem.receiveDevourer(m);
      return;
    }
    if(m.endsAt<=srv||f?.finished||(mine&&m.quiet))return;
    if(!f){
      const root=shadowCraft(G);root.position.set(m.x,m.y,m.z);
      f=addKillstreakVisual({type:'nullifier',root,id:m.id,start:m.startedAt,end:m.endsAt,exit:m.endsAt+950,
        dest:root.position.clone(),mine,heading:m.heading});
      if(m.phase==='start'){
        if(mine){
          if(feedbackSystem.announcerCurrent?.title==='NULLIFIER READY')feedbackSystem.announcerCurrent=null;
          feedbackSystem.announcerQueue=feedbackSystem.announcerQueue.filter(v=>v.title!=='NULLIFIER READY');
        }
        if(!mine)notify(rulesSystem.modeFriendly(m.ownerTeam)?'ALLIED NULLIFIER':'ENEMY NULLIFIER','SHADOW CLOUDS INBOUND');
        if(!quietAudio()){
          if(mine)soundSystem.radio?.('streak_ready',m.id);

        }
      }
    }
    f.health=m.health??f.health??N.health;
    f.dest.set(m.x,m.y,m.z);f.heading=m.heading;
    if(mine&&!m.quiet)rewardsSystem.receiveDevourer(m);
  }
  function shadowMotor(f,srv){
    const wear=clamp01(1-f.health/N.health),p=f.root.position;
    if(quietAudio()||srv>=f.end){stopKillstreakAudio(f);return;}
    if(srv<f.mixAt)return;
    f.mixAt=srv+110;
    const spatial=f.mine?{volume:1,pan:0,lowpassHz:19000}:soundSystem.spatialAudioParams?.(p.x,p.y,p.z,125);
    if(!spatial||spatial.volume<.005){stopKillstreakAudio(f);return;}
    const flutter=wear*wear*(.5+.5*Math.sin(srv*.023));
    const mix={...spatial,volume:spatial.volume*(.23+.55*(1-ramp((srv-f.start-N.arrival+950)/950))+.13*wear-.11*flutter),
      playbackRate:1-.24*wear-.14*flutter,lowpassHz:Math.min(spatial.lowpassHz||19000,19000-14000*wear)};
    if(f.motionSound?.cancelled)f.motionSound=null;
    if(!f.motionSound)f.motionSound=soundSystem.playSoundCue('ksShadowRotor',mix.volume,{...mix,loop:true,priority:3});
    f.motionSound?.updateMix?.(mix);
  }
  function shadowWear(f,srv,quiet){
    const loss=1-f.health/N.health;
    if(loss<=0)return;
    if(!f.smoke){
      f.smoke=shadowCloud(graphicsSystem.THREE,widgetsSystem.tree);
      f.root.add(f.smoke);
    }
    const burst=f.destroyed?ramp((srv-f.end)/650):0;
    f.smoke.children.forEach((s,i)=>{
      const u=quiet?i/13:(srv/1440+i/13)%1,a=i*2.4;
      s.visible=f.destroyed||i<Math.ceil(loss*9);
      s.position.set(Math.sin(a)*(.4+burst*5),.55+u*3+burst*Math.sin(a*3)*3,1+u*3+Math.cos(a)*burst*5);
      s.scale.setScalar(.65+loss*(1+u*2)+burst*5);
      s.material.opacity=(f.destroyed?.96:.75*loss)*(1-u*.85);
    });
  }
  function animateShadow(f,srv,dt){
    const root=f.root,quiet=quietMotion();
    if(f.type==='nullifier'){
      shadowMotor(f,srv);shadowWear(f,srv,quiet);
      if(f.destroyed){
        const t=rewardsSystem.killstreakTargeting;
        if(t?.devourerId===f.id&&t.breakUntil&&(srv>=t.breakUntil||playerSystem.hp<=0))rewardsSystem.finishDevourerControl();
        const u=ramp((srv-f.end)/650);
        root.scale.setScalar(Math.max(.001,1-u*u));
        root.rotation.z=quiet?0:u*.8;
        root.position.y=f.dest.y-(quiet?0:u*3);
        root.children[0].rotation.y+=quiet?0:dt*4*(1-u);
        return srv>=f.exit;
      }
      const elapsed=srv-f.start;
      const intro=1-ramp(elapsed/(N.arrival-1500)),out=ramp((srv-f.end)/950);
      if(srv>=f.end&&rewardsSystem.killstreakTargeting?.devourerId===f.id)rewardsSystem.finishDevourerControl();
      if(intro>0&&!quiet){
        root.position.copy(f.dest);
        root.position.x+=Math.sin(f.heading)*intro*26;
        root.position.z+=Math.cos(f.heading)*intro*26;
      }else root.position.lerp(f.dest,1-Math.exp(-dt*15));
      root.position.y=f.dest.y+(quiet?0:10*intro+18*out);
      root.scale.setScalar(Math.max(.001,ramp(elapsed/950)*(1-out)));
      root.rotation.y=f.heading;
      root.children[0].rotation.y=(srv-f.start)*(quiet?.001:.009);
      return srv>=f.exit;
    }
    if(f.type==='shadowPulse'){
      rollCloud(f,srv,quiet);
      if(!f.bloomed&&srv>=f.start+CLOUD_BLOOM_MS){
        f.bloomed=true;
        if(!quietAudio()&&srv-f.start<CLOUD_BLOOM_MS+400){
          const handle=f.mine?soundSystem.playSoundCue('shadowPuff',.44,{priority:2}):
            streakSound(f,'shadowPuff',48,f.localStatus?.24:.58,{priority:2});
          f.audioHandles.push(handle);
        }
      }
      return srv>=f.end;
    }
    const v=rewardsSystem.veils.get(f.target),r=actorsSystem.remotes.get(f.target);
    if(!v){if(r)r.veil=null;return true;}
    if(f.target===identitySystem.clientId&&!f.heard&&v.phase!=='restore'&&srv>=v.visibleAt){
      f.heard=true;
      if(v.phase!=='restore'&&srv-v.visibleAt<400&&!quietAudio())
        f.audioHandles=[soundSystem.playSoundCue('shadowVeil',.72,{priority:4})];
    }
    root.visible=srv>=v.visibleAt&&!!r&&r.hp>0;
    if(root.visible){
      r.veil=v;root.position.copy(r.group.position);root.rotation.y=srv*(quiet?.0004:.003);
      const wave=quiet?.42:.5+.5*Math.sin(srv*.013);
      root.children[0].material.color.setScalar(.012+.09*wave);
      root.children[0].material.opacity=.09+.09*wave;
      root.children[1].material.opacity=.08+.12*wave;
    }
    return false;
  }
  const starts=new Set();
  function handleKillstreakFx(m) {
    if(rewardsSystem.streakClocks)updateStreakClocks(rewardsSystem.streakClocks,m,identitySystem.clientId);
    const kind = normalizeKillstreak(m.kind);
    if (!kind) return;
    if(m.phase==='start'&&m.id&&kind!=='resupply'&&kind!=='devourer'){
      if(starts.has(m.id))return;
      starts.add(m.id);while(starts.size>128)starts.delete(starts.values().next().value);
    }
    if(kind==='nullifier'){shadowEvent(m);return;}
    if(kind==='devourer'){
      if(m.phase==='sense'){rewardsSystem.receiveDevourer?.(m);return;}
      let f=effectsSystem.killstreakFx.find(v=>v.type==='devourer'&&v.id===m.id);
      if(m.phase==='end'){
        if(rewardsSystem.killstreakTargeting?.devourerId===m.id)rewardsSystem.finishDevourerControl?.();
        if(f){if(f.attack)devourerSound(f,'dive');else streakSound(f,'Devourer_Rubble',35,.39);
          f.end=matchSystem.serverNow();stopKillstreakAudio(f);}
        return;
      }
      if(!f&&graphicsSystem.THREE&&graphicsSystem.scene){
        f=addKillstreakVisual({type:'devourer',id:m.id,...createDevourerVisual(graphicsSystem.THREE),end:m.endsAt});
        f.root.position.set(Number(m.x)||0,Number(m.y)||0,Number(m.z)||0);
        f.target=f.root.position.clone();f.heading=Number(m.heading)||0;f.root.rotation.y=f.heading;
      }
      if(f){
        f.end=Number(m.endsAt)||f.end;
        if(['start','move','swallow','emerge'].includes(m.phase)){f.target.set(Number(m.x)||0,Number(m.y)||0,Number(m.z)||0);f.heading=Number(m.heading)||0;}
        if(m.phase==='start'&&!f.activationPresented){
          f.activationPresented=true;
          if(!quietMotion())f.surfacePulse={at:matchSystem.serverNow(),...f.target,rise:true};
          if(!quietAudio()&&!m.quiet)streakSound(f,'Devourer_Rubble',46,.28,{playbackRate:.68});
          if(identitySystem.samePlayerId(m.ownerId,identitySystem.clientId))soundSystem.radio?.('dinner_is_served',m.id);
          else if(!rulesSystem.currentModeSpec().teamBased||!rulesSystem.modeFriendly(m.ownerTeam))soundSystem.radio?.('devourer_inbound',m.id);
          if(identitySystem.samePlayerId(m.ownerId,identitySystem.clientId)&&!replaysSystem.replayPlayback)
            feedbackSystem.showToast?.('DINNER IS SERVED',{duration:1800,priority:5,key:'devourer-'+m.id});
        }
        if(m.phase==='swallow' && f.swallow?.at !== m.at){
          if(!quietMotion())f.surfacePulse={at:matchSystem.serverNow(),...f.target,rise:false};
          f.swallow={at:m.at,victim:m.victim};devourerSound(f,'swallow');
          if(identitySystem.samePlayerId(m.ownerId,identitySystem.clientId))
            soundSystem.radio?.('next',m.id+':'+m.at);
        }
        if(m.phase==='move')f.moving=!!m.moving;
        if(m.phase==='emerge' && !!m.attack!==!!f.attack){
          devourerSound(f,m.attack?'rise':'dive');
          f.earthBurst={at:matchSystem.serverNow(),x:f.target.x,y:f.target.y,z:f.target.z,rise:!!m.attack};
        }
        if(['emerge','move','swallow'].includes(m.phase)){
          // During a manual emergence the underground model may have a stale
          // interpolated heading. Start the visible head at the authoritative angle.
          if(m.phase==='emerge'&&m.attack&&!f.attack){f.root.rotation.y=f.heading;f.root.position.copy(f.target);}
          f.attack=m.attack;
        }
        if(Number.isFinite(m.travelHeading))f.travelHeading=m.travelHeading;
      }
      if(identitySystem.samePlayerId(m.ownerId,identitySystem.clientId))rewardsSystem.receiveDevourer?.(m);
      return;
    }
    if (kind === 'resupply' && m.phase === 'end') {
      removeResupplyVisuals(f => f.id === String(m.id || ''));
      return;
    }
    if(kind==='resupply'&&m.phase==='landed'){
      const zone=effectsSystem.killstreakFx.find(f=>f.type==='resupply'&&f.id===String(m.id||''));
      if(zone&&!zone.landingSoundPlayed){
        zone.landingSoundPlayed=true;streakSound(zone,'crate_land',65,.82,{priority:5});
      }
      revealSupply(zone,m.reward);return;
    }
    if (kind === 'resupply' && m.phase === 'progress') {
      const zone=effectsSystem.killstreakFx.find(f=>f.type==='resupply'&&f.id===String(m.id||''));
      if(zone)zone.claimProgress=Math.max(0,Math.min(1,Number(m.progress)||0));
      return;
    }
    if (kind === 'resupply' && m.phase === 'claimed') {
      const zone=effectsSystem.killstreakFx.find(f=>f.type==='resupply'&&f.id===String(m.id||''));
      if(zone&&!zone.claimedLocally){
        streakSound(zone,'crate_pickup',28,.7,{priority:3});
        zone.claimedLocally=true;zone.end=Number(m.endsAt)||zone.end;
      }
      return;
    }
    if (kind === 'resupply' && m.phase === 'receipt') {
      const zone = effectsSystem.killstreakFx.find(f => f.type === 'resupply' && f.id === String(m.id || ''));
      if (zone) zone.claimedLocally = true;
      if (!replaysSystem.replayPlayback && KILLSTREAK_SPECS[m.reward]) {
        const name=KILLSTREAK_SPECS[m.reward].name;
        scoresSystem.queueAnnouncer('SUPPLY DROP CLAIMED', name+' READY', 2400, 9);
      }
      return;
    }
    const replayMuted = !!replaysSystem.replayPlayback||!!m.quiet,
      mine = identitySystem.samePlayerId(m.ownerId, identitySystem.clientId),
      enemy = !mine && (!rulesSystem.currentModeSpec().teamBased || !rulesSystem.modeFriendly(m.ownerTeam));
    if(m.phase==='end'&&!replayMuted&&starts.has(m.id)){
      if(starts.has('end:'+m.id))return;
      starts.add('end:'+m.id);
      if(kind==='earthquake')soundSystem.playSoundCue('Devourer_Rubble',.32,{playbackRate:.75});
      if(kind==='lightning')weather.end=Math.min(weather.end,matchSystem.serverNow()+850);
      if(kind==='asteroids')soundSystem.playSoundCue('Devourer_Rubble',.31);
    }
    if (m.phase === 'start') {
      if(kind==='lightning'){
        const t=matchSystem.serverNow(), start=Number(m.startedAt)||t, end=Number(m.endsAt)||start+7500;
        if(end<=t)return;
        if(weather.end<=t){
          weather.start=start;
          if(!quietAudio()&&!m.quiet&&t-start<1700)
            weather.intro=soundSystem.playSoundCue('thunder',.43,{fitDuration:Math.max(.8,2.5-(t-start)/1000),lowpassHz:1400,priority:3});
        }
        weather.end=Math.max(weather.end,end);
        soundSystem.stormUntil=weather.end;
      }
      if (!replayMuted&&kind==='asteroids')soundSystem.playSoundCue('ksAsteroidIncoming',.32,{playbackRate:.68});
      if (!replayMuted) {
        if(enemy&&!m.quiet)soundSystem.radio?.(({ufo:'enemy_ufo_inbound',asteroids:'incoming_asteroids',
          earthquake:'earthquake_detected',lightning:'incoming_lightning',solarnuke:'solar_strike_inbound'})[kind],m.id);
        if (enemy && kind !== 'resupply')
          scoresSystem.queueAnnouncer(
            `ENEMY ${KILLSTREAK_SPECS[kind]?.short || kind.toUpperCase()} INBOUND`,
            ({ufo:'GET UNDER COVER',lightning:'MOVE AWAY FROM STRUCTURES',asteroids:'LEAVE THE MARKED ZONE'})[kind]||'',
            kind==='ufo'?6300:kind==='asteroids'?4000:kind==='lightning'?2400:1500,
            5,
          );
      }
      if (kind === 'resupply') {
        if ((Number(m.endsAt) > 0 && Number(m.endsAt) <= matchSystem.serverNow())) return;
        const existing = effectsSystem.killstreakFx.find(f => f.type === 'resupply' && f.id === String(m.id || ''));
        if (existing) {
          if (m.claimedLocally === true) existing.claimedLocally = true;
          if(m.reward)revealSupply(existing,m.reward);
          return;
        }
        if (mine && !replayMuted && !m.quiet)
          scoresSystem.queueAnnouncer('SUPPLY UFO INBOUND', 'COLLECT THE MYSTERY CRATE', 2000, 6);
        if (!graphicsSystem.scene || !graphicsSystem.THREE) return;
        const zone=addKillstreakVisual({
          type: 'resupply', id: String(m.id || ''), ...buildResupplyVisual(m),
          claimedLocally: m.claimedLocally === true,
          dropPlayed:!!m.quiet&&matchSystem.serverNow()>=m.landedAt-1400,
          inboundSoundPlayed:!!m.quiet&&matchSystem.serverNow()>=m.landedAt-3100,
          departed:!!m.quiet&&matchSystem.serverNow()>=m.landedAt,
          landingSoundPlayed: !!m.quiet && Number(m.landedAt)<=matchSystem.serverNow(),
          start: Number(m.startedAt) || matchSystem.serverNow(),
          beaconFrom:m.beaconFrom,beaconAt:Number(m.beaconAt)||Number(m.startedAt)||matchSystem.serverNow(),
          landedAt: Number(m.landedAt) || (Number(m.startedAt) || matchSystem.serverNow()) + SUPPLY_FLIGHT_MS,
          end: Number(m.endsAt) || matchSystem.serverNow() + 32000,
        });
        if(m.reward)revealSupply(zone,m.reward);
        if(!m.quiet&&mine)soundSystem.radio?.('supply_drop_inbound',m.id);
      } else if (kind === 'ufo') {
        if (!replayMuted)
          soundSystem.playSoundCue('ksUfoInbound', 0.72, {
            priority: 7,
          });
        for (let i = 0; i < 3; i++) {
          const root = effectsSystem.makeUfoVisual();
          root.scale.setScalar(0.74 + i * 0.07);
          const T=graphicsSystem.THREE,search=new T.Mesh(new T.ConeGeometry(8,36,12,1,true),
            new T.MeshBasicMaterial({color:0x9cffe7,transparent:true,opacity:.09,depthWrite:false,side:T.DoubleSide}));
          search.position.y=-18;root.add(search);
          addKillstreakVisual({
            type: 'ufoFlyby',search,
            root,
            start: Number(m.startedAt) || matchSystem.serverNow(),
            end: (Number(m.startedAt) || matchSystem.serverNow()) + 7000 + i * 130,
            index: i,
          });
        }
      } else if (kind === 'asteroids') {
        const radius = Number(m.radius) || KILLSTREAK_SPECS.asteroids.targetRadius,
          root = asteroidWarningRing(Number(m.x) || 0, Number(m.z) || 0, radius,
            enemy ? 0xff6241 : 0xffcc75, 0.82);
        addKillstreakVisual({
          type: 'asteroidZone',start:Number(m.startedAt)||matchSystem.serverNow(),
          root,
          id: String(m.id || ''),
          x: Number(m.x) || 0,
          z: Number(m.z) || 0,
          radius,
          enemy,
          end: Number(m.endsAt) || matchSystem.serverNow() + 3100,
        });
      } else if (kind === 'earthquake') {
        const fx = buildEarthquakeVisual(m),
          rumble = replayMuted
            ? null
            : soundSystem.playSoundCue('ksEarthquakeRumble', 0.16, {
                loop: true,
                priority: 7,
              });
        addKillstreakVisual({
          type: 'earthquake',
          id: String(m.id || ''),
          ...fx,
          affectsLocal: enemy,
          audioHandles: rumble ? [rumble] : [],
          start: Number(m.startedAt) || matchSystem.serverNow(),
          end: Number(m.endsAt) || matchSystem.serverNow() + 7500,
        });
      } else if (kind === 'solarnuke') {
        if (effectsSystem.killstreakFx.some((f) => f.type === 'solarnuke' && f.id === String(m.id || ''))) return;
        const fx = buildSolarNukeVisual(m),
          charge = replayMuted
            ? null
            : soundSystem.playSoundCue('ksSolarCharge', 0.82, {
                priority: 8,
                fitDuration: SOLAR_PRESENTATION_MS/1000,
                maxDuration: SOLAR_PRESENTATION_MS/1000+.2,
              }),
          entry = addKillstreakVisual({
            type: 'solarnuke',
            id: String(m.id || ''),
            ...fx,
            audioHandles: replayMuted?[]:[charge,weather.end<=matchSystem.serverNow()&&soundSystem.playSoundCue('thunder',.48,{fitDuration:7.45,priority:3})].filter(Boolean),
            start: Number(m.startedAt) || matchSystem.serverNow(),
            blastAt: Number(m.blastAt) || matchSystem.serverNow() + SOLAR_PRESENTATION_MS,
            end: Number(m.endsAt) || matchSystem.serverNow() + SOLAR_PRESENTATION_MS + SOLAR_AFTERGLOW_MS,
            blasted: false,
          });
        entry.burnField = prepareSolarBurnField(entry, m);
      }
      return;
    }
    if (m.phase === 'end' && (kind === 'earthquake' || kind === 'solarnuke')) {
      const endId = String(m.id || '');
      for (let i = effectsSystem.killstreakFx.length - 1; i >= 0; i--) {
        const f = effectsSystem.killstreakFx[i];
        if (f.type !== kind || (endId && String(f.id || '') !== endId)) continue;
        stopKillstreakAudio(f);
        effectsSystem.removeLiveTransient(f.root);
        effectsSystem.disposeObject3D(f.root);
        effectsSystem.killstreakFx.splice(i, 1);
      }
      if (kind === 'solarnuke') {
        if (!effectsSystem.killstreakFx.some((f) => f.type === 'solarnuke')) restoreSolarEnvironment();
      } else {
        rewardsSystem.earthquakeControlUntil = 0;
        rewardsSystem.earthquakeControlSeed = 0;
        rewardsSystem.earthquakeControlStrength = 0;
      }
      return;
    }
    if(kind==='ufo'&&(m.phase==='damage'||m.phase==='destroyed')){
      for(const f of effectsSystem.killstreakFx)if(f.type==='ufoAbduct'&&f.id===m.id&&!f.result)
        f.aperture.material.color.setHex(m.health<=UFO.health/3?0xff7059:0xffca68);
      return;
    }
    if (m.phase === 'ufoAbduct') {
      if (effectsSystem.killstreakFx.some(f=>f.type==='ufoAbduct' && f.id===String(m.id||'') && f.targetId===String(m.targetId||''))) return;
      if (!replayMuted) replaysSystem.recordReplayEvent({ ...m, type:'ufoVisual', at:Number(m.startAt)||matchSystem.serverNow() });
      addKillstreakVisual(buildUfoCapture(m, replayMuted));
      if(!replayMuted&&identitySystem.samePlayerId(m.targetId,identitySystem.clientId)){
          const intro=soundSystem.playSoundCue('abduction',.43);
          const alien=soundSystem.playSoundCue('alien',.96,{priority:7});
          effectsSystem.killstreakFx.find(f=>f.type==='ufoAbduct'&&f.id===String(m.id)&&f.targetId===String(m.targetId))?.audioHandles.push(intro,alien);
        }
      return;
    }
    if (m.phase === 'ufoCaptured' || m.phase === 'ufoCancelled') {
      const at=Number(m.at)||matchSystem.serverNow();
      if (!replayMuted) replaysSystem.recordReplayEvent({ ...m, type:'ufoVisual', at });
      const effect = effectsSystem.killstreakFx.find(f=>f.type==='ufoAbduct' && f.id===String(m.id||'') && f.targetId===String(m.targetId||''));
      if(effect&&!effect.result){
        resolveUfoVisual(effect,m.phase,at);
        if(!replayMuted&&effect.result==='captured'&&identitySystem.samePlayerId(effect.targetId,identitySystem.clientId))
          soundSystem.playSoundCue('chuckle',.78);
        if(m.destroyed){
          effect.end=at+600;
          effect.aperture.material.color.setHex(0xff7059);
          if(!replayMuted)streakSound(effect,'shadowPuff',95,.46);
        }else if(!replayMuted)streakSound(effect,'departure',95,m.phase==='ufoCaptured'?.64:.34);
      }
      return;
    }
    if (m.phase === 'asteroidIncoming') {
      const visual=buildAsteroidReplayVisual(m);
      if (!replayMuted)
        soundSystem.playSpatialCue(
          'ksAsteroidIncoming',
          Number(m.x) || 0,
          (Number(m.y) || 0) + 18,
          Number(m.z) || 0,
          125,
          m.impactIndex%3===0?.58:.21,
          {
            priority: 6,
            maxDuration: 1.45,
          },
        );
      addKillstreakVisual(visual);
      return;
    }
    if (m.phase === 'asteroidImpact') {
      for (let i = effectsSystem.killstreakFx.length - 1; i >= 0; i--) {
        const f = effectsSystem.killstreakFx[i];
        if (f.type === 'asteroid' && f.id === String(m.id || '') &&
            f.index === m.impactIndex) {
          effectsSystem.removeLiveTransient(f.root);
          effectsSystem.disposeObject3D(f.root);
          effectsSystem.killstreakFx.splice(i, 1);
          break;
        }
      }
      if (!replayMuted) {
        effectsSystem.applyExplosionFeedback('rpg', m);
        soundSystem.playSpatialCue(
          'ksAsteroidImpact',
          Number(m.x) || 0,
          Number(m.y) || 0,
          Number(m.z) || 0,
          150,
          m.impactIndex%3===0?.85:.52,
          {
            playbackRate:.91+.055*((m.impactIndex||0)%4),priority: 9,
          },
        );
      }
      spawnDetonationFx('rpg', m);
      return;
    }
    if (m.phase === 'lightningStrike') {
      const stamp=Number(m.at)||matchSystem.serverNow(), key='bolt:'+m.id+':'+stamp;
      if(starts.has(key)||matchSystem.serverNow()-stamp>1400)return;
      starts.add(key);
      if(weather.end<=stamp){weather.start=stamp-2500;weather.end=stamp+2200;}
      const listener=graphicsSystem.camera?.position;
      const distance=listener?Math.hypot(listener.x-m.x,listener.y-m.y,listener.z-m.z):40;
      const fx = buildLightningVisual(m),
        now = performance.now();
      addKillstreakVisual({
        type: 'lightning',strike:{x:m.x,y:m.y,z:m.z},distance,
        audibleAt:quietAudio()?0:now+Math.max(32,Math.min(720,distance*1000/343)),
        ...fx,
        start: now,
        boltEnd: now + 430,
        electricEnd: now + 1050,
        smokeEnd: now + 8200,
        end: now + 12000,
      });
      if (!replayMuted && !quietMotion())
        effectsSystem.applyExplosionFeedback('flash', {
          ...m,
          radius: Number(m.radius) || 6.6,
        });
      return;
    }
    if (m.phase === 'solarBlast') {
      const fx =
        effectsSystem.killstreakFx.find(
          (f) => f.type === 'solarnuke' && String(f.id || '') === String(m.id || ''),
        );
      if (!fx || fx.blastEventReceived) return;
      if (fx) {
        fx.blastEventReceived = true;
        fx.blasted = true;
        fx.sunRoot.position.copy(fx.endPos);
        fx.blastLocalAt = performance.now();
        // Live roots are automatically hidden during replay, so it is safe to
        // commit their aftermath now even if the effect expires before exit.
        updateSolarBurnProgress(fx, 1, performance.now(), true);
        stopKillstreakAudio(fx);
      }
      if (!replayMuted) {
        feedbackSystem.blastFeedbackPower = Math.max(feedbackSystem.blastFeedbackPower || 0, .34);
        feedbackSystem.blastFeedbackUntil = Math.max(
          feedbackSystem.blastFeedbackUntil,
          performance.now() + 540,
        );
        feedbackSystem.blastFeedbackSeed = performance.now() * 0.001;
        soundSystem.timedLoop?.('lava_loop',4000,.68);
        soundSystem.playSoundCue('ksSolarBlast', 1, {
          priority: 10,
        });
      }
      return;
    }
  }
  function asteroidPlasmaTexture(T){
    const n=32,data=new Uint8Array(n*n*4);
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const r=Math.hypot((x+.5)/n*2-1,(y+.5)/n*2-1),i=(x+y*n)*4;
      data[i]=255;data[i+1]=255;data[i+2]=255;data[i+3]=Math.round(255*Math.exp(-4.8*r*r)*Math.max(0,1-r*r));
    }
    const tex=new T.DataTexture(data,n,n);tex.needsUpdate=true;return tex;
  }
  function poseAsteroidFlight(f,p){
    const q=.15*p+.85*p*p*p;
    f.flight.position.set(f.x+32*(1-q),f.y+145*(1-q),f.z-24*(1-q));
    f.flight.children[2].scale.y=.54+1.25*q;
    f.flight.scale.setScalar(.25+1.25*Math.pow(p,1.2));
  }
  function buildAsteroidReplayVisual(m) {
      const root = new graphicsSystem.THREE.Group(),
        flight = new graphicsSystem.THREE.Group(),
        // Match the falling sun's visual language: white-hot core, soft plasma,
        // and orange wake rather than a rotating textured rock.
        T=graphicsSystem.THREE,
        head=new T.Sprite(new T.SpriteMaterial({map:asteroidPlasmaTexture(T),color:0xffedcf,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false})),
        glow=new T.Sprite(new T.SpriteMaterial({map:head.material.map,color:0xff6d1f,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.85,toneMapped:false})),
        tail=new T.Group();
      head.scale.set(5,5,1);glow.scale.set(9,9,1);
      const wake=new T.ShaderMaterial({uniforms:{},vertexShader:`varying vec2 uvp;void main(){uvp=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`varying vec2 uvp;void main(){float t=uvp.y;float w=max(.05,1.-t);float a=exp(-5.*pow(abs(uvp.x*2.-1.)/w,2.))*pow(1.-t,1.4);gl_FragColor=vec4(mix(vec3(1.,.17,.01),vec3(1.,.97,.78),a),a*.82);}`,
        transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false});
      for(let i=0;i<3;i++){const plume=new T.Mesh(new T.PlaneGeometry(4.3,19),wake);plume.rotation.y=i*Math.PI/3;plume.position.y=9;tail.add(plume);}
      tail.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(32,145,-24).normalize());
      flight.add(head,glow,tail);

      const x = Number(m.x) || 0, y = Number(m.y) || 0, z = Number(m.z) || 0,
        ring = asteroidWarningRing(x, z, Number(m.radius) || KILLSTREAK_SPECS.asteroids.impactRadius, 0xff8b54, 0.86),
        start = Number(m.warnAt) || matchSystem.serverNow(),
        impactAt = Number(m.impactAt) || start + 3200;
      flight.position.set(x + 32, y + 145, z - 24);
      root.add(flight, ring);
    return {type:'asteroid',root,flight,ring,id:String(m.id||''),index:m.impactIndex,x,y,z,start,impactAt,end:impactAt+180};
  }
  // Replay effects have their own scene roots and use only recorded clip time;
  // they never modify live streak state, audio handles, or map destruction.
  function createReplayStreak(c) {
    if(!c || !graphicsSystem.THREE || !graphicsSystem.scene || c.kind==='ufo')return null;
    let f;
    if(c.kind==='devourer'){f={type:'devourer',...createDevourerVisual(graphicsSystem.THREE)};f.root.position.set(c.x,c.y,c.z);f.root.rotation.y=Number(c.heading)||0;}
    else if(c.kind==='asteroids')f=buildAsteroidReplayVisual({...c,impactAt:c.impact,warnAt:c.warnAt});
    else if(c.kind==='lightning')f={type:'lightning',...buildLightningVisual(c)};
    else if(c.kind==='solarnuke')f={type:'solarnuke',...buildSolarNukeVisual(c,true)};
    else return null;
    graphicsSystem.scene.add(f.root);
    return f;
  }
  function updateReplayStreak(f,c,at) {
    if(!f)return;
    const math=graphicsSystem.THREE.MathUtils,post=Math.max(0,at-c.impact);
    if(f.type==='devourer'){
      const attack={...(c.attack||{}),startedAt:Math.min(c.attack?.startedAt??c.impact-950,c.impact-500),
        impactAt:Math.min(c.attack?.impactAt??c.impact-450,c.impact-300),endsAt:c.impact+2400};
      poseDevourer(f,at,{at:c.impact,victim:c.victim},attack,(x,z)=>mapsSystem.terrainHeight(x,z),true);
    }
    else if(f.type==='asteroid'){
      const p=math.clamp((at-f.start)/Math.max(1,c.impact-f.start),0,1);
      f.root.visible=at>=f.start && at<c.impact;
      poseAsteroidFlight(f,p);
      f.ring.material.opacity=.65;
    }else if(f.type==='lightning'){
      f.root.visible=at>=c.impact;
      f.boltGroup.visible=post<600;
      f.structureGroup.visible=post<1500;
      for(const mat of f.boltMaterials)mat.opacity=(quietMotion()?.46:1)*Math.max(0,1-post/600);
      for(const mat of f.structureMaterials)mat.opacity=.8*Math.max(0,1-post/1500);
      if(f.flash)f.flash.material.opacity=(quietMotion()?0:.28)*Math.max(0,1-post/600);
      for(const sprite of f.smokeSprites)sprite.material.opacity=.30*Math.max(0,1-post/2100);
    }else if(f.type==='solarnuke'){
      const start=c.startedAt||c.impact-SOLAR_PRESENTATION_MS,pre=math.clamp((at-start)/Math.max(1,c.impact-start),0,1),approach=pre*pre;
      f.sunRoot.visible=at<c.impact+160;
      if(at<c.impact){
        const v=solarVisualApproach(f.limit,pre,f.impactPos.y);f.sunRoot.position.set(...v.position);f.sunRoot.scale.setScalar(v.radius);f.tail.visible=true;f.tail.scale.y=.60+1.65*pre**5;
        f.core.material.uniforms.time.value=at*.001;f.core.material.uniforms.charge.value=pre;f.tail.children[0].material.uniforms.time.value=at*.001;
        f.halo.material.uniforms.time.value=at*.001;f.halo.material.uniforms.strength.value=.45+.5*pre;
      }else{
        const wave=math.clamp(post/2100,0,1),bloom=math.clamp(post/1900,0,1);
        erupt(f,post);f.tail.visible=false;f.sunRoot.scale.setScalar(Math.max(.05,f.impactRadius*(1-math.clamp(post/160,0,1))));
        f.sunRoot.position.copy(f.impactPos);f.sunRoot.position.y+=f.sunRoot.scale.x;
        f.bloom.visible=post<1900;f.bloom.scale.set(f.impactRadius*(.65+2.8*bloom),f.impactRadius*(.48+1.3*bloom),f.impactRadius*(.65+2.8*bloom));
        f.bloom.position.y=f.impactPos.y+f.bloom.scale.y*.65;f.bloom.material.uniforms.time.value=post*.001;f.bloom.material.uniforms.opacity.value=Math.pow(1-bloom,1.3)*.92;
        f.shell.visible=post<2100;f.shell.scale.setScalar(math.lerp(12,f.limit*2.1,wave));f.shell.material.uniforms.opacity.value=.63*(1-wave)**2;
        f.ring.visible=false;f.ring.scale.setScalar(math.lerp(5,f.limit*1.55,wave));f.ring.material.uniforms.opacity.value=.82*(1-wave);
      }
    }
  }
  function clearReplayStreak(f){if(f?.root){graphicsSystem.scene?.remove(f.root);effectsSystem.disposeObject3D(f.root);}}
  function updateKillstreakFx(dt) {
    const srv = matchSystem.serverNow(),
      now = performance.now();
    weather.glow=0;weather.source=null;
    if(srv>=weather.end)weather.end=0;
    rewardsSystem.ufoLocalLift = 0;
    for (let i = effectsSystem.killstreakFx.length - 1; i >= 0; i--) {
      const f = effectsSystem.killstreakFx[i];
      let expired = false;
      if(f.type==='nullifier'||f.type==='veil'||f.type==='shadowPulse')expired=animateShadow(f,srv,dt);
      else if(f.type==='devourer'){
        f.root.position.lerp(f.target,Math.min(1,dt*12));
        const desired=f.heading;
        const delta=Math.atan2(Math.sin(desired-f.root.rotation.y),Math.cos(desired-f.root.rotation.y));
        f.root.rotation.y+=delta*Math.min(1,dt*12);
        const active=srv<f.end;
        poseDevourer(f,srv,f.swallow,f.attack,(x,z)=>mapsSystem.terrainHeight(x,z),active);
        updateDevourerAudio(f,srv,active);
        if(active&&rewardsSystem.killstreakTargeting?.devourerId===f.id&&f.end-srv<3200&&!f.lastBreath){
          f.lastBreath=true;streakSound(f,'Devourer_Breath',36,.55,{playbackRate:.69});
        }
        if(active&&f.attack&&!f.moving&&srv>(f.nextBreath||0)){
          f.nextBreath=srv+5700;streakSound(f,'Devourer_Breath',38,.42,{priority:2});
        }
        expired=!active&&f.trail.length===0;
        if(!active&&rewardsSystem.killstreakTargeting?.devourerId===f.id)rewardsSystem.finishDevourerControl?.();
      } else if (f.type === 'resupply') {
        const age = Math.max(0, srv - f.start), fade = Math.min(1, Math.max(0, (f.end - srv) / 750));
        f.rings.children.forEach((ring, i) => {
          const q = i ? quietMotion()?.55:srv>=f.landedAt?((srv-f.landedAt)%1450)/1450:(age % 1450) / 1450 : Math.min(1, age / 350);
          ring.scale.setScalar(Math.max(0.2, f.radius * playerSystem.smoothstep01(q)));
          ring.material.opacity = fade * (i ? .62 * (1 - q) : .48);
        });
        f.marker.position.y = 3.1 + .2 * Math.sin(age * .003);
        f.marker.rotation.y = now * 0.0018;
        f.markMaterial.opacity = .9 * fade;
        const touchdown=clamp01((srv-f.landedAt)/380);
        const beaconBeat=quietMotion()?0:Math.max(0,1-Math.abs(f.landedAt-srv-960)/205,1-Math.abs(f.landedAt-srv-420)/205);
        f.beacon.material.opacity = (.33+.35*beaconBeat)*fade;
        const dropStart=f.landedAt-1400, landed=srv>=f.landedAt;
        const approach=Math.max(0,Math.min(1,(srv-f.beaconAt)/Math.max(1,dropStart-f.beaconAt))), flight=playerSystem.smoothstep01(approach);
        const depart=playerSystem.smoothstep01(Math.max(0,Math.min(1,(srv-f.landedAt)/1350)));
        if(srv>=dropStart&&!landed&&!f.dropPlayed){f.dropPlayed=true;streakSound(f,'supply_drop',55,.7);}
        const dropping=Math.max(0,Math.min(1,(srv-dropStart)/1400));
        if(srv>=dropStart-1700 && srv<dropStart && !f.inboundSoundPlayed){
          f.inboundSoundPlayed=true;streakSound(f,'supply_arrival',85,.8,{priority:5,fitDuration:Math.max(.2,(f.landedAt-srv)/1000)});
        }
        if(landed&&!f.departed){f.departed=true;if(depart<.45)streakSound(f,'departure',55,.34,{playbackRate:1.28});}
        f.craft.visible=srv>=f.beaconAt&&depart<1;
        const since=Math.max(0,Math.min(1,(srv-f.start)/Math.max(1,f.beaconAt-f.start)));
        const from=f.beaconFrom;
        f.signal.visible=!landed&&!!from;
        if(from)f.signal.position.set((from.x-f.root.position.x)*(1-since),(from.y-f.root.position.y)*(1-since)+.12*since+Math.sin(Math.PI*since)*2.2,(from.z-f.root.position.z)*(1-since));
        f.signal.rotation.x=since<1?since*12:0;
        f.craft.position.set(-28*(1-flight)+30*depart,10+12*(1-flight)+24*depart,20*(1-flight)-25*depart);
        f.craft.rotation.y=age*.001;
        if(f.beam.material.color)f.beam.material.color.setHex(0x74ffca);
        f.beam.visible=srv>=dropStart && !landed;
        f.crate.visible=srv>=dropStart&&!f.claimedLocally;
        f.beam.scale.x=f.beam.scale.z=1-.65*ramp(dropping);
        f.craft.rotation.z=quietMotion()?0:.24*Math.sin(depart*Math.PI);
        f.crate.position.y=8*(1-dropping*dropping)+(quietMotion()?0:.32*Math.sin(touchdown*Math.PI)*(1-touchdown));
        f.rings.visible=f.beacon.visible=!f.claimedLocally&&srv>=f.beaconAt;
        f.marker.visible=!f.claimedLocally&&srv>=f.beaconAt&&!f.reward;
        if(f.rewardTag)f.rewardTag.visible=landed&&!f.claimedLocally;

        expired = srv >= f.end;
      } else if (f.type === 'ufoFlyby') {
        const duration = Math.max(1, f.end - f.start),
          p = Math.max(0, Math.min(1, (srv - f.start) / duration)),
          limit = minimapSystem.minimapWorldLimit() + 42,
          dir = f.index % 2 ? -1 : 1,
          curve = Math.sin(Math.PI * p);
        f.root.position.set(
          dir * (-limit + 2 * limit * p),
          31 + f.index * 3 - curve * 5,
          (-0.72 + f.index * 0.72) * minimapSystem.minimapWorldLimit(),
        );
        f.root.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
        const lock=ramp((p-.18-.065*f.index)/.19),exit=ramp((1-p)/.14);
        f.search.visible=lock*exit>.01;
        f.search.scale.x=f.search.scale.z=1.35-.91*ramp((p-.44)/.44);
        f.search.position.x=quietMotion()?0:Math.sin(p*13+f.index)*6*(1-ramp((p-.45)/.42));f.search.rotation.z=f.search.position.x/18;
        f.search.material.opacity=(.068+.088*p)*lock*exit;
        if(f.index===0&&p>.54&&!f.exitPlayed){f.exitPlayed=true;streakSound(f,'ksUfoBeam',160,.32,{playbackRate:.75,maxDuration:2.9});}
        f.root.rotation.z = quietMotion()?0:dir*(.18*(1-lock)-.28*(1-exit));
        expired = srv > f.end;
      } else if (f.type === 'ufoAbduct') {
        const lift=updateUfoCapture(f,srv);
        if (identitySystem.samePlayerId(f.targetId,identitySystem.clientId)) {
          if (playerSystem.hp>0 && !f.result)
            rewardsSystem.ufoLocalLift=Math.max(rewardsSystem.ufoLocalLift,lift);
          else if (playerSystem.hp<=0 && rewardsSystem.ufoLocalDeath) {
            const fade=1-playerSystem.smoothstep01((srv-(f.resolvedAt||f.killAt)-120)/530);
            rewardsSystem.ufoLocalLift=Math.max(rewardsSystem.ufoLocalLift,11.2*Math.max(0,Math.min(1,fade)));
          }
        } else {
          const actor=actorsSystem.remotes.get(f.targetId);
          if (actor?.group && actor.hp>0 && !f.result && srv<f.killAt) {
            actor.group.position.set(f.targetX,f.targetY+lift,f.targetZ);
            actor.model.rotation.z=0;
            actor.model.rotation.x=0;
          }
        }
        expired=srv>f.end;
      } else if (f.type === 'asteroidZone') {
        f.root.material.opacity = (.54+.33*ramp((srv-f.start)/1200))*ramp((f.end-srv)/500);
        expired = srv > f.end;
      } else if (f.type === 'asteroid') {
        const p = Math.max(0, Math.min(1, (srv - f.start) / Math.max(1, f.impactAt - f.start)));
        poseAsteroidFlight(f,p);
        f.ring.material.opacity = .48+.5*ramp(p);
        expired = srv > f.end;
      } else if (f.type === 'lightning') {
        const boltRemain = Math.max(0, (f.boltEnd - now) / Math.max(1, f.boltEnd - f.start)),
          boltAlive = boltRemain > 0,
          flicker = (quietMotion()?.46:1)*Math.sqrt(boltRemain);
        if(boltRemain>weather.glow){weather.glow=boltRemain;weather.source=f.strike;}
        if(f.audibleAt&&quietAudio())f.audibleAt=0;
        if(f.audibleAt && now>=f.audibleAt){
          const late=now-f.audibleAt;
          f.audibleAt=0;
          if(!quietAudio()&&late<300&&now>=weather.nextThunder){
            weather.nextThunder=now+520;
            const {x,y,z}=f.strike;
            const handle=soundSystem.playSpatialCue('ksLightning',x,y,z,215,.86,{
              priority:7,playbackRate:1.04-.21*clamp01(f.distance/130),lowpassHz:16000/(1+f.distance*.035),maxAgeMs:210
            });
            if(handle)f.audioHandles=[handle];
            if(f.distance>45&&now>=weather.after&&!effectsSystem.killstreakFx.some(v=>v.type==="solarnuke"&&!v.blasted)){
              weather.after=now+2900;
              weather.tail=soundSystem.playSoundCue('thunder',.27,{playbackRate:.79,lowpassHz:1250,maxAgeMs:280});
            }
          }
        }
        if (f.boltGroup) f.boltGroup.visible = boltAlive;
        if (boltAlive) {
          for (const mat of f.boltMaterials)
            mat.opacity = Math.min(1, (mat.userData?.baseOpacity || 1) * flicker);
          if (f.flash) {
            f.flash.material.opacity = (quietMotion()?0:.28)*boltRemain*boltRemain;
            f.flash.scale.setScalar(0.82 + (1 - boltRemain) * 0.42);
          }
        }
        const electricRemain = Math.max(0, (f.electricEnd - now) / Math.max(1, f.electricEnd - f.start)),
          electricAlive = electricRemain > 0;
        if (f.structureGroup) f.structureGroup.visible = electricAlive;
        if (electricAlive)
          for (const mat of f.structureMaterials)
            mat.opacity = (quietMotion()?.23:.64)*electricRemain;
        const smokeRemain = Math.max(0, (f.smokeEnd - now) / Math.max(1, f.smokeEnd - f.start));
        for (const sprite of f.smokeSprites) {
          const u = sprite.userData || {};
          sprite.position.y += dt * (u.rise || 0.35);
          sprite.position.x = (u.baseX || sprite.position.x) + Math.sin(now * 0.0012 + (u.phase || 0)) * 0.22;
          sprite.position.z = (u.baseZ || sprite.position.z) + Math.cos(now * 0.001 + (u.phase || 0)) * 0.22;
          sprite.material.opacity = 0.34 * smokeRemain;
        }
        if (f.scorch) {
          const fade = now < f.smokeEnd ? 1 : Math.max(0, (f.end - now) / Math.max(1, f.end - f.smokeEnd));
          f.scorch.material.opacity = 0.88 * fade;
        }
        expired = now > f.end;
      } else if (f.type === 'earthquake') {
        const p = graphicsSystem.THREE.MathUtils.clamp((srv - f.start) / Math.max(1, f.end - f.start), 0, 1),
          fade = Math.min(1, p / 0.06, Math.max(0, (1 - p) / 0.12)),
          limit = Math.max(24, Number(f.limit) || minimapSystem.minimapWorldLimit());
        const age=srv-f.start,shock=ramp((age-1160)/480);
        if(!f.mixAt||srv>=f.mixAt){
          f.mixAt=srv+90;
          const pulse=.5+.5*Math.cos((age-1500)*.005);
          f.audioHandles[0]?.updateMix?.({volume:(.16+.18*ramp(age/1500)+shock*(.13+.19*pulse))*ramp((f.end-srv)/1100)});
        }
        for (let j = 0; j < f.debrisItems.length; j++) {
          const item = f.debrisItems[j];
          item.x += item.vx * dt;
          item.z += item.vz * dt;
          item.y += item.vy * dt;
          item.rx += item.spin * dt;
          item.ry += item.spin * 0.73 * dt;
          item.rz += item.spin * 0.49 * dt;
          const ground = mapsSystem.worldSupportHeight(item.x, item.z, item.y, false);
          if (item.y < ground - 0.4 || Math.abs(item.x) > limit || Math.abs(item.z) > limit) {
            item.cycle = (item.cycle || 0) + 1;
            const pt = earthquakeMapPoint(f.seed, j, item.cycle, limit);
            item.x = pt.x;
            item.z = pt.z;
            item.y =
              mapsSystem.worldSupportHeight(item.x, item.z, 1000, false) +
              10 +
              ((f.seed + j * 233 + item.cycle * 47) % 1600) / 100;
            item.vx = Math.sin((f.seed + j * 37 + item.cycle * 19) * 0.013) * 0.95;
            item.vz = Math.cos((f.seed + j * 53 + item.cycle * 23) * 0.011) * 0.95;
            item.vy = -(8.8 + ((f.seed + j * 89 + item.cycle * 31) % 520) / 100);
          }
          f.debrisDummy.position.set(item.x, item.y, item.z);
          f.debrisDummy.scale.setScalar(item.scale);
          f.debrisDummy.rotation.set(item.rx, item.ry, item.rz);
          f.debrisDummy.updateMatrix();
          f.debris.setMatrixAt(j, f.debrisDummy.matrix);
        }
        f.debris.instanceMatrix.needsUpdate = true;
        f.debris.material.opacity = fade*shock;
        const attr = f.dust.geometry.attributes.position;
        for (let j = 0; j < f.dustItems.length; j++) {
          const item = f.dustItems[j],
            drift = item.drift || 1;
          attr.array[j * 3] = item.x + Math.sin(now * 0.0014 + item.phase) * drift;
          attr.array[j * 3 + 1] = item.baseY + ((age * 0.001 * item.speed) % 5.6)*(.28+.72*shock);
          attr.array[j * 3 + 2] = item.z + Math.cos(now * 0.0011 + item.phase) * drift;
        }
        attr.needsUpdate = true;
        f.dust.material.opacity = 0.42 * fade;
        expired = srv > f.end;
      } else if (f.type === 'solarnuke') {
        const math = graphicsSystem.THREE.MathUtils,
          pre = math.clamp((srv-f.start)/Math.max(1,f.blastAt-f.start),0,1),
          approach = pre * pre,
          lightRamp = pre**1.35,
          post = Math.max(0,srv-f.blastAt),
          postP = math.clamp(post/Math.max(1,f.end-f.blastAt),0,1);
        if (!f.blasted && srv >= f.blastAt) {
          f.blasted = true;
          f.sunRoot.position.copy(f.endPos);
          updateSolarBurnProgress(f,1,now,true);
          stopKillstreakAudio(f);
        }
        if (!f.blasted) {
          if(f.blastAt-srv<650&&(!f.mixAt||srv>=f.mixAt)){
            f.mixAt=srv+60;
            f.audioHandles?.forEach(h=>h.updateMix?.({volume:.62*ramp((f.blastAt-srv)/650)}));
          }
          const v=solarVisualApproach(f.limit,pre,f.impactPos.y);
          f.sunRoot.position.set(...v.position);
          f.sunRoot.scale.setScalar(v.radius);f.tail.visible=true;f.tail.scale.y=.60+1.65*pre**5;
          f.tail.children[0].material.uniforms.time.value=srv*.001;
          f.core.material.uniforms.time.value = srv*.001;
          f.core.material.uniforms.charge.value = lightRamp;
          f.halo.material.uniforms.time.value = srv*.001;
          f.halo.material.uniforms.strength.value = .45+.5*lightRamp;
          updateSolarBurnProgress(f,approach,now,false);
        } else {
          const collapse = math.clamp(post/160,0,1),
            wave = math.clamp(post/2100,0,1),
            waveFade = (1-wave)*(1-wave),
            bloomP = math.clamp(post/1900,0,1);
          // The sun vanishes into the rising eruption, never retreats upward.
          f.sunRoot.visible = post < 160;f.tail.visible=false;
          f.sunRoot.scale.setScalar(Math.max(.05,f.impactRadius*(1-collapse)));
          f.sunRoot.position.copy(f.impactPos);
          f.sunRoot.position.y += f.sunRoot.scale.x;
          f.bloom.visible = post < 1900;
          f.bloom.scale.set(f.impactRadius*(.65+2.8*bloomP),f.impactRadius*(.48+1.3*bloomP),f.impactRadius*(.65+2.8*bloomP));
          f.bloom.position.y = f.impactPos.y+f.bloom.scale.y*.65;
          f.bloom.material.uniforms.time.value = post*.001;
          f.bloom.material.uniforms.opacity.value = Math.pow(1-bloomP,1.3)*.92;
          f.shell.visible = post < 2100;
          f.shell.scale.setScalar(math.lerp(12,f.limit*2.1,wave));
          f.shell.material.uniforms.opacity.value = .63*waveFade;
          const groundP = math.clamp((post-150)/2100,0,1);
          erupt(f,post);
          f.ring.scale.setScalar(math.lerp(5,f.limit*1.55,groundP));
          f.ring.material.uniforms.opacity.value = .82*(1-groundP);
        }
        const recovery = f.blasted ? 1-playerSystem.smoothstep01(postP) : 1,
          exposureBoost = f.blasted ? .28*recovery : .17*lightRamp,
          sunBoost = f.blasted ? .62*recovery : .40*lightRamp-.68*ramp((pre-.90)/.10),
          hemiBoost = f.blasted ? .16*recovery : .09*lightRamp;
        if (graphicsSystem.renderer)
          graphicsSystem.renderer.toneMappingExposure = f.baseExposure*(1+exposureBoost);
        if (graphicsSystem.worldSunLight)
          graphicsSystem.worldSunLight.intensity = f.baseSunIntensity*(1+sunBoost);
        if (graphicsSystem.worldHemiLight)
          graphicsSystem.worldHemiLight.intensity = f.baseHemiIntensity*(1+hemiBoost);
        expired = srv >= f.end;
        if (expired) restoreSolarEnvironment();
      }
      if (expired) {
        stopKillstreakAudio(f);
        effectsSystem.removeLiveTransient(f.root);
        effectsSystem.disposeObject3D(f.root);
        effectsSystem.killstreakFx.splice(i, 1);
      }
    }
    updateSolarBurnAftermath(dt, now);
    if (srv >= rewardsSystem.killstreakControlUntil) rewardsSystem.killstreakControlUntil = 0;
    if (srv >= rewardsSystem.earthquakeControlUntil) {
      rewardsSystem.earthquakeControlUntil = 0;
      rewardsSystem.earthquakeControlSeed = 0;
      rewardsSystem.earthquakeControlStrength = 0;
    }
  }
  // Control belongs to the lost socket. Keep independent veils until the affected life ends.
  function releaseControlledStreak(){
    const t=rewardsSystem.killstreakTargeting;
    if(t?.devourerId||t?.pendingWorm)rewardsSystem.finishDevourerControl();
    for(const f of effectsSystem.killstreakFx)if((f.type==='nullifier'&&f.mine)||
        (f.type==='devourer'&&f.id===t?.devourerId)){
      stopKillstreakAudio(f);
      f.finished=true;f.end=f.exit=0;
    }
  }
  function pauseDevourerAudio() {
    for(const f of effectsSystem.killstreakFx)if((f.type==='devourer'||f.type==='nullifier')&&f.motionSound){f.motionSound.stop?.();f.motionSound=null;f.nextMotionSound=0;}
  }
  function clearKillstreakFx() {
    rewardsSystem.streakClocks?.clear();rewardsSystem.veils?.clear();starts.clear();shadowCasts.clear();
    weather.intro?.stop?.();weather.tail?.stop?.();
    weather.intro=weather.tail=weather.source=null;
    weather.start=weather.end=weather.nextThunder=weather.glow=weather.after=soundSystem.stormUntil=0;
    const pending = effectsSystem.killstreakFx.splice(0);
    for (const f of pending) {
      amber(f,23);
      stopKillstreakAudio(f);
      effectsSystem.removeLiveTransient(f.root);
      effectsSystem.disposeObject3D(f.root);
    }
    clearSolarBurnAftermath();
    restoreSolarEnvironment();
    rewardsSystem.killstreakTargeting = null;
    rewardsSystem.killstreakTargetRect = null;
    rewardsSystem.killstreakTargetConfirmRect = null;
    rewardsSystem.killstreakTargetCancelRect = null;
    rewardsSystem.killstreakControlUntil = 0;
    rewardsSystem.earthquakeControlUntil = 0;
    rewardsSystem.earthquakeControlSeed = 0;
    rewardsSystem.earthquakeControlStrength = 0;
    rewardsSystem.ufoLocalLift = 0;
  }
  function spawnDetonationFx(kind, m) {
    effectsSystem.liveEffects?.burst(m, kind);
  }
  function smokePointCounts() {
    return baseGameplayQuality(settingsSystem.playerSettings.graphics, identitySystem.isTouch || identitySystem.performanceConsole) === 'low'
      ? {
          core: 10,
          outer: 12,
        }
      : baseGameplayQuality(settingsSystem.playerSettings.graphics, identitySystem.isTouch || identitySystem.performanceConsole) === 'medium'
        ? {
            core: 14,
            outer: 18,
          }
        : {
            core: 18,
            outer: 26,
          };
  }
  function makeSmokePointLayer(count, radius, core, texture) {
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = i * 2.399963229728653 + Math.random() * 0.28,
        radial = (core ? Math.sqrt(Math.random()) * 0.43 : 0.28 + Math.sqrt(Math.random()) * 0.5) * radius,
        yBand = core ? -0.08 + Math.random() * 0.34 : -0.12 + Math.random() * 0.48,
        j = i * 3;
      positions[j] = Math.cos(a) * radial;
      positions[j + 1] = yBand * radius;
      positions[j + 2] = Math.sin(a) * radial;
    }
    const geometry = new graphicsSystem.THREE.BufferGeometry();
    geometry.setAttribute('position', new graphicsSystem.THREE.BufferAttribute(positions, 3));
    const material = new graphicsSystem.THREE.PointsMaterial({
      map: texture,
      color: core ? 0x74797a : 0x686d6f,
      size: radius * (core ? 0.5 : 0.42),
      sizeAttenuation: true,
      transparent: true,
      opacity: 0,
      depthTest: true,
      depthWrite: false,
      toneMapped: false,
      alphaTest: 0.015,
    });
    const points = new graphicsSystem.THREE.Points(geometry, material);
    points.frustumCulled = false;
    points.userData = {
      baseOpacity: core ? 0.76 : 0.6,
      phase: core ? 0.4 : 1.7,
    };
    return points;
  }
  function spawnSmokeCloud(m) {
    if (!graphicsSystem.scene || !graphicsSystem.THREE || !m?.id) return;
    const existing = effectsSystem.smokeClouds.get(m.id);
    if (existing) {
      existing.expiresAt = Math.max(
        existing.expiresAt,
        Number(m.expiresAt) || matchSystem.serverNow() + SMOKE_DURATION_MS,
      );
      return;
    }
    const radius = Math.max(4, Number(m.radius) || 9.6),
      root = new graphicsSystem.THREE.Group();
    root.position.set(Number(m.x) || 0, Number(m.y) || 0, Number(m.z) || 0);
    const texture = effectsSystem.getSharedSmokeTexture(),
      counts = smokePointCounts(),
      core = makeSmokePointLayer(counts.core, radius, true, texture),
      outer = makeSmokePointLayer(counts.outer, radius, false, texture),
      layers = [core, outer];
    root.add(core, outer);
    // Two batched point layers replace 48 individually-materialed sprites. The
    // gameplay cloud radius and LOS behavior are unchanged, while a smoke cloud
    // now costs two transparent draw calls instead of dozens on mobile.
    const srvNow = matchSystem.serverNow(),
      serverBornAt = Number(m.bornAt) || srvNow;
    effectsSystem.addLiveTransient(root, 'smoke');
    effectsSystem.smokeClouds.set(m.id, {
      root,
      layers,
      bornAt: serverBornAt,
      expiresAt: Number(m.expiresAt) || srvNow + SMOKE_DURATION_MS,
      radius,
    });
  }
  Object.assign(rewardEffectsSystem, {
    activeEarthquakeVisual,withAtmosphere,
    restoreSolarEnvironment,
    updateSolarBurnProgress,
    applyEarthquakeAimPull,
    drawKillstreakEnvironmentOverlay,
    replayUfoVisuals,
    createReplayStreak,updateReplayStreak,clearReplayStreak,
    clearReplayUfoVisuals,
    localUfoDeath: () => !!rewardsSystem.ufoLocalDeath,
    handleKillstreakFx,
    restoreResupplyZones,
    nearbySupply,
    updateSupplyHold,
    updateKillstreakFx,
    restoreCaptures(rows){
      const now=matchSystem.serverNow();
      rewardsSystem.killstreakControlUntil=0;
      for(const f of effectsSystem.killstreakFx)if(f.type==='ufoAbduct'&&!f.result&&
        !rows.some(a=>a.id===f.id&&a.targetId===f.targetId))resolveUfoVisual(f,'ufoCancelled',now);
      for(const m of rows)if(m.killAt>now)handleKillstreakFx(m);
    },
    activeSolarNukeVisual,
    suspendAsh:()=>effectsSystem.solarBurnFx.forEach(field=>amber(field,23)),pauseDevourerAudio,releaseControlledStreak,
    clearKillstreakFx,
    spawnDetonationFx,
    spawnSmokeCloud,
  });
}
