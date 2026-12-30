import { clients } from './campaigns.ts'
import { house } from './houses.ts'

const ink=(key:string)=>{
  const value=parseInt(key.slice(1),16)
  return 'vec3f('+[16,8,0].map(s=>(((value>>>s)&255)/255)**2).map(v=>v.toFixed(4)).join(',')+')'
}
const palette = clients.map(id => ink(house(id).accent)).join(',\n  ')
// All clocks are integral harmonics of portTime's wrap. Eight to ten
// seconds per impression. The moving shutter is silent for most of a
// cycle; no text translates, changes scale or crosses an illustration.
export const transmission = /* wgsl */ `
const signPalette = array(
  ${palette}
);
fn signInk(row: f32) -> vec3f { return signPalette[min(u32(row),${clients.length-1}u)]; }
fn reel(row: f32, seconds: f32, phase: f32) -> f32 {
  return fract(seconds*(318.+((row*17.)%65.))*(.001/6.283185307)+phase);
}
// The optical gate serves an entire typeset line at once. On the
// smallest faces even half a word of the incoming plate is conspicuous.
// Leave two to three frames between plates at normal playback speeds.
fn impression(time: f32) -> f32 {
  return smoothstep(.448,.477,time)-smoothstep(.935,.964,time);
}
fn exchangePrint(front: vec3f, backPlate: vec3f, black: vec3f, gate: f32) -> vec3f {
  let open = smoothstep(.067,.5,abs(gate-.5));
  return mix(black,select(front,backPlate,gate>.5),open);
}
fn gasLine(radius: f32, delta: f32, footprint: f32) -> f32 {
  return 1.-smoothstep(max(0.,radius-.57*footprint),radius+.57*footprint,abs(delta));
}
// Two-dimensional design coordinates. Unit height for a landscape,
// unit width for a portrait. Only the illustrated half of the case
// carries moving highlights. The publisher's lettering stays dry.
fn ledReel(stock: vec4f, xy: vec2f, row: f32, tall: bool, phase: f32, seconds: f32, px: f32, night: f32) -> vec3f {
  let dye = signInk(row);
  let base = stock.rgb*stock.rgb;
  let t = reel(row,seconds,phase);
  let time = 6.2831853*t;
  let west = row==4.||row==7.||row==8.||row==11.;
  let paper = row==0.||row==3.||row==11.;
  let pos = xy*select(vec2f(2.333333,1.),vec2f(1.,3.933333),tall);
  let x = select(1.81,.464,west);
  let centre = select(vec2f(x,select(.5,.607,row==3.)),vec2f(.5,.631),tall);
  let finalSpot = select(vec2f(select(.525,1.8125,west||row==3.),.49),vec2f(.5,.631),tall);
  var split = xy.x;
  if (paper) { split=.46*xy.y+.54*xy.x; }
  else if (row==1.||row==4.) { split=abs(xy.y-.5)*1.62+xy.x*.19; }
  else if (row==2.||row==5.||row==9.) { split=min(1.,length(xy-vec2f(.5))*1.4142); }
  else if (tall||row==6.) { split=xy.y; }
  let second = impression(t);
  let trans = 4.*second*(1.-second);
  let p = pos-select(centre,finalSpot,second>.5);
  let r = length(p);
  var stroke = 0.;
  let fine = 1.-smoothstep(2.,9.,px);
  let aa = .0018+.0042*min(7.,px);
  let beam = .5+.5*sin(time*2.);
  let lit = abs(p.x)<.49&&abs(p.y)<.48;
  if (lit) {
    let edge = 1.-smoothstep(.394,.48,max(abs(p.x),abs(p.y)));
    if (paper) {
      // Marlowe. A separation fringe passes through a suspended fold.
      let q = p.x+.128*sin(6.*p.y+time)+.074*cos(13.*p.y-time);
      stroke=.82*exp(-54.*abs(q-.29*cos(time*2.)));
      stroke+=.42*exp(-18.*abs(q+.14-.19*sin(time)));
    } else if (row==1.||row==4.) {
      // KERN. Three indexing dogs lock to the bearing race.
      let v = p/max(r,.001);
      let gear = v.x*(4.*v.x*v.x-3.);
      let tooth = v.y*(3.-4.*v.y*v.y);
      let engaged = gear*cos(6.*time)+tooth*sin(6.*time);
      stroke=gasLine(.008,r-.307,aa)*smoothstep(.63,.91,engaged);
      stroke+=.64*gasLine(.005,p.y-.31*cos(time*2.),aa);
    } else if (row==2.||row==5.) {
      // Orsini. A narrow gate re-acquires the image on the optical axis.
      let gate = .143+.194*beam;
      stroke=gasLine(.006,r-gate,aa)*step(.022,min(abs(p.x),abs(p.y)));
      stroke+=.65*gasLine(.003,p.y+.08*sin(time*3.),aa)*smoothstep(.105,.19,abs(p.x));
    } else if (row==6.) {
      // Pelagos echo as two finite returns on the vertical scale.
      let d = p.y-.128*sin(6.*p.x+time)-.214*sin(2.*time);
      stroke=gasLine(.008,d,aa)+.45*gasLine(.006,d-.048,aa);
    } else if (row==7.) {
      // Strait Union. A freight seal goes through the transfer frame.
      let z = p.x-p.y*.85;
      stroke=gasLine(.074,p.y-.264*sin(time*2.),aa)*gasLine(.044,z+.242*cos(time*2.),aa);
      stroke+=.42*gasLine(.006,p.y+.32*cos(time*2.),aa);
    } else if (row==8.) {
      let star = p-vec2f(.339*cos(time*2.),.235*sin(time*2.));
      stroke=exp(-64.*length(star))+gasLine(.002,star.x,aa)*gasLine(.081,star.y,aa);
    } else if (row==9.) {
      // Solstice. Progression around an occulting limb.
      let arc = dot(p,vec2f(cos(time*2.),sin(time*2.)));
      stroke=smoothstep(.124,.34,arc)*gasLine(.021,r-.349,aa);
    } else {
      let band = p.x-.323*sin(time*3.);
      stroke=gasLine(.015,band,aa)*gasLine(.288,p.y,aa);
      stroke+=.34*exp(-21.*abs(band));
    }
    stroke*=edge;
  }
  let image = stock.a;
  let powder = mix(dye,vec3f(1.,.953,.83),smoothstep(.47,1.,image)*.81);
  let back = dye*(.018+.043*pos.y/select(1.,4.,tall));
  let printInk = back+powder*image*(.59+.38*image);
  // The indexing wave travels across the diffuser alone. Both plates
  // stay in register even where the illustration trades ends with copy.
  let sweep = 1.-smoothstep(.0,.214,abs(split-second));
  var light = exchangePrint(base,printInk,dye*(.032+.079*sweep),second);
  light+=dye*stroke*(.14+.14*fine)*(1.-trans);
  light+=light*stroke*.52*(1.-trans);
  // Clustered triads disappear into the diffuser before they alias.
  let cells = 1.-smoothstep(.25,1.41,px);
  if (cells>0.) { light*=1.+cells*(.082*cos(pos.x*512.)+.114*cos(pos.y*512.)); }
  // Ink should remain readable after adaptation on snow and damp steel.
  return light*(1.03+.11*night)*(1.-.114*trans);
}

fn neonType(plate: vec4f, p: vec2f, row: f32, sub: f32, phase: f32, seconds: f32, px: f32, night: f32) -> vec3f {
  let dye = signInk(row);
  let t = reel(row,seconds,phase);
  let filament = plate.a;
  // The white centre of bent lettering must survive mip filtering.
  // Cooled phosphor on either bank retains the brand colour.
  let central = select(.63*smoothstep(.57,.98,filament),.69*smoothstep(.38,.85,filament),sub>.5);
  let broad = min(.46,.46*smoothstep(.71,4.1,px));
  let core = mix(dye,vec3f(1.,.943,.824),mix(central,max(central,.46),broad));
  let lit = filament*((select(.52,.87,sub>.5))+.81*filament+.37*broad);
  let dwell = impression(t);
  let gain = .94+.06*cos(6.283185*(3.*t-p.x));
  let residual = .26+.36*smoothstep(1.4,5.8,px);
  let back = plate.rgb*plate.rgb;
  let neon = core*lit*gain+select(back*residual,dye*.016,sub>.5);
  if (sub>.5) { return exchangePrint(back,neon*(.79+.21*night),dye*.014,dwell); }
  return mix(back,neon,.74+.26*night);
}
`

// Match the three luminance envelopes at the product, its surveyed
// projector return and the finite-area scatter in the local air.
export const projectorTiming = /* wgsl */ `
fn exhibit(id: f32, seconds: f32) -> f32 {
  let repeatRate = select(select(.566,.48,id<1.5),.337,id<.5);
  let t = fract(seconds*repeatRate/6.283185307);
  if (id<.5) { return .5-.5*cos(6.2831853*t); }
  if (id<1.5) { return smoothstep(.093,.315,t)-smoothstep(.638,.874,t); }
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
