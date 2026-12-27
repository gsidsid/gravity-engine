import { type Yard, sides } from '../../urban/admiralty/works'
import { type Coating, type V, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Lane, slab } from './glacierPlan'
import { basalt, marine, nickel, chalk, rescue, cold, sodium, trench, seal, coat, seat, web } from './section'
import { hood, screen } from './duct'

const oxide=metal.enamel(0x89472d)
const tow=metal.satin(0xae825c)
const ice=metal.ceramic(0xb6c1bc)
const heat=metal.enamel(0x477780)
const frost=metal.optic(0xb5dfe5)
const zinc=metal.satin(0x859599)
const soot=metal.grit(0x3b4349)

// Patterns for the gate foundry. Straight stems are 5½ m across on
// the 28 m casting. The counters of R and O stay open at every distance.
// Outside outlines run counterclockwise from the apron, holes clockwise.
type Point = [x:number,y:number]
const dies:Record<string,Point[][]>={
  F:[[[0,0],[5.5,0],[5.5,11.5],[16.5,11.5],[16.5,17],[5.5,17],[5.5,22.5],[19,22.5],[19,28],[0,28]]],
  L:[[[0,1.5],[1.5,0],[17,0],[17,5.5],[5.5,5.5],[5.5,28],[0,28]]],
  I:[[[0,0],[6,0],[6,28],[0,28]]],
  G:[[[0,5],[5,0],[18.5,0],[23,4.5],[23,16],[12,16],[12,11],[17.5,11],[17.5,7],
    [16,5.5],[7.5,5.5],[5.5,7.5],[5.5,20.5],[7.5,22.5],[23,22.5],[23,24.5],[19.5,28],[5,28],[0,23]]],
  H:[[[0,0],[5.5,0],[5.5,11.5],[16.5,11.5],[16.5,0],[22,0],[22,28],[16.5,28],
    [16.5,17],[5.5,17],[5.5,28],[0,28]]],
  T:[[[8.25,0],[13.75,0],[13.75,22.5],[22,22.5],[22,28],[0,28],[0,22.5],[8.25,22.5]]],
  E:[[[0,0],[20,0],[20,5.5],[5.5,5.5],[5.5,11.5],[17,11.5],[17,17],[5.5,17],
    [5.5,22.5],[20,22.5],[20,28],[0,28]]],
  R:[[[0,0],[5.5,0],[5.5,10],[9,10],[19,0],[22,0],[22,4.5],[15,11.5],[18.5,11.5],
    [22,15],[22,23.5],[17.5,28],[0,28]],[[5.5,16.5],[5.5,22.5],[15,22.5],[16.5,21],[16.5,18],[15,16.5]]],
  C:[[[0,5],[5,0],[18,0],[22,4],[22,5.5],[7.5,5.5],[5.5,7.5],[5.5,20.5],[7.5,22.5],
    [22,22.5],[22,24],[18,28],[5,28],[0,23]]],
  Y:[[[8.25,0],[13.75,0],[13.75,10.25],[22,18.5],[22,28],[16.5,28],[16.5,20.5],[11,15],
    [5.5,20.5],[5.5,28],[0,28],[0,18.5],[8.25,10.25]]],
  O:[[[0,5],[5,0],[18,0],[23,5],[23,23],[18,28],[5,28],[0,23]],
    [[5.5,7.5],[5.5,20.5],[7.5,22.5],[15.5,22.5],[17.5,20.5],[17.5,7.5],[15.5,5.5],[7.5,5.5]]],
}

// Split the diffuser at each change of section. A band crosses one or
// more disjoint strokes. Only the outer contour and counters need a
// zinc wall, so there are no coincident returns under the crossbars.
function casting(d:Yard,paths:Point[][],x:number,y:number,z:number,k:number,raise:number,m:Coating){
  const pt=(a:number,b:number,v=raise):V=>[x+a*k,y+(b-14)*k,z+v]
  const edges=paths.flatMap(p=>p.map(([a,b],i)=>{
    const [c,h]=p[(i+1)%p.length]
    const n:V=[h-b,a-c,0]
    const wall=(back:number,front:number,stock:Coating)=>
      d.t.face([pt(a,b,back),pt(c,h,back),pt(c,h,front),pt(a,b,front)],stock,n)
    if(d.mid)wall(-.19,.79,trench)
    wall(d.mid?.79:-.19,raise,n[1]<0?soot:zinc)
    return {b,h,at:(v:number)=>a+(v-b)*(c-a)/(h-b)}
  }))
  const levels=[...new Set(edges.map(e=>e.b))].sort((a,b)=>a-b)
  for(let i=1;i<levels.length;i++){
    const lo=levels[i-1],hi=levels[i],v=(lo+hi)/2
    const spans=edges.filter(e=>(e.h>v)!==(e.b>v)).sort((a,b)=>a.at(v)-b.at(v))
    for(let j=0;j<spans.length;j+=2){
      const a=spans[j].at(lo),b=spans[j+1].at(lo)
      const c=spans[j+1].at(hi),h=spans[j].at(hi)
      const face=[pt(a,lo)]
      if(a<b)face.push(pt(b,lo))
      face.push(pt(c,hi))
      if(c>h)face.push(pt(h,hi))
      d.t.face(face,m,Z)
    }
  }
}

// z is the front of the black bed. Keep the full return at all three
// detail levels. The flight register is read from well beyond 2 km.
function plate(d:Yard,x:number,y:number,z:number,word:'FLIGHT'|'FREIGHT'|'CRYO',
    k:number,raise:number,m:Coating) {
  const gap=5.8
  const letters=[...word].map(c=>({paths:dies[c],w:Math.max(...dies[c][0].map(p=>p[0]))}))
  const span=k*letters.reduce((w,c)=>w+c.w+gap,-gap)
  let a=x-span*.5
  for(const letter of letters){
    casting(d,letter.paths,a,y,z,k,raise,m)
    a+=k*(letter.w+gap)
  }
}

// The freight board rides on the box girder. Long caps and two
// replaceable skids take knocks from the traversing crane. Each skew
// cheek has a captive pin above a recessed release shoe.
function girderPlate(d:Yard,x:number,h:number,z:number,n:number){
  coat(d,oxide,[x-90.8,x+90.8,h-18.65,h+18.68,z+35.41,z+42.22],4.37)
  coat(d,seal,[x-89.15,x+89.15,h-17.12,h+17.13,z+41.58,z+44.34],3.31)
  plate(d,x,h,z+44.34,'FREIGHT',.99,5.73,sodium)
  coat(d,tow,[x-93.43,x+93.43,h+16.51,h+20.11,z+36.87,z+53.92],1.32)
  coat(d,trench,[x-89.73,x+89.73,h-19.22,h-16.39,z+36.27,z+51.83],1.17)
  for(const s of sides){
    const pin=x+95.24*s
    const p:Point[]=[[86.62,-20.27],[95.93,-20.27],[103.64,-12.56],[103.64,15.28],
      [99.56,19.36],[86.62,19.36]]
    const shoe=p.map(([a,b]):Point=>[x+s*a,h+b])
    web(d,oxide,s>0?shoe:shoe.reverse(),z+34.42,z+52.97,tow)
    d.t.pipe(trench,[pin,h+8.19,z+52.17],[pin,h+8.19,z+55.12],5.83,n)
    d.t.pipe(nickel,[pin,h+8.19,z+54.83],[pin,h+8.19,z+56.64],3.36,n)
    coat(d,soot,[pin-4.71,pin+4.71,h-12.71,h-.53,z+52.61,z+54.98],1.97)
    const c=x+57.64*s
    coat(d,basalt,[c-26.84,c+26.84,h-21.17,h-17.23,z+38.54,z+54.45],1.42)
    if(!d.mid)continue
    coat(d,tow,[pin-3.77,pin+3.77,h-10.11,h-5.74,z+54.43,z+56.3],.91)
    coat(d,basalt,[pin-1.53,pin+1.53,h+7.44,h+8.94,z+56.11,z+57.21])
    for(const k of sides){
      const a=c+k*19.43
      coat(d,zinc,[a-4.24,a+4.24,h-20.92,h-17.62,z+54.27,z+55.92],.87)
      if(d.fine)for(const b of sides)
        d.t.pipe(seal,[a+b*2.347,h-19.11,z+55.47],[a+b*2.347,h-19.11,z+56.47],.567,12)
    }
  }
}

// The central register spans the two guidance shoulders. A deep visor
// shades its entire width. Three graduated, unlit witness bars on each
// side continue the bearing marks of the jambs above the clear opening.
function register(d:Yard,x:number,h:number,z:number){
  coat(d,basalt,[x-82.14,x+82.14,h-18.78,h+18.91,z+39.63,z+44.29],4.16)
  coat(d,seal,[x-78.64,x+78.64,h-17.81,h+17.78,z+43.81,z+46.12],3.76)
  plate(d,x,h,z+46.12,'FLIGHT',1.065,5.83,cold)
  coat(d,marine,[x-116.65,x+116.65,h+17.43,h+21.93,z+33.26,z+56.39],1.85)
  coat(d,ice,[x-81.17,x+81.17,h-21.72,h-17.29,z+34.62,z+54.14],1.87)
  for(const s of sides){
    const p:Point[]=[[76.12,-21.93],[99.67,-21.93],[118.31,-3.29],[118.31,15.64],
      [114.48,19.47],[76.12,19.47]]
    const cheek=p.map(([a,b]):Point=>[x+s*a,h+b])
    web(d,ice,s>0?cheek:cheek.reverse(),z+29.71,z+46.87,nickel)
    const b=x+95.97*s
    coat(d,trench,[b-16.33,b+16.33,h-13.76,h+14.19,z+46.44,z+49.27],5.41)
    for(let j=0;j<3;j++){
      const a=b+s*9.61*(j-1),r=11.21-j*2.48
      coat(d,j===1?rescue:chalk,[a-2.43,a+2.43,h-r,h+r,z+48.53,z+52.48],1.11)
      if(d.mid)for(const k of sides){
        const v=h+(r-.69)*k
        coat(d,d.lip,[a-3.14,a+3.14,v-.92,v+.92,z+49.11,z+53.18],.59)
        if(d.fine)d.t.pipe(nickel,[a,v,z+53.03],[a,v,z+53.76],.48,12)
      }
    }
    if(!d.mid)continue
    const u=x+s*72.86
    coat(d,zinc,[u-13.48,u+13.48,h+17.76,h+21.17,z+55.84,z+57.53],1.27)
    coat(d,marine,[u-5.68,u+5.68,h-21.36,h-18.12,z+53.97,z+55.49],1.08)
  }
}

// The cryogenic cabinet is plumbed into the feed pair on its rear.
// Twin jacketed legs run into a low insulated trap. The three removable
// covers under its copper heel stay clear of the rolling door.
function coldTrap(d:Yard,x:number,h:number,z:number,n:number){
  coat(d,marine,[x-57.38,x+57.38,h-17.33,h+17.41,z+47.11,z+49.76],6.13)
  coat(d,seal,[x-54.89,x+54.89,h-15.77,h+15.79,z+49.32,z+51.38],3.92)
  plate(d,x,h,z+51.38,'CRYO',.93,5.03,frost)
  coat(d,ice,[x-70.83,x+70.83,h+15.42,h+20.47,z+42.53,z+57.17],2.16)
  coat(d,heat,[x-69.19,x+69.19,h-22.18,h-15.48,z+40.65,z+54.69],2.94)
  coat(d,tow,[x-25.16,x+25.16,h-24.72,h-19.41,z+43.45,z+55.19],1.83)
  for(const s of sides){
    const a=x+s*62.53
    coat(d,trench,[a-6.11,a+6.11,h-18.96,h+19.12,z+38.94,z+49.64],3.41)
    d.t.pipe(heat,[a,h-17.18,z+51.31],[a,h+16.04,z+51.31],3.23,n)
    for(const k of sides){
      const y=h+k*11.64
      d.t.pipe(nickel,[a,y-2.28,z+51.31],[a,y+2.28,z+51.31],4.62,n)
      if(d.mid)d.t.pipe(marine,[a,y-.78,z+51.31],[a,y+.78,z+51.31],4.98,n)
    }
    if(d.mid){
      coat(d,basalt,[a-4.62,a+4.62,h-2.84,h+2.89,z+48.71,z+55.86],1.07)
      coat(d,tow,[a-3.87,a+3.87,h-.92,h+.91,z+55.63,z+56.49])
    }
  }
  if(!d.mid)return
  for(let i=-1;i<=1;i++){
    const a=x+i*13.87
    coat(d,trench,[a-5.89,a+5.89,h-24.19,h-20.21,z+54.88,z+56.38],1.43)
    if(d.fine)for(const s of sides){
      const u=a+4.16*s
      d.t.pipe(zinc,[u,h-22.12,z+56.14],[u,h-22.12,z+56.91],.61,12)
    }
  }
}

// I. A portal crane on a pair of travelling end trucks. The reeving is
// fully retracted. Even its shear pins remain above the runway survey.
function freight(d:Yard,{x,u,head:y,lip:z}:Lane) {
  const {t,mid,fine}=d
  const n=fine?24:mid?16:12
  const r=u+34
  for(const s of sides){
    const b=x+s*r
    seat(d,basalt,[b-13.4,b+13.4,slab+21.63,y+45.83,z+9,z+34.63],4.43)
    coat(d,oxide,[b-10.51,b+10.51,slab+28,y+49,z+31,z+43.12],4.34)
    coat(d,seal,[b-6.92,b+6.92,slab+31,y+43,z+42.23,z+44.28],2.72)
    for(const h of [-1,1]){
      const a=b+h*4.56
      coat(d,nickel,[a-1.22,a+1.22,slab+34,y+38,z+43.77,z+45.81])
    }
    for(let i=0;i<3;i++){
      const h=slab+58+i*78.34
      coat(d,marine,[b-12.1,b+12.1,h-9,h+9,z+39.57,z+48.79],3.34)
      coat(d,rescue,[b-11.22,b+11.22,h-4.37,h+4.37,z+48.11,z+49.17],1.59)
      if(mid)hood(d,b,h-.1,z+49.17,15.35)
    }
    coat(d,trench,[b-20.4,b+20.4,y+12.16,y+56.21,z+21.63,z+50.31],7.34)
    coat(d,oxide,[b-17.25,b+17.25,y+15.54,y+52.68,z+48.94,z+51.53],5.98)
    t.pipe(nickel,[b,y+34,z+51.26],[b,y+34,z+54.16],11.36,n)
    t.pipe(trench,[b,y+34,z+53.89],[b,y+34,z+55.07],8.29,n)
    if(mid)t.pipe(tow,[b,y+34,z+54.56],[b,y+34,z+55.71],4.09,n)
  }
  coat(d,basalt,[x-r+6,x+r-6,y+18.41,y+48.66,z+7.64,z+30.84],5.47)
  coat(d,oxide,[x-r+1,x+r-1,y+43.42,y+51.17,z+27.85,z+37.04],1.92)
  coat(d,nickel,[x-r+3,x+r-3,y+15.48,y+22.71,z+24.57,z+39.19],1.71)
  for(let j=-5;j<=5;j++){
    const a=x+j*33.91
    coat(d,d.service,[a-2.43,a+2.43,y+21.33,y+44.07,z+30.48,z+36.78])
    if(mid)coat(d,tow,[a-1.31,a+1.31,y+22.81,y+42.36,z+36.56,z+37.17])
  }
  girderPlate(d,x-71,y+33.72,z,n)

  // A service brake on one drum, gearmotor on the other end. The two
  // pairs of ropes are hooked through the spreader's inboard head blocks.
  const a=x+83.14
  coat(d,trench,[a-46,a+46,y+13.67,y+54.18,z+31.53,z+44.14],7.12)
  coat(d,d.lip,[a-37,a+37,y+24.47,y+46.67,z+43.6,z+46.93],4.62)
  t.pipe(tow,[a-32,y+34,z+46.8],[a+32,y+34,z+46.8],7.46,n)
  for(const s of sides){
    const k=a+s*28.37
    coat(d,s>0?oxide:marine,[k-6.31,k+6.31,y+18.5,y+49.41,z+41.36,z+55.1],2.43)
    for(const l of sides){
      const c=k+l*2.39
      t.pipe(seal,[c,y+7,z+48.9],[c,y+21,z+48.9],.67,12)
      if(fine)coat(d,nickel,[c-.84,c+.84,y+11,y+12.81,z+48.1,z+49.77])
    }
    if(mid)for(let j=0;j<3;j++){
      const c=a+s*(8.66+j*4.47)
      t.pipe(seal,[c-1.09,y+34,z+46.8],[c+1.09,y+34,z+46.8],7.76,n)
    }
  }
  coat(d,oxide,[a-39,a+39,y+4.26,y+10.43,z+43.32,z+54.73],2.83)
  for(const s of sides){
    const c=a+s*34.91
    coat(d,nickel,[c-5.22,c+5.22,y+2.84,y+12.22,z+42.92,z+55.43],1.47)
    hood(d,c,y+7.1,z+55.43,7.27)
  }
}

// II. The two guidance assemblies are opposite-handed. The inner edges
// are dark blast baffles. The bright mitres point into the open volume,
// leaving a clean centre line over the complete length of the hall.
function flight(d:Yard,{x,u,head:y,lip:z}:Lane) {
  for(const s of sides){
    const b=x+s*(u+38.73)
    coat(d,marine,[b-18.61,b+18.61,slab+19,y+49.14,z+10.17,z+29.33],9.74)
    coat(d,ice,[b-15.23,b+15.23,slab+26,y+45.35,z+28.14,z+38.21],7.44)
    const a=b+s*2.07
    coat(d,trench,[a-8.04,a+8.04,slab+32,y+32,z+37.41,z+41.76],5.21)
    const run=(y-slab-72)/3
    for(let i=0;i<3;i++){
      const h=slab+44+i*run
      coat(d,d.lip,[a-6.14,a+6.14,h-4,h+run-8,z+40.99,z+43.51],2.6)
      coat(d,s>0?sodium:cold,[a-1.57,a+1.57,h+1,h+run-13,z+43.09,z+43.76])
      if(d.mid){
        const k=h+run-7
        coat(d,basalt,[a-8.93,a+8.93,k-3.31,k+3.31,z+38.87,z+45.29],2.03)
        coat(d,nickel,[a-7.71,a+7.71,k-.89,k+.89,z+45.08,z+46.13])
      }
    }
    // A deep shoulder cartridge, cut diagonally on the load path.
    const q=x+s*u
    const w=(m:Coating,shape:[number,number][],a:number,b:number)=>{
      const p=shape.map(([h,k]):[number,number]=>[q+h*s,y+k])
      web(d,m,s>0?p:p.reverse(),z+a,z+b)
    }
    w(d.lip,[[-64,21],[-6.11,21],[-6.11,46],[-58,46],[-64,40]],12,32)
    w(ice,[[-5.84,22],[22,-5.84],[32,-5.84],[32,18],[4,46],[-5.84,46]],12.6,32.34)
    w(d.lip,[[13,-33],[18,-38],[32,-38],[32,-6.21],[13,-6.21]],12.4,31.7)
    coat(d,basalt,[q-17.29,q+17.29,y+26.13,y+53.37,z+30.74,z+38.5],5.29)
    coat(d,ice,[q-13.47,q+13.47,y+30.57,y+49.03,z+38.05,z+40.64],3.79)
    hood(d,q,y+37.36,z+40.64,16.38,s===1)
  }
  coat(d,marine,[x-77,x+77,y+23.69,y+54.17,z+13.74,z+40.83],6.62)
  register(d,x,y+34.16,z)
}

// III. A vacuum-jacketed feed pair emerges from a large insulated
// separator on the left. The return on the right splits into two
// rising pipes. A compact air cooler fits between the pipe saddles.
function cryo(d:Yard,{x,u,head:y,lip:z}:Lane) {
  const n=d.fine?24:d.mid?16:12
  const a=x-u-27,b=x+u+27
  for(const s of sides){
    const h=y+33.44+s*9.58, v=z+35.78
    d.t.pipe(s<0?heat:nickel,[a,h,v],[b,h,v],6.21,n)
    for(let i=-2;i<=2;i++){
      const q=x+i*61.35
      coat(d,marine,[q-4.81,q+4.81,h-8.68,h+8.68,z+8.53,v+6.51],2.91)
      if(d.mid){
        d.t.pipe(basalt,[q-3.78,h,v],[q+3.78,h,v],7.81,n)
        d.t.pipe(s<0?chalk:heat,[q-1.04,h,v],[q+1.04,h,v],8.11,n)
      }
    }
    const r=b+s*9.6
    d.t.pipe(s<0?nickel:heat,[r,slab+22.6,v],[r,h,v],7.41,n)
    for(let i=0;i<3;i++){
      const k=slab+44+64.15*i
      coat(d,trench,[r-9.11,r+9.11,k-5.27,k+5.27,z+13.64,z+44.13],1.3)
      if(d.mid)d.t.pipe(d.lip,[r,k-4.04,v],[r,k+4.04,v],9.41,n)
    }
  }
  coat(d,basalt,[b-21.33,b+21.33,y+6.32,y+57.41,z+9.85,z+46.68],9.27)
  screen(d,b,y+31.51,35.47,32.78,z+46.27,z+53.68,heat)
  coat(d,marine,[a-23,a+23,slab+18.23,y+55.34,z+7.49,z+35.41],8.11)
  coat(d,ice,[a-19.45,a+19.45,slab+27,y+48,z+32.47,z+46.13],9.64)
  coat(d,heat,[a-14.4,a+14.4,slab+39,y+37.16,z+45.81,z+49.09],4.67)
  for(let i=0;i<4;i++){
    const k=slab+51.75+47.6*i
    coat(d,sodium,[a-8.2,a+8.2,k-1.16,k+1.16,z+48.65,z+49.63])
    if(d.mid)for(const s of sides)coat(d,basalt,[a+s*14-2.54,a+s*14+2.54,k-6,k+6,z+45.32,z+50.98],2.08)
  }
  const c=x+63.4
  coat(d,heat,[c-58,c+58,y+13.73,y+53.83,z+26.7,z+48.42],7.13)
  coldTrap(d,c,y+33.82,z,n)
}

export function gateMachinery(d:Yard,l:Lane) {
  if(l.id===1)freight(d,l)
  else if(l.id===2)flight(d,l)
  else cryo(d,l)
}
