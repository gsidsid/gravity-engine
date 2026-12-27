import type { Yard } from '../../urban/admiralty/works'
import { X, Y, Z, cross, mul, sub, type V, type Coating } from '../../vessel/geometry'
import { basalt, trench, marine, seal, nickel, rescue, cold, sodium, coat, seat, chalk } from './section'
import { type Lane, slab } from './glacierPlan'

type Fold=[z:number,e:number,m:Coating]

// A welded, open-bottom U section. Expanding the diagonal by the same
// normal distance as the flats leaves a true 45° return on each corner.
// The datum is the guaranteed aircraft passage, not the raw quarry cut.
function frame(d:Yard,l:Lane,profile:Fold[]) {
  const ring=(z:number,e:number):V[]=>{
    const a=l.x-l.u-14-e,b=l.x+l.u+14+e,y=l.head+14+e
    const k=(l.id===1?13:l.id===2?21:18)+(2-Math.SQRT2)*e
    return [[a,slab,z],[a,y-k,z],[a+k,y,z],[b-k,y,z],[b,y-k,z],[b,slab,z]]
  }
  let [v,r]=profile[0],low=ring(v,r)
  for(let i=1;i<=profile.length;i++){
    const [z,e,m]=profile[i%profile.length],high=ring(z,e)
    for(let j=0;j<5;j++){
      const dir=cross(Z,sub(low[j+1],low[j]))
      d.t.face([low[j],low[j+1],high[j+1],high[j]],m,z===v?mul(Z,r-e):mul(dir,z-v))
    }
    v=z;r=e;low=high
  }
}

// Each blast nose is a sequence of machined returns. The aluminium
// weather strip projects past the soft inner seal to shield it from ice.
function nose(d:Yard,l:Lane) {
  const {lip,id}=l,f=lip+16,a=lip-86
  if(id===2){
    // A second insulated channel behind the exposed flight alignment
    // blade. A broken shoulder guards its full 319-metre clear height.
    frame(d,l,[
      [a,4,basalt],[a,40,trench],[lip+17.6,40,marine],[lip+24.6,33,nickel],
      [lip+24.6,24,d.hull],[lip+16.6,16,d.service],[lip+16.6,14,seal],
      [lip+27.7,14,marine],[lip+32.7,9,chalk],[lip+32.7,1.8,chalk],
      [lip+29,-1.9,nickel],[lip+9.84,-1.9,d.service],[lip+4.94,3,seal],
      [lip-21,3,d.lip],[lip-25,7,basalt],[a+7,7,trench],
    ])
    return
  }
  frame(d,l,[
    [a,4,basalt],[a,40,trench],[f-9,40,d.spine],[f,31,nickel],[f,23,id===3?marine:d.hull],
    [f-2,21,d.service],[f-6,21,seal],[f-6,16,trench],[f-1,11,d.lip],[f-1,8,marine],
    [f-9,0,nickel],[f-16,0,basalt],[f-20,4,seal],[f-37,4,trench],[f-40,1,d.service],
    [f-47,1,d.lip],[f-50,4,basalt],[a+5,4,seal],
  ])
}

function rib(d:Yard,l:Lane,z:number,j:number) {
  const m=l.id===2&&j%2===0?d.hull:l.id===3?marine:d.spine
  frame(d,l,[
    [z-11,9,trench],[z-11,39,basalt],[z+10,39,trench],[z+10,18,m],
    [z+7,15,d.lip],[z+7,10,seal],[z+4,7,nickel],[z-9,7,d.service],
  ])
  const {x,u,head}=l
  for(const s of [-1,1]){
    // A buried vertical shear shoe and a longitudinal resilient stop.
    const b=x+s*(u+17),v=z-4
    seat(d,basalt,[b-7.3,b+7.3,slab,slab+34,v-10,v+13],3.8)
    seat(d,marine,[b-5.1,b+5.1,slab+32,head-29,v-6,v+8],2.39)
    const q=b-s*5.5
    coat(d,trench,[q-3.2,q+3.2,slab+3,slab+19,v-6,v+8],1.61)
    coat(d,cold,[q-3.47,q+3.47,slab+5,slab+6.02,v-4,v+6])
    if(!d.mid)continue
    const t=x+s*(u+40)
    coat(d,seal,[t-5,t+5,slab+21,head-34,z+9.67,z+11.43],2.1)
    coat(d,j%2===0?nickel:rescue,[t-2.7,t+2.7,slab+23,head-37,z+11.31,z+12.08],1.07)
    if(d.fine)for(const y of [slab+36,head-49]){
      coat(d,cold,[t-1.02,t+1.02,y-2,y+2,z+11.86,z+12.22],.36)
    }
  }
}

// Within one reveal, positive 'a' means deeper into the sidewall.
// A low service passage, high return panel and two continuous rails
// sit behind the projecting feet of the structure.
function lining(d:Yard,l:Lane,s:number,b:number,f:number,index:number) {
  const {x,u,head,id}=l
  const block=(m:Coating,a:number,r:number,lo:number,hi:number,v:number,w:number,k=0)=>{
    const p=x+s*(u+a),q=x+s*(u+r)
    const h=(hi-lo)/2,depth=(w-v)/2
    d.t.loft(m,[[Math.min(p,q),h,depth,k],[Math.max(p,q),h,depth,k]],
      [0,(lo+hi)/2,(v+w)/2],[X,Y,Z])
  }
  const z=(f+b)/2,h=(f-b)/2
  const y=slab+53,top=head-27
  block(basalt,36,54,slab,head-14,b,f,7.44)
  block(d.service,27,37,slab+1.3,y,b+3.4,f-3.4,5.28)
  block(seal,25.9,27.2,slab+9.4,y-9.1,b+7,f-7,2.4)
  block(marine,25.1,26.1,slab+11.3,y-12,b+9.71,f-9.71,1.48)
  block(index%2===0?sodium:cold,24.6,25.2,slab+36,slab+37.72,b+14,f-14)
  block(trench,27.6,37.1,y+15,top,b+5,f-5,7.12)
  block(index===0?d.hull:d.lip,23.1,28,y+23,top-5,b+11,f-11,7.67)
  // Continuous light is broken by the load-bearing frames. The
  // diffuser is held behind a projecting drip edge above the floor.
  block(trench,8.1,31,slab,slab+4.27,b+1,f-1,1.63)
  block(nickel,7.28,9,slab+2.97,slab+4.42,b+2,f-2,.68)
  block(cold,7.8,8.22,slab+1.26,slab+2.49,b+3.55,f-3.55)
  block(trench,18.6,36.55,y+1.3,y+14.7,z-2.8,z+2.8,1.78)
  if(!d.mid)return
  const edge=z+(h-14.32)*s
  block(seal,22.47,24,y+29,top-12,edge-1.82,edge+1.82,.83)
  block(rescue,22.08,22.82,y+30,top-14,edge-1.19,edge+1.19)
  const bottom=y+37,high=top-21
  const m=id===1?marine:id===3?basalt:d.service
  block(m,21.86,23.41,bottom,high,b+20,f-20,4.84)
  block(seal,21.1,25.58,slab+13,slab+28,z-6,z+6,1.04)
  // Side transfer hatch has its own lower sill, separate from the
  // strip lighting along the runway.
  block(d.lip,20.55,21.36,slab+14,slab+26,z-5.6,z+5.6,.81)
  block(nickel,20.27,20.88,slab+15,slab+25.1,z-.21,z+.21)
  block(sodium,20.22,21.31,slab+26.4,slab+27.06,z-4,z+4)
  if(!d.fine)return
  for(const side of [-1,1]){
    const a=z+side*(h-11)
    block(marine,24.72,25.38,slab+10.74,y-13.9,a-.55,a+.55)
    block(d.dim,24.48,24.99,slab+17.9,slab+21,a-.29,a+.29)
    const g=z+side*4.06
    block(basalt,20.17,20.61,slab+16.7,slab+22.42,g-.84,g+.84,.29)
  }
  const vents=index===0?8:4
  for(let j=0;j<vents;j++){
    const e=high-6-j*2.71
    block(j===0?nickel:trench,21.51,22.22,e-.45,e+.45,b+25,f-25)
  }
}

// One full-span girder and two crane rails. Each girder is let into
// both spring lines and recessed forty metres above the shielded lane.
function ceiling(d:Yard,l:Lane,b:number,f:number,i:number) {
  const {x,u,head:y,roof}=l
  const z=(b+f)/2
  coat(d,d.spine,[x-u-29,x+u+29,y+45,roof+1.32,z-9.43,z+9.43],9.5)
  const a=b+5,c=f-5
  for(const s of [-1,1]){
    const t=x+s*u*.69
    coat(d,trench,[t-12,t+12,y+24,y+46.41,a,c],5.84)
    coat(d,d.lip,[t-5,t+5,y+19,y+24.74,a+2,c-2],1.68)
    const q=x+s*u*.32
    seat(d,marine,[q-22,q+22,y+32,y+46,a+.94,c-.94],8.38)
    seat(d,seal,[q-17,q+17,y+29,y+32.44,a+4,c-4],5.18)
    seat(d,i%2&&l.id===3?sodium:cold,[q-11,q+11,y+28.3,y+29.5,z-1.35,z+1.35])
    if(!d.mid)continue
    for(const side of [-1,1]){
      const j=t+side*9.1
      coat(d,nickel,[j-.74,j+.74,y+23.42,y+28.37,a+8,c-8])
      const h=q+side*14.7
      seat(d,d.lip,[h-1,h+1,y+27,y+29.65,a+10,c-10])
    }
    if(d.fine){
      for(const hz of [z+9.75,z-9.75]){
        seat(d,trench,[q-10,q+10,y+28.67,y+29.39,hz-6,hz+6],1.63)
        for(let j=-2;j<=2;j++)
          seat(d,d.lip,[q-8.3,q+8.3,y+28.32,y+28.82,hz+2*j-.37,hz+2*j+.37])
      }
    }
  }
}

export function bents(d:Yard,l:Lane) {
  nose(d,l)
  const n=l.id===1?4:l.id===2?6:3
  const first=l.stop-1,last=l.lip-86
  const pitch=(last-first)/n
  for(const s of [-1,1]){
    const a=l.x+s*(l.u+20.8),y=slab+60.76
    const steps=d.fine?20:d.mid?16:12
    d.t.pipe(s<0?d.lip:marine,[a,y,first-9.5],[a,y,last+18.54],5.02,steps)
    if(d.mid){
      for(let i=0;i<n;i++){
        const t=first+pitch*(i+.5)+.5*(i===0?-14:i===n-1?13:-1)
        d.t.pipe(d.service,[a,y,t-1.84],[a,y,t+1.84],6.39,steps)
        if(d.fine)d.t.pipe(rescue,[a,y,t-1.12],[a,y,t-.39],6.63,steps)
      }
    }
  }
  for(let i=0;i<n;i++){
    const z=first+i*pitch
    if(i>0)rib(d,l,z,i)
    const a=z+(i?14:1),b=z+pitch-(i===n-1?1:15)
    for(const s of [-1,1])lining(d,l,s,a,b,i)
    ceiling(d,l,a,b,i)
  }
}
