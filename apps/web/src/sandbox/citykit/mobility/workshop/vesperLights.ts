import { type Car, sides, iron, seal, alloy, steel } from '../../../urban/fleet/schedule'
import { type V, type Coating, mul } from '../../../vessel/geometry'
import { diode, brake } from '../../../motorpool/shop'
import { end } from '../heavy/form'
import { sheet } from '../motor/die'
import { orbit, fog, cast, silver } from './marqueShell'
import { garnet, coal } from './shop'

type Point=[number,number]
const outline:Point[]=[
  [.204,.58],[.265,.516],[.335,.5],[.655,.49],[.718,.496],[.783,.528],
  [.804,.555],[.804,.631],[.771,.656],[.557,.656],[.292,.643],[.204,.618],
]

// The dark trough is a single deep draw behind the front guide. Its
// outer flange rolls into the wing, tapering to a narrow side return.
// The tail guide has the same fastener spacing and rising lower edge.
function recess(b:Car,s:number,q:number){
  const {t,mid,fine}=b
  const rear=s<0,axis=end(s),out=axis[0]
  const p=(x:number,y:number,z:number):V=>[q*x,y,s*z]
  const hoop=(scale:number,z:number,tuck:number)=>outline.map(([x,y])=>{
    const kick=Math.max(0,x-.576)
    const lip=rear?.013*Math.min(1,Math.max(0,(.675-x)/.319)):0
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
  t.face(inner,rear?garnet:orbit,out)

  // The actual emitting surface is the foremost point, including at
  // the turn signal. The lamp chart is centred exactly on the main guide.
  function cell(x:number,y:number,w:number,h:number,rise:number,amber=false){
    const points=[p(x,y,2.445),p(x+w,y+rise,2.445),p(x+w,y+h+rise,2.445),p(x,y+h,2.445)]
    b.rig.skin(amber?0xff962d:rear?0xff221b:0xe0f2ff,points,out,amber?9:rear?brake:diode)
    const land=points.map(([u,v]):V=>[u,v,s*2.41])
    ring(land,points,amber||rear?garnet:fog)
  }
  cell(.277,.581,.411,.019,.006)
  cell(.711,.581,.054,.026,.002,true)
  if(rear){
    cell(.331,.624,.378,.013,.009)
    cell(.412,.553,.276,.012,-.007)
  }else{
    cell(.436,.613,.219,.009,.004)
    const n=fine?16:9
    for(const x of mid?[.493,.568,.643]:[.493,.643]){
      const c=p(x,.545,2.412)
      t.turn(cast,c,[[-.017,.035],[.013,.035],[.02,.031],[.02,.026]],n,axis)
      t.turn(fog,c,[[.02,.026],[.026,.02],[.028,0]],n,axis)
      if(!fine)continue
      t.turn(alloy,c,[[.019,.031],[.022,.029],[.022,.026]],n,axis)
      t.pipe(orbit,p(x,.545,2.436),p(x,.545,2.442),.015,n,.011)
      t.beam(silver,p(x-.009,.551,2.44),p(x+.006,.551,2.442),.003,.003)
    }
  }
  if(!mid)return
  const count=fine?8:4
  for(let i=0;i<count;i++){
    const x=.311+i*.133/count
    t.beam(rear?iron:steel,p(x,.529,2.411),p(x+.018,.571,2.426),.006,.009)
  }
  if(!fine)return
  for(let i=0;i<7;i++){
    const x=.703+i*.009
    t.beam(rear?garnet:iron,p(x,.553,2.412),p(x+.004,.575,2.435),.004,.006)
  }
  if(b.theme==='ice'){
    // Heated backplate at the lower drain, below the last projector.
    t.beam(alloy,p(.432,.512,2.411),p(.657,.506,2.428),.005,.008)
  }
}

export function vesperLights(b:Car){
  for(const s of sides)for(const q of sides)recess(b,s,q)
}
