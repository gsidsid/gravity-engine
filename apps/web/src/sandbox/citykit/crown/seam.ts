import { hatch } from './service'
import { metal } from '../../port/metalwork'
import { type Axes, type Coating, type V, mul } from '../../vessel/geometry'
import { type Shop, seal, charcoal, zinc, steel, iron, copper, cast, caution } from './shop'

export type Stock = 'sill' | 'back' | 'roof' | 'fin' | 'window' | 'ridge' | 'shade' | 'split'
export type Edge = [depth:number,height:number,stock:Stock]
export type Section = {
  a: Shop
  left: number
  right: number
  bays: number
  phase: number
  tint: Coating
  top: number
  lights: boolean
}

const weathered=metal.grit(0x565955)
const slate=metal.enamel(0x465559)
const oldGlass=metal.glass(0x394b51)

// Flat service strips sit between the standing seams. The removable lids
// over the actuator and the heater feeds leave both edge collars exposed.
function ridge(frame:Section,x:number,y:number,z:number,w:number,d:number){
  const { a, phase }=frame
  const { cold,hot,near,block }=a
  const pieces=Math.max(1,Math.round(w/(cold?5.62:hot?8.4:6.63)))
  const step=(w-.32)/pieces, length=step-.14
  const center=z+d*.5
  const bed=d-.241
  const accent=hot?a.insulator:cold?copper:zinc
  for(let i=0;i<pieces;i++){
    const u=x+(i+.5-pieces*.5)*step, tag=(i+phase)%5
    const cover=tag===1?a.band:tag===3?weathered:cold?a.paint:slate
    if(!near)block(cover,u,y+.046,center,length,.092,bed)
    else if(tag===2||tag===4){
      hatch(a,u,center,y,length,bed,cover,.099)
    } else {
      const row=center+(cold?1:-1)*bed*.368
      block(cover,u,y+.027,center,length,.054,bed)
      block(accent,u,y+.076,row,length-.074,.051,bed*.071)
      const v=center+(cold?-1:1)*bed*.098
      block(charcoal,u-length*.094,y+.056,v,length*.676,.031,bed*.614)
      const blades=Math.min(7,Math.max(3,Math.floor(bed/.26)))
      for(let j=0;j<blades;j++) {
        const pos=v+bed*((j+.5)/blades-.5)*.57
        block(j?cast:accent,u-length*.094,y+.085,pos,length*.634,.053,bed*.239/blades)
      }
      block(a.seam,u+length*.355,y+.064,v,length*.138,.073,bed*.49)
      block(tag===0?a.light:accent,u+length*.39,y+.098,v,length*.018,.017,bed*.337)
    }
  }
}

// Stiles and caps are measured normal to the glazed plane. The glass and
// cladding occupy the full bounded faces. No glass layer is painted on
// top of a duplicate wall, and each gasket masks one shared butt joint.
function course(frame:Section,start:Edge,end:Edge,i:number) {
  const { a, left, right, bays, tint, phase, lights }=frame
  const { near, hot, cold, lod, v, u, at, g }=a
  const [z,y,kind]=start,[Z,Y]=end
  const length=Math.hypot(Y-y,Z-z), c=(Z-z)/length, s=(Y-y)/length
  const normal:V=[-s*v[0],c,-s*v[2]]
  const axes:Axes=[u,normal,[c*v[0],s,c*v[2]]]
  const point=(x:number,t:number,b=0)=>at(x,y+s*t+c*b,z+c*t-s*b)
  const plank=(m:Coating,x:number,t:number,b:number,w:number,d:number,h:number)=>
    g.box(m,point(x,t,b),[w,h,d],0,axes)
  const width=right-left,x=(left+right)*.5
  const glass=kind==='window'||kind==='shade'||kind==='split'
  const cover=kind==='roof'||kind==='fin'
  const vertical=kind==='back'||kind==='sill'
  const n=lod && (glass||cover||vertical&&near) ? bays:1,pitch=width/n
  const joint=near?.057:.117
  const base=glass?tint:kind==='fin'?a.band:kind==='back'?a.seam:kind==='sill'?cast:
    kind==='ridge'?iron:a.paint
  for(let j=0;j<n;j++) {
    const l=left+j*pitch,r=l+pitch
    const code=(i*11+j*39+phase*13)%71
    const coat=code%13===3&&glass?oldGlass:
      code%11===2&&cover?weathered:code%13===7&&vertical?slate:base
    g.face([point(l,0),point(r,0),point(r,length),point(l,length)],coat,normal)
    if(!lod||vertical||n===1||length<.327)continue
    const raised=glass?joint:joint*.69
    // Each change of rake has its own transverse seal. Stop the presses
    // short of one another inside the connection, including at the ridge.
    if(l>=left+.001) {
      const width=raised+i*.003
      plank(j%4?zinc:a.seam,l,length*.5,.013,width,length-.114,.062)
      if(near&&glass&&length>1.31){
        plank(iron,l,length*.5,.048,width*.343,length-.249,.021)
        const marker=code%3===0?a.band:steel
        plank(marker,l,length*.185,.051,width*1.442,.143,.033)
      }
    }
    if(!near||length<1.14)continue
    const center=l+pitch*.5
    if(glass) {
      // Staggered route for the heater and compressed gasket.
      const clean=(kind==='window'||kind==='split')&&!hot
      const runs=clean ? Math.min(4,Math.floor(length/(cold?1.327:1.935))) :
        Math.min(9,Math.max(3,Math.round(length/.792)))
      for(let k=1;k<=runs;k++) {
        const t=length*k/(runs+1)
        const rail=clean?(cold&&k===1?copper:cast):k%4?a.paint:a.band
        plank(rail,center,t,clean?.019:.055,pitch-.071,clean?.024:.216,clean?.057:.134)
      }
    }else if(cover) {
      if(j%4===1&&length>1.813){
        // A hinged plenum with real louvre blades along the short run.
        plank(charcoal,center,length*.322,.017,pitch*.687,.286*length,.059)
        const fins=Math.min(9,Math.max(3,Math.round(.232*length/.173)))
        for(let k=0;k<fins;k++)plank(k===0?a.band:zinc,center,length*(.221+.202*(k+.5)/fins),.062,
          pitch*.649,.103*length/fins,.069)
      }else {
        plank(cast,center-pitch*.312,length*.5,.017,pitch*.016,length-.147,.047)
        plank(cast,center+pitch*.312,length*.5,.017,pitch*.016,length-.147,.047)
      }
    }
  }
  if(lod&&kind==='ridge'&&length>.71)ridge(frame,x,y,z,width,length)
  // A counterweight line opens the two bands of flat nursery glazing.
  // The split across the centre is also the access walk for the drives.
  if(lod&&kind==='split'&&length>1.472) {
    const run=Math.min(.875,length*.236), q=z+length*.424
    a.block(iron,x,y+.029,q,width-.073,.103,run)
    const step=width/bays
    for(let j=0;j<bays;j++){
      const u=left+step*(j+.5)
      a.block((j+phase)%4===0?a.band:cast,u,y+.088,q,step-.067,.039,run*.89)
      if(!near)continue
      a.block(zinc,u,y+.109,q-run*.383,step-.133,.021,run*.058)
      if((j+phase)%3===1) {
        a.block(iron,u,y+.116,q,step*.541,.033,run*.514)
        a.block(steel,u+step*.058,y+.129,q,step*.239,.024,run*.178)
      }else{
        const d=run*.751
        for(const k of [-1,0,1]){
          const z=q+d*(k*.258+.047)
          a.block(k===1?steel:weathered,u,y+.108,z,step*.889,.012,run*.056)
        }
      }
    }
  }
  if(!lod||kind==='ridge'||kind==='split')return
  if(vertical){
    if(!near||length<.611)return
    const light=kind==='sill'&&lights
    const t=length*(kind==='sill'?.412:.617)
    const h=Math.min(.127,length*.181)
    plank(iron,x,t,.013,width-.155,h,.054)
    const count=Math.min(16,Math.max(2,Math.floor(width/4.64)))
    for(let j=0;j<count;j++) {
      const q=x+width*((j+.5)/count-.5)
      plank(light&&(j+phase)%4===1?a.light:seal,q,t,.039,width*.688/count,h*.464,.02)
    }
  } else if(length>.277){
    for(const side of [-1,1]) {
      const width=.116+i*.003
      const q=side<0?left+width*.5+.009:right-width*.5-.009
      plank(cold?a.insulator:iron,q,length*.5,.014,width,length-.119,.077)
      if(near && length>.717)
        plank(side<0?a.band:caution,q,length*.297,.056,width*.81,.237,.016)
    }
  }
}

export function join(frame:Section,line:Edge[]) {
  const { a, left, right, top }=frame
  const { g, at, u, lod, near }=a
  for(const side of [-1,1]){
    const x=side<0?left:right
    const profile=line.map(([z,y])=>at(x,y,z))
    g.face(profile,side===1?a.seam:a.paint,mul(u,side))
  }
  for(let j=1;j<line.length;j++)course(frame,line[j-1],line[j],j)
  if(!lod)return
  // Ridge straps protect the seal without rounding the folded section.
  const length=right-left,x=(left+right)*.5
  for(let i=1;i<line.length-1;i++){
    const [z,y]=line[i], high=Math.abs(top-y)<1e-6
    const coat=high?a.cold?a.insulator:steel:i%2?a.seam:zinc
    const w=high?.117:.083
    a.block(coat,x,y+(high?.04:.012),z,length+.072,w+.074,w)
    if(!near||!high)continue
    a.block(iron,x,y+.136,z,length-.115,.017,.054)
    const n=Math.max(1,Math.round(length/4.75))
    for(let k=0;k<=n;k++) {
      const q=left+.133+(length-.266)*k/n
      a.block(k%4===0?a.band:zinc,q,y+.125,z,.123,.059,.172)
    }
  }
}
