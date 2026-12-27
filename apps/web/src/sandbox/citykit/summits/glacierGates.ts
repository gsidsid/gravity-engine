import { inscription } from '../../urban/estates/front'
import { type Yard, sides } from '../../urban/admiralty/works'
import { type Coating } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Lane, slab } from './glacierPlan'
import { basalt, marine, nickel, chalk, rescue, cold, sodium, trench, seal, coat, seat, web } from './section'
import { hood, screen } from './duct'

const oxide=metal.enamel(0x89472d)
const tow=metal.satin(0xae825c)
const ice=metal.ceramic(0xb6c1bc)
const heat=metal.enamel(0x477780)
const frost=metal.optic(0xb5dfe5)

// Retain the numbered staves on the gallery. These much larger hinged
// plates identify the process from an inbound flight. Each plate projects
// from a physical bearer with a return at the lower edge.
function plate(d:Yard,x:number,y:number,z:number,w:number,word:string,m:Coating,edge:Coating) {
  coat(d,edge,[x-w*.5,x+w*.5,y-15.1,y+15.1,z-2.34,z+1.32],5.38)
  coat(d,trench,[x-w*.5+1.42,x+w*.5-1.42,y-13.91,y+13.91,z+.81,z+2.73],4.42)
  inscription(d.g,word,[x,y+.19,z+2.753],w-12.77,21.43,m,true,true,.79)
  if(!d.mid)return
  const u=w*.5-4.64
  for(const s of sides){
    coat(d,edge,[x+u*s-.71,x+u*s+.71,y-7,y+7,z+2.41,z+3.14])
    if(d.fine)for(const h of [y-4.31,y+4.31])
      coat(d,seal,[x+u*s-.33,x+u*s+.33,h-.36,h+.36,z+3,z+3.29])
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
  plate(d,x-63,y+33.8,z+37.34,153,'FREIGHT',sodium,tow)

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
    for(let j=0;j<3;j++){
      const p=x+s*(81.2+12.94*j)
      coat(d,d.service,[p-3.83,p+3.83,y+24.9,y+52.71,z+12.73,z+38.73],2.74)
      coat(d,j===1?rescue:chalk,[p-2.14,p+2.14,y+27.97,y+49.68,z+38.43,z+40.84])
    }
  }
  coat(d,marine,[x-77,x+77,y+23.69,y+54.17,z+13.74,z+40.83],6.62)
  plate(d,x,y+39.1,z+41.18,136,'FLIGHT',cold,ice)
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
  plate(d,c,y+33.82,z+48.68,101,'CRYO',frost,nickel)
}

export function gateMachinery(d:Yard,l:Lane) {
  if(l.id===1)freight(d,l)
  else if(l.id===2)flight(d,l)
  else cryo(d,l)
}
