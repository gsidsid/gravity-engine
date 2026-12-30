import { metal } from '../../port/metalwork'
import { X,Y,Z, type Axes, type Coating, type V } from '../../vessel/geometry'
import type { Gallery } from './salesKit'
import type { Display } from './salesPlan'
import { iron, nickel, steel, sides } from './yard'

const vertical:Axes=[Y,Z,X]

// The urban survey reads every luminous triangle, including concealed
// backs and edges. Use an enclosed reflector with only the downward
// aperture lit. A pair of diffuser leaves meets over a dark louvre.
function diffuser(a:Gallery,x:number,y:number,z:number,w:number,d:number,across:boolean,service=false){
  const b=across?w:d,r=across?d:w
  const at=(u:number,v:number):V=>[x+(across?u:v),y,z+(across?v:u)]
  if(service){
    // The two halves on the crane have independent drivers. The dark
    // centre bridge puts an actual return over the inspection position.
    for(const hand of sides){
      const l=hand*.229,f=hand*(b*.5-.026),edge=.419*r
      a.t.face([at(l,-edge),at(l,edge),at(f,edge),at(f,-edge)],a.task,[0,-1,0])
    }
    return
  }
  for(const h of sides){
    const k=h*r*.159,l=-b*.5+.049,f=-l
    const p=k-r*.135,t=k+r*.135
    a.t.face([at(l,p),at(l,t),at(f,t),at(f,p)],a.task,[0,-1,0])
  }
}

// Polished circular stone, bearing track and bronze slip-ring in one
// section. Only the expository coupe gets the revolving stage. The estate
// shares the same softly downlit ceiling without a second drive.
function salonStage(a:Gallery,q:Display){
  const {t,box,mid,fine}=a,{x,y,z,u,v}=q
  const centre:V=[x,0,z],tone=metal.ceramic(0x948c81)
  const n=fine?48:mid?32:20
  if(q.id===10){
    a.g.heatedFloor(()=>{
      t.turn(iron,centre,[[.025,0],[.025,u-.143],[y-.052,u-.143],[y-.045,u-.083],
        [y-.021,u-.083],[y-.021,0]],n,vertical)
      t.turn(tone,centre,[[y-.041,u-.187],[y-.054,u-.187],[y-.054,u-.027],[y-.029,u],[y-.006,u],
        [y,u-.011],[y,0]],n,vertical)
      if(!mid)return
      t.turn(a.trim,centre,[[.062,u-.149],[.062,u-.109],[.094,u-.097],[.112,u-.148]],n,vertical)
      t.turn(a.task,centre,[[.125,u-.149],[.125,u-.126],[.138,u-.126],[.138,u-.149]],n,vertical)
    })
    if(!mid)return
    // A deep reflected ceiling, with opposed shallow cones to break up
    // the return instead of a bright disk the size of the entire roof.
    t.turn(a.field,centre,[[3.302,2.012],[3.268,2.278],[3.298,2.376],[3.683,2.376]],n,vertical)
    t.turn(a.trim,centre,[[3.281,1.86],[3.256,1.901],[3.29,2.104],[3.379,2.117]],n,vertical)
    t.turn(a.task,centre,[[3.354,1.594],[3.286,1.921],[3.344,1.937]],n,vertical)
    t.turn(a.wall,centre,[[3.54,0],[3.54,1.348],[3.334,1.647],[3.629,1.71],[3.704,1.71]],n,vertical)
    for(let j=0;j<(fine?10:4);j++){
      const r=2.208,h=j*2*Math.PI/(fine?10:4),k=x+r*Math.cos(h),b=z+r*Math.sin(h)
      t.pipe(iron,[k,3.225,b],[k,3.386,b],.092,9)
      t.pipe(a.task,[k,3.21,b],[k,3.241,b],.071,9)
      if(fine)t.pipe(nickel,[k,3.218,b],[k,3.23,b],.086,9)
    }
    a.lamp(x-1.248,3.104,z+1.09,2.65)
    a.lamp(x+1.314,3.164,z-.91,2.13)
  }else{
    a.g.heatedFloor(()=>{
      box(a.field,x,.069,z,2*u-.222,.089,2*v-.222,.034)
      box(tone,x,y-.016,z,2*u,.032,2*v,.012)
      if(mid)for(const s of sides)box(a.trim,x,.094,z+s*(v-.076),2*u-.139,.029,.105)
    })
    if(!mid)return
    box(a.lining,x,3.565,z,2*u-.236,.241,2*v-.82,.07)
    for(const s of sides){
      // Put the strip over the outboard wheel face on the long saloon.
      // Its nose is swung towards the right-hand rail on this platform.
      const at=x+1.923*s
      box(a.field,at,3.393,z,.679,.228,2*v-.642,.041)
      box(a.trim,at,3.314,z,.582,.124,2*v-.685,.033)
      box(iron,at,3.268,z,.362,.065,2*v-1.141,.018)
      diffuser(a,at,3.232,z,.362,2*v-1.141,false)
      a.lamp(at,3.168,z+s*1.612,s===1?2.43:1.94)
    }
  }
}

// Ceramic panels hand round a continuous satin return at the corners.
// End radii vary with the tray. A distinct waist conceals the lighting.
function moulding(a:Gallery,m:Coating,q:Display,bottom:number,top:number,r:number,inset:number){
  const left=q.u-inset,fore=q.v-inset,n=a.fine?5:a.mid?3:1
  const at=(s:number,t:number,y:number):V=>[q.x+s,y,q.z+t]
  const row:V[]=[]
  for(let j=0;j<4;j++){
    const x=(left-r)*(j===0||j===3?1:-1),z=(fore-r)*(j<2?1:-1)
    for(let k=0;k<=n;k++){
      const p=(k/n+j)*Math.PI*.5
      row.push(at(x+Math.cos(p)*r,z+Math.sin(p)*r,top))
    }
  }
  const floor=row.map(([x,,z]):V=>[x,bottom,z])
  a.t.face(row,m,Y)
  a.t.face(floor,m,[0,-1,0])
  for(let j=0;j<row.length;j++){
    const h=(j+1)%row.length
    a.t.face([row[j],row[h],floor[h],floor[j]],m,[row[h][2]-row[j][2],0,row[j][0]-row[h][0]])
  }
}

function atelierStage(a:Gallery,q:Display){
  const {box,mid,fine,field,trim,task}=a,{x,y,z,u,v}=q
  const lead=q===a.cars[0]
  const radius=lead?1.209:.424
  a.g.heatedFloor(()=>{
    moulding(a,field,q,.026,y-.019,radius,.112)
    moulding(a,a.lining,q,y-.025,y,radius,0)
    if(mid)for(const s of sides)
      box(trim,x,y-.033,z+s*(v-.102),2*u-2*radius,.022,.104)
  })
  if(!mid)return
  // Shallow acoustic rafters. The alternating luminous cassettes are
  // transverse on the larger bays and longitudinal over the short van.
  const sideways=q.id===6||q.id===14
  const count=sideways?5:7,full=sideways?u:v
  const unit=2*full/count
  for(let j=0;j<count;j++){
    const k=j-(count-1)*.5,b=unit*k,h=3.532-.049*Math.cos(k*.78)
    const m=sideways?x+b:x,n=sideways?z:z+b,w=sideways?unit:2*u,d=sideways?2*v:unit
    box(j%2?a.lining:a.wall,m,h,n,w-.135,.466,d-.136,.052)
    if(j!==1&&j!==count-2)continue
    box(field,m,h-.219,n,w-.276,.151,d-.265,.033)
    if(lead)box(task,m,h-.282,n,w-.422,.073,d-.414,.021)
    else{
      box(steel,m,h-.282,n,w-.422,.073,d-.414,.021)
      diffuser(a,m,h-.322,n,w-.422,d-.414,!sideways)
      const sign=k<0?-1:1
      a.lamp(m+(sideways?0:1.267*sign),h-.411,n+(sideways?1.536*sign:0),k<0?2.36:2.31)
    }
    if(fine)for(const s of sides){
      const c=sideways?m+s*.179:m,t=sideways?n:n+s*.201
      box(steel,c,h-.299,t,sideways?.043:w-.452,.059,sideways?d-.485:.046)
    }
  }
  if(lead){
    a.lamp(x-.552,3.093,z+.981,2.74)
    a.lamp(x+1.153,3.19,z-1.608,1.889)
  }
}

function provingBed(a:Gallery,q:Display){
  const {box,mid,fine,trim,ink,t}=a,{x,y,z,c,s}=q
  const fixture:Axes=[[c,0,-s],Y,[s,0,c]]
  const half=q.id===15?2.939:q.id===1?2.529:2.788,r=q.id===1?1.316:1.28
  const member=(coat:Coating,x0:number,h:number,z0:number,w:number,d:number,l:number,cut=0)=>
    t.box(coat,[x+x0*c+z0*s,h,z-x0*s+z0*c],[w,d,l],fine?cut:0,fixture)
  // Separate wheel tracks on a recessed brass-plated rack. At both ends
  // the cross member returns under the sill of the specimen vehicle.
  a.g.heatedFloor(()=>{
    member(iron,0,y*.5-.008,0,2*r-.227,y-.067,2*half-.105,.018)
    member(a.fieldLight,0,y-.036,0,2*r-.103,.041,2*half)
    for(const h of sides){
      // The tyres sit on sprayed aggregate. Return the pressed metal
      // up each side but leave a 4 mm reveal below the running datum.
      member(steel,.756*h,y-.014,0,.971,.02,2*half-.033)
      member(metal.grit(0x79776e),.756*h,y-.006,0,.771,.012,2*half-.162)
      member(ink,h*(r-.069),y-.033,0,.121,.042,2*half-.146,.009)
      if(!mid)continue
      member(trim,0,y-.057,h*(half-.097),2*r-.09,.043,.182,.014)
      for(let i=0;i<4;i++){
        const d=(i-1.5)*half*.43
        member(iron,h*(r-.086),y*.5-.004,d,.151,y-.063,.347,.018)
        if(fine)member(nickel,h*(r-.025),y*.51,d,.047,.044,.198,.007)
      }
    }
  })
  if(!mid)return
  // Paired crane rails occupy the two returns rather than exhibition
  // floor. Leave a genuine clear hoistway over the roof of the high cab.
  for(const h of sides){
    const k=x+h*(q.u-.392)
    box(a.field,k,3.504,z,.186,.41,q.v*2+.731)
    box(steel,k,3.321,z,.547,.103,q.v*2+.916)
    box(trim,k,3.519,z+q.v-.363,.626,.328,.822,.029)
  }
  const w=q.u*2-.799
  const cradle=q.id===15||q.id===9
  for(const hand of sides){
    const h=z+q.v*.778*hand
    box(iron,x,3.274,h,w+.124,.224,.388,.024)
    box(steel,x,3.17,h,w-.386,.062,.242)
    if(cradle)diffuser(a,x,3.135,h,w-.386,.324,true)
    else diffuser(a,x,3.135,h,w-.386,.242,true,true)
    // Aim the rear return over the service end of the pivoted rack.
    const offset=hand*(q.s<0?-1:1)*(w*.5-.578)
    if(cradle&&hand===-1){
      // The cargo davit masks light from directly above the rear axle.
      // A service lamp sits on the outboard flange beside the wheel.
      const rail=x-q.u+.392,at=z-.917
      box(iron,rail,3.253,at,.194,.061,.847)
      diffuser(a,rail,3.219,at,.187,.783,false)
      a.lamp(rail,3.14,at,3.14)
    }else a.lamp(x+offset,3.067,h,hand<0?2.54:2.24)
    if(fine)for(let j=0;j<=4;j++)box(steel,x+w*(j-2)*.196,3.154,h,.034,.066,.319)
  }
}

export function presentation(a:Gallery){
  for(const q of a.cars){
    if(a.salon)salonStage(a,q)
    else if(a.atelier)atelierStage(a,q)
    else provingBed(a,q)
  }
}
