// R/V Aurora. Model coordinates are metres, X forward, Y up, Z starboard.
// All static fittings are batched by surface finish, independent of detail count.
window.buildShip = function buildShip(THREE) {
  'use strict';
  const ship = new THREE.Group();
  ship.name = 'Aurora';
  const white = 0xf8fbfc, alloy = 0xc8d4da, blue = 0x263f54, steel = 0x627a85;
  const deck = 0x587584, red = 0xff511c, vermilion = 0xf63612, black = 0x101f2d;
  const ink = 0x081626, glass = 0x12394b, yellow = 0xffad27, orange = 0xff6620;
  const finishes = [
    new THREE.MeshStandardMaterial({roughness:.64,metalness:.035}),
    new THREE.MeshStandardMaterial({roughness:.23,metalness:.12,emissive:0x04121b}),
    new THREE.MeshBasicMaterial()
  ];
  const buffers = finishes.map(() => ({xyz:[], normal:[], rgb:[], indices:[]}));
  const palette = new Map();
  function color(c) {
    if (!palette.has(c)) palette.set(c, new THREE.Color(c));
    return palette.get(c);
  }
  const add = (a,b) => [a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const sub = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const mul = (a,f) => [a[0]*f,a[1]*f,a[2]*f];
  const unit = a => mul(a,1/(Math.hypot(...a)||1));
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const lerp = (a,b,t) => add(a,mul(sub(b,a),t));
  const smooth = (a,b,x) => {
    const t = Math.max(0,Math.min(1,(x-a)/(b-a)));
    return t*t*(3-2*t);
  };
  const sides = [1,-1];
  const tau = Math.PI*2;
  function surface(points,c,batch=0,shade=null,normals=null) {
    const buf = buffers[batch], index = buf.xyz.length/3;
    const face = normals ? null : unit(cross(sub(points[1],points[0]),sub(points[2],points[0])));
    const rgb = color(c);
    for (let i=0; i<points.length; i++) {
      buf.xyz.push(...points[i]);
      buf.normal.push(...(normals ? normals[i] : face));
      const factor = shade ? shade[i] : 1;
      buf.rgb.push(rgb.r*factor,rgb.g*factor,rgb.b*factor);
      if (i>1) buf.indices.push(index,index+i-1,index+i);
    }
  }
  function join(a,b,c,batch=0,light=[.87,.87,1,1]) {
    a.forEach((p,i)=>{
      const j=(i+1)%a.length;
      surface([p,a[j],b[j],b[i]],c,batch,light);
    });
  }
  function solid(a,b,c,batch=0) {
    join(a,b,c,batch); surface(a,c,batch); surface(b,c,batch);
  }
  function box(x,y,z,l,h,w,c,batch=0) {
    function rect(v) {return [[x-l/2,v,z-w/2],[x+l/2,v,z-w/2],[x+l/2,v,z+w/2],[x-l/2,v,z+w/2]]}
    solid(rect(y-h/2),rect(y+h/2),c,batch);
  }
  function rim(x0,x1,y,z,w,b=.55) {
    return [[x0+b,y,z-w],[x1-b,y,z-w],[x1,y,z-w+b],[x1,y,z+w-b],
      [x1-b,y,z+w],[x0+b,y,z+w],[x0,y,z+w-b],[x0,y,z-w+b]];
  }
  function deckhouse(x0,x1,y,h,w,b,c,z=0,sweep=0) {
    solid(rim(x0,x1,y,z,w,b),rim(x0+sweep,x1+sweep,y+h,z,w,b),c);
  }
  function beam(a,b,r,c,n=7,r2=r,finish=0) {
    const d = unit(sub(b,a));
    const e = unit(cross(d,Math.abs(d[2])>.99 ? [0,1,0] : [0,0,1])), f = cross(d,e);
    const dir = Array.from({length:n},(_,i)=>add(mul(e,Math.cos(tau*i/n)),mul(f,Math.sin(tau*i/n))));
    const head = dir.map(v=>add(a,mul(v,r))), tail = dir.map(v=>add(b,mul(v,r2)));
    for (let i=0;i<n;i++) {
      const j=(i+1)%n;
      surface([head[i],head[j],tail[j],tail[i]],c,finish,null,n>=7?[dir[i],dir[j],dir[j],dir[i]]:null);
    }
    surface(head,c,finish); surface(tail,c,finish);
  }
  const post = (x,y,z,h,r,c,n=9,r2=r)=>beam([x,y,z],[x,y+h,z],r,c,n,r2);
  function pod(x,y,z,a,b,c,paint,n=12,k=8) {
    let prev;
    for (let j=0; j<=k; j++) {
      const v = (j/k-.5)*Math.PI, row=[], normals=[];
      for (let i=0;i<n;i++) {
        const u = tau*i/n, p = Math.cos(v)*Math.cos(u), q = Math.sin(v), r = Math.cos(v)*Math.sin(u);
        row.push([x+a*p,y+b*q,z+c*r]);
        normals.push(unit([p/a,q/b,r/c]));
      }
      if (j>0) for (let i=0;i<n;i++) {
        const next=(i+1)%n;
        surface([prev.row[i],row[i],row[next],prev.row[next]],paint,0,null,
          [prev.normals[i],normals[i],normals[next],prev.normals[next]]);
      }
      prev={row,normals};
    }
  }
  function rail(a,b,c=white,h=1,count=0) {
    const n = count || Math.ceil(Math.hypot(...sub(a,b))/2.25);
    for (let i=0;i<=n;i++) {
      const p=lerp(a,b,i/n);
      beam(p,add(p,[0,h,0]),.052,c,4);
    }
    for (const level of [.49,1]) {
      const off=[0,h*level,0];
      beam(add(a,off),add(b,off),level===1?.052:.031,c,4);
    }
  }

  // Interpolate rounded stations through the broad, reinforced hull.
  const stations=[[-50,6.1],[-49.8,7],[-49.25,7.96],[-48,8.87],[-46,9.43],[-42,9.8],
    [-35,10.02],[-21,10.18],[-6,10.23],[6,10.23],[17,10.17],[23,9.96],
    [28,9.43],[34,8.47],[38,7.32],[42,5.77],[45,4.11],[47.5,2.43],[49,1.25],[49.7,.64],[50,0]];
  function width(x) {
    let i=1;
    while (i<stations.length-1 && x>stations[i][0]) i++;
    const a=stations[i-1],b=stations[i];
    return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);
  }
  const sheer = x => 5.4+1.95*smooth(-16,-9,x)+.34*smooth(-9,26,x)+2.2*Math.max(0,(x-22)/28)**2;
  const profile = [
    [-4.6, .57, 10, 3.4, ink], [-3.6, .84, 8.6, 2.45, ink], [-2,.96,7,1.5,0x122838],
    [-.3,.989,5.8,.77,0x182e3f],[.72,.994,5.22,.46,0xb32014],
    [.96,.996,5.08,.36,vermilion],[2.65,.999,4,.16,red],
    [4.9,1,2.85,.05,red], ['top',1,0,0,red]
  ];
  const stationsX=[...new Set(stations.map(([x])=>x).concat(
    [-16,-15,-14,-13,-12,-11,-10,-9,25,31,36,40,44]))].sort((a,b)=>a-b);
  const outline=(x,s,[h,wide,forward,back])=>[
    x-smooth(17,50,x)*forward+smooth(-33,-50,x)*back,
    h==='top'?sheer(x):h, s*width(x)*wide];
  for (const s of sides) {
    for (let i=0; i<stationsX.length-1; i++) {
      const u=stationsX[i], v=stationsX[i+1];
      for (let j=1;j<profile.length;j++) {
        const a=outline(u,s,profile[j-1]),b=outline(v,s,profile[j-1]);
        const d=outline(u,s,profile[j]),c=outline(v,s,profile[j]);
        const normal = (k,level) => {
          const left=stationsX[Math.max(0,k-1)],right=stationsX[Math.min(stationsX.length-1,k+1)];
          const tangent=sub(outline(right,s,profile[level]),outline(left,s,profile[level]));
          return unit(cross(tangent,sub(lerp(d,c,k===i?0:1),lerp(a,b,k===i?0:1))));
        };
        surface([a,b,c,d],profile[j-1][4],0,j===5?[.77,.77,1,1]:null,
          [normal(i,j-1),normal(i+1,j-1),normal(i+1,j),normal(i,j)]);
      }
      const p=outline(u,s,profile.at(-1)),q=outline(v,s,profile.at(-1));
      surface([p,q,[v,q[1],0],[u,p[1],0]],deck);
      beam(p,q,.105,0x702d25,5);
      if (u>=-48 && v<=49) rail(p,q,white,.85);
    }
  }
  for(let j=1;j<profile.length;j++) {
    surface([outline(-50,1,profile[j-1]),outline(-50,-1,profile[j-1]),outline(-50,-1,profile[j]),outline(-50,1,profile[j])],profile[j-1][4]);
  }
  rail([-50,5.4,-6],[-50,5.4,6]);
  for (const s of sides) {
    // Scuppers, portholes, draft marks, shadowed utility ports and rub strips.
    for (let x=-41;x<=22;x+=2.45) {
      const y=x<-13?4.51:6.48;
      const z=s*(width(x)+.009);
      if(x<-14 && Math.round(x)%3===0) {
        box(x,y,z,1.42,.41,.09,ink);
        box(x,y,z+s*.06,.11,.43,.06,alloy);
      } else if (x>=-9 || x<-25) {
        beam([x,y,z],[x,y,z+s*.08],.235,0xc73520,10);
        beam([x,y,z+s*.08],[x,y,z+s*.12],.18,black,10);
      }
    }
    for (const x of [-43,-17,22,34]) {
      for (let i=0; i<8; i++) {
        const u=x-3*smooth(17,50,x)*(1-i/10);
        box(u,1.11+i*.26,s*(width(x)+.06),i%2?.21:.45,.065,.14,white);
      }
    }
    for (let i=0;i<5;i++) box(-13.5+i*1.22,3.83,s*10.23,.94,1.34,.13,blue);
    for (let j=0;j<3;j++) box(-11.04,3.4+.45*j,s*10.31,5.94,.055,.05,steel);
    beam([-34,1,s*9.99],[15,1,s*10.16],.075,0x7e231b,4);
    beam([34,5.92,s*7.1],[34,5.92,s*8.23],.62,vermilion,12);
    beam([34,5.92,s*8.19],[34,5.92,s*8.3],.48,ink,12);
    for(let i=0;i<4;i++) {
      const x=31+i*2.6;
      beam([x-.29,sheer(x)-.92,s*width(x-.24)],[x+.3,sheer(x)-.92,s*width(x+.32)],.22,black,8);
    }
  }

  // Accommodation decks with recessed window rows and exposed walkways.
  function windows(x0,x1,y,w,size=1.12,spacing=2.21,s=1) {
    for(let x=x0;x<x1;x+=spacing) {
      box(x,y,w*s,size+.19,1.1,.08,steel);
      box(x,y,(w+.047)*s,size,.94,.07,glass,1);
    }
  }
  deckhouse(-21,26,5.34,2.33,8.77,1.32,white);
  deckhouse(-21.42,26.55,7.67,.23,9.24,1.49,alloy);
  for(const s of sides) {
    windows(-19.1,-16,6.52,8.8,1.1,1.95,s);
    rail([-20,7.9,s*9.22],[-14.2,7.9,s*9.22]);
  }
  const floors=[
    [-17.1,27.52,7.9,8.46,1.77],
    [-12.4,25.78,10.6,7.83,1.48],
    [-7.9,24,13.3,6.98,1.27]
  ];
  for(const [i,[a,b,y,w,bevel]] of floors.entries()) {
    deckhouse(a,b,y,2.51,w,bevel,white);
    deckhouse(a-.48,b+.52,y+2.51,.19,w+.55,bevel,alloy);
    deckhouse(a-.52,b+.55,y+2.53,.12,w+.59,bevel,white);
    for (const s of sides) {
      rail([a+bevel-.52,y+2.7,(w+.54)*s],[b-bevel+.44,y+2.7,(w+.54)*s]);
      box((a+b)/2,y+2.42,w*s,b-a-2*bevel,.17,.09,0x9eafb8);
      windows(i===0?-13.45:i===1?-9.9:-5.75, i===0?2:0, y+1.36,w,.99,1.91,s);
      windows(6.15,b-bevel-.5,y+1.36,w,1.13,2.02,s);
      box(3.58,y+1.02,(w+.027)*s,1.15,2.04,.09,alloy);
      box(3.58,y+1.58,(w+.096)*s,.64,.42,.07,glass,1);
      box(3.58,y+2.28,(w+.135)*s,.64,.11,.12,0xffefa3,2);
      for(let k=1; k<6; k++) {
        box(a+bevel+.19,y+.48+k*.26,(w+.065)*s,.73,.14,.1,steel);
      }
    }
    for(let z=-4.5; z<5;z+=1.85) {
      box(b+.02,y+1.34,z,.11,1.08,1.22,glass,1);
      box(a-.02,y+1.34,z,.11,1.08,.92,glass,1);
    }
    rail([b+.46,y+2.7,-w+bevel],[b+.46,y+2.7,w-bevel]);
    rail([a-.46,y+2.7,-w+bevel],[a-.46,y+2.7,w-bevel]);
  }
  // Raked wraparound glazing and overhanging bridge wings.
  deckhouse(7,26,15.83,.35,10.16,2.75,white);
  deckhouse(8.1,25.4,16.15,.58,9.55,2.48,white);
  const lower=rim(8.1,25.4,16.73,0,9.55,2.48),upper=rim(7.88,26.45,18.61,0,9.84,2.58);
  join(lower,upper,0x19465a,1,[.41,.44,1.15,1.15]);
  lower.forEach((p,i)=>{
    const j=(i+1)%lower.length;
    const n=Math.ceil(Math.hypot(...sub(p,lower[j]))/1.8);
    for(let k=0;k<n;k++) {
      beam(lerp(p,lower[j],k/n),lerp(upper[i],upper[j],k/n),k===0?.105:.065,k===0?white:steel,5);
    }
  });
  deckhouse(7.58,26.81,18.61,.34,10.18,2.7,white);
  deckhouse(7.72,26.6,18.95,.1,10.06,2.69,blue);
  for (const s of sides) {
    rail([10.39,19.04,s*9.91],[23.76,19.04,s*9.91],alloy,.79);
    beam([10.55,13.28,s*7.79],[10.55,15.88,s*9.84],.2,white);
    beam([21.76,13.28,s*7.79],[21.76,15.88,s*9.84],.2,white);
    box(23.6,19.33,s*8.73,.82,.62,.89,white);
    post(23.6,19.64,s*8.73,.29,.22,s===1?0x33b698:vermilion);
    post(12,19.04,s*6.65,.83,.36,alloy);
    pod(12,20.45,s*6.65,1.02,1.02,1.02,white);
    post(21.27,19.06,s*6.21,1.26,.175,white);
    beam([21.12,20.35,s*6.21],[21.94,20.47,s*6.21],.4,alloy,10);
    for(const x of [20.4,19.73,18.31]) post(x,19.05,s*7.79,3.4+Math.abs(x-19.7)*1.2,.033,white,4);
  }
  rail([26.4,19.05,-7.27],[26.4,19.05,7.27],alloy,.76);
  // Exhaust stack, trailing ducts, enclosed intake louvers.
  deckhouse(-9,1.64,15.91,1.6,4.4,.72,white);
  deckhouse(-7,1.14,17.5,4.25,3.75,1.12,orange,0,-1.15);
  deckhouse(-8.15,-.01,21.75,1.48,3.75,1.12,black,0,-.37);
  for(const s of sides) {
    for(let j=0;j<4;j++) box(-3.3,16.26+j*.3,s*4.39,5.54,.14,.095,blue);
    for(let i=0;i<5;i++) box(-4,22.07+.22*i,s*3.79,5,.08,.07,0x34424b);
    for(const x of [-5.74,-3.36]) post(x,23.09,s*1.65,1.04,.78,black,10);
    post(3.46,16.08,s*4.22,2.4,.62,white);
    pod(3.46,19.63,s*4.22,1.54,1.71,1.54,white);
  }
  // Instrument arch, radars, antenna arrays, navigation lights and stays.
  box(15.45,19.73,0,4.23,1.35,6.07,white);
  for(const s of sides) {
    beam([17.12,20.2,s*2.36],[13.7,26.41,s*.62],.53,white,8,.25);
    beam([13.71,20.2,s*2.36],[13.7,26.41,s*.62],.42,alloy,8,.21);
    beam([14.6,27.64,0],[9.68,19.11,s*7.54],.028,steel,4);
    post(14.07,25.8,s*4.41,2.51,.067,alloy);
    post(14.07,28.31,s*4.41,.28,.13,white);
    post(15.26,22.97,s*3.42,.62,.41,alloy);
    pod(15.26,23.81,s*3.42,.65,.56,.65,white);
  }
  box(14.87,22.86,0,1.95,.33,8.78,white);
  box(14.05,25.69,0,1.35,.26,9.06,alloy);
  box(14.07,26.48,0,.89,1.18,1.27,white);
  post(14.09,26.75,0,5.18,.165,white,8,.07);
  post(14.09,31.94,0,.26,.144,vermilion);
  post(14.8,27.65,0,.56,.44,alloy);
  box(14.8,28.33,0,.47,.26,4.91,white);
  beam([14.09,26.47,0],[14.8,27.68,0],.24,white,6);
  box(14.03,29.51,0,.16,.17,2.68,alloy);
  beam([14.03,29.52,0],[-8.65,21.35,0],.027,steel,4);
  post(-8.65,15.97,0,5.92,.102,white);
  post(5.58,16.09,0,6.35,.12,white);
  box(5.58,20.37,0,.34,.28,3.6,alloy);
  for(const s of sides) {
    // Access ladders and rescue rafts on the upper service deck.
    for (const x of [.42,1.15]) post(x,7.9,s*8.66,3.25,.044,alloy,5);
    for (let i=0;i<9;i++) box(.785,8.14+i*.31,s*8.67,.79,.068,.09,steel);
    for (let i=0;i<3;i++) {
      const x=2.03+i*1.31;
      box(x,16.23,s*6.63,1.15,.29,1.24,steel);
      beam([x,16.79,s*5.84],[x,16.79,s*7.39],.44,white,9);
      for (const z of [6.13,7.11]) beam([x,16.79,s*z],[x,16.79,s*(z+.08)],.46,alloy,9);
    }
    // Enclosed survival tenders on articulated davits.
    for(const x of [-10.12,-3.3]) {
      beam([x,10.72,s*7.82],[x,14.38,s*9.43],.23,white);
      beam([x,14.38,s*9.43],[x,14.38,s*10.41],.23,white);
      beam([x,14.38,s*10.41],[x,12.73,s*10.41],.065,steel);
    }
    pod(-6.71,11.75,s*9.82,4.18,1.17,1.38,orange,16);
    pod(-6.71,11.23,s*9.82,4.06,.92,1.35,vermilion,16);
    box(-6.75,11.64,s*11.13,5.42,.128,.08,black);
    for(let i=0;i<5;i++) box(-8.75+i,12.13,s*11.08,.48,.33,.12,glass,1);
  }

  // Aft working deck, two oceanographic cranes and support equipment.
  function crane(x,z,s,h,length,angle) {
    const y=5.39+h;
    post(x,5.33,z,.51,1.41,alloy);
    post(x,5.84,z,h-.48,1,yellow,10,.88);
    post(x,y,z,.56,1.17,blue);
    post(x,y+.54,z,1.16,1.26,yellow);
    box(x+.9,y+1.97,z,3.61,1.43,2.26,yellow);
    box(x+.76,y+2.76,z+s*.93,1.61,1.53,1.42,yellow);
    box(x+.78,y+2.98,z+s*.95,1.66,.77,1.52,glass,1);
    const pivot=[x-.86,y+2.35,z], tip=[x-length,y+2.35+angle,z];
    const mid=lerp(pivot,tip,.61);
    beam(pivot,mid,.8,yellow,5,.59);
    beam(mid,tip,.53,yellow,5,.38);
    beam([x+2.2,y+2.39,z],add(pivot,[0,2,0]),.33,yellow);
    beam(add(pivot,[0,2,0]),tip,.071,black,5);
    beam([x-.52,y+.83,z],lerp(pivot,mid,.83),.24,steel,7);
    beam([x-.52,y+.83,z],lerp(pivot,mid,.45),.36,yellow,7);
    beam(tip,add(tip,[0,-2.11,0]),.055,black,4);
    beam(add(tip,[0,-2.11,0]),add(tip,[0,-2.71,0]),.23,black);
  }
  crane(-23.41,6.62,1,3.21,14.61,3.46);
  crane(-24.6,-6.75,-1,2.26,9.23,.35);
  const pad=-38.43;
  post(pad,5.38,0,.29,8.62,steel,24);
  post(pad,5.67,0,.06,8.51,0x436b69,24);
  for(let i=0;i<42;i++) {
    const point=angle=>[pad+7.48*Math.cos(angle),5.74,7.48*Math.sin(angle)];
    beam(point(i*tau/42),point((i+1)*tau/42),.108,white,4);
  }
  box(pad,5.76,0,.82,.05,4.51,white);
  for(const s of sides) {
    box(pad,5.76,s*1.89,5.48,.05,.89,white);
    for(let i=0;i<4;i++) {
      const x=29.24+i*2.55,z=s*(width(x)-1.38),y=sheer(x);
      post(x,y,z,.77,.25,black);
      post(x,y+.77,z,.15,.36,blue);
    }
    box(30.48,8.35,s*4.12,3.6,1,2.16,alloy);
    beam([36.6,9.13,s*2.46],[36.6,9.13,s*4.36],1.03,steel,12);
    box(-24.91,6.36,s*2.38,4.76,1.91,2.45,s===1?0xa1b3b4:0x425d73);
    for(let i=0;i<10;i++) box(-26.91+i*.43,6.41,s*3.6,.075,1.69,.049,deck);
    beam([39.81,9.16,s*2],[42.27,12.8,0],.123,white,7);
    beam([42.27,13.12,0],[29.13,8.33,s*6.44],.032,steel,4);
    for(const x of [-47,-43,-32,-24,-18,-6,9,22,30,35]) {
      box(x,sheer(x)+.19,s*(width(x)+.06),.32,.15,.15,0xffdb89,2);
    }
  }
  post(42.27,8.82,0,5.57,.17,white,9,.089);
  box(42.27,12.92,0,.18,.19,3.46,white);
  post(42.27,14.39,0,.42,.125,0xeca659);
  post(-48.53,5.43,0,5.9,.094,white,9,.062);
  // The small orange pennant echoes the stack, and makes the stern readable.
  surface([[-48.55,11.1,0],[-50,10.83,.12],[-51.54,11.06,.33],[-51.31,10.53,.4],[-50,10.18,.16],[-48.55,10.38,0]],orange);

  // Original hull lettering, rendered locally so it stays legible in closeups.
  function stamp(w,h,draw) {
    const canvas=document.createElement('canvas');
    canvas.width=w; canvas.height=h;
    draw(canvas.getContext('2d'));
    const map=new THREE.CanvasTexture(canvas);
    map.colorSpace=THREE.SRGBColorSpace;
    map.anisotropy=4;
    return new THREE.MeshStandardMaterial({map,roughness:.8,alphaTest:.36});
  }
  const mark=(c,x,y,size)=>{
    c.save(); c.translate(x,y); c.scale(size/100,size/100);
    c.fillStyle='#fff';
    c.beginPath();
    for(const [a,b] of [[-50,27],[-8,-39],[10,-14],[18,-26],[50,27],[17,-7],[13,-1],[23,18],[-9,-14]]) c.lineTo(a,b);
    c.fill();
    c.fillRect(-47,31,94,4);
    c.restore();
  };
  const name=stamp(1024,192,c=>{
    mark(c,89,94,175);
    c.font='bold 135px Arial, sans-serif';
    c.textAlign='center'; c.fillStyle='#fff';
    [...'AURORA'].forEach((ch,i)=>c.fillText(ch,269+i*135,143));
  });
  const logo=stamp(256,256,c=>mark(c,128,128,251));
  const padGraphic=(material,x,y,z,w,h,s)=>{
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(w,h),material);
    decal.position.set(x,y,s*z);
    if(s<0) decal.rotation.y=Math.PI;
    ship.add(decal);
  };
  for(const s of sides) {
    padGraphic(name,4.55,3.91,10.265,20.59,3.86,s);
    padGraphic(logo,-3.42,19.57,3.775,3.71,3.71,s);
  }
  const transom = new THREE.Mesh(new THREE.PlaneGeometry(9.62,1.81),name);
  transom.position.set(-49.89,3.36,0);
  transom.rotation.order='YXZ';
  transom.rotation.y=-Math.PI/2;
  transom.rotation.x=.071;
  ship.add(transom);
  buffers.forEach(({xyz,normal,rgb,indices},i)=>{
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    geometry.setIndex(indices);
    const material=finishes[i];
    material.vertexColors=true;
    material.side=THREE.DoubleSide;
    const mesh=new THREE.Mesh(geometry,material);
    mesh.name=['Painted steel','Glazing','Running lights'][i];
    mesh.castShadow=i!==2;
    mesh.receiveShadow=i!==2;
    ship.add(mesh);
  });
  return ship;
};
