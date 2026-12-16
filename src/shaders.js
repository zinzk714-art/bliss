"use strict";

const vertexShader = `
attribute vec2 position;
void main(){
    gl_Position=vec4(position,0.,1.);

}
`;

const fragmentShader = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D landscapePhoto,clearSky,skyMask,cloudTexture,noiseTexture;
uniform vec2 resolution,imageCover;
uniform float elapsedTime,daylight,twilight,dawn,storm,flash,wind;
float sampleNoise(vec2 p){return texture2D(noiseTexture,fract(p)).r;}
float noiseField(vec2 p){return .57*sampleNoise(p)+.29*sampleNoise(p*2.07+vec2(.31,.17))+.14*sampleNoise(p*4.13+vec2(.43,.71));}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*4375.8545);}
vec4 cloudLayer(vec2 q,float drift,float zoom,float offset){
  q=(q-vec2(.5,.26))*zoom+vec2(.5,.26+offset);
  vec2 p=q+vec2(-drift,0.);
  float w=noiseField(q*vec2(.61,.86)+vec2(-elapsedTime*.004,elapsedTime*.0015));
  p+=vec2(w-.5,noiseField(q*.91+vec2(.4,elapsedTime*.002))-.5)*.024;
  float x=fract(p.x);float seam=.15;
  vec2 a=texture2D(cloudTexture,vec2(x,clamp(p.y,0.,1.))).rg;
  // A crossfade between mirrored edge samples prevents a hard tile jump.
  vec2 edge=texture2D(cloudTexture,vec2(1.-x,clamp(p.y,0.,1.))).rg;
  float edgeWeight=.5*(1.-smoothstep(0.,seam,min(x,1.-x)));
  a=mix(a,edge,edgeWeight);
  float bounds=smoothstep(-.08,.015,p.y)*(1.-smoothstep(.49,.65,p.y));
  float opacity=a.r*bounds*mix(.84,1.,smoothstep(.25,.7,w));
  float shade=clamp(a.g/max(a.r,.004),.80,1.);
  // Density-only edge blending; no original contaminated RGB can enter the sky.
  vec3 lit=mix(vec3(.84,.89,.98),vec3(1.,1.,1.),smoothstep(.80,1.,shade));
  lit=mix(vec3(.97,.98,1.),lit,smoothstep(.08,.50,a.r));
  return vec4(lit,opacity);
}
void main(){
  vec2 uv=gl_FragCoord.xy/resolution;uv.y=1.-uv.y;vec2 q=(uv-.5)*imageCover+.5;
  float skyCoverage=texture2D(skyMask,q).r;
  float h=clamp(q.y/.65,0.,1.);
  float weather=storm;
  vec3 color;
  if(skyCoverage>0.){
    vec3 blue=texture2D(clearSky,q).rgb;
    vec3 darkSky=mix(vec3(.017,.037,.095),vec3(.12,.18,.29),h);
    vec3 sunset=mix(vec3(.20,.30,.57),vec3(1.,.58,.30),pow(h,2.2));
    vec3 sunrise=mix(vec3(.31,.43,.68),vec3(1.,.77,.52),pow(h,2.2));
    sunset=mix(sunset,sunrise,dawn);
    vec3 sky=mix(darkSky,blue,daylight);
    sky=mix(sky,sunset,twilight*.78);
    sky=mix(sky,mix(vec3(.21,.25,.30),vec3(.48,.52,.56),h)*mix(.38,1.,daylight),weather*.82);
    // Distant stars, only during the clear night.
    vec2 sp=q*vec2(190.,108.);vec2 cell=floor(sp);vec2 f=fract(sp)-.5;
    float star=step(.991,hash(cell))*exp(-dot(f,f)*75.)*(.65+.35*sin(elapsedTime*.7+hash(cell+2.)*24.));
    sky+=vec3(.75,.85,1.)*star*(1.-daylight)*(1.-twilight)*(1.-weather)*.62;
    vec4 farCloud=cloudLayer(q,elapsedTime*.0035+.39,1.22,-.015);
    vec4 nearCloud=cloudLayer(q,elapsedTime*.0062,1.,0.);
    float density=noiseField(q*vec2(1.7,1.2)+vec2(-elapsedTime*.0028,.27));
    float form=smoothstep(.49-weather*.14,.69-weather*.10,density)*(1.-smoothstep(.37,.58,q.y));
    vec3 cloudTint=mix(vec3(.25,.32,.47),vec3(1.),daylight);
    cloudTint=mix(cloudTint,mix(vec3(1.,.64,.42),vec3(1.,.82,.62),dawn),twilight*.65);
    cloudTint=mix(cloudTint,vec3(.48,.51,.56)*mix(.45,1.,daylight),weather*.86);
    sky=mix(sky,farCloud.rgb*cloudTint,farCloud.a*.34);
    sky=mix(sky,mix(vec3(.60,.67,.74),vec3(1.),smoothstep(.49,.72,density))*cloudTint,form*.24);
    sky=mix(sky,nearCloud.rgb*cloudTint,nearCloud.a*.96);
    color=sky;
  }else{color=vec3(0.);}
  if(skyCoverage<1.){
    float safe=1.-max(max(texture2D(skyMask,q+vec2(.004,0.)).r,texture2D(skyMask,q-vec2(.004,0.)).r),texture2D(skyMask,q-vec2(0.,.006)).r);
    float front=smoothstep(.55,1.,q.y);
    float gust=sin(q.x*27.+q.y*19.-elapsedTime*2.0)*.6+sin(q.x*64.-q.y*25.-elapsedTime*3.1)*.4;
    vec2 sway=vec2(gust*.0014,cos(q.x*39.+q.y*46.-elapsedTime*2.2)*.00055)*front*safe*wind;
    vec3 ground=texture2D(landscapePhoto,clamp(q+sway,0.,1.)).rgb;
    float shadow=noiseField(q*vec2(1.4,2.1)+vec2(-elapsedTime*.011,.23));
    ground*=1.-smoothstep(.40,.76,shadow)*.21*daylight;
    ground*=mix(vec3(.18,.27,.46),vec3(1.),daylight);
    ground*=mix(vec3(1.),mix(vec3(1.19,.82,.60),vec3(1.12,.96,.76),dawn),twilight*.77);
    ground*=1.-weather*.30;
    color=mix(ground,color,skyCoverage);
  }
  if(weather>.02){
    vec2 rain=vec2(uv.x+uv.y*.14,uv.y-elapsedTime*.72)*vec2(135.,18.);
    vec2 cell=floor(rain);vec2 f=fract(rain);float r=hash(cell);
    float streak=(1.-smoothstep(.015,.055,abs(f.x-.5)))*smoothstep(.1,.30,f.y)*(1.-smoothstep(.62,.9,f.y))*step(.71,r);
    color=mix(color,vec3(.74,.82,.90),streak*weather*.24*mix(.5,1.,daylight));
  }
  color+=flash*vec3(.67,.75,1.)*.36;
  gl_FragColor=vec4(clamp(color,0.,1.),1.);
}
`;
