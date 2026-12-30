import { wearingCourse } from './wearingCourse'
import { throatPlant } from './throatPlant'
import { type Coating, type V, Y } from '../../vessel/geometry'
import { roadWear, turningWear, climbRail } from './rampWear'
import { bayFloor, rampHalf, rampX, step } from './plan'
import { bendRun, landing } from './parcel'
import { indexingFloor } from './capstan'
import { type Yard, iron, nickel, ochre, paper, seal, shade, sides, steel } from './yard'

function pavement(b:Yard){
  const {t,asphalt,mid,fine,end,start,run,v,box}=b
  const a=rampX-rampHalf,h=rampX+rampHalf
  const stations=[v,v-1.24,start]
  const n=fine?6:mid?4:2
  for(let i=1;i<=n;i++)stations.push(start-bendRun*i/n)
  for(let i=n;i>=0;i--)stations.push(end+bendRun*i/n)
  const profile=(z:number)=>z>start?step(v-z):run(z)
  const bands:[number,Coating][] = mid?[
    [a,shade],[a+.29,ochre],[a+.402,asphalt],[rampX-.144,paper],
    [rampX-.047,iron],[rampX+.047,paper],[rampX+.144,asphalt],
    [h-.402,ochre],[h-.29,shade],[h,shade],
  ]:[[a,asphalt],[h,asphalt]]
  if(mid)roadWear(b,stations)
  for(let i=1;i<stations.length;i++){
    const front=stations[i-1],back=stations[i],f=profile(front),r=profile(back)
    const pt=(x:number,y:number,z:number):V=>[x,y,z]
    for(let j=1;j<bands.length;j++){
      const [l,m]=bands[j-1],q=bands[j][0]
      if(mid&&m===asphalt)continue
      t.face([pt(l,f,front),pt(q,f,front),pt(q,r,back),pt(l,r,back)],m,Y)
    }
    for(const side of sides){
      const x=rampX+side*rampHalf
      if(f>0)t.face([[x,f,front],[x,r,back],[x,0,back],[x,0,front]],iron,[side,0,0])
      else t.face([[x,f,front],[x,r,back],[x,0,back]],iron,[side,0,0])
      if(!mid)continue
      const dx=x-side*.093
      // One continuous kerb. The flanks follow the wheel profile at each
      // vertical break so two square-cut rails never overlap on a grade.
      const l=dx-.0765,q=dx+.0765,ft=f+.152,rt=r+.152
      t.face([[l,ft,front],[q,ft,front],[q,rt,back],[l,rt,back]],iron,Y)
      for(const hand of sides){
        const a=dx+.0765*hand
        t.face([[a,f,front],[a,ft,front],[a,rt,back],[a,r,back]],iron,[hand,0,0])
      }
      if(i===1)t.face([[l,f,front],[q,f,front],[q,ft,front],[l,ft,front]],iron,[0,0,1])
      if(i===stations.length-1)t.face([[l,r,back],[q,r,back],[q,rt,back],[l,rt,back]],iron,[0,0,-1])
    }
  }
  // A raised rub rail on each bearer, clear of the passenger-side mirror.
  if(!mid)return
  for(const s of sides){
    const x=rampX+s*(rampHalf-.132)
    for(let j=0;j<=5;j++){
      const z=start+(end-start)*j/5,y=run(z)
      box(steel,x,y+.469,z,.138,.902,.156,.017)
      box(iron,x,y+.251,z,.201,.344,.247,.024)
      if(fine)box(b.light,x,y+.642,z+.071,.084,.18,.062,.009)
      if(j){
        const a=z+(start-end)/5
        const joint=.038,dy=(run(a)-y)*joint/(a-z)
        t.beam(nickel,[x,run(a)+.876-dy,a-joint],[x,y+.876+dy,z+joint],.113,.094)
      }
    }
  }
  // Reflective lane arrows follow the grade, including the return ramp.
  for(const s of sides){
    const p=(x:number,d:number):V=>{
      const z=.5*(start+end)-s*d
      return [rampX+1.656*s+x,run(z)+.009,z]
    }
    t.face([p(-.105,-1.615),p(.105,-1.615),p(.105,.518),p(-.105,.518)],paper,Y)
    t.face([p(-.673,.518),p(.673,.518),p(0,1.704)],paper,Y)
  }
  turningWear(b)
}


export function roads(b:Yard){
  const {g,v,u,end,box,slab,strip,mid,fine,tables}=b
  const a=rampX-rampHalf,h=rampX+rampHalf
  g.heatedFloor(()=>{
    pavement(b)
    indexingFloor(b)
    slab(b.stone,h,u-.329,-v+.287,v-.406,3.651,landing)
    slab(b.stone,a,h,-v+.287,end,3.653,landing)
    if(mid)wearingCourse(b)
    else slab(b.asphalt,-3.38,3.38,-v,v,0,.039)
  })
  // A flush transverse slot at the foot of the grade and a second
  // collector along the upper deck. All grates have a backing channel.
  const grate=(x:number,y:number,z:number,w:number)=>{
    box(iron,x,y+.003,z,w,.014,.246)
    if(!fine)return
    const n=Math.ceil(w/.188)
    for(let j=0;j<n;j++)box(steel,x-w*.5+(j+.5)*w/n,y+.009,z,.041,.014,.218)
  }
  if(!mid)return
  climbRail(b)
  throatPlant(b)
  // The inserts sit just above the heated road slab. Their own crowns
  // and transverse bars need the same frost protection on both decks.
  const crossings=()=>{
    grate(rampX,bayFloor,v-1.656,rampHalf*2-.53)
    grate(-6.87,bayFloor,v-1.439,5.73)
    grate(rampX,landing,end-.455,rampHalf*2-.17)
  }
  if(b.ice)g.heatedFloor(crossings)
  else crossings()
  const pitch=tables[1]-tables[0]
  for(let i=0;i<=tables.length;i++){
    const x=tables[0]+(i-.5)*pitch
    strip(paper,x,v-4.907,landing+.004,.084,7.795)
  }
  for(const x of tables){
    box(seal,x,landing+.094,v-.994,2.586,.209,.301,.041)
    if(fine)for(const s of sides)box(ochre,x+s*.871,landing+.173,v-1.123,.37,.061,.076)
  }
  // Both side entrances cross the inlaid stripes. Carry the substrate's
  // heat up through the 5 mm strip and studs in the covered public aisle.
  const inlay=()=>{
    for(const s of sides){
      strip(s===1?ochre:paper,s*2.663,0,.044,.119,2*v)
      if(fine)for(let j=0;j<11;j++)strip(nickel,s*2.37,(v-1.7)*(j/5-1),.043,.377,.074)
    }
  }
  if(b.ice)g.heatedFloor(inlay)
  else inlay()
}
