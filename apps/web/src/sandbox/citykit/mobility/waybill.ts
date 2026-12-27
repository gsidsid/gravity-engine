// Small solid stencil transfers and insulated switchgear. The city's
// maintenance stencil comes from the same sign shop as the market fascias.
import { type V,type Axes,type Coating,cross,sub,tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { alphabet } from '../market/signs.ts'
import { type Yard,pair } from './coachwork.ts'
import { at,brass,cast,clock,dark,die,gun,ivory,meter,nickel,oxide,rect,screw,shade,steel } from './machining.ts'
import { bleed,fretting } from './yardwear.ts'

export function stamp(a:Yard,p:V,b:Axes,text:string,h:number,tint:Coating=ivory) {
  const {g}=a,scale=h/8,d=Math.min(.0015,h*.045)
  for(let i=0;i<text.length;i++){
    if(text[i]===' ')continue
    const offset=(i-(text.length-1)/2)*7.1*scale
    for(const {rim,start,end} of alphabet[text[i]]) {
      const front=rim.map(([x,y])=>at(p,b,offset+x*scale,y*scale,d))
      const back=rim.map(([x,y])=>at(p,b,offset+x*scale,y*scale,-d))
      g.face(front,tint,b[0])
      for(let k=0;k<4;k++) {
        if((k===1&&!end)||(k===3&&!start))continue
        const j=(k+1)%4
        g.face([front[k],front[j],back[j],back[k]],tint,cross(sub(front[j],front[k]),b[0]))
      }
    }
  }
}

export function gauge(a:Yard,p:V,b:Axes,r:number) {
  const {g,m,fine}=a
  const n=fine?28:9
  g.turn(gun,p,[[-.78*r,.65*r],[-.66*r,r],[-.21*r,r],[.02*r,r],[.055*r,.74*r],[-.12*r,.62*r]],n,b)
  g.turn(nickel,p,[[-.24*r,.961*r],[-.19*r,1.03*r],[.08*r,1.02*r],[.12*r,.96*r],[.11*r,.81*r],[-.06*r,.79*r]],n,b)
  g.band(fine?metal.ceramic(0xb1ac99):steel,p,-.12*r,0,.84*r,0,.018*r,n,b)
  if(!fine)return
  for(let j=0;j<19;j++) {
    const q=clock(b,j*.242-2.178)
    g.box(j<4?oxide:shade,at(p,q,0,.654*r,.007*r),[.025*r,.041*r,r*(j%3?.135:.251)],0,q)
  }
  const dial=clock(b,a.ice?.85:a.dust?-.87:.292)
  g.box(gun,at(p,dial,0,.171*r,.041*r),[.089*r,.072*r,.821*r],0,dial)
  g.band(m.accent,p,.034*r,.158*r,.143*r,0,.033*r,12,b)
  stamp(a,at(p,b,0,-.355*r),b,'BAR',.191*r,steel)
}

const insulator=metal.carbon(0x242526), keypad=metal.ceramic(0x797b72), slate=metal.enamel(0x344044)

/** Recessed ticketing instrument. Use the front plate datum at p. Back
 * projects 115 mm in -normal, louvre lip projects 42 mm in +normal. */
export function meterBox(a:Yard,p:V,b:Axes,verb:string,route:string) {
  const {g,m,fine,ice,dust}=a, v=(x:number,y:number,z=0)=>at(p,b,x,y,z)
  const bark=dust?metal.satin(0x5f5040):ice?metal.satin(0x596467):slate
  const sign=dust?metal.optic(0xe7aa6c):ice?metal.optic(0x9fc1c5):metal.optic(0x99c1aa)
  if(!fine) {
    g.box(bark,v(0,0,-.055),[.12,.309,.345],.011,b)
    g.box(meter,v(0,.046,.007),[.017,.252,.142],0,b)
    g.box(sign,v(-.036,.059,.016),[.005,.116,.02],0,b)
    g.box(steel,v(.016,-.11,.004),[.022,.209,.061],.008,b)
    return
  }
  const path:[number,number][]=[[-.159,-.14],[-.123,-.173],[.142,-.173],[.161,-.15],
    [.161,.16],[.151,.172],[-.146,.172],[-.159,.158]]
  die(a,insulator,v(0,0,-.014),b,path,.101,.008,2)
  die(a,bark,p,b,path.map(([x,y])=>[x*.978,y*.984]),.029,.006,3)
  die(a,dark,v(-.017,.048,.003),b,rect(.244,.157),.014,.011,3)
  die(a,meter,v(-.017,.048,.006),b,rect(.22,.136),.006,.006,2)
  stamp(a,v(-.018,.081,.006),b,verb,.028,sign)
  for(let j=0;j<4;j++){
    const x=-.098+j*.021
    g.box(j<3?m.glow:steel,v(x,.014,.0067),[.0028,.012,.021],0,b)
  }
  stamp(a,v(.036,.019,.006),b,route,.031,ivory)
  g.box(m.frame,v(0,.137,.013),[.046,.306,.012],.002,b)
  g.box(steel,v(0,.139,.036),[.006,.295,.014],.001,b)
  // Side strip and insulated split keypad. The coin/radio port sits behind
  // a folded anti-rain lip and a full-width rubber flap.
  for(let j=0;j<4;j++){
    const c=v(.119,.093-j*.033,.001)
    g.turn(j===1?oxide:cast,c,[[-.009,.01],[.005,.012],[.008,.01],[.008,0]],12,b)
    g.box(j===2?sign:shade,at(c,b,0,0,.0084),[.002,.01,.003],0,b)
  }
  g.box(gun,v(-.037,-.083,.003),[.012,.186,.075],.003,b)
  for(let i=0;i<2;i++)for(let j=0;j<5;j++) {
    const center=v(-.105+.034*j,-.064-i*.034,.01)
    g.box(i===1&&j===4?m.accent:keypad,center,[.011,.027,.026],.002,b)
    g.box(insulator,at(center,b,0,0,.0054),[.0014,.01,j%2?.004:.009],0,b)
  }
  const r=v(.091,-.086,.006)
  g.turn(steel,r,[[-.013,.03],[.004,.036],[.009,.034],[.01,.024],[.006,.018]],22,b)
  g.turn(insulator,r,[[0,.028],[.014,.029],[.019,.024],[.019,0]],18,b)
  for(let j=0;j<3;j++) {
    const q=clock(b,tau*j/3)
    g.box(j===0?m.signal:brass,at(r,q,0,.019,.0196),[.002,.009,.004],0,q)
  }
  g.box(dark,v(-.031,-.142,.002),[.008,.16,.014],0,b)
  g.box(nickel,v(-.031,-.136,.01),[.027,.169,.006],.001,b)
  for(const s of pair){
    screw(a,v(s*.134,.154),b,.009)
    screw(a,v(s*.135,-.123),b,.009)
  }
  fretting(a,v(0,.139,.039),b,.264,.005,13,62)
  bleed(a,v(.103,-.122),b,.033,.017,148)
}
