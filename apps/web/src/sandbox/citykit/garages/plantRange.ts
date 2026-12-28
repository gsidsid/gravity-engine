import { formedTube, metal } from '../../port/metalwork'
import { X, Y, Z, type Coating } from '../../vessel/geometry'
import { ash, both, brass, concrete, flax, gun, nickel, running, seal, steel, type Equipment } from './portEquipment'
import { dial, hatch, rail, strip, wheel } from './plantKit'

const oxide=metal.enamel(0x49605a),tile=metal.ceramic(0xb4b6ac),wash=metal.glass(0x435958)
const datum=metal.enamel(0xbb7043)

/** Downflow media filters. Each bed has a separate pressure test,
 * washing union and protected level glass on the service side. */
function filter(b:Equipment,x:number,r:number,m:Coating,psi:number){
  const {t,box,panel,fine,mid}=b,z=-11.732
  t.pipe(gun,[x,.976,z],[x,1.482,z],r*.84,mid?16:9,r*.744)
  b.barrel(m,x,1.331,z,r,2.762)
  t.pipe(steel,[x,4.027,z],[x,4.689,z],.159,mid?14:7)
  t.pipe(steel,[x,1.557,z],[x,1.557,-10.189],.127,mid?12:7)
  if(!mid)return
  t.pipe(gun,[x,4.212,z],[x,4.321,z],.259,16)
  const face=z+r
  t.turn(steel,[x,2.593,face],[[-.202,0],[-.202,.412],[.042,.412],[.08,.367],[.08,0]],18,[Z,X,Y])
  dial(b,x,2.593,face+.234,.241,psi)
  // A flat back carries the lower valve stem clear of the pipe insulation.
  t.pipe(steel,[x,1.557,-10.409],[x,1.557,-10.035],.139,12)
  wheel(b,x,1.557,-9.837,.193,oxide)
  if(!fine)return
  const a=x-.548,v=face-.035
  box(gun,a,2.689,v-.106,.151,1.272,.286,.032)
  panel(wash,a,2.713,v+.045,.105,1.085,.11,.039)
  panel(running,a,2.491,v+.052,.043,.534,.015)
  for(const s of both){
    t.pipe(brass,[a,2.689+s*.584,v-.286],[a,2.689+s*.584,v+.077],.106,10)
    for(let j=0;j<3;j++){
      const q=(j+.47)*Math.PI/3
      b.nut(x+s*.308*Math.cos(q),2.593+s*.308*Math.sin(q),face+.08,.058)
    }
  }
  for(let j=0;j<6;j++)panel(nickel,a+.016,2.237+j*.158,v+.06,.039,.017,.025)
  panel(gun,x+.081,3.28,face+.031,.459,.136,.104,.028)
  for(let j=0;j<3;j++)panel(j===1?brass:tile,x-.031+j*.123,3.286,face+.039,.086,.047,.014)
}

function pump(b:Equipment){
  const {t,mid,fine,dye,box,coat}=b,n=fine?27:mid?16:9
  const x=1.372,y=2.297,z=-11.571
  box(ash,4.537,.827,-11.633,8.533,.432,2.741,.074)
  for(const a of [1.366,4.462,6.956])
    box(gun,a,1.305,z,a<2?1.368:.623,.689,1.31,.076)
  // The motor is coaxial with the driven shaft. Two removable shoes
  // carry its weight, leaving the open coupling visible from the turn.
  t.pipe(nickel,[x,y,z],[4.631,y,z],.208,n)
  t.turn(oxide,[4.034,y,z],[[-.103,0],[-.103,.677],[.101,.831],[3.358,.831],
    [3.507,.757],[3.764,.749],[3.956,.593],[3.956,0]],n)
  t.turn(dye,[x,y,z],[[-.952,0],[-.952,.856],[-.846,1.101],[.762,1.101],[1.063,.796],[1.063,0]],n)
  // Cast front volute, inspection ring and recessed suction connection.
  t.turn(steel,[x,y,-10.962],[[-.493,0],[-.493,1.112],[.041,1.123],[.272,1.038],
    [.272,.793],[.242,.737],[.242,0]],n,[Z,X,Y])
  t.turn(coat,[x,y,-10.771],[[-.104,0],[-.104,.719],[.13,.667],[.233,.449],[.233,.387],
    [.412,.311],[.412,0]],n,[Z,X,Y])
  t.pipe(brass,[x,y,-10.618],[x,y,-10.198],.236,n)
  if(!mid)return
  t.pipe(gun,[2.709,y,z],[3.394,y,z],.367,16)
  for(const a of [2.726,3.361])t.pipe(nickel,[a-.063,y,z],[a+.063,y,z],.432,16)
  t.pipe(steel,[7.345,y,z],[7.559,y,z],.882,n)
  for(let j=0;j<(fine?17:7);j++){
    const angle=2*Math.PI*j/(fine?17:7)
    const q=y+.819*Math.cos(angle),r=z+.819*Math.sin(angle)
    t.beam(steel,[4.315,q,r],[7.118,q,r],.147,.061)
  }
  box(gun,5.707,3.121,z,1.361,.505,.716,.046)
  box(oxide,5.714,3.388,z,1.527,.148,.833,.038)
  b.panel(flax,5.704,3.126,-11.181,.844,.179,.057)
  b.panel(seal,5.695,3.127,-11.165,.691,.073,.031)
  if(fine){
    for(let j=0;j<11;j++){
      const a=j*Math.PI*2/11
      b.nut(x+.912*Math.cos(a),y+.912*Math.sin(a),-10.69,.106)
    }
    formedTube(t,seal,[[6.216,3.177,-11.461],[6.216,3.177,-10.417],
      [7.975,3.177,-10.417],[7.975,.801,-10.417]],.062,.218,10)
    box(steel,7.975,2.016,-10.588,.211,.165,.568,.021)
    for(const a of [1.366,4.462,6.956])for(const hand of both){
      const q=a+hand*(a<2?.523:.163)
      t.pipe(nickel,[q,1.021,-10.59],[q,1.123,-10.59],.072,6)
    }
  }
}

export function reclamation(b:Equipment){
  const {t,box,panel,mid,fine,dye,coat}=b
  box(concrete,-11.921,2.931,-12.263,4.369,4.673,3.979,.077)
  box(concrete,11.824,2.948,-12.234,4.502,4.76,4.027,.085)
  b.bay(11.683,.676,-10.128,3.707,4.131,0)
  box(ash,-5.606,.823,-11.8,7.912,.408,2.817,.059)
  // Two piers bracket the process line independently of the storage drum.
  for(const x of [-1.381,9.138]){
    box(gun,x,2.912,-11.718,.532,4.678,2.147,.057)
    box(coat,x,4.921,-11.686,.946,.489,2.448,.061)
  }
  filter(b,-8.088,1.023,tile,1.319)
  filter(b,-5.519,.981,oxide,.798)
  filter(b,-3.134,.866,tile,1.882)
  pump(b)
  const n=fine?14:mid?10:6
  // Runoff out of the cistern head, through the upper header and back
  // from the manifolds to the pump. The warm bypass feeds the riser.
  formedTube(t,brass,[[-10.617,4.638,-10.07],[-9.497,4.638,-10.07],
    [-9.497,4.638,-11.732],[-2.126,4.638,-11.732],[-2.126,5.279,-11.732]],.163,.303,n)
  formedTube(t,steel,[[-10.617,1.557,-10.07],[-10.617,1.557,-10.226],
    [.49,1.557,-10.226],[1.372,2.297,-10.226],[1.372,2.297,-10.599]],.133,.149,n)
  formedTube(t,brass,[[1.604,3.128,-11.571],[1.604,4.077,-11.571],
    [8.421,4.077,-11.571],[8.421,4.077,-10.61],[8.421,.591,-10.61]],.192,.368,n)
  hatch(b,-11.624,10.997,-13.764)
  if(!mid)return
  for(const a of [-8.963,-6.719,-4.302,6.491]){
    const z=a>0?-11.571:-11.732,h=a>0?4.077:4.638
    t.pipe(steel,[a-.083,h,z],[a+.083,h,z],a>0?.262:.218,n)
    box(gun,a,(h+5.3)*.5,z,.085,5.355-h,.137)
  }
  for(const y of [1.531,3.319])t.pipe(steel,[8.421,y-.119,-10.61],[8.421,y+.119,-10.61],.286,n)
  t.pipe(steel,[8.421,2.315,-10.624],[8.421,2.315,-10.173],.209,n)
  wheel(b,8.421,2.315,-9.863,.377,datum)
  panel(dye,-1.38,2.887,-10.352,.814,1.591,.509,.079)
  dial(b,-1.384,3.23,-10.172,.244,.928)
  for(let j=0;j<3;j++)panel(j===1?running:seal,-1.381,2.434+.159*j,-10.306,.424,.091,.092)
  strip(b,4.643,5.161,-10.461,4.033)
  strip(b,-5.969,5.157,-10.689,4.743,false)
  strip(b,11.721,5.162,-10.153,2.618)
  rail(b,-11.624,10.631,-15.217,2.775,1.014,brass)
  hatch(b,-4.464,5.529,-12.723)
  rail(b,-4.605,5.523,-14.038,4.411,.933)
}
