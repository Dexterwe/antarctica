(() => {
  'use strict';
  const $ = sel => document.querySelector(sel);
  const body = document.body;
  const canvas = $('#view');
  const drawer = $('#drawer');
  const sound = new PolarSound();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const chapters = [
    ['天堂湾','南极半岛西岸，天堂湾的群山环抱着一片避风的海域。沿海面转动视角，找到冰山和科考船上的白色圆点，便可拉近观察。'],
    ['蓝冰断崖','雪层在漫长的挤压中变成致密的冰，气泡越来越少。光线穿过厚冰时，红光被更多地吸收，冰体便呈现蓝色。'],
    ['极光号','一艘为这段旅程设计的虚构科考船。绕到船尾，可以看到起重机和直升机甲板。再转向船首，看看驾驶台上方的雷达和天线。'],
    ['极昼余晖','南半球的夏季，低悬的太阳沿地平线移动。暖光掠过冰壁，雪山的冷色阴影和橙色天光一同映入海面。'],
    ['南极光','高空中的氧原子和氮分子受到带电粒子激发，发出绿色、红色与紫色的光。拖动视角，沿天幕寻找下一道光带。']
  ];
  let world, current=0, free=false, photo=false, infoTimer;
  const pins = [...document.querySelectorAll('#beacons button')];
  const digits = n=>String(n+1).padStart(2,'0');
  const announce = message => {
    clearTimeout(infoTimer);
    $('.notice').textContent=message;
    $('.notice').classList.add('active');
    infoTimer=setTimeout(()=>$('.notice').classList.remove('active'),2650);
  };

  function hint(){
    $('.hint2').textContent=matchMedia('(pointer: coarse)').matches || innerWidth<=650 ? '双指缩放' : '滚轮缩放';
  }
  function changed(status) {
    free=status;
    body.classList.toggle('free',free);
    $('.hints').hidden=free;
    $('#restore').hidden=!free;
  }
  function go(index){
    if(!world)return;
    current=(index+chapters.length)%chapters.length;
    if(drawer.open)drawer.close();
    changed(false);
    body.classList.toggle('away',current!==0);
    world.choose(current);
    sound.setScene(current);
    $('.caption h2').textContent=chapters[current][0];
    $('.desc').textContent=chapters[current][1];
    $('.position strong').textContent=digits(current);
    $('.line i').style.width=(current+1)*100/chapters.length+'%';
    document.querySelectorAll('#drawer nav button').forEach((btn,i)=>{
      btn.setAttribute('aria-current',i===current);
    });
    if(!reduced.matches) $('.caption').animate([
      {opacity:.1, transform:'translateY(9px)'},{opacity:1,transform:'none'}
    ],{duration:660, easing:'cubic-bezier(.2,.7,.3,1)'});
  }
  chapters.forEach(([name],i)=>{
    const b=document.createElement('button');
    b.innerHTML='<em>'+digits(i)+'</em><strong>'+name+'</strong><svg><use href="#arrow"/></svg>';
    b.setAttribute('aria-current',i===0);
    b.onclick=()=>go(i);
    $('#drawer nav').append(b);
  });
  $('.desc').textContent=chapters[0][1];
  $('#prev').onclick=()=>go(current-1);
  $('#next').onclick=()=>go(current+1);
  $('#home').onclick=()=>go(0);
  pins.forEach(pin=>pin.onclick=()=>go(+pin.dataset.index));
  $('#restore').onclick=()=>go(current);
  function openDrawer(){
    drawer.showModal();
    drawer.scrollTop=0;
  }
  $('#about').onclick=$('#open').onclick=openDrawer;
  $('.close').onclick=()=>drawer.close();
  drawer.onclick=e=>{if(e.target===drawer && e.clientX<drawer.getBoundingClientRect().left)drawer.close()};
  function markers(points,progress) {
    if(current || free || photo)return;
    pins.forEach((b,i)=>{
      const [x,y,visible]=points[i];
      b.hidden=!visible||progress<.8||x<4||x>96||y<19||y>79;
      if(b.hidden)return;
      b.style.left=x+'%';
      b.style.top=y+'%';
      b.classList.toggle('reverse',x>75);
    });
  }

  let audible=false;
  $('#audio').onclick=async()=>{
    audible=!audible;
    $('#audio').setAttribute('aria-pressed',audible);
    $('#audio').setAttribute('aria-label',audible?'关闭环境音':'开启环境音');
    $('.audio-label').textContent=audible?'声音开':'环境音';
    if(!audible) {sound.pause();return;}
    try{await sound.play()}catch{
      audible=false;
      $('#audio').setAttribute('aria-pressed','false');
      $('#audio').setAttribute('aria-label','开启环境音');
      $('.audio-label').textContent='环境音';
      announce('声音启动失败，请检查浏览器设置');
    }
  };

  function fullState(){
    const on=!!(document.fullscreenElement||document.webkitFullscreenElement);
    $('#full use').setAttribute('href',on?'#shrink':'#expand');
    $('#full').setAttribute('aria-label',on?'退出全屏':'全屏');
    $('#full').title=on?'退出全屏 (F)':'全屏 (F)';
  }
  async function fullscreen(){
    const root=document.documentElement;
    const enter=root.requestFullscreen||root.webkitRequestFullscreen;
    const exit=document.exitFullscreen||document.webkitExitFullscreen;
    try {
      if(document.fullscreenElement||document.webkitFullscreenElement)await exit.call(document);
      else if(enter)await enter.call(root);
      else throw new Error('unsupported');
    }catch{
      announce('当前浏览器不支持网页全屏');
    }
  }
  $('#full').onclick=fullscreen;
  document.addEventListener('fullscreenchange',fullState);
  document.addEventListener('webkitfullscreenchange',fullState);

  function toggleCamera(on){
    if(!world)return;
    photo=on;
    body.classList.toggle('preview',on);
    $('.photo').hidden=!on;
    document.querySelectorAll('.ui').forEach(el=>{el.inert=on;});
    world.photo=on;
    if(!on){
      world.paused=false;
      $('#snap').focus({preventScroll:true});
    }
    $('#freeze').textContent='定格动态';
    if(on) $('#shutter').focus({preventScroll:true});
  }
  $('#snap').onclick=()=>toggleCamera(true);
  $('#leavePhoto').onclick=()=>toggleCamera(false);
  $('#freeze').onclick=()=>{
    world.paused=!world.paused;
    $('#freeze').textContent=world.paused?'继续动态':'定格动态';
  };
  $('#shutter').onclick=async()=>{
    if(!world)return;
    try {
      const image = new Image();
      image.src=world.capture();
      await image.decode();
      const frame=document.createElement('canvas');
      frame.width=image.width;
      frame.height=image.height;
      const ctx=frame.getContext('2d');
      ctx.drawImage(image,0,0);
      const size=Math.max(10,Math.round(frame.width/120));
      ctx.font='500 '+size+'px sans-serif';
      ctx.shadowColor='black';ctx.shadowBlur=4;ctx.fillStyle='#ffffffdf';
      ctx.fillText('Paradise Harbour · Liam Quinn (adapted) · CC BY-SA 2.0',size,size*-.95+frame.height,frame.width-2*size);
      const a=document.createElement('a');
      a.download='南极探境-'+chapters[current][0]+'-'+Date.now()+'.jpg';
      a.href=frame.toDataURL('image/jpeg',.96);
      a.click();
      if(!reduced.matches)canvas.animate([{opacity:.34},{opacity:1}],{duration:365});
      announce('已生成照片');
    }catch{announce('照片生成失败，请重试');}
  };

  const fingers=new Map();
  function span(){
    const [a,b]=Array.from(fingers.values());
    return Math.max(3,Math.hypot(a.x-b.x,a.y-b.y));
  }
  canvas.onpointerdown=e=>{
    if(!world||e.button!==0)return;
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('dragging');
  };
  canvas.onpointermove=e=>{
    const last=fingers.get(e.pointerId);
    if(!last || !world)return;
    const x=e.clientX, y=e.clientY, dx=x-last.x, dy=y-last.y;
    const pinch=fingers.size===2;
    const initial=pinch?span():0;
    fingers.set(e.pointerId,{x,y});
    if(Math.abs(dx)+Math.abs(dy)<.25)return;
    if(!free)changed(true);
    if(pinch)world.dolly(initial/span());
    else world.orbit(dx,dy);
  };
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    fingers.delete(e.pointerId);
    if(!fingers.size)canvas.classList.remove('dragging');
  };
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    if(!world||drawer.open)return;
    changed(true);
    world.dolly(Math.exp(Math.max(-.33,Math.min(.33,e.deltaY*(e.deltaMode?.025:.0015)))));
  },{passive:false});
  canvas.ondblclick=()=>go(current);
  document.addEventListener('keydown',e=>{
    if(!world||drawer.open||e.altKey||e.metaKey||e.ctrlKey)return;
    if(e.code==='Escape') {
      if(photo)toggleCamera(false);
      else if(free)go(current);
      return;
    }
    if(/^[1-5]$/.test(e.key) && !photo) go(+e.key-1);
    else if(e.code==='KeyP'&&!e.repeat) toggleCamera(!photo);
    else if(e.code==='KeyF'&&!e.repeat)fullscreen();
    else if(e.code==='KeyM'&&!e.repeat)$('#audio').click();
    else if(e.code==='KeyR')go(current);
    else if(e.key==='+'||e.key==='='||e.key==='-'){
      changed(true);
      world.dolly(e.key==='-'?1.12:.88);
    }else if(e.code==='ArrowRight'||e.code==='ArrowLeft'){
      e.preventDefault();
      const dir=e.code==='ArrowRight'?1:-1;
      if(photo||e.shiftKey){changed(true);world.orbit(-dir*35,0)}
      else if(!e.repeat)go(current+dir);
    }else if(e.code==='ArrowUp'||e.code==='ArrowDown'){
      e.preventDefault();changed(true);
      world.orbit(0,e.code==='ArrowUp'?27:-27);
    }else if(photo&&e.code==='Space'&&!e.repeat){e.preventDefault();$('#shutter').click()}
  });

  addEventListener('resize',hint);
  hint();
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();
    document.documentElement.classList.remove('ready');
    $('.loading').textContent='图形设备正在恢复…';
  });
  canvas.addEventListener('webglcontextrestored',()=>location.reload());
  makeWorld(canvas).then(w=>{world=w;w.markers=markers}).catch(err=>{
    console.error(err);
    document.documentElement.classList.add('offline');
    $('.loading').innerHTML='<strong>南极探境</strong><p>此浏览器未能启动三维场景。请开启硬件加速，或使用支持 WebGL 的浏览器。</p><button>重新载入</button>';
    $('.loading button').onclick=()=>location.reload();
  });
})();
