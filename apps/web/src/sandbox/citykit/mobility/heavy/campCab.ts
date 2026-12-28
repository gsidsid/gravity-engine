import { type Camp, amber, black, flange, gasket, oxide, rubbed, zinc } from '../../../urban/fleet/bodyworkCampFrame'
import { type V, X,Y,Z } from '../../../vessel/geometry'
import { iron, seal, steel, sides } from '../../../urban/fleet/schedule'
import { metal } from '../../../port/metalwork'
import { castText } from '../../letterpress/cast'
import { front, insert, pin, top } from './form'

const load=metal.grate(0x4d504c)
const screen=metal.glass(0x223436)
const insulator=metal.elastic(0x383937)

// Both pressure cells take the same replacement windscreens. A long
// external key clamps the two inner edges to the cab frame. The head
// fairlead carries a lamp and the washer hose returns along the pillar.
export function workCab(v:Camp) {
  const { t,carrier,mid,fine,lip,paint }=v
  const x=carrier?-.107:0, d=carrier?2.976:1.219, k=d-(carrier?.271:.404)
  const y=lip+(carrier?.228:.112), h=carrier?2.614:1.926
  const width=carrier?1.011:.914
  const rail=carrier?1.847:-.229
  const at=(s:number,u:number,offset:number):V=>[x+s*(width-u*.076),y+u*(h-y),d+offset-u*(d-k)]
  t.beam(black,at(0,-.008,.003),at(0,1,.003),.053,.057)
  for(const s of sides) {
    t.beam(paint,at(s,-.019,-.011),at(s,1.012,-.011),.079,.083)
    if(!mid)continue
    t.beam(gasket,at(s,.039,.024),at(s,.952,.024),.039,.028)
    const a=at(s*.143,.045,.017)
    t.pipe(steel,[a[0],a[1],a[2]-.056],[a[0],a[1],a[2]+.031],.028,fine?12:7)
    t.box(seal,[x+s*.491,h+.148,rail+.089],[.094,.074,.098])
    t.box(zinc,[x+s*.484,h+.112,rail-.01],[.078,.135,.238])
    if(!fine) continue
    t.pipe(black,[a[0],a[1],a[2]+.021],[a[0],a[1],a[2]+.044],.014,8)
    const n=at(s*.783,.942,.012)
    insert(v,iron,n,front,.12,.047,.008,.065)
    pin(v,n,front,.012)
    for(let i=0;i<3;i++)
      t.box(flange,[x+s*(.131+.122*i),h+.157,rail+.112],[.013,.063,.027])
  }
  if(!mid)return
  // A low escape hatch clears the survey light bar by 90 mm. On the
  // carrier the same opening takes an independent filtered breathing
  // pack and a separate diagnostics drawer beside the intake stack.
  const lid=carrier?1.064:.337
  const half=carrier?.47:.338
  insert(v,seal,[x,h+.117,lid],top,2*half+.09,carrier?.942:.717,.053,.051)
  insert(v,carrier?v.spare:paint,[x,h+.144,lid],top,2*half,carrier?.861:.647,.046,.054)
  for(const s of sides) {
    const u=x+s*(half-.052)
    t.box(iron,[u,h+.143,lid-.161],[.074,.066,.162])
    if(fine)t.pipe(rubbed,[u,h+.159,lid-.274],[u,h+.159,lid-.065],.018,9)
  }
  if(carrier){
    const a=x-.154
    insert(v,flange,[a,h+.247,lid],top,.505,.699,.037,.148)
    insert(v,load,[a,h+.262,lid],top,.404,.592,.017,.028)
    for(let i=0;i<5;i++)
      t.box(zinc,[a,h+.264,lid-.213+.109*i],[.37,.023,.041])
    const u=x+.225
    t.box(black,[u,h+.167,lid],[.172,.079,.529])
    t.box(oxide,[u,h+.205,lid],[.114,.034,.458])
    if(fine)for(const s of sides)pin(v,[u,h+.222,lid+.177*s],top,.016)
  }else{
    t.box(steel,[x,h+.142,lid+.201],[.468,.062,.068])
    t.box(black,[x,h+.167,lid+.196],[.247,.031,.047])
    t.box(screen,[x,h+.146,lid-.023],[.368,.031,.224])
  }
  // Over-sill step brackets. Their toe goes into the frame behind
  // the front arch so they remain clear at full steering lock.
  const a=carrier?.881:.076
  for(const s of sides) {
    const u=s*(v.side+.021)
    const span=carrier?.847:.994
    t.box(iron,[u,lip-.536,a],[.173,.047,span])
    t.box(load,[u,lip-.506,a],[.155,.032,span-.05])
    for(const q of sides){
      const z=a+q*(span*.5-.098)
      t.beam(flange,[u-s*.172,lip-.427,z],[u+s*.057,lip-.559,z],.047,.077)
      if(fine)t.pipe(rubbed,[u+s*.052,lip-.538,z],[u+s*.1,lip-.538,z],.019,6)
    }
  }
  if(v.theme==='ice'){
    const p:V=[x,h+.031,k+.172]
    insert(v,insulator,p,front,1.229,.074,.019,.091)
    for(const s of sides)
      t.box(zinc,[x+s*.429,h+.032,k+.177],[.207,.031,.014])
  }else if(v.theme==='badlands'&&!carrier){
    // External pre-cleaner follows the solid post, clear of the glass.
    t.pipe(black,[.874,1.203,1.237],[.894,1.924,.931],.061,fine?12:8)
    t.pipe(flange,[.889,1.863,.938],[.889,1.985,.938],.09,fine?16:9)
    t.pipe(oxide,[.889,1.966,.938],[.889,2.019,.938],.104,fine?16:9,.079)
    t.beam(iron,[.788,1.903,.819],[.879,1.899,.957],.049,.047)
  }else{
    for(const s of sides)t.box(gasket,[x+s*(width-.142),h+.09,k-.361],[.052,.071,.684])
  }
}

// Bolted corner wings share the same transverse recovery member. The
// folded throat is tied to the frame ends, with the hoop behind it.
export function workNose(v:Camp){
  const {t,end,side,carrier,mid,fine}=v
  const y=carrier?.99:.833, lamp=carrier?.927:.774
  const nose=end-.038
  for(const s of sides) {
    // Square shroud over the three sealed optics. No part crosses
    // the luminous strip. The lower runner takes kerb strikes.
    const u=lamp*s
    t.loft(flange,[
      [-.334,.261,.081,.027,u,y+.144],[-.139,.249,.08,.025,u,y+.144],
      [.006,.218,.042,.014,u,y+.128],
    ],[0,0,nose],[Z,X,Y])
    t.loft(v.spare,[
      [-.439,.153,.117,.035,s*(side-.016),y-.22],
      [-.207,.149,.107,.035,s*(side-.002),y-.228],
      [-.124,.122,.093,.029,s*(side-.026),y-.23],
      [-.049,.067,.088,.026,s*(side-.087),y-.217],
    ],[0,0,nose],[Z,X,Y])
    if(!mid)continue
    t.box(seal,[u,y-.115,nose-.006],[.414,.048,.064])
    t.box(steel,[u,y+.124,nose+.008],[.362,.034,.032])
    t.box(black,[s*(side-.044),y-.231,nose-.074],[.182,.125,.084])
    t.box(v.white,[s*(side-.059),y-.222,nose-.036],[.101,.029,.021])
    if(fine)for(const q of sides)
      t.pipe(iron,[u+q*.16,y+.124,nose+.012],[u+q*.16,y+.124,nose+.03],.011,6)
  }
  if(!mid)return
  const h=y+.218
  insert(v,iron,[0,h,nose-.051],front,side*1.27,.161,.027,.212)
  insert(v,black,[0,h,nose-.027],front,.698,.134,.021,.047)
  const code=carrier?'FIELD OPS':'SURVEY'
  castText(t,v.theme,code,.571,.092,v.white,Z,
    (u,l,w)=>[u,h+l,nose-.022+w],.008,black,true)
  const width=side*.478
  for(const s of sides) {
    const u=s*width
    t.box(steel,[u,y+.041,nose-.022],[.078,.283,.059])
    t.box(black,[u,y+.058,nose+.004],[.051,.224,.026])
    t.box(amber,[u,h,nose-.042],[.173,.053,.047])
    if(fine)for (const k of sides)
      pin(v,[u,y+.047+k*.078,nose+.02],front,.011)
  }
  // The high cab gets a small forward ranging set on its bonnet.
  if(carrier){
    t.loft(black,[
      [3.103,.339,.069,.022,0,1.455],[3.337,.299,.089,.026,0,1.394],
      [3.484,.246,.078,.019,0,1.371],
    ],[0,0,0],[Z,X,Y])
    t.box(screen,[0,1.373,3.481],[.431,.089,.032])
    for(const s of sides)t.pipe(zinc,[s*.141,1.374,3.49],[s*.141,1.374,3.512],.032,9)
  }
}
