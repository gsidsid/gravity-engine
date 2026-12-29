import { metal } from '../../port/metalwork'
import { X,Y,Z,type V } from '../../vessel/geometry'
import { indoors } from '../merchants/shelter'
import { brass, felt, gun, hands, iron, nickel, oxide, seal, steel } from './supportsKit'
import type { Run } from './traversePlan'

const jacket=metal.satin(0x90aaac), sock=metal.grit(0x527071)
const porcelain=metal.enamel(0xb2bcaf), pack=metal.elastic(0x303c3e)
const blue=metal.enamel(0x345d68)
const under:V=[0,-1,0]

// At a humid entrance use a closed wireway under the balanced-return
// plenum. The two terminal boxes and the small isolator lamp retain the
// same anchors, aim and area as the exposed workshop circuit.
export function frostLink(a:Run){
  const {b,t,h,cross:z,box,fine,s}=a
  indoors(b.g,()=>{
    box(sock,.014,h-.596,z,4.901,.509,.669)
    if(!fine)return
    const x=s*1.478
    box(oxide,x,h-.313,z+.399,.421,.397,.304)
    box(gun,x,h-.278,z+.554,.356,.209,.073)
    box(b.light,x,h-.274,z+.587,.209,.043,.022)
    box(iron,.105,h-.875,z-.117,4.609,.144,.378)
    box(steel,.095,h-.937,z-.259,4.536,.074,.053)
    for(const k of hands){
      const u=1.873*k
      box(iron,u,h-.432,z,.149,.856,.703)
      box(nickel,u,h-.848,z-.014,.262,.064,.882)
      box(gun,u,h-.849,z+.324,.089,.215,.166)
      box(brass,u,h-.866,z+.412,.137,.071,.043)
    }
    // Four inward-facing slots with pressed sheet returns, recessed
    // behind the edge of the screen. No uncovered leads in the draft.
    box(gun,.319,h-.611,z+.356,2.361,.47,.147)
    box(felt,.319,h-.605,z+.431,2.237,.347,.054)
    for(let j=0;j<4;j++){
      const y=h-.461-.089*j
      const p=(x:number,v:number,q:number):V=>[x,y+v,z+q]
      const l=p(-.771,-.04,.51),r=p(1.424,-.04,.51)
      t.face([p(-.771,.013,.448),p(1.424,.013,.448),r,l],j===2?steel:jacket,[0,1,1])
      t.face([l,r,p(1.424,-.064,.456),p(-.771,-.064,.456)],iron,[0,-1,1])
    }
    box(steel,.583,h-.622,z+.484,.046,.419,.093)
  })
}

// Mineral wool jacket and weather-tight rolled seam on the original
// 552 mm exhaust. Two crimp bands and a protected condensate return
// terminate in the collar at the access end of the collector.
function lagging(a:Run,z:number){
  const {t,h,box,front,span,cross,fine}=a
  const x=-2.804,y=h-.423
  const start=cross+.573,end=front-span-.147
  if(!fine){
    t.turn(jacket,[x,y,0],[[start,.26],[start,.356],[end,.356],[end,.26]],8,[Z,X,Y])
    return
  }
  t.turn(jacket,[x,y,0],[[start,.253],[start+.049,.354],[end-.054,.354],[end,.25]],16,[Z,X,Y])
  for(const u of [front-2*span,z+1.684]){
    t.turn(iron,[x,y,u],[[-.081,.339],[-.081,.387],[.081,.387],[.081,.339]],12,[Z,X,Y])
    box(nickel,x+.216,y-.296,u,.164,.132,.11)
    box(gun,x+.297,y-.307,u,.047,.071,.144)
  }
  const d=end-start,q=(start+end)*.5
  box(steel,x+.276,y-.234,q,.127,.063,d-.151)
  const x0=x+.261
  box(blue,x0,y-.349,start+.163,.243,.25,.275)
  t.pipe(sock,[x0,y-.405,start+.181],[x0,y-.405,z-.439],.055,10)
  for(const u of [start+.258,z-.552]){
    t.pipe(nickel,[x0,y-.405,u-.05],[x0,y-.405,u+.05],.073,9)
  }
}

// A removable blower on the electrical side drives a long air knife.
// The drip tray slopes back to the wet side of the aisle. There is no
// suspended wire draped over the public walk on this installation.
export function curtain(a:Run,z:number){
  const {h,box,fine,t}=a
  lagging(a,z)
  box(blue,-2.219,h-.681,z,.846,.509,.818)
  box(iron,2.205,h-.626,z,.951,.524,.789)
  box(porcelain,-.378,h-.709,z,3.117,.612,.884)
  box(blue,1.554,h-.696,z,.821,.747,1.026)
  box(felt,-.339,h-.992,z+.293,3.013,.172,.318)
  if(!fine)return
  for(const k of hands){
    const x=k<0?-1.537:.968
    for(const m of hands){
      const q=z+m*.298
      box(iron,x,h-.039,q,.286,.107,.321)
      box(nickel,x,h-.297,q,.067,.547,.073)
      box(gun,x,h-.393,q,.147,.133,.186)
    }
    box(steel,x,h-.69,z,.102,.608,.919)
    box(blue,x,h-.685,z+.461,.061,.563,.028)
  }

  // Split inlet, slotted drip rail and two buried lips on each guide.
  // Open slots reveal a dark staggered throat rather than painted lines.
  box(pack,-.276,h-.703,z+.429,2.268,.381,.087)
  for(let i=0;i<3;i++){
    const y=h-.527-.112*i
    const left:V=[-1.433,y-.084,z+.521],right:V=[.874,y-.084,z+.521]
    t.face([[-1.433,y,z+.464],[.874,y,z+.464],right,left],i===2?jacket:porcelain,[0,1,1])
    t.face([left,right,[.874,y-.113,z+.46],[-1.433,y-.113,z+.46]],steel,[0,-1,1])
  }
  for(const x of [-1.403,.844,-.613]){
    box(iron,x,h-.709,z+.484,.044,.427,.102)
    box(nickel,x,h-.732,z+.531,.029,.268,.033)
  }
  box(steel,-.366,h-1.004,z+.467,3.032,.056,.078)
  for(let j=0;j<3;j++){
    const q=z+.144+.113*j
    const r:V=[1.082,h-1.112,q+.02],l:V=[-1.78,h-1.112,q+.02]
    t.face([[-1.78,h-1.031,q-.013],[1.082,h-1.031,q-.013],r,l],j===0?steel:jacket,[0,-1,1])
    t.face([r,l,[-1.78,h-1.08,q+.062],[1.082,h-1.08,q+.062]],iron,under)
  }
  box(blue,-.383,h-.983,z-.297,3.221,.148,.18)
  t.pipe(nickel,[-2.529,h-.89,z-.418],[-2.529,h-.797,z-.574],.06,8)
  box(sock,-2.426,h-.816,z-.398,.343,.229,.208)
  box(gun,-2.269,h-.849,z+.4,.246,.104,.139)
  box(steel,-2.236,h-.83,z+.479,.128,.053,.036)

  // Fan end. Four spring fasteners retain a square inspection plate.
  box(pack,1.552,h-.692,z+.519,.675,.583,.059)
  box(jacket,1.553,h-.691,z+.548,.637,.539,.059)
  box(iron,1.557,h-.652,z+.579,.393,.214,.057)
  for(let j=0;j<3;j++)box(steel,1.559,h-.716+.063*j,z+.609,.321,.023,.042)
  for(const k of hands)for(const m of hands){
    const x=1.552+k*.251, y=h-.696+m*.213
    t.pipe(steel,[x,y,z+.57],[x,y,z+.592],.022,6)
  }
  box(brass,1.518,h-.861,z+.579,.227,.049,.023)
  box(seal,1.573,h-1.07,z-.144,.634,.069,.411)
  // The impeller service hatch is captive. A gloved hand can open
  // the bail below the centre split without releasing the drive end.
  for(const k of hands){
    box(jacket,1.573+k*.15,h-1.106,z-.144,.285,.026,.362)
    box(iron,1.572+k*.104,h-1.127,z-.161,.061,.065,.034)
    box(nickel,1.575+k*.237,h-1.116,z-.039,.036,.026,.077)
  }
  box(steel,1.571,h-1.157,z-.16,.217,.025,.032)
}
