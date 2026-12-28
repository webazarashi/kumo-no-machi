export const screen = `#version 300 es
out vec2 uv;
void main(){
  uv=vec2(float(gl_VertexID<<1 & 2),float(gl_VertexID & 2));
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`

export const solid = `#version 300 es
precision highp float;
layout(location=0) in vec3 vertex;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 position;
layout(location=3) in vec4 size;
layout(location=4) in vec4 pigment;
layout(location=5) in vec4 rotation;
uniform mat3 camera;
uniform mat3 sun;
uniform vec4 frame;
uniform float tick;
uniform bool shadow;
out vec3 local,world,norm,albedo,lightSpace;
out vec3 dim;
flat out int mat;
flat out float life;
mat2 turn(float a){ return mat2(cos(a),sin(a),-sin(a),cos(a)); }
void main(){
  mat=int(size.w);
  vec3 p=vertex*size.xyz;
  vec3 n=normal/size.xyz;
  local=vertex; dim=size.xyz;
  albedo=pigment.xyz;
  p.xy=turn(rotation.y)*p.xy;
  n.xy=turn(rotation.y)*n.xy;
  p.xz=turn(-rotation.x)*p.xz;
  n.xz=turn(-rotation.x)*n.xz;
  norm=normalize(n);
  float t=clamp((tick-position.w)/.38,0.,1.);
  float grow=1.+2.38*(t-1.)*(t-1.)*(t-1.)+1.38*(t-1.)*(t-1.);
  vec3 org=position.xyz;
  if(shadow) grow=1.;
  if(rotation.z<2.) {
    org.y=mix(rotation.w-.46,org.y,grow);p.y*=grow;
  } else p*=grow;
  life=1.;
  float phase=tick*2.+org.x*3.;
  int motion=int(pigment.a);
  if(motion==1) p.z+=.05*sin(phase+vertex.x*1.8)*(.5-vertex.y);
  if(motion==2) {org.xz+=turn(-rotation.x)*vec2(sin(tick*.95)*.172,0.);org.y+=.016*abs(sin(tick*6.));}
  if(motion==3){
    life=fract(tick*.35+org.y*1.681);
    org.y=rotation.w+1.21+life*.978;
    org.x+=life*life*.42+.04*sin(phase);
    p*=.59+1.58*sin(life*3.14159);
    life=1.-life;
  }
  if(motion==4) p.x+=.016*sin(phase)*(.6+vertex.y);
  if(motion==5) p.x+=.013*sin(phase);
  world=org+p;
  vec3 l=sun*world;
  lightSpace=vec3(l.xy/34.+.5,.5-l.z/74.);
  vec3 v=camera*world;
  gl_Position=shadow?vec4(lightSpace*2.-1.,1.):vec4(v.xy*frame.xy+frame.zw,-v.z/37.,1.);
  if(grow<.005 || (shadow && mat==10)) gl_Position=vec4(2.);
}`

export const depthOnly = `#version 300 es
precision highp float;
void main(){}`

const math = `
float hash(vec2 p){
 vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 a+=dot(a,a.yzx+33.33);
 return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
vec3 hours(vec3 a,vec3 b,vec3 c,vec3 d,float h){
 return mix(mix(a,b,smoothstep(0.,1.,h)),mix(c,d,smoothstep(2.,3.,h)),smoothstep(1.,2.,h))*(1.-smoothstep(3.,4.,h))+a*smoothstep(3.,4.,h);
}
`
export const material = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 local,world,norm,albedo,lightSpace,dim;
flat in int mat;
flat in float life;
uniform sampler2DShadow shade;
uniform float tick,scale,age,light,hour,style;
uniform vec3 lightDir;
out vec4 color;
${math}
float stroke(vec2 p, vec2 end) {
 return 1.-smoothstep(.018,.04,length(p-end*clamp(dot(p,end)/dot(end,end),0.,1.)));
}
void main(){
 vec3 c=albedo;
 vec3 n=normalize(norm);
 vec2 q=abs(n.y)>.68?world.xz:vec2(abs(n.x)>abs(n.z)?world.z:world.x,world.y);
 vec2 p=local.xy;
 float weather=0.;
 float closeup=smoothstep(20.,64.,scale);
 if(scale>19. && mat>0 && mat<7){
   float grain=noise(q*15.);
   float mottling=noise(q*4.);
   if(mat==1) {
     vec2 w=dim.y>max(dim.x,dim.z)?q.yx:q;
     float ring=length(vec2(w.x*.49,w.y*5.)+mottling*.13);
     weather=sin(ring*18.)*.06+grain*.09-.05;
   }
   if(mat==2) weather=(grain-.5)*.135+(mottling-.5)*.16-max(0.,local.y)*.25;
   if(mat==3){
     vec2 tile=local.xz*dim.xz*vec2(6.,10.);
     float wave=.5+.5*cos(tile.y*6.28);
     weather=wave*.22-smoothstep(.72,1.,fract(tile.x))*.31-.026;
   }
   if(mat==4) {
     vec2 cracks=q*vec2(4.,2.6)+mottling*.59;
     float seam=min(abs(fract(cracks.x)-.5),abs(fract(cracks.y)-.5));
     weather=mottling*.27+grain*.14-.2-.21*(1.-smoothstep(.01,.079,seam));
   }
   if(mat==5) weather=.06*sin(45.*q.y+mottling*4.)+.17*(grain-.5);
   if(mat==6) c=mix(c,vec3(.55,.22,.08),smoothstep(.89,.96,grain*.46+mottling*.54+age*.27)*closeup);
   c*=1.+weather*closeup*(.59+age);
   c*=1.-age*closeup*.33*smoothstep(.6,.96,mottling*.72+grain*.28);
 }
 if(mat==9) c*=1.+.28*local.y+.21*(noise(world.xy*18.)-.5);
 if(mat==11){
   vec2 s=vec2(p.x,fract(p.y*3.)-.5);
   if(abs(p.y)<.391 && ((abs(s.x)<.053 && abs(s.y)<.299)|| (abs(s.x)<.285 && abs(abs(s.y)-.129)<.05))) c=vec3(1.,.94,.74);
 }
 if(mat==12) c*=.88+.26*sin(atan(p.x,p.y)*8.+tick*2.);
 if(mat==13) {
   float line=max(stroke(p,vec2(.22,.17)),stroke(p,vec2(-.16,.21)));
   if(length(p)>.39 && cos(12.*atan(p.x,p.y))>.72) line=1.;
   c=mix(c,vec3(.12,.15,.19),line);
 }
 float night=smoothstep(1.82,2.95,hour)*(1.-smoothstep(3.,4.,hour));
 float eve=smoothstep(1.,2.,hour)*(1.-smoothstep(2.,3.,hour));
 float dusk=night+eve*.55;
 float lambert=max(0.,dot(n,lightDir));
 float shadow=1.;
 if(max(abs(lightSpace.x-.5),abs(lightSpace.y-.5))<.499 && lambert>0.){
    float bias=.00029+.00053*(1.-lambert);
    shadow=texture(shade,lightSpace-vec3(0.,0.,bias));
 }
 float direct=lambert*shadow;
 vec3 ambient=mix(vec3(.66,.714,.82),vec3(.21,.284,.51),night);
 ambient+=vec3(.13,.141,.145)*n.y;
 ambient-=vec3(.099,.152,.109)*eve;
 vec3 sunColor=mix(vec3(.58,.48,.346),vec3(.98,.47,.19),eve);
 vec3 tint=ambient+direct*sunColor*(1.-night*.75);
 tint+=vec3(.048,.023,.015)*(1.-abs(n.y));
 vec3 rgb=c*tint+vec3(.032,.025,.052)*(1.-direct);
 rgb*=.71+light*.59;
 if(style>.5){
    float highlight=pow(max(0.,dot(n,normalize(lightDir+vec3(.34,.37,.87)))),16.);
    rgb=mix(rgb,vec3(dot(rgb,vec3(.32,.57,.11))),.105);
    rgb+=vec3(.174,.161,.139)*highlight*shadow;
    rgb+=vec3(.068,.053,.036)*max(n.y,0.);
 }else {
    rgb+=.037*(noise(q*11.)-.5);
 }
 float lit=0.;
 if(mat==7) {
   bool bulb=dim.z>.1;
   float pulse=.95+.05*sin(tick*3.+floor(world.x*7.));
   vec3 lamp=mix(vec3(1.,.55,.15),vec3(1.,.944,.51),pulse*(.25+.7*dusk));
   rgb=bulb?mix(c,vec3(1.,.76,.24),.43-max(0.,local.y)):mix(rgb*.57+vec3(.021,.069,.116),lamp,pulse*(.51+.49*dusk));
   lit=.48+dusk*.52;
 }
 if(mat==8) rgb+=vec3(.07,.13,.15)*(.7+local.y)*(1.-dusk);
 if(mat==11) rgb+=c*dusk*.77;
 if(mat==13) rgb+=c*dusk*.79;
 if(mat==10){
   if(life<.08) discard;
   color=vec4(mix(vec3(1.,.98,.88),vec3(.53,.61,.83),night),.16+life*.48); return;

 }
 color=vec4(rgb,.5+lit*.5);
}`

export const sky = `#version 300 es
precision highp float;
in vec2 uv;
uniform float aspect,hour;
out vec4 color;
${math}
float fbm(vec2 v){
 float f=noise(v)*.49;
 mat2 r=mat2(1.66,-1.29,1.29,1.66);
 v=r*v; f+=.26*noise(v);v=r*v;
 f+=.131*noise(v);v=r*v;f+=.071*noise(v);v=r*v;
 f+=.035*noise(v);
 return f;
}
float cloud(vec2 p){
 float d=length(p-vec2(.01,.36))-.208;
 d=min(d,length(p-vec2(.18,.183))-.223);
 d=min(d,length(p-vec2(.33,.056))-.179);
 d=min(d,length(p-vec2(.56,.024))-.19);
 d=min(d,length(p-vec2(.787,.164))-.128);
 d=min(d,length(p-vec2(.88,.222))-.129);
 d=min(d,length(p-vec2(1.08,.318))-.226);
 return d;
}
void main(){
 float h=hour;
 vec2 p=vec2(uv.x,(uv.y-.5)/aspect+.5);
 vec3 hi=hours(vec3(.24,.60,.83),vec3(.073,.534,.789),vec3(.327,.286,.638),vec3(.036,.065,.209),h);
 vec3 mid=hours(vec3(1.,.798,.667),vec3(.559,.857,.929),vec3(1.,.551,.399),vec3(.12,.304,.54),h);
 vec3 lo=hours(vec3(1.,.942,.753),vec3(1.,.968,.816),vec3(1.,.842,.494),vec3(.442,.559,.725),h);
 vec3 col=mix(lo,mid,smoothstep(.08,.59,uv.y));
 col=mix(col,hi,smoothstep(.43,1.04,uv.y));
 float night=smoothstep(2.,3.,h)*(1.-smoothstep(3.,4.,h));
 float evening=smoothstep(1.,2.,h)*(1.-smoothstep(2.,3.,h));
 vec2 sun=vec2(.756,.787-.083*evening+.032*night);
 float d=length((uv-sun)*vec2(1.,1./aspect));
 col+=vec3(1.,.735,.357)*.46*exp(-d*6.);
 col=mix(col,vec3(1.,1.,.86),(1.-smoothstep(.061,.065,d))*(.86-.18*sin(h*1.57)));
 vec2 star=p*22.;
 float shine=hash(floor(star));
 col+=vec3(.98,.93,.66)*(1.-smoothstep(.0,.073,length(fract(star)-.5)))*night*step(.73,shine);
 float haze=fbm(p*vec2(3.,18.)+p.y*.6);
 col=mix(col,vec3(.99,.979,.962),smoothstep(.52,.82,haze)*.31*(1.-night));
 vec3 lit=hours(vec3(1.,.97,.862),vec3(1.,.999,.934),vec3(1.,.848,.631),vec3(.634,.795,.981),h);
 vec3 shade=hours(vec3(.855,.72,.77),vec3(.596,.779,.904),vec3(.675,.407,.595),vec3(.131,.199,.399),h);
 vec2 a=vec2(p.x,(uv.y-.076)/aspect*1.17);
 for(int i=0;i<3;i++){
   vec2 v=i==0?vec2(a.x+.124,a.y-.393):i==1?a:vec2(a.x*1.16-.12,a.y+.293);
   if(i==0) v.y+=.17*v.x;
   if(i==1) v.x=1.-v.x;
   float f=fbm(v*8.+13.);
   float g=noise(v*39.);
   vec2 curl=v+vec2(.023*f,.11*(f-.5)+.020*(g-.5));
   float dist=cloud(curl);
   if(dist>.036 && v.y>.04) continue;
   float volume=fbm(v*6.+vec2(f*.53,g*.104));
   float fluff=smoothstep(.217,.69,volume-.238*f+.141);
   float shadow=smoothstep(-.007,.154,-dist+.12*(.54-f));
   vec3 c=mix(lit,shade,shadow*(.27+fluff*.76));
   c=mix(c,lit,.14*(1.-smoothstep(-.03,.0,dist)));
   float cover=max(1.-smoothstep(-.005,.005,dist),1.-smoothstep(.008,.059,v.y));
   col=mix(col,c,cover*(i==0?.61:1.));
 }
 vec2 w=vec2(p.x,uv.y/aspect);
 float m=fbm(w*vec2(5.,18.));
 float wisps=fbm(w*vec2(12.,39.));
 float flank=min(p.x+.053,1.071-p.x);
 float y=uv.y-.843-p.x*.048;
 float cirrus=max(0.,.263-flank)*1.44+.59*m+.25*wisps-abs(y)*3.;
 col=mix(col,mix(shade,lit,.85),smoothstep(.594,.675,cirrus)*.887);
 for(int bank=0;bank<3;bank++){
   vec2 q=vec2(bank==1?1.-uv.x:uv.x,uv.y/aspect);
   q.y-=(bank==0?.697:bank==1?.465:.356)/aspect;
   q.x+=bank==0?.025:.094;
   q.y-=.092*q.x;
   if(abs(q.y)>.183 || q.x>.57) continue;
   vec2 swell=q+vec2(.006,.041)*(fbm(q*33.)-.47);
   float rim=length(swell*vec2(1.,1.5))-.184;
   rim=min(rim,length((swell-vec2(.145,-.039))*vec2(1.,1.34))-.093);
   rim=min(rim,length((swell-vec2(.258,-.071))*vec2(1.,2.12))-.063);
   rim=min(rim,length((swell-vec2(.218,-.076))*vec2(.448,3.77))-.078);
   float shape=max(rim,-.092-swell.y);
   float inside=smoothstep(-.003,.063,-shape)*(.69+.27*noise(q*28.));
   col=mix(col,mix(lit,shade,inside),.79*(1.-smoothstep(-.002,.004,shape)));
 }
 color=vec4(col,1.);
}`

export const paper = `#version 300 es
precision highp float;
in vec2 uv;
uniform highp sampler2D paint,zbuf,air;
uniform vec2 pixel;
uniform float tick,style,hour;
out vec4 color;
${math}
void main(){
 vec2 drift=vec2(.022*sin(tick*.036+uv.y*5.),.003*cos(tick*.08));
 vec3 c=texture(air,uv*.95+.025+drift).rgb;
 vec4 front=texture(paint,uv);
 float z=texture(zbuf,uv).r;
 float edge=0.;
 if(z<1. || front.a>.001){
    c=z<1.?front.rgb:c*(1.-front.a)+front.rgb;
    if(style<.5){
      vec2 d=pixel*1.47;
      float dz=min(min(texture(zbuf,uv+d).r,texture(zbuf,uv-d).r),min(texture(zbuf,uv+vec2(d.x,-d.y)).r,texture(zbuf,uv+vec2(-d.x,d.y)).r));
      edge=smoothstep(.001,.005,z-dz);
      c=mix(c,vec3(.123,.134,.215),.66*edge);
    }
 }
 if(hour>1.02) {
   float g=0.;
   for(int i=0;i<8;i++){
     float t=float(i)*2.4;
     g+=max(0.,texture(paint,uv+vec2(cos(t),sin(t))*pixel*(float(i)+2.)*1.26).a-.51);
   }
   c+=vec3(1.,.42,.096)*g*.198*smoothstep(1.,2.6,hour)*(1.-smoothstep(3.,4.,hour));
 }
 float grain=hash(gl_FragCoord.xy)-.5;
 c+=grain*(style<.5?.039:.013);
 color=vec4(c,1.);
}`
