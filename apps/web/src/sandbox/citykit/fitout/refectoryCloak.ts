import { metal } from '../../port/metalwork'
import type { V } from '../../vessel/geometry'
import { pair, seal, soot } from '../tenants/workbench'
import { ash, brass, chalk, coal, elm, flax, jade, navy, nickel, paper,
  pendant, steel, tea, vertical } from '../merchants/diningRoom'
import { type Room, gun, opal, soffit, stool, taskbar, trestle } from './refectoryKit'
import { service } from './refectoryTrades'

const silk=metal.cord(0xb1785a),plum=metal.cord(0x563641),gauze=metal.cord(0xc2b29c)
const towel=metal.cord(0xc5bbad),cedar=metal.grit(0x79593b),clock=metal.enamel(0x604033)

// Bentwood hangers hang from the trolley by a steel crook. The long
// shallow rack sits between the two cloak-check windows, behind the rail.
export function cloakroom(r:Room){
  const {t,at,box,field,w,d}=r
  const x=-1.17,z=1.23
  service(r,w/2-1.311)
  const half=w*.274
  box(ash,x,1.306,.169,half*2+.243,2.571,.213)
  box(plum,x,1.361,.271,half*2-.123,2.172,.039)
  box(cedar,x,.237,.729,half*2+.124,.446,1.112)
  for(const s of pair){
    box(elm,x+s*half,1.522,.767,.151,2.396,1.201)
    t.pipe(brass,at(x+s*(half-.16),2.308,z),at(x+s*(half-.16),soffit,z),.039,8)
  }
  box(cedar,x,2.632,.833,half*2+.314,.221,1.34)
  t.pipe(nickel,at(x-half-.039,2.327,z),at(x+half+.038,2.327,z),.033,8)
  for(const offset of [-2.367,-1.549,-.277,.524,1.741,2.433]){
    const a=x+offset
    t.pipe(nickel,at(a,2.351,z),at(a,2.068,z),.017,6)
    for(const s of pair)t.beam(offset<0?elm:flax,at(a+.013*s,2.127,z),at(a+s*.287,1.963,z),.029,.043)
    t.pipe(brass,at(a-.293,1.969,z-.009),at(a+.294,1.969,z-.009),.014,7)
  }
  box(opal,x,2.496,1.391,half*2-.137,.063,.139)
  r.light(x,2.46,1.414,2.783,1.055)
  // A sloped umbrella return with removable rubber tray.
  const a=2.693
  r.pan(gun,a,.439,.958,.801,.847,.623,.088)
  box(ash,a,.813,.963,.833,.087,.659)
  for(const s of pair){
    const q=a+.191*s
    t.pipe(s===1?cedar:steel,at(q,.83,.947),at(q,1.393,.942),.03,8)
    t.pipe(brass,at(q,1.373,.944),at(q+.117,1.373,.944),.031,8)
    t.pipe(brass,at(q+.11,1.38,.944),at(q+.11,1.254,.945),.029,8)
  }
  const u=.117,v=d-1.092
  box(coal,u,.149,v,4.916,.273,.597)
  box(elm,u,.532,v,5.052,.741,.697)
  box(field,u,.644,v+.351,4.833,.431,.071)
  box(brass,u,.842,v+.393,4.728,.042,.047)
  box(ash,u,.937,v,5.177,.109,.891)
  box(brass,u-1.521,.997,v+.051,.764,.021,.534)
  box(paper,u-1.607,1.018,v+.018,.436,.038,.262)
  // Brass return bell and its sliding striker.
  t.turn(brass,at(u+.614,.983,v+.13),[[0,.114],[.051,.109],[.082,.082],
    [.093,.032],[.095,0]],10,vertical)
  t.pipe(nickel,at(u+.614,1.045,v+.13),at(u+.614,1.121,v+.13),.021,7)
  for(const s of pair){
    const q=u+1.845*s
    pendant({...r,lod:1,fine:false},q,2.123,v+.047,soffit,0)
    r.light(q,2.062,v+.052,.994,1.04)
  }
}

// A suspended warp and a moving reed. The cloth turns over the round
// beam into the take-up roll. The ends are attached at distinct heights.
export function weaving(r:Room){
  const {box,t,at,w,d}=r
  service(r,w/2-1.291)
  const x=-w*.208,z=1.235
  box(r.field,x,1.341,.131,4.218,2.652,.134)
  for(const s of pair){
    const a=x+1.481*s
    box(ash,a,1.25,z,.127,2.472,.244)
    box(cedar,a,.071,z,.194,.117,1.31)
    box(steel,a,.218,z,.149,.143,1.225)
    t.beam(cedar,at(a,.223,z+.544),at(a,1.569,z+.026),.089,.094)
    t.beam(brass,at(a,.181,z-.513),at(a,1.179,z-.044),.041,.047)
  }
  box(cedar,x,2.447,z,3.408,.131,.281)
  for(const y of [2.248,1.263]){
    t.pipe(steel,at(x-1.619,y,z),at(x+1.623,y,z),.057,8)
    t.pipe(y>2?paper:plum,at(x-1.229,y,z),at(x+1.23,y,z),.142,12)
  }
  const pt=(i:number,k:number):V=>{
    const [h,o]=[[2.241,.058],[1.238,.139],[1.119,.376],[1.023,.719],[.799,.746]][k]
    return at(x+(i-8)*.148,h,z+o)
  }
  for(let j=0;j<16;j++){
    const swatch=j===0||j===15?gauze:j===3||j===6||j===12?plum:j%4===0?navy:silk
    for(let k=0;k<4;k++)t.face([pt(j,k),pt(j+1,k),pt(j+1,k+1),pt(j,k+1)],swatch,[0,.7,1])
  }
  for(const s of pair)box(ash,x+1.403*s,.94,z+.474,.108,.231,1.227)
  t.pipe(cedar,at(x-1.512,.909,z+.691),at(x+1.512,.909,z+.691),.109,11)
  for(let j=0;j<9;j++)box(j%2?flax:silk,x+(.5*j-2)*.552,1.765,z+.157,.022,.749,.027)
  box(ash,x,2.121,z+.133,2.988,.043,.098)
  box(brass,x,1.411,z+.128,2.901,.058,.091)
  taskbar(r,x,1.837,2.592,2.681,false)
  stool(r,x+.302,d-1.54,plum)
  // A fabric cutting return and a long bolt of contrasting selvage.
  const u=w*.245,v=d-.843
  trestle(r,u,v,2.776,.916,cedar,1.051,true)
  box(gauze,u,.937,v,2.117,.058,.828)
  t.pipe(tea,at(u-1.187,1.028,v-.343),at(u+1.123,1.028,v-.343),.101,10)
  box(silk,u-.131,.981,v-.079,1.916,.044,.341)
  box(brass,u+.127,.974,v+.303,2.226,.027,.071)
  pendant({...r,lod:1,fine:false},u,2.189,v,soffit,2)
  r.light(u,2.121,v,1.19,1.143)
}

// Wet return in the baths. The grate lies over the drip pan between a
// low cedar bench and the handwheel of the towel press.
export function bathBench(r:Room){
  const {box,at,t,d}=r
  const x=-.633
  box(tea,x,1.293,.178,3.119,2.551,.322)
  box(jade,x,.362,.462,2.971,.698,.551)
  box(ash,x,.741,.494,3.027,.103,.634)
  const u=x-.49
  for(const s of pair){
    box(steel,u+.638*s,1.189,.598,.092,.852,.318)
    box(nickel,u+.646*s,1.586,.647,.119,.176,.267)
  }
  for(const y of [1.101,1.434])t.pipe(chalk,at(u-.649,y,.677),at(u+.661,y,.677),.16,10)
  t.turn(brass,at(u+.611,1.448,.767),[[0,.236],[.053,.231],[.055,.196],[0,.201],[0,.236]],12,r.view)
  box(brass,u+.611,1.445,.791,.422,.039,.052)
  box(brass,u+.611,1.441,.795,.048,.411,.049)
  for(const j of [0,1,2]){
    r.pan(j===1?jade:towel,x+.798,.845+j*.096,.518+j*.013,.784-.019*j,.121,.427,.043)
  }
  box(steel,x,2.291,.474,2.917,.098,.78)
  box(r.lamp,x,2.229,.698,2.408,.048,.217)
  r.light(x,2.188,.713,1.437,1.014,true)
  const z=d-1.062,a=1.273
  for(const s of pair){
    box(steel,a+1.091*s,.231,z,.081,.431,.443)
    box(nickel,a+1.094*s,.056,z,.159,.088,.614)
  }
  for(let i=0;i<3;i++)box(cedar,a,.461,z+(i-1)*.173,3.469,.073,.156)
  t.pipe(nickel,at(a-1.128,.124,z),at(a+1.114,.124,z),.031,7)
  box(seal,a,.029,z-.681,3.727,.026,.34)
  for(const y of [-1,0,1])box(steel,a,.044,z-.681+y*.101,3.632,.019,.057)
}

// Key cutting and mechanical timing. The brass wheel, escapement
// spring and spindle are carried on a stationary back plate. A short
// cutter and bench vice by the sill keep the work out of the aisle.
export function locksmith(r:Room,x:number){
  const {box,t,at}=r
  const u=-.167
  box(clock,u,1.478,.173,3.94,2.566,.21)
  box(soot,u,1.55,.278,3.689,2.184,.057)
  for(const [i,a] of [u-.645,u+.612].entries()){
    const y=i===1?1.284:1.758,radius=i===1?.527:.78
    t.pipe(brass,at(a,y,.281),at(a,y,.493),.069,10)
    t.turn(nickel,at(a,y,.383),[[0,radius],[.057,radius],[.059,radius-.074],[0,radius-.071],
      [0,radius]],24,r.view)
    for(let j=0;j<8;j++){
      const h=j*Math.PI*.25,s=Math.sin(h),c=Math.cos(h)
      t.beam(brass,at(a+.042*c,y+.042*s,.421),at(a+radius*c,y+radius*s,.419),.043,.041)
    }
    for(let j=0;j<20;j++){
      const h=j*.31415927,c=Math.cos(h),s=Math.sin(h)
      t.beam(steel,at(a+(radius-.012)*c,y+(radius-.012)*s,.412),
        at(a+(radius+.056)*c,y+(radius+.056)*s,.415),.057,.062)
    }
  }
  box(brass,u,2.731,.378,3.997,.114,.422)
  box(opal,u,2.672,.489,3.497,.039,.119)
  r.light(u,2.633,.631,1.927,.897)
  const z=1.183
  trestle(r,x,z,2.311,.886,ash,.828,true)
  box(tea,x,1.03,z,1.591,.309,.701)
  box(nickel,x-.438,1.277,z,.223,.314,.451)
  t.pipe(steel,at(x-.439,1.38,z-.122),at(x+.468,1.38,z-.122),.056,8)
  t.pipe(brass,at(x+.322,1.378,z-.122),at(x+.446,1.378,z-.122),.217,12)
  box(steel,x+.448,1.215,z+.217,.361,.162,.171)
  box(coal,x+.334,1.255,z+.302,.097,.084,.069)
  box(steel,x+.174,1.251,z+.186,.099,.153,.162)
}
