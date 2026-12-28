// Extend the exact perimeter of the rotated terrain plane for elevated views.
// Share the ground shader and repeating UVs. No collision or gameplay surface.
export function terrainApron(T, ground) {
  const {position:p,color,uv,normal,sandstone}=ground.geometry.attributes;
  const n=ground.geometry.parameters.widthSegments, stride=n+1, edge=[];
  for(let i=0;i<n;i++) edge.push(i);
  for(let i=0;i<n;i++) edge.push(n+i*stride);
  for(let i=0;i<n;i++) edge.push(stride*stride-1-i);
  for(let i=0;i<n;i++) edge.push((n-i)*stride);
  const pos=[],rgb=[],tex=[],norm=[],sand=[],indices=[],count=edge.length;
  const half=ground.geometry.parameters.width/2;
  // The last ring extends beyond the chase camera's far plane.
  for(const [gap,shade] of [[0,1],[7,.56],[32,.27],[460,.2]]){
    const scale=1+gap/half;
    for(const i of edge){
      pos.push(p.getX(i)*scale,p.getY(i)*scale,p.getZ(i)-Math.min(gap*.18,5));
      rgb.push(color.getX(i)*shade,color.getY(i)*shade,color.getZ(i)*shade);
      tex.push(.5+(uv.getX(i)-.5)*scale,.5+(uv.getY(i)-.5)*scale);
      norm.push(normal.getX(i),normal.getY(i),normal.getZ(i));
      sand.push(sandstone.getX(i));
    }
  }
  for(let r=0;r<3;r++)for(let i=0;i<count;i++){
    const a=r*count+i,b=r*count+(i+1)%count;
    indices.push(a,b,a+count,b,b+count,a+count);
  }
  const geo=new T.BufferGeometry();
  for(const [key,data,size] of [['position',pos,3],['normal',norm,3],['color',rgb,3],['uv',tex,2],['sandstone',sand,1]])
    geo.setAttribute(key,new T.Float32BufferAttribute(data,size));
  geo.setIndex(indices);
  const mesh=new T.Mesh(geo,ground.material);
  mesh.visible=false;
  ground.add(mesh);
  return mesh;
}
