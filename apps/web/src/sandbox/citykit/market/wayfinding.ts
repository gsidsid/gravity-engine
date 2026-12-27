// Cartridge atlas. A slack take-up roll sits at the lower edge. The paired
// rollers can be withdrawn sideways after the drive or spring cap comes off.
import { type V, X, Z } from '../../vessel/geometry'
import { type Bench, sides, web, upright, coal } from './craft.ts'
import { aged, ash, bolt, blueing, brass, iron, label, scuffs, vent } from './fabrication.ts'
import { haze, harness, linen, patch, pewter, runoff, tar, scale, oxide } from './salvage.ts'
import { arch, bow, endWall } from './architecture.ts'
import { printChart, wheel, vellum } from './editions.ts'
import { cheek, push, shoe } from './machinery.ts'
import { letters } from './signs.ts'

function chart(b:Bench,x:number,legend:string){
  const {g,m,n,fine}=b
  const y=1.338,z=.114
  g.box(aged(m.frame,.859),[x,y,.046],[.882,.716,.128],.028)
  // A tensioned chart web sits just proud of a planed metal platen.
  g.box(aged(vellum,.722),[x,y,.108],[.781,.792,.011])
  printChart(b,[x,y,z],.774,.657,legend)
  const mapInk=legend==='NORTH'?haze:legend==='SOUTH'?scale:iron
  if(fine){
    // The cold-side charts show a flooded sector with a contour fan.
    // Long-haul charts instead carry the surveyed no-drill strip.
    if(legend==='NORTH')for(let i=0;i<5;i++){
      const r=.049+i*.013
      const p=(a:number):V=>[x-.193+Math.cos(a)*r*1.07,y+.012+Math.sin(a)*r*.776,z+.0053]
      for(let j=0;j<8;j++)g.pipe(mapInk,p(.416*j),p(.416*(j+1)),.0017,5)
    }
    if(legend==='SOUTH')for(let i=0;i<12;i++){
      const u=.134+i*.012
      g.beam(mapInk,[x+u,y-.198,z+.0054],[x+u+.057,y-.097,z+.0061],.003,.0028)
    }
    if(legend!=='NORTH'){
      g.box(aged(m.frame,.735),[x,1.34,-.03],[.606,.492,.037],.018)
      patch(b,[x,1.34,-.0485],[0,0,-1],.543,.426,aged(m.frame,.819))
    }
  }
  for(const s of sides){
    const cy=y+.386*s,r=s<0?.071:.092
    const c:V=[x,cy,z-r+.002]
    g.pipe(iron,[x-.512,cy,c[2]],[x+.535,cy,c[2]],.031,10)
    g.band(aged(vellum,s===1?.92:.816),c,-.386,.386,r,0,.003,n)
    g.box(aged(m.frame,.781),[x+.423*s,y,-.025],[.085,.927,.221],.014)
    g.box(m.trim,[x+.408*s,y,.091],[.058,.879,.079],.011)
    for(const t of sides){
      const v=x+.384*t
      g.band(pewter,c,.392*t-.014,.392*t+.014,r+.01,r*.573,.003,n)
      if(fine){
        g.band(aged(brass,.737),c,.367*t-.009,.367*t+.009,r+.003,r-.007,0,n)
        g.box(iron,[v,cy,.118],[.036,.099,.039],.006)
        bolt(b,[v,cy,.1375],.018)
      }
    }
    if(fine){
      for(let j=-7;j<=7;j++){
        const v=y+j*.041
        g.box(aged(m.trim,.614),[x+.414*s,v,.131],[j%3?.012:.037,.002,.003])
      }
      bolt(b,[x+.407*s,y+.315,.1305],.017)
      bolt(b,[x+.407*s,y-.315,.1305],.017)
      scuffs(b,[x+.397*s,.976,.1305],[0,1,0],Z,.639,.005,s,brass,8)
    }
  }
}

function archMap(b:Bench){
  const {g,m,n,fine,tube}=b
  const x=-.101
  chart(b,x,'GATE')
  g.box(blueing,[0,.037,-.063],[1.382,.074,.573],.019)
  g.box(millStone,[0,.113,-.063],[1.317,.129,.514],.023)
  for(const s of sides){
    const cx=.529*s,c:V=[cx,0,-.098]
    g.turn(aged(m.frame,.87),c,[[.125,0],[.125,.129],[.248,.126],[.356,.069],[.832,.069],[.911,.092],[1.873,.092],[1.894,0]],n,upright)
    for(const v of [.258,.746,1.736])g.band(aged(m.trim,.833),c,v,v+.054,.102,.061,.007,n,upright)
    g.beam(aged(iron,.721),[cx,.433,-.099],[.171*s,.861,-.098],.066,.093,.008)
    g.box(aged(m.inlay,.687),[cx+.039*s,1.378,-.083],[.108,.839,.203],.008)
    tube(pewter,[[cx,.969,-.077],[cx,.921,-.262],[cx,.254,-.243]],.022,.084)
  }
  g.box(aged(iron,.861),[0,.886,-.045],[1.276,.114,.31],.016)
  g.box(aged(m.inlay,.674),[0,.899,.111],[1.238,.123,.059],.012)
  label(b,[-.214,.886,.1405],.511,.079,'INNER BELT',linen,tar,true)
  g.box(aged(m.panel,.745),[.479,1.311,.005],[.204,.806,.369],.014)
  g.pipe(iron,[.463,1.023,.173],[.463,1.023,.248],.065,n)
  wheel(b,[.463,1.023,.262],.172)
  label(b,[.479,1.554,.1895],.141,.084,'ROLL',linen,tar)
  for(const s of sides)g.pipe(pewter,[.478,1.423+s*.036,.174],[.478,1.423+s*.036,.21],.024,9)
  const edge=bow(0,1.793,.719,.212,fine?19:9)
  endWall(b,m.frame,edge,-.053,.156)
  arch(b,aged(m.panel,.791),edge,-.031,.041,.475)
  g.box(iron,[0,1.857,.058],[.81,.111,.111],.019)
  g.box(coal,[0,1.851,.113],[.782,.092,.046],.011)
  letters(b,'CONCOURSE',[0,1.854,.1372],.075,aged(linen,1.249))
  if(fine){
    arch(b,m.trim,edge.slice(1,-1),.203,.019,.017)
    g.box(m.trim,[0,.836,.151],[1.202,.018,.046],.004)
    g.box(millStone,[0,.65,-.261],[1.147,.086,.077],.009)
    harness(b,[-.434,.883,-.166],[.534,.694,-.264],.221,tar,2,.011)
    for(const s of sides)runoff(b,[s*.471,.155,.194],Z,.164,.046,oxide,s+17,8)
    g.box(iron,[.467,1.287,.195],[.193,.115,.053],.012)
    scuffs(b,[.391,1.285,.2215],X,Z,.152,.034,11)
    g.box(ash,[.467,1.285,.221],[.057,.073,.014])
  }
}
const millStone=aged(ash,.898)

function thermalMap(b:Bench){
  const {g,m,fine}=b
  chart(b,0,'NORTH')
  shoe(b,0,-.032,.94,.697,.158,iron)
  g.loft(aged(m.inlay,.865),[
    [.12,.298,.361,.059,-.061],[.307,.292,.381,.063,-.067],
    [.774,.197,.21,.048,-.137],[.936,.179,.307,.041,-.124],
  ],undefined,upright)
  g.box(blueing,[0,.427,.119],[.423,.319,.111],.023)
  vent(b,[0,.424,.175],.371,.224,pewter,7)
  g.box(iron,[0,1.353,-.208],[.85,.987,.273],.037)
  for(const s of sides){
    const cx=s*.504
    cheek(b,aged(m.panel,.911),cx,.179,[
      [.917,-.34],[.783,-.117],[.849,.281],[1.052,.326],
      [1.698,.278],[1.851,.107],[1.809,-.344],
    ])
    g.box(iron,[s*.378,1.37,-.35],[.071,.762,.07],.017)
    g.box(aged(m.inlay,.827),[s*.441,1.339,.184],[.086,.799,.103],.019)
    g.box(coal,[s*.442,1.347,.223],[.058,.641,.051],.009)
    g.box(m.glow,[s*.442,1.331,.248],[.016,.584,.012])
    if(fine){
      patch(b,[.5935*s,1.199,-.056],[s,0,0],.395,.521,m.inlay)
      runoff(b,[.5935*s,1.729,-.035],[s,0,0],.296,.214,pewter,3+s,21)
    }
  }
  patch(b,[0,1.416,-.3445],[0,0,-1],.539,.434,aged(m.panel,.609))
  g.box(m.panel,[0,1.804,-.016],[1.147,.171,.697],.059)
  g.box(iron,[0,1.838,.32],[.881,.078,.048],.008)
  label(b,[.317,1.835,.344],.201,.057,'5KV',linen,tar,true)
  web(b,m.inlay,0,1.042,.053,[[.921,.081],[.914,.377],[.772,.352],[.72,.155]])
  g.box(aged(m.frame,.654),[0,.841,.338],[.84,.147,.121],.023)
  for(const s of sides)push(b,[s*.278,.844,.3985],.046,s<0?pewter:m.accent)
  g.box(m.glass,[0,.839,.402],[.377,.102,.017],.006)
  letters(b,'ZONE 2',[0,.843,.412],.061,m.signal)
  g.box(aged(m.panel,.757),[0,.761,.024],[.684,.114,.427],.034)
  if(fine)scuffs(b,[-.367,.801,.3985],X,Z,.693,.008,37,ash,11)
}

function blindMap(b:Bench){
  const {g,m,fine,tube}=b
  chart(b,.057,'SOUTH')
  shoe(b,0,.009,1.387,.716,.126,scale)
  for(const s of sides){
    const x=.54*s
    cheek(b,aged(m.panel,.574),x,.193,[[.093,-.312],[.094,.323],[.891,.167],[1.02,-.175]])
    g.box(aged(m.inlay,.873),[x,1.369,-.127],[.133,1.088,.163],.016)
    g.pipe(pewter,[x,.368,.16],[x,1.89,-.151],.042,8)
    g.pipe(iron,[x,.313,-.204],[x,1.387,-.056],.028,8)
    web(b,m.trim,x,.104,.048,[[1.468,-.127],[1.862,.318],[1.938,.354]])
    if(fine){
      patch(b,[.6365*s,.436,.009],[s,0,0],.297,.187,aged(oxide,.838))
      g.box(millStone,[x,1.294,-.026],[.151,.16,.243],.008)
    }
  }
  g.box(blueing,[0,.824,-.091],[1.201,.137,.176],.016)
  g.box(aged(m.panel,.63),[0,1.867,-.032],[1.234,.107,.253],.012)
  for(const [i,y] of [.794,1.838].entries()){
    const z=i?.246:.178
    g.pipe(aged(m.trim,.777),[-.68,y,z],[.68,y,z],.031,9)
    for(const s of sides)tube(iron,[[s*.586,y-.074,-.077],[s*.586,y,z],[s*.651,y,z]],.026,.046)
  }
  // Stamped shade fins turn away from the front of the sheet.
  for(let j=0;j<6;j++){
    const z=j*.127-.304,y=1.93+j*.012
    web(b,j%2?m.inlay:haze,0,1.47,.026,[[y+.041,z-.062],[y-.038,z+.042]])
  }
  for(const s of sides)g.beam(iron,[.474*s,1.917,-.355],[.474*s,1.989,.408],.047,.073)
  g.box(millStone,[-.496,1.169,.024],[.172,.459,.25],.019)
  g.box(iron,[-.497,1.064,.183],[.164,.325,.141],.031)
  g.pipe(pewter,[-.511,1.087,.235],[-.511,1.087,.314],.056,11)
  g.beam(aged(m.trim,.753),[-.511,1.087,.302],[-.623,.975,.302],.043,.053)
  g.pipe(aged(ash,.741),[-.623,.975,.304],[-.623,.975,.464],.031,10)
  for(const s of sides){
    g.box(aged(m.trim,.647),[.585*s,.793,.123],[.073,.09,.184],.007)
    bolt(b,[.585*s,.793,.215],.033)
  }
  g.box(aged(m.inlay,.685),[0,.428,-.119],[.913,.533,.169],.022)
  vent(b,[0,.445,-.0345],.754,.385,millStone,7)
  harness(b,[-.481,.852,-.139],[.552,1.067,-.117],.33,oxide,3,.018)
  label(b,[-.483,1.304,.149],.118,.059,'A3',linen,tar,true)
}

export function atlas(b:Bench){
  if(b.theme==='alpine')archMap(b)
  else if(b.theme==='ice')thermalMap(b)
  else blindMap(b)
}
