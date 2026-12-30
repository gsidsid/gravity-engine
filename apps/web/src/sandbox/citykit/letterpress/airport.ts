import { type V, type Coating, type Axes, Y } from '../../vessel/geometry'
import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import type { Pose } from '../../port/fabrication'
import { metal } from '../../port/metalwork'
import { castText } from './cast'
import type { Standard } from './measure'

// Terminal panels face the taxi lane. Quay and commuter lobbies instead use
// the local civic standard. Letter faces retain their original bearings
// on both short cassettes and the wide sign bridges over the hangars.
type Counter =
  | 'trolley' | 'terrace' | 'wing' | 'riser'
  | 'watch' | 'pressure' | 'transfer' | 'ignition'
  | 'terminal' | 'relay' | 'arrivals' | 'exchange' | 'throat'
  | 'sunforge' | 'mill' | 'driver' | 'spur' | 'bay' | 'concourse' | 'cargo'
  | 'boarding' | 'induction' | 'derrick' | 'booster' | 'tower' | 'manifest'

// Distance to bearing steel from the old sign plane, including a short
// lap into the host. Long galleries stand off on cross members.
const bearing: Record<Counter,number> = {
  trolley:1.78, terrace:.31, wing:1.152, riser:1.54,
  watch:4.39, pressure:1.782, transfer:.177, ignition:.274,
  terminal:2.17, relay:2.17, arrivals:.375, exchange:.209, throat:.143,
  sunforge:.67, mill:2.49, driver:.326, spur:3.33, bay:.823, concourse:.331, cargo:.331,
  boarding:.266, induction:.425, derrick:.436, booster:.075, tower:.467, manifest:.287,
}
const iron = metal.carbon(0x232b31)
const seal = metal.elastic(0x151a1d)
const silver = metal.satin(0x7c868b)
const aluminium = metal.turned(0x9a9d98)
const chalk = metal.optic(0xbbc9c6)
const opal = metal.optic(0xb6cfde)
const ember = metal.optic(0xd58e49)
const ochre = metal.amber(0xb56c31)
const brass = metal.satin(0x8a6844)
const zinc = metal.ceramic(0x8a999a)
const rail = metal.enamel(0x204953)
const flags = [-1,1] as const

/** Several hosts share a non-uniformly stretched building
 * prototype. Set their signs after placement, in the static works of the
 * same yard. This avoids duplicating towers or scaling their typography. */
export function airport(
  g:Works, job:Counter, at:V, axis:'x'|'z', side:number, width:number, height:number,
  pose?:Pose, serial?:{ code:string; warm:boolean }|PortTheme,
) {
  const [a,b,c,quarter=0,sx=1,sy=1,sz=1]=pose??[0,0,0]
  const r=quarter*Math.PI*.5, cs=Math.cos(r), sn=Math.sin(r)
  const [x,y,z]=at
  const root:V=[a+cs*sx*x+sn*sz*z,b+sy*y,c+cs*sz*z-sn*sx*x]
  const n:V=axis==='x'?[side*cs,0,-side*sn]:[side*sn,0,side*cs]
  const u:V=[n[2],0,-n[0]], axes:Axes=[u,Y,n]
  const w=width*(axis==='x'?sz:sx), h=height*sy
  const rear=bearing[job]*(axis==='x'?sx:sz)
  const thickness=Math.min(.295,.036*h+.028)
  const lip=Math.min(.174,.027*h), fringe=Math.min(.237,.039*h)
  const p=(l:number,q:number,f:number):V=>[root[0]+l*u[0]+f*n[0],root[1]+q,root[2]+l*u[2]+f*n[2]]
  const theme=typeof serial==='string'?serial:undefined
  const civic=job==='concourse'||job==='cargo'
  const authority:Standard=job==='transfer'?'ice':civic&&theme?theme:'flight'
  const t=g.g
  const sheet=(m:Coating,l:number,q:number,span:number,rise:number,back:number,front:number,cut=0)=>{
    t.box(m,p(l,q,(front+back)*.5),[span,rise,front-back],cut,axes)
  }
  // The ink return enters the gasket far enough to survive conversion
  // to single precision in an unscaled, kilometre-wide shell.
  const print=(text:string,l:number,q:number,span:number,rise:number,m:Coating,depth=0,
      standard:Standard=authority)=>{
    const ret=job==='booster'?.006:Math.min(.107,.022+rise*.014)
    castText(t,standard,text,span,rise,m,n,(v,j,k)=>p(l+v,q+j,depth+ret+k),ret+.019,iron,true)
  }
  const north=theme==='ice'||job==='watch'||job==='pressure'||job==='ignition'||job==='transfer'||
    job==='driver'||job==='spur'||job==='boarding'||job==='induction'
  const company=job==='sunforge'||job==='mill'||job==='derrick'
  const copper=theme==='badlands'||job==='terminal'||job==='relay'||job==='arrivals'||job==='exchange'||job==='throat'
  const black=company?metal.enamel(0x2c2c29):copper?metal.carbon(0x211e1d):north?metal.enamel(0x142838):metal.grit(0x182529)
  // An individual lightbox retains the warm and cold sides of the
  // Copper freight lock. Codes are assigned by solar field, not by lane.
  if(job==='throat'&&typeof serial==='object'){
    sheet(seal,0,0,w,h,-rear,0,.047)
    sheet(iron,0,0,w-.21,h-.16,-.071,.042)
    sheet(serial.warm?brass:silver,0,-.414*h,.76*w,.036*h,.017,.098)
    print(serial.code,0,.03*h,.837*w,.765*h,serial.warm?ember:opal,.042)
    return
  }

  if(job==='booster'){
    // Enamel on the unpowered cargo stack. Keep the original orange
    // vertical band and the two lines of the flight operations mark.
    sheet(metal.enamel(0x363c3e),0,0,w,h,-rear,0)
    sheet(metal.enamel(0xbd542c),-.388*w,.082*h,.093*w,.524*h,-.007,.009)
    print('RANGE',.072*w,.094*h,.717*w,.423*h,metal.ceramic(0xe1ddcb))
    print('FLIGHT OPERATIONS',.072*w,-.202*h,.709*w,.136*h,metal.ceramic(0xd4cebf))
    return
  }

  // Rear mounting shoes span the substrate standoff. End cabinets
  // receive full flanges. Interior cassettes sit on narrower shoes.
  const count=Math.max(3,Math.ceil(w/13.7))
  for(let j=0;j<count;j++){
    const l=w*.903*(j/(count-1)-.5)
    const pad=Math.min(.73,.068*h+.14)
    if(rear>thickness-.03)sheet(silver,l,0,pad,h*.724,-rear,-thickness*.53)
  }
  sheet(black,0,0,w-fringe*.146,h-fringe*.191,-thickness,0)
  const edge=copper?brass:north?zinc:silver
  for(const s of flags){
    sheet(edge,0,s*(h*.5-fringe*.72),w-2*fringe,fringe,-thickness*.42,lip)
    sheet(iron,s*(w*.5-fringe*.617),0,.885*fringe,h-fringe*.451,-thickness*.73,lip*.86)
  }

  if(company){
    // Keep the three original sheared blades from Copper's foundry
    // stamp at 38:103. The narrow room has one split window on each
    // side. On the shed the same lock-up sits between two return grilles.
    const fired=metal.enamel(0xa44821)
    const k=Math.min(h*.68/103,w/482)
    const group=Math.min(5.73*h,w-4*fringe-15*k)
    const start=-group*.5
    sheet(fired,-w*.5+fringe*1.22+3.5*k,0,7*k,.832*h,-.052,.102)
    for(let i=0;i<3;i++){
      const x=start+(8+12*i)*k,y=51.5*k
      const contour=[[x,y],[x+6*k,y],[x-2*k,-y],[x-8*k,-y]]
      t.face(contour.map(([a,b])=>p(a,b,.086)),fired,n)
      for(let j=0;j<4;j++){
        const [a,b]=contour[j],[c,d]=contour[(j+1)%4]
        const out:V=[(b-d)*u[0],c-a,(b-d)*u[2]]
        t.face([p(a,b,.086),p(c,d,.086),p(c,d,-.009),p(a,b,-.009)],brass,out)
      }
    }
    const mark=38*k+.236*h
    print('SUNFORGE',mark*.5,0,group-mark,.604*h,metal.optic(0xecdcc0))
    if(job==='mill'){
      const room=(w-group)*.5-.72*h
      if(room>.44*h)for(const side of flags){
        const x=side*(group*.5+.36*h+room*.5)
        sheet(iron,x,0,room,.562*h,-.038,.051)
        for(let j=-2;j<=2;j++)
          sheet(j===-2?brass:silver,x,j*.103*h,room-.179*h,.049*h,.034,.136-j*.014)
      }
    }
    return
  }

  if(job==='cargo'||job==='tower'||job==='manifest'){
    // The industrial quay uses the district's bonded D 17 code. Other
    // ports retain the amber cargo underline and the ten position ticks.
    print(copper?'D 17':'CARGO',0,.074*h,w*.82,h*.542,chalk)
    sheet(copper?brass:ochre,-.178*w,-.309*h,.448*w,.054*h,-.061,.061)
    for(let i=0;i<10;i++)sheet(i%3===0?aluminium:silver,(.111+i*.032)*w,-.309*h,.017*w,.06*h,-.044,.047)
    return
  }

  if(copper){
    // Copper has a separate removable number cassette and a weather
    // hood. On the long sides, the adjacent operations name sits over a
    // sun louvre with nickel end plates, not an elongated duplicate logo.
    const extra=job==='arrivals'?'ARRIVALS':job==='terminal'?'TERMINAL':job==='relay'?'RELAY':''
    const face=Math.min(w-2.36*fringe,.924*w)
    const number=Math.min(h*1.72,face*.228)
    const badge=face*.5-number*.5
    sheet(ochre,badge,0,number,.742*h,-.058,.057)
    sheet(iron,badge,0,number-.082*h,.65*h,.039,.094)
    print('17',badge,0,number-.165*h,.607*h,ember,.094)
    const field=face-number-.12*h
    const name=Math.min(field,5.26*h)
    const left=-face*.5
    const station=left+name*.51
    print('COPPER',station,.043*h,name*.946,.686*h,chalk)
    sheet(ochre,station,-.337*h,.914*name,.029*h,-.052,.047)
    if(extra&&field>name+3.1*h){
      const slot=field-name-.23*h
      const gap=left+name+.088*h
      const label=Math.min(slot,5.1*h)
      const start=gap+slot-label
      if(slot-label>1.48*h){
        const room=slot-label-.31*h
        sheet(iron,gap+room*.5,0,room,.663*h,-.039,.038)
        for(let i=-2;i<=2;i++)
          sheet(i===0?brass:silver,gap+room*.5,i*.126*h,room-.148*h,.061*h,.013,.149-i*.009)
      }
      sheet(brass,start-.091*h,0,.058*h,.662*h,-.036,.109)
      print(extra,start+label*.5,0,label*.88,.449*h,ember)
    }
    return
  }

  if(north){
    // Flush frost-resistant cabinets have a heated toe, stainless
    // cassette cheeks, and red replaceable inspection tabs. Leave the
    // centre clear in front of the arrival office and platform doors.
    const spare=job==='pressure'?Math.min(.148*w,.59*h):job==='bay'?.144*h:
      job==='watch'?.377*h:Math.min(.419*h,.051*w)
    for(const s of flags){
      const l=s*(w*.5-1.46*fringe-spare*.5)
      if(job==='pressure'){
        // The two large filled lintels exhaust defrost air through
        // independently replaceable banks. Drip trays catch the melt.
        sheet(seal,l,0,spare,.789*h,-.067,.039)
        for(const end of flags){
          sheet(zinc,l+end*.476*spare,0,.036*spare,.811*h,.013,.208)
          const x=l+end*.227*spare
          sheet(iron,x,-.005*h,.424*spare,.656*h,.018,.067)
          for(let i=-5;i<=5;i++){
            const y=i*.054*h
            sheet(i===-5?brass:silver,x,y,.411*spare,.015*h,.049,.362-i*.009)
          }
          sheet(end===s?ochre:zinc,x,.352*h,.416*spare,.034*h,.008,.163)
        }
        sheet(aluminium,l,-.357*h,.906*spare,.022*h,.016,.421)
      }else if(job==='watch'){
        // Tall slim shielded rails on the observation gallery. The
        // near side is matte to avoid lighting the windows behind it.
        sheet(iron,l,0,spare,.796*h,-.052,.044)
        for(let i=-2;i<=2;i++){
          const x=l+i*.181*spare
          sheet(i===s*2?zinc:metal.carbon(0x435562),x,0,.094*spare,.735*h,.019,.297-.039*s*i)
        }
        for(const end of flags)
          sheet(end===1?silver:brass,l,end*.233*h,.981*spare,.043*h,.021,.429)
      }else if(job==='bay'){
        // Door-side access needs a glove-operated isolation handle,
        // with a reflective striker strip above the latch.
        sheet(iron,l,0,spare,.81*h,-.037,.024)
        sheet(zinc,l,.239*h,spare*.659,.221*h,.018,.056)
        sheet(ochre,l,-.212*h,spare*.674,.319*h,.011,.053)
        for(const end of flags)
          sheet(aluminium,l,-.194*h+end*.099*h,.337*spare,.029*h,.042,.153)
        sheet(seal,l,-.194*h,.22*spare,.213*h,.119,.193)
      }else{
        sheet(silver,l,0,spare,h*.746,-.047,.031)
        sheet(iron,l,.049*h,spare*.668,h*.562,.015,.077)
        sheet(metal.enamel(0x9c4d32),l,.225*h,spare*.478,.112*h,.061,.128)
        for(let j=0;j<3;j++)
          sheet(j===2?opal:zinc,l,(.057-j*.112)*h,spare*.446,.049*h,.057,.132+j*.011)
      }
    }
    const division=job==='induction'?'INDUCTION DIVISION':'POLAR TERMINAL'
    const subInk=job==='induction'?ember:chalk
    const span=w-3.67*fringe-2*spare
    const large=span/h>5
    if(large){
      const left=span*.417
      const marker=-span*.5+left
      print('FROST',(left-span)*.5,0,left*.937,.719*h,opal)
      sheet(zinc,marker,0,fringe*.843,.668*h,-.046,.121)
      print(division,left*.5,0,(span-left)*.918,.379*h,subInk)
    }else{
      print('FROST',0,.143*h,span*.957,.474*h,opal)
      print(division,0,-.236*h,span*.958,.175*h,subInk)
    }
    sheet(metal.satin(0x957766),0,-h*.389,span-.081,.023*h,-.021,.07)
    return
  }

  // Range uses a blackened public address rail and a separate backlit
  // number unit. Keep its lower gold line outside the word's descenders.
  const span=Math.min(.923*w,w-3*fringe)
  const badge=Math.min(span*.278,h*1.321)
  const q=span*.5-badge*.5
  const field=span-badge-.107*h
  const center=(field-span)*.5
  sheet(rail,q,0,badge,h*.749,-.063,.074)
  for(const s of flags)sheet(aluminium,q+s*badge*.465,0,.039*badge,.66*h,.062,.114)
  print('04',q,0,.821*badge,h*.671,ember,.074)
  if(field>5.65*h){
    const name=field*.383
    print('RANGE',(name-span)*.5,.031*h,name*.95,.686*h,chalk)
    print('SPACEPORT',center+name*.5,.027*h,(field-name)*.945,.556*h,chalk)
  }else{
    print('RANGE',center,.144*h,.962*field,.464*h,chalk)
    print('SPACEPORT',center,-.225*h,.924*field,.213*h,ember)
  }
  sheet(ochre,center,-h*.372,.952*field,.024*h,-.047,.089)
}
