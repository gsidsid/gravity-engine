// Lost freight and bond counters. Seals are physically wired to the
// lot. Tokens and ledger slips are sorted in a separate payout tray.
import { type V, type Coating, X, Y, Z, tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, coal, forward, sides, upright, web } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, brass, iron, label, nickel, plate, scuffs } from './fabrication.ts'
import { black, haze, linen, mesh, mill, oxide, pewter, runoff, scale, tar, webbing } from './salvage.ts'
import { cubic, pad, strand } from './tailor.ts'
import { letters } from './signs.ts'
import { flaps } from './machinery.ts'
import { encoder } from './radio.ts'

export const tinplate=metal.satin(0x706e65), canvas=metal.cord(0x63513f)
const tag=metal.grit(0x937c5b), nickelBronze=metal.turned(0x957448), graphite=metal.carbon(0x26282a)

export function tokens(b:Bench,[x,y,z]:V,h:number,value:number){
  const {g,n,fine}=b
  const c:V=[x,y,z],stock=[pewter,nickelBronze,aged(oxide,1.216)][value%3]
  g.band(aged(stock,.814),c,-.002,h,.043,.009,.002,n,upright)
  const count=Math.floor(h/.011)
  if(fine)for(let j=0;j<count;j++){
    const v=.011*j
    g.band(aged(stock,.893+.119*Math.cos(j*1.473)),c,v,v+.008,.046,.038,.002,11,upright)
  }
  g.band(stock,c,h-.007,h+.002,.046,.011,.002,n,upright)
  if(fine){
    for(let i=0;i<4;i++){
      const a=tau*i/4+.131
      const p=(r:number):V=>[x+r*Math.sin(a),y+h+.002,z+r*Math.cos(a)]
      g.beam(aged(ash,.863),p(.021),p(.037),.003,.003)
    }
  }
}

export function escrow(b:Bench,[x,y,z]:V){
  const {g,m,fine}=b
  g.box(aged(m.inlay,.617),[x,y+.027,z],[.713,.057,.472],.009)
  g.box(aged(m.frame,.651),[x,y+.057,z],[.631,.019,.427],.007)
  for(let j=0;j<5;j++){
    const u=x+(j-2)*.117
    for(const s of sides)tokens(b,[u,y+.066,z+s*.088],.036+(.019*(j%3))+.009*s,(j+1)%3)
  }
  for(const s of sides){
    const u=x+.305*s
    g.box(aged(iron,.721),[u,y+.064,z],[.034,.074,.435],.006)
    if(fine)for(const t of sides)bolt(b,[u,y+.101,z+.169*t],.017,Y)
  }
  g.box(aged(blueing,.718),[x,y+.081,z+.178],[.643,.059,.063],.005)
  if(fine)for(let j=0;j<5;j++){
    label(b,[x+.119*(j-2),y+.084,z+.2095],.087,.039,''+(5+5*j),linen,tar)
  }
}

export function vault(b:Bench,[x,y,z]:V,w:number,h:number,d:number,stock:Coating){
  const {g,m,n,fine}=b
  const front=z+d*.5
  g.box(aged(mill,.834),[x,y+h*.5,z],[w,h,d],.046)
  plate(b,[x,y+h*.5,front-.011],w-.041,h-.041,.133,aged(m.trim,.64),.037)
  g.box(coal,[x,y+h*.5,front+.044],[w-.106,h-.103,.067],.027)
  plate(b,[x,y+h*.501,front+.085],w-.134,h-.139,.087,stock,.036)
  const a=x-.059,r=Math.min(w,h)*.217
  const c:V=[a,y+.53*h,front+.151]
  g.band(aged(iron,.679),c,-.077,.069,r*.462,0,.009,n,forward)
  g.band(aged(tinplate,.704),c,.087,.134,r,r*.847,.009,n*2,forward)
  g.pipe(iron,[a,c[1],c[2]+.061],[a,c[1],c[2]+.151],.047,b.n)
  for(let j=0;j<4;j++){
    const t=tau*j/4+.467
    const p=(u:number):V=>[a+r*u*Math.cos(t),c[1]+r*u*Math.sin(t),c[2]+.11]
    g.beam(aged(nickel,.813),p(.111),p(.917),.027,.032,.004)
  }
  for(const s of sides){
    const u=x+w*.41,v=y+h*(.5+.282*s)
    g.box(ash,[u,v,front+.093],[.144,.201,.211],.017)
    g.pipe(pewter,[u,v-.124,front+.181],[u,v+.127,front+.181],.043,b.n)
    if(fine)bolt(b,[u,v+.127,front+.181],.039,Y)
  }
  encoder(b,[x-w*.278,y+.748*h,front+.1285],.059,.971)
  label(b,[x-.031,y+h*.184,front+.1285],w*.427,.073,'BOND',linen,tar,true)
  if(fine){
    boltSet(b,[x-.039,y+h*.499,front+.1285],w-.324,h-.219,.023)
    runoff(b,[x-.029,y+h*.741,front+.1285],Z,w*.539,h*.428,aged(stock,.599),27,21)
  }
}

// A sealed holdall, visibly cinched around its perimeter. The canvas
// body is slightly fuller toward one end. Two carry loops and a bent
// numbered seal connect the webbing and the crimp.
export function luggage(b:Bench,[x,y,z]:V,stock:Coating,id:string){
  const {g,n,fine,tube}=b
  g.box(aged(iron,.632),[x,y+.032,z],[.629,.067,.399],.027)
  pad(b,stock,[x-.017,y+.211,z],[.376,.211,.219],[X,Y,Z],fine?19:11,fine?13:9)
  g.box(aged(webbing,.844),[x,y+.364,z],[.513,.071,.118],.014)
  for(const s of sides){
    const u=x+s*.179
    web(b,aged(mill,.829),u,.044,.016,[[y+.033,z-.151],[y+.164,z-.21],[y+.289,z-.184],[y+.397,z-.078],
      [y+.413,z+.041],[y+.358,z+.159],[y+.219,z+.212],[y+.096,z+.188],[y+.049,z+.139]])
    g.box(aged(iron,.847),[u,y+.244,z+.201],[.076,.079,.051],.009)
    bolt(b,[u,y+.247,z+.2265],.016)
    tube(aged(stock,.676),[[u,y+.369,z],[u,y+.503,z-.049],[u-s*.15,y+.511,z-.043],[u-s*.154,y+.387,z]],.019,.047)
  }
  g.box(aged(iron,.668),[x+.013,y+.223,z+.201],[.224,.099,.041],.007)
  label(b,[x+.008,y+.228,z+.2215],.177,.079,id,tag,black,true)
  if(!fine)return
  strand(b,aged(brass,.769),cubic([x-.163,y+.263,z+.207],[x-.141,y+.122,z+.297],[x-.062,y+.151,z+.217],[x-.066,y+.219,z+.204],17),.004,6)
  g.pipe(aged(oxide,1.129),[x-.128,y+.173,z+.21],[x-.128,y+.173,z+.261],.019,n)
  g.box(ash,[x+.083,y+.411,z+.033],[.136,.033,.059],.007)
  scuffs(b,[x-.271,y+.028,z+.1995],X,Z,.519,.014,32,oxide,9)
}

export function bars(b:Bench,c:V,w:number,h:number){
  const {g,m,fine}=b
  const [x,y,z]=c
  for(const s of sides){
    const u=x+s*w*.5,v=y+s*h*.5
    g.box(aged(m.frame,.717),[u,y,z],[.091,h+.074,.127],.009)
    g.box(aged(iron,.771),[x,v,z],[w+.173,.097,.143],.009)
    for(const t of sides){
      g.box(ash,[u,y+t*h*.5,z+.061],[.116,.118,.073],.009)
      bolt(b,[u,y+t*h*.5,z+.0975],.039)
    }
  }
  const qty=Math.max(2,Math.round(w/.143))
  for(let j=1;j<qty;j++){
    const u=x+w*(j/qty-.5)
    g.pipe(aged(j%3===0?haze:tinplate,.731),[u,y-h*.5,z],[u,y+h*.5,z],.023,8)
    if(fine)for(const s of sides)g.pipe(aged(brass,.578),[u,y+s*(h*.5-.024),z],[u,y+s*(h*.5-.091),z],.032,8)
  }
  if(fine)mesh(b,[x,y,z-.061],Z,w,h,.129,aged(mill,.884))
}

export function tariffs(b:Bench,[x,y,z]:V){
  const {g,m,fine}=b
  g.box(aged(m.inlay,.681),[x,y,z],[1.157,.787,.161],.031)
  g.box(graphite,[x,y,z+.083],[1.066,.714,.037],.017)
  for(const [j,region] of ['DOCK','RAIL','AIR','FEE'].entries()){
    const v=y+.248-j*.164
    g.box(aged(j%2?mill:graphite,.919),[x-.131,v,z+.104],[.697,.137,.042],.009)
    letters(b,region,[x-.312,v,z+.126],.078,aged(linen,.871))
    if(fine)g.box(j===3?m.accent:m.signal,[x+.036,v,z+.127],[.109,.013,.009])
    flaps(b,[x+.286,v,z+.103],.089,['071','043','215','055'][j],tar,aged(linen,1.117))
  }
  if(fine){
    boltSet(b,[x,y,z+.0805],1.081,.707,.027)
    runoff(b,[x-.087,y+.217,z+.1015],Z,.744,.489,scale,28,17)
  }
}
