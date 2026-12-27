import { metal } from '../../port/metalwork'
import { add, unit, type V, type Coating } from '../../vessel/geometry'
import { type Outline, bronze, ink, iron, signs, soot, tarmac, weathered } from './outline.ts'

export type GardenProfile='tree'|'shade'|'garden'|'trellis'|'nursery'

const bark=metal.grit(0x493a30),deep=metal.grit(0x24382b)
const ends=metal.grit(0x566040),scale=metal.grit(0x505f63),rush=metal.grit(0x756b42)

// Clustering the leaf masses is cheaper than distant leaf cards. Smooth
// across lobes, leave a separate contour at each branch tip. Axial
// asymmetry and the tilt of each layer survive below a metre on screen.
function crown(a:Outline,m:Coating,c:V,width:number,height:number,depth:number,seed:number) {
  const {g}=a
  const N=7,axis:V=[width,height,depth]
  type Sample = {p:V,n:V}
  const point=(x:number,y:number,z:number):Sample=>{
    const q:V=[x*width,y*height,z*depth]
    return {p:add(c,q),n:unit([x/axis[0],y/axis[1],z/axis[2]])}
  }
  const tip=point(.391*Math.cos(seed*1.58),.943,.197),root=point(-.277,-.843,-.103)
  const ring=(i:number,s:number)=>{
    const theta=2*Math.PI*i/N+.552*seed+s*.086
    const h=.415*s+.182*Math.sin(i*4+seed)
    const rad=.773+.183*Math.cos(3*theta+seed*1.7+s)
    return point(.055*s+rad*Math.cos(theta),h,rad*Math.sin(theta))
  }
  const triangle=(u:Sample,v:Sample,w:Sample) => {
    g.face([u.p,v.p,w.p],m,add(u.n,add(v.n,w.n)),[u.n,v.n,w.n])
  }
  const bottom=Array.from({length:N},(_,i)=>ring(i,-1))
  const top=Array.from({length:N},(_,i)=>ring(i,1))
  for(let i=0;i<N;i++) {
    const j=(i+1)%N
    triangle(root,bottom[i],bottom[j])
    triangle(top[i],tip,top[j])
    if(i%2===0&&height>.128) {
      // Project a drooping lobe out from the wet side. Distinct canopy
      // edges survive distant compression without resorting to alpha cards.
      const t=(i+.5)*2*Math.PI/N+.552*seed
      const upper=top[i],lower=bottom[i]
      const extent=(a.ice?.96:1.175)+.143*Math.sin(seed*9.5+i)
      const y=(a.dust?.277:a.ice?-.617:-.324)+.251*Math.cos(i+seed)
      const outer=point(Math.cos(t)*extent,y,Math.sin(t)*extent)
      triangle(upper,outer,top[j])
      triangle(lower,bottom[j],outer)
      triangle(upper,lower,outer)
      triangle(bottom[j],top[j],outer)
    }else {
      triangle(bottom[i],top[i],top[j])
      triangle(bottom[i],top[j],bottom[j])
    }
  }
}

function tree(a:Outline,shade:boolean) {
  const {g,bar,deck,pier,ice,dust,wood}=a
  const x=shade?-.167:0
  pier(tarmac,x,0,-.034,shade?.56:.937,.118,.831,.097,shade?.482:.831,.727)
  const lean=dust?.083:ice?-.052:.023
  const root:V=[x,.086,-.063],main:V=[x+lean,.563,-.041]
  g.pipe(bark,root,main,ice?.059:.049,8,.023)
  if(shade){
    bar(ink,.277,.049,.024,.313,.098,.618)
    deck(wood,.251,.119,.067,.429,.054,.719,-.009)
    bar(iron,.27,.169,-.21,.398,.123,.068)
  }
  bar(soot,x,.117,-.034,shade?.381:.742,.039,.568)
  bar(a.p.frame,x,.069,.358,shade?.292:.496,.055,.061)
  const base=dust?.703:ice?.387:.494
  const reach=shade?.168:.258
  for(let i=0;i<6;i++) {
    const t=i*2.4+.74
    const center:V=[x+lean*.58+reach*Math.sin(t)*(1-i*.089),base+i*(dust?.031:ice?.084:.072),.171*Math.cos(t)]
    const colour=dust?(i%3?rush:ends):ice?(i%3?scale:deep):i%2?deep:ends
    // Only the terminal bough needs full circumference from ground view.
    const start:V=[x+lean*(.69+i*.052),.412+i*.026,-.046]
    a.brace(bark,start,center,.033,.039)
    const h=ice?.216:dust?.129:.174
    const w=ice?.139:dust?.287:.226
    crown(a,colour,center,Math.min(w,(.491-Math.abs(center[0]))*.75),Math.min(1-center[1],h),.246,8+i)
  }
}

function bed(a:Outline,nursery:boolean) {
  const {ice,dust,bar,pier,deck}=a
  const bedHeight=nursery?.261:dust?.405:ice?.468:.341
  pier(tarmac,0,0,-.002,.872,bedHeight,.768,.109,.964,.936)
  bar(soot,0,bedHeight+.003,-.013,.834,.071,.804)
  if(nursery){
    const high=ice?.933:dust?.954:.915
    const post=high-(dust?.029:ice?.043:.015)
    for(const s of signs)bar(iron,s*.41,(post+.183)/2,-.279,.051,post-.183,.122)
    deck(dust?bronze:ice?weathered:a.housing,0,high,-.029,.953,.072,.816,ice?-.14:dust?-.094:.018)
    bar(a.glow,0,high+(ice?-.106:dust?-.079:-.035),-.029,.647,.049,.069)
  }
  // A finer crown on the windward edge, coarser wet reeds at the back.
  for(let i=0;i<6;i++){
    const x=(i%3-1)*.273
    const z=i<3?.149:-.139
    const height=(nursery?.155:ice?.206:.241)*(1+.221*Math.cos(i*5.471))
    const color=ice?(i%2?scale:ends):dust?(i%2?rush:deep):i%3?ends:deep
    crown(a,color,[x,bedHeight+height*.918,z],.165,height,.25,25+i)
  }
  if(!nursery)bar(a.p.frame,-.171,bedHeight*.588,.449,.391,.094,.051)
  if(ice)bar(weathered,.301,bedHeight+.015,-.078,.053,.073,.751)
  else if(dust)bar(bronze,.211,bedHeight-.041,.452,.336,.074,.041)
}

function trellis(a:Outline){
  const {ice,dust,bar,deck,pier}=a
  pier(tarmac,0,0,-.016,.932,.174,.751,.062,.971,.86)
  for(const s of signs)bar(a.p.frame,.404*s,.521,-.299,.063,.893,.133)
  bar(a.housing,0,.568,-.292,.781,.714,.092)
  for(let i=0;i<3;i++){
    const y=.154+i*.252
    const z=.182-i*.136
    deck(i===1?iron:weathered,0,y,z,.836,.118,.498,.018,.869,.16)
    for(const s of signs){
      const x=.204*s+i*.019
      const color=ice?scale:dust?(i===1?rush:deep):i===2?deep:ends
      crown(a,color,[x,y+.159,z],.193,.145,.211,62+7*s+i)
    }
  }
  if(ice)deck(weathered,0,.966,-.075,.92,.044,.772,-.065)
  else if(dust)bar(bronze,0,.953,-.279,.917,.061,.43)
  else bar(iron,0,.933,-.283,.872,.072,.116)
}

export function planting(a:Outline,kind:GardenProfile){
  switch(kind){
    case 'shade':
    case 'tree':return tree(a,kind==='shade')
    case 'nursery':
    case 'garden':return bed(a,kind==='nursery')
    case 'trellis':return trellis(a)
  }
}
