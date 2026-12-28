import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import type { Axes } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { cast, intake, jamb, pad, screw, slab, up, weld } from '../../fabric/armour'
import { inland, returnWall } from '../reveal'
import type { LocalPad } from './locations'

const graphite=metal.carbon(0x303637)
const boot=metal.elastic(0x1e2224)
const plated=metal.turned(0x958f83)
const tile=metal.ceramic(0x8d8c85)
const gas=metal.optic(0xd38946)
const vane=metal.satin(0x575e5f)
const orange=metal.enamel(0xb06431)
const ceramic=metal.ceramic(0xaaa998)

// Four independent oleo struts terminate on the surveyed shoe marks.
// Polished rods run through rubber gaiters and clipped screw flanges.
export function legs(d:Yard,p:LocalPad) {
  const {y}=p, {t,mid,fine,box}=d
  for(const s of sides)for(const q of sides) {
    const x=p.x+s*4.65,z=p.z+q*8.56
    pad(d,x,z,2.79,4.11,y,y+.34,.64,boot,.08)
    pad(d,x,z,2.57,3.79,y+.24,y+.51,.5,weld,.09)
    box(graphite,x,y+.698,z,1.48,.658,2.738,.16)
    t.pipe(plated,[x,y+.91,z],[x,y+2.57,z],.486,fine?20:10)
    t.pipe(d.lip,[x,y+1.46,z],[x,y+3.72,z],.731,mid?16:8)
    box(cast,x,y+3.22,z,2.61,1.63,4.69,.43)
    if(!mid)continue
    t.pipe(ink,[x,y+1.424,z],[x,y+1.726,z],.807,14)
    for(const hand of sides){
      t.pipe(zinc,[x,y+.623,z+hand*1.09],[x,y+2.81,z+hand*1.82],.183,10)
      t.pipe(graphite,[x,y+1.752,z+hand*1.467],[x,y+2.62,z+hand*1.76],.29,10)
      t.pipe(d.feature,[x-.827,y+.74,z+hand*.84],[x+.827,y+.74,z+hand*.84],.246,10)
    }
    if(fine)for(let j=0;j<8;j++){
      const a=j*Math.PI/4,u=x+.657*Math.cos(a),v=z+.657*Math.sin(a)
      t.pipe(zinc,[u,y+1.347,v],[u,y+1.473,v],.064,6)
    }
  }
}

// Four de-iced inlets. The stopped rotors have opposite handedness on
// adjacent spars. Their blades sit in the recess below the inlet guard,
// with a full pitch bearing and a separate seal behind the spinner.
function rotor(d:Yard,x:number,y:number,z:number,hand:number) {
  const {t,box,mid,fine}=d
  const n=fine?40:mid?28:16
  t.pipe(boot,[x,y+7.64,z],[x,y+7.807,z],3.91,n)
  t.turn(plated,[x,y+7.98,z],[
    [-.19,3.98],[.11,4.06],[.21,3.87],[.21,3.46],[.06,3.33],[-.181,3.37],
  ],n,up)
  const blades=fine?14:mid?10:8
  const v=.219*hand,u=Math.sqrt(1-v*v)
  for(let i=0;i<blades;i++) {
    const a=(i+.201)*Math.PI*2/blades
    const c=Math.cos(a),s=Math.sin(a)
    const axes:Axes=[[c*u,v,s*u],[-c*v,u,-s*v],[-s,0,c]]
    t.box(vane,[x-1.957*s+.237*c*hand,y+7.875,z+1.957*c+.237*s*hand],
      [.358,.047,2.883],0,axes)
  }
  t.pipe(rib,[x,y+7.759,z],[x,y+8.303,z],.837,mid?20:10)
  t.turn(d.ice?ceramic:d.lip,[x,y+8.271,z],[
    [-.036,.777],[.092,.713],[.137,.621],[.137,.383],[.053,.312],[.053,0],
  ],mid?20:10,up)
  box(d.lip,x,y+8.104,z,.73,.374,7.57)
  box(weld,x,y+8.047,z,7.29,.341,.78)
  const bars=fine?6:mid?4:2
  for(const side of sides)for(let i=0;i<bars;i++) {
    const b=side*(.638+i*2.431/Math.max(1,bars-1))
    box(d.ice?tile:weld,x,y+8.049,z+b,2*Math.sqrt(11.84-b*b),.127,.139)
  }
  if(!mid)return
  for(let i=0;i<12;i++) {
    const a=(i+.5)*Math.PI/6,u=x+3.71*Math.cos(a),v=z+3.71*Math.sin(a)
    t.pipe(i%4?zinc:orange,[u,y+8.131,v],[u,y+8.264,v],.113,6)
  }
  t.pipe(boot,[x,y+8.303,z],[x,y+8.381,z],.297,16)
  if(fine){
    t.pipe(plated,[x,y+8.37,z],[x,y+8.418,z],.22,12)
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3,u=x+.51*Math.cos(a),v=z+.51*Math.sin(a)
      t.pipe(cast,[u,y+8.379,v],[u,y+8.429,v],.058,6)
    }
    for(const s of sides) {
      box(boot,x+s*2.24,y+8.219,z,.746,.072,.49)
      box(orange,x+s*2.24,y+8.273,z,.523,.083,.379)
    }
  }
}

// The removable side fairing closes the service opening between the
// two major 45-degree cuts. Coolant lines terminate in full union nuts.
function fairing(d:Yard,x:number,y:number,z:number,q:number) {
  const a=q>0?d:inland(d,x,z-5.365)
  const u=q>0?x:0,b=q>0?z+5.365:0
  slab(a,[u,y+5.12,4.181,2.538,.409],b-.239,b+.067,graphite,.072)
  slab(a,[u,y+5.371,3.924,1.768,.221],b+.018,b+.146,d.hull,.049)
  a.box(d.dry?orange:d.service,u,y+4.194,b+.087,3.628,.317,.137,.046)
  if(q>0){
    intake(a,u,y+5.381,b+.152,3.338,1.168,d.ice?6:4)
  }else{
    slab(a,[u,y+5.309,3.42,1.377,.217],b+.109,b+.229,weld,.039)
    a.box(ink,u,y+5.324,b+.244,2.781,.76,.104)
    a.box(gas,u,y+5.398,b+.293,2.241,.179,.057)
  }
  if(!d.mid)return
  for(const s of sides) {
    a.box(cast,u+s*1.95,y+5.207,b+.143,.173,1.879,.233,.052)
    a.box(plated,u+s*1.956,y+5.382,b+.267,.134,.863,.057)
    if(d.fine)for(const k of sides)
      screw(a,u+s*1.953,y+5.296+k*.661,b+.262,.071)
  }
}

// From the stairs the visible faces are the backs of the fairings.
// Put the isolation pin, status strip and boarding light on that side.
// The shallow tray leaves the air path and the stairs clear.
function isolation(d:Yard,x:number,y:number,z:number,q:number) {
  const a=q<0?d:inland(d,x,z-5.365)
  const u=q<0?x:0,b=q<0?z+5.365:0
  slab(a,[u,y+5.191,4.369,2.461,.342],b-.178,b+.123,rib,.097)
  slab(a,[u,y+5.207,3.921,1.941,.281],b+.067,b+.224,d.hull,.064)
  slab(a,[u,y+5.766,3.529,.458,.118],b+.138,b+.317,ink,.037)
  a.box(d.fire,u,y+5.714,b+.321,2.947,.127,.079)
  for(const s of sides){
    a.box(weld,u+s*1.312,y+4.869,b+.238,.672,.812,.184,.058)
    if(!d.mid)continue
    a.box(d.ice?ceramic:orange,u+s*1.312,y+4.911,b+.326,.498,.524,.081,.036)
    a.t.pipe(plated,[u+s*1.312,y+4.929,b+.352],[u+s*1.312,y+4.929,b+.494],.137,d.fine?12:8)
    if(d.fine)for(const r of sides)
      screw(a,u+s*1.828,y+5.139+r*.566,b+.229,.069)
  }
  if(!d.mid)return
  a.box(graphite,u,y+4.881,b+.217,1.648,.744,.123,.047)
  a.box(d.feature,u,y+4.972,b+.282,1.259,.137,.061)
  a.box(plated,u,y+4.693,b+.289,.728,.097,.066)
}

function pod(d:Yard,x:number,y:number,z:number,s:1|-1,q:number) {
  const {t,box,mid,fine}=d
  // The compressor sits behind an armoured intake grille. Separate
  // radial stages end in a lined vectoring throat, dark when parked.
  const n=fine ? 40 : mid ? 24 : 16
  pad(d,x,z,9.24,10.73,y+3.56,y+6.94,2.22,d.service,.27)
  pad(d,x,z,9.73,10.11,y+6.71,y+7.39,1.93,d.hull,.19)
  pad(d,x,z,8.85,9.36,y+7.26,y+7.79,2.58,d.lip,.19)
  d.g.heatedFloor(()=>rotor(d,x,y,z,s*q))
  fairing(d,x,y,z,q)
  isolation(d,x,y,z,q)
  t.turn(graphite,[x,y+3.64,z],[
    [-.23,3.09],[-1.26,3.038],[-1.26,3.42],[-.91,3.42],[-.38,3.91],[-.04,3.86],
  ],n,up)
  t.pipe(ink,[x,y+3.31,z],[x,y+3.69,z],3.11,n)
  if(fine)for(let i=-3;i<=3;i++)
    box(d.lip,x,y+3.174,z+.79*i,2*Math.sqrt(9.06-.6241*i*i),.66,.127)
  const outer=returnWall(d,x+s*4.62,z,s)
  slab(outer,[0,y+5.36,5.51,2.367,.393],-.24,.281,graphite,.103)
  slab(outer,[0,y+5.43,4.93,1.74,.251],.172,.517,q<0?d.spine:tile,.096)
  outer.box(q<0 ? gas : d.light,0,y+5.49,.497,3.97,.273,.184)
  if(!mid)return
  jamb(outer,[0,y+5.417,4.802,1.54,.214],.44,.164,.147,weld)
  for(const k of sides){
    const u=k*2.653
    outer.box(graphite,u,y+5.222,.189,.392,2.417,.603,.066)
    outer.box(q>0?ceramic:orange,u,y+5.184,.472,.216,1.818,.089,.027)
  }
  if(fine)for(const k of sides)for(const h of sides)
    screw(outer,2.13*k,y+5.416+h*.522,.515,.084)
}

// Paired lift cassettes are carried by box spars, clear of the boarding
// door between them. The outside conduit never crosses the door sill.
export function power(d:Yard,p:LocalPad) {
  const {x,y,z}=p
  const {box,mid,fine,t}=d
  for(const s of [-1,1] as const)for(const q of sides) {
    const u=x+s*12.11,b=z+q*9.87
    box(rib,x+s*7.16,y+4.46,b,6.41,2.62,8.17,.57)
    box(d.hull,x+s*7.37,y+5.78,b,4.71,.91,7.78,.27)
    pod(d,u,y,b,s,q)
    if(!mid)continue
    const out=returnWall(d,u+s*4.2,b,s)
    for(const k of sides) {
      box(d.feature,x+s*6.982,y+6.36,b+k*2.43,3.63,.42,.899,.127)
      t.pipe(plated,[x+s*5.47,y+4.84,b+k*4.213],[x+s*8.51,y+4.84,b+k*4.213],.293,10)
      if(fine) {
        out.box(graphite,3.274*k,y+5.43,.239,.857,3.16,.774,.109)
        out.box(zinc,3.274*k,y+5.43,.667,.419,2.71,.33)
      }
    }
  }
}
