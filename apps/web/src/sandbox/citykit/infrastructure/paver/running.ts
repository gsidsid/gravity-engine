import { type V, type Axes, X, add, mul } from '../../../vessel/geometry.ts'
import { type Stock, steel, oil, gasket, signs } from '../stock.ts'
import {
  ash, bearing, bolt, carbide, clip, grease, grime, iron, number, oxide, pinhead,
  scuff, side, slip, spot, stamp, tar, tone, zinc,
} from '../precision.ts'

// Link pitches agree at the tangencies. The ground run alone carries the
// full flat area of each shoe, the cheeks wrap around independent pin bosses.
const front=1.042, rear=-1.386, top=.412, xTrack=.993

function belt(a: Stock,s:number) {
  const {g,dust,frost}=a, x=s*xTrack
  const right=side(s), straight=a.fine?19:1,curve=a.fine?9:6
  const station=(z:number,theta:number)=>{
    const n:V=[0,Math.sin(theta),Math.cos(theta)]
    const t:V=[0,-Math.cos(theta),Math.sin(theta)]
    const section: Axes=[n,t,X]
    return {
      section,
      on:(r:number,across=0,advance=0)=>spot([x,top,z],section,advance,across,r),
    }
  }
  const path=[]
  for (let i=0;i<straight;i++)path.push(station(rear+(front-rear)*i/straight,Math.PI/2))
  for (let i=0;i<curve;i++)path.push(station(front,Math.PI*(.5-i/curve)))
  for (let i=0;i<straight;i++)path.push(station(front+(rear-front)*i/straight,-Math.PI/2))
  for (let i=0;i<curve;i++)path.push(station(rear,-Math.PI*(.5+i/curve)))
  // A closed continuous band retains the track returns at distance. Only
  // the ground run needs separate shoes to preserve the two belt seats.
  const outer=a.fine?.347:.395, half=a.fine?.228:.256
  if(!a.fine)for(let i=0;i<8;i++)
    g.box(frost?steel:a.m.tread,[x,.019,rear+(front-rear)*(i+.5)/8],[.536,.038,.285])
  const bedding=dust?tone(iron,grime,.46):frost?zinc:iron
  for(let i=0;i<path.length;i++){
    const p=path[i], q=path[(i+1)%path.length]
    const radial=add(p.section[0],q.section[0])
    g.face([p.on(outer,-half),p.on(outer,half),q.on(outer,half),q.on(outer,-half)],tar,radial)
    g.face([p.on(.309,-half),p.on(.309,half),q.on(.309,half),q.on(.309,-half)],gasket,mul(radial,-1))
    for(const u of signs) {
      const y=half*u
      g.face([p.on(.309,y),p.on(outer,y),q.on(outer,y),q.on(.309,y)],oil,[u,0,0])
    }
    if(!a.fine)continue
    const j=i-straight,k=j-curve-straight
    const seg=j<0?station(rear+(front-rear)*(i+.5)/straight,Math.PI/2):
      j<curve?station(front,Math.PI*(.5-(j+.5)/curve)):
      k<0?station(front+(rear-front)*(j+.5-curve)/straight,-Math.PI/2):
      station(rear,-Math.PI*(.5+(k+.5)/curve))
    const {on,section}=seg
    const material=(i%13===2?scuff:i%8===0?grime:bedding)
    g.box(material,on(.356),[.536,.047,.112],0,[X,section[0],section[1]])
    // The narrow shoulders stay bright where the paving hot mix has rubbed
    // off. Each link's chain pin also registers the adjoining shoe.
    const wear=frost?slip:dust?tone(grime,scuff,.35+(i%6)*.054):tone(tar,scuff,.087+(i%4)*.057)
    stamp(a,wear,on(j>=0&&j<curve||k>=0?.405:.412),section,clip(.097,.468,.015),.041,.005,carbide,grime)
    g.pipe(iron,p.on(.346,s*.197),p.on(.346,s*.279),.029,8)
    pinhead(a,p.on(.346,s*.278),right,.017,i%5?carbide:oxide)
    if (frost||dust) {
      const transverse=frost?.492:.374
      g.box(frost?steel:grime,on(.383,0,.051),[.029,.022,transverse],0,section)
    }
  }
}

function sprocket(a:Stock,s:number,y:number,z:number,r:number,drive:boolean) {
  const {g,m,dust}=a,b=side(s),p:V=[s*(xTrack+.172),y,z], n=r>.25?24:16
  const at=(u:number,v:number,d=0)=>spot(p,b,u*r,v*r,d)
  if(!a.fine){
    const count=r>.25?10:7
    g.band(m.frame,p,-.361,.041,r,0,0,count,b)
    g.turn(m.trim,p,[[.037,r*.61],[.096,r*.55],[.098,0]],count,b)
    return
  }
  g.turn(tone(tar,grime,dust?.49:.186),p,[[-.386,0],[-.386,r*.929],[-.362,r],[.022,r],[.046,r*.912],[.046,.76*r],[.028,.691*r],[.028,0]],n,b)
  g.turn(drive?zinc:m.frame,p,[[.008,.873*r],[.042,.882*r],[.053,.785*r],[.049,.653*r],[.043,.623*r],[.043,0]],n,b)
  // A rolled rim and six service apertures in the drive spider.
  if (drive) {
    for(let j=0;j<8;j++){
      const a0=j*Math.PI/4
      const point=at(.589*Math.cos(a0),.589*Math.sin(a0),.047)
      g.turn(grease,point,[[-.008,.047],[-.002,.046],[.004,.032],[.003,0]],8,b)
      const q=a0+Math.PI/8
      pinhead(a,at(.732*Math.cos(q),.732*Math.sin(q),.052),b,.016)
    }
  }
  const hub=r*.471
  bearing(a,at(0,0,.054),b,hub,drive?m.inlay:zinc,n)
  const count=r>.25?8:4
  for(let j=0;j<count;j++){
    const theta=Math.PI*2*j/count+.19
    pinhead(a,at(.389*Math.cos(theta),.389*Math.sin(theta),.055+.16*hub),b,.076*hub)
  }
  if(drive){
    g.turn(oil,p,[[.061,r*.374],[.129,r*.351],[.138,r*.326],[.138,0]],16,b)
    bearing(a,at(0,0,.139),b,r*.28,m.trim,12)
    for(let j=0;j<5;j++){
      const u=.63+j*Math.PI*.4
      bolt(a,at(.306*Math.sin(u),.306*Math.cos(u),.137),b,.012,scuff)
    }
  }
}

/** Individual idler arms, upper return wheels, shock rods and the removable
 * service dress plate. The speed pickup follows the aft reduction gearbox. */
export function undercarriage(a: Stock,s:number) {
  const {g,m}=a, b=side(s),x=s*xTrack
  belt(a,s)
  g.box(oil,[x,.433,-.181],[.364,.43,2.452],a.fine?.06:0)
  sprocket(a,s,top,rear,.321,true)
  sprocket(a,s,top,front,.321,false)
  for (let j=0;j<4;j++){
    const z=-.819+j*.431
    sprocket(a,s,.302,z,.202,false)
    g.beam(m.inlay,[x+s*.192,.529,z-.143],[x+s*.192,.31,z],.077,.098,a.fine?.01:0)
  }
  if(!a.fine){
    g.box(m.frame,[s*1.201,.511,-.184],[.134,.176,1.788])
    for(const z of [-.922,.485])g.box(iron,[s*.693,.488,z],[.424,.183,.322])
    g.box(m.inlay,[s*.666,.609,.764],[.102,.342,1.117])
    return
  }
  for (const z of [-.737,.347]) {
    const q: V=[x+s*.141,.633,z]
    g.band(gasket,q,-.218,.092,.094,0,.007,14,b)
    bearing(a,spot(q,b,0,0,.09),b,.061,scuff,12)
  }
  const web:V=[s*1.263,.512,-.184]
  stamp(a,m.frame,web,b,clip(1.789,.168,[.054,.078,.044,.049]),.129,.009)
  stamp(a,tone(m.panel,iron,.294),spot(web,b,0,.011,.015),b,clip(1.53,.106,.021),.029,.005,scuff)
  number(a,s<0?'L1':'R1',spot(web,b,.649,.011,.015),b,.057,ash)
  for(let j=0;j<4;j++){
    const u=-.611+j*.33
    stamp(a,oil,spot(web,b,u,.009,.018),b,clip(.253,.069,.026),.013,.003)
    for (const r of signs)pinhead(a,spot(web,b,u+r*.09,.009,.019),b,.012)
  }
  // Crossmembers meet the central belly instead of ending at the visible
  // drive faces. A notched upper plate leaves space for the return links.
  for(const z of [-.922,.485])
    g.box(iron,[s*.693,.488,z],[.424,.183,.322],.013)
  // The forward end folds down under the feed trough. Its side cheek
  // doubles as the chain comb rather than a blind block in the hopper.
  const cheek:V=[s*.718,0,0]
  stamp(a,m.inlay,cheek,b,[[-1.532,.422],[-1.532,.923],[.409,.914],[1.331,.684],
    [1.332,.429]].map(([z,y])=>[-s*z,y]),.091,.017)
  g.beam(carbide,[s*.64,.943,.407],[s*.64,.69,1.298],.035,.081,.009)
  for(let j=0;j<4;j++)pinhead(a,[s*.628,.828-.037*j,.647+.127*j],side(-s),.014)
}
