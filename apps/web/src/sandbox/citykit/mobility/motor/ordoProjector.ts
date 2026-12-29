import { type Car, iron, seal, steel } from '../../../urban/fleet/schedule'
import { type V, unit } from '../../../vessel/geometry'
import { diode } from '../../../motorpool/shop'
import { metal } from '../../../port/metalwork'
import { black, obsidian, sheet } from './die'
import { press } from './pressingDie'

const pewter=metal.satin(0x887d69),silver=metal.turned(0xc8c0ad)
const glass=metal.glass(0x1e343b),smoke=metal.glass(0x121e25)

// A single optical cassette sits behind the edge of each wing.
// The stop line and light guides run level. The dark glazing and
// weatherstrip return around the side with the amber repeater.
export function headUnit(b:Car,q:number){
  const {t,mid,fine,nose}=b
  const p=(x:number,y:number,d:number):V=>[q*x,y,nose-d]
  const corners=[
    [.129,.053,.562,.676],[.146,.032,.544,.691],[.166,.022,.533,.696],
    [.211,.018,.528,.697],[.432,.018,.528,.697],[.646,.017,.528,.697],
    [.741,.016,.528,.697],[.787,.016,.533,.697],[.819,.019,.539,.696],
    [.855,.033,.548,.696],[.89,.058,.558,.696],[.919,.099,.568,.695],
    [.937,.149,.578,.695],[.939,.189,.584,.693],[.928,.237,.591,.689],
    [.917,.257,.599,.682],[.893,.279,.607,.674],[.872,.286,.617,.668],
  ]
  const profile=corners.filter((_,i)=>fine||!(mid?[1,4,10,15]:[1,2,4,5,7,9,11,13,15,16]).includes(i))
  const rows=profile.map(([x,d,l,h])=>{
    const turn=Math.min(1,Math.max(0,(d-.015)/.166))*Math.min(1,Math.max(0,(x-.685)/.12))
    const a=turn*Math.PI*.5
    const along=(v:number,r:number)=>p(x-Math.sin(a)*r,v,d+Math.cos(a)*r)
    const k=Math.min(1,(h-l)/.133)
    // Two pressed lips protect the lower projector wells and wick
    // water off the top edge of the glass.
    const seat=x>.69?.103:.092
    return [
      along(l+.008*k,seat),along(l,.017),along(l+.004*k,.003),
      along(l+.011*k,-.003),along(l+.017*k,-.003),along(l+.022*k,.002),
      along(l+.032*k,.009),along(h-.042*k,.009),along(h-.031*k,.001),
      along(h-.016*k,-.003),along(h-.009*k,-.003),along(h,.011),
      along(h-.005*k,seat+.004),
    ]
  })
  if(mid){
    press(b,black,rows,q,0,3)
    press(b,pewter,rows,q,3,4)
    press(b,seal,rows,q,4,6)
    press(b,glass,rows,q,6,7)
    press(b,obsidian,rows,q,7,9)
    press(b,silver,rows,q,9,10)
    press(b,black,rows,q,10,12)
  }else{
    press(b,smoke,rows.map(r=>[r[0],r[3],r[9],r[12]]),q)
  }
  // The inner return folds under the crest. Close the end of the
  // mask under the bronze gutter at the steering side too.
  for(const j of [0,rows.length-1]){
    const r=rows[j]
    const out:V=j?[0,0,-1]:[-q,0,0]
    if(!mid){t.face([r[0],r[3],r[9],r[12]],seal,out);continue}
    // Two lips return around a recessed pane. Keep the cap in four
    // regions, with separate fans on either side of the undercut.
    t.face([r[0],r[1],r[11],r[12]],seal,out)
    t.face([r[1],r[6],r[7],r[11]],seal,out)
    for(let i=2;i<6;i++)t.face([r[1],r[i],r[i+1]],seal,out)
    for(let i=7;i<10;i++)t.face([r[11],r[i],r[i+1]],seal,out)
  }

  const bar=(l:number,r:number,h:number,k:number,turn=false)=>{
    const row=(d:number)=>[p(l,h,d),p(r,h,d),p(r,h+k,d),p(l,h+k,d)]
    const lens=row(.005),root=row(.033)
    b.rig.skin(turn?0xffad3a:0xe4f4ff,lens,[0,0,1],turn?9:diode)
    const n:V[]=[[0,-1,0],[q,0,0],[0,1,0],[-q,0,0]]
    for(let j=0;j<4;j++){
      const i=(j+1)%4
      sheet(b,j===2?pewter:j===0?iron:seal,root[j],lens[j],lens[i],root[i],n[j])
    }
  }
  bar(.212,.766,.659,.019)
  // Dipped and high beam are separately focussed. Each lens has a
  // short machined tunnel with a lip under the cutoff shield.
  for(const x of [.432,.613]){
    bar(x-.046,x+.046,.584,.017)
    if(!mid)continue
    const body=(w:number,h:number,d:number,c:number)=>{
      const ring:[number,number][]=[[-w+c,-h],[w-c,-h],[w,-h+c],[w,h-c],[w-c,h],[-w+c,h],[-w,h-c],[-w,-h+c]]
      return ring.map(([u,v])=>p(x+u,.593+v,d))
    }
    const a=body(.079,.046,.047,.012),c=body(.077,.045,.014,.011)
    const e=body(.071,.039,.01,.009),j=body(.063,.034,.016,.006)
    const shell=a.map((u,i)=>[u,c[i],e[i],j[i]])
    shell.push(shell[0])
    press(b,black,shell,q,0,1)
    press(b,pewter,shell,q,1,2)
    press(b,iron,shell,q,2,3)
    t.face(j,smoke,[0,0,1])
    if(fine){
      t.beam(silver,p(x-.051,.614,.013),p(x+.051,.614,.013),.004,.01)
      for(const u of [-.048,-.024,0,.024,.048])
        t.beam(iron,p(x+u,.564,.015),p(x+u,.576,.015),.003,.008)
    }
  }
  bar(.778,.817,.601,.036,true)
  const shoulder=[
    [.811,.021],[.842,.019],[.878,.04],[.905,.068],
    [.929,.107],[.941,.155],[.941,.186],[.932,.218],
  ]
  const side=shoulder.map(([x,d])=>{
    const way=Math.min(1,Math.max(0,(d-.017)/.113))*Math.PI*.5
    const at=(r:number,h:number)=>p(x-Math.sin(way)*r,h,d+Math.cos(way)*r)
    return [at(.031,.598),at(-.002,.604),at(-.006,.609),
      at(-.006,.628),at(-.002,.633),at(.033,.638)]
  })
  press(b,seal,side,q,0,2)
  press(b,black,side,q,3,5)
  for(let i=0;i<side.length-1;i++){
    const a=side[i],c=side[i+1]
    const n:V=[a[2][2]-c[2][2],0,c[2][0]-a[2][0]]
    b.rig.skin(0xffa43e,[a[2],c[2],c[3],a[3]],unit([q*n[0],0,q*n[2]]),9)
  }
  if(!mid)return
  t.beam(seal,p(.208,.669,.031),p(.77,.669,.031),.026,.037)
  t.beam(steel,p(.211,.651,.02),p(.749,.651,.02),.004,.014)
  if(!fine)return
  for(const x of [.183,.74]){
    const d=x>.5?.026:.031
    t.pipe(black,p(x,.596,d+.004),p(x,.596,d-.013),.019,12)
    t.pipe(nickelSeat,p(x,.596,d-.01),p(x,.596,d-.015),.008,6)
  }
}

const nickelSeat=metal.satin(0x8e8875)
