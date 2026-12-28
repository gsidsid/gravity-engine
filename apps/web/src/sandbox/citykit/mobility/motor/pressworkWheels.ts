import { type Axes, type V, Y } from '../../../vessel/geometry'
import { type Car, alloy, seal, steel, tyre, iron } from '../../../urban/fleet/schedule'
import { metal } from '../../../port/metalwork'
import { sheet } from './die'

const blued = metal.satin(0x4b5052)
const bright = metal.turned(0xd3c7ac)
const cord = metal.elastic(0x3f403e)
const hub = metal.satin(0x817862)
const key = metal.ceramic(0xc7ac77)

// A dish is a set of real ram-air passages. The leading edge starts at
// the recess in the brake bell and each vane discharges at the bead.
// Depth, radius and angle all follow the sprung steering hard point.
export function roadDish(b: Car, s: number, z: number) {
  const { t, halfTyre: d, r, model, fine } = b
  const p: V = [s*b.track,r,z], axis: Axes = [[s,0,0],Y,[0,0,s]]
  const saloon = model === 4, cab = model === 0, bus = model === 3
  const seat = saloon ? .699 : cab ? .661 : bus ? .633 : .579
  const core = saloon ? .314 : cab ? .229 : bus ? .343 : .312
  const f = saloon ? bright : cab ? alloy : bus ? b.livery : steel
  const n = fine ? 40 : 20
  const at = (x:number,k:number,a:number):V =>
    [p[0]+s*d*x,r+r*k*Math.cos(a),z+s*r*k*Math.sin(a)]
  const land = b.theme==='ice' ? .59 : b.theme==='badlands' ? .66 : .61
  const section = fine ? [[-d,0],[-d,r*.819],[-.884*d,.943*r],[-land*d,r],[land*d,r],
    [.781*d,.973*r],[.948*d,.899*r],[d,.826*r],[d,(seat+.033)*r],[.948*d,seat*r]] :
    [[-d,0],[-d,.819*r],[-.694*d,r],[.694*d,r],[d,.827*r],[d,seat*r]]
  t.turn(tyre,p,section.map(([x,y])=>[x,y]),n,axis)
  t.turn(f,p,[
    [(fine?.948:1)*d,r*seat],[1.067*d,r*(seat+.01)],
    [1.067*d,r*(seat-.034)],[.726*d,r*(seat-.072)],
  ],n,axis)
  t.turn(blued,p,[
    [.726*d,r*(seat-.072)],[.522*d,r*(seat-.072)],
    [.522*d,r*(core-.031)],[.891*d,r*(core-.031)],
  ],n,axis)
  t.turn(saloon ? hub : iron,p,[
    [.891*d,r*(core-.031)],[.956*d,r*core],[1.047*d,r*core],[1.102*d,r*(core-.031)],[1.102*d,0],
  ],n,axis)

  const vanes=saloon?16:cab?7:bus?8:model===2?10:6
  const width=saloon?.303:cab?.24:bus?.416:.281
  for(let j=0;j<vanes;j++) {
    const a=(j+.5)*Math.PI*2/vanes
    const k=saloon?.163:cab?.117:.019
    const lo=core-.019, hi=seat-.021
    const a0=at(.886,lo,a), a1=at(1.031,lo,a+width)
    const c0=at(.957,hi,a+k), c1=at(1.026,hi,a+k+width)
    sheet(b,f,a0,a1,c1,c0,axis[0])
    const u=at(.517,lo,a),v=at(.517,hi,a+k)
    const normal:V=[0,Math.sin(a),-s*Math.cos(a)]
    sheet(b,iron,u,a0,c0,v,normal)
    if(fine){
      const w=at(.517,lo,a+width), e=at(.517,hi,a+k+width)
      sheet(b,hub,a1,w,e,c1,[0,-Math.sin(a+width),s*Math.cos(a+width)])
    }
  }
  if(!fine) return
  // An articulated wheel uses a common finish override. The rim still
  // has rolled metal edges and genuine cast voids when that colour changes.
  t.turn(iron,p,[[d*1.088,r*.213],[1.134*d,.196*r],[1.134*d,0]],20,axis)
  t.turn(bright,p,[[1.131*d,.172*r],[1.143*d,.157*r],[1.143*d,.051*r],[1.126*d,.048*r]],20,axis)
  for(let j=0;j<5;j++){
    const a=2*Math.PI*j/5
    t.pipe(seal,at(1.084,.243,a),at(1.11,.243,a),.012,8)
    t.pipe(hub,at(1.105,.243,a),at(1.121,.243,a),.0082,6)
  }
  // Replaceable shoulder lugs roll through the contact circle without
  // exceeding r at any point, even on the deep winter casing.
  const count = b.theme==='ice'?48:40
  for(let j=0;j<count;j++){
    const a=j*Math.PI*2/count, w=Math.PI*.94/count, k=j%2&&b.theme==='ice' ? -.021 : .027
    const l=at(land-.018,.998,a),u=at(.82,.97,a+k),v=at(.955,.892,a+k)
    const q=at(land-.018,.998,a+w),e=at(.82,.97,a+w+k),f=at(.955,.892,a+w+k)
    sheet(b,seal,l,u,e,q,[s,Math.cos(a),s*Math.sin(a)])
    sheet(b,seal,u,v,f,e,axis[0])
  }
}

// Sidewall bead protectors, run-out reference tabs and bead-lock retainer.
// These stay in the *same* articulated group as the rim they service.
export function beadLock(b:Car,s:number,z:number) {
  const { t,r,halfTyre:d,model }=b
  const p:V=[s*b.track,r,z], axis:Axes=[[s,0,0],Y,[0,0,s]]
  const h=model===4?.699:model===0?.664:model===3?.632:.576
  t.turn(cord,p,[
    [.987*d,.891*r],[1.016*d,.861*r],[1.017*d,.838*r],[.985*d,.819*r],
  ],40,axis)
  if(model===4) t.turn(blued,p,[
    [.995*d,.813*r],[1.019*d,.805*r],[1.019*d,.793*r],[.992*d,.781*r],
  ],40,axis)
  const lock = model===2||model===5||model===1
  for (let j=0;j<(lock?4:1);j++){
    const a=j*Math.PI*.5+.128
    const radial:V=[0,Math.cos(a),s*Math.sin(a)]
    const tangent:V=[0,-Math.sin(a),s*Math.cos(a)]
    const at = (x:number,k:number):V=>[p[0]+s*d*x,r+r*k*radial[1],z+r*k*radial[2]]
    t.box(lock?hub:steel,at(1.069,h-.009),[.013,.024,lock?.068:.035],.003,[axis[0],radial,tangent])
    if(lock)t.pipe(iron,at(1.089,h-.012),at(1.143,h-.012),.009,6)
    if(j===0)t.box(key,at(1.006,.856),[.009,.012,.032],0,[axis[0],radial,tangent])
  }
}
