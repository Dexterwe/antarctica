// Deterministic meshes. Each iceberg is lofted through corrugated rings,
// then shoulders and a broken crown. Flatter pieces share one indexed mesh.
function buildPolarIce(THREE, scene, material) {
  let seed=490902;
  function random() {
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return seed/4294967296;
  }
  const between=(a,b)=>a+(b-a)*random();
  const sq=x=>x*x;
  const table=Float32Array.from({length:65536},()=>random()-.5);
  function noise(x,y){
    const i=Math.floor(x), j=Math.floor(y);
    let a=x-i, b=y-j; a*=a*(3-2*a); b*=b*(3-2*b);
    const k=i+317*j;
    const lo=table[k&65535]*(1-a)+table[(k+1)&65535]*a;
    const hi=table[(k+317)&65535]*(1-a)+table[(k+318)&65535]*a;
    return lo+(hi-lo)*b;
  }
  function fb(x,y,count=5){
    let r=0, f=1;
    for(let k=0;k<count;k++){r+=f*noise(x,y); const a=x;x=x*1.76+y; y=y*1.76-a; f*=.535;}
    return r;
  }
  const sat=x=>Math.min(1,Math.max(0,x));
  const tau=2*Math.PI;
  // One topographic cache powers ice contact shadows, shore coloration
  // and camera clearance. It is rasterized once from the actual triangles.
  const span=768, grid=new Float32Array(span*span);
  const all=[];
  function addToGrid(g) {
    const pts=g.attributes.position.array,faces=g.index.array;
    for(let i=0;i<faces.length;i+=3) {
      const a=faces[i]*3,b=faces[i+1]*3,c=faces[i+2]*3;
      const ax=pts[a]+384,az=pts[a+2]+384,bx=pts[b]+384,bz=pts[b+2]+384,cx=pts[c]+384,cz=pts[c+2]+384;
      const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))), x1=Math.min(767,Math.floor(Math.max(ax,bx,cx)));
      const z0=Math.max(0,Math.ceil(Math.min(az,bz,cz))), z1=Math.min(767,Math.floor(Math.max(az,bz,cz)));
      if(x0>x1||z0>z1)continue;
      const det=(bx-ax)*(cz-az)-(bz-az)*(cx-ax);
      if(Math.abs(det)<.00001)continue;
      for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
        const u=((x-ax)*(cz-az)-(z-az)*(cx-ax))/det;
        const v=((bx-ax)*(z-az)-(bz-az)*(x-ax))/det;
        if(u<0||v<0||u+v>1)continue;
        const key=z*span+x;
        grid[key]=Math.max(grid[key],pts[a+1]*(1-u-v)+pts[b+1]*u+pts[c+1]*v);
      }
    }
  }
  function height(x,z) {
    const u=Math.round(x)+384,v=Math.round(z)+384;
    return u>=0&&v>=0&&u<span&&v<span ? grid[u+v*span] : 0;
  }
  let xyz=[],strata=[],indices=[];
  function commit(name) {
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    geometry.setAttribute('strata',new THREE.Float32BufferAttribute(strata,2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    const mesh=new THREE.Mesh(geometry,material);
    mesh.name=name;
    scene.add(mesh);
    all.push(geometry);
    addToGrid(geometry);
    xyz=[];strata=[];indices=[];
    return mesh;
  }
  function berg(x,z,rx,rz,h,angle,type='shelf',res=110) {
    const floe=type==='floe', peak=type==='spire', salt=between(3,300);
    const first=xyz.length/3, c=Math.cos(angle),s=Math.sin(angle);
    const walls=floe?2:Math.floor(res*.155), cap=floe?2:Math.floor(res*.121);
    const ruffle=peak?.31:floe?.265:.15;
    const shape=between(2.15,4.5);
    const sharp=x=>Math.sign(x)*Math.abs(x)**(2/shape);
    const drift=between(-.17,.17);
    for(let k=0;k<res;k++) {
      const angle=tau*k/res;
      const a=sharp(Math.cos(angle)), b=sharp(Math.sin(angle));
      const ripple=fb(2.42*a+salt,b*2.42,4);
      const outline=1+ruffle*ripple;
      const flute=noise(a*21+salt,b*21);
      const fall=fb(salt+a*6.7,b*6.7);
      const shoulder=1+(peak?.43:.171)*fb(a*2+salt,2*b+31)+.105*fall;
      for(let j=0;j<=walls+cap;j++) {
        const u=Math.min(1,j/walls),v=Math.max(0,(j-walls)/cap);
        const m=fb(a*5+salt+u*.39,b*5-u*1.26,4);
        const cuts=fb(a*17+b*7+salt+u*.6,b*16+u*1.1,3);
        const weight=floe?.135:.052;
        const erosion=1+weight*(m*1.7+cuts+flute)-.026*Math.exp(-sq((u-.21)/.109));
        const radius=outline*erosion*(1-v)*(1-u*(peak?.32:floe?.09:.08)+.07*Math.sin(u*2.71));
        const dx=a*radius+u*drift, dz=b*radius;
        const relief=fb(salt+dx*2.84,dz*3.41,5);
        const fracture=fb(dx*10+salt,dz*14,4);
        const cover=sat(v*4.3);
        const surface=shoulder*(1-cover)+cover*(1+relief*(peak?.45:.095)+fracture*.063);
        let height=h*(surface*(.995+.065*cuts*(1-cover))*(peak?.67:.91)
          +(peak?.44:.083)*Math.pow(Math.max(0,1-dx*dx-dz*dz),.8));
        if(!floe) {
          height*=1+.197*dx+.061*dz;
          if(peak)height*=1+.33*Math.exp(-sq((dx+.175)*6));
        }
        const y=j===0? -Math.max(.45,h*.19) : height*(u*1.17-.17);
        xyz.push(x+rx*dx*c-rz*dz*s,y,z+rx*dx*s+rz*dz*c);
        const cavity=.93+sat(1-v*7)*(.35*flute+.26*cuts+.22*m)+.16*relief;
        strata.push(sat(cavity),v);
        if(j<walls+cap) {
          const A=first+k*(walls+cap+1)+j,B=first+((k+1)%res)*(walls+cap+1)+j;
          indices.push(A,A+1,B,B,A+1,B+1);
        }
      }
    }
  }
  // The two groups frame the open channel. Heights and distances are in metres.
  berg(-208,-137,91,67,70,-.28,'spire',172);
  berg(-169,-119,84,36,29,.48,'shelf',142);
  berg(-235,-24,67,39,24,.25,'shelf',90);
  berg(-103,-105,36,29,13,.36,'shelf',65);
  berg(-102,-63,18,8,4,.1,'spire',48);
  const cliff=commit('West ice wall');
  berg(306,-206,149,61,39,-.17,'shelf',148);
  berg(330,-190,80,64,47,.36,'spire',104);
  berg(196,-107,65,46,21,-.27,'shelf',83);
  berg(107,-135,26,17,12,.21,'shelf',73);
  berg(181,26,26,13,11,.23,'spire',67);
  commit('East ice wall');
  for(let i=0;i<52;i++){
    const a=i*.48, r=between(480,1050);
    const w=between(6,85);
    berg(r*Math.sin(a),r*Math.cos(a),w,w*.49,w*between(.15,.75),a*2.2,random()<.6?'shelf':'spire',32);
  }
  commit('Distant ice');
  const pos=[
    [-110,95,14,6.2,1.7,-.43], [-80,113,6.2,3.5,1.1,.23], [-67,92,4,2,.6,.42],
    [89,92,18,9,2.2,.22], [103,76,5,9,1.6,.25], [48,137,9,4.8,1.5,.53],
    [-38,140,11,7,1.3,.13],[-22,107,3,1.4,.47,.46],[24,123,3.6,2.6,.56,.2]
  ];
  pos.forEach(p=>berg(...p,'floe',24));
  for(let i=0;i<850;i++){
    let x=between(-543,543),z=between(-440,410);
    if(i<360){ x=between(-300,300); z=between(-251,204); }
    if(Math.abs(z-.44*(x-19))<33 && x<95 && x>-191)continue;
    const size=between(.68,1.64)*(.25+Math.pow(random(),3.5)*5);
    berg(x,z,size,size*between(.43,.94),between(.12,.32)*size,between(0,tau),'floe',10);
  }
  const pack=commit('Sea ice');
  for(const mesh of all){
    const coords=mesh.attributes.position.array,info=mesh.attributes.strata.array;
    for(let i=0;i<coords.length;i+=3){
      const x=coords[i],y=coords[i+1],z=coords[i+2];
      if(y<0||Math.abs(x)>383||Math.abs(z)>383) continue;
      let light=1, enclosure=0;
      for(let k=2;k<102;k*=1.63) {
        const shade=height(x-k,z+k*.49)-y-k*.94;
        if(shade>0) light=Math.min(light,1-sat(shade/(k*.25+1)));
      }
      for(let k=0;k<6;k++){
        const a=k*Math.PI/3;
        enclosure+=sat((height(x+Math.cos(a)*7,z+Math.sin(a)*7)-y)/11);
      }
      info[i/3*2]*=1-.11*enclosure;
      info[i/3*2+1]=light;
    }
  }
  const shore=new Uint8Array(span*span);
  for(let k=0;k<grid.length;k++)shore[k]=Math.min(255,grid[k]*12);
  const top=new THREE.DataTexture(shore,span,span,THREE.RedFormat);
  top.generateMipmaps=true;top.minFilter=THREE.LinearMipMapLinearFilter;
  top.magFilter=THREE.LinearFilter; top.needsUpdate=true;
  return { cliff,pack,top,height };
}
