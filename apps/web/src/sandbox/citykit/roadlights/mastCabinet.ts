import { metal } from '../../port/metalwork'
import { X, Y, type V } from '../../vessel/geometry'
import { type Mast, dark, edge, mill, steel } from './mastShop'

const nickel=metal.turned(0x8e907f),stain=metal.grit(0x7d5e47)
const zinc=metal.satin(0x96a19d),pressed=metal.satin(0x526168)
const dull=metal.carbon(0x242e31),rubber=metal.elastic(0x131b1f)
const oil=metal.cord(0x3a3731),rust=metal.satin(0x765341)
const aged=metal.enamel(0x52696b),clay=metal.enamel(0x704837)
const chalk=metal.ceramic(0xbfc4bf)
const pair=[-1,1] as const

// Both carriageways see the front of an independent, removable drawer.
// It slides between the post uprights. The air opening, operating bar
// and latch all sit behind the forward edges of the load flanges.
export function switchgear(a:Mast){
  const {t,p,ice,dry,near,cover,pin,pillar}=a
  const paint=dry?clay:ice?p.flank:aged
  const width=dry?.569:ice?.423:.458
  const cheek=dry?.818:ice?.567:.681
  const breadth=dry?.358:ice?.453:.382
  const start=1.631,top=dry?2.684:ice?2.841:2.728
  const y=(top+start)*.5,h=top-start
  pillar(mill,0,1.519,top+.063,2*width+.075,.318,.037)
  for(const s of pair){
    const point=(x:number,h:number,d:number):V=>[s*x,h,s*d]
    const face:V=[0,0,s]
    // Sills run across the whole cabinet. Each hood is formed on a
    // brake, with an outer kick to break rain before reaching the seal.
    cover(pressed,s,0,1.575,.191,width*2+.143,.114,.057,.012)
    cover(dark,s,0,y,.172,width*2,h,.046,.042)
    cover(paint,s,0,y,.181,width*2-.062,h-.063,.032,.028)
    t.box(dull,point(0,top+.024,.164),[width*2+.124,.096,.092])
    t.box(dry?stain:ice?chalk:zinc,point(0,top+.039,.199),[width*2+.152,.051,.037])
    for(const q of pair){
      // A butt splice skirts the cabinet. The central recess leaves
      // the post section legible instead of turning the base into a box.
      const x=cheek*q
      cover(dry?rust:pressed,s,s*x,2.006,.187,breadth,.941,.063,.033)
      t.box(dry?steel:p.frame,point(x,1.963,.186),[breadth-.097,.621,.019])
      t.box(ice?zinc:dry?mill:p.flank,point(x+q*(breadth*.5-.021),2.104,.19),
        [.044,1.172,.043])
      if(!near)continue
      t.box(dry?rust:zinc,point(x-q*(breadth*.5-.034),2.074,.187),
        [.031,1.082,.032])
      for(const v of [1.696,2.235,2.388]){
        t.pipe(dry?oil:dark,point(x,v,.178),point(x,v,.199),.052,8)
        pin(s*x,v,.201,.034,s)
      }
      t.box(mill,point(x-q*.027,2.525,.159),[breadth-.109,.071,.085])
      t.box(steel,point(x-q*.024,2.552,.198),[breadth-.13,.037,.022])
    }
    if(ice)heat(a,s,y)
    else if(dry)trap(a,s,y)
    else louvres(a,s,y)
    // A true mechanical disconnect with a captive handle and a short
    // caution tab by the pivot. No electrical lamp on the isolator.
    const latch=width-.144,fy=y-.129
    cover(dull,s,s*latch,fy,.191,.146,.376,.032,.026)
    cover(near?steel:dark,s,s*latch,fy,.196,.105,.3,.02,.016)
    t.box(a.band,point(latch,fy+.099,.198),[.092,.061,.014])
    t.box(rubber,point(latch,fy-.021,.203),[.051,.203,.02])
    if(!near)continue
    t.pipe(nickel,point(latch,fy+.032,.193),point(latch,fy+.032,.217),.037,10)
    t.box(steel,point(latch,fy-.071,.211),[.027,.136,.012])
    for(const u of [-.296,.249]){
      const x=width-.045
      t.box(pressed,point(-x,y+u,.184),[.113,.077,.029])
      t.pipe(zinc,point(-x,y+u-.07,.196),point(-x,y+u+.07,.196),.021,8)
      t.pipe(oil,point(-x,y+u-.012,.196),point(-x,y+u+.012,.196),.022,8)
    }
    t.box(dry?rust:pressed,point(0,start+.038,.184),[width*2-.162,.017,.011])
    // A sealed rating plate, with a bare brushed margin, retaining
    // rivets and an arc-mark on the live side. All markings are passive.
    const x=width-.167,u=top-.194
    t.loft(dull,[[-.021,.102,.074,.013],[0,.102,.074,.013]],point(x,u,.193),[face,X,Y])
    t.box(a.band,point(x,u+.013,.192),[.173,.084,.012])
    for(const q of pair){
      t.beam(dark,point(x+q*.024-.021,u-.015,.2),point(x+q*.024+.018,u+.038,.2),.021,.009)
      t.pipe(steel,point(x+q*.071,u-.05,.19),point(x+q*.071,u-.05,.201),.008,6)
    }
  }
}

// Alpine air enters under the rain cap. Folded fins overlap, leaving
// open shadow bands between their turned lips. A screened return below
// has a different pitch to the induction louvers.
function louvres(a:Mast,s:number,y:number){
  const {t,near,cover}=a
  const u=-.116*s
  cover(mill,s,u,y+.105,.189,.444,.493,.032,.012)
  const count=near?6:4
  for(let j=0;j<count;j++){
    const h=y-.083+.381*j/(count-1),w=.192
    const one=(i:number)=>[u+i*w,h+.022,s*.185] as V
    const edge=(i:number)=>[u+i*w,h-.005,s*.214] as V
    const foot=(i:number)=>[u+i*w,h-.019,s*.214] as V
    t.face([one(-1),one(1),edge(1),edge(-1)],j===0?pressed:zinc,[0,1,s])
    t.face([edge(-1),edge(1),foot(1),foot(-1)],steel,[0,0,s])
    for(const q of pair)t.face([one(q),edge(q),foot(q)],pressed,[q,0,0])
  }
  t.box(rubber,[u,y-.276,s*.182],[.401,.084,.021])
  t.box(pressed,[u,y-.235,s*.193],[.423,.035,.031])
  if(near)for(const i of [-.144,-.077,-.03,.015,.079,.144])
    t.box(steel,[u+i,y-.278,s*.193],[.017,.072,.011])
}

// Frost. A sealed disconnect, dry-air inspection aperture and vertical
// external heat sink. Its return ducts are integral to the door.
function heat(a:Mast,s:number,y:number){
  const {t,p,near,cover}=a
  cover(dark,s,-.088*s,y+.307,.19,.396,.207,.032,.048)
  cover(p.glass,s,-.088*s,y+.307,.198,.34,.151,.018,.029)
  t.box(steel,[-.088*s,y+.411,s*.2],[.391,.026,.033])
  t.box(pressed,[-.088*s,y-.113,s*.181],[.425,.529,.019])
  const n=near?7:4
  for(let j=0;j<n;j++){
    const x=s*(-.259+j*.342/(n-1))
    t.box(j===0||j===n-1?p.frame:zinc,[x,y-.118,s*.198],[.023,.463,.036])
  }
  t.box(steel,[-.089*s,y-.397,s*.185],[.374,.044,.031])
  if(near)for(const k of [-.201,.026])
    t.pipe(nickel,[s*k,y-.454,s*.197],[s*k,y-.401,s*.197],.018,8)
}

// Copper. Sand is caught in the removable separator, clear of the
// finned winding below. The reduction ring and dog are concentric
// steel components seated behind the flange, with no luminous tags.
function trap(a:Mast,s:number,y:number){
  const {t,cover,near}=a
  const at=(z:number):V=>[-.149*s,y+.119,z*s]
  const n=near?16:9
  t.pipe(dull,at(.17),at(.19),.249,n)
  t.pipe(rust,at(.188),at(.202),.221,n)
  t.pipe(oil,at(.2),at(.209),.153,n)
  t.box(stain,[-.149*s,y+.118,.211*s],[.217,.047,.013])
  cover(dull,s,-.091*s,y-.269,.194,.59,.132,.028,.015)
  t.box(dryLip,[-.091*s,y-.215,.193*s],[.622,.029,.039])
  if(!near)return
  for(const i of [-3,-2,-1,0,1,2,3])
    t.box(steel,[s*(-.091+i*.072),y-.276,s*.195],[.018,.085,.017])
  for(let j=0;j<6;j++){
    const f=j*Math.PI/3,x=s*(-.149+.19*Math.cos(f)),h=y+.119+.19*Math.sin(f)
    t.pipe(edge,[x,h,.199*s],[x,h,.216*s],.018,6)
  }
}
const dryLip=metal.turned(0x98764c)
