import { type Axes, type V, add, mul, Y, roll } from '../../../vessel/geometry.ts'
import { type Draw, type Stock, foundry, signs, front, upright, gasket, oil, bronze, line } from '../stock.ts'
import {
  aft, bolt, braid, bronzePatina, clip, cubic, faceFrame, ferrule, flange, grime,
  iron, number, pinhead, scuff, side, spot, stamp, table, tone, zinc,
} from '../precision.ts'
import { bitumen, bleed, bluing, carbon, copperOxide, patch, rust, salt, seam, tangent, weld } from '../aging.ts'
import { skid, exchanger, breaker, blower } from './heat.ts'

/** Older wet towers. Each axial fan has its own removable deck, fire damper
 * stack and pair of flared fin banks. The centre bay carries contactors. */
export function alpinePack(a:Stock){
  const {g,m,fine,cut}=a
  g.loft(gasket,[[.428,.632,1.84,.091],[1.265,.741,1.933,.089]],[0,0,-.045],upright)
  g.box(m.frame,[0,.853,-.044],[.651,.851,1.784],cut)
  for(const s of signs){
    const x=s*1.04
    g.loft(m.inlay,[[1.185,.802,.924,.07],[1.279,.962,1.024,.082],[1.326,.962,1.024,.082]],[x,0,-.05],upright)
    g.box(m.panel,[x,1.334,-.05],[2.029,.055,1.906],cut*.54)
    blower(a,[x,1.347,-.05],table,.894,s)
    for(const b of signs){
      const plane=faceFrame([0,-.148,b],[b,0,0])
      const at:V=[x,.836,.733*b-.045]
      exchanger(a,at,plane,1.474,.726,35,-s*b*.26)
      for(const j of signs) {
        const u=j*.789
        const post=spot(at,plane,u,0,.05)
        g.box(m.frame,post,[.099,.871,.177],cut*.61,[plane[1],plane[2],plane[0]])
        stamp(a,m.panel,spot(post,plane,0,0,.102),plane,clip(.083,.794,.009),.026,.004)
        if(!fine)continue
        for(const v of [-.348,-.162,.282,.356])
          bolt(a,spot(post,plane,0,v,.102),plane,.014,v>0?scuff:iron)
        if(s*b*j>0)bleed(a,spot(post,plane,0,.271,.102),plane,.044,.343,m.panel)
      }
      if(fine){
        const cover:V=[x,1.29,-.05+b*.916],side=b===1?front:aft
        g.box(iron,cover,[1.71,.061,.111],.009)
        for(const k of [-.74,-.454,-.196,.17,.446,.757])
          pinhead(a,spot(cover,side,k,.003,.0555),side,.013)
        for(const j of signs) {
          const q:V=[x+j*.879,1.372,b*.763-.045]
          stamp(a,iron,q,table,clip(.176,.266,.017),.041)
          for(const k of signs)bolt(a,spot(q,table,0,k*.084),table,.021)
        }
      }
    }
    const b=side(s),p:V=[s*1.98,.859,-.048]
    stamp(a,iron,p,b,clip(1.298,.81,[.039,.105,.054,.096]),.191,.019)
    const panel=spot(p,b,-.095,-.009,.026)
    stamp(a,m.panel,panel,b,clip(.954,.718,.042),.033,.009)
    if(fine) {
      for(const j of signs)for(const t of signs)bolt(a,spot(panel,b,j*.391,t*.316),b,.019)
      for(const j of [-1,0,1]) {
        const u=j*.159
        stamp(a,tone(m.panel,oil,.14),spot(panel,b,u,.023,.023),b,clip(.099,.504,.039),.027,.018)
      }
      if(s===1){
        patch(a,spot(panel,b,-.311,-.088),b,.142,.291)
        bleed(a,spot(panel,b,.389,.292),b,.087,.548,m.panel)
      }
      const v=s*1.91
      line(a,bronzePatina,[[v,1.17,-.577],[v,1.293,-.766],[v,1.426,-.766],[s*1.516,1.426,-.766]],.023,.064)
      braid(a,cubic([s*.299,.932,.623],[s*.426,.515,.914],[s*1.493,.401,.929],[s*1.872,.732,.65]),.017,bitumen)
    }
  }
  breaker(a,[0,.875,.931],front,.569,.662)
  if(fine){
    patch(a,[.106,.881,-.936],aft,.267,.459)
    const q:V=[0,1.37,-.047]
    g.box(m.inlay,q,[.221,.079,1.793],.014)
    for(const u of signs)g.pipe(gasket,spot(q,table,.052*u,-.826,.044),spot(q,table,.052*u,.83,.044),.019,8)
    for(const v of [-.793,-.288,.158,.488,.809]) {
      g.box(zinc,spot(q,table,0,v,.051),[.182,.046,.036],.006)
      bolt(a,spot(q,table,0,v,.074),table,.013)
    }
    number(a,'C13',[-.136,.896,-.936],aft,.088)
  }
}

/** A tall, ridge-vented ammonia pack. A divided intake sits inside steep snow
 * sheds on piston stays. The fans exhaust axially out of the gable walls. */
export function glacialPack(a:Stock) {
  const {g,m,fine,cut}=a
  const ridge:V=[0,2.109,-.047]
  g.loft(oil,[[.434,.824,1.883,.077],[.734,.908,1.865,.093],[1.986,.209,1.842,.071]],[0,0,-.047],upright)
  g.box(m.frame,[0,.549,-.047],[3.719,.204,1.805],cut)
  for(const s of signs){
    const b=faceFrame([0,.528,s],[s,0,0]),q:V=[0,1.34,.592*s-.047]
    const axes:Axes=[b[1],b[2],b[0]]
    for(let j=0;j<4;j++) {
      const u=.884*(j-1.5),c=spot(q,b,u,0)
      exchanger(a,c,b,.835,1.39,17,j===2?.159:-.361)
      const right=u+.416
      g.box(m.panel,spot(q,b,right,0,.081),[.092,1.487,.174],cut,axes)
      for(const v of [-.568,-.278,.098,.489]) {
        g.box(m.inlay,spot(q,b,u,v,.126),[.849,.037,.059],cut*.3,axes)
        if(fine)bolt(a,spot(q,b,right,v,.168),b,.018)
      }
      if(!fine)continue
      for(const z of signs){
        const x=.293*z
        g.pipe(m.trim,spot(c,b,x,-.682,.161),spot(c,b,x,.639,.161),.014,8)
        for(const v of [-.537,.191,.591])
          g.box(zinc,spot(c,b,x,v,.136),[.058,.036,.082],.006,axes)
      }
      if(j===1||j===3)bleed(a,spot(q,b,right,.483,.168),b,.052,.335,m.panel,salt)
    }
    const lip:V=[0,.633,s*.932-.047]
    g.box(m.inlay,lip,[3.64,.249,.137],cut)
    g.box(oil,[0,.611,s*1-.047],[3.538,.082,.038],cut*.41)
    for(const k of [-1,0,1]){
      g.box(m.trim,[k*1.181,.634,s*1.018-.047],[1.076,.019,.044],.005)
      if(fine)for(const j of [-1,0,1])g.box(m.panel,[k*1.181+j*.451,.616,s*1.027-.047],[.035,.128,.042],.006)
    }
    const end=side(s),wall:V=[s*1.895,1.357,-.047]
    stamp(a,m.inlay,wall,end,[[-.925,-.693],[.925,-.693],[.229,.695],[-.229,.695]],.148,.035)
    stamp(a,m.panel,spot(wall,end,0,.014,.038),end,[[-.854,-.611],[.854,-.611],[.205,.623],[-.205,.623]],.056,.032)
    blower(a,spot(wall,end,0,-.056,.027),end,.416,s)
    for(const v of signs) {
      const base=spot(wall,end,v*.793,-.771,.061),top=spot(wall,end,v*.216,.633,.063)
      const at=(u:number):V=>add(mul(base,1-u),mul(top,u))
      g.pipe(iron,base,at(.641),.046,10)
      g.pipe(m.trim,at(.604),top,.031,9)
      for(const p of [base,top]){
        g.pipe(m.inlay,p,spot(p,end,0,0,-.17),.074,12)
        if(fine)bolt(a,p,end,.029)
      }
      if(fine) {
        g.pipe(m.accent,at(.543),at(.607),.052,10)
        for(let j=0;j<6;j++)g.pipe(oil,at(.641+j*.036),at(.661+j*.036),.046,9)
        g.pipe(m.trim,at(.683),at(.955),.042,10)
      }
    }
    const d=spot(ridge,table,0,s*.171,-.052)
    g.box(m.panel,d,[4.044,.143,.327],.013,roll(s*.443))
    if(fine){
      g.pipe(iron,spot(d,table,-2.02,.138*s,-.039),spot(d,table,2.017,.138*s,-.039),.033,10)
      for(const x of [-1.751,-.864,.032,.872,1.753])g.beam(m.inlay,spot(d,table,x,.158*s,-.011),spot(d,table,x,-.147*s,.15),.039,.044,.006)
    }
  }
  g.box(m.frame,ridge,[4.073,.183,.211],cut)
  g.box(m.inlay,add(ridge,[0,.089,0]),[4.08,.067,.118],.014)
  if(fine)for(const s of signs){
    const at=(x:number,y:number,z:number):V=>[x*s,y,z]
    const port=at(1.684,1.917,.152)
    g.box(m.frame,port,[.214,.327,.341],.023)
    line(a,gasket,[at(1.717,1.924,.246),at(1.737,1.931,.358),at(1.855,1.659,.583),at(1.861,1.116,.834),at(1.902,.69,.833),at(1.945,.671,.428)],.023,.061)
    ferrule(a,at(1.901,.69,.761),[0,0,1],.023)
    for(const x of [.849,1.753])g.box(zinc,at(x,2.176,-.048),[.069,.175,.241],.008)
  }
}


/** High desert field retrofit. Two cast refractory stacks are fed by banks
 * of replaceable coarse ceramic traps. The old copper relief bypass runs up
 * the outside of the tall stack, leaving the narrow stack free to remove. */
function chimney(a:Stock,x:number,r:number,h:number,old:boolean) {
  const {g,m,fine}=a
  const p:V=[x,1.013,-.058],n=fine?32:14
  const shell=tone(old?m.panel:m.tread,carbon,old?.26:.124)
  const q=(u:number,radius:number,v:number):V=>spot(p,upright,r*radius*Math.cos(u),r*radius*Math.sin(u),h*v)
  g.turn(shell,p,[
    [-.035,r*.872],[.063*h,.981*r],[.199*h,.916*r],[.361*h,.749*r],
    [.537*h,.676*r],[.83*h,.676*r],[.92*h,.701*r],[h,.745*r],
    [h,.643*r],[.769*h,.584*r],[.603*h,.578*r],[.277*h,.702*r],[-.039,.797*r],
  ],n,upright,0,Math.PI*2,true)
  g.turn(carbon,p,[
    [.074*h,0],[.074*h,.882*r],[.327*h,.692*r],[.591*h,.586*r],
    [.814*h,.608*r],[.953*h,.635*r],[.982*h,.637*r],[.973*h,.615*r],
    [.79*h,.563*r],[.626*h,.529*r],[.414*h,.541*r],[.257*h,.576*r],[.237*h,0],
  ],n,upright)
  g.turn(iron,p,[[.886*h,.689*r],[.879*h,.734*r],[.924*h,.754*r],[.951*h,.713*r]],n,upright)
  g.turn(m.frame,p,[[.958*h,.714*r],[.978*h,.791*r],[.996*h,.799*r],[1.018*h,.785*r],[1.018*h,.64*r],[.984*h,.622*r]],n,upright)
  g.band(bitumen,p,.163*h,.194*h,.963*r,.901*r,0,n,upright)
  g.band(zinc,p,.528*h,.563*h,.704*r,.654*r,.005,n,upright)
  g.band(iron,p,.057*h,.114*h,r,.921*r,.009,n,upright)
  const count=old?10:8
  for(let i=0;i<count;i++) {
    const t=Math.PI*2*i/count+.372
    g.beam(i%3===0?rust:iron,q(t,.955,.123),q(t,.68,.597),.034,.046,fine?.006:0)
    const dv=r*.051
    if(fine||i%2===0)g.pipe(iron,q(t,.589,.611),q(t,.121,.573),dv,fine?8:5)
    if(!fine)continue
    for(const v of [.107,.542]) {
      const u=v<.2?.978:.692,normal:V=[Math.sin(t),0,Math.cos(t)]
      const b=faceFrame(normal,[Math.cos(t),0,-Math.sin(t)])
      stamp(a,i%4===0?m.inlay:iron,q(t,u+.041,v),b,clip(.105,.09,.009),.076,.006)
      bolt(a,q(t,u+.041,v),b,.022,i===5?bronzePatina:zinc)
    }
    const land=tangent(p,upright,.676*r,n,(i*3+5)%n,.812*h)
    bleed(a,land.c,land.axes,land.w*(i===0?.91:.67),h*(i%2===1?.17:.246),shell,i%3===2?rust:carbon)
  }
  g.band(oil,p,.51*h,.622*h,.176*r,0,0,n,upright)
  g.band(m.trim,p,.589*h,.633*h,.134*r,.063*r,.004,n,upright)
  if(!fine)return
  g.band(bluing,p,1.011*h,1.025*h,.669*r,.63*r,.002,n,upright)
  g.band(bitumen,p,1.013*h,1.021*h,.754*r,.701*r,.001,n,upright)
  for(let i=0;i<count;i++){
    const t=Math.PI*2*i/count+.372
    pinhead(a,q(t,.732,1.021),table,.017*r,i===1?rust:weld)
  }
  for(let j=0;j<5;j++) {
    const size=r*(.176+j*.071)
    g.band(j===4?zinc:carbon,p,h*(.596+j*.005),h*(.612+j*.005),size+.018,size,0,24,upright)
  }
  for(const v of [.201,.829,.949]) {
    const radius=(v<.6?.919:v<.9?.678:.722)*r
    g.turn(v>.9?rust:bitumen,p,[[h*v-.009,radius-.015],[h*v,radius+.009],[h*v+.018,radius+.002],[h*v+.019,radius-.012]],n,upright)
  }
  if(old){
    for(let j=0;j<4;j++) {
      const t=tangent(p,upright,.676*r,n,2+j,.672*h)
      patch(a,t.c,t.axes,.941*t.w,h*(j===2?.183:.171),j===1?grime:iron)
    }
    line(a,bronzePatina,[[x-.297,1.171,.712],[x-.297,1.421,.712],[x-.104,1.421,.712],[x-.104,1.959,.712],[x-.104,1.959,.488]],.033,.075)
    for(const y of [1.486,1.812]){
      g.box(m.frame,[x-.104,y,.649],[.14,.047,.223],.01)
      ferrule(a,[x-.104,y,.712],Y,.031)
    }
    seam(a,[x-.271,1.247,.629],[x-.08,1.26,.633],.012)
  }
}

export function dryPack(a:Stock){
  const {g,m,fine,cut}=a
  g.loft(m.frame,[[.437,.789,1.852,.071],[.969,.855,1.941,.068],[1.025,.815,1.933,.057]],[0,0,-.057],upright)
  g.box(iron,[0,1.006,-.048],[3.876,.111,1.827],cut)
  for(const s of signs){
    const b=s>0?front:aft
    for(let i=0;i<5;i++){
      const p:V=[(i-2)*.749,.723,-.057+s*.872]
      const skin=i===1?m.inlay:i===4?m.frame:m.tread
      stamp(a,skin,p,b,clip(.713,.478,[.074,.052,.022,.034]),.177,.014)
      stamp(a,carbon,spot(p,b,0,.004,.021),b,clip(.646,.399,.029),.029)
      for(let j=0;j<5;j++){
        const v=.069*(j-2)
        const u=j===2&&i===3?.038:.018
        g.box(tone(skin,scuff,.127+.063*j),spot(p,b,0,v,.041),[.615,.022,.102],cut*.31,roll(-s*(.57+u*j)))
      }
      if(!fine)continue
      for(const v of signs)for(const u of signs)pinhead(a,spot(p,b,.333*u,.151*v),b,.013,weld)
      for(const v of signs)g.box(iron,spot(p,b,v*.215,0,.098),[.018,.435,.028],.003)
    }
    const end=side(s),p:V=[s*1.958,.784,-.067]
    stamp(a,m.tread,p,end,clip(1.284,.436,.071),.18,.012)
    if(fine) {
      const edges=spot(p,end,0,.078,.009)
      stamp(a,iron,edges,end,clip(.847,.164,.019),.023,.004)
      for(const y of [-.307,.167,.384])bolt(a,spot(edges,end,y,0),end,.021)
      bleed(a,spot(edges,end,-.307,-.017),end,.088,.061,iron)
    }
    const x=1.832*s
    line(a,s<0?bronze:iron,[[x,.831,-.467],[x,1.253,-.467],[x,1.253,.65],[x,.942,.65]],.044,.086)
    for(const z of [-.255,.411]) {
      g.box(iron,[x,1.144,z],[.139,.267,.083],cut)
      if(fine) {
        g.band(weld,[x,1.253,z],-.064,.064,.061,.041,.003,16,front)
        g.band(gasket,[x,1.253,z],-.029,.029,.067,.059,0,16,front)
      }
    }
  }
  chimney(a,-.729,.932,1.203,true)
  chimney(a,1.021,.671,.79,false)
  g.box(m.inlay,[.392,1.204,.54],[.527,.397,.491],cut)
  breaker(a,[.392,1.231,.799],front,.461,.372)
  line(a,copperOxide,[[-.186,1.813,-.221],[.32,1.813,-.221],[.32,1.537,-.221],[.716,1.537,-.221]],.066,.11)
  if(fine){
    const b=side(1)
    for(const x of [.07,.166]){
      flange(a,[x,1.813,-.221],b,.109,iron)
      g.band(gasket,[x,1.813,-.221],-.031,.017,.077,.061,.004,14)
    }
    line(a,bitumen,[[.42,1.126,.565],[.42,1.074,.168],[.356,1.134,-.389],[.356,1.773,-.389],[.258,1.804,-.226]],.022,.063)
    ferrule(a,[.356,1.25,-.389],Y,.021)
    g.box(m.frame,[.384,1.273,-.317],[.151,.074,.279],.008)
    g.beam(iron,[.358,1.296,-.322],[.509,1.607,-.235],.053,.059,.006)
  }
}

export const condenser:Draw=(w,t,f)=>{
  const a=foundry(w,t,f)
  skid(a)
  if(a.frost)glacialPack(a)
  else if(a.dust)dryPack(a)
  else alpinePack(a)
}
