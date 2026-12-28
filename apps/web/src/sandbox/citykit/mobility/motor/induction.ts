import type { V, Coating } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Car, sides, steel, iron } from '../../../urban/fleet/schedule'
import { duct, black, rubber, panel, edge, bronze, sheet } from './die'

const core=metal.grate(0x323b3e)
const nickel=metal.turned(0x90928e)
const ceramic=metal.ceramic(0xb9b7a9)
const oxidised=metal.satin(0x895739)
const screen=metal.grate(0x252e34)
type Section=[number,number]
type Slot=[number,number] // chord endpoints
type Trace=[number,number,number] // radial, axial, exposure

/** Clip a blade to the convex perimeter at its leading edge. Use the
 * narrower of its two chords so the end tabs land within the frame. */
function chord(outline:Section[], v:number, r:number, vertical:boolean):Slot {
  const axis=vertical?0:1,along=1-axis
  let left=-Infinity,right=Infinity
  for(const sign of sides) {
    const y=v+sign*r
    let a=Infinity,b=-Infinity
    for(let i=0;i<outline.length;i++){
      const p=outline[i],q=outline[(i+1)%outline.length]
      if((p[axis]>y)===(q[axis]>y))continue
      const x=p[along]+(q[along]-p[along])*(y-p[axis])/(q[axis]-p[axis])
      a=Math.min(a,x)
      b=Math.max(b,x)
    }
    left=Math.max(left,a)
    right=Math.min(right,b)
  }
  return [left,right]
}

// Press brake with two returns. Cross section is constant along its
// entire length, including the cut ends visible through the coast grille.
function vane(b:Car, vertical:boolean, [lo,hi]:Slot, v:number, d:number,
  scale:number, paint:Coating, rim:Coating) {
  const p:Trace[]=b.fine?
    [[-.27,.183-d,0],[-.19,.021,0],[.04,.003,1],[.17,0,2],[.29,.004,1],[.29,.009,0],[-.08,.026,0]]:
    [[-.2,.185-d,0],[-.17,.017,1],[.18,0,2],[.27,.008,0]]
  // Close the stamped fold with an inclined web. Split the upper
  // return and mounting tongue into strictly convex regions.
  const point=(u:number,w:number,e:number):V=>vertical?
    [v+scale*w,u,b.nose-d-e]:[u,v+scale*w,b.nose-d-e]
  const dir:V=vertical?[0,1,0]:[1,0,0]
  const profile=(u:number)=>p.map(([w,e])=>point(u,w,e))
  const a=profile(lo),c=profile(hi)
  for(let j=0;j<p.length;j++){
    const k=(j+1)%p.length
    const dy=(p[k][0]-p[j][0])*scale,dz=p[j][1]-p[k][1]
    const normal:V=vertical?[-dz,0,dy]:[0,-dz,dy]
    sheet(b,p[j][2]===2?rim:p[j][2]?paint:iron,a[j],c[j],c[k],a[k],normal)
  }
  const strips=b.fine?[[0,1,6],[1,2,3,4,5,6]]:[[0,1,2,3]]
  for(const row of strips){
    b.t.face(row.map(k=>a[k]),panel,[-dir[0],-dir[1],0])
    b.t.face(row.map(k=>c[k]),panel,dir)
  }
}

/** A dry exchanger, impingement separator or insulated radiator fits
 * the same body hard points. Its top, bottom and sides use the actual
 * opening, so the packet works on both saloon and estate pressings. */
export function induction(b:Car) {
  const {t,fine,mid,theme,nose}=b
  const long=b.model===4,d=long?.029:.018
  const dry=theme==='badlands',ice=theme==='ice'
  const mouth:Section[]=long?
    [[-.308,.698],[-.308,.548],[-.204,.444],[.204,.444],[.308,.548],[.308,.698]]:
    [[-.561,.302],[-.483,.224],[.483,.224],[.561,.302],[.421,.468],[-.421,.468]]
  const aperture=duct(b,1,mouth,long?steel:b.accent,0,d)
  const lip:Section[]=aperture.map(([x,y])=>[x,y])
  const xMin=Math.min(...lip.map(p=>p[0])),xMax=-xMin
  const low=Math.min(...lip.map(p=>p[1])),high=Math.max(...lip.map(p=>p[1]))
  const y=(low+high)*.5,h=high-low
  const at=(u:number,v:number,e:number):V=>[u,v,nose-e]
  const grab:Section[]=lip.map(([x,v])=>[x*.985,y+(v-y)*.973])
  const c=(u:number,thick:number,vertical=false)=>chord(grab,u,thick,vertical)
  // A recessed woven matrix. Brass return headers feed the rows
  // between the independently retained blades in the access frame.
  const face=grab.map(([u,v])=>at(u,v,.178))
  t.face(face,ice?panel:dry?screen:core,[0,0,1])
  for(let j=0;j<face.length;j++) {
    const k=(j+1)%face.length
    const out:V=[face[k][1]-face[j][1],face[j][0]-face[k][0],0]
    sheet(b,black,face[j],face[k],aperture[k],aperture[j],out)
  }
  if(mid){
    for(const s of sides) {
      const a=s*xMax*(long?.594:.673)
      const [l,r]=c(a,.009,true)
      t.box(black,at(a,(l+r)*.5,.152),[.03,r-l-.008,.088])
      if(fine) {
        t.pipe(dry?oxidised:steel,at(a,l+.007,.111),at(a,r-.007,.111),.012,10)
        for(const v of [l+.02,r-.02])
          t.pipe(nickel,at(a,v-.006,.111),at(a,v+.006,.111),.014,10)
      }
    }
    if(fine) {
      const n=long?14:27
      for(let i=1;i<n;i++){
        const x=xMin+(xMax-xMin)*i/n
        const [l,r]=c(x,.004,true)
        t.box(i%5===0?panel:black,at(x,(l+r)*.5,.173),[.005,r-l-.024,.017])
      }
    }
  }
  const count=dry?(fine?(long?8:13):mid?(long?6:9):5):
    ice?(mid?3:2):fine?5:mid?4:3
  const min=dry?xMin:low
  const pitch=((dry?xMax:high)-min)/count
  const front=d+(dry?.039:ice?.033:.03)
  for(let j=0;j<count;j++){
    const v=min+(j+.5)*pitch
    const [lo,hi]=c(v,.311*pitch,dry)
    vane(b,dry,[lo,hi],v,front,pitch*(ice?1.04:dry?.86:.93),
         ice?b.livery:dry?black:panel,ice?edge:dry?oxidised:steel)
  }
  if(!mid)return
  if(dry){
    // A removable sand knife divides the bank above the sludge tray.
    const v=y-h*.209
    const [a,z]=c(v,.009)
    t.box(iron,at((a+z)*.5,v,front-.004),[z-a,.018,.023])
    if(fine){
      t.box(edge,at((a+z)*.5,v+.004,front-.015),[z-a-.015,.005,.007])
      for(const u of [-.76,-.34,.34,.76])
        t.pipe(nickel,at(z*u,v,front-.012),at(z*u,v,front-.023),.006,6)
    }
  }else if(ice) {
    // Side actuator with a heated return on the opposite jamb.
    const x=-xMax*.531
    t.box(rubber,at(x,y,front-.002),[.049,h-.019,.046],.006)
    t.box(steel,at(x,y,front-.024),[.033,h-.034,.014],.003)
    for(let j=0;j<count;j++) {
      const v=low+(j+.5)*pitch
      t.pipe(panel,at(x,v,front-.023),at(x,v,front-.036),.012,fine?10:6)
      if(fine)t.pipe(nickel,at(x,v,front-.031),at(x,v,front-.038),.006,6)
    }
    t.pipe(bronze,at(-x,low+.016,front),at(-x,high-.014,front),.008,fine?10:6)
    if(fine)for(const s of sides)t.box(ceramic,at(-x,y+s*h*.366,front),[.029,.015,.027],.004)
  }else{
    // The comb discharges at the bottom of the rain channels.
    for(const s of sides) {
      const x=s*xMax*.341
      t.box(black,at(x,y,front+.005),[.013,h-.024,.031])
      if(fine)t.box(nickel,at(x,y,front-.009),[.005,h-.046,.006])
    }
  }
}
