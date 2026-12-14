const {chromium}=require('playwright');
const {pathToFileURL}=require('url');
const path=require('path');
const output=path.resolve('captures');
const fs=require('fs');
fs.mkdirSync(output,{recursive:true});
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']});
try{
const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
page.on('console',m=>console.log(m.type(),m.text().slice(0,1800)));page.on('pageerror',m=>console.log(m));
const source=pathToFileURL(path.resolve(process.argv.includes('solo')?'南极探境.html':'index.html')).href;
await page.goto(source);
await page.waitForSelector('.ready',{timeout:20000});
await page.waitForTimeout(240);
const snap=async name=>{console.log('Capturing',name);await page.screenshot({path:path.join(output,name+'.png')})};
await snap('hero');
if(process.argv.includes('all')){
await page.emulateMedia({reducedMotion:'reduce'});
for(let i=1;i<5;i++){await page.locator('#next').click();await page.waitForTimeout(880);await snap('view'+i);}
await page.locator('#next').click();
await page.waitForTimeout(600);
await page.setViewportSize({width:390,height:844});
await page.waitForTimeout(725);await snap('phone');
await page.setViewportSize({width:1366,height:768});
await page.waitForTimeout(700);await snap('laptop');
}
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
