import type { Yard } from '../../urban/admiralty/works'
import { X, Y, Z } from '../../vessel/geometry'
import { type Lane, cells, slab } from './glacierPlan'
import { hood, runner, screen } from './duct'
import { staves } from './glacierDoors'
import { basalt, chalk, coat, cold, marine, nickel, pier, rescue, seal, seat, sodium, trench, web } from './section'

// Forced ventilation for the sealed chambers. A turned throat and
// bearing housing surround a recessed rotor. The unlit plenum continues
// behind the moving vanes so there is no sky through the inlet.
function nacelle(d:Yard,x:number,y:number,z:number,r:number,direction:number) {
  const t=d.t,steps=d.fine?36:d.mid?24:16
  coat(d,trench,[x-r-2,x+r+2,y-r-2,y+r+2,z-.7,z+3.4],r*.41)
  t.turn(d.lip,[x,y,z],[
    [3,r],[12.4,r],[14.4,r-2],[14.4,r-3.1],[12.57,r-4.93],[3.29,r-4.93],
  ],steps,[Z,X,Y])
  const h=r-4.93
  t.pipe(seal,[x,y,z+3.26],[x,y,z+4.72],h+.28,steps)
  const at:[number,number,number]=[x,y,z]
  t.turn(nickel,at,[[4.46,.25*h],[9.3,.25*h],[9.3+.088*h,.162*h],[9.3+.088*h,0]],steps,[Z,X,Y])
  const n=direction<0?9:11
  for(let i=0;i<n;i++){
    const a=i*2*Math.PI/n,p=Math.cos(a),q=Math.sin(a)
    const c=(u:number,v:number):[number,number]=>[x+h*(p*u-q*v*direction),y+h*(q*u+p*v*direction)]
    const pts=[c(.219,-.047),c(.941,.041),c(.896,.244),c(.219,.063)]
    web(d,i===0?d.spine:basalt,direction>0?pts:pts.reverse(),z+5.05,z+6.63)
  }
  if(!d.mid)return
  const a=r+2.2
  for(const s of [-1,1]){
    for(const j of [-1,1]){
      const p=x+s*a*.763,q=y+j*a*.763
      coat(d,basalt,[p-1.92,p+1.92,q-1.92,q+1.92,z+3.1,z+6.3],.89)
      coat(d,nickel,[p-.67,p+.67,q-.67,q+.67,z+6,z+6.71])
    }
  }
  // A maintenance screen spans the full lip only at close range.
  if(d.fine){
    for(const j of [-2,-1,0,1,2]){
      const p=x+j*h*.34,a=Math.sqrt((h+2.62)**2-(p-x)**2)
      coat(d,marine,[p-.27,p+.27,y-a,y+a,z+13.7,z+14.86])
    }
  }
}

// Solid rammed piers turn the exposed cut faces back into the stone.
// The taller two contain the air plants. The shorter pair are anchors
// for the carrier winch and an independent heat rejection station.
function abutment(d:Yard,i:number) {
  const {x,u,back,front,top}=cells[i],v=front-32
  const r=.64*u,q=top-71-r,m=i===1||i===3?-1:1
  const tall=i===1||i===2
  const y=tall?q-2*r-15:q
  const a=y-r-16
  const base=slab+31,k=Math.min(11,u*.26)
  pier(d,tall?basalt:d.spine,[x-u+1,x+u-1,slab,top-8,back,v],k,0,{
    front:[[top-48,top-38,'view',4],[top-32,top-21,'return',5]],
    west:[[base+4,base+13,'view',8],[top-79,top-69,'office',9]],
    east:[[top-81,top-70,'office',9]],
  })
  seat(d,trench,[x-u,x+u,top-8.36,top-2.11,back+.77,v+7.62],k+1.88)
  seat(d,chalk,[x-u+1.89,x+u-1.89,top-2.46,top,back+3,v+4.03],k+.79)
  nacelle(d,x,q,v,r,m)
  if(tall)nacelle(d,x,y,v,r,-m)
  // Each pair of mains terminates in an exposed dismantling flange.
  const count=d.fine?24:d.mid?16:12,diam=tall?5.1:3.24
  for(const s of [-1,1]){
    const c=x+s*u*.72
    d.t.pipe(s<0?d.lip:marine,[c,base,v+11.24],[c,a+3,v+11.24],diam,count)
    for(const h of [base+6,a-3]){
      coat(d,trench,[c-diam-1.02,c+diam+1.02,h-6.86,h+6.86,v-.66,v+13.77],1.7)
      d.t.pipe(nickel,[c,h-1.46,v+11.24],[c,h+1.46,v+11.24],diam+1.27,count)
    }
    if(d.mid){
      const b=(a+base)/2
      coat(d,basalt,[c-diam-1.84,c+diam+1.84,b-2.27,b+2.27,v-.72,v+13.08],1.3)
      d.t.pipe(d.service,[c,b-2.43,v+11.24],[c,b+2.43,v+11.24],diam+1.03,count)
      if(d.fine)d.t.pipe(d.feature,[c,b-.89,v+11.24],[c,b+.89,v+11.24],diam+1.26,count)
    }
  }
  const w=u*.49
  seat(d,d.spine,[x-u+.52,x+u-.52,slab+.84,base+2,v-2,v+23.2],8)
  coat(d,marine,[x-w,x+w,base-2,a+3,v-1,v+14],5.39)
  if(i===1||i===3){
    screen(d,x,a-23,w*1.6,41,v+13.5,v+20.43,d.lip)
    runner(d,x,base+11,a-51,v+14,v+23,w*.69,d.hull)
  }else{
    for(const s of [-1,1])runner(d,x+s*w*.45,base+12,a-9,v+14,v+23,w*.55,s>0?d.hull:d.lip)
  }
  hood(d,x,a+6,v,1.01*u)
  screen(d,x,slab+15,.98*u,17,v+22.86,v+28,d.spine)
  if(!d.mid)return
  for(const s of [-1,1]){
    const t=x+s*u*.695
    coat(d,trench,[t-1.34,t+1.34,slab+5,slab+24,v+21.66,v+24.21],1.06)
    coat(d,sodium,[t-.67,t+.67,slab+8,slab+22,v+23.91,v+24.36])
  }
}

// A live observation room is cut into the head of the actual retaining
// frame. The secondary visor shelters the slit from the top of the cliff.
function bridge(d:Yard,l:Lane) {
  const {x,u,head:y,lip:z,id,roof}=l,top=roof+1.41
  const v=z+(id===1?4:id===2?13:-5)
  pier(d,id===2?basalt:d.spine,[x-u-40,x+u+40,y+51.83,top,z-127.45,v],11.33,1.77,{
    front:[[y+60,y+74,'view',48],[y+80,y+86,'return',49]],
  })
  seat(d,marine,[x-u-42,x+u+42,top-7.8,top-1,z-74,v+11.4],11)
  seat(d,d.hull,[x-u-39.03,x+u+39.03,top-2.03,top+.76,z-72,v+9.3],10.1)
  staves(d,x-u+.78,y+72.37,v,id,.84)
  const t=x+u-1.74
  screen(d,t,y+72.56,31.23,23.1,v-.37,v+6.65,id===1?rescue:d.lip)
  const f=z+16
  for(const s of [-1,1]){
    // The leading facets are eight metres wide. Back the short lights
    // into this station rather than spanning the recessed inner seal.
    const a=x+s*u*.647
    hood(d,a,y+41,f,37.61,s<0)
    const b=x+s*(u+41)
    coat(d,s===-1?marine:d.service,[b-3.6,b+3.6,slab+8,y-12,f-.37,f+2.65],2.63)
    coat(d,s===-1?cold:sodium,[b-1.07,b+1.07,slab+14,y-26,f+2.31,f+2.91])
    const c=x+s*(u+26.46)
    seat(d,trench,[c-19.2,c+19.2,slab,slab+24,z-8,z+41.86],5.62)
    seat(d,d.lip,[c-17,c+17,slab+23.16,slab+26,z-3,z+39.68],4.72)
    coat(d,d.service,[c-12.1,c+12.1,slab+2.13,slab+21.65,z+41.27,z+45.43],2.13)
    hood(d,c,slab+18.2,z+45.43,17)
    if(!d.mid)continue
    // Positive locking teeth and a separate heel plate hold open the
    // full-height leaves at the shoulder of the portal.
    const n=id===2?6:4
    for(let i=0;i<n;i++){
      const h=slab+48.89+(y-slab-94)*i/(n-1)
      coat(d,trench,[b-4.39,b+4.39,h-3.6,h+3.6,f+2.39,f+4.08],.91)
      coat(d,i===0?rescue:nickel,[b-3.68,b+3.68,h-1.41,h+1.41,f+3.87,f+4.32])
      if(d.fine)for(const q of [-1,1]){
        const j=b+2.61*q
        coat(d,seal,[j-.48,j+.48,h-.68,h+.68,f+4.18,f+4.47],.2)
      }
    }
    // The frost apron is fixed to the lintel by short, plumb brackets.
    for(let i=1;i<=3;i++){
      const t=x+s*u*i*.238
      coat(d,d.lip,[t-1.27,t+1.27,y+85.54,y+92.43,v-.91,v+6.66],.94)
      if(d.fine)coat(d,basalt,[t-.76,t+.76,y+86.51,y+90.69,v+6.42,v+7.26])
    }
  }
}

export function dockWorks(d:Yard,lanes:Lane[]) {
  for(let i=0;i<cells.length;i++)abutment(d,i)
  for(const l of lanes)bridge(d,l)
}
