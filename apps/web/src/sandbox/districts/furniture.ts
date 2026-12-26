import { cross, sub, unit, Y, Z, type Coating, type Shell, type V } from '../vessel/geometry'
import { sides, up } from './engineering'

const trim:Coating=[0x969e9d,.319,21]
const graphite:Coating=[0x38434a,.442,21]
const seal:Coating=[0x182127,.74,22]
const stitch:Coating=[0x796350,.692,22]
const foot:Coating=[0x323a40,.374,21]
const saddle:Coating=[0x945738,.572,14], cloth:Coating=[0x325261,.662,22]

// Pressed shells mount on a shared load beam. The upholstery has a rolled
// perimeter, indented seams and curved lumbar support. The pilot module uses
// the same hip and rail datums as the neighbourhood passengers.
export const seatPitch=.687
export const hipHeight=.684
const angles=[-1,-.974,-.922,-.803,-.62,-.49,-.38,0,.38,.49,.62,.803,.922,.974,1]
const sweep=[-1,-.982,-.92,-.818,-.65,-.47,-.292,.045,.419,.682,.821,.92,.982,1]
function cushion(g:Shell,material:Coating,x:number,z:number,back:boolean) {
  const point=(u:number,v:number):V=>{
    const U=Math.abs(u),V=Math.abs(v)
    const h=.296-(back?.027*(v+1)*.5:0)
    const w=h-.034*Math.pow(V,8)
    const crease=(q:number)=>Math.exp(-Math.pow((q-.469)*13,2))
    const bevel=(q:number)=>1-Math.sqrt(Math.max(0,1-Math.pow(q,12)))
    const rolled=.053*(bevel(U)+bevel(V))
    const border=1.-Math.exp(-25*(1-U)*(1-V))
    const compression=.013*crease(U)*border+.019*(1-u*u)*border
    if(back){
      const y=.988+v*.294
      const support=.027*Math.exp(-Math.pow((v+.39)*2.97,2))
      return [x+u*w,y,z+.072+.201*(y-.682)+rolled+compression-support]
    }
    return [x+u*w,hipHeight+.032-.023*v+(.015*U*U-compression-rolled),z-.048+v*.229]
  }
  const stride=angles.length
  const axis=back?[0,0,-1] as V:Y
  for(let j=0;j<sweep.length;j++)for(let i=0;i<stride;i++){
    const u=angles[i],v=sweep[j]
    const right=sub(point(angles[Math.min(i+1,stride-1)],v),point(angles[Math.max(i-1,0)],v))
    const along=sub(point(u,sweep[Math.min(j+1,sweep.length-1)]),point(u,sweep[Math.max(0,j-1)]))
    const n=unit(cross(along,right))
    const id=g.vertex(point(u,v),n,material)
    if(i&&j)g.idx.push(id-stride-1,id-stride,id,id-stride-1,id,id-1)
  }
  // Bring the cloth around the rolled edge of the carrier, with the
  // underside closed by its own injection moulding.
  const ring:V[]=[]
  for(let i=0;i<stride;i++)ring.push(point(angles[i],-1))
  for(let j=1;j<sweep.length;j++)ring.push(point(1,sweep[j]))
  for(let i=stride-2;i>=0;i--)ring.push(point(angles[i],1))
  for(let j=sweep.length-2;j>0;j--)ring.push(point(-1,sweep[j]))
  const close=([a,b,d]:V):V=>back?[a,b,z+.182+.201*(b-.682)]:[a,.567,d]
  const underside=ring.map(close)
  for(let i=0;i<ring.length;i++){
    const j=(i+1)%ring.length
    const toward=cross(axis,sub(ring[j],ring[i]))
    g.face([ring[i],ring[j],underside[j],underside[i]],material,toward)
  }
  // A fan from the edge creates zero-area triangles along both rails.
  const centre=close(point(0,0))
  for(let i=0;i<ring.length;i++){
    g.face([centre,underside[i],underside[(i+1)%ring.length]],graphite,back?Z:[0,-1,0])
  }
}

function arm(g:Shell,x:number,z:number) {
  g.loft(graphite,[
    [-.029,.031,.211,.021,0,.003],[-.022,.036,.234,.022],
    [.022,.036,.234,.022],[.029,.031,.211,.021,0,.003]
  ],[x,.855,z])
  g.loft(seal,[
    [-.026,.016,.203,.014],[-.018,.024,.215,.018],
    [.018,.024,.215,.018],[.026,.016,.203,.014]
  ],[x,.888,z-.003])
  // Forged Y-branch. Recess the pivot in a turned collar on each side.
  for(const s of sides){
    g.beam(trim,[x,.584,z+.023],[x,.847,z+.023+s*.142],.039,.036,.009)
    const ax:[V,V,V]=[[s,0,0],Y,[0,0,s]]
    g.turn(trim,[x,.582,z+.023],[[.015,.033],[.027,.033],[.03,.027],[.03,.017],[.025,.017],[.025,0]],12,ax)
    g.turn(foot,[x,.582,z+.023],[[.027,.013],[.031,.012],[.031,0]],6,ax)
  }
}

export function seating(g:Shell,x:number,z:number,individual:boolean){
  g.loft(graphite,[[-1.713,.065,.09,.026],[1.713,.065,.09,.026]],[x,.446,z])
  for(const s of sides){
    const i=x+s*1.271
    g.loft(foot,[[.161,.226,.289,.066],[.188,.236,.298,.072],[.211,.22,.283,.054]],[i,0,z],up)
    g.loft(trim,[[.211,.14,.22,.042],[.229,.137,.207,.047],[.356,.093,.111,.031],[.417,.117,.093,.033]],[i,0,z],up)
    for(const a of sides)for(const b of sides){
      const center:V=[i+a*.157,.207,z+b*.186]
      g.turn(trim,center,[[0,.026],[.009,.027],[.012,.024],[.012,0]],12,up)
      g.turn(graphite,center,[[.011,.015],[.026,.015],[.028,.013],[.028,0]],6,up)
    }
    g.turn(trim,[x+s*1.704,.448,z],[[0,.052],[.017,.052],[.021,.047],[.021,0]],16,[[s,0,0],Y,[0,0,s]])
  }
  for(let j=-2;j<=2;j++){
    const a=x+j*seatPitch
    const shell=individual?trim:graphite
    g.loft(shell,[[.493,.188,.133,.041],[.527,.3,.212,.061],[.584,.309,.231,.054]],
      [a,0,z-.042],up)
    // Here the section width axis is -Z. A negative offset leans away
    // from the passenger, staying within the 412 mm rear keep-out.
    g.loft(shell,[[.541,.268,.048,.022],[.627,.307,.061,.031,0,-.021],
      [.763,.307,.053,.021,0,-.052],[1.201,.283,.047,.026,0,-.141],
      [1.286,.279,.04,.019,0,-.153],[1.313,.253,.031,.019,0,-.157]],
      [a,0,z+.178],up)
    for(const s of sides) {
      g.beam(trim,[a+s*.273,.555,z+.079],[a+s*.263,.666,z+.187],.041,.055,.011)
      g.pipe(trim,[a+s*.173,.497,z-.101],[a+s*.173,.551,z-.101],.028,10)
    }
    cushion(g,individual?cloth:saddle,a,z,false)
    cushion(g,individual?cloth:saddle,a,z,true)
    // Narrow pull tab on the front underside.
    g.box(stitch,[a+.14,.572,z-.267],[.038,.025,.032],.005)
  }
  const gaps=individual?6:2
  for(let i=0;i<gaps;i++)arm(g,x+5*seatPitch*(i/(gaps-1)-.5),z-.036)
}
