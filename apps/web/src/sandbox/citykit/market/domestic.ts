import { asset } from '../asset.ts'
import { metal } from '../../port/metalwork'
import { type Coating, type V, X, Z } from '../../vessel/geometry'
import { bench, type Bench, upright, sides, coal, steel, cord } from './craft.ts'
import { aged, ash, bolt, boltSet, capHook, cinch, iron, label, nickel, plate, scuffs, vent } from './fabrication.ts'
import { cutout, downpipe, extract, harness, haze, linen, mesh, mill, oxide, patch, pewter, power, runoff, scale, tar, west } from './salvage.ts'
import { arch, type Point } from './architecture.ts'
import { sewn, skin, strand, cubic } from './tailor.ts'
import { letters } from './signs.ts'
import { dial } from './service.ts'

const hide=metal.grit(0x463b33), leather=metal.grit(0x604a38),wax=metal.grit(0x39423f)
const oilskin=metal.grit(0x615640),rubber=metal.elastic(0x222425)
const steelBlue=metal.enamel(0x405761),body=metal.ceramic(0x888f8d),dryClay=metal.grit(0x714c3c)
const rust=metal.grit(0x764735),casework=metal.satin(0x54504a)

// Empty work boots dry on their soles. The bellows tongue, lace and
// ankle lining are separate, leaving the top genuinely open.
export function boot(b:Bench,c:V,stock:Coating=hide){
  const {g,fine,n}=b,[x,y,z]=c
  for(const s of sides)for(let i=0;i<7;i++){
    const q=z-.098+.046*i
    const w=(i===6?.049:i===0?.056:.061)
    g.box(coal,[x+s*.034,y+.008,q],[w,.018,.035],fine?.004:0)
  }
  g.loft(rubber,[[.012,.14,.067,.035,.034],[.032,.156,.079,.043,.037],[.053,.157,.076,.039,.035]],c,upright)
  g.loft(aged(oxide,.757),[[.049,.159,.078,.043,.036],[.064,.156,.078,.041,.036]],c,upright)
  g.loft(stock,[[.06,.154,.074,.042,.035],[.092,.147,.072,.04,.031],[.113,.133,.069,.043,.019],
    [.142,.097,.064,.039,.002],[.173,.079,.063,.036,-.017]],c,upright)
  g.loft(aged(rubber,1.304),[[.052,.048,.077,.037,.149],[.086,.05,.074,.034,.14],
    [.107,.036,.059,.03,.128]],c,upright)
  const collar:V=[x,y,z-.032]
  sewn(b,aged(stock,.933),collar,[[.124,.077,.064],[.159,.083,.069,.012],[.216,.071,.067,.009],
    [.281,.091,.077],[.297,.084,.074],[.296,.069,.058],[.174,.057,.051]],upright,n)
  g.band(tar,collar,.161,.193,.062,0,.006,n,upright)
  g.band(rubber,collar,.236,.252,.083,.059,.003,n,upright)
  g.box(aged(stock,.784),[x,y+.209,z+.05],[.085,.144,.037],.014)
  for(let i=0;i<5;i++)for(const s of sides){
    const h=y+.116+.031*i
    const q=z+.11-.049*Math.min(1,i*.648)
    g.box(aged(leather,.828),[x+s*.036,h,q-.009],[.036,.028,.03],.006)
    g.pipe(iron,[x+s*.033,h,q],[x+s*.033,h,q+.01],.008,8)
    const a:V=[x+s*.033,h,q+.008],d:V=[x-s*.033,h+.031,z+.119-.049*Math.min(1,(i+1)*.648)]
    if(i<4)g.pipe(cord,a,d,.0038,7)
    else strand(b,cinch,cubic(a,[x+s*.112,h+.073,q],[x+s*.081,h-.042,q+.026],[x,h-.003,q+.018],fine?13:6),.0041,6)
  }
  if(fine){
    for(const s of sides){
      g.box(iron,[x+s*.069,y+.067,z+.132],[.024,.046,.051],.007)
    }
  }
}

// A double-sided wet cover draped over the bar. Its two free ends have
// unequal length. A tight semicircular bend at the top opens into broad
// folds under gravity. The whole shape stays clear of the heater.
export function drape(b:Bench,c:V,w:number,drop:number,stock:Coating,phase:number){
  const {fine}=b,[x,y,z]=c
  const cols=fine?31:15,rows=fine?12:6,loop=fine?8:5
  const curves:V[][]=[],inside:V[][]=[]
  const station=(t:number,a:number)=>{
    const row:V[]=[],lining:V[]=[]
    for(let j=0;j<=cols;j++){
      const u=j/cols
      const radial=.026+.0018*Math.sin(7*u+phase)
      const wrinkle=(.024*Math.sin((w<.22?14:23)*u+.186*Math.sin(7*t)+phase)+.014*Math.sin(11*u+3*t+phase*.27))
      const fold=t*(.049+wrinkle*Math.min(1,w/.36))
      const px=x+(u-.5)*w*(1+.041*Math.sin(5*t))+.024*t*Math.sin(1.81*t+phase)
      const py=y+Math.sin(a)*radial-t*(a>1?drop*.76:drop)+t*t*(.027*Math.sin(6*u+phase)+.012*Math.sin(15*u))
      const pz=z+Math.cos(a)*(radial+fold)
      row.push([px,py,pz])
      lining.push([px,py-.006*Math.sin(a),pz-.006*Math.cos(a)])
    }
    curves.push(row)
    inside.push(lining)
  }
  for(let i=rows;i>0;i--)station(i/rows,0)
  for(let i=0;i<=loop;i++)station(0,Math.PI*i/loop)
  for(let i=1;i<=rows;i++)station(i/rows,Math.PI)
  skin(b,stock,curves,false)
  skin(b,aged(stock,.698),inside.map(row=>[...row].reverse()),false)
  const hem=aged(stock,.761)
  for(const s of sides){
    const i=s>0?curves.length-1:0,j=s>0?cols:0
    skin(b,hem,s<0?[inside[i],curves[i]]:[curves[i],inside[i]],false)
    const edge=curves.map((row,p)=>[row[j],inside[p][j]])
    skin(b,hem,s<0?edge:edge.reverse(),false)
    strand(b,hem,curves[i],w<.22?.003:.0056,6)
    strand(b,hem,curves.map(row=>row[j]),.0048,6)
  }
  const piping=phase>1?aged(linen,.644):aged(rust,.74)
  for(const k of [1,2])strand(b,piping,curves[k],k===1?.0043:.0025,6)
  if(fine)for(const j of [3,cols-5])strand(b,hem,curves.slice(0,rows+1).map(row=>row[j]),.0022,5)
}

function dripTray(b:Bench){
  const {g,fine,n}=b
  for(const s of sides){
    g.box(rubber,[s*.417,.028,0],[.136,.056,.636],.016)
    g.box(iron,[s*.406,.077,.011],[.173,.081,.621],.013)
  }
  g.box(mill,[0,.091,.023],[1.013,.067,.617],.014)
  g.box(tar,[0,.119,.025],[.943,.029,.564],.011)
  for(let i=0;i<(fine?24:12);i++){
    const z=-.229+.509*i/(fine?23:11)
    g.box(i%3===1?casework:pewter,[0,.139,z],[.923,.017,fine?.015:.023],.004)
  }
  g.box(iron,[0,.121,.334],[1.001,.081,.056],.009)
  g.box(ash,[-.161,.102,.364],[.492,.089,.022],.006)
  g.pipe(nickel,[-.322,.104,.376],[.024,.104,.376],.011,n)
  if(fine){
    boltSet(b,[-.161,.102,.375],.449,.054,.014)
    scuffs(b,[.118,.139,.362],X,Z,.339,.021,29,scale,11)
    runoff(b,[.269,.147,.362],Z,.318,.067,oxide,17,14)
  }
}

function rail(b:Bench){
  const {g,n,theme}=b
  g.pipe(pewter,[-.506,1.86,-.079],[.381,1.86,-.079],.023,n)
  for(const x of [-.449,.276])g.pipe(mill,[x-.033,1.86,-.079],[x+.033,1.86,-.079],.045,n)
  g.pipe(iron,[.398,1.83,-.358],[.398,1.83,-.094],.108,n)
  g.pipe(tar,[.398,1.83,-.381],[.398,1.83,-.317],.117,n)
  if(theme==='alpine'){
    drape(b,[-.201,1.86,-.079],.391,1.131,wax,.45)
    drape(b,[.138,1.86,-.079],.196,.753,aged(oilskin,.84),2.93)
  }else if(theme==='ice')drape(b,[-.12,1.86,-.079],.533,1.083,steelBlue,2.41)
  else{
    drape(b,[-.239,1.86,-.079],.322,1.136,oilskin,2.03)
    drape(b,[.033,1.86,-.079],.162,.54,leather,.917)
  }
  boot(b,[-.228,.148,.081],theme==='badlands'?leather:hide)
  boot(b,[.009,.148,-.023],theme==='ice'?steelBlue:hide)
}

function alpine(b:Bench){
  const {g,n,tube,m,fine}=b
  // Old return-water coils mounted in the stairwell. The feed and
  // condensate lines both land in valves above the drain pan.
  for(const s of sides){
    const x=s*.472
    tube(mill,[[x,.08,.284],[x,.694,-.086],[x,1.923,-.086],[x,1.923,-.316],[x,.094,-.316]],.027,.087)
    g.box(pewter,[x,.155,.251],[.089,.128,.114],.016)
    g.box(haze,[x,1.46,-.201],[.063,.064,.279],.013)
    g.beam(iron,[x,.231,-.263],[x,.627,.006],.037,.041)
    for(const y of [.294,.943,1.742])g.pipe(iron,[x,y,-.342],[x,y,-.088],.026,n)
  }
  for(const y of [.346,.915,1.517,1.861])g.pipe(mill,[-.47,y,-.311],[.47,y,-.311],.033,n)
  mesh(b,[-.121,1.089,-.274],Z,.629,1.426,.109)
  for(let j=0;j<6;j++){
    const x=-.34+j*.099
    g.pipe(aged(oxide,.832+j*.041),[x,.298,-.23],[x,1.661,-.23],.029,n)
    for(const y of [.393,1.451])g.pipe(pewter,[x,y-.019,-.23],[x,y+.019,-.23],.037,n)
  }
  for(const y of [.323,1.639])g.pipe(mill,[-.393,y,-.234],[.276,y,-.234],.046,n)
  downpipe(b,.381,.021,.138,1.918,.077)
  tube(iron,[[.381,.322,.018],[.381,.322,-.229],[.249,.322,-.229]],.038,.088)
  tube(nickel,[[.381,1.498,.018],[.381,1.638,-.042],[.381,1.638,-.231],[.221,1.638,-.231]],.029,.069)
  g.box(haze,[.369,1.418,-.003],[.227,.551,.226],.028)
  dial(b,[.368,1.562,.122],.094)
  label(b,[.37,1.236,.11],.153,.063,'R7',linen,tar,true)
  for(const y of [.431,1.112]){
    g.pipe(iron,[.381,y,.046],[.381,y,.176],.033,n)
    g.pipe(rust,[.299,y,.164],[.463,y,.164],.015,n)
  }
  harness(b,[.403,1.266,-.009],[.424,.396,-.143],.111,power,2,.012)
  g.box(m.inlay,[-.118,.552,-.063],[.732,.054,.446],.014)
  g.box(felt,[-.138,.589,-.051],[.372,.067,.293],.022)
  g.box(aged(oilskin,.861),[-.136,.644,-.043],[.386,.051,.309],.018)
  if(fine)for(const s of sides)g.box(ash,[-.139+.109*s,.624,.106],[.031,.087,.031],.007)
}
const felt=metal.grit(0x434344)

function ice(b:Bench){
  const {g,n,fine,tube,m}=b
  const shell=(y:number):Point[]=>[[-.511,y],[-.511,1.837],[-.363,2.059],[.366,2.059],[.511,1.837],[.511,y]]
  arch(b,body,shell(.061),-.017,.104,.686)
  arch(b,steelBlue,shell(.083),.301,.119,.076)
  arch(b,iron,shell(.09),-.312,.113,.084)
  g.box(steelBlue,[0,1.009,-.306],[.958,1.864,.084],.032)
  for(const s of sides){
    const x=s*.38
    g.box(iron,[x,.836,-.212],[.101,1.206,.221],.014)
    g.box(m.glass,[x,.864,-.106],[.095,1.136,.048],.012)
    g.pipe(m.glow,[x,.446,-.093],[x,1.419,-.093],.014,n)
    g.box(mill,[s*.477,.203,.273],[.149,.369,.202],.036)
    for(let i=0;i<4;i++)g.box(aged(body,.713),[s*.555,.664+i*.312,-.024],[.069,.271,.403],.024)
  }
  g.box(blue,[.31,1.09,.138],[.289,1.806,.258],.041)
  plate(b,[.307,1.19,.28],.249,1.564,.079,aged(body,.829),.039)
  g.box(m.glass,[.308,1.584,.319],[.196,.357,.041],.014)
  letters(b,'12',[.308,1.631,.342],.081,m.signal)
  label(b,[.305,1.496,.3395],.153,.063,'MINS',tar,linen)
  vent(b,[.313,.638,.313],.179,.363,haze,6)
  tube(steel,[[.31,.954,.306],[.31,.954,.369],[.31,1.294,.369],[.31,1.294,.311]],.017,.051)
  if(fine){
    runoff(b,[.297,.511,.3195],Z,.159,.082,steelBlue,26,11)
    boltSet(b,[.308,1.584,.3395],.152,.297,.013)
    patch(b,[-.569,.785,-.026],west,.273,.297,mill)
  }
  for(const s of sides){
    const z=s*.052
    tube(mill,[[.298,.423,z],[.298,.558,z],
      [-.114-.119*s,.558,z],[-.114-.119*s,.402,z]],.026,.066)
  }
  g.box(iron,[-.037,1.902,.208],[.764,.148,.247],.027)
  g.box(m.glow,[-.034,1.838,.204],[.536,.041,.108],.011)
  g.box(mill,[.147,2.111,-.018],[.399,.074,.441],.017)
  b.w.lamp([-.113,1.81,.209],m.glow[0],.742,-.461)
}
const blue=metal.enamel(0x253641)

function badlands(b:Bench){
  const {g,n,m,tube,fine}=b
  // A cyclone traps coarse grit before warm air enters the hanging bay.
  // The dust bowl unclips above the tray. An intake cage folds inwards.
  for(const s of sides){
    const x=s*.463
    g.pipe(iron,[x,.088,-.21],[x,1.948,-.21],.033,n)
    g.beam(ash,[x,.117,.288],[x,1.126,-.224],.068,.091,.014)
    g.box(aged(dryClay,.844),[x,.274,-.057],[.114,.316,.502],.033)
  }
  g.box(mill,[0,1.92,-.118],[1.048,.157,.442],.023)
  g.box(oxide,[0,2.024,-.123],[.719,.111,.331],.032)
  for(let j=0;j<8;j++)g.box(haze,[-.282+j*.08,2.081,-.131],[.031,.094,.281],.012)
  for(let i=0;i<5;i++){
    const x=-.336+i*.138
    g.box(aged(hide,.719),[x,1.143,-.296],[.127,1.474,.04],.009)
    if(fine)g.box(oxide,[x,1.318,-.272],[.051,1.021,.021],.007)
  }
  mesh(b,[-.478,1.234,-.051],west,.491,1.588,.097)
  const c:V=[.366,0,.057]
  g.turn(mill,c,[[.209,0],[.209,.092],[.271,.116],[.467,.117],[.528,.091],[.594,.101],[.611,0]],n,upright)
  g.turn(dryClay,c,[[.536,.078],[.64,.103],[1.051,.181],[1.377,.178],[1.451,.133],[1.463,0]],n*2,upright)
  for(const [y,r] of [[.36,.123],[.526,.108],[1.066,.194],[1.352,.195]])g.band(iron,c,y-.026,y+.023,r,r-.031,.006,n,upright)
  tube(ash,[[.366,1.39,.057],[.366,1.787,.057],[.366,1.787,-.161]],.101,.146)
  extract(b,[.367,1.214,.206],.109)
  tube(power,[[.366,.285,.058],[.366,.178,.058],[.017,.178,.058],[.017,.178,-.263]],.043,.081)
  cutout(b,[-.379,.501,.062],.291,.474,'F6',aged(m.inlay,.811))
  harness(b,[-.389,.643,.124],[-.452,1.834,-.189],.138,power,2)
  g.box(mill,[-.387,1.817,-.157],[.197,.17,.207],.032)
  g.box(iron,[-.431,.204,.179],[.094,.182,.209],.025)
  capHook(b,[.359,.346,.171],.117,.056)
  if(fine){
    label(b,[-.281,1.931,.103],.301,.071,'DUST',linen,tar,true)
    bolt(b,[-.433,1.808,-.054],.026)
  }
}

export const dryRack=asset('daily-life','daily-life-storm-wardrobe',[1.22,.81,2.16],{
  use:'Recess the return-air wardrobe beside a shift entrance. Leave room for the filter and the wet-footwear drawer.',
  clearance:[.19,.18,.92,.34],
  sockets:[
    {name:'return-air',at:[.398,1.83,-.358],normal:[0,0,-1]},
    {name:'coat-rail',at:[-.129,1.86,-.079],normal:[0,1,0]},
  ],
},(w,theme,fine)=>{
  const b=bench(w,theme,fine)
  dripTray(b)
  rail(b)
  if(theme==='alpine')alpine(b)
  else if(theme==='ice')ice(b)
  else badlands(b)
})
