import { type Yard, sides, zinc, ink } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { passengerKit } from '../civic/passengers'
import { station } from './local'
import { slab, pad, jamb, legend, identity, recess, cast, weld } from './armour'

// Keep the civic kit at its manufactured size, including the trained
// casters, reader and receipt chute. No baggage enters a door lane.
function equipment(d:Yard,name:string,x:number,z:number) {
  if(!d.fine)return
  const piece=passengerKit.find(p=>p.id==='street-furniture-'+name)!
  station(d.g,x,0,z,0,()=>piece.draw(d.g,d.theme,'far'))
}

const hide=metal.cord(0x735343)
const pine=metal.enamel(0x425958)
const fibre=metal.cord(0x322d2d)
const canvas=metal.grit(0x90826a)
const label=metal.ceramic(0xe4dac7)

// Upright hard cases on the dry belt. Low, long duffels on the cold
// side. Small tags cross the strap seam near the lifting end.
function luggage(d:Yard,x:number,z:number,i:number) {
  const {box,fine,mid}=d
  const m=[hide,d.service,pine,fibre,canvas,d.lip][i]
  const long=i===3||i===(d.ice?1:4)
  const w=long?1.263:.638+i*.038, h=long?.517:.813+.093*(i%3)
  const y=.789+h*.5
  pad(d,x,z,w,.558,.789,.789+h,long?.194:.086,m,mid?.063:0)
  for(const s of sides)
    box(i===1?d.feature:cast,x+s*w*.319,y,z,.071,h+.019,.587)
  if(!mid)return
  box(label,x+w*.24,y+h*.181,z+.297,.212,.122,.031)
  if(!fine)return
  for(const s of sides) {
    box(ink,x+s*.129,y+h*.5+.021,z,.046,.109,.059)
    box(weld,x+s*.132,.816,z+.168,.08,.059,.094)
  }
  box(weld,x,y+h*.5+.064,z,.299,.047,.066)
  box(ink,x+w*.246,y+h*.207,z+.316,.168,.015,.009)
}

export function reclaim(d:Yard,x:number) {
  const {box,mid,fine,service,lip,hull,feature,light}=d
  // The lower transfer deck has its own enclosed pickup through the
  // shutter and a straight service run to a guarded take-up sprocket.
  box(cast,x,.35,154.899,4.39,.7,2.497)
  box(ink,x,.661,155.011,3.772,.117,2.423)
  for(const s of sides) {
    box(hull,x+s*1.843,.748,154.886,.227,.683,2.476)
    box(feature,x+s*1.845,1.061,154.892,.116,.083,2.523)
  }
  const z=156.992
  for(const u of [-1.149,3.815,8.716,14.316,19.576]){
    box(cast,x+u,.294,z,.61,.588,1.37)
    box(lip,x+u,.133,z,.832,.266,1.532)
  }
  pad(d,x+9.221,z,23.125,2.116,.376,.693,.463,service,.067)
  pad(d,x+9.21,z,22.867,1.798,.668,.789,.357,recess)
  for(const s of sides) {
    box(lip,x+9.227,.717,z+s*.945,22.118,.197,.14)
    box(feature,x+9.227,.634,z+s*1.043,21.993,.079,.063)
  }
  if(mid) for(let i=0;i<(fine?77:32);i++) {
    const a=x-1.464+i*21.421/(fine?76:31)
    box(i%4?cast:weld,a,.777,z,.046,.035,1.729)
  }
  const bags=d.dry?[.731,3.216,4.984,8.35,17.38,18.676]
    :d.ice?[1.528,5.91,7.783,10.211,15.021]:[.515,4.898,12.561,13.94]
  for (const [i,a] of bags.entries()) luggage(d,x+a,z+(i%2?.107:-.092),i)
  // The fixed motor and checker occupy the end of the roller bed.
  box(ink,x+20.438,1.141,z,1.133,1.778,1.924)
  slab(d,[x+20.352,1.713,1.239,1.118,.227],z-.832,z+1.06,hull,.094,lip)
  box(light,x+20.331,1.87,z+1.056,.653,.123,.058)
  if(mid) {
    box(service,x+20.348,1.524,z+1.038,.761,.249,.116)
    for(const s of sides)box(weld,x+20.438,1.289,z+s*.944,1.266,.092,.129)
  }
  // Service clearance belongs behind the belt. Wheel stop and low
  // rack face forward. The load cell leaves the east end unobstructed.
  equipment(d,'porters-trolley',x-11.701,151.189)
  equipment(d,'luggage-scale',x+23.428,155.248)
  box(cast,x-11.739,.142,150.241,3.763,.284,.268)
  for(const s of sides) {
    box(weld,x-11.739+1.715*s,.547,150.972,.109,1.094,1.581)
    box(lip,x-11.739+1.715*s,1.089,150.974,.191,.124,1.689)
  }
}

// A sheltered route board, separate from the flight operations
// marquee. Each row and the small local ticket machine face the lift
// queue. Retain a free path out to the crossing on both sides.
export function interchange(d:Yard,x:number) {
  const {box,t,mid,fine,service,lip,feature,light,ice,dry,hull}=d
  const u=x-17.817,z=148.233
  for(const s of sides) {
    const a=u+s*6.963
    box(cast,a,.268,z,1.414,.536,2.536)
    box(lip,a,3.476,z,.677,6.913,.854)
    box(feature,a,1.388,z+.441,.546,.172,.111)
    if(mid) box(weld,a,2.092,z-.393,.84,.359,1.758)
  }
  slab(d,[u,4.332,14.416,5.846,[.635,.635,1.138,1.138]],z-.367,z+.674,service,.158,lip)
  slab(d,[u,4.219,13.236,4.958,.406],z+.561,z+.898,recess,.081)
  if(mid)jamb(d,[u,4.22,13.274,5.015,.397],z+.673,.296,.192,lip)
  legend(d,'CONNECT',u,6.025,z+.92,8.368,.881,light)
  for(let i=0;i<3;i++) {
    const y=4.996-i*1.072
    box(i?d.sheen:hull,u-5.337,y,z+.901,1.214,.873,.106)
    box(i===1?feature:light,u+5.007,y,z+.886,1.281,.217,.105)
    if(mid) {
      legend(d,['LOCAL','DOCKS','UPLINK'][i],u-1.721,y,z+.928,4.846,.674,identity)
      for(let k=0;k<3;k++)
        box(k===i?light:service,u+2.718+k*.443,y,z+.91,.328,.391,.057)
    } else box(d.dim,u-2.314,y,z+.906,3.295,.161,.072)
  }
  const b=x+11.973
  box(ink,b,.396,148.613,3.06,.792,1.816)
  box(lip,b,.868,148.643,3.271,.187,1.842)
  slab(d,[b,1.575,2.975,1.857,.226],147.874,148.164,service,.064)
  box(d.sheen,b,1.838,148.121,2.646,.859,.154)
  if(mid) {
    legend(d,'RAIL',b,1.869,148.222,2.104,.583,d.fire)
    if(fine)for(let i=0;i<7;i++)box(zinc,b-.738+i*.246,1.174,148.169,.194,.112,.066)
  }
  equipment(d,'rail-schedule',b+2.511,149.696)
  // Return rails stop short of the lift. There is no rail across the
  // pair of pressure doors. Drop fingers and return hooks sit outside.
  for(const s of sides) {
    const a=x+s*5.907
    for(const z of [154.441,156.46,158.511]) {
      box(cast,a,.137,z,.323,.274,.363)
      box(lip,a,.648,z,.118,1.067,.131)
      if(mid)box(s<0?feature:light,a,.863,z+.064,.103,.139,.048)
    }
    t.pipe(weld,[a,1.168,154.415],[a,1.168,158.564],.081,fine?10:6)
    if(ice)box(d.glass,a,.693,156.473,.067,.756,3.924)
    else if(dry)box(hull,a,.552,156.478,.172,.339,3.979)
    else box(feature,a,.623,156.466,.095,.131,4.089)
  }
}
