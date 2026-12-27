import { type V, type Coating, X, add, mul } from '../../../vessel/geometry.ts'
import { type Stock, signs, front, upright, across, gasket, oil, line, shoe } from '../stock.ts'
import {
  aft, bearing, bolt, braid, clip, cubic, faceFrame, ferrule, flange, grease,
  hinge, iron, pinhead, scuff, side, slip, spot, stamp, table, tag, zinc,
} from '../precision.ts'
import { bitumen, bleed, carbon, patch, rust, salt, weld } from '../aging.ts'

export const collector:V=[-.241,0,-.118]

/** A deep duct adapter, with a stepped bolt face and removable grille set
 * behind the gasket. Nothing projects beyond the specified intake plane. */
export function intake(a:Stock,x:number,hood:Coating) {
  const {g,m,fine,cut,dust,frost}=a
  const p:V=[1.4145,3.374,.376],b=side(1)
  const at=(u:number,v:number,z:number)=>spot(p,b,u,v,z)
  g.loft(hood,[
    [x,.207,.161,.038],[1.039,.248,.191,.047],[1.194,.278,.213,.051],[1.289,.278,.213,.048],
  ],[0,p[1],p[2]])
  stamp(a,grease,at(0,0,-.109),b,clip(.421,.526,.034),.025)
  for(const s of signs){
    g.box(m.frame,at(.237*s,0,-.081),[.113,.646,.071],cut*.43)
    g.box(m.frame,at(0,.292*s,-.077),[.129,.069,.428],cut*.43)
    g.box(m.trim,at(.249*s,0,-.018),[.036,.652,.059],cut*.23)
    g.box(m.trim,at(0,.303*s,-.011),[.022,.061,.437],cut*.17)
  }
  for(let i=-2;i<=2;i++)g.box(iron,at(0,.089*i,-.07),[.083,.021,.439],cut*.21)
  const shoulder=frost?.848:dust?1.089:.774
  g.box(frost?m.panel:m.inlay,[shoulder,3.374,.376],[frost?.215:.083,.591,.446],cut)
  g.box(iron,[shoulder,3.704,.376],[.137,.148,.21],cut*.62)
  g.pipe(slip,[shoulder,3.734,.376],[shoulder,3.881,.376],.031,fine?12:6)
  g.box(dust?m.frame:m.trim,[shoulder-.104,3.862,.376],[.288,.032,.061],cut*.27)
  if(!fine)return
  const n=faceFrame([-.03/(1.039-x),0,1],X)
  const span=dust?.483:frost?.297:.366
  const station=shoulder-span*.5-(frost?.146:.081)
  const bed:V=[station,3.379,.537+.03*(station-x)/(1.039-x)]
  const plate=spot(bed,n,0,0,.012)
  stamp(a,carbon,plate,n,clip(span,.272,.021),.024,.005)
  const lid=spot(plate,n,0,.005,.014)
  stamp(a,frost?m.trim:hood,lid,n,clip(span-.027,.239,.012),.022,.004)
  for(const s of signs) {
    for(const t of signs)pinhead(a,spot(lid,n,s*(span*.5-.046),t*.086),n,.013)
    g.pipe(iron,spot(lid,n,.058*s,-.07,-.007),spot(lid,n,.058*s,-.068,.049),.011,9)
  }
  g.pipe(zinc,spot(lid,n,-.062,-.068,.048),spot(lid,n,.063,-.068,.048),.012,9)
  bleed(a,spot(lid,n,span*.5-.049,.063),n,.055,.159,hood,dust?carbon:rust)
  for(const s of signs){
    g.box(gasket,at(s*.218,0,-.023),[.021,.537,.009])
    g.box(gasket,at(0,s*.27,-.025),[.027,.008,.435])
    for(const v of [-.264,-.083,.072,.258])g.band(carbon,at(.246*s,v,0),-.0017,.001,.013,0,.0004,8,b)
    for(const u of [-.131,-.025,.113])g.band(carbon,at(u,.306*s,0),-.0017,.001,.013,0,.0004,8,b)
    pinhead(a,[shoulder,3.676,.481*s+.376*(1-s)-.001],s===1?front:aft,.015)
  }
  for(const u of [-.114,.114])g.box(oil,at(u,0,-.046),[.027,.533,.017],.005)
  g.band(iron,[shoulder,3.814,.376],-.012,.026,.053,.027,.004,14,upright)
  bolt(a,[shoulder,3.878,.376],table,.025)
  g.box(m.accent,[shoulder-.223,3.859,.376],[.077,.043,.074],.006)
  const gland:V=[shoulder+.06,3.608,.491]
  braid(a,cubic(gland,[shoulder+.267,3.711,.591],[1.215,3.673,.64],[1.256,3.52,.559]),.014,bitumen)
  ferrule(a,gland,X,.014)
  bleed(a,[shoulder,3.578,.599],front,.041,.212,frost?m.panel:m.inlay,frost?salt:rust)
  if(dust)g.band(iron,[shoulder-.191,3.863,.376],-.019,.047,.056,.028,.008,10,upright)
}

/** Sealed rotary airlock, with an outboard gearmotor, torque arm and an
 * isolation lever. The gearbox remains fixed while the container rolls out. */
export function airlock(a:Stock) {
  const {g,m,cut,fine,frost,dust}=a,facets=fine?24:16
  const c=collector,p:V=[c[0],1.021,c[2]],rotor=add(p,[.356,0,0])
  g.box(iron,[c[0],1.116,c[2]],[.484,.29,.464],cut)
  g.band(frost?m.panel:dust?rust:m.inlay,p,-.304,.299,.191,0,fine?.021:0,facets,across)
  g.box(m.frame,[c[0],1.236,c[2]],[.563,.067,.56],cut*.57)
  for(const s of signs) {
    const end=side(s),q=add(p,[.301*s,0,0])
    g.band(iron,q,-.039,.029,.217,.108,fine?.011:0,facets,end)
    g.band(zinc,q,-.014,.079,.141,0,fine?.018:0,facets,end)
    if(fine){
      flange(a,spot(q,end,0,0,.029),end,.217,iron,8,facets)
      bearing(a,spot(q,end,0,0,.078),end,.109,m.frame)
    }
  }
  g.pipe(slip,rotor,add(rotor,[.169,0,0]),.047,fine?14:8)
  g.box(m.inlay,add(rotor,[.162,.016,0]),[.187,.291,.262],cut)
  g.band(m.frame,rotor,.216,.312,.143,.045,fine?.018:0,facets)
  g.band(gasket,rotor,.256,.347,.112,0,fine?.014:0,facets)
  g.beam(m.trim,add(rotor,[.159,-.119,0]),add(p,[.289,-.141,.146]),.039,.052,cut*.39)
  if(!fine)return
  g.band(iron,rotor,.334,.362,.091,.053,.004,facets)
  bolt(a,add(rotor,[.347,0,0]),side(1),.042)
  for(const s of signs)for(const t of signs) {
    bolt(a,add(c,[.221*s,1.27,.225*t]),table,.021)
    pinhead(a,add(rotor,[.178+.041*s,.083*t,.131]),front,.014)
  }
  // Each bead stops inside the rotor. Both shoulders roll into the
  // cylinder without a hidden concentric liner under every weld.
  for(let i=0;i<5;i++){
    const u=.228+i*.019
    g.turn(weld,rotor,[[u,.109],[u+.002,.151],[u+.005,.151],[u+.007,.109]],facets)
  }
  const q:V=[c[0]-.465,1.021,c[2]]
  g.pipe(oil,q,add(q,[.118,0,0]),.04,10)
  g.beam(zinc,q,add(q,[0,.167,.195]),.037,.047,.005)
  g.pipe(m.accent,add(q,[.018,.154,.182]),add(q,[-.097,.154,.182]),.024,9)
  g.pipe(slip,[c[0],1.179,c[2]+.209],[c[0],1.179,c[2]+.286],.042,9)
  g.band(gasket,[c[0],1.179,c[2]+.262],-.002,.033,.05,.03,.005,10,front)
  line(a,gasket,[add(rotor,[.221,-.061,.095]),add(rotor,[.221,-.113,.192]),[c[0]+.314,.927,.19],[c[0]+.195,1.178,.19],[c[0],1.179,.155]],.013,.057)
}

/** Slab, two fork channels, positive stops and the drop seal on top of
 * three interchangeable approaches to collecting separated fines. */
export function bin(a:Stock) {
  const {g,m,frost,dust,fine,cut}=a
  const c=collector,at=(x:number,y:number,z:number)=>add(c,[x,y,z])
  g.box(m.tread,at(0,.043,.013),[.843,.086,.857],cut*.44)
  for(const s of signs){
    g.box(iron,at(.332*s,.122,.013),[.127,.122,.871],cut*.58)
    g.box(oil,at(.332*s,.126,.451),[.095,.077,.014],cut*.31)
    if(fine){
      g.box(scuff,at(.332*s,.087,.464),[.123,.011,.021],.003)
      g.box(zinc,at(.332*s,.161,.461),[.121,.01,.017],.002)
    }
  }
  g.box(m.frame,at(0,.204,.011),[.875,.077,.898],cut)
  if(frost) {
    const n=fine?32:20
    g.turn(m.inlay,c,[[.186,0],[.192,.352],[.269,.441],[.678,.45],[.842,.291],[.861,0]],n,upright)
    for(const h of [.281,.507,.709]){
      g.band(m.panel,c,h-.032,h+.043,.476,.403,fine?.011:0,n,upright)
      if(fine)g.band(zinc,c,h+.019,h+.032,.479,.47,.002,n,upright)
    }
    for(const s of signs)line(a,m.inlay,[at(.299*s,.243,.31),at(.281*s,.182,.452),at(.281*s,.591,.493),at(.221*s,.826,.41),at(.219*s,.826,.161)],.029,.061)
    if(fine) {
      const handle=at(0,.49,.47)
      stamp(a,iron,handle,front,clip(.233,.377,.041),.068,.013)
      tag(a,at(0,.548,.474),front,.198,'pressure')
      g.box(m.accent,at(0,.375,.481),[.16,.047,.039],.006)
    }
  } else if(dust){
    g.loft(carbon,[[.218,.378,.392,.071],[.348,.43,.409,.133],[.522,.409,.442,.108],[.751,.337,.339,.094],[.897,.237,.237,.073]],c,upright)
    for(const s of signs)for(const j of signs){
      const u=.387*s,v=.389*j
      g.beam(iron,at(u,.206,v),at(.318*s,.768,.314*j),.043,.041,cut*.36)
      g.beam(m.tread,at(.346*s,.572,.361*j),at(.191*s,.868,.151*j),.055,.054,cut*.32)
    }
    for(const y of [.298,.609]){
      const r=y<.5?.441:.407
      g.loft(m.trim,[[y-.029,r,r,.103],[y+.039,r-.012,r-.011,.089]],c,upright)
      g.box(zinc,at(-.123,y,r),[.106,.093,.054],cut*.31)
    }
    if(fine)for(const j of [-1,0,1]) {
      g.beam(m.tread,at(.207*j,.228,.388),at(.207*j,.522,.414),.031,.031,.004)
      g.beam(m.tread,at(.207*j,.504,.421),at(.181*j,.707,.353),.038,.034,.004)
      g.box(iron,at(.207*j,.302,.456),[.049,.032,.058],.004)
    }
  }else{
    g.loft(m.inlay,[[.193,.367,.395,.071],[.296,.441,.429,.076],[.649,.441,.429,.076],[.815,.327,.311,.071]],c,upright)
    const door=at(0,.484,.477)
    stamp(a,m.panel,door,front,clip(.662,.32,[.049,.017,.017,.041]),.058,.012)
    if(fine){
      for(const s of signs) {
        hinge(a,at(-.292,.478+s*.072,.478),front,.111)
        g.box(iron,at(.293,.483+s*.069,.486),[.079,.097,.033],.006)
        bolt(a,at(.294,.483+s*.069,.5025),front,.019)
      }
      patch(a,at(-.132,.481,.477),front,.212,.206)
      bleed(a,at(.196,.604,.477),front,.082,.228,m.panel)
      g.pipe(zinc,at(.159,.453,.468),at(.159,.453,.528),.031,10)
      g.pipe(iron,at(.066,.459,.522),at(.214,.439,.522),.017,8)
      for(const s of signs){
        g.box(zinc,at(.424*s,.489,0),[.041,.367,.071],.009)
        for(const j of signs)bolt(a,at(.4445*s,.473+j*.124,0),side(s),.018)
      }
    }
  }
  g.box(gasket,at(0,.834,0),[.534,.121,.546],cut)
  g.box(iron,at(0,.892,0),[.603,.061,.611],cut*.49)
  if(fine)for(const s of signs)for(const b of signs)bolt(a,at(.258*s,.9225,.266*b),table,.017)
}

/** An anchored steel pier with either a rolled web or a pair of angled
 * knee braces. The cross arms sit outside the removable bin path. */
export function pier(a:Stock,x:number,z:number,top:V,h:number) {
  const {g,m,fine,cut,dust,frost}=a
  const foot:V=[x,.207,z]
  shoe(a,x,z,.393,.394,.243)
  const at=(t:number)=>add(mul(foot,1-t),mul(top,t))
  g.beam(m.frame,foot,top,h*.915,.119,cut*.41)
  g.box(frost?m.inlay:dust?iron:m.trim,[x,.278,z],[.205,.177,.209],cut)
  if(fine) {
    for(const s of signs){
      g.beam(s<0?iron:m.inlay,add(at(.019),[0,0,.057*s]),add(at(.986),[0,0,.057*s]),.028,h*1.335,.005)
      pinhead(a,[x,.29,z+s*.1045],s>0?front:aft,.021)
    }
    for(const u of [.143,.757])g.box(scuff,at(u),[.166,.062,.164],.008)
  }
}

