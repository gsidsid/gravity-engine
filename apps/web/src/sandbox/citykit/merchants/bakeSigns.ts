import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { Z, type V, type Coating } from '../../vessel/geometry'
import type { Merchant } from './shops'
import { datum, finishes, edgeWear } from './paint'
import { signature, impression } from './lettering'

const zinc=metal.satin(0x89959a),lead=metal.carbon(0x27333b),joint=metal.elastic(0x171817)
const ceramic=metal.ceramic(0xb6c8c8),bright=metal.optic(0xd3e2cb),brass=metal.turned(0xb5924d)
const braid=metal.cord(0x82654c),reed=metal.grit(0xc79b57),madder=metal.grit(0x803523)
const ink=metal.enamel(0x48271e),steel=metal.satin(0x574838)
const sides=[-1,1]

function workshop(g:Works,m:Merchant,lod:number){
  const t=g.g,at=datum([-1.823,2.438,1.017],Z)
  const box=(p:Coating,x:number,y:number,z:number,w:number,h:number,d:number,r=0)=>
    t.box(p,at(x,y,z),[w,h,d],lod===2?r:0)
  const cut=finishes(m)
  return {g,m,lod,t,at,box,...cut}
}
type Frame=ReturnType<typeof workshop>

// The winter shop orders each die with its own ceramic backer. The
// open top joints give access to two exposed low-voltage heater rails.
// A removable snow strainer at one end carries its six-grain mark.
function talvi(b:Frame){
  const {g,m,t,at,box,lod,letter,field,wall}=b
  const line=impression(m,2.811,.525,'name')
  const x=-.426
  box(lead,0,.203,-.12,4.481,.144,.114)
  box(zinc,-.143,.273,-.094,4.128,.049,.077)
  t.pipe(brass,at(-2.218,.151,-.055),at(2.211,.151,-.055),.033,lod?12:8)
  for(const s of sides){
    const pin=s*5.628*.379
    box(zinc,pin,.206,-.095,.178,.181,.147,.013)
    if(lod)t.pipe(joint,at(pin,.188,-.026),at(pin,.188,-.004),.022,9)
  }
  const extents=line.p.sorts.map(({origin,form:[,xy]})=>{
    let l=Infinity,r=-Infinity,bot=Infinity,top=-Infinity
    for(let j=0;j<xy.length;j+=2){
      l=Math.min(l,xy[j]);r=Math.max(r,xy[j])
      bot=Math.min(bot,xy[j+1]);top=Math.max(top,xy[j+1])
    }
    return {l:x+(l+origin)*line.scale,r:x+(r+origin)*line.scale,
      bot:(bot-line.p.middle)*line.scale,top:(top-line.p.middle)*line.scale}
  })
  for(const [j,q] of extents.entries()){
    const l=j?(extents[j-1].r+q.l)*.5+.003:q.l-.059
    const r=j+1<extents.length?(q.r+extents[j+1].l)*.5-.003:q.r+.059
    const u=(l+r)*.5,w=r-l,v=q.bot-.061,h=q.top+.041
    // Shorter backers beneath the mortised lowercase letters.
    box(wall,u,(h+v)*.5,-.065,w,h-v,.107)
    box(field,u,(h+v)*.5,-.011,w-.002,h-v-.01,.049)
    box(ceramic,u,v+.018,-.029,w-.012,.032,.11)
    box(zinc,u,.159,-.083,w*.76,.198,.117)
    if(lod)box(bright,u,v+.02,.022,w*.65,.008,.019)
  }
  signature(g,m,at(x,0,.074),2.811,.525,.067,lod,'name',Z,letter)
  const u=1.273
  const n=lod===2?36:lod?24:12
  t.pipe(lead,at(u,-.018,-.167),at(u,-.018,-.041),.352,n)
  t.pipe(zinc,at(u,-.018,-.076),at(u,-.018,.022),.334,n)
  t.pipe(field,at(u,-.018,.013),at(u,-.018,.043),.283,n)
  signature(g,m,at(u,-.018,.081),.481,.484,.044,lod,'seal',Z,bright)
  if(lod)for(let i=0;i<8;i++){
    const k=i*Math.PI/4,v=u+.306*Math.cos(k),y=-.018+.306*Math.sin(k)
    t.pipe(i%2?brass:joint,at(v,y,.014),at(v,y,.029),.016,9)
  }
  if(lod===2)for(const s of sides){
    const p=s*2.011
    box(joint,p,.14,-.064,.047,.103,.121)
    box(brass,p,.229,-.08,.062,.076,.076)
  }
}

// Independent remnant canvas sash. An ochre repaint covers the centre
// of a discarded invoice cloth, repaired with visible stitches. An old
// stencil is pressed into a separate seed-shaped leather weight.
function suria(b:Frame){
  const {g,m,t,at,box,lod}=b
  const rod=(u:number,h:number,d:number,r:number,l:number,p:Coating)=>
    t.pipe(p,at(u-l*.5,h,d),at(u+l*.5,h,d),r,lod?12:7)
  rod(0,.224,-.097,.061,4.831,steel)
  for(const s of sides){
    const v=s*5.628*.379
    box(madder,v,.196,-.102,.139,.153,.147)
    if(lod)t.pipe(brass,at(v,.181,-.043),at(v,.181,-.011),.027,9)
  }
  const x=.266,w=2.923
  // A rolled hem, selvedge and offset cloth tabs replace a metal case.
  box(madder,x,-.059,-.048,w,.594,.046)
  box(reed,x-.036,-.056,-.015,w-.229,.537,.028)
  for(let i=0;i<7;i++){
    const u=x+(i-3)*.409
    const v=-.318-(i===5?.112:i===0?.096:i===2?.052:.064)
    const a=i===2?reed:i===5?braid:madder
    box(a,u,.218,-.054,.256,.154,.117)
    box(a,u,v+.041,-.043,.391,.093,.051)
    if(lod){
      rod(u,v+.013,-.021,.014,.374,steel)
      box(ink,u,.185,.003,.184,.013,.019)
    }
  }
  if(lod===2){
    edgeWear(t,m,(a,y,d)=>at(x+a,y,d),Z,2.606,-.286,-.001)
    for(const s of sides)for(let i=0;i<7;i++)
      box(braid,x-.036+s*1.312,-.255+i*.065,-.001,.039,.013,.01)
  }
  signature(g,m,at(x-.059,-.064,.009),2.46,.391,.014,lod,'name',Z,ink)
  const u=-1.731
  // The lobes are cut as one tapered shield. The second lip returns
  // into the folded strip where the weight hangs from the spindle.
  function skin(a:number,c:number,p:Coating){
    const shape=[[-.304,.163],[0,.287],[.304,.163],[.304,-.141],[0,-.42],[-.304,-.141]]
    const back=shape.map(([q,r])=>at(u+q,r,a)),face=shape.map(([q,r])=>at(u+q,r,c))
    t.face(face,p,Z)
    t.face(back,steel,[0,0,-1])
    for(let k=0;k<face.length;k++){
      const i=(k+1)%face.length
      const n:V=[shape[k][1]-shape[i][1],shape[i][0]-shape[k][0],0]
      t.face([face[k],face[i],back[i],back[k]],steel,n)
    }
  }
  skin(-.079,.001,madder)
  box(braid,u,.199,-.075,.251,.164,.109)
  signature(g,m,at(u,-.034,.017),.446,.446,.019,lod,'seal',Z,reed)
  rod(x,.262,-.036,.019,2.987,braid)
}

export function ovenSign(g:Works,m:Merchant,lod:number){
  const b=workshop(g,m,lod)
  if(m.theme==='ice')talvi(b)
  else suria(b)
}
