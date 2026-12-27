import { type V, type Shell, Y, Z, X, add } from '../../../vessel/geometry'
import { formedTube, metal, milled } from '../../../port/metalwork'
import { stamp } from '../../civic/joinery.ts'
import { alloy, carbon, front, socketHead, steel, strand, tau } from '../form.ts'
import { axis, brass, enamel, pewter, porcelain, union } from './bowl.ts'

const mist = metal.glass(0x426066)
const filter:V=[-.007,0,-.256]

// Ceramic membrane cartridge with a spring retainer, two-part clear
// inspection band and a genuine thread relief between seal and locknut.
function cartridge(g:Shell, fine:boolean){
  const n=fine?38:12,x=filter[0],z=filter[2]
  g.turn(mist,filter,[
    [.777,0],[.784,.052],[.836,.078],[.864,.083],[1.144,.083],[1.154,.061],[1.154,0],
  ],n,axis)
  g.turn(steel,filter,[
    [.687,0],[.687,.026],[.755,.027],[.766,.044],[.784,.05],[.793,.066],
    [.825,.079],[.838,.09],[.852,.09],[.861,.08],[.86,.075],
  ],n,axis)
  g.turn(enamel,filter,[
    [1.098,.074],[1.102,.091],[1.112,.097],[1.155,.097],[1.168,.087],[1.196,.054],
    [1.226,.049],[1.229,0],
  ],n,axis)
  g.band(alloy,filter,1.081,1.105,.086,.08,.001,n,axis)
  for(const h of [.884,1.066])g.band(brass,filter,h,h+.013,.094,.079,.002,n,axis)
  g.pipe(steel,[-.267,1.18,z],[.153,1.18,z],.031,n)
  g.pipe(steel,[x,.666,z],[x,.795,z],.032,n)
  union(g,[-.142,1.18,z],[X,Y,Z],.031,fine)
  if(!fine)return
    for(let j=0;j<6;j++){
      const a=tau*(j+.5)/6
      const u=x+.085*Math.cos(a),v=z+.085*Math.sin(a)
      g.pipe(alloy,[u,.846,v],[u,1.125,v],.0042,8)
    }
    for(let j=0;j<12;j++){
      const y=.914+j*.012
      g.box(porcelain,[x,y,z+.083],[j%3?.022:.042,.002,.0023])
    }
  // Retaining lugs, etched cycle code and recessed purge knob.
  for(let j=0;j<14;j++){
    const a=tau*j/14
    const p:V=[x+.096*Math.sin(a),1.132,z+.096*Math.cos(a)]
    g.pipe(pewter,add(p,[0,-.021,0]),add(p,[0,.022,0]),.006,7)
  }
  milled(g,carbon,[x,.951,z+.089],.103,.049,.036,.009,.003,3)
  stamp(g,'A13',[x,.951,z+.107],.021,porcelain,X,Y,.0012)
  g.band(brass,[x,1.132,z],.074,.128,.025,0,.003,14,front)
  socketHead(g,[x,1.132,z+.128],Z,.017)
}

// A raised hood keeps the outlet on the opposite side of the standpipe
// from the sterile feed. The substrate carries rinse water down the rear.
function returnRun(g:Shell,fine:boolean){
  const curve:V[]=[[-.268,1.042,-.261],[-.212,1.051,-.353],[-.071,.99,-.362],[.013,.836,-.315]]
  formedTube(g,brass,curve,.014,.04,fine?12:6)
  if(!fine)return
  // Two formed saddles take up movement at the expansion loop.
  for(let j=0;j<2;j++){
    const x=-.225+.239*j
    g.pipe(pewter,[x,.926,-.263],[x,.926,-.379],.022,14)
    socketHead(g,[x,.926,-.379],[0,0,-1],.012)
  }
  const spring=Array.from({length:157},(_,k):V=>{
    const t=k/156,a=12*tau*t
    return [-.267+.031*Math.cos(a),.988+.153*t,-.263+.031*Math.sin(a)]
  })
  strand(g,alloy,spring,.0058,7)
}

export function treatment(g:Shell,fine:boolean){
  cartridge(g,fine)
  returnRun(g,fine)
}
