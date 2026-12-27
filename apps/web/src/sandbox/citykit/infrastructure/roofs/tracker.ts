import { type V, type Coating, type Axes, X, add, mul, roll } from '../../../vessel/geometry.ts'
import { type Stock, signs, front, upright, across, shoe, gasket, oil, line } from '../stock.ts'
import {
  bearing, bolt, braid, bronzePatina, clip, cubic, ferrule, grease, iron, pinhead,
  scuff, side, slip, spot, stamp, table, vents, zinc,
} from '../precision.ts'
import { bitumen, bleed, carbon, patch, rust, seam } from '../aging.ts'

/** Upper shaft datum and collector drawing coordinates. At positive tilt
 * the front edge is lower. Drawing normal points to the selective surface. */
export function cradle(p:V,theta:number) {
  const axes=roll(theta)
  const top:Axes=[axes[1],X,mul(axes[2],-1)]
  const tail:Axes=[mul(axes[1],-1),X,axes[2]]
  const leading:Axes=[axes[2],X,axes[1]]
  const end=(s:number):Axes=>[mul(X,s),mul(axes[2],-s),axes[1]]
  const at=(x:number,y:number,z:number):V=>spot(p,top,x,-z,y)
  return {axes,top,tail,leading,end,at,p,theta}
}
export type Rack=ReturnType<typeof cradle>

/** Split reduction wheel with an exposed tooth track, electric stepper,
 * scraper, grease joint, lock dog and service panel. */
export function swivel(a:Stock) {
  const {g,m,fine,frost,dust,cut}=a,n=fine?32:12,c:V=[0,0,0]
  shoe(a,0,0,1.618,1.557,.184)
  g.turn(iron,c,[[.144,0],[.144,.572],[.195,.702],[.237,.737],[.273,.737],[.316,.631],[.337,.534],[.337,0]],n,upright)
  g.band(grease,c,.286,.432,.592,0,.018,n,upright)
  g.band(m.frame,c,.409,.51,.634,0,.015,n,upright)
  g.band(frost?m.panel:dust?m.inlay:m.trim,c,.366,.44,.66,.555,.014,n,upright)
  if(frost)g.turn(m.inlay,c,[[.261,.682],[.326,.734],[.464,.673],[.495,.61]],n,upright)
  if(fine){
    for(let i=0;i<16;i++){
      const t=Math.PI*i/8
      const u=Math.cos(t),v=Math.sin(t)
      bolt(a,[u*.683,.297,v*.683],table,.027)
      pinhead(a,[u*.572,.51,v*.572],table,.018,i===5?rust:scuff)
    }
    if(!frost){
      g.band(scuff,c,.309,.358,.613,.532,0,n,upright)
      for(let j=0;j<56;j++){
        const t=j*Math.PI/28
        const at=(r:number):V=>[Math.cos(t)*r,.335,Math.sin(t)*r]
        g.beam(j%9===1?iron:zinc,at(.593),at(.647),.047,.029,.003)
      }
    }
  }
  g.box(m.inlay,[.21,.397,.54],[.455,.288,.343],cut)
  g.band(oil,[.325,.398,.542],-.068,.263,.117,0,.018,n,across)
  g.band(zinc,[.478,.398,.542],-.042,.037,.143,.091,.007,n,across)
  g.band(m.frame,[.596,.398,.542],-.052,.054,.068,0,.014,n,across)
  if(!fine)return
  for(let j=0;j<5;j++){
    g.band(iron,[.405+.031*j,.398,.542],-.008,.009,.12,.091,.003,14,across)
  }
  bearing(a,[.648,.398,.542],side(1),.069,m.frame)
  stamp(a,carbon,[.197,.39,.718],front,clip(.353,.189,.018),.041,.007)
  stamp(a,m.inlay,[.197,.39,.737],front,clip(.327,.168,.013),.026,.006)
  for(const s of signs)for(const j of signs)pinhead(a,[.197+.127*s,.39+.051*j,.737],front,.011)
  vents(a,[.197,.39,.746],front,.196,.102,4,m.trim)
  const q:V=[-.397,.414,.509]
  g.box(oil,q,[.162,.19,.234],.018)
  g.pipe(scuff,q,add(q,[0,.17,0]),.021,10)
  g.box(dust?bronzePatina:m.accent,add(q,[-.053,.151,0]),[.195,.046,.054],.008)
  braid(a,cubic([.024,.427,.563],[-.193,.379,.824],[-.353,.183,.67],q),.018,bitumen)
  ferrule(a,[-.397,.414,.624],[0,0,1],.018)
}

/** Trunnions, hollow torsion tube, crank drive, and an encoder. Bearings
 * sit directly inboard of the side brackets, with real return caps. */
export function trunnion(a:Stock,rack:Rack,separation:number,width:number,r:number) {
  const {g,m,fine,frost,cut}=a,n=fine?20:10,{at,axes,p}=rack
  g.band(iron,p,-width,width,r,0,.014,n,across)
  g.band(frost?m.inlay:oil,p,-separation+.109,separation-.119,1.25*r,.87*r,.016,n,across)
  for(const s of signs){
    const x=s*separation
    const shoulder=at(x,0,0),face=side(s)
    g.band(m.frame,shoulder,-.139,.139,1.74*r,.68*r,.023,n,across)
    g.band(m.trim,shoulder,-.081,.084,1.83*r,1.648*r,.011,n,across)
    g.band(gasket,shoulder,.115,.156,1.55*r,.79*r,.009,n,face)
    if(width>separation+.321)g.band(m.inlay,p,s*width-.049,s*width+.049,1.28*r,.474*r,.007,n,across)
    if(!fine)continue
    for(let j=0;j<8;j++){
      const t=Math.PI*j*.25
      bolt(a,spot(shoulder,face,1.34*r*Math.cos(t),1.34*r*Math.sin(t),.156),face,.17*r)
    }
    for(const v of signs){
      g.box(iron,at(x+v*.178,-.014,.029),[.043,.179,.207],cut*.42,axes)
      pinhead(a,at(x+v*.178,-.027,.1325),rack.leading,.018)
    }
  }
  const motor=at(-separation,-.147,.114)
  g.box(m.inlay,motor,[.364,.277,.30],cut,axes)
  g.band(oil,motor,-.093,.347,.111,0,.018,n,rack.leading)
  g.band(zinc,motor,.175,.316,.117,.094,.011,n,rack.leading)
  if(fine){
    for(const u of [.187,.222,.257,.292])g.band(grease,motor,u-.007,u+.009,.129,.098,0,14,rack.leading)
    bearing(a,spot(motor,rack.leading,0,0,.346),rack.leading,.089,m.frame)
    g.pipe(zinc,add(motor,[.098,-.11,0]),add(motor,[.098,-.19,0]),.033,10)
    const p0=add(motor,[.098,-.176,0])
    braid(a,cubic(p0,add(p0,[.211,-.576,-.179]),[-.073,.788,.631],[-.207,.478,.539]),.022,gasket)
  }
}

export function jack(a:Stock,p:V,q:V,r:number,paint:Coating) {
  const {g,fine,m}=a
  const at=(t:number)=>add(mul(p,1-t),mul(q,t))
  const n=fine?14:7
  g.pipe(iron,at(.031),at(.63),r,n)
  g.pipe(slip,at(.589),at(.976),r*.569,n)
  g.pipe(paint,at(.056),at(.556),r*1.054,n)
  g.pipe(zinc,at(.547),at(.615),r*1.17,n)
  for(const v of [p,q]){
    g.band(m.frame,v,-.118,.118,r*1.34,0,.013,n,across)
    g.band(zinc,v,-.135,.135,r*.896,0,.009,n,across)
    if(fine)for(const s of signs)bolt(a,add(v,[s*.135,0,0]),side(s),r*.48)
  }
  if(!fine)return
  for(const v of [.101,.492])g.pipe(iron,at(v-.012),at(v+.012),r*1.16,12)
  g.pipe(gasket,at(.606),at(.633),r*.871,10)
  const tail=add(at(.102),[0,.013,0])
  g.band(iron,tail,-r*1.47,r*1.47,r*.318,0,.003,10,across)
  line(a,gasket,[add(at(.102),[r*1.31,.012,0]),add(at(.172),[r*2.026,0,0]),add(at(.472),[r*2.022,0,0]),at(.49)],r*.123,r*.77)
}

export function column(a:Stock) {
  const {g,m,fine,cut}=a,c:V=[0,0,0]
  g.turn(m.frame,c,[[.47,.437],[.532,.492],[.634,.468],[.685,.331],[1.326,.266],[1.453,.311],[1.498,0]],fine?20:10,upright)
  g.band(oil,c,.652,.814,.38,.298,.016,fine?20:10,upright)
  g.band(m.trim,c,.699,.734,.396,.372,.005,fine?20:10,upright)
  for(const s of signs)g.beam(m.inlay,[s*.401,.517,0],[s*.297,1.044,0],.131,.14,cut)
  const box:V=[.012,1.087,.348]
  g.box(iron,box,[.414,.561,.264],cut)
  stamp(a,m.panel,[.012,1.087,.492],front,clip(.382,.528,.042),.037,.01)
  if(!fine)return
  patch(a,[.012,1.16,.492],front,.276,.216)
  vents(a,[.012,.947,.498],front,.247,.087,3,m.frame)
  bleed(a,[.112,1.041,.492],front,.054,.154,m.panel)
  for(const s of signs)for(const v of signs)
    bolt(a,[.012+.15*s,1.087+.219*v,.492],front,.016)
  g.box(zinc,[0,1.391,.341],[.493,.058,.372],.009)
  seam(a,[-.159,1.422,.202],[.193,1.422,.202],.006)
  for(const j of signs){
    line(a,j>0?gasket:oil,[[.108*j,.934,.396],[.108*j,.716,.394],[.161*j,.577,.511],[.119*j,.388,.585]],.017,.049)
    ferrule(a,[.108*j,.804,.399],[0,1,0],.016)
  }
}

