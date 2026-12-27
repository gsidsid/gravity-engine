import { type V, X, Z, mul, add } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, sides, upright, forward, tin, milk, coal, steel } from './craft.ts'
import { aged, bolt, boltSet, bezel, brass, buff, cinch, iron, label, plate, scuffs, ash } from './fabrication.ts'
import { letters } from './signs.ts'
import { strand, cubic } from './tailor.ts'

const thermal=metal.grit(0xd3cbb4),blackInk=metal.grit(0x373836)
export function orderRail(b:Bench,[x,y,z]:V,w:number,numbers:string[]){
  const {g,m,fine}=b
  for(const s of sides){
    const c=x+s*(w*.5-.083)
    g.pipe(steel,[c,y-.013,z],[c,2.791,z],.011,9)
    g.band(m.trim,[c,y,z],.024,.088,.019,0,.004,10,upright)
    g.band(m.frame,[c,2.783,z],-.031,.009,.044,0,.007,10,upright)
  }
  g.box(iron,[x,y,z],[w,.049,.063],.009)
  g.box(m.trim,[x,y+.007,z+.029],[w-.05,.018,.028],.005)
  for(const [j,id] of numbers.entries()){
    const u=x+w*((j+1)/(numbers.length+1)-.5)+.031*Math.cos(j*4.1)
    const h=.171+.089*Math.sin(j*1.735)**2
    g.box(aged(thermal,.915+.072*Math.sin(j*5.6)),[u,y-h/2,z+.041],[.138,h,.003])
    g.box(j===1?m.accent:m.frame,[u,y-.013,z+.046],[.057,.045,.017],.007)
    g.pipe(tin,[u-.037,y+.003,z+.051],[u+.037,y+.003,z+.051],.006,7)
    if(fine){
      letters(b,id,[u,y-.073,z+.043],.048,blackInk)
      for(let k=0;k<4;k++)g.box(blackInk,[u-.015,y-.109-k*.011,z+.0425],[k%2?.068:.086,.002,.0008])
      g.box(blackInk,[u+.044,y-.124,z+.0425],[.017,.033,.001])
      g.pipe(iron,[u,y-.007,z+.053],[u,y-.007,z+.057],.006,8)
      // A receipt curls out off the lower tear strip.
      const a:V=[u,y-h+.002,z+.041]
      g.beam(thermal,a,[u,y-h-.027,z+.059],.002,.135)
      g.beam(thermal,[u,y-h-.027,z+.059],[u,y-h-.029,z+.073],.002,.132)
    }
  }
}

export function register(b:Bench,[x,y,z]:V,price:string){
  const {g,m,fine,tube}=b
  // Weighted base, duplex receipt printer, paper outlet and cutter flap.
  plate(b,[x,y+.059,z],.431,.122,.298,m.frame,.027)
  g.box(iron,[x,y+.034,z+.148],[.357,.059,.018],.007)
  g.box(coal,[x-.027,y+.061,z+.158],[.17,.023,.022],.004)
  g.box(thermal,[x-.027,y+.061,z+.183],[.133,.003,.061])
  g.beam(thermal,[x-.027,y+.061,z+.21],[x-.027,y+.022,z+.262],.003,.131)
  g.box(m.signal,[x+.139,y+.056,z+.154],[.034,.016,.009])
  g.pipe(nickelJoint,[x,y+.114,z-.064],[x,y+.251,z-.064],.067,12)
  g.pipe(m.trim,[x-.116,y+.223,z-.065],[x+.116,y+.223,z-.065],.059,12)
  plate(b,[x,y+.333,z],.434,.311,.135,aged(m.panel,.742),.037)
  g.box(m.seam,[x,y+.34,z+.067],[.391,.249,.022],.011)
  g.box(m.glass,[x,y+.34,z+.078],[.36,.219,.013],.005)
  if(fine)bezel(b,[x,y+.34,z+.077],.397,.253,.015,tin,.013)
  letters(b,price,[x-.043,y+.365,z+.086],.065,m.signal)
  g.box(m.inlay,[x,y+.262,z+.084],[.304,.033,.005])
  for(let i=0;i<4;i++){
    g.box(i===3?m.glow:m.signal,[x+.093+i*.018,y+.366,z+.084],[.009,.014+.014*i,.004])
  }
  tube(cinch,[[x-.177,y+.055,z],[x-.268,y+.055,z],[x-.268,y+.056,z-.163],[x-.268,y-.011,z-.163]],.007,.026)
  g.band(tin,[x-.268,y,z-.163],-.002,.012,.023,0,.003,10,upright)
  if(!fine)return
  boltSet(b,[x,y+.338,z+.067],.407,.258,.011)
  letters(b,'PAY',[x-.087,y+.262,z+.087],.022,buff)
  letters(b,'TAP',[x+.091,y+.262,z+.087],.022,m.signal)
  g.box(m.signal,[x-.041,y+.409,z+.084],[.184,.005,.004])
  for(let j=0;j<5;j++){
    g.box(blackInk,[x-.05,y+.0625,z+.176+.006*j],[j%2?.076:.062,.001,.002])
  }
  label(b,[x+.119,y+.103,z+.149],.121,.029,'T3',buff,coal,true)
  // Handset cradle and an angled scan wand tethered to the register.
  const a:V=[x+.238,y+.047,z-.021],c:V=[x+.289,y+.301,z+.094]
  g.box(nickelJoint,[x+.201,y+.059,z],[.1,.075,.116],.018)
  g.pipe(m.frame,a,c,.028,12,.034)
  g.box(m.inlay,c,[.086,.098,.135],.024)
  g.box(coal,add(c,[0,.006,.061]),[.073,.063,.023],.008)
  g.box(m.glow,add(c,[0,.007,.072]),[.057,.008,.006])
  strand(b,coal,cubic(a,[x+.377,y+.044,z-.115],[x+.203,y+.037,z-.181],[x+.119,y+.037,z-.136],12),.006,6)
}
const nickelJoint=metal.satin(0x545759)

export function serviceBin(b:Bench,[x,y,z]:V,legend:string){
  const {g,m,n,fine}=b
  const c:V=[x,y,z]
  g.turn(iron,c,[[0,0],[0,.181],[.04,.205],[.523,.229],[.561,.227],[.576,.201],[.533,.191]],n,upright)
  g.band(coal,c,.048,.067,.213,.186,.004,n,upright)
  g.band(m.tread,c,.536,.581,.241,.208,.009,n,upright)
  g.pipe(m.frame,[x-.223,y+.557,z-.061],[x+.223,y+.557,z-.061],.023,n)
  g.beam(m.inlay,[x,y+.562,z-.058],[x,y+.689,z-.246],.029,.318)
  g.box(m.seam,[x,y+.046,z+.217],[.149,.034,.143],.012)
  g.box(buff,[x,y+.381,z+.216],[.198,.083,.026],.006)
  if(!fine)return
  label(b,[x,y+.381,z+.229],.186,.073,legend,buff,ash)
  bolt(b,[x-.078,y+.348,z+.231],.008)
  for(const s of sides)g.pipe(tin,[x+s*.126,y+.053,z+.021],[x+s*.126,y+.575,z-.061],.014,7)
  g.band(m.trim,c,.491,.52,.232,.221,.003,n,upright)
  scuffs(b,[x-.083,y+.368,z+.232],X,Z,.143,.008,9,ash)
}

export function queueNumber(b:Bench,[x,y,z]:V,id:string){
  const {m,g,fine}=b
  const c:V=[x,y,z]
  g.band(m.frame,c,-.001,.043,.078,0,.01,12,upright)
  g.pipe(brass,c,[x,y+.298,z],.009,8)
  plate(b,[x,y+.312,z],.187,.119,.032,m.inlay,.024)
  g.box(coal,[x,y+.312,z+.016],[.163,.103,.013],.004)
  letters(b,id,[x,y+.312,z+.024],.074,milk)
  if(fine){
    for(const s of sides)bolt(b,[x+.08*s,y+.356,z+.02],.008)
    g.band(tin,c,.042,.068,.023,0,.005,10,upright)
  }
}

export function handwheel(b:Bench,c:V,r:number){
  const {g,m,n}=b
  g.band(m.accent,c,-.019,.016,r,r*.79,.006,n,forward)
  g.band(m.frame,c,-.016,.022,r*.24,0,.004,8,forward)
  for(let i=0;i<4;i++){
    const angle=Math.PI*i/2+.369
    const p:V=[Math.cos(angle),Math.sin(angle),0]
    g.beam(m.accent,add(c,mul(p,.19*r)),add(c,mul(p,.872*r)),.016,.013)
  }
}
