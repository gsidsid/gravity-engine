import { type V, type Coating, Y, X, Z, add, sub } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Car, sides, fibre, seal, steel, iron } from '../../../urban/fleet/schedule'
import { roadPane } from '../../../urban/fleet/cabin'
import { glasshouse } from '../motor/glasshouse'
import { mix, nrm, sheet } from '../motor/die'
import { type Body, cast, chalk, silver, teal } from './marqueShell'

type Hole=[V,V,V,V]
const linen=metal.cord(0x827663)
const leather=metal.cord(0x63392b)
const wool=metal.cord(0x345559)

function strip(p:Hole,u:number,v:number):V{
  return mix(mix(p[0],p[1],u),mix(p[3],p[2],u),v)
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
    const a=at(x,0,-.028),c=at(x,1,-.028)
    t.beam(seal,at(q,0,-.026),at(q,1,-.026),.064,.061,mid?.009:0)
    t.beam(iron,a,c,.029,.037)
    if(fine)t.beam(steel,at(x,.01,-.004),at(x,.993,-.004),.009,.016)
    t.beam(fibre,at(q,0,-.051),at(q,1,-.051),.083,.079,mid?.014:0)
  }
  t.beam(seal,at(.017,.029,-.036),at(.987,.029,-.036),.074,.066)
  t.beam(iron,at(.021,.966,-.026),at(.979,.966,-.026),.062,.079)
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
    sheet(b,wool,inside[0],inside[1],inside[2],inside[3],X)
    sheet(b,silver,pane[0],pane[1],inside[1],inside[0],Y)
    if(fine)t.beam(seal,pos(l,.978,-.006),pos(r,.978,-.006),.012,.028)
  }
}

export function canopy(b:Car,id:number,body:Body){
  const opening=id===11&&b.theme==='alpine'?{hand:-1,index:3,draw:lowered}:undefined
  glasshouse(id===11?{...b,ink:chalk}:b,body.frame,body.posts,body.blind,opening)
}

function chair(b:Car,x:number,z:number,m:Coating){
  const {t,fine}=b
  const at=(u:number,v:number,d:number):V=>[x+u,v,z+d]
  // Thin sprung side bolsters wrap the lateral edges of each squab.
  // The centre line remains the shader's calibrated chair position.
  for(const s of sides){
    t.beam(m,at(s*.194,.809,-.182),at(s*.191,.863,.179),.071,.068,fine?.014:0)
    t.beam(m,at(s*.182,.876,-.108),at(s*.156,1.152,-.174),.081,.082,fine?.018:0)
    if(fine)t.beam(linen,at(s*.139,.86,-.082),at(s*.139,1.131,-.137),.009,.017)
  }
  if(!fine)return
  for(let j=0;j<4;j++){
    const y=.896+j*.076
    t.beam(wool,at(-.129,y,-.075-.016*j),at(.129,y,-.075-.016*j),.029,.031,.006)
  }
}

// Add visible trim where there is a physical opening. Closed vehicles
// use the in-glass ray intersection and retain the same seat datums.
export function lining(b:Car,id:number){
  if(id!==11||b.theme!=='alpine')return
  const {t,mid,fine}=b
  if(!mid){
    t.box(fibre,[0,.826,.853],[1.126,.447,.269])
    for(const s of sides)t.box(wool,[s*.337,.945,-.077],[.416,.737,.144],.031)
    return
  }
  for(const s of sides){
    chair(b,s*.337,.111,s<0?wool:leather)
    const x=.759*s
    t.box(wool,[x,.796,.285],[.154,.231,.865],.024)
    t.beam(iron,[s*.691,.877,.116],[s*.682,.788,.437],.048,.046)
    t.beam(linen,[s*.695,.801,.133],[s*.695,.815,.394],.067,.07,.013)
    if(fine){
      t.pipe(steel,[s*.641,.931,.748],[s*.644,.927,.682],.037,12)
      t.pipe(iron,[s*.644,.927,.716],[s*.644,.927,.671],.021,12)
    }
  }
  // A folding binnacle with a tactile shortcut bank and a driver-side
  // defroster strip. No always-on illumination on the exposed fascia.
  t.box(teal,[.173,.983,.727],[.345,.178,.082],.017)
  t.box(iron,[.173,.989,.683],[.317,.143,.032],.009)
  t.box(fibre,[.173,.991,.667],[.296,.123,.004])
  if(fine)t.box(cast,[.153,.86,.686],[.283,.065,.081],.009)
  for(let j=0;j<4;j++){
    const x=.054+j*.066
    t.beam(j===2?chalk:teal,[x,.957,.663],[x+.022,.957,.663],.005,.006)
    if(fine)t.pipe(steel,[x,.865,.667],[x,.865,.621],.016,10)
  }
  if(!fine)return
  const f:[V,V,V]=[Y,X,sub([0,0,0],Z)]
  t.box(iron,[.025,.936,.266],[.085,.148,.243],.015,f)
  t.box(cast,[.025,.974,.265],[.047,.113,.139],.011,f)
  t.pipe(steel,[.037,.98,.231],[.024,1.026,.219],.019,12)
  t.box(leather,[.019,1.035,.213],[.061,.037,.058],.009)
}
