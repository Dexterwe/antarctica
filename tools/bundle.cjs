const fs=require('fs');
const path=require('path');
process.chdir(path.resolve(__dirname,'..'));
const read=name=>fs.readFileSync(name,'utf8');
const data=(name,mime)=>'data:'+mime+';base64,'+fs.readFileSync('assets/'+name).toString('base64');
// Data URIs allow Three.js to upload textures locally without file-origin CORS.
const assets={};
for(const name of ['range','swell','ice']) assets[name]=data(name+'.webp','image/webp');
fs.writeFileSync('textures.js','const POLAR_ASSETS='+JSON.stringify(assets)+';\n');
if(fs.existsSync('index.html')){
let html=read('index.html').replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>')
 .replace(/assets\/([A-Za-z]+\.woff2)/g,(_,n)=>data(n,'font/woff2'))
 .replace(/<script src="([\w./-]+)"><\/script>/g,(_,n)=>'<script>\n'+read(n).replace(/<\/script/gi,'<\\/script')+'\n</script>')
 .replace('</body>',()=>'<!--\n'+read('vendor/THREE-LICENSE.txt')+'\n'+read('assets/OFL.txt')+'\n-->\n</body>');
fs.writeFileSync('南极探境.html',html);
}
