// Leaf survives in three different buildings. Its cast-iron news hall
// predates electric lighting, the polar depot needs controlled daylight,
// and the field bindery prints under a tensioned canvas saddle.
import { type V, tau, X, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, sides, upright, forward } from './craft.ts'
import { type Bay, type Point, arch, bow, clothRoof, endWall, plank, workshopDeck } from './architecture.ts'
import { aged, ash, blueing, bolt, boltSet, brass, buff, cinch, iron, label, nickel, plate, scuffs, vent } from './fabrication.ts'
import { printChart } from './editions.ts'
import { letters } from './signs.ts'
import { cutout, downpipe, harness, haze, linen, mesh, mill, oxide, patch, pewter, power, runoff, scale, tar, west } from './salvage.ts'
import { cubic, strand } from './tailor.ts'

const verdigris=metal.grit(0x3e4849), lead=metal.grit(0x282b2c), bottle=metal.enamel(0x292e2e)
const bronze=metal.satin(0x63594d), mahogany=metal.grit(0x49413a), cherry=metal.enamel(0x452d29)
const ironGrey=metal.satin(0x505b68), paper=metal.ceramic(0x828787),sky=metal.glass(0x476071)
const fabric=metal.grit(0x665745), oxblood=metal.grit(0x472d27), wax=metal.grit(0x684734)
const floor:V=[0,0,0]

function pillar(b:Bench,x:number,z:number){
  const {g,fine,n}=b
  const base:V=[x,0,z]
  g.turn(bottle,base,[[.081,0],[.081,.163],[.136,.163],[.146,.131],[.369,.114],
    [.428,.131],[.472,.119],[.51,.072],[2.118,.058],[2.197,.094],[2.26,.101],
    [2.336,.127],[2.367,.094],[2.598,.078],[2.68,.111],[2.68,0]],n,upright)
  for(const [y,r] of [[.14,.148],[.472,.112],[2.186,.105],[2.341,.129]])g.band(bronze,base,y-.021,y+.018,r,0,.007,n,upright)
  if(fine)for(let i=0;i<7;i++){
    const a=i*tau/7
    g.pipe(aged(bottle,1.174),[x+.071*Math.cos(a),.503,z+.071*Math.sin(a)],
      [x+.057*Math.cos(a),2.177,z+.057*Math.sin(a)],.012,7)
  }
}

function alpine(b:Bench,{u,front:f,back:r}:Bay){
  const {g,m,fine,n,tube}=b
  const z=f-.347
  for(const s of sides){
    const x=s*u
    for(const q of [r+.176,z])pillar(b,x,q)
    g.box(mahogany,[x,.597,-.06],[.178,1.013,3.099],.033)
    g.box(aged(bottle,.858),[x,.183,-.068],[.243,.148,3.136],.019)
    g.box(bronze,[x,1.088,-.044],[.248,.07,3.146],.013)
    g.box(bottle,[x,2.619,-.089],[.213,.198,3.304],.018)
    for(let j=0;j<4;j++){
      const q=-1.227+j*.761
      g.box(bottle,[x+s*.064,.638,q],[.093,.696,.692],.031)
      g.box(mahogany,[x+s*.101,.639,q],[.046,.583,.584],.024)
      g.box(m.glass,[x,1.842,q],[.039,1.486,.755],.014)
      g.box(bottle,[x,1.847,q-.381],[.119,1.493,.063],.013)
      g.box(bronze,[x,2.167,q],[.089,.042,.759],.008)
      if(fine){
        for(const t of sides)g.beam(aged(bronze,.916),[x,2.181,q+t*.299],[x,2.503,q-t*.219],.029,.06+t*.004)
      }
    }
  }
  pillar(b,.482,z)
  for(const [center,half] of [[-.984,1.466],[1.466,.984]]){
    arch(b,bottle,bow(center,2.269,half-.081,.452,fine?18:10),z,.151,.176)
    arch(b,brass,bow(center,2.291,half-.056,.412,fine?18:10),z+.087,.041,.029)
    for(const s of sides){
      const x=center+half*s
      if(center<0||s>0)g.box(bottle,[x,2.536,z],[.173,.398,.148],.01)
      g.band(brass,[x-s*.233,2.661,z],-.062,.081,.115,.092,.004,n,forward)
      g.pipe(bottle,[x-s*.235,2.661,z-.016],[x-s*.235,2.661,z+.022],.098,n)
    }
  }
  // A low hipped roof with a continuous clerestory. Patinated strips
  // fold over four corners of the steel-and-glass lantern.
  g.loft(bottle,[[2.671,1.779,2.523,.239],[2.767,1.854,2.587,.272],[2.824,1.878,2.639,.328]],floor,upright)
  g.loft(verdigris,[[2.808,1.876,2.637,.33],[2.873,1.917,2.682,.358],[3.173,1.157,1.881,.189]],floor,upright)
  g.loft(bronze,[[2.763,1.849,2.593,.271],[2.804,1.903,2.655,.313],[2.832,1.904,2.657,.316]],floor,upright)
  g.loft(lead,[[3.139,1.177,1.911,.183],[3.213,1.152,1.898,.183]],floor,upright)
  g.loft(m.glass,[[3.201,1.047,1.809,.191],[3.608,1.047,1.809,.191]],floor,upright)
  g.loft(verdigris,[[3.563,1.129,1.873,.216],[3.644,1.184,1.923,.236],[3.912,.081,.911,.051]],floor,upright)
  for(const s of sides){
    for(let j=-4;j<=4;j++){
      const x=j*.394
      g.box(bottle,[x,3.384,s*1.049],[.046,.406,.062],.009)
      g.beam(bronze,[x*1.397,2.871,s*1.908],[x*1.027,3.165,s*1.154],.026,.033)
      if(fine)g.beam(lead,[x*1.007,3.642,s*1.18],[x*.473,3.917,s*.083],.023,.047)
    }
    for(let j=-2;j<=2;j++)g.box(bottle,[s*1.808,3.39,j*.404],[.071,.394,.043],.008)
    for(const j of [0,1,2,3]){
      const q=-1.227+j*.761
      runoff(b,[s*(u+.124),.906,q],[s,0,0],.473,.497,oxide,114+j*.69,14)
      runoff(b,[s*(u+.0195),2.139,q],[s,0,0],.579,.663,tar,31+j*2.42,12)
    }
  }
  g.pipe(bronze,[-.897,3.909,0],[.897,3.909,0],.066,n)
  // An old news hall now buried below the railway. The former roof
  // lights survive behind cages, including a broken pane bolted over.
  mesh(b,[-2.53,1.831,-.781],west,1.461,1.376,.126)
  mesh(b,[-2.531,1.829,.714],west,1.457,1.368,.126)
  patch(b,[2.479,1.557,.285],X,.894,.719,lead)
  patch(b,[-2.532,1.827,.286],west,.421,.724,oxide)
  g.box(mill,[-1.071,2.497,f-.127],[1.963,.472,.193],.026)
  g.box(aged(cherry,.72),[-1.071,2.517,f-.029],[1.891,.321,.031],.014)
  letters(b,'LEAF',[-1.24,2.514,f-.011],.209,m.glow)
  label(b,[-.425,2.494,f-.0135],.291,.103,'R4',tar,linen,true)
  for(const s of sides){
    const x=-1.077+s*.857
    g.box(lead,[x,2.435,f-.258],[.073,.615,.287],.013)
    bolt(b,[x,2.444,f-.0135],.027)
    g.pipe(iron,[x,2.445,f-.281],[x,2.806,f-.463],.019,n)
  }
  g.box(iron,[-1.07,2.697,f-.066],[2.042,.069,.352],.014)
  g.box(m.glow,[-1.109,2.659,f+.087],[1.472,.026,.039],.007)
  plate(b,[1.494,2.619,f-.191],1.574,.179,.204,mill,.028)
  letters(b,'COPY 06',[1.493,2.615,f-.087],.104,linen)
  harness(b,[.294,2.711,1.648],[2.319,2.646,1.532],.228,cinch)
  downpipe(b,-2.584,1.447,.232,2.773,.068)
  cutout(b,[-2.213,1.669,1.392],.447,.726,'220V',aged(haze,.692))
  tube(power,[[-2.247,1.98,1.414],[-2.247,2.176,1.414],[-2.479,2.176,1.414],[-2.479,2.716,1.414]],.024,.071)
  harness(b,[-2.107,1.391,1.414],[-2.453,.803,1.523],.381,power,2)
  // Ducted solvent return clipped to the ridge, wrapping a long
  // sediment filter. Its old feed is still encased under zinc straps.
  const a:V=[-1.304,3.524,.946]
  g.band(mill,a,-.103,.217,.311,0,.023,n,upright)
  g.band(oxide,a,.189,.264,.324,0,.013,n,upright)
  tube(pewter,[[-1.304,3.714,.946],[-1.304,4.03,.946],[.481,4.03,.946],[.481,3.498,.946]],.126,.206)
  for(const x of [-.781,-.309,.129]){
    g.pipe(mill,[x-.038,4.031,.946],[x+.038,4.031,.946],.147,n)
    g.box(iron,[x,3.762,.951],[.063,.407,.186],.012)
  }
  g.box(tar,[1.268,3.673,.451],[.645,.617,.636],.036)
  g.box(haze,[1.254,3.845,.702],[.684,.531,.711],.039)
  vent(b,[1.254,3.888,1.057],.576,.301,pewter,7)
  harness(b,[.473,3.827,.936],[1.047,3.842,.886],.169,power,3,.017)
  patch(b,[1.222,3.365,1.049],Z,.603,.313,iron)
  if(fine){
    runoff(b,[-1.08,2.655,f-.0135],Z,1.773,.267,tar,51,18)
    scuffs(b,[-1.91,2.326,f-.0305],X,Z,1.716,.012,31,scale,15)
  }
}

function polar(b:Bench,{u,front:f,back:r}:Bay){
  const {g,m,n,fine,tube}=b
  // Northlight windows have shallow slopes on the heated side and
  // almost vertical glazing to prevent drift burial on the other.
  const teeth:Point[]=[]
  for(let j=0;j<3;j++){
    const a=-2.527+j*1.682
    teeth.push([a,2.944],[a+.371,3.938])
    for(const q of [r+.146,f-.637]){
      endWall(b,sky,[[a+.036,2.911],[a+1.643,2.911],[a+.389,3.884]],q,.092)
      plank(b,ironGrey,[a+.511,2.907],[a+.371,3.821],q+.044,.051,.092,.008)
      plank(b,ironGrey,[a+1.014,2.897],[a+.821,3.511],q+.061,.052,.067,.009)
    }
  }
  teeth.push([2.519,2.944])
  arch(b,paper,teeth,-.242,.131,3.375)
  for(const z of [r-.064,-.872,.174,1.416])arch(b,m.inlay,teeth.map(([x,y])=>[x,y+.028]),z,.161,.079)
  g.box(ironGrey,[0,2.928,-.21],[5.141,.187,3.482],.053)
  for(const s of sides){
    const x=s*u
    g.box(ironGrey,[x,1.442,-.407],[.229,2.703,2.852],.037)
    g.box(blueing,[x,.291,-.053],[.318,.386,3.263],.026)
    for(let j=0;j<3;j++){
      const q=-1.293+.908*j
      g.box(m.panel,[x+s*.113,1.568,q],[.177,2.393,.881],.051)
      g.box(m.inlay,[x+s*.197,1.91,q],[.077,1.373,.568],.033)
      g.box(m.glass,[x+s*.218,1.923,q],[.041,1.196,.466],.019)
      if(fine)for(let k=0;k<5;k++)g.box(m.trim,[x+s*.193,.647+k*.091,q],[.056,.038,.642],.009)
    }
    tube(m.trim,[[x,.243,1.303],[x,1.778,1.303],[x,1.778,.639]],.063,.163)
    g.box(m.panel,[x,2.641,1.109],[.253,.472,.876],.057)
    g.box(m.inlay,[x,1.511,1.489],[.319,2.653,.313],.059)
    g.box(m.accent,[x,.443,1.501],[.337,.148,.351],.027)
    g.box(blueing,[x,.293,1.486],[.366,.387,.377],.041)
  }
  // Sliding stock screens are independent, with a shallow display
  // plinth and a dehumidifier below the right-hand despatch window.
  g.box(m.panel,[0,2.644,1.598],[5.094,.431,.381],.071)
  g.box(ironGrey,[0,2.478,1.668],[4.799,.156,.323],.026)
  g.box(m.glow,[.239,2.407,1.747],[3.812,.047,.137],.018)
  for(const s of sides){
    const x=s*2.179
    g.box(m.trim,[x,1.293,1.539],[.374,2.368,.177],.042)
    g.box(m.glass,[x,1.342,1.609],[.281,2.068,.091],.028)
    if(fine)for(let i=0;i<5;i++)g.box(m.inlay,[x,1.742+.124*i,1.652],[.224,.047,.029],.009)
  }
  g.box(ironGrey,[1.987,.548,1.526],[.847,.906,.578],.066)
  g.box(m.panel,[1.985,.543,1.793],[.812,.875,.164],.042)
  vent(b,[1.985,.454,1.869],.716,.427,ironGrey,8)
  label(b,[1.84,.81,1.875],.372,.097,'DRY',m.inlay,buff)
  g.box(nickel,[1.987,1.013,1.553],[.892,.069,.702],.023)
  // The dryer feeds the side of the platen. Keep the return hoses
  // outside the hanging proof and the full width of the collection pan.
  for(const s of sides)tube(m.trim,[[1.829,.543+s*.106,1.431],[1.829,.543+s*.106,.976],[1.818,.543+s*.106,.792]],.034,.064)
  g.box(ironGrey,[-2.407,2.679,1.692],[.523,2.377,.361],.073)
  g.box(sky,[-2.407,2.69,1.865],[.486,2.234,.109],.042)
  for(let i=0;i<4;i++)letters(b,'LEAF'[i],[-2.404,3.461-.526*i,1.925],.296,i===1?pewter:m.glow)
  g.box(ironGrey,[.139,2.681,1.794],[3.996,.207,.071],.026)
  letters(b,'CHART ARCHIVE',[.091,2.685,1.832],.108,linen)
  // Warm-air dryer keeps the paper feed operable. The external coil
  // and breather sit above salt splash and below the loading window.
  for(const s of sides){
    const x=s*(u+.168)
    for(let j=0;j<3;j++){
      const z=-1.293+j*.908
      runoff(b,[s*(u+.2015),2.641,z],[s,0,0],.708,.377,haze,12+j,16)
    }
    g.pipe(pewter,[x,.372,r+.219],[x,.372,.793],.033,n)
  }
  mesh(b,[-2.648,1.923,.524],west,.822,1.258,.119)
  patch(b,[2.659,1.971,-.378],X,.561,.825,blueing)
  cutout(b,[-2.223,1.123,1.529],.551,.617,'L2',ironGrey)
  tube(blueing,[[-2.219,.861,1.574],[-2.219,.593,1.574],[-2.414,.593,1.574],[-2.414,.169,1.574]],.033,.084)
  harness(b,[-2.219,2.183,1.634],[.863,2.588,1.568],.317,power,3)
  runoff(b,[1.985,.904,1.875],Z,.733,.701,aged(paper,.61),21,11)
  runoff(b,[-2.414,3.739,1.9195],Z,.376,1.842,tar,47,14)
  if(fine)boltSet(b,[.139,2.681,1.8295],3.837,.124,.024)
}

function dry(b:Bench,{u,front:f,back:r}:Bay){
  const {g,n,fine,tube}=b
  // Two masts of different heights tension a single cloth. The apexes
  // sit on the fabric sampling grid in both levels of detail.
  const canopy=(x:number,t:number):V=>{
    const p=x*2-1,q=t*2-1
    const left=1.021*Math.exp(-3.66*Math.hypot(p+.5,q+.2))
    const right=.716*Math.exp(-3.673*Math.hypot(p-.5,q-.2))
    return [p*2.608,2.967+left+right+.169*(p*p+q*q)+.097*p*q,q*1.871]
  }
  clothRoof(b,canopy,fabric,aged(wax,.87),cinch,24)
  for(const s of sides){
    const x=s*u
    const p=canopy(s>0?.75:.25,s>0?.6:.4)
    g.pipe(mahogany,[p[0],2.781,p[2]],[p[0],p[1]+.126,p[2]],.062,n)
    g.band(brass,p,.078,.154,.079,0,.013,n,upright)
    g.pipe(ash,[x,.196,r+.318],[x,2.907,r+.318],.074,n)
    g.pipe(ash,[x,.208,f-.224],[x,2.896,f-.224],.091,n)
    g.box(mahogany,[x,.611,-.061],[.169,1.042,3.457],.031)
    g.box(wax,[x,1.127,-.074],[.211,.122,3.422],.019)
    g.box(cinch,[x,.198,-.032],[.243,.201,3.466],.024)
    for(const t of sides){
      const cap=canopy(s>0?1:0,t>0?1:0)
      const z=t>0?f-.224:r+.318
      g.pipe(mahogany,[x,1.834,z],cap,.048,n)
      g.band(brass,cap,-.063,.086,.079,0,.011,n,upright)
      g.pipe(ash,[x,1.774,z],[p[0],p[1]-.014,p[2]],.036,n)
      strand(b,cinch,cubic(cap,[x+s*.217,2.884,z],[x+s*.154,1.848,z],[x,.986,z],11),.017,8)
    }
    g.pipe(mahogany,[x,2.762,r+.134],[x,2.762,f-.139],.059,n)
    g.pipe(iron,[x,1.338,r+.179],[x,1.338,f-.229],.033,10)
    // Accordion paper shutters protect uncovered stock at the sides.
    for(let j=0;j<10;j++){
      const z=-1.368+j*.243
      const a:V=[x,1.169,z],c:V=[x,2.763,z+.027]
      g.beam(j%2?aged(oxblood,1.047):wax,a,c,.188,.038)
      if(fine)g.pipe(bronze,[x+s*.022,1.286,z],[x+s*.022,2.689,z+.027],.009,6)
    }
    tube(brass,[[x,.349,1.568],[x,.349,f],[x,1.843,f],[x,1.843,1.569]],.026,.081)
  }
  g.pipe(mahogany,[-2.521,2.836,1.571],[2.509,2.836,1.571],.067,n)
  const line=(a:number):V=>[-2.424+4.866*a,2.792-.243*Math.sin(Math.PI*a),1.603+.066*Math.sin(Math.PI*a)]
  strand(b,cinch,Array.from({length:29},(_,i)=>line(i/28)),.013,7)
  for(const j of [0,1,2,3,4,9,10]){
    const [x,y,z]=line((j+.497)/11)
    const h=.357+.081*Math.cos(j*7.632)
    printChart(b,[x,y-h/2+.019,z],.371,h,j%2?'GATE':'SKY')
    for(const s of sides)g.box(bronze,[x+s*.094,y-.004,z+.016],[.031,.112,.041],.009)
  }
  // Scabbed-on awning spreaders and an old substation supply.
  mesh(b,[-2.541,.671,-.604],west,1.859,.728,.118)
  patch(b,[2.534,.652,-.536],X,.897,.613,lead)
  cutout(b,[2.24,1.109,1.621],.593,.789,'P024',mill)
  harness(b,[2.312,1.438,1.714],[2.44,2.607,1.595],.126,power,2)
  harness(b,[-2.406,2.71,1.626],[-.764,2.802,1.599],.541,power,2)
  for(const s of sides)for(const t of sides){
    const apex=canopy(s>0?.75:.25,s>0?.6:.4)
    const anchor=canopy(t>0?1:0,s>0?1:0)
    g.pipe(cinch,apex,anchor,.019,n)
  }
  // A narrow hanging fold stays below the writing line on the canvas.
  for(const x of [-.049,1.307])g.pipe(cinch,[x,2.694,1.571],[x,2.327,1.799],.014,7)
  g.pipe(mahogany,[-.151,2.472,1.763],[1.409,2.472,1.763],.042,n)
  g.box(oxblood,[.629,2.304,1.751],[1.425,.357,.039],.009)
  g.pipe(mahogany,[-.126,2.142,1.752],[1.376,2.142,1.752],.024,n)
  letters(b,'LEAF',[.512,2.297,1.775],.216,aged(linen,1.486))
  if(fine){
    scuffs(b,[-.027,2.169,1.7705],X,Z,1.304,.008,9,wax,14)
    label(b,[1.109,2.29,1.7705],.207,.101,'B7',tar,linen,true)
    runoff(b,[.622,2.431,1.7705],Z,1.161,.219,oxide,57,12)
  }
}

export function paperworks(b:Bench,p:Bay){
  workshopDeck(b,p)
  if(b.theme==='alpine')alpine(b,p)
  else if(b.theme==='ice')polar(b,p)
  else dry(b,p)
}
