import type { Coating } from '../../vessel/geometry'
import type { Elevation } from './reveals'
import { lineShop, type Shop, type Bay, iron, gasket, shoe, milled, zinc } from './broadcastShop'
import { riser, vanes, serviceWalk } from './broadcastPlant'

// The shaft opposite Radio House's studios has no occupancy glazing. A
// side intake serves the tuner and a pair of separate pressure galleries
// transfer equipment between the narrow high wing and the concrete core.
function receiver(s: Shop, bay: Bay, index: number, inner: boolean) {
  const {x0:a,x1:b,base:y,cap:h,depth:d}=bay
  const {strip,light,skin,cold,dry,panel,hat,block,fine}=s
  const width=b-a, height=h-y
  const reversed=inner!==!!(index%2)
  const edge=reversed?b-width*.38:a+width*.38
  const lo=reversed?edge+.127:a, hi=reversed?b:edge-.127
  const west=reversed?a:edge+.127, east=reversed?edge-.127:b
  const middle=west+(east-west)*.5
  panel(gasket,a,b,y,h,d)
  hat(shoe,edge-.117,edge+.117,y,h,.194,d,.052)
  const split = index===1 && !inner
  const seam = h-(h-y)*(cold?.28:dry?.372:.46)
  const throat={...bay,x0:west,x1:east,cap:split?h:seam}
  // Frost banks use ice catchers over insulated return baffles. In
  // Range the leading louvres shed rain. Copper has a deep sand grille.
  const blades = cold ? 7 : Math.max(5,Math.ceil((throat.cap-y)/1.192))
  vanes(s,throat,blades)
  if(!split) {
    const m=seam+(h-seam)*.5
    hat(index===1?light:skin,west+.043,east-.043,seam+.046,h-.079,.467,d,.158,true)
    const key=Math.min((east-west)*.345,1.44)
    block(iron,middle,m,.413,key*2,.537,.147)
    block(index===2?s.rail:zinc,middle,m+.105,.339,key*1.79,.081,.071)
    if(fine) {
      for(let j=-1;j<=1;j++)s.keeper(middle+j*key*.671,m-.108,.339)
      block(milled,middle,m-.051,.343,key*1.718,.044,.051)
    }
  }
  // Alternate the waveguide cover and the perforated portion. Actual
  // vertical control joints keep the housings independently replaceable.
  const pieces=Math.max(2,Math.ceil(height/5.99))
  for(let i=0;i<pieces;i++){
    const low=y+i*height/pieces,high=low+height/pieces
    const paint=i===pieces-1&&index===1?strip:(i%2===1?skin:light)
    hat(paint,lo+.03,hi-.03,low+.036,high-.036,.238,d,.136,true)
    if (i===pieces-1 || i===0 && !inner) {
      const x=(lo+hi)*.5
      block(shoe,x,high-.605,.217,(hi-lo)*.673,.268,.104)
      if(fine)block(index===1?s.rail:milled,x-.051,high-.564,.164,(hi-lo)*.481,.044,.062)
    }
    if(!fine)continue
    for(const u of [lo+.24,hi-.24]){
      s.keeper(u,low+.242,.238,.044)
      s.keeper(u,high-.241,.238,.044)
    }
  }
}

// The coarse skin uses the same pressure-floor stations and the same
// vertical spine break. No room sheets are created on this opaque bank.
function coarse(s: Shop, l: number, r: number, lo: number, top: number, paint: Coating, hero: boolean) {
  const w=r-l, height=top-lo
  const a=l+.107*w,b=l+.318*w,c=l+.416*w,e=r-.084*w
  s.panel(paint,l,a,lo,top)
  s.panel(s.strip,a,b,lo,top)
  s.panel(s.light,b,c,lo,top)
  s.panel(paint,e,r,lo,top)
  if(!hero){
    const y=lo+.572*height
    s.panel(s.skin,c,e,lo,y)
    s.panel(shoe,c,e,y,y+.798)
    s.panel(s.skin,c,e,y+.798,top)
    return
  }
  const aperture=s.well(c,e,lo+1.17,top-.93,.193,.671)
  s.panel(paint,c,e,lo,lo+1.17)
  s.panel(paint,c,e,top-.93,top)
  let y=aperture.base
  for(const level of [35.594,58.374,88.822]){
    s.panel(shoe,aperture.x0,aperture.x1,y,level,aperture.depth)
    s.panel(s.light,aperture.x0,aperture.x1,level,level+3.74,aperture.depth)
    y=level+3.74
  }
  s.panel(shoe,aperture.x0,aperture.x1,y,aperture.cap,aperture.depth)
}

function datum(s: Shop,a: number,b: number,lo: number,top: number,m: Coating,head: boolean){
  const levels=[lo,19.912,28.03,35.594,40.145,49.891,58.374,63.682,76.558,88.822,93.498,top]
  for(let j=0;j<levels.length-1;j++){
    const y=levels[j],h=levels[j+1]
    const coat=head && j===6 ? s.strip : j%3===0 ? s.skin : m
    s.panel(iron,a,b,h-.147,h-.047)
    s.panel(j===5?s.rail:zinc,a,b,h-.047,h)
    if(!s.fine||j%3!==0||b-a<1.09) {
      s.panel(coat,a,b,y,h-.147)
      continue
    }
    // Service sockets are cut from the skin and stay inside the lease.
    const width=(b-a)*.76, x=(a+b)*.5, l=x-width*.5, r=x+width*.5
    s.panel(coat,a,b,y,h-.721)
    s.panel(coat,a,l,h-.721,h-.147)
    s.panel(coat,r,b,h-.721,h-.147)
    s.panel(coat,l,r,h-.272,h-.147)
    const slot=s.well(l,r,h-.721,h-.272,.044,.124)
    s.panel(shoe,slot.x0,slot.x1,slot.base,slot.cap,slot.depth)
    for (const k of [-1,1])s.keeper(x+width*.326*k,h-.47,slot.depth)
  }
}

// Keep the duct outside the 45 degree machine-room jamb. X is the
// distance along the registered face, positive depth goes into the wall.
export function relayWall(f: Elevation,l: number,r: number,lo: number,top: number,
  m: Coating,role: 'jamb'|'corner'|'shaft') {
  if(role!=='jamb' || r-l<11.8 || top-lo<45 || Math.abs(f.n[0])<.999) return false
  const {site}=f
  const hero=site.lease.name==='Radio House' && lo===6 && top>104 && top<107
  if(!hero&&site.lod)return false
  const s=lineShop(site.g,f.point,f.n,site.theme,site.lod)
  if(!site.lod){
    coarse(s,l,r,lo,top,m,hero)
    return true
  }
  const inner=f.n[0]<0, w=r-l
  const a=l+.107*w,b=l+.318*w,c=l+.416*w,e=r-.084*w
  datum(s,l,a,lo,top,m,false)
  datum(s,b,c,lo,top,site.back,true)
  datum(s,e,r,lo,top,m,false)
  const bite=site.cold?.207:.238
  const duct=s.well(a,b,lo+1.241,top-.939,bite,site.cold?1.071:1.286)
  s.panel(site.core,a,b,lo,lo+1.241)
  s.panel(site.back,a,b,top-.939,top)
  riser(s,duct,[11.69,20.12,28.283,36.194,42.541,51.331,60.13,69.142,77.227,86.281,93.334,102.697],!inner)

  let level=lo
  // Low studio seat, technical exchange and the underside of the cap.
  // Each landing stays level with clear headroom behind the handrail.
  const bays = [[35.594,40.145],[58.374,63.682],[88.822,93.498]]
  for(let i=0;i<=bays.length;i++) {
    const high=i<bays.length?bays[i][0]:top
    const base=level+.741,cap=high-.429
    s.panel(site.back,c,e,level,base)
    s.panel(m,c,e,cap,high)
    const chamber=s.well(c,e,base,cap,.292,1.421)
    receiver(s,chamber,i,inner)
    if(i===bays.length)break
    level=bays[i][1]
    const landing=s.well(c,e,high,level,.168,1.973)
    serviceWalk(s,landing,i===1,inner!==!!(i%2))
    if (i===1) {
      const stencilX=inner?c+.353:e-.353
      s.block(s.rail,stencilX,high+.495,.218,.239,.395,.132)
    }
  }
  return true
}
