// The fragments are art-directed in display-referred sRGB. The sea samples
// a second camera reflected across y=0, including the vessel and all ice.
const polarShaders = {
  domeVertex: `
    varying vec3 vRay;

    void main(){
      vRay = position;
      gl_Position = projectionMatrix * vec4(mat3(viewMatrix)*position,1.);

      gl_Position.z = .99999*gl_Position.w;
    }
  `,
  dome: `
    uniform sampler2D relief, ridge, lettering;
    uniform float time, dusk, aurora, titleFade, titleHeight, titleCentre, reflecting, mountainScale;
    varying vec3 vRay;
    float cloud(vec2 p) {
      return texture2D(relief,p).r*.61 + texture2D(relief,p*2.19-.5).g*.29 + texture2D(relief,p*7.77).r*.1;
    }
    uniform vec2 resolution;
    float hash(vec2 p){
      vec3 v=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
      v+=dot(v,v.yzx+33.33);
      return fract((v.x+v.y)*v.z);
    }
    float stars(vec2 uv,float density,float seed) {
      vec2 p=uv*density;
      vec2 cell=floor(p)+seed;
      float r=hash(cell);
      vec2 point=vec2(hash(cell-17.5),hash(cell+19.49))*.7+.15;
      float dist=length(fract(p)-point);
      return smoothstep(.905,.994,r)*(1.-smoothstep(.015,.151,dist))*(.86+.14*cos(time*1.75+329.3*r));
    }
    vec3 auroralBand(float az,float alt,float i){
      float phase=i*2.428;
      float flow=time*.074;
      float a=az-.24*alt+phase;
      float drift=sin(4.*a+flow);
      float bend=sin(8.*a+drift-flow*.8);
      float fold=sin(17.*a+bend*1.46-flow*1.385);
      float base=.236+.072*drift+.061*bend+.021*fold+.009*sin(a*34.+flow)+i*.048;
      float height=alt-base;
      float tail=max(0.,height);
      float streak=a+flow*.043+.012*bend+.003*fold;
      float veil=texture2D(relief,vec2(streak*1.66,flow*.014+tail*.42)).g;
      float fiber=texture2D(relief,vec2(streak*10.,.31+tail*.48)).r;
      float power=smoothstep(-.033,.019,height)*exp(-tail*(9.+5.*veil));
      float glow=exp(-abs(height)*14.5)*.25;
      vec3 green=mix(vec3(.02,.87,.535),vec3(.09,.57,.91),i*.46);
      vec3 beam=mix(green,vec3(.42,.17,.754),smoothstep(.022,.226,tail));
      float fade=.55+.215*drift+.133*sin(9.*az+phase);
      return beam*(power*(.38+.83*veil+.51*fiber)+glow)*fade;
    }
    void main(){
      vec3 d = normalize(vRay);
      float h = d.y;
      float yaw = atan(d.x,-d.z);
      vec3 sunDir = normalize(vec3(-.89+.01*dusk,.24-.096*dusk,-1.));
      float sun = max(0.,dot(d,sunDir));
      float lum = pow(sun,14.);
      vec3 deepSky = mix(vec3(.014,.186,.362),vec3(.105,.16,.335),dusk);
      vec3 horizon = mix(vec3(.79,.92,.974),vec3(1.,.659,.435),dusk);
      vec3 color = mix(horizon,deepSky,pow(smoothstep(-.016,.497,h),.56));
      color += mix(vec3(.07,.095,.125),vec3(1.,.36,.086),dusk)*lum;
      vec2 skyUv = d.xz/(max(.0,h)+.19)*vec2(.155,.22);
      skyUv.x+=.00098*time;
      float cl = cloud(skyUv+cloud(skyUv*.28)*.06);
      float mask = smoothstep(.495,.86,cl)*smoothstep(-.035,.165,h);
      vec3 clouds=mix(vec3(.925,.975,1.),vec3(.955,.647,.535),dusk);
      color=mix(color,clouds,mask*(.84-clamp(h-.12,0.,.55)));
      float tint = smoothstep(.02,.37,h);
      color += vec3(.045,.058,.075)*smoothstep(.41,.88,cloud(skyUv*vec2(.22,1.3)+.22))*tint;
      color += (vec3(.92,.89,.81)*pow(sun,320.)*.37 + smoothstep(.99982,.99991,sun)*.96);
      if(aurora>.001){
        vec3 night=mix(vec3(.015,.036,.124),vec3(.103,.211,.341),exp(-4.7*max(h,.0)));
        vec2 sphere=vec2(yaw,asin(clamp(h,-.999,.999)));
        night+=vec3(.38,.79,1.)*(stars(sphere,139.,3.)*.88+stars(sphere,71.,5.)*.98);
        night+=vec3(.25,.39,.8)*cl*cl*.28;
        vec3 lights=auroralBand(yaw,h,0.)+.56*auroralBand(yaw,h,1.)+.26*auroralBand(yaw,h,2.);
        night+=lights*smoothstep(.025,.105,h);
        color=mix(color,night,aurora);
      }
      if(reflecting<.5 && titleFade>.001){
        vec2 screen=gl_FragCoord.xy/resolution;
        vec2 t=vec2(screen.x,(screen.y-titleCentre)/titleHeight+.5);
        float a=texture2D(lettering,clamp(t,0.,1.)).a;
        color = mix(color,vec3(.965,.987,1.), a*titleFade);
      }
      // Horizontal sections of the original panorama repeat, mirrored at their
      // ends, around the inside of the horizon. Mesh ice sits in front of it.
      float x = yaw*2./3.14159265+.5;
      float yy=(d.y/max(.01,length(d.xz))+.004)*mountainScale+.024;
      vec4 mountain=texture2D(ridge,vec2(x,clamp(yy,0.,1.)));
      float v=dot(mountain.rgb,vec3(.3,.6,.1));
      vec3 rocks = mix(vec3(.065,.161,.26),vec3(.448,.654,.789),smoothstep(.04,.61,v));
      vec3 snow = mix(vec3(.62,.77,.895),vec3(1.,1.,.998),smoothstep(.67,.96,v));
      vec3 m=mix(rocks,snow,smoothstep(.45,.79,v));
      m=m*.78+mountain.rgb*.22;
      m=mix(m,m*vec3(.96,.70,.63)+vec3(.03,.013,.11),dusk);
      float haze=.06+.23*lum+.19*exp(-64.*max(h,0.));
      m=mix(m,horizon,clamp(haze,0.,1.));
      vec3 blueNight=vec3(.035,.06,.146)+m*vec3(.16,.326,.417);
      m=mix(m,blueNight,aurora);
      color=mix(color,m,mountain.a*(1.-smoothstep(.96,1.,yy)));
      gl_FragColor=vec4(color,1.);
    }
  `,

  iceVertex: `
    varying vec3 wp,wn;
    varying vec2 detail;
    attribute vec2 strata;
    void main(){
      wp = (modelMatrix*vec4(position,1.)).xyz;
      wn = mat3(modelMatrix)*normal;
      detail = strata;
      gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
    }
  `,
  ice: `
    uniform sampler2D relief;
    uniform float dusk,aurora;
    varying vec3 wp,wn;
    varying vec2 detail;
    void main(){
      if(wp.y<-.23) discard;
      vec3 n=normalize(wn);
      vec3 flatN=normalize(cross(dFdx(wp),dFdy(wp)));
      if(dot(n,flatN)<0.) flatN=-flatN;
      n=normalize(mix(n,flatN,.29));
      // Two scales of wind-scoured grooves running down ice faces
      vec2 p=vec2(wp.x+wp.z*.731,wp.y);
      vec3 chips = texture2D(relief,wp.xz*.037+wp.y*vec2(.018,-.027)).rgb;
      vec3 striae=texture2D(relief,p*vec2(.061,.009)+chips.r*.013).rgb;
      vec3 layers=texture2D(relief,vec2(.0015*p.x,.017*p.y+.0021*p.x)+chips.r*.006).rgb;
      float grit=(chips.g-.5)*.22+(striae.r-.5)*.3;
      vec3 sun=normalize(vec3(-.73,.65-.43*dusk,.36));
      float facing=dot(n,sun);
      float s=clamp(n.y+grit+.07,0.,1.);
      float snow=smoothstep(.25,.77,s);
      float diffuse=max(0.,facing+grit)*(.13+.87*detail.y);
      float ao=clamp(detail.x+(layers.g-.45)*.25,.22,1.);
      float height=max(0.,wp.y);
      float absorption=clamp(exp(-height*.127)*.76 + (striae.g-.45)*.42 + (layers.r-.53)*.24,0.,1.);
      vec3 darkIce=mix(vec3(.10,.372,.57),vec3(.006,.40,.542),absorption);
      vec3 ice=mix(darkIce,vec3(.593,.787,.929),.31+s*.62);
      ice=mix(ice,vec3(.013,.545,.701),clamp(absorption+(1.-ao)*.86,0.,1.)*.78);
      ice += vec3(.35,.341,.265)*(diffuse*.975+grit*.58);
      ice += (layers.r-.57)*.103;
      float fissure=smoothstep(.6,.93,striae.g)*smoothstep(.45,.7,layers.r);
      ice*=1.-.39*fissure;
      ice+=.14*pow(max(0.,chips.r),2.);
      ice+=.08*texture2D(relief,wp.xz*.42+wp.y*.26).r;
      ice -= striae.b*vec3(.060,.040,.021)*(1.-s);
      vec3 powder = mix(vec3(.545,.744,.882),vec3(1.,1.,.994),smoothstep(-.03,.695,diffuse));
      vec3 c=mix(ice,powder+grit*.225,snow*.94);
      c *= (.50+.5*ao)*(.825+.175*detail.y);
      c=mix(c,vec3(.037,.659,.78),exp(-abs(wp.y)*.56)*.72*(1.-snow));
      c=mix(c, c*vec3(.94,.7,.61)+vec3(.046,.001,.117)+pow(diffuse,2.)*vec3(.26,.079,.015),dusk);
      float dist=distance(wp,cameraPosition);
      vec3 haze=mix(vec3(.795,.921,.973),vec3(.994,.675,.546),dusk);
      vec3 nightIce=c*vec3(.168,.395,.506)+vec3(.013,.016,.074);
      nightIce+=pow(s,2.)*vec3(.039,.109,.109);
      c=mix(c,nightIce,aurora);
      haze=mix(haze,vec3(.108,.211,.309),aurora);
      gl_FragColor=vec4(mix(c,haze,1.-exp(-.000000445*dist*dist)),1.);
    }
  `,
  seaVertex: `
    varying vec3 wp;
    varying vec4 projection;
    uniform mat4 mirrorMatrix;
    uniform float time;
    void main(){
      wp=(modelMatrix*vec4(position,1.)).xyz;
      vec2 p=wp.xz;
      float h=.072*sin(dot(p,vec2(.38,.54))+time*1.54)+.059*cos(dot(p,vec2(-.53,.83))+time*1.33);
      h+=.038*sin(dot(p,vec2(.46,-1.72))-time*1.85);
      wp.y=h*(1.-smoothstep(110.,370.,distance(wp,cameraPosition)));
      projection=mirrorMatrix*vec4(wp.x,0.,wp.z,1.);
      gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
    }
  `,
  sea: `
    uniform float time, dusk, aurora;
    uniform vec2 vessel, forwardDir;
    uniform sampler2D mirrorMap, swell, relief, topography;
    uniform mat4 mirrorMatrix;
    varying vec3 wp;
    varying vec4 projection;
    float sat(float x){return clamp(x,0.,1.);}
    void main(){
      vec3 eye=cameraPosition-wp;
      float dist=length(eye);
      eye=normalize(eye);
      vec2 p=wp.xz;
      float t=time;
      vec3 a=texture2D(swell,p*.0075+vec2(.006*t,-.009*t)).rgb;
      vec3 b=texture2D(swell,p*.021+vec2(-.011*t,-.007*t)).grb;
      vec3 c=texture2D(swell,p*.053+vec2(.009*t,.011*t)).rgb;
      vec3 d=texture2D(swell,p*.116+vec2(.033*t,.014*t)).grb;
      vec2 xy=(a.xy-.5)*.47+(b.xy-.5)*.34+(c.xy-.5)*.21+(d.xy-.5)*.19;
      float amp=.42-.23*smoothstep(325.,1470.,dist);
      vec3 n=normalize(vec3(xy.x*amp,1.,xy.y*amp));
      float fres=pow(1.-sat(dot(n,eye)),3.65);
      vec2 uv=projection.xy/projection.w*.5+.5;
      vec2 displacement=vec2(xy.x*.06,xy.y*.165)*amp;
      displacement.y=clamp(displacement.y,-.19,.19);
      vec3 f=texture2D(mirrorMap,clamp(uv+displacement,vec2(.001),vec2(.999))).rgb;
      float luma=dot(f,vec3(.25,.65,.1));
      vec3 cold=mix(vec3(.005,.065,.13),vec3(.005,.219,.282),a.z*.66+c.z*.34);
      vec3 sea=mix(cold,vec3(.07,.128,.227),dusk);
      vec3 water=mix(sea,f*vec3(.80,.954,.987),sat(.113+fres*.74));
      water+=vec3(.0,.082,.084)*(1.-dusk)*smoothstep(.58,1.,luma);
      vec2 shore=p/768.+.50065;
      if(max(abs(p.x),abs(p.y))<376.){
        float shoal=texture2D(topography,shore,3.4).r;
        float shadow=.0;
        for(int i=1;i<=5;i++){
          float k=float(i);
          float dist=k*k*1.22;
          float ridge=texture2D(topography,shore+vec2(-1.,.49)*dist/768.,1.2).r;
          shadow=max(shadow,smoothstep(.01,.17,ridge-dist*.034));
        }
        water=mix(water,vec3(.036,.61,.691),sat(shoal*1.66)*.55*(1.-dusk));
        water*=1.-.28*shadow;
      }
      vec3 sun=normalize(vec3(-.74,.32-.147*dusk,-1.));
      float light=max(0.,dot(reflect(-eye,n),sun));
      water+=mix(vec3(.96,.976,1.),vec3(1.,.602,.267),dusk)*(pow(light,325.)*.73+pow(light,75.)*.095);
      // Resolve the wake in ship space so its bow waves and twin propeller
      // wash remain attached to the hull from every orbit angle.
      vec2 rel=p-vessel;
      vec2 q=vec2(dot(rel,forwardDir),dot(rel,vec2(-forwardDir.y,forwardDir.x)));
      float w=abs(q.y);
      float stern=max(0.,-q.x-46.);
      float behind=max(0.,50.-q.x);
      float sides=10.2*smoothstep(-2.,28.,behind);
      float hull=(1.-smoothstep(sides+.7,sides+5.,w))*(1.-smoothstep(47.,55.,abs(q.x)));
      water*=1.-.56*hull;
      vec3 salt=texture2D(relief,vec2((q.x+t*3.33)*.021,q.y*.027)).rgb;
      float furrow=w-(sides+behind*.062);
      float trail=exp(-pow(abs(furrow)/(1.7+behind*.021),2.));
      float bow=exp(-pow(abs(w-behind*.39)/2.4,2.))*.94;
      float foam=(trail+bow*exp(-behind*.019)) *exp(-behind*.0083)*smoothstep(-1.,4.,51.-q.x);
      float wash=exp(-pow(abs(w-4.-stern*.027)/(5.+stern*.129),2.))*exp(-.008*stern)*smoothstep(37.,48.,-q.x);
      foam=foam*(.42+1.65*salt.r) + wash*(.75+.75*salt.r);
      float spray=smoothstep(.21,1.18,foam*(.56+salt.r*.8+c.z*.56+d.b*.29)-salt.b*.26);
      float kelvin=(.5+.5*cos(furrow*2.-t-salt.g*3.))*exp(-abs(furrow)*.103)*exp(-behind*.009)*smoothstep(6.,31.,behind);
      float whitecap=smoothstep(.8,.99,c.z)*smoothstep(.62,.87,b.z);
      water=mix(water,mix(vec3(.805,.93,.969),vec3(.9,.75,.71),dusk),
        sat((.65*spray+.125*foam+.165*kelvin+whitecap*.47)*(.7+.49*salt.g)));
      float horizon=smoothstep(560.,2700.,dist);
      water=mix(water,mix(vec3(.625,.783,.855),vec3(.92,.512,.355),dusk),horizon*.85);
      if(aurora>.001){
        vec3 darkWater=vec3(.004,.037,.092)+f*vec3(.61,.82,.92)*(.56+fres*.4);
        darkWater+=vec3(.055,.135,.137)*(spray+kelvin*.28);
        darkWater+=vec3(.41,.14,.006)*smoothstep(.64,.92,f.r);
        water=mix(water,darkWater,aurora);
      }
      gl_FragColor=vec4(water,1.);
    }
  `
};
