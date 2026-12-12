import {surfaceMaterial,TILE,uvTile} from './finishes.js?v=2.30.0';
// One indexed skin per operator. Rigid weights keep panel edges crisp. All
// operators using the same uniform and detail tier share immutable buffers.
const cache=new Map();
const joints=[
  ['hips',-1,0,.90,0],['body',0,0,.06,0],['head',1,0,.57,0],
  ['armL',1,-.261,.424,0],['elbowL',3,0,-.312,0],
  ['armR',1,.261,.424,0],['elbowR',5,0,-.312,0],
  ['legL',0,-.122,0,0],['kneeL',7,0,-.416,0],['footL',8,0,-.408,0],
  ['legR',0,.122,0,0],['kneeR',10,0,-.416,0],['footR',11,0,-.408,0]
];
// A shared mesh builder for the operator and first person sleeves.
// Each cross section is [height, width, depth, forward offset, side offset].
function tailor(T,offsets,uniform,infected,far){
  const positions=[],indices=[],colors=[],weights=[],bones=[],uv=[],finish=[];
  const palette={
    fabric:[uniform.base,TILE.cloth,.88,.01],shade:[uniform.dark,TILE.web,.81,.02],
    strap:[0x465051,TILE.web,.74,.05],trim:[uniform.light,TILE.web,.72,.04],
    rubber:[0x212830,TILE.hide,.92,.02],steel:[0x73818a,TILE.alloy,.38,.59],
    shell:[infected?0x566441:0x394349,TILE.plain,.56,.23],seal:[0x121c23,TILE.plain,.85,.06],
    web:[0x3c474b,TILE.web,.81,.06],sleeve:[0x888883,TILE.cloth,.92,.01],
    guard:[uniform.dark,TILE.plain,.61,.28],boot:[0x282d30,TILE.hide,.87,.06],
    visor:[infected?0xff6731:0x417593,infected?TILE.plain:TILE.glass,.22,.26],
    glint:[infected?0xffbc61:0x94e6ff,TILE.plain,.29,.13],
    band:[infected?0xff6934:uniform.pattern==='woodland'?0xb0d774:0xe9ac57,TILE.plain,.53,.18],
    insignia:[0xb8bec1,TILE.patch,.83,.04]
  };
  const base=new T.Color(uniform.base);
  for(const entry of Object.values(palette)){
    const c=new T.Color(entry[0]);entry[0]=[c.r/base.r,c.g/base.g,c.b/base.b];
  }
  function loft(j,x,z,paint,rings,roundness=1){
    const [tone,tile,r,m]=palette[paint],origin=offsets[j],start=positions.length/3;
    const n=far?6:roundness===1?12:8;
    if(far&&rings.length>4)rings=[rings[0],rings[Math.floor(rings.length*.5)],rings.at(-1)];
    const min=rings[0][0],span=rings.at(-1)[0]-min;
    const shape=q=>Math.sign(q)*Math.pow(Math.abs(q),roundness);
    for(let k=0;k<rings.length;k++){
      const [y,w,d,dz=0,dx=0]=rings[k],v=(y-min)/span;
      for(let i=0;i<n;i++){
        const angle=(i+.5)*Math.PI*2/n;
        const a=shape(-Math.sin(angle)),b=shape(-Math.cos(angle));
        const fold=(paint==='fabric'||paint==='sleeve')&&!far&&k>0&&k<rings.length-1?.009*Math.sin(3*angle+k*2):0;
        positions.push(origin.x+x+dx+a*w*.5,origin.y+y+fold,origin.z+z+dz+b*d*.5);
        const occlusion=.76+.24*Math.sin(.38+v*2.2);
        colors.push(tone[0]*occlusion,tone[1]*occlusion,tone[2]*occlusion);
        const u=paint==='sleeve'?.5+a*.23:.5+a*.49;
        uvTile(uv,far?TILE.plain:tile,u,1-v);
        finish.push(r,m);bones.push(j,0,0,0);weights.push(1,0,0,0);
      }
    }
    const last=start+(rings.length-1)*n;
    for(let row=start;row<last;row+=n)for(let i=0;i<n;i++){
      const a=row+i,b=row+(i+1)%n;
      indices.push(a,b,b+n,a,b+n,a+n);
    }
    for(let i=1;i<n-1;i++)indices.push(start,start+i+1,start+i,last,last+i,last+i+1);
  }
  function panel(j,x,y,z,w,h,d,paint){
    loft(j,x,z,paint,[[y-h/2,w,d],[y+h/2,w,d]],.21);
  }
  function finishMesh(skinned=true){
    const g=new T.BufferGeometry();g.setIndex(indices);
    for(const [name,array,n] of [['position',positions,3],['color',colors,3],['uv',uv,2],['finish',finish,2]])
      g.setAttribute(name,new T.Float32BufferAttribute(array,n));
    if(skinned){
      g.setAttribute('skinIndex',new T.Uint16BufferAttribute(bones,4));
      g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
      g.userData.operatorShared=true;
    }
    g.computeVertexNormals();return g;
  }
  return {loft,panel,finishMesh};
}
function skin(T,uniform,infected,far){
  const key=uniform.pattern+':'+far;
  if(cache.has(key))return cache.get(key);
  const offsets=[];
  for(const [,parent,x,y,z] of joints){
    const origin=new T.Vector3(x,y,z);
    if(parent>=0)origin.add(offsets[parent]);
    offsets.push(origin);
  }
  const {loft,panel,finishMesh}=tailor(T,offsets,uniform,infected,far);
  loft(0,0,0,'fabric',[[-.116,.38,.23],[-.045,.447,.31],[.092,.388,.273]]);
  loft(1,0,0,'fabric',[[-.04,.36,.26],[.15,.398,.28],[.34,.464,.322],[.445,.504,.261],[.52,.19,.17]]);
  loft(1,0,0,'shade',[[.061,.388,.299],[.195,.416,.351],[.358,.462,.352],[.47,.327,.28]],.66);
  loft(1,0,-.157,'shell',[[.115,.296,.106],[.294,.388,.14],[.398,.298,.092],[.436,.225,.05]],.38);
  loft(1,0,.18,'shade',[[.076,.303,.125],[.16,.35,.186],[.374,.36,.16],[.446,.278,.092]],.42);
  loft(0,0,0,'web',[[.011,.444,.332],[.091,.426,.322]],.53);
  panel(0,0,.052,-.169,.098,.065,.029,'steel');
  panel(1,0,.35,-.222,.165,.044,.013,far?'band':'insignia');
  if(!far){
    panel(1,0,.322,.268,.31,.147,.051,'fabric');
    panel(1,0,.341,.296,.17,.055,.012,'insignia');
    for(let i=0;i<3;i++){
      panel(1,0,.118+i*.053,.27,.30,.027,.023,'web');
      panel(1,0,.239+i*.032,-.224,.32,.02,.016,'web');
      const u=(i-1)*.112;
      loft(1,u,-.205,'fabric',[[.075,.088,.065],[.095,.106,.099],[.224,.106,.099],[.241,.09,.072]],.23);
      panel(1,u,.204,-.251,.106,.053,.027,'shade');
      panel(1,u,.152,-.256,.026,.071,.016,'strap');
    }
    for(const s of [-1,1]){
      loft(1,s*.172,-.13,'fabric',[[.244,.047,.064,-.053],[.379,.054,.083,-.035],[.488,.068,.09,.039],[.506,.065,.105,.091]],.39);
      panel(1,s*.173,.391,-.202,.058,.054,.024,'steel');
      panel(1,s*.173,.391,-.217,.037,.024,.012,'seal');
      panel(0,s*.213,.024,.012,.104,.15,.18,'shade');
      panel(0,s*.215,.054,.012,.111,.057,.19,'strap');
    }
  }
  // Neck gaiter, curved face shield, rim, earpieces and respirator.
  loft(1,0,0,'rubber',[[.427,.224,.21],[.499,.304,.267],[.532,.271,.245],[.593,.202,.214]]);
  loft(2,0,-.012,'seal',[[-.056,.134,.17],[.016,.198,.234],[.125,.269,.292],[.212,.226,.263]]);
  loft(2,0,-.133,'seal',[[.041,.219,.153],[.08,.272,.178],[.147,.302,.149]],.65);
  loft(2,0,-.156,'visor',[[.056,.222,.109],[.072,.251,.149],[.113,.282,.155],[.138,.282,.126]],.62);
  loft(2,0,0,'fabric',[[.108,.319,.35],[.163,.322,.366],[.215,.297,.339],[.261,.221,.28],[.283,.128,.162],[.288,.046,.066]]);
  loft(2,0,-.018,'guard',[[.121,.327,.395],[.145,.333,.41],[.159,.313,.374]],.78);
  loft(2,0,-.132,'shell',[[-.052,.104,.086],[-.01,.172,.128],[.047,.158,.146],[.075,.065,.115]],.66);
  if(!far){
    panel(2,0,.194,-.184,.061,.076,.038,'shell');
    panel(2,0,.197,-.206,.041,.041,.012,'seal');
    panel(2,0,.219,-.208,.041,.008,.01,'steel');
    for(let k=0;k<4;k++)panel(2,0,-.018+k*.015,-.203,.079,.007,.01,'seal');
    
  }
  for(const s of [-1,1]){
    loft(2,s*.141,0,'shell',[[.014,.046,.081],[.049,.068,.116],[.114,.073,.134],[.151,.046,.088]],.7);
    if(!far){
      panel(2,s*.176,.086,0,.019,.075,.079,'guard');
      panel(2,s*.157,.172,0,.029,.039,.168,'strap');
      panel(2,s*.069,.003,-.19,.03,.038,.022,'steel');
    }
    const arm=s<0?3:5,leg=s<0?7:10;
    loft(arm,0,0,'fabric',[[-.347,.122,.134],[-.305,.158,.157],[-.27,.139,.148],[-.216,.174,.176],[-.126,.167,.186],[-.024,.195,.199],[.044,.16,.167],[.076,.099,.107]]);
    loft(arm,s*.021,0,'guard',[[-.125,.157,.176],[-.075,.189,.224],[-.002,.19,.205],[.047,.149,.168],[.064,.097,.115]],.74);
    loft(arm,s*.009,0,'band',[[-.165,.177,.19],[-.142,.181,.194]]);
    loft(arm+1,0,0,'fabric',[[-.291,.106,.101],[-.23,.121,.134],[-.21,.147,.158],[-.174,.13,.151],[-.118,.162,.181],[-.04,.159,.167],[.026,.139,.136]]);
    loft(arm+1,0,0,'rubber',[[-.365,.088,.102],[-.329,.126,.135],[-.276,.119,.128],[-.245,.097,.106]],.72);
    loft(arm+1,0,0,'web',[[-.262,.124,.136],[-.21,.14,.156]]);
    loft(leg,0,0,'fabric',[[-.434,.144,.161],[-.36,.176,.183],[-.328,.197,.195],[-.29,.179,.2],[-.229,.209,.241],[-.139,.237,.265],[-.036,.253,.259],[.033,.21,.231]]);
    loft(leg+1,0,0,'fabric',[[-.381,.124,.132],[-.281,.152,.156],[-.255,.182,.183],[-.211,.155,.168],[-.156,.186,.21],[-.076,.176,.192],[.046,.16,.174]]);
    loft(leg+1,0,-.084,'guard',[[-.103,.116,.07],[-.038,.168,.115],[.035,.171,.101],[.078,.109,.057]],.58);
    loft(leg+2,0,-.042,'boot',[[-.076,.159,.3],[-.036,.175,.32],[.02,.164,.27,.023],[.086,.15,.159,.043],[.131,.159,.166,.044]],.65);
    if(!far){
      panel(arm+1,s*.012,-.102,.042,.135,.155,.104,'guard');
      panel(arm+1,s*.062,-.234,0,.034,.053,.069,'steel');
      panel(arm,s*.11,-.045,0,.017,.078,.119,'seal');
      panel(arm,s*.119,-.046,0,.012,.022,.075,'band');
      for(let k=0;k<4;k++)panel(arm+1,s*.043,-.349+k*.024,-.014,.045,.021,.108,'boot');
      panel(arm+1,-s*.045,-.298,-.034,.049,.082,.055,'rubber');
      loft(leg,0,0,'web',[[-.298,.202,.223],[-.256,.214,.232]]);
      panel(leg,s*.11,-.177,.009,.067,.161,.17,'shade');
      panel(leg,s*.123,-.13,.009,.068,.054,.171,'fabric');
      panel(leg+1,0,-.012,-.138,.104,.087,.026,'shell');
      for(let k=0;k<3;k++)panel(leg+1,0,-.036+k*.024,-.153,.084,.008,.01,'seal');
      loft(leg+2,0,-.051,'seal',[[-.076,.17,.317],[-.049,.177,.324]],.46);
      for(let k=0;k<3;k++)panel(leg+2,0,.023+k*.027,-.097+k*.02,.109,.014,.034,'strap');
    }
  }
  const g=finishMesh();cache.set(key,g);return g;
}

// Compact color-coded game token. Rings and inlays share the glove atlas.
export function createEquipmentToken(T){
  const body=tailor(T,[new T.Vector3()],{base:0xffffff,dark:0x424a50,light:0xced4cc},false,false);
  body.loft(0,0,0,'steel',[[-.057,.056,.056],[-.047,.086,.086],[-.034,.092,.092],
    [.030,.092,.092],[.044,.08,.08],[.053,.052,.052]],.78);
  body.loft(0,0,0,'seal',[[-.017,.097,.097],[.014,.097,.097]],.77);
  body.loft(0,0,0,'band',[[.015,.096,.096],[.025,.096,.096]],.77);
  body.loft(0,0,0,'shell',[[.044,.083,.083],[.057,.068,.068]],.77);
  body.loft(0,0,0,'trim',[[.056,.038,.038],[.059,.038,.038]]);
  for(let i=-1;i<=1;i++)body.panel(0,i*.014,-.002,.048,.007,.014,.005,'trim');
  return new T.Mesh(body.finishMesh(false),surfaceMaterial(T));
}
export function createHands(T,side){
  const unit={base:0xffffff,dark:0x2c3638,light:0x94a28d,pattern:'urban'};
  const tool=()=>tailor(T,[new T.Vector3()],unit,false,false);
  const sleeve=tool(),hand=tool(),material=surfaceMaterial(T);
  sleeve.loft(0,0,0,'sleeve',[[-.51,.134,.127],[-.4,.142,.134],[-.28,.126,.13],[-.23,.143,.141],[-.13,.129,.127],[.03,.122,.118],[.08,.133,.132],[.15,.109,.111],[.21,.118,.119],[.31,.091,.094],[.45,.092,.094]]);
  sleeve.loft(0,0,0,'web',[[.269,.105,.102],[.364,.104,.104]]);
  sleeve.loft(0,0,0,'rubber',[[.366,.091,.094],[.496,.088,.087]]);
  sleeve.loft(0,0,0,'band',[[.293,.106,.105],[.311,.106,.105]]);
  sleeve.loft(0,0,0,'strap',[[-.19,.134,.135],[-.118,.137,.133]]);
  sleeve.loft(0,0,0,'strap',[[.063,.135,.137],[.113,.134,.132]]);
  sleeve.panel(0,0,.033,-.052,.082,.345,.026,'guard');
  sleeve.panel(0,0,.042,-.066,.062,.204,.008,'strap');
  hand.loft(0,0,-.011,'rubber',[[-.033,.06,.075],[-.018,.087,.115],[.014,.091,.111],[.032,.069,.088]],.69);
  // Keep the wrist seam, glove pads and curved fingers in the same draw.
  hand.loft(0,0,.014,'strap',[[.012,.086,.060],[.026,.081,.058],[.033,.065,.046]],.45);
  hand.panel(0,0,.034,.015,.052,.004,.029,'web');
  hand.panel(0,side*.016,.037,.015,.005,.002,.024,'band');
  hand.panel(0,side*.006,.037,.015,.005,.002,.024,'band');
  for(let i=0;i<4;i++){
    const x=side*(i-1.5)*.021,z=-.054+[.001,-.004,0,.009][i];
    const tip=[-.031,-.038,-.035,-.027][i];
    hand.loft(0,x,z,'boot',[[tip,.014,.021,.014],[tip+.008,.018,.023,.007],
      [-.01,.020,.024,-.006],[.008,.021,.028,-.008],[.025,.021,.038],[.032,.017,.028,.006]],.69);
    hand.loft(0,x,z,'shell',[[.024,.020,.034],[.034,.017,.03],[.037,.012,.019]],.52);
    hand.panel(0,x,.002,z-.022,.016,.004,.004,'web');
  }
  hand.loft(0,-side*.04,-.011,'boot',[[-.029,.018,.031,-.039,-side*.003],
    [-.016,.025,.037,-.036,-side*.008],[.004,.033,.053,-.021,-side*.008],[.02,.029,.043,-.007]],.75);
  hand.panel(0,-side*.046,.016,-.032,.018,.009,.022,'strap');
  const glove=new T.Mesh(hand.finishMesh(false),material),arm=new T.Mesh(sleeve.finishMesh(false),surfaceMaterial(T));
  glove.userData.side=side;
  return {glove,arm};
}
export function createOperator(T,model,uniform,infected){
  const bones=[],rig={
    goal:new T.Vector3(),axis:new T.Vector3(),pole:new T.Vector3(),upper:new T.Vector3(),
    down:new T.Vector3(0,-1,0),inverse:new T.Quaternion()
  };
  for(const [name,parent,x,y,z] of joints){
    const bone=new T.Bone();bone.name=name;bone.position.set(x,y,z);
    if(parent>=0)bones[parent].add(bone);
    bones.push(bone);rig[name]=bone;
  }
  const material=surfaceMaterial(T,uniform.base);
  const mesh=new T.SkinnedMesh(skin(T,uniform,infected,false),material);
  mesh.name='Operator';mesh.add(rig.hips);mesh.bind(new T.Skeleton(bones));
  mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.92,0),1.42);
  mesh.boundingBox=new T.Box3(new T.Vector3(-.85,-.35,-1.1),new T.Vector3(.85,2.2,.9));
  model.add(mesh);
  rig.phaseOffset=mesh.id%7;rig.mesh=mesh;rig.material=material;
  rig.uniform=(meta,zombie,far)=>{
    if(meta.pattern===rig.pattern&&rig.far===far)return;
    rig.far=far;rig.pattern=meta.pattern;
    material.color.set(meta.base);material.userData.factionUniform=meta.pattern;
    mesh.geometry=skin(T,meta,zombie,far);
  };
  rig.uniform(uniform,infected,false);
  return rig;
}

// Hip and knee angles for two rigid links. Foot height is set by the stance,
// so the boots stay on the floor when changing between standing and crouching.
function leg(hip,knee,foot,height,reach,lift,side,crouch){
  const down=height-.076-lift;
  const d=Math.min(.824,Math.max(.08,Math.hypot(down,reach)));
  const bend=Math.acos(Math.min(1,(d*d+.416*.416-.408*.408)/(.832*d)));
  const upper=Math.atan2(reach,down)+bend;
  const lower=Math.asin(Math.min(1,.416*Math.sin(bend)/.408));
  hip.rotation.set(upper,0,side*(.035+crouch*.1));
  knee.rotation.set(-bend-lower,0,0);
  foot.rotation.set(lower+bend-upper,-side*.105,0);
}
// Two-link reach in torso space. The first-person art already has hand
// anchors. Reuse them for the remote skin, including moving child nodes.
function reachGrip(b,arm,elbow,anchor,model,side,held){
  if(!anchor)return;
  const {goal,axis,pole,upper,down,inverse}=b;
  goal.set(0,0,0);
  for(let node=anchor;node&&node!==model;node=node.parent)
    goal.multiply(node.scale).applyQuaternion(node.quaternion).add(node.position);
  goal.sub(b.hips.position).sub(b.body.position).applyQuaternion(inverse.copy(b.body.quaternion).invert())
      .divide(b.body.scale).sub(arm.position);
  // Solve along the prop axis in torso space so a leaning character
  // can draw the supporting hand closer without lifting it off the prop.
  const reach=.592;
  if(side<0&&goal.lengthSq()>reach*reach){
    axis.set(0,0,1).applyQuaternion(held.quaternion).applyQuaternion(inverse).normalize();
    const along=goal.dot(axis);
    const disc=along*along+reach*reach-goal.lengthSq();
    if(along<0)goal.addScaledVector(axis,Math.min(.36,-along-Math.sqrt(Math.max(0,disc))));
  }
  if(goal.lengthSq()<1e-6)return;
  axis.copy(goal).normalize();
  const d=Math.min(.629,Math.max(.025,goal.length()));
  const along=(d*d+.312*.312-.318*.318)/(2*d);
  pole.set(side*.54,-1,.21);
  pole.addScaledVector(axis,-pole.dot(axis)).normalize();
  upper.copy(axis).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,.312*.312-along*along)));
  goal.copy(axis).multiplyScalar(d).sub(upper).normalize();
  arm.quaternion.setFromUnitVectors(down,upper.normalize());
  goal.applyQuaternion(inverse.copy(arm.quaternion).invert());
  elbow.quaternion.setFromUnitVectors(down,goal);
}
export function poseOperator(r,now,{crouch,slide,run,speed,phase,action,air,special,pitch,zombie,dead,weapon,aim}){
  const b=r.rig;
  if(dead)speed=0;
  const climbL=special?b.legL.rotation.x:0,climbR=special?b.legR.rotation.x:0;
  const stride=Math.sin(phase)*speed,walk=air||special||dead?0:1;
  const squat=Math.max(crouch,slide),lift=Math.abs(Math.cos(phase))*speed*.029*walk;
  const forward=stride*(.28+.095*run)*(1-.42*squat);
  const span=forward+.105*squat;
  const limit=.076+Math.sqrt(Math.max(0,.821*.821-span*span));
  const height=Math.min(.884-.508*squat-.058*run+lift,limit);
  b.hips.position.set(.024*stride*walk,height,.123*squat);
  const breath=Math.sin(now*.0024+b.phaseOffset)*.012*(1-speed)*walk;
  const lean=r.boss?0:-.087-.41*squat-.13*run+.045*Math.sin(phase*2)*speed+breath;
  b.body.rotation.set(lean+(special?-.2:0),stride*.055*walk,0);
  b.head.rotation.set(-lean*.7+Math.max(-.64,Math.min(.64,pitch))*.72,0,0);
  const stagger=(1-speed)*.072*(1-squat);
  const left=air?.19:span+stagger,right=air?-.10:-span-stagger;
  const contact=speed*walk*(.115+.06*run);
  leg(b.legL,b.kneeL,b.footL,height,left,air?.225:Math.max(0,Math.cos(phase))*contact,-1,squat);
  leg(b.legR,b.kneeR,b.footR,height,right,air?.12:Math.max(0,-Math.cos(phase))*contact,1,squat);
  if(special){
    b.legL.rotation.x=.68+climbL;b.legR.rotation.x=.68+climbR;
    b.kneeL.rotation.x=-.90-climbL;b.kneeR.rotation.x=-.90-climbR;
  }
  if(slide>.01){
    b.legL.rotation.x+=(1.26-b.legL.rotation.x)*slide;
    b.kneeL.rotation.x+=(-.22-b.kneeL.rotation.x)*slide;
    b.footL.rotation.x+=(-.64-b.footL.rotation.x)*slide;
  }
  const held=r[weapon],dual=weapon==='akimbo1887';
  if(zombie||special||dead){
    for(const [arm,elbow,s] of [[b.armL,b.elbowL,-1],[b.armR,b.elbowR,1]]){
      arm.rotation.set(dead?.1:Math.abs(arm.rotation.x),0,s*.19);
      elbow.rotation.set(dead?.31:special?.39:.22,0,0);
    }
    if(held)held.visible=!special&&!zombie&&!dead;
  }else{
    if(held)held.visible=true;
    const liftAim=aim?.11:0,drop=run*.16+slide*.045;

    const shoulderY=height+.48;
    const centerY=shoulderY-.095+liftAim-drop-action+.006*Math.sin(now*.0024+b.phaseOffset)*(1-speed)+lift*.31;
    const front=-.315-squat*.23-run*.06;
    if(held){
      if(dual)held.position.set(0,centerY-1.08,front-.20);
      else held.position.set(.094,centerY+(weapon==='rpg'?.12:0),front-(weapon==='pistol'?.18:0));
      const angle=Math.max(-.76,Math.min(.76,pitch))-.085-run*.27;
      if(dual){
        held.rotation.x=0;
        if(!r.akimboCycleStartedAt)r.akimboLeft.rotation.x=r.akimboRight.rotation.x=angle;
      }else held.rotation.x=angle;
    }
    const left=dual?r.akimboLeft:held,right=dual?r.akimboRight:held;
    reachGrip(b,b.armL,b.elbowL,left?.userData.fpLeftGrip,r.model,-1,left);
    reachGrip(b,b.armR,b.elbowR,right?.userData.fpRightGrip,r.model,1,right);
  }
}
