// Baggage gate. The tag stock changes with exposure, from waxed leather
// loops to fanfold film and crimped lockwire. The finished ends face +Z.
import { type V, X, Y, Z, tau } from '../../vessel/geometry'
import { type Bench, sides, upright, forward, web, coal } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, brass, iron, label, nickel, plate, scuffs } from './fabrication.ts'
import { linen, mill, oxide, pewter, runoff, scale, tar, webbing } from './salvage.ts'
import { cheek, push } from './machinery.ts'
import { arch } from './architecture.ts'
import { strand, cubic } from './tailor.ts'
import { letters } from './signs.ts'
import { bone, chipped, clay, copper, grip, hazard, ink, mint, paper, radiator, safety, wheel } from './tollworks.ts'

// The punched eye has a flared brass facing over the dark liner.
function tag(b:Bench,[x,y,z]:V,code:string){
  const {g,m,fine,n}=b
  plate(b,[x,y,z],.129,.119,.009,paper,.011)
  g.box(m.inlay,[x,y+.007,z+.004],[.118,.027,.003])
  letters(b,code,[x,y+.008,z+.007],.021,bone)
  g.band(brass,[x,y+.04,z],-.007,.008,.013,0,.002,n,forward)
  g.pipe(ink,[x,y+.04,z+.007],[x,y+.04,z+.009],.006,8)
  if(fine){
    for(let j=-5;j<=5;j++)g.box(tar,[x+j*.009,y-.028,z+.004],[j%3?.0026:.005,.029,.0031])
    for(const s of sides)g.box(clay,[x+s*.042,y+.042,z+.004],[.025,.005,.0038])
  }
}

function beltPress(b:Bench){
  const {g,m,fine,n,tube}=b
  g.box(blueing,[0,.018,-.039],[.608,.036,.593],.008)
  g.box(aged(m.frame,.824),[0,.05,-.042],[.594,.071,.578],.014)
  g.box(m.frame,[0,.152,-.274],[.511,.174,.121],.012)
  tube(iron,[[-.26,.117,-.215],[-.26,.343,-.31],[.26,.343,-.31],[.26,.117,-.215]],.015,.033)
  // Twin swing arms hold each roll clear of the bed. The near roll is
  // almost full. Both bands run over a tension roller and under the die.
  for(const s of sides){
    const x=.15*s,r=s>0?.109:.156, y=.438,z=-.129
    const c:V=[x,y,z], leather=s<0?aged(scale,.893):aged(oxide,1.224)
    cheek(b,aged(m.panel,.797),x,.249,[[.062,-.264],[.065,.227],[.184,.227],[.211,.132],[.171,-.226]])
    for(const t of sides){
      const u=x+t*.104
      cheek(b,aged(m.panel,.869),u,.029,[[.135,-.246],[.149,-.054],[.45,-.09],[.462,-.166]])
      g.beam(aged(m.trim,.788),[u,.164,-.207],[u,.43,-.143],.033,.037,.004)
      g.pipe(iron,[u-.024,y,z],[u+.024,y,z],.048,n)
      const a=x+t*.081
      g.band(aged(brass,.766),[a,y,z],-.009,.009,.174,.15,.003,n*2)
      for(let j=0;j<6;j++){
        const p=(d:number):V=>[a,y+d*Math.cos(j*tau/6+.19),z+d*Math.sin(j*tau/6+.19)]
        g.beam(aged(nickel,.804),p(.019),p(.161),.018,.012)
      }
      bolt(b,[x+t*.128,y,z],.029,[t,0,0])
      g.box(ash,[u,.202,.127],[.034,.127,.102],.009)
      bolt(b,[u,.214,.178],.016)
    }
    g.pipe(iron,[x-.119,y,z],[x+.116,y,z],.034,n)
    g.band(leather,c,-.071,.071,r,.022,.004,n*2)
    if(fine)for(const t of sides){
      for(let i=1;i<=6;i++){
        const d=.032+i*(r-.033)/7
        g.band(aged(leather,i%2?.716:1.154),[x+.071*t,y,z],-.001,.001,d,d-.002,0,n)
      }
    }
    // The tangent from the contact roller to the roll fixes the feed
    // point for both diameters, so no floating tail on the smaller roll.
    const dy=.25-y,dz=.117-z,len=Math.hypot(dy,dz)
    const ang=Math.atan2(dz,dy)-Math.acos((r-.029)/len)
    const a=Math.cos(ang),d=Math.sin(ang)
    g.pipe(blueing,[x-.128,.25,.117],[x+.128,.25,.117],.029,n)
    g.pipe(iron,[x-.112,.183,.203],[x+.111,.183,.203],.024,n)
    const feed:[number,number][]=[[y+a*r,z+d*r],[.25+a*.029,.117+d*.029],[.251,.146],[.202,.224],[.178,.239]]
    web(b,leather,x,.138,.007,feed)
    if(fine){
      for(const t of sides){
        // Waxed edge seams and the punched registration row follow the
        // same tangent to the roller as the moving strap.
        web(b,aged(linen,.843),x+t*.059,.0032,.0079,[
          [feed[0][0]-d*.002,feed[0][1]+a*.002],[feed[1][0]+d*.002,feed[1][1]-a*.002],
        ])
        for(let j=0;j<6;j++){
          const t0=j*.126+.144
          const p:V=[x+t*.048,feed[0][0]*(1-t0)+feed[1][0]*t0,feed[0][1]*(1-t0)+feed[1][1]*t0]
          g.pipe(aged(ink,1.17),p,[p[0],p[1]+a*.004,p[2]+d*.004],.003,6)
        }
      }
    }
    g.box(mill,[x,.204,.204],[.194,.052,.091],.009)
    g.box(nickel,[x,.192,.253],[.169,.013,.021],.002)
    g.box(ink,[x,.172,.25],[.156,.025,.014])
    web(b,leather,x,.137,.006,[[.17,.254],[.144,.275],[.05,.278]])
    tag(b,[x,.102,.282],s>0?'L5':'R3')
    if(fine){
      for(let j=-5;j<=5;j++)g.box(aged(brass,.799),[x+j*.013,.184,.261],[.006,.011,.007])
      for(const t of sides)bolt(b,[x+.084*t,.206,.2495],.012)
    }
  }
  g.pipe(iron,[-.312,.23,.124],[.348,.23,.124],.021,n)
  wheel(b,[-.34,.23,.124],.097,aged(clay,.815),6,.11)
  g.pipe(nickel,[-.341,.23,.124],[-.303,.23,.124],.032,n)
  g.beam(aged(iron,.837),[.328,.23,.124],[.329,.401,.226],.033,.028,.005)
  grip(b,[.298,.395,.221],[.442,.395,.221],.024,webbing)
  tube(iron,[[-.258,.221,.119],[-.258,.334,.149],[.258,.334,.149],[.258,.214,.119]],.016,.038)
  g.box(aged(m.trim,.71),[0,.331,.155],[.388,.099,.096],.014)
  plate(b,[0,.333,.207],.342,.084,.024,mill,.011)
  letters(b,'BIND',[-.034,.336,.22],.047,paper)
  push(b,[.106,.334,.219],.023,aged(clay,.813))
  if(fine){
    boltSet(b,[0,.333,.219],.312,.053,.01)
    radiator(b,[0,.152,-.3345],[0,0,-1],.352,.127,4,aged(m.panel,.86))
    for(const t of sides){
      bolt(b,[.262*t,.0855,-.286],.019,Y)
      g.box(aged(brass,.744),[.173*t,.151,-.336],[.093,.069,.023],.007)
      bolt(b,[.173*t,.151,-.3475],.018,[0,0,-1])
    }
    chipped(b,[-.152,.301,.219],[.31,0,0],Z,.009,286)
    scuffs(b,[-.247,.051,.247],X,Z,.496,.006,21,nickel,9)
  }
}

function peelUnit(b:Bench){
  const {g,m,fine,n,tube}=b
  g.box(coal,[0,.027,-.047],[.525,.054,.592],.016)
  g.box(aged(m.inlay,.752),[0,.146,-.053],[.563,.217,.612],.043)
  // Open cassette with a concertina of release liner behind the peel
  // blade. The top sheet reverses direction over a heated idler.
  g.box(blueing,[0,.307,-.193],[.395,.233,.312],.018)
  for(const s of sides){
    const x=.182*s
    cheek(b,aged(m.panel,.902),x,.048,[[.228,-.357],[.246,-.041],[.609,-.052],[.682,-.276],[.641,-.364]])
    g.box(m.inlay,[x,.499,-.349],[.057,.183,.056],.007)
    g.pipe(iron,[x-.043,.627,-.093],[x+.043,.627,-.093],.04,n)
    bolt(b,[x+.043*s,.627,-.093],.037,[s,0,0])
  }
  g.box(aged(linen,1.12),[0,.47,-.206],[.255,.176,.239],.009)
  if(fine)for(let j=0;j<12;j++)
    g.box(j%3?paper:aged(linen,1.077),[0,.431+j*.011,-.206],[.26,.009,.249])
  web(b,paper,0,.245,.006,[[.548,-.103],[.567,-.329],[.59,-.334],[.669,-.117],[.673,-.084],[.65,-.053],[.446,.081]])
  g.pipe(mill,[-.211,.627,-.093],[.211,.627,-.093],.037,n)
  for(const t of sides)g.pipe(coal,[.076*t-.023,.627,-.093],[.076*t+.023,.627,-.093],.041,n)
  g.box(m.frame,[0,.311,-.047],[.488,.242,.319],.036)
  g.loft(aged(m.panel,.914),[
    [.269,.119,.238,.031,.024],[.36,.158,.294,.043,.052],[.462,.144,.295,.039,.055],[.523,.091,.232,.029,.052],
  ],undefined,upright)
  plate(b,[0,.421,.195],.471,.144,.069,mill,.026)
  g.box(m.glass,[-.052,.426,.226],[.277,.092,.019],.007)
  letters(b,'STRIP',[-.051,.425,.237],.047,m.signal)
  push(b,[.158,.424,.2295],.038)
  hazard(b,[0,.36,.2295],.282,.012,9)
  for(const s of sides){
    const x=.181*s
    g.box(ash,[x,.244,.146],[.076,.235,.176],.011)
    g.box(m.glow,[x,.255,.234],[.012,.093,.011])
    g.pipe(iron,[s*.208,.309,-.092],[s*.304,.309,-.092],.126,n*2)
    g.pipe(m.inlay,[s*.292,.309,-.092],[s*.326,.309,-.092],.091,n)
    wheel(b,[s*.331,.309,-.092],.087,m.trim,5,.06)
    if(fine){
      for(let j=0;j<14;j++){
        const a=tau*j/14
        const p=(r:number):V=>[s*.306,.309+Math.cos(a)*r,-.092+Math.sin(a)*r]
        g.beam(aged(m.trim,.744),p(.097),p(.121),.009,.009)
      }
    }
    tube(m.inlay,[[s*.233,.417,.088],[s*.334,.417,.088],[s*.334,.133,.088],[s*.264,.133,.088]],.014,.038)
  }
  g.pipe(tar,[-.161,.278,.152],[.161,.278,.152],.036,n)
  g.box(blueing,[0,.087,.254],[.441,.096,.201],.019)
  web(b,nickel,0,.301,.011,[[.207,.204],[.152,.311],[.139,.374]])
  web(b,paper,0,.144,.006,[[.283,.172],[.247,.221],[.22,.274],[.161,.322],[.152,.36],[.048,.382]])
  g.box(mill,[0,.291,.19],[.287,.043,.093],.007)
  g.box(ink,[0,.276,.236],[.241,.029,.018])
  for(const t of sides)g.box(m.trim,[.103*t,.259,.24],[.025,.05,.025],.004)
  tag(b,[0,.103,.38],'H8')
  for(const s of sides){
    g.box(iron,[.141*s,.128,.303],[.023,.059,.147],.006)
    g.pipe(nickel,[.142*s,.148,.356],[.068*s,.148,.356],.016,9)
  }
  if(fine){
    boltSet(b,[0,.421,.2295],.427,.091,.014)
    label(b,[-.204,.197,.253],.084,.034,'PULL',linen,tar)
    for(const t of sides){
      const x=.206*t
      // Hinged cassette latches seat on both sides of the film bin.
      g.box(blueing,[x,.474,-.204],[.023,.129,.144],.008)
      g.box(m.trim,[x+.012*t,.463,-.205],[.016,.064,.094],.003)
      for(const z of [-.242,-.166])bolt(b,[x+.02*t,.463,z],.013,[t,0,0])
      runoff(b,[x,.429,-.186],[t,0,0],.128,.105,pewter,7+t,6)
      g.box(m.frame,[x,.17,.235],[.043,.158,.029],.005)
    }
    chipped(b,[-.196,.481,.2295],[.394,0,0],Z,.008,391)
    radiator(b,[0,.173,-.359],[0,0,-1],.342,.131,5,pewter)
    runoff(b,[.004,.334,-.349],[0,0,-1],.273,.071,tar,18)
  }
}

function ferrule(b:Bench){
  const {g,m,fine,n,tube}=b
  g.box(oxide,[0,.031,-.088],[.737,.062,.491],.009)
  g.box(aged(m.panel,.659),[0,.104,-.086],[.697,.121,.406],.013)
  arch(b,aged(m.frame,.796),[[-.273,.137],[-.327,.566],[-.232,.67],[.23,.67],[.337,.581],[.288,.127]],-.14,.057,.106)
  const x=-.148,y=.431
  const c:V=[x,y,-.066]
  g.box(aged(m.trim,.729),[x,.287,-.184],[.118,.347,.113],.009)
  g.band(aged(copper,.801),c,-.089,.106,.121,0,.013,n*2,forward)
  g.pipe(blueing,[x,y,-.227],[x,y,.136],.043,n)
  g.band(iron,[x,y,-.163],-.01,.01,.154,0,.006,n*2,forward)
  g.band(aged(m.trim,.898),[x,y,.052],-.011,.011,.154,.128,.004,n*2,forward)
  g.band(mill,[x,y,.063],-.007,.029,.06,0,.005,n,forward)
  g.pipe(brass,[x,y,.091],[x,y,.108],.051,6)
  bolt(b,[x,y,.136],.037)
  for(let j=0;j<6;j++){
    const a=tau*j/6
    const p=(r:number):V=>[x+r*Math.cos(a),y+r*Math.sin(a),.056]
    g.beam(iron,p(.034),p(.139),.021,.016,.003)
    if(fine)bolt(b,[p(.142)[0],p(.142)[1],.063],.011)
  }
  if(fine)for(let i=0;i<11;i++)g.band(i%3?copper:aged(brass,.91),c,i*.016-.076,i*.016-.065,.126,.119,.002,n,forward)
  g.box(ash,[.148,.326,-.046],[.204,.389,.187],.016)
  g.box(aged(m.panel,.593),[.152,.241,.077],[.187,.156,.221],.019)
  g.box(blueing,[.152,.428,.083],[.181,.113,.162],.013)
  g.pipe(iron,[.152,.393,.101],[.152,.346,.101],.052,n)
  g.pipe(nickel,[.152,.349,.109],[.152,.333,.109],.036,n)
  g.box(mill,[.152,.319,.107],[.112,.016,.089],.003)
  g.box(m.glass,[.152,.428,.164],[.139,.092,.012],.006)
  letters(b,'PIN',[.152,.428,.171],.043,mint)
  g.pipe(iron,[.147,.458,-.076],[.147,.676,-.117],.041,n)
  g.box(ash,[.143,.645,-.105],[.138,.132,.136],.012)
  bolt(b,[.143,.648,-.037],.036)
  g.pipe(pewter,[.203,.465,.066],[.384,.577,.097],.022,n)
  grip(b,[.307,.529,.085],[.418,.598,.103],.034,aged(webbing,1.17))
  for(const s of sides){
    g.pipe(iron,[.148+s*.036,.474,.109],[.148+s*.036,.653,-.072],.012,9)
    g.box(s>0?clay:aged(safety,.823),[.15+s*.065,.261,.187],[.029,.084,.014],.006)
  }
  // Straightener, die and free loop share the same wire diameter.
  g.pipe(mill,[.009,.354,-.152],[.009,.354,.119],.022,n)
  for(const v of [.325,.382]){
    g.pipe(aged(brass,.882),[.009,v,.025],[.009,v,.117],.024,n)
    bolt(b,[.009,v,.117],.019)
  }
  strand(b,copper,cubic([-.274,.426,.012],[-.264,.204,.047],[-.114,.375,.077],[.011,.353,.085],fine?23:12),.006,7)
  strand(b,copper,cubic([.009,.353,.085],[.064,.354,.093],[.09,.331,.085],[.152,.33,.107],fine?11:5),.006,7)
  strand(b,brass,cubic([.151,.327,.109],[.181,.5,.388],[-.112,.217,.31],[.099,.212,.289],fine?19:10),.006,7)
  strand(b,brass,cubic([.099,.212,.289],[.241,.227,.289],[.169,.353,.231],[.157,.327,.109],fine?13:7),.006,7)
  tag(b,[.099,.172,.29],'CUT')
  g.box(mill,[.127,.179,.151],[.213,.037,.269],.005)
  // A shallow lip holds the loose ferrules while the crimp jaw is open.
  g.box(mill,[-.162,.167,.131],[.224,.029,.168],.011)
  for(const t of sides){
    g.box(iron,[-.162+t*.104,.18,.133],[.013,.033,.169],.004)
    g.box(aged(m.trim,.782),[-.162,.185,.131+t*.079],[.206,.024,.009],.003)
    g.beam(aged(m.panel,.802),[t*.245,.142,.063],[t*.307,.441,-.116],.03,.042,.004)
    g.box(m.trim,[t*.309,.442,-.134],[.072,.072,.128],.009)
    bolt(b,[t*.309,.442,-.07],.026)
  }
  for(let j=0;j<5;j++){
    const p:V=[-.239+j*.038,.193,.12+(j%2)*.027]
    g.band(j===1?copper:aged(brass,.887),p,-.038,.038,.012,.007,.001,9,forward)
  }
  g.pipe(iron,[.169,.464,.056],[.258,.481,.063],.044,n)
  g.pipe(mill,[.214,.473,.05],[.214,.473,.11],.041,n)
  bolt(b,[.214,.473,.11],.027)
  strand(b,aged(clay,.711),cubic([.146,.593,-.124],[.36,.443,-.262],[.324,.192,-.33],[.16,.215,-.106],fine?21:9),.011,7)
  tube(pewter,[[-.144,.422,-.211],[-.144,.422,-.283],[-.144,.153,-.283]],.012,.035)
  hazard(b,[-.148,.116,.117],.274,.028,7)
  tube(aged(iron,.783),[[-.287,.144,-.129],[-.287,.236,-.256],[.276,.236,-.256],[.276,.144,-.148]],.017,.041)
  if(fine){
    for(const s of sides){
      g.box(iron,[.292*s,.176,-.157],[.089,.028,.198],.005)
      bolt(b,[.291*s,.19,-.222],.023,Y)
      runoff(b,[s*.314,.391,-.087],Z,.034,.114,aged(oxide,.636),889+s,4)
    }
    chipped(b,[-.297,.07,.117],[.571,0,0],Z,.015,488)
    scuffs(b,[-.292,.136,.117],X,Z,.393,.012,77,scale,11)
    radiator(b,[.146,.344,-.1395],[0,0,-1],.156,.25,7,pewter)
    label(b,[.002,.67,-.087],.145,.046,'CLAMP',paper,tar,true)
  }
}

export function binding(b:Bench){
  if(b.theme==='alpine')beltPress(b)
  else if(b.theme==='ice')peelUnit(b)
  else ferrule(b)
}
