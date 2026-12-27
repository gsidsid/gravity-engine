import { Y } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { tile } from '../../port/kit'
import { fan, fins } from '../crown/machine.ts'
import { folded, tray } from '../crown/shop.ts'
import { hatch } from '../crown/service.ts'
import { type Rig, pair, boot, lead, ash, lamp, sill, iron, chalk, trunk, guard } from './service.ts'

const zinc = metal.turned(0x959791)
const tar = metal.carbon(0x232730)
const green = metal.glass(0x233f37)
const ironGlass = metal.glass(0x344853)
const soot = metal.enamel(0x47423e)

// The air station has a real stepped dust trap and a flanged circulation
// fan on each plenum. Clearance for the lid and motor lifts is overhead.
export function fans(d:Rig,x:number,z:number,L:number,D:number,H:number,count:number) {
  const {shell,roof,casework,near,mid,shop,cold,hot,block}=d
  const pitch=L/count
  const r=Math.min(pitch*.406,D*.41,2.62)
  const step=Math.min(D*.138,pitch*.138)
  const foot=H*.154
  const height=H*(cold?.726:hot?.614:.682)
  if(mid)for(const i of pair)
    casework(iron,x,z+i*D*.317,L-.142,D*.192,0,foot+.12,Math.min(.21,D*.065))
  casework(tar,x,z,L,D,mid?foot:0,height,step,Math.min(.143,H*.072))
  for(let i=0;i<count;i++) {
    const u=x+(i-(count-1)*.5)*pitch
    const w=pitch-(mid?.102:.072)
    if(mid){
      const cap=height+H*.049
      casework(i%2?roof:shell,u,z,w,D+.081,height-.14,cap,step,.046)
      fan(shop,u,cap-.013,z,r,H-cap+.013,cold?7:hot?11:9,!cold)
      for(const s of pair) {
        if(near||s>0)fins(shop,u,(foot+height)*.5,z+s*D*.499,w-2*step-.13,
          (height-foot)*.646,s,i%2?sill:lead,near?7:3)
      }
      if(!near)continue
      for(const a of pair)for(const b of pair)
        d.bolt(u+a*w*.377,z+b*D*.385,cap,.051)
      if(i===0)block(d.caution,u-.265*w,cap+.019,z+D*.445,w*.201,.056,.125)
    } else {
      fan(shop,u,height-.023,z,r,H-height+.023)
    }
  }
}

// Top-access nutrient bay. The hatch, two filter trays and alarm remain
// accessible from the aisle, independently of the intake fan position.
export function filters(d:Rig,x:number,z:number,w:number,b:number,h:number) {
  const {shop,casework,mid,near,block,hot,cold,roof,shell,caution}=d
  const k=Math.min(w,b)
  casework(iron,x,z,w*.938,b*.894,0,h*.298,k*.151,.06)
  casework(shell,x,z,w,b,h*.21,h*.82,k*.169,Math.min(k*.062,h*.078))
  if(!mid){
    casework(roof,x-.061*w,z,w*.774,b*.71,h*.806,h,k*.14)
    return
  }
  casework(boot,x,z,w*.893,b*.803,h*.793,h*.867,k*.117,.03)
  for(const side of pair) {
    hatch(shop,x+w*.212*side,z,h*.862,w*.393,b*.739,side<0?roof:hot?soot:cold?chalk:lead,.104*h)
    fins(shop,x,h*.494,z+b*.498*side,w*.583,h*.296,side,lead,6)
  }
  const row=x+w*.153
  tray(shop,iron,h*.941,[[row-.107*w,z+b*.269],[row-.107*w,z-b*.168],
    [row-.023*w,z-b*.168-.084*w],[row+.181*w,z-b*.168-.084*w]],.121,.059*h)
  if(near){
    for(let j=0;j<4;j++)block(j===0?caution:sill,x-w*.192+j*.073*w,h*.691,z+b*.5,.041*w,.06*h,.091)
    block(iron,x+w*.234,h*.694,z+b*.5,.206,.097,.142)
    block(lamp,x+w*.234,h*.686,z+b*.5+.075,.128,.051,.054)
  }
}

// A field of sealed forced-growth trays. Segment lengths, metal gutters,
// south-facing glazing and pressure caps correspond to the actual rack.
export function glasshouse(d:Rig,x:number,z:number,L:number,D:number,H:number) {
  const {shop,mid,near,hot,cold,P,t,block,casework,shell,caution,roof}=d
  const k=Math.min(L,D)
  const sillY=H*.268, glassY=H*(hot?.587:cold?.712:.636)
  const e=L*.471,b=D*.443
  const rise=Math.min(.245*H,b*.446)
  casework(iron,x,z,L,D,0,sillY,k*.102,.077)
  if(!mid) {
    folded(shop,x-e,x+e,[[z-b,sillY-.061,tar],[z-b,H-rise,shell],[z-b+rise,H,hot?roof:green],
      [z+b-rise,H,shell],[z+b,H-rise,tar],[z+b,sillY-.061,iron]],shell)
    return
  }
  const len=e*2
  const pane=cold?ironGlass:green
  // Side sheets divide a dark process floor from the structural curb.
  casework(pane,x,z,len-.046,2*b-.047,sillY-.104,glassY,k*.092)
  const upper=H-.11
  const top=upper-rise
  const shoulder=Math.min(top-.073,glassY-.088)
  const joints=Math.max(2,Math.round(len/(cold?3.611:hot?2.799:3.28)))
  const bay=len/joints
  folded(shop,x-e,x+e,[[z-b,shoulder,iron],[z-b,top,shell],[z-b+rise,upper,pane],
    [z+b-rise,upper,d.roof],[z+b,top,lead],[z+b,shoulder,iron]],d.roof)
  for(let j=0;j<=joints;j++) {
    const q=x-e+j*bay
    const m=j%4?iron:sill
    if(near||!(j%2)||j===joints) {
      for (const i of pair) {
        const u=z+i*b
        const v=z+i*(b-rise)
        t.beam(m,P(q,sillY-.06,u),P(q,top,u),.098,.111)
        t.beam(m,P(q,top,u),P(q,upper,v),.128,.108)
      }
      t.beam(j%3?sill:lead,P(q,upper,z-b+rise),P(q,upper,z+b-rise),.148,.153)
    }
    if(j===joints)continue
    // At low latitude the sun baffles are skewed fixed blades. Ice
    // keeps a narrow joint with a trace heater. Alpine opens air vents.
    const u=q+bay*.5, span=b-rise
    if(hot) {
      const count=near?6:3
      const pitch=bay/count
      for(let a=0;a<count;a++){
        const p=q+(a+.5)*pitch
        const shade=j%4===2?sill:j%3===0?soot:roof
        const start=p-pitch*.29
        t.face([P(start,upper-.026,z-span),P(start+.578*pitch,upper+.106,z-span),
          P(start+.578*pitch,upper+.106,z+span),P(start,upper-.026,z+span)],shade,Y)
        if(near)block(zinc,start+.54*pitch,upper+.071,z,.052,.071,span*2)
      }
    }else if(cold||j%3===1) {
      casework(cold&&j%3?d.s.p.rib:shell,u,z,bay*.914,span*1.92,upper-.043,H-.029,.163,.042)
      if(near){
        block(cold?iron:sill,u,upper+.083,z,bay*.748,.036,.061)
        block(caution,u-bay*.316,upper+.085,z+.117,.227,.039,.17)
      }
    }else {
      block(iron,u,upper+.02,z,bay-.049,.045,.085)
      if(near)for(const side of pair)block(sill,u,upper+.021,z+span*.51*side,bay-.071,.043,.045)
    }
  }
  for(const side of pair) {
    const size=side*b
    block(iron,x,glassY-.047,z+size,len+.169,.19,.212)
    block(sill,x,glassY+.051,z+size,len+.115,.061,.216)
    if(near)for(const sign of pair){
      const u=x+sign*e
      const at=z+size
      t.pipe(d.pipe,P(u,sillY-.138,at),P(u,glassY+.086,at),.081,10)
    }
  }
  const outer=z+b
  const axis=d.vector(0,0,1)
  const gap=Math.min(.24*e,1.36)
  const base=sillY+.043
  const high=glassY-.18
  if(high-base>.63&&2*e>5) {
    // Recessed maintenance wicket in the south row. Greenhouse windows
    // use tinted stock; the access compartment is the occupied bay.
    const left=x-gap,right=x+gap
    d.s.g.sheet(tile.glazing,0x5a665c,[P(left,high,outer),P(right,high,outer),
      P(right,base,outer),P(left,base,outer)],axis)
    for(const u of [left,right])block(iron,u,(high+base)*.5,outer,.106,high-base+.12,.141)
    block(sill,x,base,outer,2*gap,.107,.184)
    block(sill,x,high,outer,2*gap,.118,.172)
  }
  if(near)block(lamp,x+e-.47,glassY-.054,outer+.117,.357,.049,.064)
}

export function gallery(d:Rig,x0:number,x1:number,z:number,depth:number) {
  if(!d.mid)return
  const {block,near,cold}=d
  const length=x1-x0
  const n=Math.max(2,Math.ceil(length/3.17))
  const w=length/n
  block(boot,(x1+x0)*.5,.056,z,length,.112,depth)
  for(let i=0;i<n;i++) {
    const u=x0+(i+.5)*w
    block(i%4===1?lead:ash,u,.134,z,w-.057,.077,depth-.087)
    if(near){
      block(iron,u-.286*w,.17,z+depth*.327,w*.226,.021,.117)
      block(cold?sill:d.caution,u-.286*w,.182,z+depth*.327,w*.151,.012,.042)
    }
  }
  guard(d,[x0+.117,z+depth*.42],[x1-.117,z+depth*.42],.153)
}

// A common hydraulic return connects terraced equipment, changing
// direction only at accessible straight-sided junctions.
export function returnDuct(d:Rig,x0:number,x1:number,z:number,w:number) {
  const y=.35
  trunk(d,d.pipe,[[x0,z-w],[x0,z-.74],[x0+.74,z],[x1-.74,z],[x1,z-.74],[x1,z-w]],y,.456,.474)
  if(!d.mid)return
  for(const x of [x0+.93,x1-.93]) {
    d.block(sill,x,.075,z,.147,.15,.698)
    if(d.near)d.block(iron,x,.109,z,.234,.064,.656)
  }
}
