import {add, Y,Z,type Coating,type V} from '../../../vessel/geometry'
import {metal} from '../../../port/metalwork'
import {front,shade,sides,vertical} from '../form.ts'
import {scuff,weep} from '../wear.ts'
import {aft,black,bolt,bolts,boot,brass,down,ink,label,lamp,nickel,oil,opaque,point,red,steel,type Bench} from './frame.ts'

export const yDeck=.382
const yellow=metal.enamel(0xa07841)
// The landing latch loads this narrow hardened wear strip. The edge of
// the adjacent part is flush at z = 1.376, including the corner radius.
export function sill(b:Bench,stock:Coating){
  const {g,fine}=b
  const c:V=[0,.285,1.267]
  g.box(black,c,[1.314,.169,.211],.017)
  g.box(steel,[0,.336,1.305],[1.229,.092,.142],.008)
  for(const s of sides){
    g.box(stock,[s*.693,.284,1.231],[.163,.172,.217],.019)
    const a:V=[s*.69,.279,1.338]
    g.band(black,a,-.033,.011,.054,0,.005,b.n,front)
    g.band(nickel,a,.003,.023,.041,0,.007,b.n,front)
    if(fine)bolt(b,add(a,[0,0,.023]),Z,.019,brass)
  }
  if(fine){
    for(let k=0;k<19;k++){
      const x=(k-9)*.061
      g.box(k%3?boot:yellow,[x,.3817,1.319],[.044,.0026,.04])
    }
    for(const s of sides){
      bolt(b,[.501*s,.256,1.3725],Z,.005)
      scuff(g,[.151*s,.382,1.278],[.451*s,.382,1.291],Y,.011,31+s,nickel)
    }
  }
}

// The slip shoes are short and passive. Backstops, thermal locks and
// cabin mountings are specific to each car. No part crosses the rail.
export function slippers(b:Bench,stock:Coating){
  const {g,fine}=b
  for(const s of sides){
    const a=point([.91*s,1.545,-1.376])
    g.box(steel,a(0,0,.149),[.239,.681,.146],.013)
    g.box(black,a(0,0,.079),[.19,.719,.092],.011)
    g.box(brass,a(0,0,.023),[.105,.664,.046],.005)
    for(const t of sides){
      const p=a(0,.207*t,.117)
      g.box(stock,p,[.283,.132,.118],.01)
      if(fine)for(const k of sides){
        bolt(b,add(p,[.1415*k,0,0]),[k,0,0],.019)
        bolt(b,add(p,[.105*k,0,-.059]),aft[0],.011)
      }
    }
  }
  const crown:V=[0,3.651,-1.02]
  g.band(oil,crown,-.166,-.081,.121,0,.008,b.n,vertical)
  g.band(black,crown,-.135,-.041,.101,0,.006,8,vertical)
  g.band(nickel,crown,-.063,0,.074,0,.006,b.n,vertical)
  if(fine){
    g.band(stock,crown,-.112,-.079,.115,.083,.006,b.n,vertical)
    for(const s of sides)bolt(b,add(crown,[.121*s,-.129,0]),[s,0,0],.014)
  }
}

// One metal-sided maintained switch, an actual deep lamp well, welded
// stop and recessed cap. Used on a jamb or on an interior bulkhead.
export function hardStop(b:Bench,centre:V,stock:Coating){
  const {g,fine,n}=b
  const p=point(centre)
  g.box(black,centre,[.194,.323,.084],.014)
  g.box(stock,p(0,-.002,.048),[.176,.292,.036],.009)
  g.band(boot,p(0,-.034,.066),-.016,.024,.067,0,.007,n,front)
  g.band(red,p(0,-.034,.066),.014,.043,.053,0,.006,n,front)
  g.band(shade(red,1.109),p(0,-.034,.066),.036,.051,.036,0,.005,n,front)
  g.box(opaque,p(0,.071,.067),[.116,.036,.017],.004)
  if(fine){
    label(b,p(0,.071,.0755),'HOLD',.022,lamp)
    bolts(b,p(0,-.002,.066),.134,.236,.009)
    weep(g,p(-.067,.116,.066),[.006,-.142,0],Z,.017,37)
  }else g.box(lamp,p(0,.071,.078),[.067,.012,.011])
}

export function compressorLamp(b:Bench,centre:V,w:number,coat:Coating=ink){
  const {g,fine}=b
  g.box(black,centre,[w,.111,.154],.014)
  g.box(coat,add(centre,[0,-.066,.004]),[w*.878,.055,.081],.011)
  if(fine){
    for(const s of sides)bolt(b,add(centre,[s*.465*w,-.0555,.009]),down[0],.012)
    for(let i=0;i<7;i++){
      const a=add(centre,[w*.842*(i-3)/6,-.076,.008])
      g.box(oil,a,[.012,.087,.123],.003)
    }
  }
}
