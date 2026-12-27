import { type V, X, Y, Z } from '../../vessel/geometry'
import { type Bench, sides, steel, coal, web, forward } from './craft.ts'
import { aged, ash, bolt, boltSet, bezel, blueing, buff, capHook, iron, label, nickel, plate, scuffs, vent } from './fabrication.ts'
import { harness, mill, runoff, tar } from './salvage.ts'
import { letters, terminal } from './signs.ts'
import { printChart, vellum } from './editions.ts'
import { strand, cubic } from './tailor.ts'

// The paper-feed socket sits at the crown of the supply reel. Two
// rubber wheels hold the web against the platen during each print pass.
function plotter(b:Bench){
  const {g,m,n,fine,tube}=b
  const x=1.191
  g.box(m.frame,[x,.187,.381],[1.528,.172,1.144],.043)
  g.box(aged(m.panel,.811),[x,.538,.393],[1.486,.636,1.024],.047)
  vent(b,[x-.369,.482,.903],.486,.288,m.frame,6)
  plate(b,[x+.231,.544,.906],.613,.341,.061,m.inlay,.033)
  capHook(b,[x+.231,.567,.934],.231,.069)
  label(b,[x+.224,.457,.9365],.28,.061,'WASTE',tar,buff,true)
  g.box(m.inlay,[x,1.12,.328],[1.567,.725,.891],.053)
  const core:V=[x,1.694,.249]
  g.band(iron,core,-.764,.764,.084,0,.011,n)
  g.band(vellum,core,-.535,.535,.18,.078,.005,n*2)
  for(const s of sides){
    const u=x+.674*s
    g.band(blueing,core,.555*s-.017,.555*s+.017,.214,.062,.007,n)
    g.box(m.frame,[u,1.462,.579],[.194,1.137,.851],.027)
    g.box(m.panel,[u,1.35,.959],[.162,1.201,.281],.024)
    g.box(iron,[u,1.283,1.109],[.107,.182,.047],.014)
    g.box(m.signal,[u,1.3,1.136],[.034,.083,.016])
    bolt(b,[u,1.225,1.1325],.022)
    tube(steel,[[u,1.821,.231],[u,2.069,.231],[u,2.069,.934],[u,1.941,.934]],.031,.086)
    g.pipe(nickel,[u,.701,1.031],[u,.388,1.19],.037,n)
    g.beam(steel,[u,.629,.803],[u,.663,1.054],.071,.077)
  }
  // The printhead moves across the guide rails with a loop of ribbon
  // cable returning to the right cheek. A tear bar follows the last roller.
  g.box(m.frame,[x,1.962,.877],[1.502,.209,.419],.037)
  g.box(coal,[x,1.966,1.082],[1.066,.141,.039],.011)
  letters(b,'PLOT 09',[x-.077,1.973,1.104],.097,m.glow)
  g.box(m.signal,[x+.406,1.966,1.103],[.068,.031,.012])
  const spindle=(h:number,z:number,r:number)=>{
    g.pipe(nickel,[x-.682,h,z],[x+.682,h,z],.019,n)
    for(const s of sides)g.pipe(coal,[x+.359*s,h,z],[x+.524*s,h,z],r,n)
  }
  spindle(1.683,.813,.068)
  spindle(.839,.918,.067)
  web(b,aged(vellum,.946),x,1.004,.008,[[1.86,.281],[1.723,.827],[1.697,.882],[1.619,.926],[.914,.926],[.849,.99],[.598,1.011],[.46,1.083],[.428,1.184]])
  printChart(b,[x,1.218,.932],.872,.652,'SHELF')
  for(const y of [1.616,1.743])g.pipe(steel,[x-.651,y,1.018],[x+.659,y,1.018],.018,n)
  const u=x-.213
  g.box(blueing,[u,1.678,1.031],[.336,.223,.159],.019)
  plate(b,[u,1.675,1.116],.261,.158,.041,m.trim,.022)
  g.box(m.inlay,[u,1.557,1.003],[.146,.069,.115],.011)
  g.box(m.signal,[u,1.531,.949],[.093,.021,.022])
  boltSet(b,[u,1.677,1.1365],.203,.105,.019)
  for(let k=0;k<3;k++)strand(b,k?coal:m.trim,cubic([u+.127,1.69,1.039+k*.014],[1.237,1.883,1.139+k*.014],[1.611,1.717,1.039+k*.014],[1.844,1.786,1.061+k*.014],fine?19:8),.008,7)
  g.box(iron,[x,.786,.961],[1.354,.042,.092],.009)
  g.box(steel,[x,.396,1.142],[1.438,.048,.296],.013)
  g.box(m.trim,[x,.444,1.269],[1.421,.104,.047],.015)
  scuffs(b,[x-.635,.435,1.2925],X,Z,1.213,.016,34,ash,11)
  runoff(b,[x-.124,2.021,1.1015],Z,.85,.118,tar,33,11)
  b.w.lamp([u,1.483,1.072],0x9ed3db,.633,-.348)
}

// Stock is stored rolled and indexed by chart number. Interleaved pale
// and dark plugs identify blank polymer and preprinted survey sheets.
function archive(b:Bench,x:number,y:number,z:number,cols:number,rows:number){
  const {g,m,n,fine}=b
  const pitch=.274,w=pitch*cols+.067,h=pitch*rows+.057
  g.box(m.frame,[x,y+h*.5,z],[w,h,.659],.029)
  for(let j=0;j<rows;j++){
    const v=y+.161+j*pitch
    for(let i=0;i<cols;i++){
      const u=x+(i-(cols-1)*.5)*pitch,c:V=[u,v,z+.343]
      const code=1+i+j*cols
      g.band(tar,c,-.039,.033,.122,0,fine?.008:0,n,forward)
      g.band(m.trim,c,.024,.054,.119,.106,fine?.003:0,n,forward)
      if(code%7===0)continue
      const d=.088+.044*Math.sin(code*2.811)**2
      g.band(code%3?buff:m.inlay,c,.027,d,.092,.051,fine?.004:0,n,forward)
      g.band(ash,c,d-.044,d+.006,.055,.038,fine?.002:0,n,forward)
      if(fine)label(b,[u,v-.072,z+.343+d],.061,.023,'0'+code,aged(vellum,.941),tar)
    }
    g.box(steel,[x,v-.133,z+.329],[w-.038,.023,.053],.005)
  }
}

export function routePlotter(b:Bench){
  const {g,m,fine}=b
  plotter(b)
  archive(b,-.847,.101,.709,7,3)
  g.box(m.trim,[-.849,.944,.777],[2.203,.046,.954],.012)
  g.box(m.frame,[-.847,.882,.815],[2.124,.09,.768],.019)
  g.box(m.inlay,[-.839,.909,1.208],[2.142,.081,.089],.014)
  label(b,[-1.492,.907,1.2525],.688,.054,'TUBE DESK',tar,buff,true)
  // Proof glass over a backlit index and roll rack, with a separate card
  // reader. The public edge at x=-.76 remains free for chart collection.
  g.box(blueing,[-1.083,1.039,.561],[1.227,.149,.397],.022)
  g.box(m.frame,[-1.087,1.522,.516],[1.264,.898,.174],.033)
  bezel(b,[-1.087,1.526,.599],1.219,.839,.039,m.trim)
  printChart(b,[-1.089,1.531,.604],1.085,.723,'POLAR')
  g.box(steel,[-1.09,1.986,.587],[1.288,.087,.368],.021)
  g.box(m.glow,[-1.084,1.942,.727],[1.152,.027,.072],.009)
  terminal(b,[-.119,1.245,.694],.424,'COPY')
  g.box(m.frame,[-.117,1.023,.697],[.448,.142,.284],.014)
  g.band(coal,[-1.449,1.037,1.009],-.163,.541,.03,.018,.004,b.n)
  g.band(vellum,[-1.449,1.037,1.009],-.147,.523,.071,.028,.004,b.n)
  scuffs(b,[-1.412,.967,1.201],X,Y,1.289,.027,41,ash,21)
  // Blank rolls below, hot-air conditioner above, ducted to the press.
  archive(b,.31,.102,-1.372,5,4)
  g.box(m.frame,[.311,1.722,-1.398],[1.418,.972,.594],.042)
  g.box(m.inlay,[.314,1.731,-1.109],[1.316,.847,.106],.021)
  vent(b,[.312,1.572,-1.058],1.136,.343,iron,6)
  g.box(blueing,[.31,1.953,-1.053],[.895,.233,.077],.021)
  letters(b,'AIR 37',[.304,1.962,-1.011],.122,m.signal)
  b.tube(m.trim,[[.811,2.094,-1.338],[.811,2.283,-1.338],[.811,2.283,.078],[.518,2.283,.078],[.518,1.903,.239]],.061,.109)
  harness(b,[-1.067,1.963,.461],[-.355,2.098,-1.121],.109,m.tread,2)
  if(fine)runoff(b,[-.353,.935,1.2525],Z,.928,.061,mill,77,14)
  b.w.lamp([-1.07,1.882,.71],0xffefcf,.785,-.416)
}
