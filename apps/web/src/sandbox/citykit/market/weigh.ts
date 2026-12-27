// Freight scale. The load is a two-part survey case in the act of being
// weighed. Its y=0 is the bottom of the four replaceable skids.
import { type V, X, Z } from '../../vessel/geometry'
import { type Bench, sides, forward, upright, web, coal } from './craft.ts'
import { aged, ash, bezel, blueing, bolt, boltSet, brass, caution, iron, label, latch, nickel, plate, scuffs, vent } from './fabrication.ts'
import { harness, haze, linen, mill, oxide, patch, pewter, runoff, scale, tar, webbing } from './salvage.ts'
import { punch, shoe, push } from './machinery.ts'
import { arch } from './architecture.ts'
import { letters } from './signs.ts'
import { strand } from './tailor.ts'

export function surveyCase(b:Bench,[x,y,z]:V,id='RAD 52',finish=b.m.inlay){
  const {g,fine,tube}=b
  const stock=aged(finish,.718)
  g.box(stock,[x,y+.146,z],[.678,.248,.423],.029)
  g.box(coal,[x,y+.26,z],[.686,.028,.437],.008)
  g.box(aged(stock,1.113),[x,y+.31,z],[.677,.093,.42],.018)
  for(const s of sides){
    const u=x+s*.221
    for(const t of sides)g.box(coal,[u,y+.023,z+t*.127],[.103,.046,.104],.012)
    web(b,mill,u,.047,.017,[[y+.042,z-.207],[y+.35,z-.207],[y+.354,z+.205],[y+.047,z+.211]])
    latch(b,[u,y+.227,z+.219])
    if(fine){
      for(const t of sides){
        const v=x+s*.318
        g.box(pewter,[v,y+.063,z+t*.19],[.061,.078,.061],.014)
        g.box(aged(iron,.878),[v,y+.326,z+t*.193],[.066,.072,.064],.017)
      }
      scuffs(b,[u-.069,y+.071,z+.2115],X,Z,.127,.014,48+s,nickel,9)
      bolt(b,[u,y+.078,z+.218],.022)
    }
  }
  tube(iron,[[x-.116,y+.329,z],[x-.116,y+.442,z],[x+.116,y+.442,z],[x+.116,y+.329,z]],.016,.039)
  g.pipe(webbing,[x-.077,y+.442,z],[x+.077,y+.442,z],.024,11)
  plate(b,[x,y+.173,z+.211],.303,.133,.023,blueing,.014)
  label(b,[x-.029,y+.173,z+.2225],.202,.072,id,linen,tar,true)
  if(fine){
    boltSet(b,[x,y+.173,z+.2225],.267,.101,.012)
    web(b,aged(linen,.89),x+.073,.064,.004,[[y+.45,z],[y+.389,z+.133],[y+.361,z+.176],[y+.361,z+.238],[y+.245,z+.251]])
    for(let j=0;j<7;j++){
      const v=.341-j*.012,d=.24+.00138*j
      g.box(ash,[x+.071,y+v,z+d],[j%2?.052:.026,.0033,.005])
    }
  }
}

// Pressed face on an iron pan. Each five-kilo mark has a smaller division,
// and the pointer sits at the submitted weight.
function dial(b:Bench,c:V){
  const {g,m,fine,n}=b
  const [x,y,z]=c
  g.turn(aged(m.frame,.716),c,[[-.176,0],[-.176,.18],[-.122,.293],[.037,.293],[.066,.268],[.066,0]],n*2,forward)
  g.band(aged(m.trim,.7),c,.054,.119,.281,.251,.009,n*2,forward)
  g.band(aged(linen,1.104),c,.059,.084,.264,0,.009,n*2,forward)
  const p=(a:number,r:number,d:number):V=>[x+Math.sin(a)*r,y+Math.cos(a)*r,z+d]
  for(let i=-4;i<=4;i++){
    const a=i*.538
    g.beam(tar,p(a,.191,.084),p(a,.238,.084),.008,.005)
    if(!fine)continue
    const t=p(a,.163,.0855)
    letters(b,String(20+i*5),t,.027,tar)
    if(i!==4)for(let j=1;j<5;j++){
      const u=a+j*.538/5
      g.beam(ash,p(u,.211,.0841),p(u,.236,.0841),.004,.0047)
    }
  }
  g.pipe(mill,[x,y,z+.077],[x,y,z+.104],.027,n)
  g.pipe(m.accent,p(-.285,-.07,.1),p(-.285,.219,.1),.011,n,.003)
  bolt(b,[x,y,z+.104],.022)
  letters(b,'KG',[x,y-.145,z+.0854],.053,tar)
  label(b,[x,y-.202,z+.084],.136,.039,'M9',aged(linen,.68),tar,true)
}

function pan(b:Bench){
  const {g,m,fine}=b
  shoe(b,0,0,1.11,.973,.15,mill)
  g.loft(m.frame,[[.126,.141,.234,.03,-.272],[.323,.124,.167,.023,-.286],[1.236,.089,.083,.023,-.297]],undefined,upright)
  for(const s of sides){
    g.beam(aged(iron,.72),[s*.294,.139,-.308],[s*.073,.73,-.317],.047,.047,.008)
    g.box(iron,[s*.286,.172,.086],[.187,.107,.455],.014)
    g.box(aged(m.trim,.646),[s*.286,.233,.093],[.139,.09,.306],.022)
    if(fine)for(const t of sides)g.pipe(nickel,[s*.286,.218,.09+t*.161],[s*.286,.291,.096+t*.161],.042,10)
  }
  g.box(blueing,[0,.304,.125],[.971,.087,.649],.026)
  g.box(aged(m.panel,.877),[0,.363,.128],[1.019,.058,.693],.013)
  for(let j=-8;j<=8;j++)g.box(j%3?mill:pewter,[j*.056,.393,.134],[.041,.017,.603],.004)
  surveyCase(b,[.014,.401,.154])
  g.box(aged(m.panel,.673),[0,1.007,-.236],[.493,.291,.306],.042)
  dial(b,[0,1.356,-.131])
  punch(b,[.05,.993,-.083],'18',.246)
  push(b,[-.163,1.007,-.083],.038,aged(brass,.836))
  g.box(iron,[0,.307,.463],[.763,.069,.041],.009)
  label(b,[.081,.309,.4835],.419,.052,'NET WEIGHT',tar,linen,true)
  if(fine){
    g.pipe(iron,[-.317,1.357,-.154],[.318,1.357,-.154],.041,11)
    for(const s of sides)bolt(b,[s>0?.318:-.317,1.357,-.154],.048,[s,0,0])
    g.box(ash,[0,1.343,-.314],[.189,.167,.039],.009)
    patch(b,[0,1.342,-.3335],[0,0,-1],.149,.123,mill)
    scuffs(b,[-.418,.355,.4745],X,Z,.811,.009,8,ash,14)
  }
}

function span(b:Bench){
  const {g,m,n,fine}=b
  shoe(b,0,0,1.419,.959,.147,blueing)
  g.box(m.inlay,[0,.203,.022],[1.182,.182,.789],.023)
  g.box(coal,[0,.302,.036],[1.173,.039,.771],.008)
  for(let i=-5;i<=5;i++){
    const x=i*.093
    g.pipe(i===3?pewter:aged(iron,.743),[x,.343,-.357],[x,.343,.443],.044,n)
    if(fine){
      g.pipe(nickel,[x,.343,.377],[x,.343,.445],.0455,n)
      bolt(b,[x,.343,.445],.026)
    }
  }
  surveyCase(b,[-.026,.385,.051])
  const path:[number,number][]=[[-.592,.121],[-.592,1.074],[-.393,1.315],[.391,1.315],[.592,1.074],[.592,.121]]
  arch(b,aged(m.panel,.916),path,-.061,.186,.474)
  arch(b,m.inlay,path.map(([x,y])=>[x,y<.2?.162:y]),.171,.142,.062)
  arch(b,aged(iron,.823),path.map(([x,y])=>[x,y<.2?.187:y]),.205,.076,.036)
  for(const s of sides){
    const x=.591*s
    g.box(coal,[x,.617,.216],[.064,.484,.047],.009)
    g.box(m.signal,[x,.617,.238],[.016,.396,.013])
    g.box(blueing,[x,.227,.016],[.214,.231,.678],.034)
    if(fine)patch(b,[s*.685,.623,-.069],[s,0,0],.29,.413,aged(m.panel,.707))
  }
  g.box(blueing,[0,1.492,-.071],[.613,.296,.388],.048)
  plate(b,[0,1.503,.138],.54,.244,.087,iron,.049)
  g.box(m.glass,[0,1.501,.181],[.477,.174,.033],.01)
  bezel(b,[0,1.502,.184],.494,.196,.014,pewter,.019)
  letters(b,'18 KG',[0,1.504,.199],.089,m.signal)
  g.box(blueing,[0,1.123,-.056],[.264,.24,.319],.035)
  g.band(nickel,[0,0,-.056],.958,1.036,.108,.067,.009,n,upright)
  g.band(m.glass,[0,0,-.056],.967,1.028,.076,0,.009,n,upright)
  if(fine){
    g.box(aged(m.inlay,.743),[0,1.138,-.312],[.475,.329,.154],.014)
    patch(b,[0,1.157,-.389],[0,0,-1],.396,.244,haze)
    for(const s of sides)bolt(b,[s*.226,1.315,.223],.033)
  }
}

function sling(b:Bench){
  const {g,m,fine,n}=b
  shoe(b,0,.004,1.27,.967,.191,oxide)
  g.box(aged(m.panel,.593),[-.368,.32,-.152],[.431,.361,.486],.023)
  vent(b,[-.368,.342,.091],.324,.212,ash,5)
  const boom:V[]=[[-.441,.38,-.269],[-.461,1.58,-.241],[-.32,1.811,-.168],[.171,1.822,.093]]
  for(let i=0;i<boom.length-1;i++)g.beam(aged(m.frame,.766),boom[i],boom[i+1],.144,.162,.011)
  g.beam(iron,[-.461,.411,.027],[-.464,1.432,-.244],.071,.072)
  g.beam(aged(m.trim,.789),[-.425,1.318,-.247],[-.041,1.809,.005],.074,.067,.007)
  for(const [i,v] of boom.entries()){
    if(i===0)continue
    g.pipe(pewter,[v[0],v[1],v[2]-.106],[v[0],v[1],v[2]+.103],.106,n)
    bolt(b,[v[0],v[1],v[2]+.103],.061)
  }
  const axis:V=[.171,0,.087]
  g.pipe(iron,[.171,1.821,.093],[.171,1.242,.087],.031,n)
  g.band(aged(m.trim,.803),axis,1.32,1.686,.092,0,.008,n,upright)
  for(let j=0;j<5;j++)g.band(mill,axis,1.391+j*.047,1.412+j*.047,.109,.078,.004,n,upright)
  g.box(ash,[.171,1.266,.093],[.211,.106,.174],.011)
  g.box(iron,[.171,.606,.087],[.842,.081,.596],.013)
  g.box(aged(m.panel,.648),[.171,.658,.087],[.833,.042,.586],.007)
  surveyCase(b,[.162,.678,.092])
  for(const s of sides)for(const t of sides){
    const x=.171+s*.395,z=.087+t*.274
    g.box(aged(m.trim,.786),[x,.644,z],[.069,.172,.063],.01)
    const lift:V=[x,.672,z]
    const turn:V=[.171+s*.363,1.032,.087+t*.253]
    const pin:V=[.171+s*.066,1.276,.093+t*.054]
    g.pipe(webbing,lift,turn,.016,7)
    g.pipe(webbing,turn,pin,.016,7)
    g.pipe(caution,[turn[0],1.014,turn[2]],[turn[0],1.047,turn[2]],.023,8)
  }
  g.box(aged(m.inlay,.609),[-.46,1.12,-.112],[.261,.318,.328],.027)
  plate(b,[-.46,1.17,.053],.222,.137,.034,blueing,.013)
  letters(b,'018',[-.46,1.171,.071],.063,m.glow)
  label(b,[-.459,1.039,.052],.179,.061,'KG',linen,tar,true)
  if(fine){
    harness(b,[-.457,1.034,-.25],[-.337,.457,-.271],.037,tar,2,.014)
    strand(b,tar,boom.map(([x,y,z])=>[x,y,z-.087]),.012,7)
    runoff(b,[-.448,.441,.091],Z,.153,.104,scale,9,7)
    g.box(mill,[.171,.63,.38],[.444,.097,.04],.012)
    label(b,[.171,.632,.4],.292,.057,'HANG',linen,tar,true)
  }
}

export function tare(b:Bench){
  if(b.theme==='alpine')pan(b)
  else if(b.theme==='ice')span(b)
  else sling(b)
}
