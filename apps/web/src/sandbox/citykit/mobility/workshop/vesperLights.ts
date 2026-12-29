import { type Car, sides, iron, seal, alloy, steel } from '../../../urban/fleet/schedule'
import { type V, type Coating, mul } from '../../../vessel/geometry'
import { coat } from '../../../port/kit'
import { type Lip, press as mill } from '../../../port/metalwork'
import { press } from '../motor/pressingDie'
import { wingGuide } from './vesperEnds'
import { diode, brake } from '../../../motorpool/shop'
import { end } from '../heavy/form'
import { sheet } from '../motor/die'
import { orbit, fog, cast, silver, flint } from './marqueShell'
import { garnet, coal } from './shop'

type Point=[number,number]
const outline:Point[]=[
  [.204,.58],[.265,.516],[.335,.5],[.655,.49],[.718,.496],[.783,.528],
  [.804,.555],[.804,.631],[.771,.656],[.557,.656],[.292,.643],[.204,.618],
]

// Independent liftback unit. The registration and reversing-light
// apertures follow the previous rear tooling without any re-cut.
function tail(b:Car,q:number){
  const {t,mid,fine}=b
  const s=-1,out=end(s)[0]
  const p=(x:number,y:number,z:number):V=>[q*x,y,s*z]
  const hoop=(scale:number,z:number,tuck:number)=>outline.map(([x,y])=>{
    const kick=Math.max(0,x-.576)
    const lip=.013*Math.min(1,Math.max(0,(.675-x)/.319))
    return p(.55+scale*(x-.55),.59+scale*(y-.59)+lip,z-tuck*kick*kick)
  })
  const ring=(a:V[],d:V[],m:Coating,inward=false)=>{
    for(let j=0;j<a.length;j++){
      const k=(j+1)%a.length
      const n:V=[q*(a[k][1]-a[j][1]),q*(a[j][0]-a[k][0]),0]
      sheet(b,m,a[j],a[k],d[k],d[j],inward?mul(n,-1):n)
    }
  }
  const foot=hoop(1.203,2.323,2.42),rim=hoop(1.021,2.438,.079)
  const inner=hoop(.922,2.415,0)
  if(mid){
    const neck=hoop(1.126,2.407,.861)
    const lip=hoop(1.006,2.442,.022)
    const bed=hoop(.947,2.441,0)
    ring(foot,neck,b.ink)
    ring(neck,rim,b.ink)
    ring(rim,lip,cast)
    for(let j=0;j<lip.length;j++){
      const k=(j+1)%lip.length
      sheet(b,j<6?silver:seal,lip[j],lip[k],bed[k],bed[j],out)
    }
    ring(bed,inner,iron,true)
  }else{
    ring(foot,rim,b.ink)
    ring(rim,inner,coal,true)
  }
  t.face(inner,garnet,out)

  // The actual emitting surface is the foremost point, including at
  // the turn signal. The lamp chart is centred exactly on the main guide.
  function cell(x:number,y:number,w:number,h:number,rise:number,amber=false){
    const points=[p(x,y,2.445),p(x+w,y+rise,2.445),p(x+w,y+h+rise,2.445),p(x,y+h,2.445)]
    b.rig.skin(amber?0xff962d:0xff221b,points,out,amber?9:brake)
    const land=points.map(([u,v]):V=>[u,v,s*2.41])
    ring(land,points,garnet)
  }
  cell(.277,.581,.411,.019,.006)
  cell(.711,.581,.054,.026,.002,true)
  cell(.331,.624,.378,.013,.009)
  cell(.412,.553,.276,.012,-.007)
  if(!mid)return
  const count=fine?8:4
  for(let i=0;i<count;i++){
    const x=.311+i*.133/count
    t.beam(iron,p(x,.529,2.411),p(x+.018,.571,2.426),.006,.009)
  }
  if(!fine)return
  for(let i=0;i<7;i++){
    const x=.703+i*.009
    t.beam(garnet,p(x,.553,2.412),p(x+.004,.575,2.435),.004,.006)
  }
  if(b.theme==='ice'){
    // Heated backplate at the lower drain, below the last projector.
    t.beam(alloy,p(.432,.512,2.411),p(.657,.506,2.428),.005,.008)
  }
}

// The sealed rear of each projector enters the pocket behind the smoked
// cover. Both sizes use the same lens, stepped collar and ceramic mount.
function projector(b:Car,s:number,x:number,y:number,width:number,height:number){
  const {fine,t}=b
  const center:V=[s*x,y,2.411]
  const r=height*.417
  const outer:Lip[]=[
    [-.052,width+.012,height+.01,r+.001],
    [.008,width+.01,height+.007,r+.002],
    [.016,width+.004,height+.004,r,cast],
    [.016,width,height,r-.002,fine?alloy:steel],
    [.011,width-.006,height-.006,r-.003,seal],
    [.009,width-.008,height-.008,r-.004,orbit],
  ]
  mill(t,coal,center,outer,fine?4:1,true)
  if(!fine)return
  // Pressure-formed blue lens, with an exposed crescent of the inner
  // reflector below it. Neither trim nor lens is used as an emitter.
  const radius=.31*height
  t.turn(fog,center,[[.008,radius],[.014,radius],[.018,radius*.71],[.019,0]],18,end(1))
  t.turn(steel,center,[[.007,radius+.0025],[.013,radius+.0025],[.014,radius]],18,end(1))
  for(const q of sides){
    const u=x+s*q*(width*.5-.011)
    t.beam(flint,[s*u,y-.006,2.416],[s*u,y+.005,2.424],.003,.004)
  }
}

// The illuminated surface has its own chart. Its folded glass backing
// reaches the pocket, with separate end caps and nickel cut-off edges.
// Keep every scheduled throw sample on the original 2.445 m plane.
function strip(b:Car,s:number,knots:number[][],amber=false){
  const duty=amber?9:diode
  const rows=knots.map(([x,y,h])=>{
    const p=(v:number,z:number):V=>[s*x,y+v,z]
    return [p(-.002,2.364),p(0,2.441),p(0,2.445),p(h,2.445),p(h,2.441),p(h+.003,2.364)]
  })
  // A continuous sector chart. Starting a fresh UV band on every
  // bent segment would darken every join and multiply the LED count.
  const first=knots[0][0],span=knots[knots.length-1][0]-first
  const optic=coat(amber?0xff982d:0xd8ecff),v=-4-2*duty
  for(let j=0;j<rows.length;j++){
    const u=.018+.192*(knots[j][0]-first)/span
    const i=b.t.vertex(rows[j][2],[0,0,1],optic,u,v)
    b.t.vertex(rows[j][3],[0,0,1],optic,u,v-1)
    if(j&&s>0)b.t.idx.push(i-2,i-1,i,i,i-1,i+1)
    if(j&&s<0)b.t.idx.push(i-2,i,i-1,i,i+1,i-1)
  }
  press(b,amber?garnet:cast,rows,s,0,1)
  press(b,amber?garnet:fog,rows,s,1,2)
  press(b,silver,rows,s,3,4)
  press(b,coal,rows,s,4,5)
  for(const j of [0,rows.length-1]){
    const r=rows[j]
    const normal:V=[j?s:-s,0,0]
    b.t.face([r[0],r[1],r[4],r[5]],seal,normal)
    b.t.face([r[1],r[2],r[3],r[4]],seal,normal)
  }
}

function dipped(b:Car,s:number){
  const {t,fine,mid}=b
  strip(b,s,mid?[
    [.254,.584,.009],[.301,.58,.016],[.404,.58,.018],[.607,.585,.018],
    [.676,.588,.017],[.702,.595,.01],
  ]:[[.261,.581,.014],[.689,.588,.018]])
  strip(b,s,[[.714,.584,.019],[.747,.585,.02],[.766,.588,.015]],true)
  if(!mid)return
  wingGuide(b,s)
  projector(b,s,.479,.544,.096,.052)
  projector(b,s,.595,.547,.111,.054)
  const p=(x:number,y:number,z:number):V=>[s*x,y,z]
  // Inboard ribs are shallow, with a deeper set in the outer collector.
  // Their pressure faces catch light individually below the signaller.
  for(const [start,n,dx,lift] of [[.314,fine?6:3,.106,-.009],[.672,fine?5:3,.081,.018]]){
    for(let j=0;j<n;j++){
      const u=j/n,x=start+u*dx,y=.529+u*lift
      const toe=p(x,y,2.397),heel=p(x-.012,y-.003,2.358)
      const top=p(x+.015,.576,2.421),back=p(x+.006,.574,2.357)
      sheet(b,cast,heel,toe,top,back,[s,0,0])
      const a=p(x+.004,y+.001,2.398),c=p(x+.019,.576,2.422)
      sheet(b,steel,toe,top,c,a,[0,0,1])
      if(fine)sheet(b,seal,a,c,back,heel,[-s,0,0])
    }
  }
  if(!fine)return
  // Eyebrow reflector enters both ends of the visor. Both the warm
  // metal undercut and its stepped hood follow the rising return.
  const rows=[[.265,.617,2.38],[.331,.625,2.418],[.5,.633,2.419],
    [.68,.64,2.412],[.77,.642,2.396],[.806,.641,2.338]]
    .map(([x,y,z])=>[p(x,y-.006,z-.077),p(x,y-.003,z),p(x,y+.001,z+.001),p(x,y+.008,z-.071)])
  press(b,seal,rows,s,0,1)
  press(b,alloy,rows,s,1,2)
  press(b,cast,rows,s,2,3)
  if(b.theme==='ice')t.beam(alloy,p(.411,.51,2.36),p(.692,.519,2.419),.005,.009)
}

export function vesperLights(b:Car){
  for(const s of sides){
    dipped(b,s)
    tail(b,s)
  }
}
