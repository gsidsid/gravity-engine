import { metal } from '../../../port/metalwork'
import { type Rig, ahead, bronze, gun, nickel, pair, steel, zinc } from './kit'
import { applied, birch, black, butter, channel, copper, mist, seal, survey, taillight } from './marqueeCast'

const aubergine=metal.enamel(0x52334b),gasket=metal.elastic(0x1e2023)
const icebox=metal.enamel(0x294351),straw=metal.optic(0xce8961),rust=metal.grit(0x813724)

// A pressed, outward-flaring sound horn. The rear throat seats in the
// carrier and the six apertures of the owner's device cap the voice coil.
export function listening(b:Rig){
  const {ice,dry,t,at,rod,box,fine,plate,bolt,p}=b
  const q=survey(b),{x,u,dir:s,y,d,z,run,variant}=q
  const v=ice?3.946:dry?4.009:3.991
  const ear=at(u,v,d)
  const metalwork=ice?nickel:dry?copper:bronze
  const field=ice?icebox:dry?rust:aubergine
  const width=run+.506,rail=d-.168
  const edge=x+s*(width*.5-.071)
  // Cantilever and punched installation plates. The two front
  // hangers also tie into the edge of the existing soffit.
  for(const a of [edge,u]){
    box(steel,a,3.881,(d-.311)*.5,.213,.211,d-.416)
    box(gun,a,3.726,d-.379,.162,.558,.234)
    box(steel,a,4.027,d-.248,.12,.622,.132)
    if(fine)box(metalwork,a,3.576,d-.26,.223,.059,.079)
  }
  const c=(edge+u)*.5,length=Math.abs(edge-u)+.259
  box(black,c,3.949,rail-.068,length,.239,.152)
  t.loft(field,[[-.597,.19,.183,.022],[-.421,.219,.194,.027],
    [-.184,.497,.389,.074],[-.065,.55,.416,.097]],ear,ahead)
  t.loft(metalwork,[[-.089,.553,.414,.093],[-.016,.539,.402,.089]],ear,ahead)
  t.loft(gasket,[[-.035,.511,.377,.079],[.006,.487,.351,.067]],ear,ahead)
  const n=fine?29:15
  t.band(metalwork,ear,-.021,.054,.304,.253,0,n,ahead)
  rod(gun,[u,v,d-.046],[u,v,d+.065],.27,n)
  seal(b,q,v,d+.091,ice?mist:dry?taillight:butter)
  if(fine)for(const e of pair)for(const k of pair){
    const a=u+e*.413
    bolt(a,v+k*.256,d+.005)
  }

  if(ice){
    // Two parallel heat traces run through divider blocks at the ends
    // of a milky lens. Black printed type reads even against snow.
    const h=width*.5
    box(icebox,x,y,d-.103,width+.227,.657,.226)
    plate(zinc,x,y,d-.014,width+.099,.732,.072,.031)
    plate(mist,x,y,d+.009,width-.094,.696,.061,.017)
    applied(b,q,black)
    for(const e of pair){
      const a=x+e*(h+.035),a0=x-h-.078,a1=x+h+.078
      rod(nickel,[a0,y+.386*e,d-.055],[a1,y+.386*e,d-.055],.03,11)
      box(steel,a,y,d+.019,.118,.891,.082)
      if(fine)for(const k of pair)bolt(a,y+.33*k,d+.058,.017)
    }
  }else if(dry){
    // A bronze sign at the lip of a crank-out solar vane. Expose the
    // underside pivot and bearing shoes between the vane and amplifier.
    const u0=x-s*width*.37
    box(rust,x,3.653,d-.085,width+.132,.118,.171)
    box(copper,x,3.63,d-.006,width+.201,.052,.063)
    for(const e of pair){
      const a=x+e*(width*.5-.048)
      box(steel,a,4.008,d-.163,.084,.871,.143)
      rod(bronze,[a,4.36,d-.235],[a,4.36,d+.009],.066,10)
      if(fine)bolt(a,4.36,d+.008,.021)
    }
    box(copper,x,4.388,d-.109,width+.351,.078,.47)
    box(rust,x,4.377,d+.096,width+.302,.134,.073)
    box(taillight,u0,4.379,d+.132,width*.156,.024,.011)
    channel(b,q,straw,3.653,d-.085)
  }else{
    // A separate suspended enamel tab behind every original metal
    // sort. The mounting pins share their shadow with the groove joints.
    const {p:line,scale}=q.form
    box(aubergine,x,y+.332,rail,width+.073,.138,.222)
    box(metalwork,x,y+.384,rail+.024,width+.157,.059,.172)
    for(const [i,{origin,form:[,xy]}] of line.sorts.entries()){
      let a=Infinity,c=-Infinity
      for(let j=0;j<xy.length;j+=2){a=Math.min(a,xy[j]);c=Math.max(c,xy[j])}
      // Carry the enamel beyond the two outside strokes so the black
      // ink stays outlined at a grazing angle. Preserve internal kerning.
      const end=i===0?-1:i===line.sorts.length-1?1:0
      const u=x+p.side*((origin+(a+c)*.5)*scale+end*.027)
      const k=(i+variant)%2,w=(c-a)*scale+.009+(end?.054:0)
      const front=z-.015-.009*k
      box(nickel,u,y+.291,d-.071,w*.25,.169,.178)
      plate(k?birch:copper,u,y+.024*k,front-.041,w,.677+.035*k,.082,.016)
      if(fine)box(gun,u,y-.306+.012*k,front-.001,w*.433,.012,.009)
    }
    for(const e of pair)box(gun,x+e*width*.404,y+.158,rail-.022,.072,.407,.181)
    applied(b,q,black,.041)
  }
}
