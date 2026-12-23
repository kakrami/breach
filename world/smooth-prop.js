// Canonical visual meshes for sloped prop surfaces; conservative collision parts remain unchanged.
export function smoothPropMesh(THREE, visual, material) {
  const points=[];
  for(const face of visual.faces)for(let i=1;i<face.length-1;i++)
    for(const j of [face[0],face[i],face[i+1]])points.push(...visual.vertices[j]);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  const mesh=new THREE.Mesh(geometry,material.clone());
  mesh.material.side=THREE.DoubleSide;
  return mesh;
}
