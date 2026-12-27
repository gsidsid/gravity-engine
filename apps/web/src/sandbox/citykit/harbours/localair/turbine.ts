import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { cast, jamb, pad, screw, slab, up, weld } from '../../fabric/armour'
import { returnWall } from '../reveal'
import type { LocalPad } from './locations'

const graphite=metal.carbon(0x303637)
const boot=metal.elastic(0x1e2224)
const plated=metal.turned(0x958f83)
const tile=metal.ceramic(0x8d8c85)
const gas=metal.optic(0xd38946)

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

function pod(d:Yard,x:number,y:number,z:number,s:1|-1,q:number) {
  const {t,box,mid,fine}=d
  // The compressor sits behind an armoured intake grille. Separate
  // radial stages end in a lined vectoring throat, dark when parked.
  const n=fine ? 32 : mid ? 20 : 12
  pad(d,x,z,9.24,10.73,y+3.56,y+6.94,2.22,d.service,.27)
  pad(d,x,z,9.73,10.11,y+6.71,y+7.39,1.93,d.hull,.19)
  pad(d,x,z,8.85,9.36,y+7.26,y+7.79,2.58,d.lip,.19)
  t.pipe(boot,[x,y+7.64,z],[x,y+7.97,z],3.91,n)
  t.turn(plated,[x,y+7.98,z],[
    [-.19,3.98],[.11,4.06],[.21,3.87],[.21,3.46],[.06,3.33],[-.16,3.37],
  ],n,up)
  t.turn(graphite,[x,y+3.64,z],[
    [-.23,3.09],[-1.26,3.038],[-1.26,3.42],[-.91,3.42],[-.38,3.91],[-.04,3.86],
  ],n,up)
  t.pipe(ink,[x,y+3.31,z],[x,y+3.69,z],3.11,n)
  box(d.lip,x,y+8.104,z,.73,.374,7.57)
  box(weld,x,y+8.047,z,7.29,.341,.78)
  if(mid) {
    const blades=fine?15:9
    for(let j=0;j<blades;j++){
      const b=(j-(blades-1)*.5)*6.54/blades
      box(d.ice ? tile : weld,x,y+8.016,z+b,2*Math.sqrt(11.84-b*b),.14,.23)
    }
    for(let i=0;i<10;i++) {
      const a=i*Math.PI*.2,u=x+3.71*Math.cos(a),v=z+3.71*Math.sin(a)
      t.pipe(i%4?zinc:d.feature,[u,y+8.131,v],[u,y+8.264,v],.113,6)
    }
    if(fine)for(let i=-3;i<=3;i++)
      box(d.lip,x,y+3.174,z+.79*i,2*Math.sqrt(9.06-.6241*i*i),.66,.127)
  }
  const outer=returnWall(d,x+s*4.62,z,s)
  slab(outer,[0,y+5.36,5.51,2.367,.393],-.24,.281,graphite,.103)
  slab(outer,[0,y+5.43,4.93,1.74,.251],.172,.517,q<0?d.spine:tile,.096)
  outer.box(q<0 ? gas : d.light,0,y+5.49,.497,3.97,.273,.184)
  if(!mid)return
  jamb(outer,[0,y+5.417,4.802,1.54,.214],.44,.164,.147,weld)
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
