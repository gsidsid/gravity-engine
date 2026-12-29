import { type Car, sides, steel, iron, seal } from '../../../urban/fleet/schedule'
import { type V, type Coating } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { press } from './pressingDie'
import { brake, diode } from '../../../motorpool/shop'
import { black, lens, obsidian, orange, red, sheet } from './die'

const trim=metal.turned(0xbab1a0),warm=metal.satin(0x746356)
const mask=metal.carbon(0x1c2226),dome=metal.glass(0x201d21)

// One smoked housing runs across the whole bank. The rolled front
// edge protects the emitter strips, except for the last four mm of
// clear lens. Recede around the central ranging/reversing camera.
function glassBand(b:Car,s:number){
  const head=s>0
  const x: [number,number,number][]=[
    [0,.055,.006],[.099,.055,.005],[.128,.021,.002],[.214,.016,0],
    [.624,.014,.001],[.747,.015,.002],[.769,.019,.004],[.794,.037,.008],
    [.836,.082,.012],[.882,.148,.019],[.903,.205,.023],
  ]
  const half=b.mid?x:[x[0],x[2],x[5],x[7],x[9]]
  const course=([w,d,c]:number[],q:number)=>{
    const lo=(head?.544:.559)+c,hi=(head?.691:.708)-c
    const p=(h:number,k:number):V=>[q*w,h,s*(b.nose-k)]
    const D=d+Math.max(.039,.101-d*.37)
    return [p(lo-.002,D),p(lo,d+.013),p(lo+.007,d-.005),
            p(lo+.013,d-.005),p(lo+.019,d),
            p(hi-.02,d),p(hi-.014,d-.006),p(hi-.007,d-.006),
            p(hi,d+.008),p(hi+.002,D)]
  }
  const rows=[...half.slice(1).reverse().map(r=>course(r,-1)),...half.map(r=>course(r,1))]
  if(!b.mid){
    const section=rows.map(r=>[r[0],r[2],r[7],r[9]])
    press(b,black,section,s)
    return
  }
  press(b,black,rows,s,0,2)
  press(b,b.fine?warm:iron,rows,s,2,3)
  press(b,head?obsidian:dome,rows,s,3,6)
  press(b,trim,rows,s,6,7)
  press(b,black,rows,s,7,9)
}

// The whole shoulder, including the light shelf, comes out of one die.
// These are removable optics. The acrylic guides have metal return walls
// with their fixing face let through the smoked sheet at every detail.
export function lampBank(b:Car,s:number){
  const {mid,fine,t,nose}=b
  const front=s>0
  const face:V=[0,0,s]
  glassBand(b,s)
  for(const q of sides){
    const at=(x:number,y:number,d:number):V=>[q*x,y,s*(nose-d)]
    const tube=(m:Coating,x:number,y:number,a:number,c:number,r:number,n:number,r2=r)=>
      t.pipe(m,at(x,y,a),at(x,y,c),r,n,r2)
    const guide=(x:number,y:number,u:number,v:number,h:number,turn=false)=>{
      const card=(d:number):V[]=>[
        at(x,y,d),at(u,v,d),at(u,v+h,d),at(x,y+h,d),
      ]
      const lo=card(u>.746?.141:u>.61?.112:.096)
      const hi=card(.005)
      b.rig.skin(turn?0xfba53a:front?0xe4f3ff:0xff2817,hi,face,turn?9:front?diode:brake)
      const side:V[]=[[0,-1,0],[q,0,0],[0,1,0],[-q,0,0]]
      for(let j=0;j<4;j++){
        const k=(j+1)%4
        sheet(b,j===2?trim:front?mask:red,hi[j],lo[j],lo[k],hi[k],side[j])
      }
    }
    if(front){
      guide(.257,.619,.686,.626,.018)
      guide(.705,.62,.759,.62,.023,true)
      guide(.713,.564,.759,.571,.024,true)
      // Drive-light cavities are below the day blade. Each projector
      // has a smoke collar, concave silver reflector and glass eye.
      const lamps=mid?[.489,.569,.649]:[.472,.633]
      for(const x of lamps){
        const y=.584
        if(mid){
          const n=fine?14:8
          tube(black,x,y,.109,.035,.036,n,.034)
          tube(trim,x,y,.038,.012,.032,n,.03)
          tube(lens,x,y,.027,.009,.026,n,.022)
          if(fine){
            tube(obsidian,x,y,.016,.007,.015,n,.013)
            tube(steel,x-.01,y+.011,.013,.006,.0036,7)
          }
        }
        guide(x-(mid?.014:.058),y-.0045,x+(mid?.014:.058),y-.0045,.009)
      }
      if(mid){
        t.beam(black,at(.296,.581,.037),at(.441,.581,.039),.043,.05,.006)
        t.beam(warm,at(.297,.591,.012),at(.439,.591,.014),.007,.007)
      }
    }else{
      // A broad stop bar and a second, optically separate lower row.
      // Keep the centre free for the reversing camera and die.
      guide(.139,.661,.694,.669,.017)
      const n=fine?5:mid?3:2
      for(let i=0;i<n;i++){
        const x=.399+i*.288/n
        guide(x,.588+i*.021/n,x+.288/n-.008,.588+(i+1)*.021/n,.037)
      }
      guide(.704,.608,.763,.613,.038,true)
      if(mid){
        t.beam(dome,at(.156,.607,.039),at(.362,.621,.036),.05,.053,.006)
        t.beam(trim,at(.174,.601,.013),at(.343,.609,.011),.006,.008)
      }
    }
    if(!mid)continue
    // The short outboard repeater sits around the tangency of the
    // corner. Leave a band of dark gasket between it and the main lens.
    const y=front?.607:.643
    t.beam(seal,at(.909,y,.186),at(.931,y,.295),.047,.049,.007)
    t.beam(front?orange:red,at(.929,y,.198),at(.951,y,.281),.02,.017,.003)
    if(fine){
      if(front)for(let i=0;i<4;i++)
        t.beam(steel,at(.365-.023*i,.561,.023),at(.374-.023*i,.581,.021),.005,.023)
      // Two service pins hold the removable front to the cold side.
      for(const x of [.213,.79]){
        const d=x>.7?.028:.011
        tube(iron,x,y,d+.068,d,.012,10)
        tube(steel,x,y,d+.003,d-.002,.007,8)
      }
    }
  }
  if(!mid||!front)return
  const center=(z:number):V=>[0,.61,nose-z]
  t.pipe(black,center(.094),center(.034),.05,fine?24:12)
  t.pipe(warm,center(.038),center(.026),.041,fine?20:12)
  t.pipe(obsidian,center(.029),center(.014),.037,fine?20:12,.033)
  if(fine)t.pipe(lens,center(.018),center(.01),.022,16,.019)
}
