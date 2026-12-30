import { type V, type Axes, add, mul, unit, sub, Y, cross } from '../../../vessel/geometry'
import { type Car, seal, iron, sides } from '../../../urban/fleet/schedule'
import { metal, press as rim, type Lip } from '../../../port/metalwork'
import { black, obsidian, rubber, panel } from './die'
import { press } from './pressingDie'

const blued=metal.satin(0x35424a),core=metal.carbon(0x182024)
const brass=metal.satin(0x9e7951),bright=metal.turned(0x918f88)
const at=(b:Car,x:number,y:number,d:number):V=>[x,y,b.nose-d]

// The impact pressing opens to a 118 mm deep plenum. A removable
// cassette has a narrow rounded leading edge and a deep black return.
// Its cooler, the shutter shaft and both deflectors share the same seat.
export function condenser(b:Car,bar:V[][]){
  const {t,mid,fine,theme}=b
  const ice=theme==='ice',dust=theme==='badlands'
  const center=at(b,0,.394,0)
  const frame:Lip[]=[
    [-.103,1.137,.17,.035],
    [-.042,1.129,.168,.032],
    [-.029,1.117,.16,.031,black],
    [-.027,1.11,.155,.029,blued],
    [-.029,1.093,.145,.025,iron],
    [-.036,1.079,.136,.022,black],
    [-.091,1.041,.118,.019,seal],
    [-.137,1.024,.109,.016,core],
  ]
  rim(t,rubber,center,mid?frame:[frame[0],frame[2],frame[4],frame[6]],fine?5:mid?3:1)

  // The leading fold is level even at the outer supports. Slope the
  // back of each blade into the duct, leaving no broad horizontal
  // ledges to catch skylight or snow on the exposed face.
  function vane(y:number,h:number,left:number,right:number,brushed:boolean){
    const contour=(x:number)=>{
      const d=.051+.046*x*x
      return [
        at(b,x,y+h*.32,.126),
        at(b,x,y-h*.86,d+.009),
        at(b,x,y-h*.69,d+.002),
        at(b,x,y-h*.49,d),
        at(b,x,y+h*.6,d),
        at(b,x,y+h*.83,d+.003),
        at(b,x,y+h*1.45,.114),
      ]
    }
    const rows=(fine?[0,.25,.5,.75,1]:[0,.5,1]).map(u=>contour(left+u*(right-left)))
    if(mid){
      press(b,seal,rows,1,0,2)
      press(b,black,rows,1,2,4)
      press(b,brushed?blued:iron,rows,1,4,5)
      press(b,core,rows,1,5,6)
    }else{
      press(b,black,rows.map(r=>[r[0],r[2],r[4],r[6]]),1)
    }
  }
  const bays=dust?3:ice?2:1
  const rows=ice?2:dust?3:2
  for(let j=0;j<rows;j++){
    const y=.394+(j-(rows-1)/2)*(ice?.058:dust?.033:.042)
    for(let k=0;k<bays;k++){
      const w=1.058/bays,x=-.529+k*w
      vane(y,ice?.029:dust?.0075:.0115,x,x+w,ice?j===1:!dust)
    }
  }
  // Nickel-plated leading catches stay inside the duct. The exposed
  // centres are elastomer boots, not luminous bars across the radiator.
  const mounts=dust?[-.353,-1.058/6,0,1.058/6,.353]:ice?[-.426,0,.426]:[-.343,.343]
  for(const x of mounts){
    const d=.044+.046*x*x
    t.box(seal,at(b,x,.394,d+.059),[dust?.014:.018,.138,.123])
    if(!fine)continue
    t.box(iron,at(b,x,.394,d),[dust?.009:.014,.121,.01],.002)
    for(const y of [.35,.438])
      t.pipe(ice?brass:blued,at(b,x,y,d-.003),at(b,x,y,d-.007),dust?.0034:.0047,8)
  }
  if(mid){
    // A separate cooler header rather than another bright crossbar.
    t.box(seal,at(b,0,.394,.151),[1.023,.117,.041])
    if(ice){
      for(const s of sides){
        const x=.487*s
        t.box(panel,at(b,x,.395,.074),[.04,.132,.083],.005)
        for(const y of [.369,.423]){
          t.pipe(black,at(b,x,y,.041),at(b,x,y,.029),.014,12)
          if(fine)t.pipe(brass,at(b,x,y,.031),at(b,x,y,.027),.007,8)
        }
      }
    }else if(fine)fins(b,dust)
    if(!dust)receiver(b,ice)
  }
  for(const s of sides)deflector(b,s)
  if(fine)for(const x of [.616,.85])socket(b,bar,x)
}

// Thin folded fins in the shadow of the shutter, grouped between
// headers. Copper uses alternate half-pitch stone deflectors ahead
// of the fins. These stand clear of the three shutter shafts.
function fins(b:Car,dust:boolean){
  for(const s of sides){
    const count=dust?15:20
    for(let j=0;j<count;j++){
      const x=(j+.5)*.507/count
      const near=dust?.093:.111
      const row=(y:number)=>[
        at(b,s*(x-.006),y,.14),at(b,s*(x-.002),y,near+.002),
        at(b,s*(x+.001),y,near),at(b,s*(x+.006),y,.137),
      ]
      const a=[row(.338),row(.45)]
      press(b,black,a,-s,0,1)
      press(b,dust?panel:iron,a,-s,1,2)
      press(b,core,a,-s,2,3)
      if(!dust)continue
      const d=(j%2?.008:0)+.061
      const u=s*(x-.003),v=s*(x+.005)
      for(const y of [.377,.41]){
        const q=(i:number,h:number)=>at(b,i,h,d+.009)
        const r=(h:number)=>[q(u,h),at(b,s*x,h,d),q(v,h)]
        press(b,iron,[r(y-.014),r(y+.014)],-s)
      }
    }
  }
}

// Black millimetre-wave cover over the central carrier. The small
// alignment keys locate the module between the two slats.
function receiver(b:Car,ice:boolean){
  const {t,fine}=b
  const w=ice?.126:.161
  rim(t,seal,at(b,0,.394,0),[
    [-.134,w,.085,.014],[-.042,w,.085,.014],
    [-.035,w-.011,.076,.011,iron],
    [-.034,w-.025,.067,.009,black],
    [-.038,w-.031,.06,.007,obsidian],
  ],fine?4:2)
  t.box(core,at(b,0,.394,.051),[w-.021,.068,.025])
  if(!fine)return
  t.box(obsidian,at(b,0,.394,.0385),[w-.033,.056,.004],.0012)
  for(const s of sides){
    const p=(d:number)=>at(b,s*(w*.5-.027),.394,d)
    t.pipe(black,p(.039),p(.034),.0083,12)
    t.pipe(blued,p(.035),p(.0334),.0061,12)
  }
}

function deflector(b:Car,s:number){
  const {mid,fine,t}=b
  const p=(x:number,y:number,d:number)=>at(b,s*x,y,d)
  // Side curtains feed the leading arch independently of the cooler.
  // Leave a narrow stile on the outside of every slot. Front and rear
  // stations turn air inboard; the inlet edge holds one vertical face.
  for(const x of mid?[.695,.733,.771]:[.714,.751]){
    const k=(x-.695)*.385
    const row=(y:number)=>[p(x-.022,y,.147+k),p(x-.008,y,.057+k),
      p(x-.004,y,.051+k),p(x+.004,y,.05+k),p(x+.011,y,.059+k),p(x+.013,y,.136+k)]
    const rows=[row(.33),row(.461)]
    if(mid){
      press(b,seal,rows,-s,0,2)
      press(b,x===.695?blued:black,rows,-s,2,4)
      press(b,core,rows,-s,4,5)
    }else press(b,core,rows.map(r=>[r[0],r[2],r[4],r[5]]),-s)
  }
  if(!fine)return
  // Access to the front towing boss without removing the bumper.
  if(s>0){
    const trim=b.theme==='badlands'?brass:panel
    t.turn(seal,p(.608,.399,.033),[
      [-.044,0],[-.044,.034],[.001,.034],[.002,.031],[.002,0],
    ],24,[[0,0,1],[1,0,0],[0,1,0]])
    t.turn(trim,p(.608,.399,.033),[
      [.001,.029],[.004,.028],[.004,.024],[.002,.023],
    ],24,[[0,0,1],[1,0,0],[0,1,0]])
    t.box(iron,p(.608,.387,.03),[.024,.004,.003])
  }
  t.beam(black,p(.109,.231,.066),p(.176,.225,.211),.021,.07)
}

// Centre two captive screws on the actual folded strip above the
// curtain. Use both sides of the fastener footprint to seat the
// washer across a die station, not just one adjacent facet.
function socket(b:Car,bar:V[][],x:number){
  const mid=(i:number)=>(bar[i][13][0]+bar[i][14][0])*.5
  const gauge=(w:number)=>{
    let i=1
    while(i+1<bar.length&&mid(i)<w)i++
    const u=(w-mid(i-1))/(mid(i)-mid(i-1))
    const at=(k:number)=>add(bar[i-1][k],mul(sub(bar[i][k],bar[i-1][k]),u))
    const lo=at(13),hi=at(14)
    return {p:mul(add(lo,hi),.5),rise:sub(hi,lo)}
  }
  const {p,rise}=gauge(x),span=sub(gauge(x+.01).p,gauge(x-.01).p)
  const n=unit(cross(span,rise))
  const {t}=b
  for(const s of sides){
    const center:V=[p[0]*s,p[1],p[2]],axis:V=[n[0]*s,n[1],n[2]]
    const across=unit(cross(Y,axis)),up=cross(axis,across)
    const frame:Axes=[axis,across,up]
    t.turn(seal,center,[[-.0038,.0104],[.00095,.01005],[.00155,.0087]],12,frame)
    t.turn(bright,center,[[.00155,.0087],[.00245,.00765]],12,frame)
    const corner=(i:number,d:number,r:number)=>{
      const a=i*Math.PI/6
      const offset=add(mul(across,r*Math.cos(a)),mul(up,r*Math.sin(a)))
      return add(center,add(mul(axis,d),offset))
    }
    const well:V[]=[]
    for(let i=0;i<12;i+=2){
      const a=corner(i,.00245,.00765),c=corner(i+1,.00245,.00765),e=corner(i+2,.00245,.00765)
      const u=corner(i,.00245,.0039),v=corner(i+2,.00245,.0039)
      const low=corner(i,.00082,.00335),high=corner(i+2,.00082,.00335)
      t.face([a,c,u],bright,axis)
      t.face([u,c,e,v],bright,axis)
      t.face([u,v,high,low],iron,sub(center,mul(add(u,v),.5)))
      well.push(low)
    }
    t.face(well,black,axis)
  }
}
