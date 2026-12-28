import { metal } from '../../port/metalwork'
import { X, Y, Z } from '../../vessel/geometry'
import { type Patch, cord, edging, felt, ivory, oxidized, sheet, sides, trench } from './vergeKit.ts'
import { ash, clay, print, saffron, slate, tannin } from './noticePaper.ts'

export const iron=metal.carbon(0x323938),pine=metal.enamel(0x274e49)
export const alloy=metal.satin(0x8d9086),nickel=metal.turned(0xbab49e)
export const ox=metal.enamel(0x763826),oxide=metal.enamel(0x974527)
export const chalk=metal.ceramic(0xbbb7a4),grease=metal.grit(0x403025)
const patina=metal.turned(0x88633d),spent=metal.enamel(0x3b3e38)

export function bolt(p:Patch,x:number,y:number,z:number,r=.014,rear=false){
  if(!p.fine)return
  const d=rear?-1:1
  p.t.pipe(p.dry?patina:edging,[x,y,z-d*r*.51],[x,y,z+d*r*.63],r,6)
}

// Recessed washlight fed through the service hatch. Only the equipped
// cabinet has an intact tube. Neither removed bulb nor dead smoked lens
// is on the emitter stock or the point-light register.
export function light(p:Patch,x:number,y:number,z:number,w:number){
  const {dry,edition,box,fine,t}=p
  box(iron,x,y,z,w,.091,.173)
  box(felt,x,y-.044,z+.031,w-.097,.052,.114)
  if(edition!==2){
    const lens=edition===0?metal.optic(dry?0xffc899:0xe8cf97):spent
    box(lens,x,y-.069,z+.039,w-.156,.038,.067)
    if(!edition)p.w.lamp([x,y-.093,z+.039],lens[0],.518,-1)
  }else if(fine){
    box(oxidized,x-w*.251,y-.069,z+.04,w*.35,.027,.049)
    t.pipe(cord,[x-w*.098,y-.067,z+.041],[x+.051,y-.103,z+.073],.006,5)
  }
  for(const s of sides){
    const q=x+s*(w*.5-.063)
    box(p.dry?oxidized:sheet,q,y-.034,z+.02,.074,.124,.156)
    bolt(p,q,y-.036,z+.097,.011)
  }
}

// Rear cabinet: four clip dogs secure an access cover over the lamp
// ballast. The two straps continue to the feeder behind the lower case.
export function rearKit(p:Patch,x:number,z:number,w:number,h:number){
  const {t,box,dry,fine}=p
  const b=dry?grease:iron
  const left=x-w*.384
  const panelW=w*.434
  box(b,x,h,z-.026,w-.118,.102,.15)
  box(b,x,.653,z-.015,w-.073,.143,.178)
  box(dry?oxidized:alloy,x,.5*h+.347,z-.022,panelW,h-.812,.139)
  for(const s of sides){
    const q=x+s*(w*.5-.149)
    box(dry?iron:pine,q,.5*h+.283,z-.021,.121,h-.456,.153)
  }
  if(!fine)return
  box(trench,x,.5*h+.344,z-.088,panelW-.079,h-.904,.041)
  box(dry?ox:sheet,x,.5*h+.359,z-.112,panelW-.104,h-.957,.033)
  for(const s of sides){
    const q=x+s*(panelW*.5-.07)
    for(const y of [.904,h-.278]){
      box(iron,q,y,z-.108,.073,.109,.082)
      bolt(p,q,y,z-.145,.019,true)
    }
    const u=left+s*.046
    t.pipe(s<0?cord:alloy,[u,.655,z-.112],[u,h-.037,z-.112],.023,7)
    for(const y of [.746,1.342,h-.121])
      box(iron,u,y,z-.071,.064,.056,.184)
  }
  for(let j=0;j<4;j++)
    box(iron,x,.96+j*.063,z-.133,panelW*.674,.034,.057)
  box(steelLabel,x,h-.319,z-.127,panelW*.39,.157,.016)
  box(b,x,h-.31,z-.137,panelW*.29,.047,.015)
}
const steelLabel=metal.satin(0xaba791)

// Water and iron oxide collect downstream of the fixings and chip the
// raised side of the paint. Each runoff is a different length and taper.
export function runoff(p:Patch,x:number,y:number,z:number,w:number,h:number,n:number,key:number){
  if(!p.fine)return
  const page=print(p,x,y,z,w,h)
  for(let i=0;i<n;i++){
    const u=(i+.223+p.random(key+i)*.531)/n-.5
    const top=.34+p.random(key+i+129)*.131
    const lo=.199-p.random(key+i+59)*.673
    const a=(.018+p.random(key+i+391)*.041)/Math.max(.35,w)
    const b=a*(.119+p.random(key+i+636)*.206)
    const paint=p.dry?i%2?grease:clay:i%2?ash:slate
    page.die([[u-a*.5,top],[u+a*.4,top-.018],[u+b*.3,lo],[u-b*.4,lo+.029]],
      paint,.0011+.00007*i)
  }
}

// Riveted district plate with the local authority's type. The identifier
// is mechanically stamped in a separately replaceable rectangular slug.
export function heading(p:Patch,x:number,y:number,z:number,w:number){
  const {box,dry,edition:k,fine}=p
  const title=(dry?['YARD','MILL','SOUTH']:['LOCKS','RIVER','QUAY'])[k]
  const number=(dry?['04','12','08']:['05','02','06'])[k]
  const body=dry?ox:pine
  box(body,x,y,z-.027,w,.342,.069)
  const plate=print(p,x,y,z+.0075,w,.342)
  plate.type(title,-.134,.009,.566,.591,ivory,true,.0038)
  const slug=x+w*.346
  box(dry?trench:chalk,slug,y,z+.009,w*.197,.285,.038)
  const tab=print(p,slug,y,z+.028,w*.197,.285)
  tab.type(number,0,0,.702,.569,dry?saffron:iron,true,.0033)
  if(!fine)return
  for(const s of sides){
    const q=x+s*(w*.5-.047)
    for(const y0 of [y-.111,y+.111])bolt(p,q,y0,z+.008,.013)
  }
  plate.bar(.197,-.012,.003,.731,dry?tannin:alloy)
  // Interlocking plate and three inspection slashes.
  for(let i=0;i<3;i++){
    const a=.156+.009*i
    plate.die([[a-.004,.081],[a,.081],[a-.004,-.053],[a-.008,-.053]],ivory,.002+i*.00017)
  }
}

// An inspection socket on the front of the heavy street-side feeder.
export function serviceHub(p:Patch,x:number,y:number,z:number){
  const {t,box,fine}=p
  t.turn(iron,[x,y,z],[[-.019,0],[-.019,.144],[.031,.144],[.047,.119],[.047,0]],fine?16:8,[Z,X,Y])
  t.pipe(alloy,[x,y,z+.04],[x,y,z+.061],.083,fine?10:6)
  if(!fine)return
  box(grease,x,y,z+.063,.094,.037,.026)
  for(const s of sides){
    bolt(p,x+s*.108,y,z+.045,.012)
    bolt(p,x,y+s*.107,z+.045,.012)
  }
}

