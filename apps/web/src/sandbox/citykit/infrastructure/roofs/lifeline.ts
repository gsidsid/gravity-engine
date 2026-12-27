/** Rooftop restraint traveller. The rail designs carry the pull-out load
 * below a second flange. In exposed sand the guide is a separate cable,
 * with the spring and take-up kept clear of the running length. */
import { type V, add, along } from '../../../vessel/geometry.ts'
import { type Stock, signs, front, across, upright, gasket, line, shoe } from '../stock.ts'
import {
  aft,bearing,bolt,braid,clip,ferrule,iron,pinhead,
  scuff,side,slip,spot,stamp,table,tag,tone,underside,vents,zinc,
} from '../precision.ts'
import { bitumen,bleed,bluing,patch,rust,salt } from '../aging.ts'
import { hem,sagPoint } from '../skins.ts'
import { spring } from '../yard/fittings.ts'

export function lifeline(a:Stock){
  for(const s of signs)shoe(a,1.672*s,0,.56,.788,.157)
  if(a.dust)cable(a)
  else if(a.frost)heated(a)
  else rail(a)
  attachment(a,a.dust?.583:a.frost?1.062:.952)
}

/** Forged bail, both legs bossed over a vertical kingpin so that the
 * long axis can follow a pull to either side of the crossing. */
function attachment(a:Stock,y:number){
  const {g,m,fine,cut,facets:n}=a,p:V=[.28,y,.281]
  g.box(m.frame,[.28,y,.211],[.143,.149,.143],cut*.51)
  g.band(iron,p,-.093,.092,.067,0,.009,n,upright)
  g.band(slip,p,-.164,.163,.033,0,.006,n,upright)
  for(const s of signs){
    g.band(m.trim,p,.113*s-.031,.113*s+.032,.053,.023,.007,n,upright)
    if(fine){
      g.band(bluing,p,.15*s-.011,.15*s+.012,.043,.022,.005,n,upright)
      pinhead(a,add(p,[0,.161*s,0]),s>0?table:underside,.023)
    }
  }
  const bail=(k:number):V=>add(p,[0,.111*Math.cos(k*Math.PI),.059+.106*Math.sin(k*Math.PI)])
  const pieces=fine?20:8
  braid(a,[add(p,[0,.111,.026]),...Array.from({length:pieces+1},(_,k)=>bail(k/pieces)),
    add(p,[0,-.111,.024])],.029,slip,fine?12:6)
  if(fine){
    hem(a,t=>bail(.627+.148*t),6,.031,scuff)
    g.pipe(m.trim,add(p,[.049,.014,.007]),add(p,[.088,.016,.021]),.014,n)
  }
}

function rail(a:Stock){
  const {g,m,fine,cut,facets:n}=a,y=.952
  // Forked tubular trestles. The cheek of each stop is backed up by
  // the head casting rather than relying on the thin rail web.
  for(const s of signs){
    const x=1.672*s
    for(const j of signs) {
      const p:V=[x,.123,.246*j],q:V=[x,.849,.066*j],b=along(p,q)
      g.pipe(m.trim,p,q,.063,n)
      for(const t of [.087,.577]){
        g.band(iron,p,t-.049,t+.061,.086,.039,.011,n,b)
        if(fine){
          g.band(zinc,p,t+.041,t+.069,.091,.057,.004,n,b)
          if(t<.2)bolt(a,[x,.217,.313*j],j>0?front:aft,.021)
        }
      }
      if(fine){
        g.box(bluing,[x,.183,.232*j],[.185,.103,.179],.011)
        g.pipe(iron,[x,.326,.182*j],[x,.438,.034*j],.031,10)
      }
    }
    g.box(m.inlay,[x,.857,0],[.219,.251,.326],cut)
    g.box(iron,[x,.734,0],[.287,.091,.351],cut*.54)
    g.box(iron,[1.511*s,y,.011],[.113,.316,.273],cut*.67)
    g.box(m.tread,[1.457*s,y,.023],[.051,.341,.217],cut*.39)
    if(fine){
      g.box(bluing,[x,.448,0],[.071,.093,.202],.011)
      for(const j of signs){
        const b=j>0?front:aft
        bolt(a,[1.511*s,y+.082,.011+.1365*j],b,.027)
        bolt(a,[1.511*s,y-.087,.011+.1365*j],b,.027)
        stamp(a,iron,[x,.867,.177*j],b,clip(.149,.175,[.024,.016,.037,.011]),.042,.008)
        pinhead(a,[x,.881,.177*j],b,.023)
      }
      bleed(a,[x,.877,.177],front,.071,.083,iron)
    }
  }
  g.box(m.frame,[0,y,0],[3.787,.144,.064],cut*.29)
  for(const j of signs)g.box(j===1?zinc:iron,[0,y+.079*j,0],[3.806,.054,.225],cut*.39)
  if(fine){
    g.box(slip,[0,y+.107,0],[3.707,.012,.117],.004)
    for(const s of signs){
      g.box(iron,[0,y-.051,.038*s],[3.672,.031,.039],.006)
      bolt(a,[1.829*s,y+.113,0],table,.021)
    }
  }
  const carrier:V=[.28,y+.059,0]
  for(const s of signs) {
    const p:V=[.28+.219*s,y+.187,0]
    g.band(m.tread,p,-.082,.082,.077,0,.009,n,front)
    g.band(slip,p,-.198,.21,.037,0,.006,n,front)
    for(const j of signs) {
      const b=j>0?front:aft
      g.band(iron,p,.075,.107,.086,.027,.006,n,b)
      if(fine) {
        bearing(a,add(p,[0,0,j>0?.206:-.197]),b,.051,m.trim)
        g.band(zinc,p,.115,.147,.049,.028,.004,n,b)
      }
    }
  }
  // Twin hanger plates and an underslung brake shoe. The offset arm
  // tightens the shoe against the underside of the lower flange.
  g.box(m.frame,[.28,y-.149,0],[.497,.092,.323],cut*.62)
  g.box(m.tread,[.28,y-.116,0],[.427,.047,.242],cut*.49)
  for(const j of signs){
    const b=j>0?front:aft
    const p:V=[.28,y+.048,.183*j]
    stamp(a,j>0?m.inlay:iron,p,b,clip(.638,.464,[.079,.113,.048,.073]),.057,.009)
    if(fine){
      for(const s of signs) {
        bolt(a,spot(p,b,s*.174,-.166),b,.021)
        pinhead(a,spot(p,b,s*.241,.024),b,.016)
      }
      const pin=spot(p,b,-.131,-.051,.007)
      bearing(a,pin,b,.057,m.trim)
      g.beam(bluing,spot(p,b,-.129,-.052,.019),spot(p,b,-.257,.049,.022),.043,.038,.007)
      g.pipe(m.trim,spot(p,b,-.241,.037,.019),spot(p,b,-.311,.095,.026),.024,11)
      bleed(a,spot(p,b,.208,.093),b,.036,.124,j>0?m.inlay:iron)
    }
  }
  if(fine) {
    const p=add(carrier,[0,.076,.196])
    stamp(a,iron,p,front,clip(.263,.112,.023),.029,.006)
    tag(a,add(p,[0,0,.004]),front,.163,'lift')
    g.pipe(iron,add(carrier,[-.288,.063,-.139]),add(carrier,[-.288,.063,.142]),.025,n)
  }
}


function heated(a:Stock) {
  const {g,m,fine,cut,facets:n}=a
  // Roof anchors carry a slotted box guide. The inner flanges of this
  // channel and the lower wiper are both replaceable from the open ends.
  for(const s of signs){
    const x=1.672*s
    g.loft(m.inlay,[[.12,.227,.163,.047],[.616,.137,.109,.031],[1.046,.123,.096,.019]],[x,0,0],upright)
    g.box(m.panel,[x,.751,0],[.296,.228,.321],cut)
    g.box(iron,[x,.912,0],[.234,.133,.268],cut*.57)
    g.box(m.tread,[x,1.09,.119],[.183,.313,.101],cut*.61)
    if(fine){
      const p:V=[x,.753,.171]
      stamp(a,m.inlay,p,front,clip(.219,.149,[.024,.021,.014,.037]),.035,.008)
      for(const j of signs)bolt(a,add(p,[j*.063,0,0]),front,.019)
      g.box(iron,[x,.19,0],[.361,.113,.423],.013)
      g.pipe(m.trim,[x,.216,.193],[x,.691,.132],.026,n)
      g.box(zinc,[x,.453,.171],[.091,.043,.079],.009)
      pinhead(a,[x,.453,.2105],front,.017)
      g.box(bluing,[x,.866,-.157],[.173,.16,.119],.009)
    }
  }
  g.box(iron,[0,1.094,-.183],[3.851,.36,.149],cut*.54)
  g.box(m.inlay,[0,.942,-.036],[3.831,.096,.277],cut*.47)
  g.box(m.trim,[0,.997,.061],[3.763,.051,.121],cut*.38)
  g.box(m.frame,[0,1.218,-.031],[3.841,.092,.259],cut*.41)
  g.box(iron,[0,1.34,-.081],[3.806,.077,.344],cut*.63)
  for(let k=-2;k<=2;k++){
    const p:V=[.763*k,1.271,.133]
    stamp(a,k===-2?tone(m.panel,m.trim,.34):m.panel,p,front,clip(.755,.193,[.014,.026,.013,.029]),.384,.013)
    if(fine){
      for(const s of signs)bolt(a,spot(p,front,.319*s,.028),front,.016)
      const q=add(p,[.166,.064,.003])
      if(k===-2)patch(a,add(q,[-.147,-.068,-.003]),front,.219,.123,m.trim)
      if(k===1)bleed(a,spot(p,front,.319,.027),front,.051,.103,m.panel,salt)
      g.box(iron,[.763*k,1.367,-.046],[.081,.037,.249],.008)
      pinhead(a,[.763*k,1.3855,-.124],table,.012)
    }
  }
  // Heated rear conduit. End loop returns behind the column, inset
  // from the tie-off slot and the full travel of the shoe.
  line(a,m.trim,[[-1.672,.846,-.179],[-1.677,1.146,-.314],[1.681,1.146,-.314],[1.672,.855,-.172]],.034,.097)
  for(const x of [-1.312,-.613,.017,.641,1.343]){
    g.box(m.frame,[x,1.131,-.281],[.087,.131,.127],cut*.47)
    if(fine)bolt(a,[x,1.125,-.3445],aft,.023)
  }
  const p:V=[.28,1.081,.221]
  g.box(iron,[.28,1.108,.134],[.689,.092,.099],cut*.52)
  stamp(a,m.inlay,p,front,clip(.766,.247,[.049,.074,.031,.021]),.091,.013)
  for(const s of signs){
    const q:V=[.28+.239*s,1.094,.063]
    g.band(m.tread,q,-.096,.071,.073,0,.011,n,front)
    g.band(slip,q,-.082,.173,.046,0,.005,n,front)
    g.box(gasket,[.28+.323*s,1.09,.141],[.061,.157,.189],cut*.41)
    if(fine){
      bearing(a,add(q,[0,0,.174]),front,.05,iron)
      const r:V=[.28+.311*s,1.106,.237]
      stamp(a,m.trim,r,front,clip(.033,.119,.007),.061,.003)
      pinhead(a,r,front,.011,iron)
    }
  }
  if(fine){
    const q:V=[1.639,1.109,-.333]
    g.box(bluing,q,[.317,.281,.179],.019)
    vents(a,[1.641,1.163,-.433],aft,.193,.091,3,iron)
    pinhead(a,[1.71,1.044,-.4225],aft,.021,m.signal)
    const r:V=[.28,1.17,.228]
    stamp(a,m.panel,r,front,clip(.206,.047,.009),.019,.006)
    pinhead(a,add(r,[.071,0,0]),front,.011)
    g.pipe(m.trim,[-1.807,.949,.105],[1.813,.949,.105],.016,10)
    for(const x of [-1.28,-.632,.186,.917,1.306])g.band(m.inlay,[x,.949,.105],-.026,.031,.027,.009,.005,n,across)
  }
}


function cable(a:Stock){
  const {g,m,fine,cut,facets:n}=a
  for(const s of signs){
    const x=1.672*s
    g.box(iron,[x,.352,0],[.164,.469,.163],cut)
    for(const j of signs)g.beam(m.trim,[x,.149,.306*j],[x,.49,.048*j],.079,.071,cut*.41)
    g.box(m.tread,[x,.587,-.021],[.224,.272,.313],cut)
    g.band(iron,[x,.568,0],-.203,.149,.114,0,.014,n,front)
    g.band(zinc,[x,.635,0],.08,.173,.074,0,.013,n,side(-s))
    if(fine){
      bearing(a,[x,.568,.147],front,.073,zinc)
      bearing(a,[x,.568,-.202],aft,.059,m.trim)
      g.box(m.inlay,[x,.214,.236],[.192,.164,.141],.013)
      for(const j of signs)bolt(a,[x+.053*j,.222,.3065],front,.022)
      g.band(iron,[x,.635,0],.099,.211,.056,0,.004,6,side(s))
      bolt(a,[x,.723,-.087],table,.027)
      bleed(a,[x+.053,.223,.3065],front,.05,.078,m.inlay,rust)
    }
  }
  const point=(k:number)=>sagPoint([-1.651,.635,0],[1.651,.635,0],.083,k)
  hem(a,point,fine?32:12,.028,zinc)
  g.pipe(bitumen,[-1.661,.535,-.124],[1.672,.535,-.124],.018,n)
  spring(a,[-1.453,.615,0],[-.907,.572,0],.066,10,bluing)
  g.pipe(iron,[-1.567,.617,0],[-1.391,.612,0],.052,n)
  g.band(iron,[1.278,.606,0],-.197,.194,.059,0,.011,8,across)
  g.band(m.trim,[1.278,.606,0],-.137,.127,.073,.024,.008,n,across)
  if(fine){
    // A tension witness against the adjuster land and a separately
    // swaged safety line into the same two castings.
    g.box(iron,[1.281,.67,0],[.177,.043,.043],.007)
    pinhead(a,[1.328,.6915,0],table,.016,m.accent)
    for(const s of signs) {
      g.band(scuff,[1.278,.606,0],.156,.203,.066,.026,.008,6,side(s))
      g.band(zinc,[1.416*s,.535,-.124],-.157,.151,.036,.011,.006,n,across)
      g.band(bluing,[1.298*s,.535,-.124],-.019,.021,.043,.031,.004,n,across)
      ferrule(a,[1.541*s,.535,-.124],[s,0,0],.034)
    }
  }
  // Coaxial lobes sit over and under the running wire. A second closed
  // keeper straddles the unloaded rear cable and cannot jump the end stop.
  const traveler:V=[.28,.559,.137]
  stamp(a,m.frame,traveler,front,clip(.517,.344,[.038,.067,.12,.067]),.083,.012)
  stamp(a,iron,[.28,.562,-.09],aft,clip(.498,.353,.042),.045,.011)
  g.box(iron,[.28,.554,-.126],[.119,.189,.153],cut*.47)
  g.band(zinc,[.28,.535,-.124],-.139,.128,.064,.014,.007,n,across)
  for(const s of signs){
    for(const j of signs){
      const q:V=[.28+.135*s,.554+.092*j,0]
      g.turn(j>0?zinc:iron,q,[[-.062,.024],[-.061,.077],[-.034,.078],[0,.06],[.037,.077],[.068,.08],
        [.068,.026],[-.062,.024]],n,front)
      g.band(iron,q,-.111,.154,.031,0,.006,n,front)
      if(fine){
        bearing(a,add(q,[0,0,.153]),front,.036,j>0?m.trim:scuff)
        pinhead(a,add(q,[0,0,-.111]),aft,.024)
      }
    }
  }
  g.box(m.inlay,[.28,.563,.136],[.149,.203,.117],cut*.56)
  if(fine) {
    const q:V=[.131,.515,.143]
    g.beam(m.trim,q,[.061,.626,.163],.041,.027,.005)
    bearing(a,q,front,.041,bluing)
    g.pipe(iron,[.084,.579,.161],[.032,.661,.165],.018,10)
    bleed(a,[.409,.635,.137],front,.067,.118,m.frame,rust)
  }
}

