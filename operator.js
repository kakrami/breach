import {surfaceMaterial,TILE,uvTile} from './finishes.js?v=2.37.4';
// One indexed skin per operator. Cloth blends across the joints. All
// operators using the same uniform and detail tier share immutable buffers.
const cache=new Map();
const joints=[
  ['hips',-1,0,.90,0],['body',0,0,.06,0],['head',1,0,.57,0],
  ['armL',1,-.261,.424,0],['elbowL',3,0,-.312,0],
  ['armR',1,.261,.424,0],['elbowR',5,0,-.312,0],
  ['legL',0,-.122,0,0],['kneeL',7,0,-.416,0],['footL',8,0,-.408,0],
  ['legR',0,.122,0,0],['kneeR',10,0,-.416,0],['footR',11,0,-.408,0],
  // Mid-bend frames preserve the cross section of a sleeve in a deep bend.
  ['cuffL',3,0,-.312,0],['cuffR',5,0,-.312,0],
  ['capL',7,0,-.416,0],['capR',10,0,-.416,0]
];
// A shared mesh builder for the operator and first person sleeves.
// Each cross section is [height, width, depth, forward offset, side offset].
function tailor(T,offsets,uniform,infected,far){
  const positions=[],indices=[],colors=[],weights=[],bones=[],uv=[],finish=[];
  const character=offsets.length>1;
  const palette={
    twill:[uniform.base,TILE.cloth,.91,.01],reinforced:[uniform.dark,TILE.cloth,.83,.03],
    helmet:[uniform.dark,TILE.plain,.58,.22],
    lens:[infected?0xff7130:0x579bb3,infected?TILE.plain:TILE.glass,.16,.34],
    carbon:[0x232c32,TILE.pad,.72,.08],inset:[0x121a21,TILE.hide,.89,.03],
    badge:[infected?0xff7d47:uniform.pattern==='woodland'?0xbcdb7a:0xf3b054,TILE.plain,.54,.12],
    fabric:[uniform.base,TILE.cloth,.88,.01],shade:[uniform.dark,TILE.web,.81,.02],
    strap:[0x465051,TILE.web,.74,.05],trim:[uniform.light,TILE.web,.72,.04],
    rubber:[0x212830,TILE.hide,.92,.02],steel:[0x73818a,TILE.alloy,.38,.59],
    shell:[infected?0x566441:0x394349,TILE.plain,.56,.23],seal:[0x121c23,TILE.plain,.85,.06],
    web:[0x3c474b,TILE.web,.81,.06],sleeve:[0x888883,TILE.cloth,.92,.01],
    guard:[uniform.dark,TILE.plain,.61,.28],boot:[0x282d30,TILE.hide,.87,.06],
    band:[infected?0xff6934:uniform.pattern==='woodland'?0xb0d774:0xe9ac57,TILE.plain,.53,.18],
    insignia:[0xb8bec1,TILE.patch,.83,.04]
  };
  const base=new T.Color(uniform.base);
  for(const entry of Object.values(palette)){
    const c=new T.Color(entry[0]);entry[0]=[c.r/base.r,c.g/base.g,c.b/base.b];
  }
  function loft(j,x,z,paint,rings,roundness=1,segments=0,bend=null){
    const [tone,tile,r,m]=palette[paint],origin=offsets[j],start=positions.length/3;
    const n=far?6:segments||(roundness===1?12:8);
    if(far&&bend){
      const mid=rings.findIndex(r=>r[0]===bend[2]);
      rings=[rings[0],rings[mid-2],rings[mid],rings[mid+2],rings.at(-1)];
    }
    else if(far&&rings.length>4)rings=[rings[0],rings[Math.floor(rings.length*.5)],rings.at(-1)];
    const min=rings[0][0],span=rings.at(-1)[0]-min;
    const shape=q=>Math.sign(q)*Math.pow(Math.abs(q),roundness);
    for(let k=0;k<rings.length;k++){
      const [y,w,d,dz=0,dx=0,shade=1,crease=0]=rings[k],v=(y-min)/span;
      // Bend is [child joint, middle frame, joint height, blend width].
      // Only cloth rings near the pivot use two weights.
      let from=j,to=0,mix=0;
      if(bend){
        const [child,middle,pivot,span]=bend;
        const f=Math.max(-1,Math.min(1,(y-pivot)/span));
        from=f<0?child:j;
        to=middle;
        mix=1-Math.abs(f);
      }
      for(let i=0;i<n;i++){
        const angle=(i+.5)*Math.PI*2/n;
        const a=shape(-Math.sin(angle)),b=shape(-Math.cos(angle));
        const soft=paint==='fabric'||paint==='sleeve';
        let fold=soft&&!far&&k>0&&k<rings.length-1?(character?.003:.009)*Math.sin(3*angle+k*2):0;
        if(character&&!far){
          fold+=crease*(.64*a+.28*b+.28*Math.sin(angle*3+j));
          if(paint==='lens')fold+=.013*a*a-.003*Math.abs(b);
        }
        positions.push(origin.x+x+dx+a*w*.5,origin.y+y+fold,origin.z+z+dz+b*d*.5);
        let occlusion=(.76+.24*Math.sin(.38+v*2.2))*shade;
        if(character&&paint==='twill')occlusion*=.93+.07*Math.cos(3*angle+k*.5);
        colors.push(tone[0]*occlusion,tone[1]*occlusion,tone[2]*occlusion);
        const cloth=paint==='twill'||paint==='reinforced';
        const u=cloth?Math.acos(Math.cos(angle-.58))/Math.PI:paint==='sleeve'?.5+a*.23:.5+a*.49;
        const course=bend?Math.abs(y-bend[2])/Math.max(bend[2]-min,min+span-bend[2]):1-v;
        uvTile(uv,far?TILE.plain:tile,paint==='insignia'&&z<0?1-u:u,course);
        finish.push(r,m);bones.push(from,to,0,0);weights.push(1-mix,mix,0,0);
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
    // Thin tabs need only four corners per face.
    const flat=character&&!far&&paint!=='insignia';
    loft(j,x,z,paint,[[y-h/2,w,d],[y+h/2,w,d]],flat?.015:.21,flat?4:8);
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
  const key=uniform.pattern+':'+infected+':'+far;
  if(cache.has(key))return cache.get(key);
  const offsets=[];
  for(const [,parent,x,y,z] of joints){
    const origin=new T.Vector3(x,y,z);
    if(parent>=0)origin.add(offsets[parent]);
    offsets.push(origin);
  }
  const {loft,panel,finishMesh}=tailor(T,offsets,uniform,infected,far);
  // The jacket pinches under the belt and widens across the upper back.
  loft(0,0,.009,'twill',[[-.105,.275,.196,0,0,.6],[-.062,.378,.263],[.019,.393,.29],[.086,.347,.245]]);
  loft(1,0,0,'twill',[[-.048,.34,.247],[.04,.371,.274,0,0,.62,.014],[.078,.348,.26,0,0,.82,-.014],
    [.22,.386,.274],[.345,.467,.279],[.408,.501,.259],[.451,.421,.219],[.49,.224,.165]],.83,12);
  loft(1,0,.004,'reinforced',[[.064,.345,.283],[.089,.382,.323],[.23,.424,.33],[.361,.45,.324],[.419,.361,.283],[.449,.227,.205]],.62,12);
  loft(1,0,-.142,'shell',[[.113,.27,.077],[.212,.331,.108],[.33,.342,.108],[.4,.253,.075],[.421,.181,.049]],.39,10);
  loft(1,0,.151,'reinforced',[[.077,.26,.116],[.12,.32,.173],[.348,.318,.166],[.404,.262,.134],[.441,.182,.075]],.46,10);
  loft(0,0,0,'rubber',[[.006,.408,.316],[.075,.391,.292]],.65,12);
  panel(0,0,.044,-.161,.09,.056,.022,'shell');
  panel(1,0,.346,-.198,.143,.043,.013,far?'badge':'insignia');
  if(!far){
    panel(0,0,.043,-.174,.048,.029,.008,'steel');
    // Rear yoke, handle, bound pocket edges, stitched identity patch.
    panel(1,0,.42,.204,.155,.032,.037,'web');
    loft(1,0,.221,'twill',[[.208,.271,.058],[.238,.29,.082],[.348,.278,.077],[.374,.245,.056]],.32,10);
    panel(1,0,.295,.265,.174,.053,.009,'insignia');
    panel(1,0,.232,.266,.26,.012,.011,'seal');
    panel(1,0,.102,.228,.246,.021,.017,'web');
    for(let i=0;i<3;i++){
      panel(1,0,.129+i*.029,.238,.246,.019,.012,'strap');
      panel(1,0,.248+i*.028,-.197,.294,.017,.014,'web');
      const u=(i-1)*.1;
      loft(1,u,-.188,'twill',[[.072,.074,.051],[.087,.092,.084],[.208,.092,.09],[.229,.079,.075]],.31);
      panel(1,u,.201,-.231,.094,.047,.012,'shade');
      panel(1,u,.151,-.235,.02,.072,.009,'strap');
    }
    for(const s of [-1,1]){
      loft(1,s*.15,-.122,'reinforced',[[.236,.047,.064,-.052],[.38,.061,.071,-.037],[.461,.079,.096,.031],[.487,.067,.101,.086]],.36);
      panel(1,s*.152,.369,-.198,.055,.042,.023,'shell');
      panel(1,s*.152,.37,-.212,.033,.018,.009,'steel');
      panel(1,s*.098,.193,.246,.026,.177,.022,'rubber');
      panel(1,s*.098,.188,.262,.041,.045,.019,'shell');
      panel(1,s*.098,.187,.274,.021,.022,.006,'steel');
      panel(1,s*.151,.26,.2,.027,.195,.037,'web');
      loft(0,s*.193,.02,'reinforced',[[-.052,.056,.112],[-.026,.093,.142],[.058,.09,.145],[.076,.064,.115]],.45);
      panel(0,s*.23,.036,.016,.028,.046,.143,'web');
    }
  }

  // Cloth collar, balaclava and contoured visor below the brow.
  loft(1,0,0,'inset',[[.441,.171,.166],[.49,.2,.18],[.542,.169,.159],[.60,.151,.153]]);
  loft(1,0,0,'reinforced',[[.425,.256,.243],[.46,.278,.263],[.483,.255,.239],[.501,.25,.231],[.532,.206,.201]],.82);
  loft(2,0,-.018,'inset',[[-.074,.112,.126,-.022],[-.032,.154,.181,-.019],[.027,.193,.213],[.093,.212,.225],[.165,.197,.215]],1,12);
  loft(2,0,-.059,'seal',[[.023,.133,.154],[.039,.201,.183],[.09,.232,.183],[.118,.221,.169]],.77,12);
  loft(2,0,-.086,'lens',[[.045,.145,.17],[.055,.212,.184],[.077,.231,.193],[.092,.231,.193],[.108,.218,.184]],.76,16);
  loft(2,0,-.099,'rubber',[[-.061,.091,.086,-.005],[-.029,.146,.112,-.003],[.013,.167,.117],[.041,.116,.127],[.066,.041,.093,-.014]],.66,12);
  // Rounded shell with a lowered nape and a projecting brow.
  loft(2,0,.002,'helmet',[[.079,.186,.217,.017],[.106,.238,.275],[.131,.228,.269,-.005]],.89,12);
  loft(2,0,0,'twill',[[.114,.251,.299,-.006],[.141,.26,.31,-.007],[.173,.249,.287],
    [.204,.207,.25],[.231,.153,.185],[.246,.091,.117],[.251,.035,.049]],.94,16);
  if(!far){
    loft(2,0,-.016,'shell',[[.106,.244,.294],[.115,.26,.325],[.124,.256,.32]],.78,12);
    loft(2,0,-.154,'shell',[[.116,.068,.037],[.141,.068,.038],[.186,.048,.027,.021]],.42);
    panel(2,0,.143,-.173,.034,.033,.011,'seal');
    panel(2,0,.149,-.18,.022,.004,.005,'steel');
    panel(2,0,.137,.15,.115,.043,.021,'web');
    panel(2,0,.137,.161,.044,.009,.006,'badge');
    loft(2,0,-.148,'carbon',[[-.048,.051,.015],[-.026,.086,.027],[.011,.077,.032],[.03,.036,.023]],.55);
    for(let k=0;k<3;k++)panel(2,0,-.026+k*.012,-.166,.053,.004,.005,'seal');
  }
  for(const s of [-1,1]){
    const arm=s<0?3:5,leg=s<0?7:10,elbow=s<0?13:14,knee=s<0?15:16;
    loft(2,s*.113,.001,'shell',[[.002,.026,.05],[.018,.05,.083],[.077,.054,.092],[.102,.035,.067]],.77,10);
    if(!far){
      panel(2,s*.138,.051,0,.012,.047,.06,'helmet');
      panel(2,s*.125,.127,.002,.018,.034,.144,'shell');
      panel(2,s*.135,.127,.01,.005,.009,.079,'strap');
      panel(2,s*.145,.056,.003,.005,.01,.032,'badge');
      panel(2,s*.085,.017,-.092,.021,.026,.043,'web');
      panel(2,s*.112,.087,-.036,.012,.032,.109,'strap');
    }
    // Seamless cuffs run from the wrist through the elbow to the shoulder.
    loft(arm,0,0,'twill',[
      [-.571,.094,.103],[-.544,.117,.126,0,0,.61,.009],[-.514,.12,.137,.003,0,.94,-.011],
      [-.464,.137,.14,.008],[-.418,.151,.158,.01,0,1,.011],[-.387,.137,.128,.008,0,.64,-.014],
      [-.363,.154,.151,.005,0,.96,.013],[-.344,.135,.134,0,0,.63,-.01],[-.312,.145,.145],
      [-.279,.137,.135,0,0,.73,.007],[-.244,.156,.163,-.003,0,1,-.014],[-.222,.142,.155,0,0,.74,.01],
      [-.181,.159,.17],[-.139,.152,.165],[-.073,.139,.152],[.026,.107,.121]
    ],1,10,[arm+1,elbow,-.312,.096]);
    loft(arm,s*.011,0,'reinforced',[[-.146,.181,.194],[-.119,.19,.203],[-.033,.188,.201],[.015,.181,.185],[.059,.143,.152],[.078,.084,.092]],.89,10);
    loft(arm,0,0,'web',[[-.168,.167,.181],[-.14,.17,.188]],1,10);
    loft(arm+1,0,0,'rubber',[[-.36,.062,.073],[-.342,.098,.101],[-.301,.105,.113],[-.273,.083,.096],[-.242,.088,.107]],.68,10);
    loft(arm+1,0,0,'web',[[-.27,.103,.117],[-.223,.121,.143]],.83);
    // Shaped calf and thigh. Dark crease roots and offset rings break up
    // the straight cylinders while preserving one continuous skinned surface.
    loft(leg,0,0,'twill',[
      [-.746,.126,.134],[-.712,.144,.159,0,0,.64,.01],[-.685,.153,.174,.006,0,1,-.013],
      [-.645,.138,.162,.009,0,.76,.016],[-.599,.165,.189,.02],[-.542,.173,.192,.022,0,1,.013],
      [-.507,.154,.17,.016,0,.69,-.012],[-.484,.17,.172,.013,0,1,.009],[-.451,.144,.149,.004,0,.68],
      [-.416,.153,.163],[-.381,.161,.165,-.006,0,.86,.008],[-.354,.176,.188,-.004,0,1,-.017],
      [-.33,.16,.177,-.004,0,.66,.008],[-.298,.181,.198,-.007],[-.244,.184,.213,-.009],
      [-.176,.205,.234,-.008,-s*.006,1,-.015],[-.111,.216,.245,0,-s*.009,1,.016],
      [-.059,.219,.248,0,-s*.018,.78],[.027,.187,.207,0,-s*.016]
    ],1,10,[leg+1,knee,-.416,.109]);
    loft(knee,0,-.066,'rubber',[[-.094,.077,.049,.02],[-.055,.133,.09,.006],[.021,.143,.095],[.074,.101,.061,.013]],.69,8);
    loft(leg+2,0,-.037,'boot',[[-.075,.137,.278],[-.047,.146,.293],[-.012,.144,.282],[.012,.134,.25,.012],[.046,.121,.161,.031],[.108,.138,.151,.04],[.136,.144,.149,.039]],.67,10);
    if(!far){
      panel(arm,s*.096,-.053,0,.017,.099,.117,'shell');
      panel(arm,s*.106,-.054,0,.006,.078,.098,'rubber');
      for(let k=-1;k<=1;k++)panel(arm,s*.11,-.054,k*.022,.006,.043,.012,'badge');
      panel(arm+1,s*.059,-.245,0,.024,.037,.056,'steel');
      loft(elbow,0,.048,'reinforced',[[-.072,.066,.058],[-.033,.111,.091],[.029,.107,.083],[.069,.081,.042]],.76,6);
      for(let k=0;k<4;k++)panel(arm+1,s*.036,-.344+k*.021,-.007,.039,.019,.092,'boot');
      panel(arm+1,-s*.04,-.302,-.034,.038,.065,.045,'rubber');
      loft(leg,0,0,'web',[[-.299,.19,.211,-.006],[-.266,.196,.223,-.006]]);
      loft(leg,s*.095,0,'reinforced',[[-.247,.043,.12],[-.22,.074,.151],[-.119,.076,.162],[-.092,.054,.149]],.4);
      panel(leg,s*.129,-.138,.009,.026,.047,.155,'shade');
      panel(leg,s*.142,-.149,.009,.012,.067,.029,'strap');
      loft(knee,0,-.102,'helmet',[[-.067,.074,.028,.014],[-.041,.113,.049],[.031,.116,.05],[.06,.085,.033,.01]],.45);
      for(let i=0;i<3;i++)panel(knee,0,-.033+i*.022,-.128,.067,.006,.006,'rubber');
      loft(leg+1,0,.008,'web',[[-.148,.18,.202,.011],[-.12,.181,.2,.011]]);
      loft(leg+2,0,-.047,'seal',[[-.076,.147,.3],[-.054,.155,.306]],.49,8);
      loft(leg+2,0,.002,'rubber',[[.088,.146,.155],[.121,.151,.159]]);
      for(let k=0;k<3;k++)panel(leg+2,0,.012+k*.022,-.107+k*.022,.093,.012,.032,'strap');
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

// Solve the two rigid links in a plane tilted toward the boot. The ankle
// cancels both leg rotations, then applies the toe roll in model space.
function solveLeg(hip,knee,foot,dx,down,reach,toe,yaw){
  const plane=Math.hypot(dx,down);
  const d=Math.min(.8239,Math.max(.08,Math.hypot(plane,reach)));
  const bend=Math.acos(Math.min(1,(d*d+.416*.416-.408*.408)/(.832*d)));
  const upper=Math.atan2(reach,plane)+bend;
  const lower=Math.acos(Math.min(1,(d*d+.408*.408-.416*.416)/(.816*d)));
  hip.rotation.set(upper,0,Math.atan2(dx,down),'ZXY');
  knee.rotation.set(-bend-lower,0,0);
  foot.quaternion.copy(hip.quaternion).multiply(knee.quaternion).invert();
  foot.rotateY(yaw);foot.rotateX(toe);
}
function reachHeight(f,offset,depth){
  return .076+f.h+Math.sqrt(Math.max(.035,.822**2-(f.x-offset)**2-(depth-f.z)**2));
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
export function poseOperator(r,now,{crouch,slide,run,speed,phase,action,air,special,pitch,zombie,dead,weapon,aim,drive}){
  const b=r.rig;
  if(dead)speed=0;
  const climbL=special?b.legL.rotation.x:0,climbR=special?b.legR.rotation.x:0;
  const gait=dead||special?null:drive;
  const squat=Math.max(crouch,slide);
  const clock=gait?gait.cycle*Math.PI*2:phase;
  const grounded=gait?1-gait.air:air?0:1;
  const weight=gait?gait.weight*grounded:0,pace=gait?.pace||0;
  const stride=Math.cos(clock)*weight,plant=Math.sin(clock)*weight;
  const side=gait?.side||0,turn=gait?.turn||0,forward=gait?.forward||0;
  const landing=(gait?.land||0)*(1-.6*squat);
  const lift=(.5-.5*Math.sin(2*clock))*(.03+.045*pace)*weight;
  // Static and special poses are also valid before the first network sample.
  const l=gait?.left||{x:-.15,z:air?-.2:-.06,h:air ? .2:0,toe:0};
  const rFoot=gait?.right||{x:.15,z:air ? .15:.06,h:air ? .13:0,toe:0};
  const shift=-.033*plant+side*weight*.037;
  const depth=.153*squat+.03*landing-.03*forward*weight;
  const base=.876-.474*squat-(.057*weight+.049*pace+.111*landing)*(1-.88*squat)+lift;
  const height=Math.min(base,reachHeight(l,shift-.122,depth),reachHeight(rFoot,shift+.122,depth));
  b.hips.position.set(shift,height,depth);
  const breath=Math.sin(now*.0024+b.phaseOffset)*.012*(1-speed)*grounded;
  const lean=r.boss?0:-.078-.514*squat-.103*run-.083*forward*weight-.19*landing+breath;
  const bank=-.11*side*weight+.059*turn-.025*plant;
  const twist=.096*stride*forward+.135*side*weight-.153*turn;
  b.body.rotation.set(lean+(special?-.2:0),twist,bank);
  b.head.rotation.set(-lean*.73+Math.max(-.64,Math.min(.64,pitch))*.72,-twist*.8,-bank*.75);
  const feetYaw=turn*.20-side*.18*weight;
  solveLeg(b.legL,b.kneeL,b.footL,l.x+.122-shift,height-.076-l.h,depth-l.z,l.toe,feetYaw+.105);
  solveLeg(b.legR,b.kneeR,b.footR,rFoot.x-.122-shift,height-.076-rFoot.h,depth-rFoot.z,rFoot.toe,feetYaw-.105);
  if(special){
    b.legL.rotation.x=.68+climbL;b.legR.rotation.x=.68+climbR;
    b.kneeL.rotation.x=-.90-climbL;b.kneeR.rotation.x=-.90-climbR;
    b.footL.rotation.set(.22,.12,0);b.footR.rotation.set(.22,-.12,0);
  }
  if(slide>.01){
    b.legL.rotation.x+=(1.26-b.legL.rotation.x)*slide;
    b.kneeL.rotation.x+=(-.22-b.kneeL.rotation.x)*slide;
    b.footL.rotation.x+=(-.64-b.footL.rotation.x)*slide;
  }
  // The half rotations follow the shortest arc, even with a twisted sleeve.
  if(b.capL){
    b.capL.quaternion.identity().slerp(b.kneeL.quaternion,.5);
    b.capR.quaternion.identity().slerp(b.kneeR.quaternion,.5);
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
  if(b.cuffL){
    b.cuffL.quaternion.identity().slerp(b.elbowL.quaternion,.5);
    b.cuffR.quaternion.identity().slerp(b.elbowR.quaternion,.5);
  }
}
