// Geometry, environmental lighting and cinematic camera.
async function makeWorld(canvas) {
  const T=THREE, scene=new T.Scene(), camera=new T.PerspectiveCamera(42,1,.55,12000);
  const mirror=new T.PerspectiveCamera();
  const mesh=(g,m)=>{const object=new T.Mesh(g,m); scene.add(object); return object};
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:false});
  const small=innerWidth<760, lite=navigator.hardwareConcurrency<=4 || small;
  renderer.setClearColor(0x548faf);
  const loader=new T.TextureLoader();
  async function texture(name) {
    const map=await loader.loadAsync(POLAR_ASSETS[name]);
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),4);
    return map;
  }
  const [swell,relief,ridge]=await Promise.all(['swell','ice','range'].map(texture));
  ridge.wrapT=T.ClampToEdgeWrapping;
  ridge.wrapS=T.MirroredRepeatWrapping;
  await document.fonts.load('700 90px Expedition');
  const display=document.createElement('canvas');
  display.width=3072;display.height=564;
  const ctx=display.getContext('2d');
  const label=new T.CanvasTexture(display);
  label.generateMipmaps=false;
  label.minFilter=T.LinearFilter;
  function lettering(tracking) {
    const text='ANTARCTICA';
    ctx.clearRect(0,0,display.width,display.height);
    ctx.font='700 670px Expedition, sans-serif';
    ctx.fillStyle='white';
    const gap=tracking*670;
    const widths=[...text].map(chr=>ctx.measureText(chr).width);
    const width=widths.reduce((a,b)=>a+b)+gap*(text.length-1);
    const scale=display.width*.822/width;
    ctx.save();
    ctx.translate(display.width*.089,0);
    ctx.scale(scale,1);
    for(let i=0;i<text.length;i++){
      ctx.fillText(text[i],0,515);
      ctx.translate(widths[i]+gap,0);
    }
    ctx.restore();
    label.needsUpdate=true;
  }
  lettering(.059);
  const mirrorTarget=new T.WebGLRenderTarget(900,580);
  const U={};
  const uniformSet={swell,relief,ridge,lettering:label,time:0,dusk:0,aurora:0,
    mountainScale:7.2,titleFade:1,titleHeight:.22,titleCentre:.745,reflecting:0,
    resolution:new T.Vector2(),mirrorMatrix:new T.Matrix4(),
    mirrorMap:mirrorTarget.texture, vessel:new T.Vector2(), forwardDir:new T.Vector2()};
  for(const [key,value] of Object.entries(uniformSet))U[key]={value};
  const makeShader=(type,opts={})=>new T.ShaderMaterial({ uniforms:U,
    vertexShader:polarShaders[type+'Vertex'],fragmentShader:polarShaders[type],...opts });
  const sky=mesh(new T.BoxGeometry(2,2,2),makeShader('dome',{side:T.BackSide,depthWrite:false}));
  sky.frustumCulled=false;
  sky.renderOrder=15;
  const ocean=new T.PlaneGeometry(1400,1400,114,114);
  // Nonlinear spacing focuses geometry around the ship and near field.
  const coord=ocean.attributes.position;
  for(let i=0;i<coord.count;i++){
    for (const k of ['X','Y']){
      const x=coord['get'+k](i)/700;
      coord['set'+k](i,x*285+Math.pow(x,13)*7400);
    }
  }
  ocean.rotateX(-Math.PI*.5);
  const sea=mesh(ocean,makeShader('sea'));
  sea.frustumCulled=false;
  sea.renderOrder=8;
  const ice=buildPolarIce(T,scene,makeShader('ice',{side:T.DoubleSide}));
  U.topography={value:ice.top};
  const hemi=new T.HemisphereLight(0xddefff,0x7093ae,1.72);
  const sun=new T.DirectionalLight(0xfff9e8,2.45);
  sun.position.set(-260,320,195);
  scene.add(hemi,sun);
  const ship=buildShip(T);
  const windows=ship.getObjectByName('Glazing').material;
  const lights=new T.Group();
  const sprite=document.createElement('canvas');sprite.width=sprite.height=64;
  const s=sprite.getContext('2d'), light=s.createRadialGradient(32,32,0,32,32,32);
  light.addColorStop(0,'#ffffeb'); light.addColorStop(.09,'#ffdc87ed');
  light.addColorStop(.26,'#ffb64069');light.addColorStop(1,'#ff930000');
  s.fillStyle=light;s.fillRect(0,0,64,64);
  const lamp=new T.SpriteMaterial({map:new T.CanvasTexture(sprite),transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  for(let sign of [-1,1]){
    for(let [x,y,z,r] of [[39,10,6,11],[17,16,10,12],[3,15,10,9],[-19,9,10,11],[-41,7,9,7]]){
      const b=new T.Sprite(lamp);b.position.set(x,y,z*sign);b.scale.set(r,r,1);lights.add(b);
    }
  }
  ship.add(lights);
  ship.rotation.order='YXZ';
  scene.add(ship);
  
  renderer.shadowMap.enabled=!lite;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{near:200,far:680,left:-83,right:83,top:65,bottom:-65});
  sun.shadow.normalBias=.086;
  sun.shadow.bias=-.00035;
  const petrels=makeBirds(T, scene);
  const focals=[
    [8,8,0,313,.04,.134,.354,0,1.06,0],
    [-137,18,-65,205,.97,.117,.083,0,1.24,0],
    [25,11,0,133,.24,.188,.164,0,1.93,0],
    [-20,5,4,349,-.52,.07,.169,1,1.24,0],
    [13,6,3,321,.128,.078,.366,0,1.09,1]
  ];
  let active=0,pose=focals[0].slice(),src=pose.slice(),dst=pose.slice(),progress=1;
  let zoom=1,yaw=0,pitch=0,zoomTo=1,yawTo=0,pitchTo=0;
  let lift=0, moved=false, lastDrawing=0, lastTime=0, isMobile=false, count=0;
  let paused=false, photoMode=false,still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let frame=0,seconds=0;
  const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
  const lerp=(a,b,m)=>a+(b-a)*m;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const at=new T.Vector3(), reflectionPoint=new T.Vector3();
  const orange=new T.Color(0xffa367), gold=new T.Color(0xfff9ec), day=new T.Color(0xe0f5ff), night=new T.Color(0xffc8be);
  const markPoints=[new T.Vector3(29,20,0),new T.Vector3(-140,37,-65),new T.Vector3(140,33,-99)];
  const marker=new T.Vector3();

  const lampNight=new T.Color(0xffac44), lampDay=new T.Color(0x04121b);
  const coldSky=new T.Color(0x78c2ff),moon=new T.Color(0x9deeff);
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight, ratio=w/h;
    if(!w||!h)return;
    isMobile=ratio<.94;
    const max=lite?1650000:3340000;
    const scale=Math.min(devicePixelRatio || 1,2,Math.sqrt(max/w/h));
    renderer.setPixelRatio(scale);
    renderer.setSize(w,h,false);
    renderer.getDrawingBufferSize(U.resolution.value);
    camera.aspect=ratio;
    camera.fov=ratio<1.09 ? 50 : clamp(2*Math.atan(.63/ratio)*180/Math.PI,34,48);
    const mirrorScale=Math.min(scale,Math.sqrt((lite?320000:765000)/w/h));
    mirrorTarget.setSize(Math.round(w*mirrorScale),Math.round(h*mirrorScale));
    U.mountainScale.value=2.95/Math.tan(camera.fov*Math.PI/360);
    U.titleHeight.value=isMobile?.245*ratio:Math.min(.207,.139*ratio);
    U.titleCentre.value=isMobile?.755:.753;
    drawNow();
  }
  function choose(i){
    active=i;
    src=pose.slice();
    src[3]*=zoom; src[4]+=yaw; src[5]+=pitch;
    dst=focals[i].slice();
    while(dst[4]-src[4]>Math.PI)dst[4]-=Math.PI*2;
    while(dst[4]-src[4]<-Math.PI)dst[4]+=Math.PI*2;
    zoom=zoomTo=1; yaw=yawTo=pitch=pitchTo=0;
    moved=false; progress=0; drawNow();
  }
  function orbit(dx,dy) {
    yawTo-=dx*.0048;
    pitchTo=clamp(pitchTo+dy*.0034,.05-dst[5],.82-dst[5]);
    moved=true;drawNow();
  }
  function dolly(d) {
    zoomTo=clamp(zoomTo*d,active===2?.68:active===1?.91:.42,1.52);
    moved=true;drawNow();
  }
  function update(dt) {
    const k=still?1:1-Math.exp(-dt*11);
    yaw=lerp(yaw,yawTo,k);
    pitch=lerp(pitch,pitchTo,k);
    zoom=lerp(zoom,zoomTo,k);
    progress=still?1:Math.min(1,progress+dt*.49);
    const ease=progress*progress*(3-2*progress);
    for(let j=0;j<pose.length;j++)pose[j]=lerp(src[j],dst[j],ease);
    const [x,cy,z,r,az,elev,shift,dusk,mobileScale,aurora]=pose;
    const t=seconds;
    U.time.value=t; U.dusk.value=dusk; U.aurora.value=aurora;
    const offset=isMobile?Math.max(0,1-Math.abs(x-8)/20)*16:0;
    const breath=still?0:Math.sin(t*.116)*.011;
    const azim=az+yaw+breath, elevation=clamp(elev+pitch,.05,.82);
    const distance=r*zoom*(isMobile?mobileScale:1);
    at.set(x+offset,cy,z);
    camera.position.set(
      at.x+distance*Math.sin(azim)*Math.cos(elevation),
      at.y+distance*Math.sin(elevation),
      at.z+distance*Math.cos(azim)*Math.cos(elevation));
    // Lift the camera as it approaches elevated ice. The look-at point
    // stays anchored, so even a full orbit retains the selected subject.
    let clearance=0;
    for(let i=0;i<=28;i++){
      const s=i*.021;
      const x=lerp(camera.position.x,at.x,s),z=lerp(camera.position.z,at.z,s);
      const y=lerp(camera.position.y,at.y,s);
      const top=Math.max(ice.height(x,z),ice.height(x-4,z),ice.height(x+4,z),ice.height(x,z+4),ice.height(x,z-4));
      if(top>3)clearance=Math.max(clearance,(top+8-y)/(1-s));
    }
    lift=Math.max(clearance-5,lerp(lift,clearance,still?1:1-Math.exp(-dt*(clearance>lift?13:5))));
    camera.position.y+=lift;
    camera.lookAt(at);
    camera.updateProjectionMatrix();
    // An off-axis lens keeps the waterline and mast clear of navigation.
    const lens=shift*(.394/Math.tan(camera.fov*Math.PI/360))*(1-clamp(Math.abs(pitch)*3+Math.abs(Math.log(zoom))*.89,0,.93));
    camera.projectionMatrix.elements[9]+=lens;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
    const showTitle=active===0&&!photoMode&&!moved&&progress>.58;
    U.titleFade.value=lerp(U.titleFade.value,showTitle?1:0,still?1:Math.min(1,dt*6.7));
    if(U.titleFade.value<.002)U.titleFade.value=0;
    if(U.titleFade.value>.998)U.titleFade.value=1;
    ship.position.set(24+Math.sin(t*.071)*2.28,.09*Math.sin(t*1.28),Math.sin(t*.071)*1.09);
    ship.rotation.set(.009*Math.sin(t*.89),-.482+.009*Math.sin(t*.35),.005*Math.cos(t*.76),'YXZ');
    U.vessel.value.set(ship.position.x,ship.position.z);
    U.forwardDir.value.set(Math.cos(ship.rotation.y),-Math.sin(ship.rotation.y));
    ice.pack.position.y=Math.sin(.88*t)*.078;
    petrels(t);
    sun.color.copy(gold).lerp(orange,dusk);
    hemi.color.copy(day).lerp(night,dusk);
    sun.color.lerp(moon,aurora);
    hemi.color.lerp(coldSky,aurora);
    hemi.intensity=1.66-.68*dusk-1.01*aurora;
    sun.intensity=2.55-.48*dusk-1.86*aurora;
    lamp.opacity=aurora+.28*dusk;
    lights.visible=lamp.opacity>.01;
    windows.emissive.copy(lampDay).lerp(lampNight,aurora*.93+dusk*.18);
    markPoints[0].set(ship.position.x+17,41,ship.position.z-2);
  }
  let refresh=null;
  function render(){
    mirror.position.copy(camera.position); mirror.position.y*=-1;
    mirror.up.set(0,-1,0);
    reflectionPoint.copy(at);reflectionPoint.y*=-1;
    mirror.lookAt(reflectionPoint);
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    mirror.projectionMatrix.elements[9]*=-1;
    mirror.updateMatrixWorld();
    U.mirrorMatrix.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    sea.visible=false;
    U.reflecting.value=1;
    renderer.setRenderTarget(mirrorTarget);
    renderer.render(scene,mirror);
    sea.visible=true;
    U.reflecting.value=0;
    renderer.setRenderTarget(null);
    renderer.render(scene,camera);
    if(refresh) refresh(markPoints.map(v=>{
      marker.copy(v).project(camera);
      return [(marker.x*.5+.5)*100,(.5-marker.y*.5)*100,marker.z<1&&marker.z>0];
    }), progress, camera.position);
  }
  function drawNow(){if(!frame&&!document.hidden)frame=requestAnimationFrame(loop)}
  function loop(now){
    frame=0;
    if(document.hidden)return;
    if((now-lastDrawing)<(lite?31:16)&&count>0){drawNow();return;}
    const dt=lastTime?clamp((now-lastTime)*.001,.001,.12):.016;
    lastTime=lastDrawing=now;
    if(!still&&!paused) seconds+=dt;
    count++;
    update(dt);
    render();
    if(count===1)document.documentElement.classList.add('ready');
    const animating=progress<1||Math.abs(yaw-yawTo)+Math.abs(pitch-pitchTo)+Math.abs(zoom-zoomTo)>.0001|| (U.titleFade.value>0&&U.titleFade.value<1);
    if((!still&&!paused)||animating)drawNow();
  }
  reduced.addEventListener('change',()=>{still=reduced.matches;drawNow()});
  window.addEventListener('resize',resize);
  document.addEventListener('visibilitychange',()=>{lastTime=0;drawNow()});
  resize();
  return {choose,orbit,dolly, set markers(fn){refresh=fn;drawNow()},
    set paused(v){paused=v;drawNow()}, get paused(){return paused},
    set photo(v){photoMode=v;drawNow()},
    capture(){
      const title=U.titleFade.value;
      U.titleFade.value=0;
      render();
      U.titleFade.value=title;
      return canvas.toDataURL('image/jpeg',.96);
    }};
}

function makeBirds(T,scene){
  const birds=[];
  const coat=new T.MeshBasicMaterial({color:0xe7f2f5,side:T.DoubleSide});
  const dark=new T.MeshBasicMaterial({color:0x1b2f3c,side:T.DoubleSide});
  for(let i=0;i<9;i++){
    const g=new T.Group();
    const body=new T.Mesh(new T.SphereGeometry(.125,6,5),coat);
    body.scale.set(3.48,.8,1);
    g.add(body);
    const wings=[];
    for(const s of [1,-1]){
      const wing=new T.BufferGeometry();
      wing.setAttribute('position',new T.Float32BufferAttribute([
        .13,0,0, .258,.08,s*.69, -.38,.09,s*1.56, -.12,-.018,s*.84, -.17,0,0
      ],3));
      wing.setIndex([0,1,3,0,3,4,1,2,3]);
      wing.addGroup(0,6,0);wing.addGroup(6,3,1);
      const obj=new T.Mesh(wing,[coat,dark]);g.add(obj);wings.push(obj);
    }
    scene.add(g);birds.push({g,wings});
  }
  return t=>birds.forEach(({g,wings},i)=>{
    const k=(t*.058+i*.069);
    g.position.set(-22+89*Math.sin(k),74+Math.sin(t*.41+i*1.5)*6+i*2.2,33-88*Math.cos(k)+Math.sin(i*4.5)*23);
    g.rotation.set(Math.sin(k*4+i)*.33,-k-.22,.16*Math.cos(i*3+t*.47),'YXZ');
    wings[0].rotation.x=-(.29+Math.sin(t*5.3+i*1.4)*(.32+.33*Math.sin(t*.74+i)));
    wings[1].rotation.x=-wings[0].rotation.x;
  });
}
