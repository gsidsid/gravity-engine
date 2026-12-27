import { type Axes,type V,X,Y,Z,tau,add,mul,unit,sub } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard,nose,pair } from './coachwork.ts'
import { at,brass,cast,charcoal,clock,dark,die,gun,oxide,rect,rivet,screw,
  shade,side,steel,top } from './machining.ts'
import { fretting } from './yardwear.ts'

const iron=metal.turned(0x594c40), core=metal.cord(0x302e2a), hard=metal.turned(0x636461)
const ax:Axes=[X,Y,Z]

// The six compressed wire bundles share their valleys. An integral lay
// length per segment gives matching seams at either end of a rail run.
// End fans close the scalloped section without a second skin on the core.
export function haulRope(a:Yard,p:V,b:Axes,length:number,r:number) {
  const {g,fine}=a
  if(!fine){
    g.pipe(core,p,add(p,mul(b[0],length)),r,8)
    return
  }
  const turns=Math.max(1,Math.round(length/(r*15.8))), n=turns*16
  const omega=tau*turns/length, sides=4
  for(let i=0;i<6;i++){
    const stock=i===1?iron:i%2===1?gun:steel
    const ends:V[][]=[]
    for(let j=0;j<=n;j++){
      const t=(i/6+turns*j/n)*tau, x=length*j/n
      const q=add(p,mul(b[0],x))
      const first=g.pos.length/3
      const fan:V[]=[]
      for(let k=0;k<=sides;k++){
        const u=(k/sides-.5)*tau/6
        const [ax,R,T]=clock(b,t+u)
        const rho=.85+.163*Math.cos(3*u),d=-.489*Math.sin(3*u)
        const v=add(q,mul(R,r*rho))
        const normal=unit(add(sub(mul(R,rho),mul(T,d)),mul(ax,d*rho*r*omega)))
        g.vertex(v,normal,stock)
        if(j&&k){
          const w=first+k,l=w-sides-1
          g.idx.push(l-1,w-1,w,w,l,l-1)
        }
        if(!j||j===n)fan.push(v)
      }
      if(fan.length)ends.push([q,...fan])
    }
    for(const [j,[q,...fan]] of ends.entries()){
      for(let k=1;k<fan.length;k++)
        g.face([q,fan[k-1],fan[k]],core,mul(b[0],j?1:-1))
    }
  }
}

export function hawse(a:Yard,x:number) {
  const {g,m,fine}=a
  const n=fine?22:7
  // End rollers bracket the line without blocking its tangent. The bottom
  // roller is transverse. Each bearing sits in a stepped plate with drains.
  for(const s of pair) {
    const z=s*.128
    const hub:V=[x,.295,z]
    g.turn(iron,hub,[[-.093,0],[-.093,.086],[-.047,.091],[-.019,.083],
      [.002,.079],[.039,.079],[.063,.088],[.081,.093],[.081,0]],n,top)
    g.pipe(steel,[x,.15,z],[x,.437,z],.029,fine?14:6)
    g.box(shade,[x,.401,z],[.194,.056,.209],fine?.01:.003)
    if(!fine)continue
    g.band(hard,hub,-.094,-.081,.09,.028,.002,18,top)
    g.band(cast,hub,.063,.08,.095,.058,.002,20,top)
    for(let j=0;j<9;j++){
      const q=clock(top,tau*j/9)
      const p=at(hub,q,.086,0,-.093)
      rivet(a,p,[[0,-1,0],X,Z],.005)
    }
    const c:V=[x,.225,s*.186]
    g.box(gun,c,[.14,.13,.077],.007)
    g.pipe(brass,[x,.211,s*.175],[x,.211,s*.232],.042,16)
    screw(a,[x,.211,s*.232],s>0?nose:[[0,0,-1],[-1,0,0],Y],.031)
    g.beam(cast,[x,.195,s*.196],[x,.421,s*.32],.081,.054,.005)
  }
  g.pipe(fine?hard:shade,[x,.212,-.193],[x,.212,.193],.062,n)
  g.box(m.frame,[x,.146,0],[.207,.043,.411],fine?.006:0)
  if(fine)for(const s of pair){
    g.band(charcoal,[x,.212,0],s*.098-.016,s*.098+.016,.071,.054,.002,18,nose)
    g.beam(steel,[x-.09,.157,s*.181],[x-.069,.414,s*.218],.031,.022,.003)
  }
}

/** Compact vertical recovery capstan. p is the centre of its mounting
 * pads. Access holes, winding drum ribs, brake wheel and dog are exposed. */
export function capstan(a:Yard,p:V) {
  const {m,g,fine}=a,n=fine?30:9
  const q=(x:number,y:number,z:number):V=>[p[0]+x,p[1]+y,p[2]+z]
  g.turn(m.frame,p,[[0,0],[0,.211],[.038,.211],[.038,.171],[.086,.152],[.199,.136],
    [.258,.132],[.292,.158],[.347,.182],[.385,.18],[.385,0]],n,top)
  g.band(cast,p,.093,.122,.187,.118,.004,n,top)
  g.band(steel,p,.326,.362,.19,.147,.003,n,top)
  g.band(dark,p,.379,.405,.159,.036,.004,n,top)
  g.turn(m.trim,p,[[.376,.116],[.41,.12],[.429,.107],[.433,.062],[.449,.048],[.46,0]],n,top)
  if(!fine)return
  for(let j=0;j<10;j++) {
    const frame=clock(top,tau*j/10)
    screw(a,at(p,frame,.19,0,.0379),frame,.02)
    const f=clock(frame,.16)
    g.beam(cast,at(p,f,.143,0,.111),at(p,f,.15,.044,.326),.026,.019,.0025)
    rivet(a,at(p,f,.1,0,.4285),f,.0068)
  }
  for(let j=0;j<3;j++)
    g.turn(j?core:iron,p,[[.14+.036*j,.146],[.152+.036*j,.163],[.169+.036*j,.164],[.179+.036*j,.145]],26,top)
  g.band(gun,p,.445,.46,.048,0,.004,12,top)
  g.pipe(steel,q(0,.455,0),q(0,.507,0),.022,14)
  g.band(oxide,p,.492,.521,.139,.118,.006,24,top)
  for(let i=0;i<3;i++){
    const frame=clock(top,tau*i/3)
    g.pipe(oxide,q(0,.505,0),at(p,frame,.123,0,.506),.009,9)
  }
  screw(a,q(0,.506,0),top,.026)
  g.box(shade,q(.147,.087,.079),[.093,.129,.119],.009)
  g.pipe(steel,q(.112,.113,.086),q(.214,.113,.086),.023,14)
  g.beam(cast,q(.209,.113,.086),q(.22,.353,.182),.026,.018,.002)
  g.pipe(charcoal,q(.219,.322,.168),q(.221,.399,.202),.022,14)
}

export function tractionLine(a:Yard) {
  const {g,m,fine}=a
  haulRope(a,[-2.158,.317,0],ax,4.316,.037)
  for(const s of pair) {
    const x=s*1.864
    hawse(a,x)
    // Spring-applied tow grip. The winding passes through a friction
    // lining beneath two cheeks, retained by a fail-closed dog.
    const grip:V=[s*.461,.317,0]
    g.band(charcoal,grip,-.171,.171,.056,.03,.004,fine?20:8)
    g.band(cast,grip,-.145,.145,.067,.047,.004,fine?20:8)
    g.box(gun,[s*.461,.391,0],[.38,.062,.263],fine?.011:0)
    if(fine)for(const d of pair) {
      const p:V=[s*.461,.318,d*.089]
      g.box(steel,p,[.271,.128,.059],.008)
      for(const u of pair) {
        g.pipe(iron,[s*.461+.094*u,.216,d*.088],[s*.461+.094*u,.407,d*.088],.019,12)
        g.band(m.trim,[s*.461+.094*u,.225,d*.088],-.008,.023,.028,.014,.001,6,top)
      }
    }
    g.beam(m.frame,[x,.416,-.811],[x,.416,.811],.061,.201,fine?.007:0)
    if(!fine)continue
    const p:V=[s*1.99,.391,0]
    die(a,steel,p,side(s),rect(.575,.056),.09,.006,2)
    for(const k of pair) {
      screw(a,at(p,side(s),.237*k,0),side(s),.023)
      fretting(a,at(p,side(s),.153*k,.012),side(s),.114,.004,6,320+k)
    }
  }
}
