import { metal } from '../../port/metalwork'
import { type Coating, X, Y, Z } from '../../vessel/geometry'
import { type Casting, type Gauge, sides } from './plan'
import { type Shop, black, cast, nickel, plate, frame } from './shop'
import { lampGallery, serviceLift } from './shutters'

const bronze=metal.satin(0x937569)
const pearl=metal.ceramic(0xd0bdae)
const scale=metal.carbon(0x1e2429)
const joint=metal.elastic(0x15191c)
const oct=2-Math.SQRT2

// Recover a cutting plane on the *original* survey. The same normal
// inset on all eight flats moves the 45 degree cut by (2-sqrt(2))*d.
function section(p:Casting,y:number,d:number):Gauge {
  const a=p.rings
  let j=1
  while(j<a.length-1&&a[j][0]<y)j++
  const top=a[j],base=a[j-1],r=(y-base[0])/(top[0]-base[0])
  const edge=(k:number)=>base[k]+r*(top[k]-base[k])
  return [y,edge(1)-d,edge(2)-d,edge(3)-oct*d]
}

type Slot=[from:number,to:number,depth:number,back?:Coating]
// Solid clipped courses. The dark liner always enters the bearing above
// and below it. Neither the inner cap nor a duplicate wall is exposed.
function courses(q:Shop,p:Casting,slots:Slot[]) {
  function pour(lo:number,hi:number,inset:number,m:Coating){
    const cut:Gauge[]=[section(p,lo,inset)]
    for(const [y] of p.rings)if(y>lo&&y<hi)cut.push(section(p,y,inset))
    cut.push(section(p,hi,inset))
    q.t.loft(m,cut,[p.x,0,p.z],[Y,X,Z])
  }
  let start=p.rings[0][0]
  for(const [low,high,depth,m=joint] of slots){
    pour(start,low,0,q.m[p.m])
    pour(low-.074,high+.086,depth,m)
    start=high
  }
  pour(start,p.rings[p.rings.length-1][0],0,q.m[p.m])
}

// Long self-cleaning porcelain jackets. The visible face is divided
// at the carrier joints with a deep rose-metal flush gallery midway.
function fin(q:Shop,p:Casting) {
  courses(q,p,[
    [40.617,40.883,.135,bronze],[48.271,48.634,.197],
    [56.428,61.937,.723,scale],[71.072,71.486,.221,bronze],
    [81.865,82.113,.176],[88.556,88.747,.134,bronze],
  ])
  const f=frame(q,p.z>0?0:Math.PI,p.x,0,p.z)
  const lead=p.x*p.z>0?1:-1
  f.box(black,0,59.274,4.912,4.557,4.933,.282)
  f.box(bronze,0,56.797,5.178,4.338,.539,.736)
  f.box(pearl,0,61.387,5.199,4.504,.922,.692)
  f.box(q.m.jacket,lead*1.168,58.942,5.165,1.717,4.059,.638)
  f.box(q.m.lining,-lead*.864,59.041,5.106,2.029,3.742,.235)
  if(!q.lod)return
  for(const s of sides){
    f.box(bronze,-lead*.874+s*.77,59.027,5.286,.23,3.939,.247)
    f.box(plate,s*1.973,59.136,5.214,.176,4.894,.326)
  }
  for(let i=0;i<(q.fine?7:4);i++)
    f.box(nickel,-lead*.87,57.571+i*(q.fine?.465:.93),5.253,1.289,.146,.183)
  if(q.fine)f.box(bronze,lead*.676,59.021,5.496,.181,1.492,.082)
}

// A service lock on the narrow end of each sponson. A lower inner
// armoured door and two separate uphill plates protect the slide gear.
function cheek(q:Shop,p:Casting) {
  courses(q,p,[[58.096,58.513,.227],[61.533,73.852,.624,scale],
               [75.21,75.634,.296],[77.831,78.176,.291]])
  for(const s of sides) {
    const f=frame(q,s>0?0:Math.PI,p.x,0,p.z)
    const lead=p.x*s>0?1:-1
    f.box(black,0,67.798,10.931,5.326,11.483,.317)
    f.box(q.m.stanchion,lead*1.987,67.861,11.127,.986,11.722,.576)
    f.box(q.m.armour,-lead*.689,64.497,11.243,3.586,5.186,.388)
    f.box(q.m.jacket,-lead*.543,71.947,11.091,3.971,2.849,.557)
    f.box(plate,-lead*.678,67.438,11.183,3.821,.451,.457)
    if(!q.lod)continue
    f.box(q.m.band,lead*2.005,70.687,11.406,.619,1.114,.059)
    for(let j=0;j<4;j++)f.box(plate,-lead*.716,68.041+j*.631,11.192,3.166,.324,.35)
    f.box(joint,-lead*.612,64.841,11.424,2.97,.82,.031)
    if(q.fine)for(const k of sides){
      f.box(nickel,-lead*.526+k*1.134,72.18,11.351,.362,1.224,.137)
      f.box(q.m.lining,-lead*.626+k*1.307,63.417,11.422,.213,1.414,.034)
    }
  }
}

// Only the solid plinths supplied by castings() reach here. Original
// foundation, cab, bearing and aperture levels are the section datums.
export function lamphouse(q:Shop,p:Casting) {
  const base=p.rings[0][0]
  const cuts:Slot[]=[]
  if(q.id==='serevin'){
    if(p.m==='jacket')return fin(q,p)
    if(base===22)cuts.push([25.677,26.078,.293],[29.213,29.468,.202,bronze])
    if(base===34.66)cuts.push([37.511,37.887,.32],[52.751,53.029,.226,bronze],
      [62.364,62.762,.277],[70.177,70.437,.188,bronze],[82.259,82.651,.271])
    if(base===89.5)cuts.push([91.596,94.197,.772,scale])
  }else if(q.id==='vaulsh'){
    if(base===53.45)return cheek(q,p)
    if(base===22)cuts.push([30.977,31.468,.337],[34.634,34.918,.351],
                             [36.407,41.033,.872,scale])
    if(base===45.91)cuts.push([46.517,46.848,.258],[56.443,56.854,.287],
      [59.876,60.491,.462],[62.811,63.245,.258],[76.942,77.268,.217])
    if(base===83.73)cuts.push([85.638,86.056,.32],[93.317,93.493,.169],
      [94.917,95.557,.426],[98.462,102.719,.871,scale])
  }else{
    if(base===22)cuts.push([26.428,26.714,.236],[30.117,37.531,.942,cast])
    if(base===38.48)cuts.push([44.833,45.127,.284],[52.133,52.524,.21],
      [71.153,71.777,.327],[85.067,85.552,.416])
    if(base===90.55)cuts.push([92.714,96.714,.915,scale])
    if(base===101.42)cuts.push([106.659,107.183,.388],[108.921,109.153,.27])
  }
  if(!cuts.length)q.t.loft(q.m[p.m],p.rings,[p.x,0,p.z],[Y,X,Z])
  else courses(q,p,cuts)
  if(base===89.5||base===83.73||base===90.55){
    const [lo,hi,depth]=cuts[cuts.length-1]
    lampGallery(q,section(p,lo,0),hi,depth)
  }else if(base===22&&q.id!=='serevin'){
    const [lo,hi,depth]=cuts[cuts.length-1]
    serviceLift(q,section(p,lo,0),hi,depth)
  }
}
