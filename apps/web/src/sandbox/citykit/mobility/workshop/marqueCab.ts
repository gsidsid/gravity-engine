import { type V, Y, X, Z, add, sub } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Car, sides, fibre, seal, steel, iron } from '../../../urban/fleet/schedule'
import { openTrim } from './marqueTrim'
import { roadPane } from '../../../urban/fleet/cabin'
import { glasshouse } from '../motor/glasshouse'
import { mix, nrm, sheet } from '../motor/die'
import { press } from '../motor/pressingDie'
import { type Body, cast, chalk, flint, orbit, silver, teal } from './marqueShell'
import { namiPost, namiSail, namiYoke } from './namiYoke'
import { namiBack, namiDisplayY } from './namiPlan'

type Hole=[V,V,V,V]
const leather=metal.cord(0x63392b)
const wool=metal.cord(0x493e35)

function strip(p:Hole,u:number,v:number):V{
  return mix(mix(p[0],p[1],u),mix(p[3],p[2],u),v)
}

// Fold the fixed channel into the actual lintel. Its inner edge meets
// the headliner while the outer face continues the rear door seal.
function header(b:Car,p:Hole){
  const {fine,mid,t}=b
  const stations=fine?[0,.053,.182,.481,.821,.951,1]:mid?[0,.134,.876,1]:[0,1]
  const rows=stations.map(u=>{
    const at=(v:number,d:number):V=>add(strip(p,u,v),[-d,0,0])
    const root=at(-.005,-.019)
    if(!fine)return [root,at(.007,0),at(.057,.003),at(.088,-.017),at(.076,-.041),root]
    return [root,at(.002,-.004),at(.017,.002),at(.053,.004),at(.067,.002),
      at(.075,-.002),at(.089,-.012),at(.094,-.025),at(.083,-.039),at(.041,-.047),root]
  })
  if(!fine)press(b,seal,rows,-1)
  else{
    press(b,seal,rows,-1,0,2)
    press(b,orbit,rows,-1,2,3)
    press(b,flint,rows,-1,3,4)
    press(b,seal,rows,-1,4)
  }
  for(const i of [0,rows.length-1])t.face(rows[i].slice(0,-1),seal,[0,0,i?1:-1])
}

// The driver's sash has no fixed horizontal bar across its daylight
// opening. Both uprights continue through the waist to the door slot.
// A thin rolled top edge, with inner and outer faces, moves with the
// lowered pane instead of leaving an opaque filler above the glass.
function lowered(b:Car,p:Hole){
  const {t,fine,mid}=b
  const n:V=[-1,0,0]
  const at=(u:number,v:number,d:number):V=>add(strip(p,u,v),[-d,0,0])
  for(const q of [0,1]){
    const x=q?1-.048:.048
    const a=at(x,.064,-.028),c=at(x,.968,-.028)
    t.beam(seal,at(q,.041,-.026),at(q,.978,-.026),q?.048:.064,q?.047:.061,mid?.009:0)
    t.beam(iron,a,c,.029,.037)
    if(fine)t.beam(cast,at(x,.074,-.004),at(x,.951,-.004),.008,.012)
    // The forward guide seats directly against the windscreen pillar.
    // Keep the wide restraint on the B post.
    const lining=q?-.036:-.051
    t.beam(fibre,at(q,.052,lining),at(q,.964,lining),q?.046:.083,q?.044:.079,mid?(q?.008:.014):0)
  }
  header(b,p)
  t.beam(iron,at(.021,.974,-.035),at(.979,.974,-.035),.041,.053)
  const uv=t.content().uv
  const k=fine?5:mid?3:2
  const drop=.584
  const pos=(u:number,v:number,d=0):V=>at(.048+u*.904,drop+(1-drop)*v,-.026+.018*4*u*(1-u)+d)
  for(let j=0;j<k;j++){
    const l=j/k,r=(j+1)/k
    const pane=[pos(l,0),pos(r,0),pos(r,1),pos(l,1)]
    const first=uv.length
    roadPane(b,pane,n,true)
    for(let m=0;m<4;m++){
      const u=m===0||m===3?l:r,v=m<2?0:1
      const i=first+2*m
      uv[i]=-(.25+(b.model+.0625+.875*u)/32)
      uv[i+1]=-10-v
      const normal=nrm(pos(u-.001,v),pos(u+.001,v),pos(u,v+.001),n)
      for(let q=0;q<3;q++)t.norm[i*1.5+q]=normal[q]
    }
    const inside=pane.map(a=>add(a,[.009,0,0]))
    sheet(b,silver,pane[0],pane[1],inside[1],inside[0],Y)
    if(fine)t.beam(seal,pos(l,.978,-.006),pos(r,.978,-.006),.012,.028)
  }
}

export function canopy(b:Car,id:number,body:Body){
  const opening=id===11&&b.theme==='alpine'?{hand:-1,index:4,draw:lowered}:undefined
  // The long Vesper light and shorter Nami hatch have different draw.
  // The near-upright D7 door retains its ordinary single-bend laminate.
  const bow=id===10?.0145:id===11?.0195:0
  const roof=id===11?(_:Car,s:number)=>namiYoke(b,s,body):undefined
  const trim=id===11?{
    sail:(s:number,p:Hole)=>namiSail(b,s,p,body),
    post:(s:number,c:V,d:V)=>namiPost(b,s,c,d),
    divider:-1,
  }:undefined
  glasshouse(id===11?{...b,ink:orbit,accent:cast}:b,body.frame,body.posts,body.blind,opening,roof,undefined,bow,id===11?-.0045:0,trim)
}

// Match the physical shell exposed by through-vision to the same seat
// datums as the door glass. Only an open sash needs a skyline insert.
export function lining(b:Car,id:number){
  if(id!==11||!b.mid&&b.theme!=='alpine')return
  const {t,mid,fine}=b
  if(!mid){
    t.box(fibre,[0,.61,.853],[1.126,.587,.269])
    for(const s of sides){
      t.box(wool,[s*.337,.697,-.077],[.416,.788,.144],.031)
      t.box(iron,[s*.337,namiBack,-.094],[.139,.081,.071])
      t.box(wool,[s*.337,namiBack+(s<0?.101:.065),-.09],[.265,.132,.122],.029)
    }
    return
  }
  openTrim(b)
  // A folding binnacle with a tactile shortcut bank and a driver-side
  // defroster strip. No always-on illumination on the exposed fascia.
  t.box(fibre,[.173,namiDisplayY-.006,.727],[.345,.178,.082],.017)
  t.box(iron,[.173,namiDisplayY,.683],[.317,.143,.032],.009)
  t.box(fibre,[.173,namiDisplayY+.002,.667],[.296,.123,.004])
  if(fine)t.box(cast,[.153,.748,.686],[.283,.065,.081],.009)
  for(let j=0;j<4;j++){
    const x=.054+j*.066
    t.beam(j===2?chalk:teal,[x,.845,.663],[x+.022,.845,.663],.005,.006)
    if(fine)t.pipe(steel,[x,.753,.667],[x,.753,.621],.016,7)
  }
  if(!fine)return
  const f:[V,V,V]=[Y,X,sub([0,0,0],Z)]
  t.box(iron,[.025,.824,.266],[.085,.148,.243],.015,f)
  t.box(cast,[.025,.862,.265],[.047,.113,.139],.011,f)
  t.pipe(steel,[.037,.868,.231],[.024,.914,.219],.019,12)
  t.box(leather,[.019,.923,.213],[.061,.037,.058],.009)
}
