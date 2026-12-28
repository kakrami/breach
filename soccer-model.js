import {buildMeleeModel} from './melee-model.js?v=4.14.118';
export function soccerBallModel(T){const ball=buildMeleeModel(T,'soccerBall');ball.scale.setScalar(.31);return ball;}
const digitSegments={'1':[1,2],'0':[0,1,2,3,4,5],'7':[0,1,2]};
export function soccerLegModel(T,left=true,plain=false){
  const root=new T.Group(),skin=new T.MeshStandardMaterial({color:0xb98c66,roughness:.8}),main=new T.MeshStandardMaterial({color:plain?0x50585e:left?0xf3f5f6:0xaf263e,roughness:.75}),trim=new T.MeshStandardMaterial({color:plain?0x777d82:left?0x68b8ed:0x16754a,roughness:.75}),bootMat=new T.MeshStandardMaterial({color:left?0x243447:0x1c2724,roughness:.48}),numberMat=new T.MeshStandardMaterial({color:left?0x17293c:0xffe5a4});
  const mesh=(geometry,material,x,y,z)=>{const o=new T.Mesh(geometry,material);o.position.set(x,y,z);root.add(o);return o;};
  const box=(w,h,d,m,x,y,z)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z);
  mesh(new T.CylinderGeometry(.145,.13,.30,16),main,0,.57,0);
  box(.025,.27,.05,trim,left?-.14:.14,.57,0);
  box(.024,.27,.05,trim,left?-.115:.115,.57,.08);
  mesh(new T.CylinderGeometry(.10,.086,.23,14),skin,0,.31,0);
  mesh(new T.CylinderGeometry(.087,.066,.35,14),trim,0,.06,0);
  mesh(new T.CylinderGeometry(.090,.090,.04,14),main,0,.22,0);
  mesh(new T.CylinderGeometry(.083,.083,.023,14),main,0,.178,0);
  const boot=mesh(new T.SphereGeometry(.12,16,10),bootMat,0,-.16,-.075);boot.scale.set(.74,.63,1.62);
  box(.15,.024,.26,trim,0,-.226,-.07);
  for(const x of [-.048,.048])for(const z of [-.15,-.04])box(.026,.031,.027,bootMat,x,-.246,z);
  // Geometric numerals, no canvas texture dependency; printed on front/outside of shorts.
  const digits=plain?'':left?'10':'7',seg=[[0,.042,.05,.012],[.025,.022,.012,.045],[.025,-.022,.012,.045],[0,-.042,.05,.012],[-.025,-.022,.012,.045],[-.025,.022,.012,.045],[0,0,.05,.012]];
  for(let i=0;i<digits.length;i++)for(const j of digitSegments[digits[i]]){const [x,y,w,h]=seg[j];box(w,h,.004,numberMat,x+(i-(digits.length-1)/2)*.068,.58+y,.144);}
  return root;
}
export function soccerWeaponView(T){
  const group=new T.Group(),ball=soccerBallModel(T),left=soccerLegModel(T,true),right=soccerLegModel(T,false),plain=soccerLegModel(T,true,true);
  group.add(ball,left,right,plain);ball.userData.previewSkip=true;plain.position.set(0,-.36,.22);left.position.set(0,-.36,.22);right.position.set(0,-.36,.22);ball.position.set(0,.03,-.14);
  right.visible=left.visible=false;
  return {id:'soccerBall',group,ball,legs:{messiFoot:left,cristianoFoot:right,plain},mount:{y:0,z:0,handZ:0,handY:0},hands:{},detail(){}};
}
