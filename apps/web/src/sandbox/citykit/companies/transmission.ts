import { clients } from './spectrum'
import { house } from './houses'

const ink=(key:string)=>{
  const value=parseInt(key.slice(1),16)
  return 'vec3('+[16,8,0].map(s=>(((value>>>s)&255)/255)**2).map(v=>v.toFixed(4)).join(',')+')'
}
const palette=clients.map(id=>ink(house(id).accent)).reduceRight((b,c,i)=>'row<'+i+'.5?'+c+':'+b)

// All clocks are integral harmonics of portTime's wrap. Eight to ten
// seconds per impression. The moving shutter is silent for most of a
// cycle; no text translates, changes scale or crosses an illustration.
export const transmission=String.raw`
vec3 signInk(float row){return ${palette};}
float reel(float row,float seconds,float phase){
  return fract(seconds*(318.+mod(row*17.,65.))*(.001/6.283185307)+phase);
}
// The optical gate serves an entire typeset line at once. On the
// smallest faces even half a word of the incoming plate is conspicuous.
// Leave two to three frames between plates at normal playback speeds.
float impression(float time) {
  return smoothstep(.448,.477,time)-smoothstep(.935,.964,time);
}
vec3 exchangePrint(vec3 front,vec3 reverse,vec3 black,float gate) {
  float open=smoothstep(.067,.5,abs(gate-.5));
  return mix(black,gate>.5?reverse:front,open);
}
float gasLine(float radius,float delta,float footprint){
  return 1.-smoothstep(max(0.,radius-.57*footprint),radius+.57*footprint,abs(delta));
}
// Two-dimensional design coordinates. Unit height for a landscape,
// unit width for a portrait. Only the illustrated half of the case
// carries moving highlights. The publisher's lettering stays dry.
vec3 ledReel(vec4 stock,vec2 xy,float row,bool tall,float phase,float seconds,float px,float night){
  vec3 dye=signInk(row);
  vec3 base=stock.rgb*stock.rgb;
  float t=reel(row,seconds,phase);
  float time=6.2831853*t;
  bool west=row==4.||row==7.||row==8.||row==11.;
  bool paper=row==0.||row==3.||row==11.;
  vec2 pos=tall?xy*vec2(1.,3.933333):xy*vec2(2.333333,1.);
  float x=west?.464:1.81;
  vec2 centre=tall?vec2(.5,.631):vec2(x,row==3.?.607:.5);
  vec2 finalSpot=tall?vec2(.5,.631):vec2(west||row==3.?1.8125:.525,.49);
  float split=xy.x;
  if(paper)split=.46*xy.y+.54*xy.x;
  else if(row==1.||row==4.)split=abs(xy.y-.5)*1.62+xy.x*.19;
  else if(row==2.||row==5.||row==9.)split=min(1.,length(xy-vec2(.5))*1.4142);
  else if(tall||row==6.)split=xy.y;
  float second=impression(t);
  float trans=4.*second*(1.-second);
  vec2 p=pos-(second>.5?finalSpot:centre);
  float r=length(p),stroke=0.;
  float fine=1.-smoothstep(2.,9.,px);
  float aa=.0018+.0042*min(7.,px);
  float beam=.5+.5*sin(time*2.);
  bool lit=abs(p.x)<.49&&abs(p.y)<.48;
  if(lit){
    float edge=1.-smoothstep(.394,.48,max(abs(p.x),abs(p.y)));
    if(paper){
      // Marlowe. A separation fringe passes through a suspended fold.
      float q=p.x+.128*sin(6.*p.y+time)+.074*cos(13.*p.y-time);
      stroke=.82*exp(-54.*abs(q-.29*cos(time*2.)));
      stroke+=.42*exp(-18.*abs(q+.14-.19*sin(time)));
    }else if(row==1.||row==4.){
      // KERN. Three indexing dogs lock to the bearing race.
      vec2 v=p/max(r,.001);
      float gear=v.x*(4.*v.x*v.x-3.);
      float tooth=v.y*(3.-4.*v.y*v.y);
      float engaged=gear*cos(6.*time)+tooth*sin(6.*time);
      stroke=gasLine(.008,r-.307,aa)*smoothstep(.63,.91,engaged);
      stroke+=.64*gasLine(.005,p.y-.31*cos(time*2.),aa);
    }else if(row==2.||row==5.){
      // Orsini. A narrow gate re-acquires the image on the optical axis.
      float gate=.143+.194*beam;
      stroke=gasLine(.006,r-gate,aa)*step(.022,min(abs(p.x),abs(p.y)));
      stroke+=.65*gasLine(.003,p.y+.08*sin(time*3.),aa)*smoothstep(.105,.19,abs(p.x));
    }else if(row==6.){
      // Pelagos echo as two finite returns on the vertical scale.
      float d=p.y-.128*sin(6.*p.x+time)-.214*sin(2.*time);
      stroke=gasLine(.008,d,aa)+.45*gasLine(.006,d-.048,aa);
    }else if(row==7.){
      // Strait Union. A freight seal goes through the transfer frame.
      float z=p.x-p.y*.85;
      stroke=gasLine(.074,p.y-.264*sin(time*2.),aa)*gasLine(.044,z+.242*cos(time*2.),aa);
      stroke+=.42*gasLine(.006,p.y+.32*cos(time*2.),aa);
    }else if(row==8.){
      vec2 star=p-vec2(.339*cos(time*2.),.235*sin(time*2.));
      stroke=exp(-64.*length(star))+gasLine(.002,star.x,aa)*gasLine(.081,star.y,aa);
    }else if(row==9.){
      // Solstice. Progression around an occulting limb.
      float arc=dot(p,vec2(cos(time*2.),sin(time*2.)));
      stroke=smoothstep(.124,.34,arc)*gasLine(.021,r-.349,aa);
    }else{
      float band=p.x-.323*sin(time*3.);
      stroke=gasLine(.015,band,aa)*gasLine(.288,p.y,aa);
      stroke+=.34*exp(-21.*abs(band));
    }
    stroke*=edge;
  }
  float image=stock.a;
  vec3 powder=mix(dye,vec3(1.,.953,.83),smoothstep(.47,1.,image)*.81);
  vec3 back=dye*(.018+.043*pos.y/(tall?4.:1.));
  vec3 printInk=back+powder*image*(.59+.38*image);
  // The indexing wave travels across the diffuser alone. Both plates
  // stay in register even where the illustration trades ends with copy.
  float sweep=1.-smoothstep(.0,.214,abs(split-second));
  vec3 light=exchangePrint(base,printInk,dye*(.032+.079*sweep),second);
  light+=dye*stroke*(.14+.14*fine)*(1.-trans);
  light+=light*stroke*.52*(1.-trans);
  // Clustered triads disappear into the diffuser before they alias.
  float cells=1.-smoothstep(.25,1.41,px);
  if(cells>0.)light*=1.+cells*(.082*cos(pos.x*512.)+.114*cos(pos.y*512.));
  // Ink should remain readable after adaptation on snow and damp steel.
  return light*(1.03+.11*night)*(1.-.114*trans);
}

vec3 neonType(vec4 plate,vec2 p,float row,float sub,float phase,float seconds,float px,float night) {
  vec3 dye=signInk(row);
  float t=reel(row,seconds,phase);
  float filament=plate.a;
  // The white centre of bent lettering must survive mip filtering.
  // Cooled phosphor on either bank retains the brand colour.
  float central=sub>.5?.69*smoothstep(.38,.85,filament):.63*smoothstep(.57,.98,filament);
  float broad=min(.46,.46*smoothstep(.71,4.1,px));
  vec3 core=mix(dye,vec3(1.,.943,.824),mix(central,max(central,.46),broad));
  float lit=filament*((sub>.5?.87:.52)+.81*filament+.37*broad);
  float dwell=impression(t);
  float gain=.94+.06*cos(6.283185*(3.*t-p.x));
  float residual=.26+.36*smoothstep(1.4,5.8,px);
  vec3 back=plate.rgb*plate.rgb;
  vec3 neon=core*lit*gain+(sub>.5?dye*.016:back*residual);
  if(sub>.5)return exchangePrint(back,neon*(.79+.21*night),dye*.014,dwell);
  return mix(back,neon,.74+.26*night);
}
`

// Match the three luminance envelopes at the product, its surveyed
// projector return and the finite-area scatter in the local air.
export const projectorTiming=String.raw`
float exhibit(float id,float seconds) {
  float repeatRate=id<.5?.337:(id<1.5?.48:.566);
  float t=fract(seconds*repeatRate/6.283185307);
  if(id<.5)return .5-.5*cos(6.2831853*t);
  if(id<1.5)return smoothstep(.093,.315,t)-smoothstep(.638,.874,t);
  return smoothstep(.12,.39,t)-smoothstep(.57,.86,t);
}
`
export function exhibit(id:number,seconds:number){
  const u=seconds*(id===0?.337:id===1?.48:.566)/(2*Math.PI)
  const t=u-Math.floor(u)
  if(!id)return .5-.5*Math.cos(2*Math.PI*t)
  return id===1?rise(.093,.315,t)-rise(.638,.874,t):rise(.12,.39,t)-rise(.57,.86,t)
}
function rise(a:number,b:number,v:number){
  const k=Math.max(0,Math.min(1,(v-a)/(b-a)))
  return k*k*(3-2*k)
}
// The luminaire meter and both print modes share the shutter clock.
export function switchPlate(row:number,seconds:number,phase:number){
  const position=seconds*(318+row*17%65)/6283.185307179586+phase
  const t=position-Math.floor(position)
  return rise(.448,.477,t)-rise(.935,.964,t)
}
