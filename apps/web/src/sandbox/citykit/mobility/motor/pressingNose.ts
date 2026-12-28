import { type V } from '../../../vessel/geometry'
import { type Car, sides, iron, seal } from '../../../urban/fleet/schedule'
import { type End, casting, edge, panel } from './die'
import { press } from './pressingDie'

// Across the bonnet: outboard position, lamp recess, leading height,
// trailing recess and height. The die curls down over the optical trays.
// The ends turn away in plan so that a strip of daylight separates each
// amber indicator from the fender when seen from a front quarter.
type Trace=[number,number,number,number,number]
const hire:Trace[]=[
  [0,.046,.709,.377,.806],[.133,.047,.708,.377,.806],
  [.26,.049,.707,.377,.804],[.479,.052,.711,.377,.802],
  [.633,.056,.718,.368,.799],[.737,.066,.721,.355,.793],
  [.788,.092,.724,.324,.782],[.824,.139,.726,.304,.771],
  [.849,.195,.727,.278,.757],[.856,.218,.726,.258,.748],
]
const wagon:Trace[]=[
  [0,.079,.811,.398,.917],[.132,.083,.808,.398,.916],
  [.289,.089,.803,.398,.912],[.497,.091,.801,.391,.91],
  [.647,.093,.803,.383,.907],[.77,.102,.807,.357,.898],
  [.822,.124,.809,.331,.889],[.861,.155,.811,.304,.871],
  [.881,.203,.812,.271,.858],[.888,.224,.814,.255,.845],
]

export function brow(b:Car,reduced:End[]){
  if(!b.mid)return casting(b,1,b.ink,reduced)
  const estate=b.model===4
  const sections=estate?wagon:hire
  const half=b.fine?sections:sections.filter((_,i)=>i%2===0||i===sections.length-1)
  function draw([x,d,h,k,y]:Trace,s:number) {
    const p=(u:number,v:number):V=>[s*x,v,b.nose-d-u*(k-d)]
    const rise=y-h
    const section=[p(1,y),p(.55,h+.717*rise),p(.202,h+.342*rise)]
    if(b.fine)section.push(p(.071,h+.139*rise),p(.017,h-.003))
    section.push(p(0,h-.014),p(.008,h-.025))
    if(b.fine)section.push(p(.022,h-.031))
    section.push(p(.045,h-.035),p(.106,h-.039),p(.164,h-.048),
      p(1,h-.043+rise*.28),section[0])
    return section
  }
  const rows=[...half.slice(1).reverse().map(p=>draw(p,-1)),...half.map(p=>draw(p,1))]
  const seam=rows[0].length-5
  press(b,b.ink,rows,-1,0,seam)
  press(b,estate?edge:iron,rows,-1,seam,seam+1)
  press(b,seal,rows,-1,seam+1,seam+3)
  press(b,iron,rows,-1,seam+3)
  for(const s of sides){
    const cap=rows[s>0?rows.length-1:0]
    const pivot:V=[cap[0][0],cap[1][1]-.029,cap[1][2]]
    for(let i=1;i<cap.length;i++)b.t.face([pivot,cap[i-1],cap[i]],b.ink,[s,0,0])
  }
}

// The two small cheeks connect the optical trays to the drive-pack
// scanner, with a rubber return below the brow and a service pin below.
export function detectorBridge(b:Car) {
  if(!b.mid)return
  for(const s of sides){
    const strip:V[][]=[]
    for(const [x,y,d,h] of [[.104,.599,.053,.049],[.139,.597,.046,.055],
      [.2,.593,.049,.061],[.226,.59,.053,.064],[.259,.592,.066,.049]]){
      const at=(u:number,v:number):V=>[s*x,y+v,b.nose-d-u]
      strip.push([at(.05,h),at(.01,h),at(.001,h-.008),at(0,h-.018),
        at(.004,-h+.019),at(.012,-h+.008),at(.055,-h+.006)])
    }
    for(const row of strip)row.push(row[0])
    press(b,panel,strip,-s,0,3)
    press(b,iron,strip,-s,3,5)
    press(b,seal,strip,-s,5)
    for(const i of [0,strip.length-1])b.t.face(strip[i].slice(0,-1),iron,[i?s:-s,0,0])
    if(!b.fine)continue
    const at=(x:number,y:number,z:number):V=>[s*x,y,b.nose-z]
    b.t.beam(edge,at(.131,.643,.048),at(.212,.647,.051),.004,.007)
    b.t.pipe(seal,at(.196,.575,.059),at(.196,.575,.042),.011,8)
    b.t.pipe(edge,at(.196,.575,.044),at(.196,.575,.039),.006,6)
  }
}
