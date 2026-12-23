// Fictional game art using broad, stylized forms in the same rig coordinate space.
// These are not mechanical models. The existing animation anchors remain intact.
const material = (T,color) => {
  const m=new T.MeshStandardMaterial({color,roughness:.66,metalness:.18});
  m.userData.preservePreviewTone=true; return m;
};
export function styleVariantModel(T,v,variant,id) {
  const root=v.group,body=material(T,variant.palette),accent=material(T,variant.stripe),
    black=material(T,0x232b30),steel=material(T,0x818f95),dark=material(T,0x39444a);
  const part=(name,geo,mat,pos=[0,0,0],parent=root)=>{
    const n=new T.Mesh(geo,mat); n.name=id+'-'+name;n.position.set(...pos);parent.add(n);return n;
  };
  function profile(name,points,width,mat=body,parent=root) {
    const s=new T.Shape();points.forEach(([z,y],i)=>i?s.lineTo(-z,y):s.moveTo(-z,y));s.closePath();
    const g=new T.ExtrudeGeometry(s,{depth:width,bevelEnabled:false,steps:1,curveSegments:6});
    g.translate(0,0,-width/2);g.rotateY(Math.PI/2);
    return part(name,g,mat,[0,0,0],parent);
  }
  const bx=(name,size,pos,mat=body,parent=root)=>part(name,new T.BoxGeometry(...size),mat,pos,parent);
  const cyl=(name,r,l,pos,mat=body,parent=root)=>{
    const n=part(name,new T.CylinderGeometry(r,r,l,10),mat,pos,parent);n.rotation.x=Math.PI/2;return n;
  };
  const remove=(parent,rx)=>{
    if(!parent)return;
    const nodes=[];parent.traverse(n=>{if(n!==parent&&n.isMesh&&rx.test(n.name))nodes.push(n);});
    for(const n of nodes){n.removeFromParent();n.geometry?.dispose();}
  };
  const replaceBody=()=>remove(root,/^(receiver|handguard|receiver-pin|cooling-slot|top-rail|rail-tooth|ejection-slot|ejection-opening|gas-system)$/);
  const replaceStock=()=>remove(v.stock,/^(buttstock|stock-body|stock-shell|cheek-rest|recoil-pad|butt-pad)$/);
  const cheeks=(z,y,w,l,h)=>{
    for(const side of [-1,1])bx('side-shroud',[.012,h,l],[side*w/2,y,z],accent);
  };
  const fins=(start,count,pitch,y,w)=>{
    for(let i=0;i<count;i++)bx('cooling-fin',[w,.018,.023],[0,y,start+i*pitch],black);
  };
  const gripShell=(z,y,w,d,h)=>{
    for(const side of [-1,1])bx('grip-shell',[.012,h,d],[side*w/2,y,z],body);
  };
  switch(id) {
    case 'vanguard': // angular, full-bodied midrange rifle
      replaceBody();replaceStock();
      profile('stepped-body',[[-.66,-.061],[-.66,.064],[-.46,.102],[-.18,.103],[.15,.078],[.15,-.081],[-.18,-.105]],.18);
      profile('armored-belly',[[-.53,-.066],[-.22,-.075],[-.13,-.116],[-.57,-.113]],.15,black);
      cheeks(-.39,.025,.18,.27,.044);fins(-.6,7,.065,.113,.08);
      profile('swept-rear',[ [.12,.038],[.49,.07],[.58,.026],[.59,-.176],[.49,-.2],[.24,-.08] ],.145,body,v.stock);
      bx('rear-pad',[.15,.20,.035],[0,-.075,.605],black,v.stock);
      break;
    case 'kestrel': // compact skeletal silhouette with wide open rails
      replaceBody();replaceStock();
      profile('compact-body',[[-.43,.085],[.12,.075],[.15,-.06],[-.38,-.073]],.15);
      for(const side of [-1,1]) {
        bx('outrigger-shroud',[.043,.075,.29],[side*.072,-.008,-.52],body);
        bx('shroud-band',[.018,.11,.065],[side*.082,.006,-.63],accent);
        bx('tail-beam',[.026,.065,.34],[side*.043,-.015,.28],steel,v.stock);
      }
      bx('tail-pad',[.12,.19,.035],[0,-.055,.46],black,v.stock);
      bx('tail-rest',[.095,.032,.16],[0,.035,.35],body,v.stock);
      break;
    case 'cyclone': // rounded compact tube body
      replaceBody();replaceStock();
      cyl('rounded-housing',.095,.48,[0,.015,-.22],body);
      cyl('front-shroud',.075,.28,[0,.014,-.52],dark);
      for(let i=0;i<4;i++)cyl('shroud-ring',.08,.023,[0,.014,-.42-i*.048],accent);
      profile('lower-frame',[[-.39,-.035],[.13,-.017],[.14,-.085],[-.35,-.096]],.12,black);
      for(const side of [-1,1])bx('tail-rail',[.023,.03,.42],[side*.054,-.013,.32],steel,v.stock);
      bx('arched-tail',[.15,.17,.048],[0,-.061,.54],body,v.stock);
      break;
    case 'sentry': // overhead arch and armored low slung body
      replaceBody();replaceStock();
      profile('support-receiver',[[-.48,.102],[.11,.09],[.13,-.09],[-.45,-.091]],.215);
      profile('tapered-forend',[[-.79,.052],[-.42,.091],[-.43,-.09],[-.78,-.065]],.19,dark);
      cheeks(-.57,.015,.19,.28,.04);fins(-.73,5,.05,.075,.14);
      profile('padded-rear',[[.11,.043],[.63,.059],[.63,-.22],[.41,-.21],[.2,-.11]],.16,body,v.stock);
      bx('rear-sleeve',[.165,.24,.04],[0,-.08,.65],black,v.stock);
      if(v.mag) {
        for(const [key,g] of Object.entries(v.magSet||{})) {
          remove(g,/^(ammunition-box|magazine-floor|pressed-channel)$/);
          profile('armored-pack',[[-.16,.13],[.11,.13],[.16,-.13],[.08,-.17],[-.15,-.13]],.24,key==='standard'?body:dark,g);
          bx('pack-trim',[.248,.03,.20],[0,-.1,0],accent,g);
          if(key==='extendedMag')bx('pack-extension',[.23,.08,.23],[0,-.19,0],black,g);
        }
      }
      break;
    case 'warden': // classic long silhouette, separate shoulder block
      remove(root,/^(orange-stock|orange-receiver-bed|stock-grip-panel|stock-vent|rubber-butt-pad)$/);
      // The original toy-style orange/green shell should not remain visible
      // under a new marksman design. Change those residual decorative parts;
      // animated grip/bolt/magazine transforms are preserved.
      root.traverse(n=>{
        if(!n.isMesh || !n.material?.color)return;
        const c=n.material.color.getHex();
        if(c===0x71bb13||c===0xe87520)n.material=dark;
        if(c===0xaf263e)n.material=steel;
      });
      profile('long-target-frame',[[-.27,-.004],[.12,.004],[.36,-.018],[.42,-.082],[.18,-.124],[-.27,-.074]],.164);
      profile('high-clearance-tail',[[.43,.015],[.92,.025],[.93,-.245],[.72,-.285],[.51,-.17]],.12,dark);
      bx('cheek-platform',[.155,.065,.3],[0,.045,.7],body);
      bx('tail-pad',[.16,.27,.038],[0,-.1,.95],black);
      profile('precision-nose',[[-1.27,.071],[-.90,.069],[-.84,-.012],[-1.27,-.009]],.12,body);
      cheeks(-.05,-.035,.17,.29,.044);
      break;
    case 'oracle': // sleek narrow forward chassis, high rear rest
      replaceBody();replaceStock();
      profile('marksman-frame',[[-.45,.088],[.14,.097],[.18,-.04],[.025,-.1],[-.37,-.073]],.16);
      profile('slim-spine',[[-.86,.064],[-.37,.08],[-.41,-.053],[-.84,-.065]],.118,dark);
      for(const side of [-1,1])bx('side-rail',[.018,.032,.36],[side*.061,-.003,-.61],steel);
      profile('open-tail-upper',[[.1,.056],[.57,.085],[.65,.032],[.11,-.035]],.105,body,v.stock);
      profile('open-tail-lower',[[.11,-.055],[.59,-.185],[.64,-.17],[.63,-.21],[.16,-.093]],.08,body,v.stock);
      bx('tail-pad',[.12,.26,.034],[0,-.07,.65],black,v.stock);
      break;
    case 'sidekick': // slim angular compact pistol with a split upper
      remove(v.bolt,/^(slide-shell|slide-serration|ejection-port|barrel-hood)$/);
      remove(root,/^polymer-frame$/);
      profile('compact-upper',[[-.295,-.04],[-.27,.047],[-.15,.054],[.22,.032],[.23,-.042]],.126,dark,v.bolt);
      bx('upper-spine',[.10,.024,.37],[0,.047,-.025],accent,v.bolt);
      profile('feather-frame',[[-.36,-.015],[-.28,-.057],[-.09,-.08],[.13,-.045],[.10,.019]],.121);
      gripShell(.06,-.16,.107,.11,.12);
      break;
    case 'ember': // heavy sculpted block pistol
      remove(v.bolt,/^(slide-shell|slide-serration|ejection-port|barrel-hood)$/);
      remove(root,/^polymer-frame$/);
      profile('heavy-upper',[[-.31,-.043],[-.31,.036],[-.17,.066],[.20,.066],[.245,.023],[.22,-.055]],.184,body,v.bolt);
      for(const side of [-1,1])bx('beveled-flank',[.015,.034,.32],[side*.095,.014,-.05],steel,v.bolt);
      profile('recessed-lower',[[-.36,-.005],[-.31,-.086],[-.1,-.095],[.09,-.067],[.14,-.016],[.08,.016]],.163,black);
      gripShell(.08,-.165,.109,.10,.15);
      break;
    case 'scatter': // sport pump with sliding shell and hollow-tail frame
      replaceBody();replaceStock();
      profile('squared-pump-body',[[-.35,.07],[.11,.077],[.13,-.09],[-.29,-.09]],.17,body);
      remove(v.pump,/^(fore-end-shell|fore-end-groove)$/);
      profile('wide-slide',[[-.16,.04],[.15,.037],[.18,-.023],[.12,-.085],[-.13,-.085],[-.18,-.046]],.15,dark,v.pump);
      for(let i=0;i<4;i++)bx('slide-ridge',[.16,.035,.014],[0,-.06,-.12+i*.07],accent,v.pump);
      for(const s of [-1,1])bx('tail-twin-rail',[.03,.055,.45],[s*.04,-.055,.32],steel,v.stock);
      bx('tail-pad',[.12,.20,.028],[0,-.1,.59],black,v.stock);
      break;
    case 'maul': // heavy square action with round magazine casing
      replaceBody();replaceStock();
      profile('boxy-heavy-frame',[[-.49,.105],[.1,.105],[.15,-.07],[-.42,-.09]],.20);
      profile('armored-forebody',[[-.71,.056],[-.39,.068],[-.39,-.099],[-.71,-.061]],.20,dark);
      cheeks(-.55,.01,.2,.26,.052);
      profile('wide-tail',[[.1,.043],[.6,.035],[.62,-.22],[.40,-.22],[.12,-.075]],.14,black,v.stock);
      bx('tail-pad',[.15,.23,.035],[0,-.1,.63],dark,v.stock);
      if(v.mag)for(const [key,g] of Object.entries(v.magSet||{})){
        remove(g,/^(magazine-body|magazine-floor|pressed-channel)$/);
        const n=cyl('drum-housing',key==='standard'?.135:.164,.13,[0,-.04,0],body,g);n.rotation.y=Math.PI/2;n.rotation.x=0;
        n.rotation.z=Math.PI/2;
        bx('feed-block',[.105,.08,.15],[0,.09,0],black,g);
        bx('drum-side-band',[.15,.042,.23],[0,-.055,0],dark,g);
      }
      break;
    case 'raptor': // tall split futuristic rifle, open skeletal rear
      replaceBody();replaceStock();
      profile('swept-frame',[[-.56,.09],[-.20,.122],[.1,.085],[.15,-.06],[-.29,-.115],[-.55,-.067]],.18);
      for(const side of [-1,1]){
        bx('fork-upper',[.04,.055,.40],[side*.064,.053,-.68],dark);
        bx('fork-lower',[.04,.04,.32],[side*.064,-.058,-.62],body);
        bx('tail-spar',[.03,.04,.45],[side*.046,.018,.34],accent,v.stock);
      }
      bx('tail-pad',[.12,.18,.035],[0,-.045,.56],black,v.stock);
      break;
    case 'ion': // compact fantasy pulse-style sidearm silhouette
      remove(v.bolt,/^(slide-shell|slide-serration|ejection-port|barrel-hood)$/);
      remove(root,/^polymer-frame$/);
      profile('faceted-upper',[[-.31,-.045],[-.24,.036],[-.11,.063],[.22,.06],[.24,-.02],[.12,-.05]],.158,dark,v.bolt);
      bx('pulse-inset',[.13,.018,.31],[0,.061,-.045],accent,v.bolt);
      profile('squared-frame',[[-.36,.001],[-.36,-.084],[-.08,-.099],[.12,-.05],[.11,.018]],.15,body);
      gripShell(.07,-.16,.113,.10,.12);
      break;
    case 'bulwark': // full-bodied support game weapon with distinct low and wide pack 
      replaceBody();replaceStock();
      profile('fortified-frame',[[-.48,.088],[-.31,.12],[.12,.085],[.16,-.074],[-.40,-.11]],.255,dark);
      profile('wide-front-shell',[[-.83,.075],[-.40,.082],[-.42,-.085],[-.82,-.094]],.235);
      for(const side of [-1,1])for(let i=0;i<3;i++)bx('front-block',[.035,.075,.07],[side*.123,.008,-.52-i*.10],accent);
      profile('broad-rear',[[.12,.04],[.35,.072],[.69,.042],[.7,-.18],[.53,-.24],[.12,-.11]],.18,body,v.stock);
      bx('rear-pad',[.185,.22,.035],[0,-.065,.715],black,v.stock);
      break;
    default: throw new Error('Missing fictional model art '+id);
  }
  return v;
}
