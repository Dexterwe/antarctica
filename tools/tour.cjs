// Capture the actual 3D canvas at fixed time steps. Only browser controls
// are used to move the camera. UI and mouse cursor are outside the canvas.
const { chromium }=require('playwright');
const path=require('path');
const fs=require('fs');
const {pathToFileURL}=require('url');
const {spawn}=require('child_process');
const {once}=require('events');
const root=path.resolve(__dirname,'..');
const url=pathToFileURL(path.join(root,'南极探境.html')).href;
const rate=24;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']});
 try{
   const page=await browser.newPage({viewport:{width:1056,height:660}});
   page.on('pageerror',e=>console.warn(e));
   await page.addInitScript(()=>{
     const queue=new Map();
     let k=0;
     window.requestAnimationFrame=fn=>{queue.set(++k,fn);return k};
     window.cancelAnimationFrame=id=>queue.delete(id);
     window.step=(t)=>{
       const frames=Array.from(queue.values());queue.clear();
       for(const frame of frames)frame(t);
     };
   });
   await page.goto(url);
   await page.waitForTimeout(650);
   const movie=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-vcodec','mjpeg','-r',String(rate),'-i','-','-vf','fade=out:st=14.56:d=0.44','-vcodec','libx264','-preset','fast','-crf','16','-pix_fmt','yuv420p','-metadata','comment=Adapted from Paradise Harbour, Antarctica by Liam Quinn (2011), https://commons.wikimedia.org/wiki/File:Paradise_Harbour%2C_Antarctica_%286087257019%29.jpg . Crop, masking, colour grading, panoramic mapping and 3D rendering. CC BY-SA 2.0 https://creativecommons.org/licenses/by-sa/2.0/','-movflags','+faststart',path.join(root,'南极探境-预览.mp4')],{stdio:['pipe','inherit','inherit']});
   const finish=once(movie,'exit');
   for(let f=0;f<rate*15;f++){
     const data=await page.evaluate(({f,rate})=>{
        const t=f/rate;
        if(f===36||f===113||f===183||f===254)document.getElementById('next').click();
        if(f===82||f===158||f===233||f===315)document.dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowRight',shiftKey:true}));
        window.step(1+1000*t);
        if(!document.documentElement.classList.contains('ready'))return '';
        return document.getElementById('view').toDataURL('image/jpeg',.945).split(',')[1];
     },{f,rate});
     if(!data){await page.waitForTimeout(100);f--;continue}
     if(!movie.stdin.write(Buffer.from(data,'base64')))await once(movie.stdin,'drain');
     if(f%48===0)console.log(f+' / '+rate*15);
   }
   movie.stdin.end();
   const [code]=await finish;
   if(code!==0)throw Error('Video encoding failed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
