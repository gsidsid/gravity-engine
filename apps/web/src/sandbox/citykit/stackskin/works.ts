import { outlet } from '../effluent/ports.ts'
import type { Block } from '../../urban/stacks/frame'
import { type V, Y } from '../../vessel/geometry'
import { tile } from '../../port/kit'
import { type Workshop, workshop, bronze, lens, seal, sides, soot, steel } from './workshop.ts'

type Duty = 'scrubber' | 'hoist' | 'array'
type Apron = [level: number, duty: Duty, x: number, z: number,
  width: number, depth: number, rise: number, sections: number]

// The secondary wing carries a supporting column grid of its own. These
// rectangles leave the scheduled terraces and access hatches unobstructed.
// Heights include the safety lights. No additional plot above the crown.
export const aprons: Partial<Record<string, Apron>> = {
  'Shuttle Loom': [144, 'array', 39.52, 10.24, 4.84, 8.18, 13.46, 2],
  'Foundry Walk': [269, 'scrubber', 55.45, -12.356, 12.32, 3.44, 11.66, 2],
  'Print Court': [127, 'hoist', 33.65, 4.32, 6.51, 8.119, 8.74, 1],
  Gantry: [204, 'hoist', 28.65, 7.4, 8.44, 16.87, 12.87, 2],
  'Nine Yards': [237, 'array', 69.6, 13.36, 12.8, 6.76, 16.57, 3],
  'Atlas Hall': [309, 'scrubber', -43.93, -16.9, 9.86, 3.46, 15.38, 2],
  Lighterage: [97, 'hoist', 39.336, 12.753, 20.16, 6.178, 13.6, 2],
  Turbine: [258, 'scrubber', 19.737, 14.275, 24.14, 6.628, 24.36, 3],
  'High Bank': [262, 'array', -60.53, 11.75, 11.34, 7.65, 13.94, 2],
}

// An open bore with a removable liner, darker on the hot inner wall.
// The narrow top lip and all eight changes of direction are real faces.
function chimney(r: Workshop, x: number, z: number, radius: number, lo: number, hi: number, beacon: boolean) {
  const { t, p, lod, fine, at, block, cast, ice, copper, jacket, ink, alloy } = r
  const center = at(x,0,z)
  outlet(t.pos,at(x,hi,z),radius*.683,2)
  const ring = (scale: number, y: number) => {
    const a = scale * radius, b = a * (ice ? .747 : copper ? .562 : .429)
    return [[a,b],[b,a],[-b,a],[-a,b],[-a,-b],[-b,-a],[b,-a],[a,-b]]
      .map(([dx,dz]) => at(x+dx, y, z+dz))
  }
  const bottom = ring(1,lo), rim = ring(1,hi)
  const lip = ring(.748,hi), bore = ring(.748,hi-radius*.624)
  for (let j=0;j<8;j++) {
    const k=(j+1)%8, a=rim[j], c=rim[k]
    const n: V = [(a[0]+c[0])/2-center[0],0,(a[2]+c[2])/2-center[2]]
    t.face([bottom[j],bottom[k],c,a],j===5 ? p.frame : j===1 ? jacket : ice ? p.rib : copper ? p.flank : steel,n)
    if(!lod)continue
    t.face([a,c,lip[k],lip[j]],alloy,Y)
    t.face([lip[j],lip[k],bore[k],bore[j]],soot,[-n[0],0,-n[2]])
  }
  t.face(lod ? bore : rim, seal,Y)
  const band = hi - Math.min(.87,radius*.752)
  if (beacon) {
    const face = z-radius
    block(p.frame,x,face,.354,.431,band,hi+.071)
    block(lens,x,face,.269,.297,hi+.037,hi+.276)
  }
  if (!lod) return
  const d=radius*2.147
  cast(ink,x,z,d,d,band-.197,band+.204,radius*.413,.072)
  const y=lo+(hi-lo)*.429
  cast(soot,x,z,d+.11,d+.087,y,y+.212,radius*.471,.036)
  if (!fine) return
  // Exposed rinse pipe, ceramic sun shield or heated seam.
  const foot=lo+.136, head=band-.21
  block(copper ? p.rib : ice ? alloy : bronze,x,z+radius,copper ? radius*.852 : .19,.201,foot,head)
  for(const level of [lo+.927, y+.323, head-.284])
    block(p.frame,x,z+radius+.073,radius*1.211,.187,level-.086,level+.124)
}

function scrubber(r: Workshop,w:number,d:number,h:number,n:number) {
  const { site, p, cast, block, ice, copper, lod, fine, ink, panel, jacket }=r
  const head=h*(ice ? .492 : copper ? .258 : .194)
  const pitch=w*.883/n, rad=Math.min(d*(ice?.302:copper?.263:.244),pitch*.302)
  const dz=d*(ice ? 0 : copper ? -.065 : .059)
  cast(ice ? jacket : p.frame,0,0,w*.93,d*.864,lod ? .329 : -.047,head,.339,.114)
  if(lod){
    cast(site.cheek,0,0,w*.976,d*.94,-.073,.394,.241)
    const z=d*.432
    panel(tile.vent,copper?0x806352:0x6d7878,0,z+.082,w*.72,.692,head-.39,.097)
    block(ink,0,z+.064,w*.768,.237,head-.424,head-.224)
  }
  for(let i=0;i<n;i++){
    const x=(i-(n-1)/2)*pitch
    const high=i===0 ? h-.276 : h*(ice?.914:copper ? (i===1?.714:.84) : .857)
    chimney(r,x,dz,rad,head-.084,high,i===0)
    if (!lod) continue
    cast(copper ? site.rock : soot,x,dz,rad*2.445,rad*2.351,head-.037,head+.361,rad*.47,.087)
    if(copper){
      block(site.chalk,x,dz+rad,rad*1.17,rad*.316,head+.133,high*.67)
    } else if(ice){
      block(p.frame,x,0,rad*.539,d*.891,head-.091,head+.117)
    }
  }
  if(ice) {
    block(p.frame,0,-d*.402,w*.783,d*.131,head*.384,head+.346)
    if(fine)for(const s of sides)
      block(site.accent,w*.292*s,-d*.439,.54,d*.108,head*.229,head+.551)
  } else if(!copper) {
    // A wash header in front of the risers and a narrow walk over the sump.
    const y=h*.413
    block(p.rib,0,dz+rad,(n-1)*pitch+rad*.762,rad*.524,y,y+.302)
    if(fine){
      block(bronze,0,dz+rad*1.139,(n-1)*pitch+rad*.699,.106,y+.29,y+.448)
      for(const s of sides)
        block(steel,s*(n-1)*pitch*.5,dz+rad*1.137,.103,.126,head-.038,y+.393)
    }
  }
}

// Roof transfer frame with chain hoist, trolley and attached lifting head.
// The insulated machine room replaces the exposed second girder in Ice.
function freight(r:Workshop,w:number,d:number,h:number,n:number) {
  const { site, cast, block, p, ice, copper, jacket, alloy, ink, lod, fine, panel }=r
  const leg=w*.397, shoe=Math.min(w*.111,1.728), rail=d*.282
  const y=h-.209, height=h*.127, underside=y-height
  const x=(n===1 ? -.066 : .109)*w*site.hand
  const liftTop=h*.418, spread=h*.319, width=w*(n===1?.419:.383)
  cast(p.frame,0,0,w*.976,d*.884,-.061,.514,.199,.092)
  for(const side of sides){
    const q=side*leg
    cast(ice ? jacket : site.cheek,q,0,shoe,d*(copper?.684:.743),.432,underside+.147,.192,.043)
    if(!lod)continue
    block(p.frame,q,0,shoe*1.291,d*.773,.467,1.249)
    block(ink,q,d*.349,shoe*.427,d*.132,1.178,underside-.526)
    if(fine){
      block(steel,q,d*.411,shoe*.156,d*.034,1.392,underside-.602)
      for(const k of [.261,.572,.783]){
        const y0=k*underside
        block(p.frame,q,d*.392,shoe*.73,.528,y0,y0+.201)
      }
    }
  }
  if(ice) {
    cast(jacket,0,0,w*.949,d*.803,underside,y,.29,.088)
    block(p.frame,0,d*.389,w*.841,.362,underside+.134,y-.172)
    if(lod)panel(tile.rib,0x879298,0,d*.389+.205,w*.73,underside+.228,y-.298,.074)
  } else {
    for(const side of sides) {
      block(copper ? p.flank : jacket,0,rail*side,w*.951,d*.156,underside,y)
      if (lod) block(ink,0,side*(rail+d*.073),w*.937,.259,y-.356,y-.127)
    }
    if(copper){
      // A high sacrificial screen shields the moving head from grit.
      block(site.chalk,0,-rail,w*.638,d*.183,underside-.778,y-.107)
    }
  }
  block(p.frame,x,0,width*.516,d*.626,underside-.661,underside+.37)
  block(ink,x,0,width,.546*d,spread,liftTop)
  block(copper ? soot : site.rock,x,0,width*.931,d*.477,.452,spread+.129)
  for (const side of sides) {
    const q=x+side*width*.181
    block(steel,q,0,.152,.164,liftTop-.126,underside-.442)
    if(lod) {
      block(seal,x+side*width*.417,0,.228,d*.49,.617,spread+.31)
      block(p.rib,x+side*width*.462,0,.18,.572*d,spread-.161,liftTop+.114)
    }
  }
  block(lens,-leg,rail,.316,.398,y-.082,h)
  if (!lod)return
  panel(tile.equipment,ice?0xc0ced4:copper?0x987053:0x71918c,x,d*.2385+.052,width*.639,.863,spread-.311,.078)
  if(fine){
    const beams=Math.min(9,Math.ceil(w/1.848))
    for(let j=0;j<beams;j++){
      const u=w*.893*((j+.5)/beams-.5)
      // On the closed Ice hood each retainer laps the .4015 d skin
      // by 24.5 mm and stands proud of the heated access frame.
      block(alloy,u,ice ? d*.4015+.055 : d*.371,.106,ice ? .159 : d*.061,underside+.085,y-.03)
    }
    block(site.paper,x,d*.31,width*.436,.116,underside-.594,underside-.448)
  }
}

// Long baseline links share the raised cable vault. A heated sheath
// encloses the Ice pickup. The dry port needs deep filter screens and
// Alpine splits the transmission line into two exposed polarised arms.
function aerials(r:Workshop,w:number,d:number,h:number,n:number) {
  const { p, site, ice, copper, block, cast, ink, jacket, lod, fine, panel }=r
  const top=ice ? h*.267 : h*.156
  cast(p.frame,0,0,w*.919,d*.693,-.062,top,.227,.097)
  const pitch=w*.861/n
  if (lod) {
    block(ink,0,d*.33,w*.773,.293,top-.546,top-.163)
    panel(tile.rib,0x7b8582,0,d*.3465+.062,w*.746,.378,top-.689,.085)
  }
  for(let i=0;i<n;i++){
    const x=(i-(n-1)/2)*pitch
    const high=i===0?h:h*(copper?.797:ice?.882:i===1?.647:.799)
    const y=high-.224
    const k=ice ? pitch*.328 : copper ? pitch*.221 : .363
    cast(ice ? jacket : p.rib,x,0,k,k*.829,top-.097,y-.083,Math.min(.216,k*.143))
    block(lens,x,0,.239,.246,y-.144,high)
    if(ice) {
      const d1=k*.782
      block(p.frame,x,d1*.41,k*.638,.543,high*.461,y-.308)
      block(site.chalk,x,d1*.54,k*.512,.423,high*.483,y-.462)
      if(lod)block(ink,x,0,k+.129,k*.991,y-.996,y-.669)
    } else if(copper) {
      const l=pitch*.748
      block(p.frame,x,k*.409,l,.44,high*.533,y-.576)
      block(site.rock,x,k*.409+.201,l*.864,.256,high*.576,y-.759)
      if(lod){
        block(ink,x,k*.447,l+.072,.612,y-.657,y-.433)
        if(fine)for(let j=-2;j<=2;j++)
          block(soot,x+j*l*.144,k*.409+.332,.097,.197,high*.61,y-.929)
      }
    } else {
      const mid=high*.721
      block(p.flank,x,0,pitch*.796,.236,mid,mid+.214)
      for(const s of sides)
        block(s===1 ? site.chalk : jacket,x+s*pitch*.316,.119,.316,.293,mid-.726,mid+1.294)
      if(lod)block(ink,x,0,.515,.41,mid-.131,mid+.381)
    }
    if(lod) {
      cast(soot,x,0,pitch*.638,d*.495,top-.04,top+.572,.14,.051)
      if(fine)for(const s of sides)
        block(steel,x+s*k*.487,-k*.21,.12,k*.331,top+.258,high*.611)
    }
  }
}

export function auxiliary(b: Block) {
  const { head, site }=b
  const plot=aprons[site.plan.name]
  if(!plot || plot[0]!==head)return
  const [,duty,x,z,u,v,h,n]=plot
  if(x<=b.m[3] || x>=b.m[4])return
  const frame=workshop(site,u>v ? (a,y,c)=>[x+a,head+y,z+c] : (a,y,c)=>[x+c,head+y,z-a])
  const w=Math.max(u,v), d=Math.min(u,v)
  if(duty==='scrubber')scrubber(frame,w,d,h,n)
  else if(duty==='hoist')freight(frame,w,d,h,n)
  else aerials(frame,w,d,h,n)
}
