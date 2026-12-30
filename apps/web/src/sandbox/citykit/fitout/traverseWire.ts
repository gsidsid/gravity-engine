import { frostLink } from './kilnWet.ts'
import { metal } from '../../port/metalwork'
import { type Coating, X, Y, Z } from '../../vessel/geometry'
import { brass, felt, gun, hands, iron, nickel, oxide, seal, steel } from './supportsKit.ts'
import type { Run } from './traversePlan.ts'

const flex=metal.elastic(0x343536), copper=metal.satin(0x876749)
const braid=metal.elastic(0x494f4e), kraft=metal.grit(0x958461)
type Course=[number,number,number,number,number,number]
const reach=2.423

// Keep the conductors continuous through each span. The glands are
// horizontal. Extra vertical section on the slope compensates for the
// angle of the jacket. The slack differs between power and comms feeds.
function cable(a:Run,m:Coating,y:number,low:number,z:number,r:number,lean:number,n:number){
  const {t}=a
  const span:Course[]=[]
  const k=1.12,depth=(y-low)/(Math.cosh(k)-1)
  const gland=reach+.197*lean
  for(let j=0;j<=n;j++){
    const u=2*j/n-1,x=gland*u
    const slope=k*depth*Math.sinh(k*u)/gland
    span.push([x,r*Math.hypot(1,slope),r,a.fine?r*.577:0,low+depth*(Math.cosh(k*u)-1),z+u*lean])
  }
  t.loft(m,span)
}

// A shallow galvanised basket above the leads. Rolled edges and the
// inset perforated web use one common bending schedule. Grip a short
// section at the two hangers, leaving the rest accessible from below.
function basket(a:Run){
  const {mode,h,t,cross:z,low,box}=a
  const at=(u:number)=>h-.472-(h-low-.831)*(1-u*u)
  const web:Course[]=[],lip:Course[]=[]
  for(let i=0;i<=6;i++){
    const u=(i-3)/3
    web.push([reach*u,.038,.321,0,at(u),z])
    lip.push([(reach-.033)*u,.079,.036,0,at(u)+.027,z+.317])
  }
  t.loft(mode==='dust'?felt:gun,web)
  t.loft(mode==='dust'?copper:steel,lip)
  for(const q of lip)q[5]-=.634
  t.loft(iron,lip)
  for(const k of hands){
    const x=1.616*k,y=at(x/reach)
    box(iron,x,y-.031,z,.084,.095,.759)
    const cap=(h-.116-y)*.5
    box(steel,x,y+cap,z,.053,2*cap+.023,.062)
    box(gun,x,h-.067,z,.164,.162,.262)
    box(brass,x,y-.054,z+.36,.156,.056,.08)
  }
}

// Make-up air for the kitchen and wet rooms. A reducing branch passes
// over the cable drop. The service panel is towards the air handler
// while the return slits face the clear side of the hall.
function damper(a:Run){
  const {b,t,h,box,s,cross:z}=a
  const x=.83*s,skin=b.ice?steel:b.dry?copper:iron
  t.loft(skin,[
    [-2.455,.163,.314,.036,-.339],[-1.693,.163,.314,.036,-.339],
    [-.831,.227,.407,.058,-.383],[1.219,.227,.407,.058,-.383],
    [1.835,.153,.291,.039,-.33],[2.457,.153,.291,.039,-.33],
  ],[0,h,z])
  for(const k of hands){
    box(gun,k*1.874,h-.274,z,.101,.603,.718)
    box(steel,k*1.875,h-.54,z,.227,.086,.837)
    box(gun,k*1.878,h-.259,z+.345,.168,.418,.139)
  }
  const u=-s*.389
  box(iron,u,h-.588,z,1.154,.122,.868)
  box(felt,u,h-.623,z,1.034,.119,.789)
  for(let j=0;j<4;j++)box(steel,u,h-.682,z-.269+.179*j,1.055,.064,.053)
  box(gun,x,h-.557,z+.336,.707,.207,.316)
  box(steel,x,h-.564,z+.475,.582,.144,.108)
  box(b.ink,x+s*.132,h-.566,z+.526,.218,.101,.037)
  box(b.light,x-s*.151,h-.581,z+.527,.183,.027,.041)
}

// Cantilever saddles for the high-current workshop run. A motor
// isolator and a short switch leg stay on the plant side, away from
// the high-voltage service loop descending at the other end.
function outriggers(a:Run){
  const {t,box,h,b,cross:z,s}=a
  for(const k of hands){
    const x=k*1.749
    box(gun,x,h-.403,z,1.333,.26,.488)
    for(const j of hands){
      const u=z+j*.243
      t.beam(iron,[k*2.398,h-.38,u],[k*1.131,h-.166,u],.115,.11)
      box(j<0?steel:oxide,x,h-.516,u,1.248,.083,.143)
    }
    box(iron,k*1.133,h-.266,z,.192,.564,.62)
    box(steel,k*1.132,h-.551,z,.249,.087,.661)
  }
  const x=s*1.478
  box(oxide,x,h-.313,z+.399,.421,.397,.304)
  box(gun,x,h-.278,z+.554,.356,.209,.073)
  box(b.light,x,h-.274,z+.587,.209,.043,.022)
  t.pipe(seal,[x,h-.467,z+.461],[x+s*.041,h-.867,z+.66],.026,6)
  t.pipe(seal,[x+s*.041,h-.867,z+.66],[s*1.982,h-.952,z+.681],.026,6)
  t.pipe(seal,[s*1.982,h-.952,z+.681],[s*2.541,h-.762,z+.592],.026,6)
  // The separate rear motor circuit has no bundled data cables.
  const v=a.back+1.833*a.span,y=h-.579
  cable(a,flex,y,a.low+.331,v,.068,-.166,7)
  for(const k of hands){
    box(iron,k*2.591,h-.463,v-.166*k,.591,.582,.363)
    box(b.ink,k*2.312,h-.574,v-.166*k,.132,.252,.284)
    box(steel,k*2.61,h-.749,v-.166*k,.515,.101,.397)
  }
}

// The lower return is a spare loop. Both gland stems terminate on the
// underside of the switch enclosure, with rounded sides at the bight.
function reserve(a:Run,x:number,z:number){
  const {t,h,b,box}=a
  const y=h-Math.min(1.535,h-3.864),d=h-.875-y
  const loop:Course[]=[]
  for(let i=0;i<=10;i++){
    const theta=(i/10-.5)*Math.PI*.914
    const slope=Math.min(2.514,d*Math.abs(Math.tan(theta))/.289)
    loop.push([.289*Math.sin(theta),.028*Math.hypot(1,slope),.028,.016,
      d*(1-Math.cos(theta)),0])
  }
  t.loft(b.dry?flex:seal,loop,[x,y,z],[Z,Y,X])
  for(const k of hands){
    const v=z+k*.285
    t.pipe(iron,[x,h-.86,v],[x,h-1.023,v],.062,7,.046)
    t.pipe(b.dry?copper:nickel,[x,h-.936,v],[x,h-.982,v],.068,7)
  }
  box(kraft,x,y,z+.014,.081,.076,.116)
}

// Two independent termination boxes carry the power feed across from
// the switch side. The side facing the aisle has a gasket, hinged cover,
// compression latches and a sight strip. Nothing rides on a duct skin.
function junction(a:Run,k:number){
  const {t,box,h,cross:z,fine,s,b}=a,x=k*2.715
  const power=k!==s
  box(power?iron:b.ink,x,h-.515,z,.704,.797,1.269)
  if(!fine)return
  box(b.dry?oxide:b.ice?steel:gun,x,h-.204,z,.747,.424,1.397)
  box(seal,x-k*.351,h-.661,z,.053,.493,1.219)
  box(power?gun:steel,x,h-.903,z,.612,.087,1.192)
  for(const sign of hands){
    const v=z+.49*sign
    box(iron,x,h-.951,v,.558,.058,.091)
    box(nickel,x-k*.343,h-.705,v,.083,.196,.076)
    box(b.ink,x-k*.229,h-.941,v,.111,.112,.144)
  }
  // A small isolator with a marked throw, offset from the draw bolts.
  const z0=z+(power?-.231:.197),u=x+k*.182
  box(gun,u,h-.953,z0,.192,.067,.286)
  t.pipe(nickel,[u,h-.961,z0],[u,h-1.024,z0],.069,9)
  box(power?b.ink:brass,u,h-1.035,z0,.059,.062,.184)
  box(b.light,u,h-.99,z0-.102,.083,.014,.031)
  if(power)reserve(a,x-k*.167,z)
  else{
    box(felt,x-k*.103,h-.951,z,.292,.037,.791)
    for(const m of hands)box(steel,x-k*.103,h-.972,z+m*.214,.334,.05,.043)
  }
}

export function crossover(a:Run){
  const {t,h,cross:z,box,fine,mode,low,s}=a
  for(const k of hands)junction(a,k)
  if(a.b.id===9&&a.b.ice)return frostLink(a)
  const primary=mode==='dust'?.074:.057
  cable(a,seal,h-.746,low,z+.163,primary,.054,fine?10:4)
  if(mode==='air'&&!fine)box(gun,0,h-.355,z,4.857,.377,.637)
  if(!fine)return
  if(mode==='air')damper(a)
  else if(mode==='dust')outriggers(a)
  else basket(a)
  cable(a,mode==='quiet'?braid:flex,h-.673,low+.125,z-.042,.049,-.05,9)
  cable(a,mode==='dust'?copper:seal,h-.779,low+.068,z-.253,.032,.041,10)
  if(mode==='dust')cable(a,braid,h-.652,low+.537,z-.173,.043,.028,9)
  for(const k of hands){
    for(const [i,[y,v,r]] of [
      [h-.746,z+.163+k*.054,primary],[h-.673,z-.042-k*.05,.049],[h-.779,z-.253+k*.041,.032],
    ].entries()){
      const x=2.394*k,end=(2.246+i*.016)*k
      t.pipe(i?steel:iron,[x,y,v],[end,y-.027,v],r+.042,7,r+.021)
    }
    box(gun,k*2.259,h-.722,z,.083,.336,.669)
  }
  // Strain relief on the low side of the droop. Keep the independent
  // auxiliary lines and their end ferrules visible on either side.
  const x=s*(mode==='air'?.429:mode==='dust'?-.866:.149)
  const y=low+(mode==='dust'?.152:mode==='air'?.039:0)
  box(iron,x,y+.085,z-.043,.087,.338,.563)
  box(steel,x,y-.081,z-.044,.149,.054,.592)
  box(brass,x,y+.086,z+.224,.139,.163,.065)
}
