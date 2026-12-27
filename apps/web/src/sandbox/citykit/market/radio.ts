// Analogue field-test modules. Coax runs start and end in actual sockets,
// and each instrument occupies a separate sled in the rack.
import { type V, type Coating, X, Z, tau, along, mul, add } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, sides, tin, coal, milk, forward, upright, steel } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, bezel, brass, buff, caution, iron, label, nickel, plate, scuffs, vent } from './fabrication.ts'
import { strand, cubic } from './tailor.ts'
import { letters } from './signs.ts'

const phosphor=metal.optic(0x72bd9f),graticule=metal.enamel(0x394d45)
const enamel=metal.enamel(0x864430),instrument=metal.enamel(0x596460)
const knobs=metal.carbon(0x272b29),fleece=metal.grit(0x737273)

export function encoder(b:Bench,c:V,r:number,t:number,hue:Coating=knobs){
  const {g,n,fine}=b
  g.band(nickel,c,-.005,.25*r,1.06*r,0,.003,n,forward)
  g.turn(hue,c,[[.19*r,.884*r],[.682*r,.884*r],[.817*r,.747*r],[.817*r,0]],n,forward)
  const sin=Math.sin(t),cos=Math.cos(t)
  const tab=(v:number):V=>[c[0]+sin*v*r,c[1]+cos*v*r,c[2]+.819*r]
  g.beam(buff,tab(.111),tab(.709),r*.081,r*.071)
  if(fine&&r>.039){
    for(let i=-5;i<=5;i++){
      const a=i*.47
      const p=(d:number):V=>[c[0]+r*d*Math.sin(a),c[1]+r*d*Math.cos(a),c[2]+r*.254]
      g.beam(i===5?caution:ash,p(.856),p(1.021),.0038,.0057)
    }
  }
}

// Shallow phosphor tube with a real stepped steel bezel, graphite gasket,
// split traces, zero marker and independent trim wheels.
export function scope(b:Bench,[x,y,z]:V,w:number,h:number,legend:string){
  const {g,fine,m}=b
  const panel=aged(instrument,.795)
  plate(b,[x,y,z],w,h,.137,panel,.042)
  const cx=x-w*.111,cy=y+h*.04,sw=w*.644,sh=h*.703
  g.box(m.glass,[cx,cy,z+.072],[sw,sh,.035],.017)
  bezel(b,[cx,cy,z+.068],sw+.052,sh+.052,.042,iron,.037)
  if(fine){
    const rw=sw*.426,rh=sh*.381
    for(let j=-4;j<=4;j++)g.box(graticule,[cx+rw*j/4,cy,z+.0897],[.0026,rh*2,.0016])
    for(let j=-2;j<=2;j++)g.box(graticule,[cx,cy+rh*j/2,z+.09],[rw*2,.0026,.0021])
    boltSet(b,[x,y,z+.068],w-.068,h-.068,.018)
  }
  for(let j=0;j<2;j++){
    const trace=Array.from({length:fine?61:18},(_,i):V=>{
      const t=i/(fine?60:17)
      const peak=Math.exp(-(((t-.582)/.093)**2))
      const sample=j===0?.422+.178*Math.sin(t*21.91)+.421*peak:-.469+.171*Math.sin(t*16.7-.186)+.027*Math.sin(t*121.7)
      return [cx+(t-.5)*sw*.833,cy+sh*.331*sample,z+.091]
    })
    strand(b,j?phosphor:m.glow,trace,.0027,5)
  }
  const dial=x+w*.366
  encoder(b,[dial,y+h*.129,z+.068],.071,.844)
  for(const s of sides)encoder(b,[dial+.048*s,y-h*.193,z+.068],.033,s*.952,s===1?enamel:knobs)
  g.box(m.signal,[dial-.048,y+h*.357,z+.067],[.034,.019,.014])
  if(fine){
    label(b,[cx-w*.174,y-h*.389,z+.068],w*.287,.039,legend,buff,coal)
    label(b,[dial+.02,y+h*.359,z+.068],.089,.036,'ON',ash,buff)
  }
}

export function jack(b:Bench,c:V,r:number,tint:Coating){
  const {g,n}=b
  g.band(steel,c,-.003,r*.331,r,0,0,8,forward)
  g.band(coal,c,r*.28,r*.48,r*.872,0,0,n,forward)
  g.band(tint,c,r*.431,r*.651,r*.721,r*.401,0,n,forward)
}
const sheath=metal.cord(0x9a492f),rubber=metal.cord(0x23272c)
export function rack(b:Bench,x:number,y:number,z:number){
  const {g,m,fine}=b
  const rear=z-.577
  g.box(blueing,[x,y+1.114,rear],[1.12,2.229,.119],.028)
  for(const s of sides){
    g.box(iron,[x+s*.549,y+1.132,z-.258],[.103,2.284,.631],.023)
    g.box(nickel,[x+s*.546,y+1.139,z+.049],[.069,2.237,.052],.011)
    g.box(steel,[x+s*.516,y+.083,z-.191],[.147,.167,.482],.024)
    if(fine){
      for(let j=0;j<18;j++){
        const v=y+.201+j*.113
        if(j%3)g.box(coal,[x+s*.549,v,z+.074],[.024,.031,.009])
        else bolt(b,[x+s*.55,v,z+.075],.026)
      }
    }
  }
  const positions=[.049,.574,1.121,1.612,2.166]
  for(let j=0;j<positions.length;j++){
    const v=y+positions[j]
    g.box(m.frame,[x,v,z-.253],[1.051,.059,.617],.011)
    if(j===positions.length-1)continue
    const height=positions[j+1]-positions[j]-.074
    g.box(j%2?m.inlay:blueing,[x,v+height*.5+.037,z-.238],[1.019,height,.548],.028)
  }
  vent(b,[x,y+.32,z+.033],.786,.284,nickel,7)
  g.box(m.accent,[x,y+.514,z+.038],[.482,.032,.019])
  scope(b,[x,y+1.887,z+.017],.994,.456,'SWEEP')
  // Four pairs of jack sockets, two live patch leads. The rightmost channel
  // is routed out across the adjacent bench through a screw-lock plug.
  plate(b,[x,y+1.366,z+.029],.982,.427,.072,aged(iron,1.04),.039)
  for(let j=0;j<5;j++){
    const u=x+(j-2)*.179
    jack(b,[u,y+1.433,z+.065],.043,j%2?milk:caution)
    jack(b,[u,y+1.302,z+.065],.043,j%2?enamel:m.signal)
    if(fine)label(b,[u,y+1.211,z+.065],.093,.035,'0'+(j+1),ash,buff)
  }
  for(const s of sides){
    const a:V=[x+(s<0?-.358:0),y+1.433,z+.07],c:V=[a[0]+.179,y+1.302,z+.07]
    const lead=cubic(a,[a[0],a[1]-.131,z+.429],[c[0],c[1]-.422,z+.298],c,fine?20:8)
    strand(b,s===1?sheath:rubber,lead,.012,8)
    for(const e of [a,c])g.pipe(tin,e,add(e,[0,0,.062]),.021,8)
  }
  const tap:V=[x+.358,y+1.433,z+.064]
  g.pipe(brass,tap,add(tap,[0,0,.096]),.029,10)
  // On the pulled-out service tray the coolant valves and vacuum indicator
  // stay accessible behind a depth-protected latch.
  plate(b,[x,y+.832,z+.064],.986,.436,.098,m.panel,.026)
  for(const s of sides){
    encoder(b,[x+s*.321,y+.833,z+.112],.122,s*.561)
    if(fine)boltSet(b,[x+s*.312,y+.844,z+.113],.279,.354,.018)
  }
  g.box(coal,[x,y+.84,z+.114],[.269,.327,.026],.011)
  g.box(m.glass,[x,y+.871,z+.126],[.219,.197,.018],.007)
  letters(b,'12',[x,y+.883,z+.137],.107,m.signal)
  if(fine){
    label(b,[x,y+.729,z+.126],.207,.049,'LOAD',buff,ash)
    scuffs(b,[x-.406,y+.582,z+.0555],X,Z,.684,.011,53,iron,12)
  }
  return add(tap,[0,0,.071])
}

// Reflector elevation is set by a triangulated screw jack and stops. The
// illuminated aperture points up over the eaves, away from the next shop.
export function dish(b:Bench,[x,y,z]:V,r:number){
  const {g,m,fine,n}=b
  g.band(iron,[x,y,z],-.083,.061,r*.49,0,.022,n,upright)
  g.band(nickel,[x,y,z],.047,.143,r*.384,0,.014,n,upright)
  const pivot:V=[x,y+.343,z]
  for(const s of sides){
    const u=x+s*r*.183
    g.beam(m.frame,[u,y+.118,z+.079],[u,pivot[1],z],.071,.049,.009)
    g.beam(steel,[u,y+.105,z-.086],[u,pivot[1],z],.046,.039)
  }
  g.pipe(m.inlay,[x-r*.418,pivot[1],z],[x+r*.418,pivot[1],z],.063,n)
  const dir:V=[-.366,.796,.483],frame=along(pivot,add(pivot,dir))
  const p=(h:number,u=0,v=0)=>add(pivot,add(mul(frame[0],h),add(mul(frame[1],u),mul(frame[2],v))))
  g.turn(ash,pivot,[[-.021,.088],[.161,.159],[.184,0]],n,frame)
  const diameter=fine?32:16
  const curve=Array.from({length:fine?7:4},(_,j):[number,number]=>{
    const t=j/(fine?6:3)
    return [.129+t*t*r*.31,r*t]
  })
  g.turn(m.panel,pivot,curve,diameter,frame)
  g.turn(fleece,pivot,curve.map(([h,q]):[number,number]=>[h+.014,q]).reverse(),diameter,frame)
  g.band(tin,pivot,.125+r*.31,.146+r*.31,r+.009,r-.018,.004,diameter,frame)
  g.band(brass,pivot,.459,.571,.047,0,.009,n,frame)
  g.band(coal,pivot,.527,.622,.022,0,.006,10,frame)
  for(let j=0;j<3;j++){
    const a=tau*j/3
    g.pipe(steel,p(.134+r*.31,r*.984*Math.cos(a),r*.984*Math.sin(a)),p(.504),.011,9)
  }
  if(fine){
    const wire=cubic(p(.539),p(.498,r*.644,-r*.362),p(.327,r*.892,-r*.631),p(.121,r*.868,-r*.593),18)
    strand(b,coal,wire,.006,6)
    strand(b,coal,cubic(p(.121,r*.868,-r*.593),[x+.194,y+.237,z+.09],[x-.052,y+.057,z+.21],[x-.193,y-.016,z+.117],14),.009,7)
  }
}

export function reel(b:Bench,x:number,y:number,z:number,r:number,wire:Coating){
  const {g,n,fine}=b
  const c:V=[x,y,z]
  g.band(iron,c,-.113,.112,.073,0,.009,n,forward)
  g.band(wire,c,-.064,.067,r*.841,0,.018,n*2,forward)
  for(const s of sides){
    g.band(nickel,c,s*.078-.014,s*.078+.014,r,.746*r,.007,n,forward)
    for(let j=0;j<5;j++){
      const a=tau*j/5
      const axis:V=[Math.cos(a),Math.sin(a),0], hub:V=[x,y,z+.077*s]
      g.beam(nickel,add(hub,mul(axis,.058)),add(hub,mul(axis,.817*r)),.024,.018)
    }
  }
  if(fine){
    for(let j=-3;j<=3;j++)g.band(aged(wire,.872+.071*(j%2)),c,j*.016-.005,j*.016+.005,r*.875,r*.771,.002,n,forward)
    bolt(b,[x,y,z+.112],.038)
  }
}
