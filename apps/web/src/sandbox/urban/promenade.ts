// Each lease includes the ground between the door and the road. A row
// behind it enters through a passage on its predecessor's left. Walks
// meet at the same surveyed elevation, even on a mountainside.
import type { PortTheme } from '../berths/reserve'
import { seating } from '../districts/furniture'
import { random } from '../land/field'
import { type Pose, type Yard } from '../port/fabrication'
import { type Works, up } from '../port/kit'
import { metal, formedTube } from '../port/metalwork'
import type { UrbanLot } from '../simulation/sites'
import { planter } from '../streetscape/promenade/edging'
import { aloe, mulch } from '../streetscape/promenade/yucca'
import { type Coating, type V, Y } from '../vessel/geometry'

const paving = metal.grit(0x99958a)
const retaining = metal.grit(0x656661)
const kerb = metal.grit(0xb9b7ac)
const bollard = metal.satin(0x4b5555)
const surfacing = metal.grit(0x535555)
const h=.18
const step=3.8
const verge=2.91

// The top of the substructure is open in the drawing. The only finished
// surface here is the tread, to avoid a second face under a threshold.
function shoe(g:Works,u:number,v:number,through:boolean,short:boolean) {
  const t=g.g
  const l=-u-(through?verge:.65), r=u+.65
  const a=-v, b=v+(short?step:5.5)
  const rim:V[]=[[l,0,a],[r,0,a],[r,0,b-.69],[r-.69,0,b],[l+.69,0,b],[l,0,b-.69]]
  for(let i=0;i<rim.length;i++){
    const p=rim[i],q=rim[(i+1)%rim.length]
    const n:V=[q[2]-p[2],0,p[0]-q[0]]
    const row=(y:number):V[]=>[[p[0],y,p[2]],[q[0],y,q[2]]]
    t.face([...row(-1),...row(0).reverse()],retaining,n)
  }
}

function plate(g:Works,u:number,v:number,through:boolean,short:boolean,freight:boolean,detail:boolean){
  const t=g.g
  const left=-u-(through?verge:.65),right=u+.65,b=v+(short?step:5.5)
  const surface=freight?surfacing:paving
  const rim:V[]=[[left,0,-v],[right,0,-v],[right,0,b-.69],[right-.69,0,b],[left+.69,0,b],[left,0,b-.69]]
  t.face(rim,surface,Y)
  for(let i=0;i<rim.length;i++){
    const [x,,z]=rim[i],[end,,w]=rim[(i+1)%rim.length]
    const n:V=[w-z,0,x-end]
    t.face([[x,-h,z],[end,-h,w],[end,0,w],[x,0,z]],kerb,n)
  }
  // A line of low shielded lights, two in each wider loading approach.
  const edge=freight?5.56:3.46
  for(const s of [-1,1]){
    const x=edge*s
    t.pipe(bollard,[x,0,b-.52],[x,.82,b-.52],.102,detail?16:5,.081)
    if(!detail)continue
    t.turn(bollard,[x,0,b-.52],[[.003,.158],[.047,.158],[.08,.125],[.12,.1]],16,up)
    t.pipe(metal.optic(0xffefcd),[x,.817,b-.52],[x,.873,b-.52],.081,16)
    t.pipe(metal.carbon(),[x,.873,b-.52],[x,.907,b-.52],.095,16,.079)
    const span=(u-edge-1.2)/2
    if(span>.2){
      t.box(metal.grit(0xc2c1b4),[s*(edge+.76+span),.062,b-.223],[span*2,.142,.293],.035)
      t.box(metal.carbon(0x303438),[s*(edge+.76+span),.046,b-.069],[span*2-.12,.035,.021])
      if(freight)for(let j=0;j<4;j++) {
        const a=s*(edge+1.08+j*.423)
        g.beam(0xd99548,[a,.103,b-.065],[a+s*.084,.032,b-.065],.052,.009)
      }
    }
  }
  if(!detail||!through)return
  const x=left+.186
  const rail:V[]=[[x,.147,-v+.44],[x,1.029,-v+.44],[x,1.029,b-1.11],[x,.147,b-1.11]]
  formedTube(t,bollard,rail,.041,.148,10)
  for(let i=-v+.44;i<b-1.17;i+=2.46){
    t.pipe(metal.satin(),[x,.006,i],[x,1.022,i],.033,10)
    t.box(bollard,[x,.024,i],[.185,.055,.113],.019)
  }
}

function pocket(g:Works,theme:PortTheme,fine:boolean){
  const t=g.g
  if(!fine){
    // Read as an anchored retaining seat and windbreak at distance.
    t.loft(kerb,[[0,2.64,.56,.18],[.69,2.68,.59,.22]],[0,0,-.72],up)
    t.box(bollard,[0,.53,.57],[3.48,.148,.616])
    t.box(bollard,[0,.902,.326],[3.48,.675,.127])
    for(const x of [-1.28,1.28])t.box(retaining,[x,.245,.6],[.32,.49,.47])
    return
  }
  seating(t,0,.56,false)
  if(theme==='ice'){
    // Salt-resistant laminated wind screen behind the seating.
    const body=metal.satin(0x555c61)
    t.loft(kerb,[[0,2.64,.366,.18],[.31,2.64,.366,.18],[.41,2.56,.28,.146]],[0,0,-.87],up)
    for (const x of [-2.34,0,2.34]){
      t.box(body,[x,1.36,-.87],[.086,2.08,.22],.029)
      t.box(metal.satin(),[x,.448,-.87],[.217,.096,.326],.025)
    }
    for(const x of [-1.17,1.17]){
      t.box(metal.glass(0x506068),[x,1.398,-.87],[2.264,1.862,.046],.02)
      t.box(metal.enamel(0xe7b254),[x,1.457,-.841],[2.246,.073,.014])
    }
  }else{
    planter(t,[0,0,-.787],2.654,.53,.642)
    const rng=random(84854)
    mulch(t,[0,.59,-.787],2.4,.336,18,rng)
    for(const [i,x] of [-1.846,-1.093,-.242,.592,1.219,1.93].entries()){
      if(theme==='badlands')aloe(t,[x,.59,-.787],.34+rng()*.21,rng,true)
      else {
        // Tufts of wind-pruned ornamental grass. The fold catches low sun.
        for(let j=0;j<39;j++){
          const dir=rng()*Math.PI*2, r=.18+rng()*.33
          const a=x+Math.sin(dir)*.16,b=-.787+Math.cos(dir)*.131
          const top=.78+rng()*.51
          const color=metal.grit([0x657443,0x8d9758,0xb5a575,0x516447][(i+j)%4])
          const dx=Math.cos(dir)*.033,dz=-Math.sin(dir)*.033
          const tip:V=[a+r*Math.sin(dir),top,b+r*Math.cos(dir)]
          const mid:V=[a+.28*r*Math.sin(dir),.67*top+.26,b+.28*r*Math.cos(dir)]
          const foot:V=[a,.568,b]
          for(const s of [-1,1]){
            const out:V=[mid[0]+s*dx,mid[1]-.026,mid[2]+s*dz]
            t.face([foot,mid,out],color,Y)
            t.face([mid,tip,out],color,Y)
          }
        }
      }
    }
  }
}

type Slot = {lot:UrbanLot; parent?:UrbanLot; station:boolean}

// Unique transitions are batched by intersection, not put in an instance
// library. Both corners at the road take its crossfall. At the door the
// tread is level. Top triangles and vertical returns share exact edges.
function crossing(g:Works, origin:V, {lot,parent,station}:Slot) {
  const [x,z,u,v,y,,c,s,family,,embed,walk,road,grade]=lot
  const point=(a:number,b:number,l:number):V=>[x-origin[0]+a*c+b*s,l-origin[1],z-origin[2]+b*c-a*s]
  const freight=family===3||family===4
  const lip=parent?step:5.5
  const half=parent?1.07:freight?5.08:2.88
  const end=parent?-parent[2]-verge*.5:0
  const start=parent?Math.max(-u+2,end):0
  const run=walk-lip
  if(run<.1)return
  const edgeY=road+(parent||station?0:.065)
  const steps=!freight && y-edgeY>.145*run ? Math.ceil((y-edgeY)/.176):1
  const deck=freight?surfacing:paving
  const floor=Math.min(y-embed,road-1.4)
  const line=(f:number,d:number,level:number,bias:number)=>point(start+(end-start)*f+d,v+lip+run*f,level+bias*d)
  const style=(a:V,b:V,m:Coating,n:V)=>{
    const p:V=[a[0],floor-origin[1],a[2]],q:V=[b[0],floor-origin[1],b[2]]
    g.g.face([a,b,q,p],m,n)
  }
  const plus:V=[c,0,-s],minus:V=[-c,0,s],front:V=[s,0,c]
  for(let i=0;i<steps;i++){
    const a=i/steps,b=(i+1)/steps
    const p=steps===1?y:y+(edgeY-y)*a
    const q=steps===1?edgeY:p
    const aa=line(a,-half,p,0), ab=line(a,half,p,0)
    const slope=steps===1?grade:0
    const ba=line(b,-half,q,slope),bb=line(b,half,q,slope)
    g.g.face([aa,ab,ba],deck,Y)
    g.g.face([ba,ab,bb],deck,Y)
    style(aa,ba,retaining,minus)
    style(ab,bb,retaining,plus)
    if(steps>1) {
      const down=(d:number)=>line(b,d,y+(edgeY-y)*b,b===1?grade:0)
      g.g.face([ba,bb,down(half),down(-half)],kerb,front)
    }
    if(i===steps-1&&!parent)style(line(1,-half,edgeY,grade),line(1,half,edgeY,grade),retaining,front)
  }
  if(steps>1||embed>6.6){
    for(const d of [-half+.095,half-.095]){
      const top=(f:number,extra:number)=>line(f,d,y+(edgeY-y)*f+extra,grade*f)
      const posts=Math.ceil(run/2.24)
      for(let i=0;i<=posts;i++){
        const f=.023+.954*i/posts
        g.fitting(bollard,top(f,-.081),top(f,1.038),.068,.068)
      }
      for(const rise of [.51,1.044])g.fitting(bollard,top(.023,rise),top(.977,rise),.069,.076)
    }
  }
}

export function* approaches(yard:Yard,lots:UrbanLot[],links:[number,number][],theme:PortTheme,stationStart:number){
 const parents=new Map(links)
 const spine=new Set(links.map(pair=>pair[1]))
 const grouped=new Map<string,{origin:V,places:Slot[]}>()
 for(const [i,lot] of lots.entries()){
   const [x,z,u,v,y,,c,s,family,,embed]=lot
   const turn=Math.atan2(s,c)*2/Math.PI
   const through=spine.has(i), short=parents.has(i)
   const freight=family===3||family===4
   const key=[u,v,Number(through),Number(short)].join('/')
   const name='Promenade • '+key+(freight?' freight':' civic')
   yard.order('Revetment • '+key,g=>shoe(g,u,v,through,short),[x,y-h,z,turn,1,Math.max(1,embed-h),1])
   const base=(g:Works,detail:boolean)=>plate(g,u,v,through,short,freight,detail)
   yard.order(name,g=>base(g,false),[x,y,z,turn])
   yard.detail(name,g=>base(g,true),66)
   if(!freight&&(!short||u>=18)&&((family===1||family===2||family===7)||i%4===0)){
     const side=u-5.41
     const out=v+(short?1.801:2.579)
     const pose:Pose=[x+side*c+out*s,y,z-side*s+out*c,turn]
     const id='Promenade • waiting gardens'
     yard.order(id,g=>pocket(g,theme,false),pose)
     yard.detail(id,g=>pocket(g,theme,true),42)
   }
   const a=Math.floor(x/1300),b=Math.floor(z/1300),bin=a+'/'+b
   let cluster=grouped.get(bin)
   if(!cluster){cluster={origin:[(a+.5)*1300,0,(b+.5)*1300],places:[]}; grouped.set(bin,cluster)}
   cluster.places.push({lot,parent:short?lots[parents.get(i)!]:undefined,station:i>=stationStart})
   if((i&255)===255)yield
 }
 for(const [key,{origin,places}] of grouped)yard.order('Footways • '+key,g=>{
   for(const place of places)crossing(g,origin,place)
 },[...origin,0])
}
