import { type Rig, graphite, fore, signs, signal, diode } from '../../../motorpool/shop'
import { type V, add, X, Y, Z } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { apronCells, type ApronCell } from '../motor/apronGlass'
import { crown } from './apronCrown'
import { sash } from './apronSash'

const anvil=metal.carbon(0x333b40),rubber=metal.elastic(0x11171b)
const rail=metal.satin(0x778487),cap=metal.turned(0xa5a6a0)
const grille=metal.grate(0x354245)

// Drop the whole cab onto the existing suspension. The tanker is raised
// above the driving wheels and needs a stool on the inboard chassis rail.
// Tug and crane share their respective machines' structural top decks.
function cradle(r:Rig,c:ApronCell){
  const {x,w,y,z0,z1,h,sill,back,depth,head}=c,t=r.g.g
  const skin=metal.enamel(r.id%3===1?r.ivory:r.paint)
  const low=y-h*.584,high=sill+.012
  const mid=(high+low)*.5,a=(high-low)*.5
  if(c.id===0){
    const floor=1.104,top=low+.091
    t.box(anvil,[-.38,(floor+top)*.5,z0+depth*.447],[.661,top-floor,depth*.686])
    for(const s of signs){
      t.box(rail,[-.386,low-.034,z0+depth*(.452+s*.238)],[1.137,.171,.216])
      t.box(rubber,[-.378,low-.128,z0+depth*(.457+s*.238)],[.938,.089,.158])
    }
  }
  t.loft(skin,[
    [z0+.009,w-.176,a,.069],[z0+.159,w-.026,a,.069],
    [z1-.176,w-.026,a,.069],[z1-.034,w-.168,a,.069],
  ],[x,mid,0],[Z,X,Y])
  // Vertical rear torsion box. Only the two plan corners are cut back.
  t.loft(skin,[
    [z0+.042,w-.17,(head-low)*.5,.052],
    [z0+.185,w-.027,(head-low)*.5,.052],
    [back+.021,w-.027,(head-low)*.5,.052],
  ],[x,(head+low)*.5+.026,0],[Z,X,Y])
  const u=z0+.031
  t.box(anvil,[x,sill+.19,u],[w*1.212,.367,.076])
  t.box(grille,[x,sill+.194,u-.036],[w*1.122,.258,.033])
  if(r.near)for(const v of [-.071,.021,.113])
    t.box(rail,[x,sill+.184+v,u-.047],[w*1.147,.023,.053])
}

function door(r:Rig,c:ApronCell,s:number){
  const t=r.g.g,{x,y,z0,w,h,depth,back,span,sill,head}=c
  const xp=x+s*w,n:V=[s,0,0]
  const paint=metal.enamel(r.paint),repair=metal.ceramic(r.ivory)
  const rear=z0+.162*depth,front=z0+.883*depth
  const a=back+span*.333,b=front-.088
  const lid=r.frost?repair:paint
  t.box(rubber,[xp-s*.028,y-h*.31,(rear+front)*.5],[.077,h*.486,front-rear])
  t.box(lid,[xp-s*.011,y-h*.303,(a+b)*.5],[.056,h*.427,b-a])
  t.box(paint,[xp-s*.013,y-h*.306,(a+rear)*.5],[.058,h*.403,a-rear-.028])
  // Original marker endpoints sit inside two die-cast shoulders. An
  // isolated floating strip is particularly obvious from a pad ramp.
  const p:V=[xp+s*.028,y-h*.249,z0+depth*.318]
  const q:V=[xp+s*.028,y-h*.391,z0+depth*.723]
  t.beam(anvil,add(p,[-s*.019,0,0]),add(q,[-s*.019,0,0]),.084,.029)
  for(const v of [p,q])
    t.box(rail,add(v,[-s*.006,0,0]),[.045,.099,.04])
  r.strip(p,q,n,.049,r.copper?signal:diode)
  const z=z0+.143*depth,mid=(sill+head)*.5
  t.box(anvil,[xp-s*.022,mid,z],[.064,head-sill-.05,depth*.123])
  t.box(grille,[xp+s*.008,mid,z],[.034,head-sill-.129,depth*.103])
  if(!r.near)return
  // Rear hinge on the fixed jamb, two-stage catch in front of it.
  const mark=metal.enamel(r.accent)
  for(const v of [-1,0,1]){
    const d=z+v*.077
    t.box(rail,[xp+s*.021,mid,d],[.035,head-sill-.167,.027])
  }
  const yy=y-h*.143
  const catchZ=a+.168
  t.box(anvil,[xp+s*.011,yy,catchZ],[.049,.114,.262])
  t.box(rail,[xp+s*.039,yy+.017,catchZ],[.039,.037,.208])
  t.box(mark,[xp+s*.057,yy+.014,catchZ-.066],[.024,.059,.056])
  const z1=z0+.822*depth
  t.box(anvil,[xp+s*.014,y-h*.308,z1],[.057,h*.382,.116])
  t.pipe(rail,[xp+s*.042,y-h*.525,z1],[xp+s*.042,y-h*.112,z1],.021,8)
  t.pipe(cap,[xp+s*.036,yy,catchZ+.083],[xp+s*.064,yy,catchZ+.083],.019,6)
  for(const v of signs){
    t.pipe(cap,[xp+s*.014,mid+v*.168,z-.157],[xp+s*.053,mid+v*.168,z-.157],.021,6)
    t.box(rubber,[xp+s*.013,y-h*(.309+v*.119),a-.091],[.041,.026,.089])
  }
  // Sand shield on Copper, plumbed with a broad access cover. The ice
  // depot takes a guarded heated service plug in the same position.
  if(r.copper){
    t.box(mark,[xp+s*.034,head-.037,z],[.081,.048,depth*.143])
    t.box(rubber,[xp+s*.047,head-.06,z+.027],[.049,.029,depth*.102])
  }else if(r.frost){
    t.pipe(anvil,[xp-s*.031,sill-.122,z],[xp+s*.042,sill-.122,z],.096,12)
    t.pipe(mark,[xp+s*.034,sill-.122,z],[xp+s*.062,sill-.122,z],.069,12)
    t.box(rail,[xp+s*.068,sill-.126,z],[.026,.034,.088])
  }else{
    t.box(rail,[xp-s*.014,head-.019,z],[.089,.056,depth*.157])
  }
}

function instruments(r:Rig,c:ApronCell){
  const {x,y,w,h,z1,depth,sill}=c,t=r.g.g
  const q:V=[x+w*.566,y-h*.268,z1-.026*depth]
  // A rigid front coaming and the original scanner hardpoint. Keep
  // both the diode and the centre of the lens at the old drawing seats.
  t.box(rubber,[x,sill-.089,z1-.057],[w*1.577,.092,.084])
  t.box(rail,[x-w*.276,sill-.074,z1-.023],[w*.864,.037,.047])
  t.box(anvil,[x-w*.347,y-h*.324,z1-.041],[w*.766,h*.197,.072])
  if(!r.near)return
  r.box(graphite,...q,w*.424,.174,.229,.051)
  const lens=add(q,[0,.01,.106])
  t.turn(anvil,lens,[[-.026,0],[-.026,.077],[.004,.083],[.013,.074],[.013,.052],[.004,0]],18,[Z,X,Y])
  t.turn(cap,lens,[[.004,.069],[.011,.073],[.015,.068],[.015,.054],[.006,.052]],18,[Z,X,Y])
  t.turn(metal.glass(0x294462),lens,[[.005,0],[.007,.059],[.017,.042],[.018,.034],[.018,0]],18,[Z,X,Y])
  t.pipe(rubber,add(lens,[0,0,.011]),add(lens,[0,0,.02]),.031,14,.027)
  const at=add(lens,[0,.009,.0195])
  r.strip(add(at,[-.033,0,0]),add(at,[.033,0,0]),fore,.006,diode)
  const a=add(q,[-.083,-.052,.12]),b=add(q,[.097,-.052,.12])
  for(const p of [a,b])t.box(rail,add(p,[0,0,-.026]),[.023,.048,.064])
  r.strip(a,b,fore,.016,diode)
  for(const s of signs){
    const u=x+w*(-.347+s*.283)
    t.pipe(cap,[u,y-h*.307,z1-.032],[u,y-h*.307,z1+.012],.028,6)
  }
  t.box(rail,[x-w*.336,y-h*.302,z1-.007],[w*.386,.045,.031])
}

export function cell(r:Rig,key:keyof typeof apronCells){
  const c=apronCells[key]
  cradle(r,c)
  sash(r,c)
  crown(r,c)
  for(const s of signs)door(r,c,s)
  instruments(r,c)
}
