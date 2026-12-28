import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import type { Axes } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { cast, screw, slab, up, weld } from '../../fabric/armour'
import { inland } from '../reveal'

const graphite=metal.carbon(0x303637)
const boot=metal.elastic(0x1e2224)
const plated=metal.turned(0x958f83)
const tile=metal.ceramic(0x8d8c85)
const vane=metal.satin(0x575e5f)
const orange=metal.enamel(0xb06431)
const ceramic=metal.ceramic(0xaaa998)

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

// From the stairs the visible faces are the backs of the fairings.
// Put the isolation pin, status strip and boarding light on that side.
// The shallow tray leaves the air path and the stairs clear.
function isolation(d:Yard,x:number,y:number,z:number,q:number,reach:number) {
  const a=q<0?d:inland(d,x,z-reach)
  const u=q<0?x:0,b=q<0?z+reach:0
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

// Keep the same compressor cartridge, guard and accessible isolation
// handles. Each airframe supplies the surrounding duct and engine mount.
export function turbine(d:Yard,x:number,y:number,z:number,s:1|-1,q:1|-1,reach:number) {
  const {t,box,mid,fine}=d
  const n=fine?40:mid?24:16
  d.g.heatedFloor(()=>rotor(d,x,y,z,s*q))
  isolation(d,x,y,z,q,reach)
  t.turn(graphite,[x,y+3.64,z],[
    [-.23,3.09],[-1.26,3.038],[-1.26,3.42],[-.91,3.42],[-.38,3.91],[-.04,3.86],
  ],n,up)
  t.pipe(ink,[x,y+3.31,z],[x,y+3.69,z],3.11,n)
  if(fine)for(let i=-3;i<=3;i++)
    box(d.lip,x,y+3.174,z+.79*i,2*Math.sqrt(9.06-.6241*i*i),.66,.127)
  // Exhaust staining is confined to the bell and its sacrificial lip.
  t.turn(boot,[x,y+2.461,z],[[-.119,3.201],[-.119,3.518],[.213,3.518],[.213,3.319],[-.119,3.201]],n,up)
}
