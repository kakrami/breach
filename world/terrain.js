import { smoothPropMesh } from './smooth-prop.js?v=4.14.100';
import { finishCover, dressPlants } from './field-art.js?v=4.14.100';
import { finishWalls } from './finish.js?v=4.14.100';
import { COVER, naturalParts } from '../collision-primitives.js?v=4.14.100';
import { BUILDING_MATERIALS } from '../object-catalog.js?v=4.14.100';
import { authoredYaw } from '../geometry-contract.js?v=4.14.100';
import { ladderFrame } from '../movement-model.js?v=4.14.100';
export function installTerrainSystem({
  mapsSystem,
  graphicsSystem,
  trajectorySystem,
  scenerySystem,
  terrainSystem,
}) {
  function addBoundaryWallsBatch(mat) {
    const transforms = mapsSystem.worldGeometry.STATIC_PARTS.filter((p) => p.role === 'arenaBoundary').map(
      (p) => ({
        x: p.x,
        y: (p.minY + p.maxY) / 2,
        z: p.z,
        sx: p.w,
        sy: p.maxY - p.minY,
        sz: p.d,
      }),
    );
    scenerySystem.addStaticInstancedMesh(new graphicsSystem.THREE.BoxGeometry(1, 1, 1), mat, transforms);
  }
  function addLaddersBatch() {
    if (!mapsSystem.LADDERS.length) return;
    const metal = scenerySystem.worldMat(0x8d8170, 'rustedMetal', 0.82, 0.35);
    for (const ladder of mapsSystem.LADDERS) {
      const frame = ladderFrame(ladder);
      if (!frame) continue;
      const g = new graphicsSystem.THREE.Group(),
        height = Math.max(0.8, ladder.topY - ladder.bottomY),
        cx = ladder.x + frame.nx * 0.05,
        cz = ladder.z + frame.nz * 0.05;
      g.position.set(cx, ladder.bottomY, cz);
      graphicsSystem.worldRoot.add(g);
      const horizontal = Math.abs(frame.tx) > 0.5;
      const railOffset = ladder.width * 0.43;
      for (const side of [-1, 1]) {
        const rail = new graphicsSystem.THREE.Mesh(
          new graphicsSystem.THREE.CylinderGeometry(0.045, 0.045, height, 8),
          metal,
        );
        rail.position.set(frame.tx * railOffset * side, height / 2, frame.tz * railOffset * side);
        g.add(rail);
      }
      const rungCount = Math.max(4, Math.floor(height / 0.34));
      for (let i = 0; i <= rungCount; i++) {
        const rung = new graphicsSystem.THREE.Mesh(
          new graphicsSystem.THREE.CylinderGeometry(0.032, 0.032, ladder.width * 0.9, 8),
          metal,
        );
        rung.position.y = 0.18 + (height - 0.36) * (i / rungCount);
        rung.quaternion.setFromUnitVectors(
          new graphicsSystem.THREE.Vector3(0, 1, 0),
          new graphicsSystem.THREE.Vector3(frame.tx, 0, frame.tz),
        );
        g.add(rung);
      }
    }
  }
  function authoredPropRole(role) {
    const r = String(role || '');
    if (['plasterWall', 'blueGate', 'stoneTrim', 'woodShutter', 'ochreWall', 'fabricCanopy', 'wallLantern', 'woodenCrate','supplyCase'].includes(r)) return r;
    if (r.startsWith('car') || r==='intactWheel') return r;
    if (r.includes('Wheel')) return 'wheel';
    if (r.startsWith('burntCar') || r.startsWith('burntBus'))
      return r.includes('Cabin') || r.includes('Upper') ? 'vehicleUpper' : 'vehicleBody';
    if (r.startsWith('fuelTank')) return 'fuelTank';
    if (r.startsWith('dumpster')) return 'dumpster';
    if (r.startsWith('checkpoint')) return 'checkpoint';
    if (r === 'sandbag') return 'sandbag';
    if (r === 'brokenWall') return 'brokenWall';
    if (['habitatPanel','habitatFrame','industrialPanel','steelFrame','warehousePanel','steelColumn','concretePanel','gratedDeck','metalParapet','loadingDoor','openingPier','openingHeader','windowSill'].includes(r)) return r;
    if (r === 'crate') return 'crate';
    if (r === 'pipe') return 'pipe';
    if (r === 'tank' || r === 'tankCap') return 'tank';
    if (r === 'shed') return 'shed';
    if (r === 'barrier' || r === 'boundary') return 'concrete';
    if (r === 'containerBlue') return 'containerBlue';
    if (r === 'containerRed') return 'containerRed';
    if (r === 'containerGreen') return 'containerGreen';
    if (r === 'containerTan') return 'containerTan';
    return 'default';
  }
  function authoredPropMaterials() {
    return {
      warehousePanel: scenerySystem.worldMat(0xa5b6b3, null,.82,.18),
      steelColumn: scenerySystem.worldMat(0x525b58,null,.73,.32),
      concretePanel: scenerySystem.worldMat(0xbab5a7,null,.96,0),
      gratedDeck: scenerySystem.worldMat(0x889592,null,.80,.30),
      metalParapet: scenerySystem.worldMat(0x697d78,null,.78,.24),
      loadingDoor: scenerySystem.worldMat(0x899b9b,null,.75,.23),
      openingPier: scenerySystem.worldMat(0xa7a398,null,.94,0),
      openingHeader: scenerySystem.worldMat(0x68716e,null,.82,.18),
      windowSill: scenerySystem.worldMat(0xafaba0,null,.94,0),
      wallLantern: scenerySystem.worldMat(0xffdfa5, null, 0.8, 0, { emissive: 0x704622, emissiveIntensity: 1.35 }),
      ochreWall: scenerySystem.worldMat(0xf4e1cc, 'plaster', 0.96, 0),
      fabricCanopy: scenerySystem.worldMat(0x667d87, 'sandbag', 1, 0),
      stoneTrim: scenerySystem.worldMat(0xe5d5be, 'stone', 0.96, 0),
      woodShutter: scenerySystem.worldMat(0xa89076, 'wood', 0.9, 0),
      plasterWall: scenerySystem.worldMat(0xfff0df, 'plaster', 0.96, 0),
      blueGate: scenerySystem.worldMat(0x356279, 'wood', 0.86, 0),
      habitatPanel: scenerySystem.worldMat(0xd9e0e1, 'paintedMetal', .62, .19),
      habitatFrame: scenerySystem.worldMat(0x546973, 'paintedMetal', .7, .24),
      industrialPanel: scenerySystem.worldMat(0x657e82, 'corrugatedMetal', .79, .14),
      steelFrame: scenerySystem.worldMat(0x39484c, 'paintedMetal', .73, .23),
      wheel: new graphicsSystem.THREE.MeshStandardMaterial({
        color: 0x111213,
        roughness: 1,
      }),
      intactWheel: new graphicsSystem.THREE.MeshStandardMaterial({color:0x202126,roughness:.88}),
      carPaintBlue: scenerySystem.worldMat(0x3f7090,null,.4,.25),
      carPaintRed: scenerySystem.worldMat(0x934c38,null,.42,.27),
      carPaintWhite: scenerySystem.worldMat(0xd6d9d7,null,.42,.23),
      carDarkTrim: scenerySystem.worldMat(0x353b40,null,.75,.10),
      carGlass: scenerySystem.worldMat(0x537482,null,.25,.24),
      carHeadlight: scenerySystem.worldMat(0xe3e9c7,null,.30,.05),
      carTailLight: scenerySystem.worldMat(0xba3830,null,.34,.05),
      carPlate: scenerySystem.worldMat(0xd9d7c8,null,.56,.02),
      vehicleBody: scenerySystem.worldMat(0x252728, 'charredMetal', 0.94, 0.12),
      vehicleUpper: scenerySystem.worldMat(0x5f4030, 'rustedMetal', 0.97, 0.04),
      fuelTank: scenerySystem.worldMat(0x485056, 'paintedMetal', 0.84, 0.18),
      dumpster: scenerySystem.worldMat(0x303438, 'charredMetal', 0.92, 0.12),
      checkpoint: scenerySystem.worldMat(0x76523a, 'rustedMetal', 0.96, 0.05),
      sandbag: scenerySystem.worldMat(0x8b7753, 'sandbag', 1, 0),
      brokenWall: scenerySystem.worldMat(0x8e8a80, 'concrete', 0.98, 0),
      crate: scenerySystem.worldMat(0xffffff, 'wood', 0.96, 0),
      woodenCrate: scenerySystem.worldMat(0xffffff, 'wood',.96,0),
      supplyCase: scenerySystem.worldMat(0xffffff, 'paintedMetal',.92,.05),
      pipe: scenerySystem.worldMat(0x6d665d, 'rustedMetal', 0.76, 0.18),
      tank: scenerySystem.worldMat(0x82755f, 'rustedMetal', 0.8, 0.12),
      shed: scenerySystem.worldMat(0x765744, 'corrugatedMetal', 0.88, 0.08),
      concrete: scenerySystem.worldMat(0x9a8b70, 'concrete', 0.96, 0),
      containerBlue: scenerySystem.worldMat(0x385f78, 'corrugatedMetal', 0.82, 0.06),
      containerRed: scenerySystem.worldMat(0x8a473f, 'corrugatedMetal', 0.84, 0.06),
      containerGreen: scenerySystem.worldMat(0x4f6d58, 'corrugatedMetal', 0.86, 0.06),
      containerTan: scenerySystem.worldMat(0x847457, 'corrugatedMetal', 0.88, 0.05),
      default: scenerySystem.worldMat(0x6f706d, 'concrete', 0.95, 0),
    };
  }
  function addCanonicalAuthoredStaticProps() {
    const parts = (mapsSystem.detailBaseGeometry||mapsSystem.worldGeometry)?.STATIC_PARTS;
    if (!Array.isArray(parts) || !parts.length) return false;
    const unitBox = new graphicsSystem.THREE.BoxGeometry(1, 1, 1),
      architecturalBox = unitBox.clone(),
      unitRound = new graphicsSystem.THREE.CylinderGeometry(1, 1, 1, COVER.round.sides),
      boxGroups = new Map(),
      roundGroups = new Map(), inclinedGroups = new Map(), archGroups = new Map();
    // Architectural faces have continuous light and material across separately
    // editable modules. The generic cover gradient is appropriate for crates,
    // but makes every horizontal masonry segment look like a separate block.
    const architecturalRoles = new Set(['plasterWall','ochreWall','stoneTrim','woodShutter','blueGate','warehousePanel','steelColumn','concretePanel','gratedDeck','metalParapet','loadingDoor']);
    const flatTint = geometry => {
      const colors = new Float32Array(geometry.getAttribute('position').count * 3).fill(1);
      geometry.setAttribute('color', new graphicsSystem.THREE.Float32BufferAttribute(colors, 3));
      return geometry;
    };
    flatTint(architecturalBox);
    const roleKey = authoredPropRole,
      materials = authoredPropMaterials(), wheelTransforms=[];
    const push = (map, key, t) => {
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(t);
    };
    for (const part of parts) {
      if (part.role === 'arenaBoundary') continue;
      if(part.inclinedVisual){
        const p=part.inclinedVisual, ratio=Math.round(p.lean/p.d*1000)/1000;
        push(inclinedGroups,ratio,{x:p.x,y:p.base+p.h/2,z:p.z,sx:p.w,sy:p.h,sz:p.d,ry:authoredYaw(p.rot)});
      }
      if(part.archVisual){
        const a=part.archVisual,key=[a.spring,a.rise].join(',');
        push(archGroups,key,{x:a.x,y:a.base,z:a.z,sx:a.w,sy:a.h,sz:a.d,ry:authoredYaw(a.rot)});
      }
      if(part.smoothVisual){
        const mesh=smoothPropMesh(graphicsSystem.THREE,part.smoothVisual,materials[roleKey(part.role)] || materials.default);
        mesh.userData.edibleId=part.edibleId;graphicsSystem.worldRoot.add(mesh);
      }
      // Editor uses its own placement and selection overlays for invisible volumes.
      if(part.hideRender||part.breakableId)continue;
      const key = roleKey(part.role),
        bottom = Number(part.minY ?? part.bottomY),
        top = Number(part.maxY ?? part.topY),
        h = top - bottom;
      if (!(h > 0)) continue;
      if(part.wheelAxis){
        const axial=part.wheelAxis==='z'?part.d:part.w,
          across=part.wheelAxis==='z'?part.w:part.d, yaw=authoredYaw(part.rot);
        wheelTransforms.push({x:part.x,y:(bottom+top)/2,z:part.z,
          edibleId:part.edibleId,sx:across,sy:axial,sz:h,ry:yaw+(part.wheelAxis==='x'?Math.PI/2:0),rx:Math.PI/2});
        continue;
      }
      if (part.type === 'round')
        push(roundGroups, key, {
          edibleId:part.edibleId,x: part.x,
          y: (bottom + top) / 2,
          z: part.z,
          sx: part.r,
          sy: h,
          sz: part.r,
        });
      else
        push(boxGroups, key, {
          edibleId:part.edibleId,x: part.x,
          y: (bottom + top) / 2,
          z: part.z,
          sx: part.w,
          sy: h,
          sz: part.d,
          ry: authoredYaw(part.rot),
        });
    }
    for(const transform of wheelTransforms){
      // Cylinder's local Y axle is turned onto the supplied world axle. Center hub
      // is a second smaller cylinder using the exact same transform.
      const T=graphicsSystem.THREE;
      const wheel=new T.Mesh(new T.CylinderGeometry(.5,.5,1,18),materials.intactWheel);
      wheel.position.set(transform.x,transform.y,transform.z);
      wheel.rotation.set(0,transform.ry,0);wheel.rotateX(transform.rx);
      wheel.scale.set(transform.sx,transform.sy,transform.sz);wheel.userData.edibleId=transform.edibleId;graphicsSystem.worldRoot.add(wheel);
      const hub=new T.Mesh(new T.CylinderGeometry(.31,.31,1.015,12),materials.carDarkTrim);
      hub.position.copy(wheel.position);hub.quaternion.copy(wheel.quaternion);hub.scale.copy(wheel.scale);hub.userData.edibleId=transform.edibleId;graphicsSystem.worldRoot.add(hub);
    }
    for (const [key, transforms] of boxGroups) {
      const batch = scenerySystem.addStaticInstancedMesh(
        architecturalRoles.has(key) ? architecturalBox : unitBox,
        materials[key] || materials.default,
        transforms,
      );
      finishCover(graphicsSystem.THREE, batch, key === 'crate' && mapsSystem.currentMapId !== 'moon' ? 'woodenCrate' : key === 'crate' ? 'supplyCase' : key);
    }
    for(const [key,transforms] of archGroups){
      const [spring,rise]=key.split(',').map(Number),T=graphicsSystem.THREE,shape=new T.Shape();
      shape.moveTo(-.5,1);shape.lineTo(.5,1);
      for(let i=0;i<=48;i++){
        const x=.5-i/48;shape.lineTo(x,spring+rise*Math.sqrt(Math.max(0,1-4*x*x)));
      }
      shape.closePath();
      const geo=new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false,curveSegments:1});
      geo.translate(0,0,-.5);geo.computeBoundingBox();geo.computeBoundingSphere();
      const batch=scenerySystem.addStaticInstancedMesh(flatTint(geo),materials.stoneTrim,transforms);
      finishCover(T,batch,'stoneTrim');
    }
    for(const [ratio,transforms] of inclinedGroups){
      const geo=new graphicsSystem.THREE.BoxGeometry(1,1,1);
      const pos=geo.getAttribute('position');
      for(let i=0;i<pos.count;i++)pos.setZ(i,pos.getZ(i)+pos.getY(i)*ratio);
      pos.needsUpdate=true; geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();
      const batch=scenerySystem.addStaticInstancedMesh(flatTint(geo),materials.stoneTrim,transforms);
      finishCover(graphicsSystem.THREE,batch,'stoneTrim');
    }
    for (const [key, transforms] of roundGroups)
      scenerySystem.addStaticInstancedMesh(unitRound, materials[key] || materials.default, transforms);
    return true;
  }
  function addStaticBoxesBatch(mat) {
    addCanonicalAuthoredStaticProps();
    for (const o of mapsSystem.STATIC_BOXES)
      trajectorySystem.mapObstacles.push({
        type: 'box',
        x: o.x,
        z: o.z,
        w: o.w,
        d: o.d,
        rot: o.rot || 0,
      });
  }
  function addPyramidsBatch(mat) {
    const transforms = [];
    for (const p of mapsSystem.PYRAMIDS) {
      const radius = p.base / Math.sqrt(2),
        ground = p.minY;
      transforms.push({
        x: p.x,
        y: ground + p.h / 2,
        z: p.z,
        ry: Math.PI / 4,
        sx: radius,
        sy: p.h,
        sz: radius,
      });
      trajectorySystem.mapObstacles.push({
        type: 'pyramid',
        x: p.x,
        z: p.z,
        base: p.base,
      });
    }
    const batch = scenerySystem.addStaticInstancedMesh(
      new graphicsSystem.THREE.ConeGeometry(1, 1, 4, 1),
      mat,
      transforms,
    );
    finishCover(graphicsSystem.THREE, batch, 'pyramid');
  }
  function naturalVisualBatches(objects, baseHeight) {
    const batches = {
      trunk: [],
      crown: [],
      bush: [],
      rock: [],
    };
    for (const o of objects)
      for (const part of naturalParts(o, baseHeight(o))) batches[part.shape].push({...part,edibleId:o.edibleId});
    return [batches.trunk, batches.crown, batches.bush, batches.rock];
  }
  function naturalVisualGeometries() {
    const { trunk, crown, bush, rock } = COVER;
    return [
      new graphicsSystem.THREE.CylinderGeometry(trunk.topRatio, 1, 1, trunk.sides),
      new graphicsSystem.THREE.ConeGeometry(1, 1, crown.sides),
      new graphicsSystem.THREE.SphereGeometry(1, bush.sides, bush.rings),
      new graphicsSystem.THREE.CylinderGeometry(rock.topRatio, 1, 1, rock.sides, 2, false),
    ];
  }
  function addNaturalObstaclesBatch(trunkMat, leafMat, bushMat, rockMat) {
    const batches = naturalVisualBatches((mapsSystem.detailBaseGeometry||mapsSystem.worldGeometry).NATURAL_OBSTACLES, (o) =>
        mapsSystem.naturalGroundBase(o.type, o.x, o.z, o.r),
      ),
      geometries = naturalVisualGeometries(),
      materials = [trunkMat, leafMat, bushMat, rockMat];
    for (const o of mapsSystem.NATURAL_OBSTACLES)
      trajectorySystem.mapObstacles.push({
        type: o.type,
        x: o.x,
        z: o.z,
        r: o.r,
        h: o.h,
      });
    dressPlants(graphicsSystem.THREE, batches, materials, scenerySystem);
    for (let i = 0; i < 4; i++) {
      const batch = scenerySystem.addStaticInstancedMesh(
        geometries[i],
        materials[i],
        batches[i],
        i >= 2
          ? {
              castShadow: false,
              receiveShadow: false,
            }
          : {},
      );
      if (i === 3) finishCover(graphicsSystem.THREE, batch, 'rock');
    }
  }
  function addBuildingsBatch() {
    const unitBox = new graphicsSystem.THREE.BoxGeometry(1, 1, 1);
    for (let index = 0; index < mapsSystem.BUILDINGS.length; index++) {
      const b = mapsSystem.BUILDINGS[index],
        geometry = mapsSystem.BUILDING_GEOMETRY[index];
      const buildingStyle = BUILDING_MATERIALS[b.style] || BUILDING_MATERIALS.industrial;
      const materials = {
        wall: scenerySystem.worldMat(
          buildingStyle
            ? buildingStyle[0]
            : mapsSystem.currentMapId === 'rig'
              ? b.tall
                ? 0x6f6250
                : 0x89735b
              : mapsSystem.currentMapId === 'depot'
                ? b.tall
                  ? 0x7d8589
                  : 0x919698
                : b.tall
                  ? 0x929aa0
                  : 0xa8adb0,
          scenerySystem.buildingWallTexture(b.style),
          0.92,
          b.style === 'industrial' || b.style === 'warehouse' ? 0.05 : 0,
        ),
        trim: scenerySystem.worldMat(
          buildingStyle
            ? buildingStyle[1]
            : mapsSystem.currentMapId === 'rig'
              ? b.tall
                ? 0x3b3229
                : 0x514336
              : mapsSystem.currentMapId === 'depot'
                ? b.tall
                  ? 0x30383d
                  : 0x41494e
                : b.tall
                  ? 0x39444d
                  : 0x4f5961,
          'paintedMetal',
          0.78,
          0.1,
        ),
        floor: scenerySystem.worldMat(
          buildingStyle
            ? buildingStyle[2]
            : mapsSystem.currentMapId === 'rig'
              ? 0x5b5145
              : mapsSystem.currentMapId === 'depot'
                ? 0x5d6264
                : 0x6d7478,
          'concrete',
          0.97,
          0,
        ),
      };
      const groups = {
        wall: [],
        trim: [],
        floor: [],
      };
      for (const part of geometry.parts) {
        if(part.smoothVisual){
          const mesh=smoothPropMesh(graphicsSystem.THREE,part.smoothVisual,materials.trim);
          graphicsSystem.worldRoot.add(mesh);
        }
        if(part.hideRender)continue;
        const h = part.topY - part.bottomY,
          key =
            part.role === 'wall'
              ? 'wall'
              : part.role === 'trim' ||
                  part.role === 'rail' ||
                  part.role === 'roof' || part.role === 'roofPitch' || part.role === 'awning' ||
                  part.role === 'stairSide'
                ? 'trim'
                : 'floor';
        groups[key].push({
          x: part.x,
          y: (part.bottomY + part.topY) / 2,
          z: part.z,
          sx: part.w,
          sy: h,
          sz: part.d,
          ry: authoredYaw(part.rot),
        });
      }
      for (const key of ['wall', 'trim', 'floor']) {
        const batch = scenerySystem.addStaticInstancedMesh(unitBox, materials[key], groups[key]);
        if (batch && key === 'wall' && ['depot','rig'].includes(mapsSystem.currentMapId)) {
          const base = Math.min(...geometry.parts.filter((p) => p.role === 'wall').map((p) => p.bottomY));
          finishWalls(graphicsSystem.THREE, batch.material, index, base, b.floorH || 3.2);
        }
      }
      trajectorySystem.mapObstacles.push({
        type: 'box',
        x: b.x,
        z: b.z,
        w: b.w,
        d: b.d,
        rot: b.rot || 0,
      });
    }
    const elevationRoles = new Set(['platform', 'overpass', 'overpassSupport', 'rampStep', 'stairStep']),
      elevationTransforms = [];
    for (const part of (mapsSystem.worldGeometry.ELEVATION_GEOMETRY || []).flatMap((g) => g.parts))
      if (elevationRoles.has(part.role))
        elevationTransforms.push({
          x: part.x,
          y: (part.bottomY + part.topY) / 2,
          z: part.z,
          sx: part.w,
          sy: part.topY - part.bottomY,
          sz: part.d,
          ry: authoredYaw(part.rot),
        });
    if (elevationTransforms.length) {
      // Masonry map templates retain a matching stair/terrace finish when
      // opened, edited, or uploaded as a custom map.
      const masonry = (mapsSystem.worldGeometry.STATIC_BOXES || []).some(
        (part) => part.kind === 'stoneArch' || part.kind === 'sandstonePillar',
      );
      scenerySystem.addStaticInstancedMesh(
        unitBox,
        masonry ? scenerySystem.worldMat(0xc8ad86, 'stone', 0.96, 0)
                : scenerySystem.worldMat(0x68757c, 'concrete', 0.92, 0.03),
        elevationTransforms,
      );
    }
  }
  function addMarkersBatch(mat) {
    const transforms = [];
    for (const [x, z] of [
      [-102, -102],
      [102, -102],
      [-102, 102],
      [102, 102],
      [0, -108],
      [108, 0],
      [0, 108],
      [-108, 0],
    ])
      transforms.push({
        x,
        y: mapsSystem.terrainHeight(x, z) + 2.6,
        z,
      });
    scenerySystem.addStaticInstancedMesh(
      new graphicsSystem.THREE.CylinderGeometry(0.28, 0.4, 5.2, 10),
      mat,
      transforms,
      {
        castShadow: false,
        receiveShadow: false,
      },
    );
  }
  Object.assign(terrainSystem, {
    addBoundaryWallsBatch,
    addLaddersBatch,
    authoredPropRole,
    authoredPropMaterials,
    addStaticBoxesBatch,
    addPyramidsBatch,
    naturalVisualBatches,
    naturalVisualGeometries,
    addNaturalObstaclesBatch,
    addBuildingsBatch,
    addMarkersBatch,
  });
}
