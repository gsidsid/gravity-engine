import { type V, Y } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Patch, folded, ink, ivory, lime, mortar, ochre, paper, pulp, rear, sides } from './vergeKit.ts'
import { bundle, docket, tin } from './detritus.ts'

const wet = metal.grit(0x5c503f), liner = metal.grit(0x958469)
const tape = metal.satin(0x8f7448), kraft = metal.grit(0xb09a73)

// Remains of a double-wall delivery carton. One long side has buckled,
// and both severed leaves retain the tape split down the centre.
function carton(p: Patch, x: number, z: number, a: number, size: number) {
  const {fine,dry,random,t} = p
  const ca = Math.cos(a), sa = Math.sin(a)
  const pt = (u: number,h: number,v: number): V =>
    [x + size*(ca*u + sa*v),h*size,z + size*(ca*v - sa*u)]
  const panel = dry ? pulp : liner, stain = dry ? folded : wet
  const h = dry ? .189 : .143
  const floor: V[] = [pt(-.238,0,-.149),pt(.238,0,-.149),pt(.238,0,.149),pt(-.238,0,.149)]
  const rim = [pt(-.255,h,-.147),pt(.18,h*.601,-.102),pt(.261,h*.88,.142),pt(-.249,h,.166)]
  const project = (dx:number,dz:number):V => [dx*ca+dz*sa,0,dz*ca-dx*sa]
  // Fold the bottom flaps against the floor, with the top edge torn
  // through the centre of one, leaving a thin strip of exposed liner.
  paper(p,floor[0],floor[1],pt(.221,.016,.036),pt(-.213,.021,.035),stain,folded)
  paper(p,floor[2],floor[3],pt(-.201,.018,.041),pt(.206,.009,.039),panel,folded)
  for (let k=0;k<4;k++) {
    const j=(k+1)%4
    const n=project([0,1,0,-1][k],[-1,0,1,0][k])
    const inside=n.map(x=>-x) as V
    for(const q of [[floor[k],floor[j],rim[j]],[floor[k],rim[j],rim[k]]]) {
      t.face(q,k===0?stain:panel,n)
      t.face(q,folded,inside)
    }
  }
  const l=pt(-.254,.071,-.281),r=pt(.159,.014,-.211)
  paper(p,rim[0],rim[1],r,l,panel,folded)
  paper(p,rim[1],rim[2],pt(.354,h*1.223,.122),pt(.296,h*1.113,-.081),stain,pulp)
  const a1=pt(-.023,h*.691,.29), b1=pt(.224,h*.535,.273)
  const torn:V = rim[3].map((x,i)=>x*.63+rim[2][i]*.37) as V
  paper(p,torn,rim[2],b1,a1,panel,folded)
  paper(p,rim[3],torn,pt(-.091,h*.868,.215),pt(-.238,.023,.258),stain,pulp)
  paper(p,rim[0],rim[3],pt(-.118,h*1.21,.162),pt(-.109,h*1.069,-.125),pulp,stain)
  if(!fine)return
  // Work directly in the two triangles. This keeps the air waybill
  // and the torn handling band wrapped to the crumpled faces.
  function on(u:number,v:number,off:number):V {
    return floor[3].map((x,i)=>x+u*(rim[3][i]-x)+v*(rim[2][i]-x)+off*project(0,1)[i]) as V
  }
  const normal=project(0,1)
  t.face([on(.231,.049,0),on(.226,.406,.001),on(.504,.389,.001),on(.517,.055,0)],ivory,normal)
  for(let i=0;i<18;i++) {
    const f=.079+i*.016,r=f+.004+.009*random(i+606)
    t.face([on(.28,f,.00012),on(.28,r,.0019),on(.44,r,.0019),on(.44,f,.00012)],ink,normal)
  }
  const seal=(u:number,v:number,d:number):V=>rim[0].map((x,i)=>
    x+u*(rim[1][i]-x)+v*(l[i]-x)+(i===1?d:0)) as V
  t.face([seal(.37,.062,-.002),seal(.457,.051,.002),seal(.458,.505,.002),seal(.371,.51,-.002)],tape,Y)
  for(const s of sides) {
    // Bent staples on the half with the less damaged hem.
    const v=-.051+s*.039
    t.pipe(mortar,pt(-.255,.094,v),pt(-.22,.094,v+.012),.003,5)
  }
  t.face([pt(-.258,h*.4,-.142),pt(-.203,h*.411,-.143),pt(-.205,h*.697,-.151),pt(-.242,h*.696,-.151)],ink,rear)
}

// A cluster has a physical source. These occupy the narrow service
// margin at the kerb. They are never dispersed over the whole pavement.
export function cartons(p:Patch) {
  const {edition,dry,fine,random,particle}=p
  const scatter=(x:number,z:number,stretch:number)=>{
    for(let i=0;i<(fine?19:6);i++){
      const r=random(318+i), a=random(154+i)*Math.PI*2
      const width=.008+random(i+972)*.018
      particle(x+stretch*r*Math.cos(a),z+.124*r*Math.sin(a),width,.004+.32*width,
        i+834,[ink,lime,dry?ochre:folded,pulp][i%4])
    }
  }
  if(edition===0){
    if(dry){
      carton(p,-.217,-.118,-.278,1.117)
      tin(p,.396,.143,-.367,1.193,31)
      docket(p,.462,-.139,.613,.132,7,true)
    }else{
      carton(p,.187,-.087,.206,.922)
      docket(p,-.301,-.174,-.374,.113,124)
      docket(p,-.451,-.011,.436,.15,157,true)
    }
    scatter(.053,.091,.551)
  }else if(edition===1){
    if(dry){
      bundle(p,-.259,-.112,.253,357)
      bundle(p,.146,-.111,.181,529)
      carton(p,.573,-.094,-.458,.549)
      docket(p,-.097,.239,1.317,.127,741)
    }else{
      bundle(p,.12,-.093,.236,799)
      carton(p,-.413,-.153,.326,.78)
      tin(p,-.436,.119,.653,.954,63)
    }
    scatter(dry?-.369:.173,.211,.327)
  }else{
    if(dry){
      tin(p,-.351,-.119,.371,.968,134)
      tin(p,-.168,-.164,-1.187,1.095,236)
      bundle(p,.276,-.111,.185,247)
      docket(p,-.063,.074,-.967,.143,72,true)
      docket(p,.587,-.083,.529,.107,19)
    }else{
      tin(p,.164,-.086,.782,.896,24)
      docket(p,-.102,-.037,-.247,.17,12)
      docket(p,.319,.138,.49,.109,91)
      docket(p,-.398,-.232,.837,.092,32,true)
    }
    scatter(-.2,.037,.373)
  }
}
