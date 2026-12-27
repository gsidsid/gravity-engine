import { metal } from '../../port/metalwork'
import { type Axes, type Coating, type V } from '../../vessel/geometry'
import { type Shop, folded, sides, iron, zinc, seal, copper, steel, cast, charcoal } from './shop'

// Dimensions are measured on the rake. The two transoms and their legs sit
// behind the gaskets at all three distances. An open bay remains open when
// switching to the auctioneer's long-range drawing.
export function rack(a: Shop, first: number, last: number, back: number, foot: number,
    front: number, head: number, spans: number) {
  const d = Math.hypot(front-back,head-foot), c=(front-back)/d, s=(head-foot)/d
  const length = last-first, x=(first+last)/2, pitch=length/spans
  const { u, v, g, at, lod, near, block, bar } = a
  const axes: Axes = [u,[-s*v[0],c,-s*v[2]],[c*v[0],s,c*v[2]]]
  const local=(u:number,r:number,h:number):V => [u,foot+s*r+c*h,back+c*r-s*h]
  const point=(u:number,r:number,h:number)=>at(...local(u,r,h))
  const plank=(m:Coating,u:number,r:number,h:number,w:number,run:number,t:number,cut=0)=>
    g.box(m,point(u,r,h),[w,t,run],near ? cut : 0,axes)
  const low = Math.min(.18*d,.69), offset = Math.min(.358,length*.095)
  const feet = near ? Math.max(1,Math.round(length/5.67)) : 1
  for (const r of lod?[low,d-low]:[d*.5]) {
    if(!lod) {
      // At silhouette scale use one deep shoe beneath the carrier.
      const [,y,z]=local(x,r,-.056)
      folded(a,x-length*.349,x+length*.349,[[z-.103,0,iron],[z,y,cast],[z+.103,0,iron]],iron)
      continue
    }
    plank(a.seam,x,r,-.172,length-.065,.149,.186)
    for (let j=0;j<=feet;j++) {
      const q=first+offset+(length-2*offset)*j/feet
      const [,y,z]=local(q,r,-.178)
      const side=j<feet*.5?1:-1
      const boot=near?.072:0
      block(iron,q,(y+boot)*.5,z,.143,y-boot,.165)
      if(!near)continue
      block(cast,q,.053,z,.326,.106,.347)
      block(zinc,q,.117,z,.17,.047,.185)
      const rise=Math.min(.705,y*.468)
      bar(a.paint,[q,y-rise,z],[q+side*rise,y,z],.092,.097)
      block(steel,q,y-.141,z,.19,.061,.197)
    }
  }
  if (lod) {
    // Before the glazing is installed, these uprights support both
    // shoulders. In the open trellises they also take the tending lights.
    for(let j=0;j<=spans;j++) {
      const u = first+.044+(length-.088)*j/spans
      plank(j===0 || j===spans ? a.seam : iron,u,d*.5,-.081,.083,d,.103)
    }
  }
  return {a,first,last,length,x,d,spans,pitch,point,local,plank}
}

export type Frame=ReturnType<typeof rack>
const alpine = [0x23383f,0x25383e,0x283a42,0x27373c,0x20343c,0x23363f]
const ice = [0x304854,0x2e414d,0x2c404f,0x293e47,0x2c404c,0x31424d]
const mirror = [0x766954,0x797362,0x6c675a,0x6b6153,0x6b6559,0x736b5d]

// Copper returns in every second module. Give clean prior replacement
// panes and older, smoked plates the same dimensions, with pigments
// indexed by panel location, never by order of drawing.
export function cells(f: Frame, station:number) {
  const {a,first,x,length,d,spans,pitch,plank}=f
  const {hot,cold,near,lod,index,insulator,pane}=a
  const glass = hot?mirror:cold?ice:alpine
  if(!lod) {
    plank(hot?metal.satin(mirror[2]):pane,x,d*.5,0,length,d,.148)
    return
  }
  const count=near?Math.max(1,Math.min(5,Math.round(d/1.709))):d>4.2?2:1
  const rail = cold ? insulator : hot ? a.band : zinc
  for(let j=0;j<spans;j++){
    const u=first+(j+.5)*pitch
    const w=pitch-.064
    plank(seal,u,d*.5,0,w,d-.048,.086)
    const bay=(d-.155)/count
    for(let k=0;k<count;k++) {
      const r=.0775+bay*(k+.5)
      const code=(index*11+station*17+j*13+k*7)%29
      const tone=glass[code%glass.length]
      const m=hot?metal.satin(tone):metal.glass(tone)
      const bevel=near&&code===17?.011:0
      plank(m,u,r,.052,w-.091,bay-.046,.029,bevel)
      if(!near){
        if(k<count-1)plank(cold?zinc:iron,u,r+.5*bay,.057,w-.062,.069,.045)
        continue
      }
      // The opaque centre seal is set into the laminate with no film
      // laid coplanar over it. The busbars terminate under each rib.
      plank(hot?copper:steel,u,r,.067,.026,bay-.057,.007)
      if(!hot)for(const sign of sides) {
        plank(cold?zinc:cast,u+w*.231*sign,r,.067,.014,bay-.068,.006)
      }
      if(k<count-1)plank(iron,u,r+.5*bay,.059,w-.055,.041,.038)
    }
    if(near)for(const r of [.061,d-.061]) {
      plank(rail,u,r,.061,w-.054,.052,.042)
      plank(iron,u-pitch*.224,r,.078,.126,.076,.031)
    }
  }
  for(let j=0;j<=spans;j++) {
    const q=first+.028+j*(length-.056)/spans
    plank(rail,q,d*.5,.037,.082,d-.019,.093)
    if(!near) continue
    plank(iron,q,d*.5,.081,.031,d-.248,.021)
    for(const sign of sides)
      plank(steel,q,d*(.5+.405*sign),.092,.104,.087,.044)
  }
}

// A dry collection field uses flat reflector wings around a hot return
// pipe. A separate V-cradle takes up expansion at each sliding support.
export function absorber(a:Shop,l:number,r:number,z:number,y:number,s:number) {
  const {g,at,lod,near,bar}=a
  if (!lod)return
  const h=y+Math.min(.433,a.h*.191)
  const n=near ? Math.max(2,Math.round((r-l)/4.6)) : 1
  g.pipe(copper,at(l,h,z),at(r,h,z),.092,near?10:6)
  for(let i=0;i<=n;i++) {
    const q=l+.296+(r-l-.592)*i/n
    for(const sign of sides)bar(iron,[q+sign*.056,y+.141*s,z+sign*.333],[q+sign*.056,h,z],.049,.073)
    if(!lod)continue
    g.pipe(a.paint,at(q-.083,h,z),at(q+.083,h,z),.134,near?10:6)
    if(near)g.pipe(iron,at(q-.037,h,z),at(q+.037,h,z),.158,12)
  }
}

// Upper laths of the service gardens. Leave a visible light path through
// the screen. The dark bed below is a separate sealed root chamber.
export function slats(f:Frame,offset:number) {
  const {a,x,length,d,spans,pitch,first,plank}=f
  if(!a.lod) {
    plank(a.paint,x,d*.5,0,length,d,.137)
    return
  }
  const n=a.near?Math.min(27,Math.ceil(d/.347)):Math.min(9,Math.ceil(d/.92))
  const bay=d/n
  const m=a.hot?metal.enamel(0x835b45):metal.satin(0x5c6b5f)
  for(let j=0;j<n;j++) {
    const v=(j+.5)*bay
    const mask=(j+offset*7)%11
    plank(mask<7?m:mask===9?a.band:a.paint,x,v,0,length-.039,bay*(a.hot?.837:.624),.107)
    if(a.near)plank(a.seam,x,v+bay*.276,.037,length-.087,.048,.057)
  }
  for(const sign of sides)
    plank(a.paint,x+sign*(length*.5-.066),d*.5,.049,.109,d-.017,.162)
  if(!a.near)return
  for(let j=0;j<spans;j++){
    const u=first+(j+.5)*pitch
    plank(charcoal,u,d*.5,-.381,.18,d*.809,.102)
    plank(a.light,u,d*.5,-.437,.084,d*.664,.018)
    for(const j of [Math.floor(.158*n),n-1-Math.floor(.158*n)])plank(cast,u,(j+.5)*bay,-.205,.086,.074,.394)
  }
}
