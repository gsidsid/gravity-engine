// Receiving stations share a plinth with the roof stair overrun. Leave a
// cable route along the back and room to change a filter at the front.
import { metal } from '../../port/metalwork'
import type { Drawing } from '../../urban/estates/drawing'
import { type Plot, type Shop, shop, casing, folded, sides, zinc, iron, cast, seal, caution, charcoal, steel, copper } from './shop'
import { hatch, channel } from './service'
import { fan, fins, flue } from './machine'

const red = metal.optic(0xff5332)
const oxide = metal.enamel(0x833e30)

function beacon(a: Shop, x: number, z: number, span: number) {
  const { h, lod, near, turn } = a
  const r = Math.min(.093,span*.055), base = h - span*.063
  if(near)turn(iron,x,base,z,[[-r*.45,r*.69],[0,r*1.15],[r*.243,r*1.15]],12)
  if(lod)turn(red,x,base,z,[[0,0],[0,r],[span*.046,r],[span*.063,r*.721],[span*.063,0]],near ? 12 : 6)
  a.w.lamp(a.at(x,h-.024,z),0xe8442d,1.08,1)
}

// Dovecote. A triangulated carrier supports two phased rails. All fasteners
// and cable shoes fit under the published tip height of the mast.
function aerial(a: Shop, x: number, z: number, y: number, s: number, e: number, w: number) {
  const { h, near, paint, insulator, band, block, turn, bar } = a
  const radius = Math.min(.187*s,.22*w), n = near ? 14 : 8
  const run = Math.min(e*.27,s*.652), half = Math.min(w*.355,s*.388)
  const foot = radius*1.78
  casing(a,x,z,[[y,foot*1.26,foot*1.24,radius*.42,iron],
    [y+ .091*s,foot*1.26,foot*1.24,radius*.42,paint],
    [y+ .136*s,foot,foot,radius*.29,paint]],paint)
  turn(cast,x,y,z,[[s*.123,radius*.853],[s*.288,radius*.853],[s*.39,radius*.441],
    [s*.751,radius*.426],[s*.806,radius*.281],[s*.937,radius*.239],[s*.937,0]],n)
  for(const side of sides) {
    const u=x+side*run, v=z+half
    block(iron,u,y+.02*s,v,.238,.04*s,.256,.023)
    // Brace ends are buried in separate shoes, avoiding a shared flat cap.
    bar(zinc,[u,y+.031*s,v],[x+side*.19*radius,y+.493*s,z],.051,.072)
    if(near) {
      block(steel,u,y+.044*s,v,.119,.034*s,.143,.012)
      block(cast,u,y+.063*s,v,.102,.021*s,.095)
    }
  }
  const c=y+.623*s
  block(band,x,c,z,1.69*run,.114*s,.097,.009)
  for (const side of sides) {
    const q=x+side*run*.748, u=z+.077
    block(paint,q,c,u,.153,.372*s,.148,.019)
    if(!near)continue
    block(iron,q,c,u+.064,.121,.317*s,.061,.012)
    for(const k of [-1,0,1])block(insulator,q,c+k*.105*s,u+.102,.098,.083*s,.035,.009)
    block(cast,q,c+.18*s,u,.172,.035*s,.167,.007)
    // Retained weather boot and drain lead.
    a.tube(seal,[[q,c-.159*s,u],[q,c-.256*s,u],
      [x+side*radius*.343,c-.256*s,u],[x+side*radius*.343,c-.256*s,z]],.012,.032,6)
  }
  beacon(a,x,z,s)
  if(!near)return
  for(const [k,r,m] of [[.19,.895,steel],[.391,.545,band],[.739,.482,zinc],[.827,.347,insulator]] as const)
    turn(m,x,y,z,[[k*s,radius*(r-.097)],[k*s,radius*r],[(k+.025)*s,radius*r],[(k+.025)*s,radius*(r-.113)]],n)
  const high = h-.211*s
  block(zinc,x,high,z,run,.026*s,.053)
  for(let k=-2;k<=2;k++)if(k)block(iron,x+k*run*.203,high,z,.026,.019*s,half*(1.23-.078*k))
  const back = z-half*.91
  block(cast,x,y+.048*s,back,radius,.096*s,radius,.013)
  bar(iron,[x,y+.052*s,back],[x,y+.577*s,z],.068,.053)
  a.tube(copper,[[x+.12*radius,y+.118*s,z],[x+.12*radius,y+.118*s,back],
    [x+.12*radius,y+.04*s,back]],.019,.047)
}

// Ice. Heated waveguides run behind sloping ceramic shields. The raised
// splitter is a separate, replaceable element between the two receivers.
function relay(a: Shop, x: number, z: number, y: number, s: number, e: number, w: number) {
  const { near, lod, h, at, g, block, bar, paint, band } = a
  const l=Math.min(.362*s,.306*e), b=Math.min(.374*w,.51*s)
  casing(a,x,z,[[y,l*2.37,b*2,l*.36,iron],
    [y+s*.253,l*2.37,b*2,l*.36,paint],[y+s*.522,l*1.44,b*1.23,l*.211,paint]],paint)
  block(cast,x,y+s*.748,z,l*.226,.504*s,l*.276,.028)
  if(!lod)return
  for(const k of sides) {
    const q=x+k*l*.594
    const c=y+s*.681
    block(band,q,c,z,l*.41,.497*s,b*.965,.037)
    block(iron,q,c,z+b*.327,l*.373,.463*s,b*.427,.013)
    block(paint,q,c,z+b*.557,l*.357,.44*s,b*.109,.022)
    bar(zinc,[q,c-.013*s,z-b*.337],[x+k*.374*l,y+.384*s,z-b*.756],.072,.105)
    if(!near)continue
    for(const j of [-1,0,1])block(zinc,q,c+j*.144*s,z+b*.431,l*.455,.015*s,b*.294)
    const t = z-b*.514
    a.tube(copper,[[q,c+.112*s,z],[q,c+.112*s,t],[q,c-.117*s,t],[q,c-.117*s,z]],.021,.055)
    block(iron,q,y+s*.35,z+b*.468,l*.338,s*.173,b*.576,.023)
    block(zinc,q,y+s*.356,z+b*.751,l*.19,s*.111,b*.104,.008)
  }
  const r=l*.133
  block(iron,x,y+.794*s,z,r*2.05,.068*s,r*2.37,.012)
  block(red,x,h-.053*s,z,r*2,.087*s,r*2.2,.014)
  a.w.lamp(at(x,h-.021,z),0xed673a,.974,1)
  if(near)g.pipe(steel,at(x-l*1.291,y+s*.084,z),at(x+l*1.291,y+s*.084,z),.063,8)
}

// Badlands. Offset fan of fixed receiver blades behind a blast fence.
// The lightning fin has its own ground path on the weatherward side.
function array(a: Shop, x:number, z:number, y:number, s:number, e:number, w:number) {
  const { h,near,lod,block,bar,band,insulator }=a
  const l=Math.min(e*.441,s*.643), d=Math.min(w*.438,s*.463)
  const post=x-l*.777
  const mast=z-d*.57
  block(iron,post,y+s*.48,mast,.149,s*.9,.178,.019)
  block(oxide,post,y+s*.917,mast,.182,.166*s,.194,.018)
  casing(a,x,z,[[y,2*l,1.63*d,.29*d,cast],[y+s*.25,2*l,1.63*d,.29*d,band],
    [y+s*.538,l*1.753,d*.827,d*.193,band]],iron)
  const n = 3
  for(let i=0;i<n;i++){
    const f=(i+.5)/n, q=x+l*(f*1.639-.819)
    const up=y+s*(.761+f*.147)
    const rear=z-d*.383
    bar(iron,[q,y+s*.429,z+d*.15],[q,up,rear],.149,l*1.433/n,.016)
    if(!lod)continue
    bar(insulator,[q,y+s*.506,z+d*.118],[q,up,rear+.089],.078,l*1.26/n,.021)
    if(!near)continue
    bar(copper,[q,y+s*.364,z-d*.491],[q,up-.061,rear],.043)
    block(cast,q,up-.019,rear+.029,l*1.392/n,.071,.279,.015)
  }
  if(!lod)return
  block(red,post,h-.054*s,mast,.203,.05*s,.207,.011)
  a.w.lamp(a.at(post,h-.016,mast),0xf25733,1.04,1)
  if(near) {
    block(caution,post,y+.658*s,mast,.171,.096*s,.21)
    block(charcoal,post,y+.681*s,mast,.177,.025*s,.213)
  }
}
// A screened rectangular stack can turn the inlet into the prevailing
// wind. The upper throat and the split lower returns stay optically open.
function extractor(a: Shop, x:number, z:number, y:number, l:number, d:number, rise:number) {
  const {hot,cold,paint,band,block,lod,near} = a
  const r=Math.min(l,d)*.138
  const hi=rise*.827
  casing(a,x,z,[[y,l,d,r,iron],[y+hi*.628,l,d,r,band],
    [y+hi,l*.915,d*.916,r*.754,paint]],seal)
  if(lod) {
    const count=near?6:2
    for(let j=0;j<count;j++){
      const q=z+d*.657*((j+.5)/count-.5)
      block(cold?paint:hot?copper:zinc,x,y+hi+.029*rise,q,l*.691,.072*rise,d*.472/count)
    }
    const n=Math.min(5,Math.max(1,Math.floor(l/2.735)))
    for (const sign of sides) for(let i=0;i<n;i++) {
      const pitch=l*.637/n
      fins(a,x+pitch*(i+.5-n*.5),y+.335*hi,z+sign*d*.5,pitch-.141,hi*.407,sign,cast,6)
    }
  }
  if(cold) {
    // The heated overhang leaves both banks accessible.
    for(const k of sides)block(iron,x+l*.321*k,y+rise*.871,z,l*.067,rise*.157,d*.85)
    casing(a,x,z,[[y+rise*.941,1.016*l,d*1.093,r,paint],
      [y+rise*.953,.998*l,d*1.078,r*.951,zinc]],iron)
    const n=Math.max(2,Math.min(7,Math.ceil(l/2.406)))
    const bay=l*.883/n
    for(let i=0;i<n;i++) {
      const u=x+bay*(i+.5-n*.5)
      casing(a,u,z,[[y+rise*.953,bay*.969,d*.922,r*.447,cast],
        [y+rise,bay*.912,d*.891,r*.386,zinc]],i===n-1?a.seam:paint)
      if(!near)continue
      a.block(copper,u,y+rise*.98,z+d*.467,bay*.71,rise*.038,d*.039)
      a.block(cast,u,y+rise*.976,z-d*.466,bay*.776,rise*.042,d*.047)
    }
  }else{
    for(const k of sides) {
      const q=z+k*d*.367
      block(hot?band:paint,x,y+rise*.901,q,l*.842,rise*.198,.106*d,.019)
    }
    if(near) {
      for(const k of sides)block(steel,x+k*l*.314,y+rise*.918,z,l*.013,.061*rise,d*.884)
    }
  }
}

// The long-range form carries the same highest station and deck. At this
// scale use the swept volume of the louvres without their hidden faces.
function outline(a: Shop, x: number, e: number, w: number, y: number, radio: boolean) {
  const { hot, cold, h, paint, band, turn } = a
  const s=h-y
  if(radio) {
    const mast=x-e*.369, r=Math.min(.19*s,w*.19)
    if(cold||hot) {
      const b=Math.min(.374*w,.51*s,e*.312), v=Math.min(e*.369,s*.44)
      folded(a,mast-v,mast+v,[[-b,y,iron],[-b,y+s*.324,paint],[-b*.56,h,cold?paint:band],
        [b*.277,h,iron],[b,y,iron]],band)
    } else turn(iron,mast,y,0,[[0,r],[s*.856,r*.305],[s,r*.221],[s,0]],5)
    a.w.lamp(a.at(mast,h-.024,0),0xe8442d,1.08,1)
    const q=x+e*.418, b=Math.min(e*.694,w*1.04)
    if(cold)folded(a,q-.5*b,q+.5*b,[[-w*.572,y,cast],[-w*.572,y+s*.372,paint],
      [w*.572,y+s*.372,iron],[w*.572,y,iron]],zinc)
    else if(hot){
      turn(iron,q+e*.076,y,w*.249,[[0,b*.352],[s*.568,b*.336],[s*.568,0]],6)
      turn(cast,q-e*.146,y,-w*.334,[[0,b*.249],[s*.396,b*.237],[s*.396,0]],6)
    } else fan(a,q,y,0,b*.535,s*.327)
  } else if(hot||cold) {
    for(const k of sides) {
      const top=k<0?h:y+s*.71, v=w*(k<0?.574:.64)
      const q=x+e*(k<0?-.387:.441), b=e*(k<0?.403:.29)
      folded(a,q-b,q+b,[[-v,y,iron],[-v,top,hot?band:paint],[v,top,cast],[v,y,iron]],paint)
    }
  } else {
    const b=Math.min(e*.378,w*.483)
    turn(paint,x-e*.483,y,-w*.078,[[0,b*.733],[s,b*.694],[s,0]],8)
    turn(cast,x-e*.124,y,w*.218,[[0,b*.43],[s*.766,b*.413],[s*.766,0]],6)
    fan(a,x+e*.453,y,0,b*.947,s*.385)
  }
}

function wind(a: Shop, radio:boolean) {
  const {block,paint,band,insulator,light,seam,near,lod,length,width,h,hot,cold} = a
  const e = Math.min(length*.36,11.34), w = Math.min(width*.372,6.25)
  const x = (length*.43-e)*.7
  const y = h*(radio ? .476 : .561), s=h-y
  const cut = Math.min(e*.17,w*.246,.87)
  const fold = Math.min(.123,y*.086)
  const l=2*e,d=2*w
  casing(a,x,0,lod ? [
    [0,l-.16,d-.16,cut-.066,iron],
    [y*.106,l-.16,d-.16,cut-.066,steel],
    [y*.106+.08,l,d,cut,paint],
    [y*.703,l,d,cut,cold?zinc:seam],
    [y*.703+fold,l-2*fold,d-2*fold,cut-.586*fold,band],
    [y-fold,l-2*fold,d-2*fold,cut-.586*fold,hot?paint:zinc],
    [y,l-4*fold,d-4*fold,cut-1.172*fold,paint],
  ] : [[0,l,d,cut,paint],[y,l-4*fold,d-4*fold,cut-1.172*fold,paint]],seam)
  if(!lod)return outline(a,x,e,w,y,radio)
  if(radio) {
    const source=x-e*.369
    const at=hot?array:cold?relay:aerial
    at(a,source,0,y,s,e,w)
    const q=x+e*.418, b=Math.min(e*.694,w*1.04)
    if(cold)extractor(a,q,0,y,b,1.152*w,s*.372)
    else if(hot) {
      flue(a,q+e*.076,y,w*.249,b*.352,s*.568,paint)
      flue(a,q-e*.146,y,-w*.334,b*.249,s*.396,cast)
    } else {
      // A cut-out cradle transfers the fan load to the steel, never the
      // gasket or a loosely laid solar panel.
      const lift=Math.min(.117,s*.134)
      casing(a,q,0,[[y,1.228*b,1.184*b,b*.236,iron],
        [y+lift,1.187*b,1.143*b,b*.221,iron]],cast)
      fan(a,q,y+lift,0,b*.535,s*.268)
      if(near)for(const sign of sides) for(const k of sides){
        block(zinc,q+sign*b*.437,y+lift,k*b*.418,b*.074,.057,b*.113,.011)
      }
    }
  } else {
    const b=Math.min(e*.378,w*.483)
    if(cold) {
      extractor(a,x-e*.217,0,y,e*1.086,w*1.167,s)
      flue(a,x+e*.57,y,w*.076,b*.593,s*.689,paint)
    } else if(hot) {
      extractor(a,x+e*.417,0,y,e*.633,w*1.382,s*.71)
      extractor(a,x-e*.392,-w*.073,y,e*.861,w*1.183,s)
    } else {
      flue(a,x-e*.483,y,-w*.078,b*.733,s,paint)
      flue(a,x-e*.124,y,w*.218,b*.43,s*.766,cast)
      fan(a,x+e*.453,y,0,b*.947,s*.385,9)
    }
  }
  const bay=Math.max(2,Math.round(l/3.37))
  const pitch=(l-2*cut-.316)/bay
  for(let j=0;j<bay;j++) {
    const q=x+pitch*(j+.5-bay*.5)
    if(j===0) {
      block(charcoal,q,y*.421,w,pitch*.911,y*.504,.042)
      block(paint,q,y*.419,w+.041,pitch*.877,y*.464,.055,.014)
      block(band,q,y*.532,w+.069,pitch*.845,y*.085,.028)
      if(near){
        block(zinc,q-pitch*.291,y*.41,w+.092,pitch*.127,y*.186,.072,.013)
        block(seal,q-pitch*.299,y*.387,w+.138,pitch*.048,y*.093,.04,.007)
      }
    } else if(near) {
      fins(a,q,y*.441,w,pitch-.224,y*.399,1,seam,6)
    } else block(iron,q,y*.446,w,pitch-.157,y*.413,.049)
    if(near) {
      block(iron,q,y*.859,w-fold,pitch*.973,y*.046,.039)
      block(j===bay-1?light:zinc,q-pitch*.26,y*.86,w-fold+.019,pitch*.31,y*.036,.021)
      block(seam,q,y*.386,-w,pitch-.141,y*.348,.052,.011)
      block(cast,q,y*.378,-w-.026,pitch*.763,y*.281,.031)
    }
  }
  for(const k of sides) {
    block(iron,x+k*e,y*.442,0,.087,y*.456,w*1.21)
    if(!near)continue
    for(let j=0;j<6;j++){
      block(j===0?band:cast,x+k*(e+.067),y*(.286+j*.064),0,.081,y*.04,w*1.115)
    }
    const ox=x+k*(e-cut-.242)
    block(band,ox,y*.278,-w-.057,.134,y*.556,.216,.016)
    block(steel,ox,y*.209,-w-.166,.181,y*.047,.055,.012)
    block(iron,ox,y*.495,-w-.153,.17,y*.043,.073,.008)
  }
  if(!near)return
  // Two isolated 45° doglegs run outside the rejection fan's service arc.
  const lane=w-2*fold-.216,delta=Math.min(.469,lane*(radio?.183:.072))
  for(const k of sides) {
    const edge=e-2*fold-cut-.088
    channel(a,k>0?copper:insulator,x,y,lane,edge,radio||w>3.45?delta:0,k,bay+1)
    if(w>2.3 && (radio||w>3.45)) {
      const v=k*(lane-.281)
      const span=Math.min(1.427,e*.353)
      const q=x-e*.184
      hatch(a,q,v,y,span,.286,k<0?band:cast,.087)
      // Slugs visible on the maintenance side even in a grazing pass.
      for(let j=0;j<3;j++)block(k>0?zinc:caution,q+span*(.059+.071*j),y+.089,v,.03,.019,.139)
    }
  }
}

export function windtower(site: Drawing, frame: Plot, h: number, signal: boolean) {
  wind(shop(site,frame,h),signal)
}
