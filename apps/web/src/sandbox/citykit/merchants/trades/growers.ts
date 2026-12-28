import { metal, formedTube } from '../../../port/metalwork'
import { type V, add, mul, sub } from '../../../vessel/geometry'
import { type Rig, bench, bronze, chalk, ebony, edge, flax, grout, gun, jade,
  linen, milk, nickel, oak, pair, pearl, putty, seal, steel, terracotta, up, zinc } from './kit'

const moss=metal.grit(0x516133),green=metal.grit(0x31452b),willow=metal.grit(0x7c8747)
const juniper=metal.grit(0x3d6057),bay=metal.grit(0x637956),sage=metal.grit(0x929461)
const bark=metal.grit(0x62523b),earth=metal.grit(0x352e22),reed=metal.grit(0x928155)
const acqua=metal.ceramic(0x577576),sap=metal.enamel(0x1a352a)
const berry=metal.grit(0xbd6434),pollen=metal.grit(0xd2a458)

// A blade has a raised vein, a paler underside and a curled, offset
// point. Closed triangles survive both hands of the building survey.
function blade(b:Rig,base:V,angle:number,length:number,lift:number,arc:number,
               width:number,seed:number){
  const {at,t,ice,dry,fine}=b
  const [x,y,z]=base
  const color=ice?(seed%5?juniper:bay):dry?(seed%3?moss:sage):seed%3?green:moss
  const back=ice?bay:dry?sage:willow
  const along=Math.cos(angle),away=Math.sin(angle),lean=Math.sin(seed*.643)
  const pos=(q:number):V=>at(x+length*(q*along-.117*lean*away*q*q),
    y+q*lift+4*arc*q*(1-q),z+.38*length*(q*away+.21*along*q*q))
  const n=fine?4:2
  let c=pos(0),ring:V[]=[]
  for(let j=1;j<=n;j++){
    const q=j/n,a=pos(q),r=width*Math.sin(Math.PI*q)*(.78+.36*q)
    const edge=(s:number):V=>[
      a[0]-b.p.side*away*r*s,a[1]+r*(-.19+.22*s*lean),a[2]+along*r*s,
    ]
    const section:V[]=j===n?[]:[edge(-1),[a[0],a[1]+r*.24,a[2]],
      edge(1),[a[0],a[1]-r*.157,a[2]]]
    const centre=mul(add(a,c),.5)
    for(let k=0;k<4;k++){
      const i=(k+1)%4
      const surface=k<2?color:back
      const face=(u:V,v:V,w:V)=>t.face([u,v,w],surface,sub(mul(add(u,add(v,w)),1/3),centre))
      if(j!==n)face(j===1?c:ring[k],section[k],section[i])
      if(j!==1)face(ring[k],ring[i],j===n?a:section[i])
    }
    c=a
    ring=section
  }
}

// Successive whorls follow the growth nodes on the stalk. Limit the
// cross-street spread so even the largest blade clears the glazing.
function stalk(b:Rig,x:number,y:number,z:number,h:number,seed:number){
  const {rod,dry,fine,ice}=b
  const phi=seed*1.907
  const count=h>1?4:3
  let root:V=[x,y-.037,z]
  for(let j=0;j<count;j++){
    const q=(j+1)/count
    const tip:V=[x+.081*q*Math.sin(phi+2*q),y+h*.763*q,z+.027*q*Math.cos(phi+.96*j)]
    const joint=seed+2*j
    const a=phi+2.402*j
    const width=ice?.048:dry?.036:.062
    const reach=(h>.9?.419:.297)*(dry?.89:1)
    rod(dry?reed:bark,root,tip,.023-.011*q,7,.019-.011*q)
    blade(b,tip,a,reach*(1.086-.322*q),h*(dry?.221:.107),dry?.025:.089,width,joint)
    if(fine||j%2===1)
      blade(b,tip,a+2.683,reach*.704,h*(ice?.225:.137),.051,width*.8,joint+1)
    root=tip
  }
  if(seed%3===1||ice){
    const [u,v,d]=root
    const bud:V=[u+.038*Math.sin(phi),v+h*.162,d+.027]
    rod(moss,root,bud,.009,6)
    rod(dry?berry:ice?linen:pollen,bud,[bud[0]+.027,bud[1]+.064,bud[2]],.03,8,.012)
  }
}

function plant(b:Rig,x:number,y:number,z:number,r:number,h:number,seed:number){
  const {at,t,fine,dry,ice}=b
  const c=at(x,y,z),n=fine?16:8
  const paint=ice?putty:dry?terracotta:seed%2?jade:oak
  const v=1.35*r
  t.turn(paint,c,[[-.004,0],[-.004,.743*r],[v*.69,r*.91],[v-.048,r],
    [v,r],[v,.887*r],[v-.051,r*.871],[v-.051,0]],n,up)
  t.band(earth,c,v-.071,v-.023,r*.897,0,0,n,up)
  if(fine)t.band(ice?steel:dry?ebony:bronze,c,v-.039,v-.021,r+.004,r-.011,0,n,up)
  stalk(b,x,y+v-.025,z,h,seed)
}

// A deep window well on each long elevation. Low soil lines keep the
// view through to the back and leave the central aisle continuous.
function display(b:Rig,x:number,seed:number){
  const {dry,ice,p,box,fine}=b
  const q=(1.565+p.depth-.18)*.5
  if(dry){
    plant(b,x,.016,q,.254,1.409,seed+2)
    plant(b,x-.521,.019,q-.026,.174,.664,seed+1)
    return
  }
  const h=ice?.362:.242
  box(ice?steel:ebony,x,h*.5+.008,q,1.431,h-.013,.553)
  box(ice?putty:oak,x,h-.019,q,1.496,.082,.589)
  box(sap,x,h*.47,q+.267,1.129,.123,.046)
  if(fine)for(let j=-3;j<=3;j++)box(ice?zinc:oak,x+.136*j,h*.463,q+.293,.068,.08,.017)
  plant(b,x+.21,h+.02,q-.018,.211,ice?1.206:1.467,seed)
  plant(b,x-.334,h+.021,q+.01,.149,.684,seed+1)
}

// Feed rail on vibration hangers. The baskets hang off the manifold
// only where a shutoff reaches the bowl, higher than the access route.
function overhead(b:Rig,centre:number,width:number){
  const {t,at,rod,box,dry,ice,fine,p}=b
  const z=1.198,v=2.969
  const r=width*.5-.321
  rod(ice?nickel:bronze,[centre-r,v,z],[centre+r,v,z],.037,11)
  for(const s of pair){
    const u=centre+s*(r-.127)
    rod(gun,[u,v-.033,z],[u,3.166,z],.022,8)
    box(steel,u,3.133,z,.209,.071,.152)
  }
  const count=dry?1:ice?2:3
  const offset=p.scheme*.216
  for(let j=0;j<count;j++){
    const x=centre-r*.579+width*.064+offset+(j-(count-1)*.5)*1.067
    const seed=3*p.index+3*j+p.scheme,vessel=ice?putty:dry?terracotta:jade
    const low=2.455+.069*((j+p.scheme)%3)
    const c=at(x,low,z),n=fine?14:8
    rod(sap,[x,low+.093,z],[x,v+.014,z],.014,7)
    t.turn(vessel,c,[[0,0],[0,.077],[.079,.159],[.146,.187],[.162,.181],[.162,0]],n,up)
    for(const s of pair){
      rod(steel,[x+.15*s,low+.123,z],[x+.043*s,v,z],.008,6)
      if(fine)box(nickel,x+.15*s,low+.127,z,.021,.071,.073)
    }
    for(let k=0;k<(fine?8:5);k++){
      const a=k*2.4+seed
      blade(b,[x+.137*Math.cos(a),low+.142,z+.125*Math.sin(a)],a,
        .268+.042*Math.cos(a),-.259-.068*Math.sin(k),.104,.051,seed+k)
    }
  }
  const x=centre+r*.508
  const size=width*.287
  for(const s of pair)rod(zinc,[x+size*.398*s,v,z],[x+size*.398*s,2.736,z],.012,7)
  box(steel,x,2.715,z,size,.109,.29,.019)
  box(dry?milk:pearl,x,2.661,z,size-.128,.038,.192)
}

function irrigation(b:Rig,x:number,w:number){
  const {rod,at,t,box,ice,dry,fine}=b
  const deck=.951,u=x-.173
  bench(b,x,.475,w,deck,.658,ice?putty:zinc)
  box(gun,u,deck+.008,.483,w-.622,.047,.475)
  box(acqua,u,deck+.023,.487,w-.687,.042,.382)
  const tap=dry?bronze:nickel
  formedTube(t,tap,[at(u,.941,.279),at(u,1.497,.279),at(u,1.497,.512),
    at(u,1.409,.512)],.031,.067,fine?11:6)
  rod(zinc,[u,1.36,.512],[u,1.428,.512],.046,9)
  // The dosing column is fed from the overhead run. Its wash return
  // terminates at the basin. The plant frame is separately removable.
  const a=x+w*.5-.304
  rod(ice?zinc:bronze,[a,.947,.312],[a,2.961,.312],.036,11)
  box(steel,a,2.945,.686,.117,.103,1.056)
  for(const y of [1.23,2.462]){
    box(jade,a,y,.239,.244,.152,.299)
    if(fine)b.bolt(a-.076,y,.3885,.012)
  }
  const h=ice?2.04:dry?1.842:1.917
  rod(ice?putty:dry?grout:jade,[a,1.319,.312],[a,h,.312],.139,14)
  for(const y of [1.376,h-.061])rod(tap,[a,y-.022,.312],[a,y+.022,.312],.144,12)
  box(seal,a,1.585,.445,.127,.253,.036)
  box(ice?pearl:milk,a,1.597,.463,.023,.147,.013)
  const stem=x-w*.281
  rod(zinc,[stem,.928,.22],[stem,2.15,.22],.029,9)
  for(const y of [1.164,2.132])box(steel,stem,y,.169,.119,.111,.144)
  box(ice?steel:oak,u,2.143,.204,w-.591,.119,.211)
  if(!fine)return
  for(const s of pair)rod(tap,[u+.189*s,1.091,.231],[u+.189*s,1.091,.337],.036,8)
  box(steel,u,1.089,.219,.487,.096,.073)
  for(let i=0;i<5;i++)box(edge,u-.211+.071*i,.997,.581,.019,.019,.297)
  box(putty,x+w*.311,1.112,.658,.108,.347,.084,.015)
}

function propagation(b:Rig,x:number,w:number,seed:number){
  const {box,rod,ice,dry,fine}=b
  const level=ice?.971:dry?.755:.848
  bench(b,x,.464,w,level,.631,ice?steel:oak)
  box(steel,x,level+.046,.484,w-.161,.143,.476)
  box(earth,x,level+.111,.462,w-.257,.071,.399)
  const positions=dry?[-.347,-.116,.206]:ice?[-.291,-.061,.173,.324]:[-.362,-.123,.182]
  for(const [j,f] of positions.entries()){
    const h=.469+((seed+3*j)%7)*.101
    stalk(b,x+w*f,level+.139,.469,h,seed+j)
  }
  // Paired upright misting nozzles are fed behind the retained soil.
  const span=w*.468
  const y=ice?2.224:dry?1.957:2.13
  for(const sign of pair){
    const u=x+span*sign
    rod(zinc,[u,level-.023,.26],[u,y+.041,.26],.031,9)
    if(fine)box(steel,u,level+.242,.262,.093,.103,.089)
  }
  rod(ice?steel:bronze,[x-span-.062,y,.266],[x+span+.062,y,.266],.036,11)
  for(const u of [x-.249*w,x+.184*w]){
    box(gun,u,y,.334,.167,.131,.177)
    rod(ice?nickel:bronze,[u,y,.389],[u,y-.116,.389],.033,8)
  }
  if(fine){
    box(ice?pearl:milk,x,y-.028,.308,w*.461,.026,.039)
    const q=x+w*.375
    box(steel,q,level+.086,.716,.214,.102,.036)
    box(chalk,q,level+.09,.734,.161,.066,.019)
  }
}

// One timber potting easel with a roll of wrapping stock and an
// honest empty return tray. Leave space beside it for incoming trays.
function potting(b:Rig,x:number,w:number){
  const {box,ice,dry,rod,fine}=b
  const v=.918
  bench(b,x,.484,w,v,.63,ice?putty:dry?grout:oak)
  const a=x+.246
  box(steel,a,v+.032,.544,.772,.064,.391)
  box(ebony,a,v+.068,.517,.719,.028,.322)
  const q=x-.468
  plant(b,q,v-.002,.467,.167,.764,5+b.p.index)
  rod(bronze,[x-.531,1.929,.294],[x+.577,1.929,.294],.043,11)
  rod(flax,[x-.314,1.929,.294],[x+.408,1.929,.294],.166,16)
  for(const s of pair)box(steel,x+.504*s,1.946,.227,.127,.174,.268)
  box(chalk,x+.063,1.698,.442,.657,.455,.022)
  if(!fine)return
  box(oak,x+.076,1.499,.456,.738,.059,.035)
  for(const s of pair)b.bolt(x+.076+.318*s,1.497,.4735,.011)
}

export function florist(b:Rig){
  const {mid,span,p}=b
  const sign=p.scheme===1?-1:1
  const seed=p.index*13+p.word.charCodeAt(0)
  irrigation(b,mid-sign*span*.337,span*.265)
  potting(b,mid+sign*span*.337,span*.257)
  propagation(b,mid,span*.355,seed)
  display(b,mid+sign*span*.33,seed+3)
  plant(b,mid-sign*span*.319,.017,(p.depth+1.374)*.5,.207,.971,seed+2)
  overhead(b,mid,span)
}
