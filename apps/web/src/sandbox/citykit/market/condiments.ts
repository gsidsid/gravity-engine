import { type V, type Coating, X, Y, Z, tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, sides, upright, coal, steel } from './craft.ts'
import { aged, ash, blueing, bolt, brass, buff, iron, label, nickel, noise, plate, scuffs } from './fabrication.ts'
import { linen, mill, oxide, pewter, tar } from './salvage.ts'
import { letters } from './signs.ts'
import { pad } from './tailor.ts'
import { urn } from './bakery.ts'

const walnut=metal.grit(0x624129), green=metal.enamel(0x304a44), red=metal.enamel(0x893c2b)
const blue=metal.enamel(0x344857), snow=metal.ceramic(0x9da8a7),salt=metal.grit(0xccc6ac)
const mustard=metal.grit(0xb78632), paprika=metal.grit(0x94381e)
const clay=metal.ceramic(0x77523a), olive=metal.enamel(0x67582a), oil=metal.glass(0x414d26)

function grinder(b:Bench,c:V,h:number,paint:Coating){
  const {g,n,fine}=b
  g.turn(paint,c,[[0,0],[0,.036],[.007,.04],[.029,.039],[.043,.036],[.062,.037],
    [h*.54,.029],[h*.64,.027],[h*.72,.032],[h*.746,.036],[h*.774,.036],[h*.774,0]],n*2,upright)
  g.band(aged(brass,.861),c,h*.752,h*.806,.037,0,.002,n*2,upright)
  g.turn(paint,c,[[h*.801,.026],[h*.819,.037],[h*.853,.04],[h*.914,.037],[h*.965,.029],[h*.985,.021],[h*.985,0]],n*2,upright)
  g.band(nickel,c,h*.981,h+.011,.012,0,.002,n,upright)
  g.band(brass,c,.013,.018,.041,.037,.001,n*2,upright)
  if(fine){
    for(let j=0;j<13;j++){
      const a=j*tau/13
      const p=(h:number,r:number):V=>[c[0]+r*Math.sin(a),c[1]+h,c[2]+r*Math.cos(a)]
      g.pipe(aged(paint,.661),p(.02,.039),p(.039,.036),.0014,5)
    }
    bolt(b,[c[0],c[1]+h+.011,c[2]],.011,Y)
  }
}

function oilTin(b:Bench,[x,y,z]:V,h:number){
  const {g,n,tube}=b,c:V=[x,y,z]
  g.turn(oil,c,[[0,0],[0,.032],[.009,.038],[h*.641,.038],[h*.707,.033],[h*.791,.014],[h*.877,.014],[h*.877,0]],n*2,upright)
  g.band(olive,c,.011,.017,.039,.036,.001,n*2,upright)
  g.band(aged(linen,.87),c,h*.211,h*.564,.039,.037,0,n*2,upright)
  g.band(tar,c,h*.803,h*.899,.018,0,.003,n,upright)
  tube(brass,[[x,y+h*.861,z],[x,y+h,z],[x+.033,y+h+.013,z]],.005,.017)
  label(b,[x,y+.394*h,z+.039],.041,.023,'OIL',buff,tar)
}

function mills(b:Bench){
  const {g,n,fine,tube}=b
  g.box(aged(walnut,.691),[0,.013,0],[.398,.026,.203],.008)
  g.box(aged(wood,.918),[0,.026,0],[.383,.013,.192],.003)
  for(const s of sides){
    const x=.189*s
    g.box(walnut,[x,.061,0],[.021,.101,.202],.005)
    g.box(green,[x,.137,0],[.03,.193,.051],.007)
    for(const y of [.069,.193])bolt(b,[x+s*.015,y,0],.013,[s,0,0])
    g.pipe(aged(nickel,.814),[-.192,.065,s*.088],[.192,.065,s*.088],.007,n)
  }
  tube(aged(iron,.741),[[-.189,.199,0],[-.189,.271,0],[.189,.271,0],[.189,.199,0]],.008,.032)
  g.pipe(aged(walnut,.83),[-.079,.271,0],[.079,.271,0],.016,n)
  grinder(b,[-.126,.032,-.041],.213,aged(walnut,.716))
  grinder(b,[.114,.032,-.042],.195,aged(linen,1.067))
  oilTin(b,[-.017,.032,-.046],.191)
  for(let j=0;j<3;j++){
    const x=-.118+.112*j
    urn(b,[x,.032,.043],.108+.016*j,.04,[green,red,blue][j],['S','P','C'][j])
    if(fine){
      for(let k=0;k<=6;k++){
        const a=k*tau/6,d=k?.016:0
        g.pipe(tar,[x+d*Math.sin(a),.138+j*.016,.043+d*Math.cos(a)],[x+d*Math.sin(a),.141+j*.016,.043+d*Math.cos(a)],.0026,7)
      }
    }
  }
  scuffs(b,[-.159,.014,.1015],X,Z,.286,.004,22,linen,14)
}
const wood=metal.grit(0x8a613c)

// The bellows dispense measured quantities through a self-closing nozzle.
// One drawer is extended, with a dosing spoon under the valve.
function measured(b:Bench){
  const {g,m,n,fine}=b
  g.box(coal,[0,.009,-.017],[.353,.018,.181],.006)
  g.box(blue,[0,.036,-.018],[.392,.047,.206],.012)
  g.box(aged(blue,.79),[0,.152,-.081],[.37,.245,.071],.018)
  for(const s of sides){
    const x=s*.176
    g.box(snow,[x,.149,-.017],[.041,.231,.171],.013)
    g.box(aged(blue,.761),[x+s*.02,.15,-.019],[.009,.113,.102],.003)
    for(let i=0;i<6;i++)g.box(aged(nickel,.77),[x+s*.025,.116+.014*i,-.021],[.009,.006,.083],.001)
    for(const y of [.071,.226])bolt(b,[x,y,.0685],.015)
  }
  for(let j=0;j<4;j++){
    const x=-.114+j*.076,y=.122,tint=[snow,ash,red,olive][j]
    const c:V=[x,y,.014]
    g.turn(steel,c,[[-.031,.009],[-.023,.009],[-.018,.017],[.001,.03],[.018,.03],[.018,0]],n,upright)
    g.band(blueing,c,.011,.123,.031,0,.004,n,upright)
    for(let i=0;i<5;i++)g.band(aged(tint,.82+.05*i),c,.024+.017*i,.035+.017*i,.034,.028,.002,n,upright)
    g.box(blueing,[x,.119,-.027],[.062,.034,.081],.007)
    g.box(pewter,[x,.072,j===1?.034:.006],[.064,.029,.134],.005)
    g.box(j===1?m.accent:mill,[x,.073,j===1?.104:.075],[.054,.018,.017],.003)
    if(j===1){
      pad(b,steel,[x,.086,.023],[.006,.027,.018],upright,n,5)
      g.beam(aged(nickel,.857),[x,.087,.036],[x,.093,.12],.005,.009,.001)
    }
  }
  plate(b,[0,.249,-.011],.38,.071,.168,snow,.018)
  plate(b,[0,.247,.073],.302,.047,.014,blueing,.008)
  for(const [j,name] of ['SALT','PEP','CHIL','OIL'].entries()){
    const x=-.114+j*.076
    letters(b,name,[x,.247,.081],.014,j===1?m.glow:linen)
    g.box(j===1?m.accent:blue,[x,.285,.009],[.047,.013,.07],.004)
  }
  if(fine)scuffs(b,[-.136,.034,.085],X,Z,.271,.005,12,pewter,9)
}

function spiceBar(b:Bench){
  const {g,n,fine}=b
  g.box(oxide,[0,.009,.001],[.374,.018,.211],.005)
  g.box(aged(wood,.846),[0,.021,0],[.405,.017,.235],.004)
  for(const s of sides){
    const x=s*.181
    g.box(aged(oxide,.812),[x,.044,0],[.023,.047,.222],.004)
    b.tube(aged(brass,.741),[[x,.05,-.076],[s*.205,.089,-.076],[s*.205,.089,.076],[x,.05,.076]],.006,.016)
    g.pipe(aged(wood,.694),[s*.205,.089,-.043],[s*.205,.089,.046],.009,n)
    g.box(aged(brass,.779),[0,.033,.108*s],[.381,.022,.016],.003)
  }
  oilTin(b,[-.127,.029,-.049],.163)
  for(let j=0;j<3;j++){
    const p:V=[-.106+.107*j,.029,.049]
    const fill=[paprika,salt,mustard][j]
    g.turn(aged(clay,.751+j*.124),p,[[0,0],[0,.028],[.007,.031],[.017,.039],[.057,.047],
      [.063,.046],[.064,.041],[.021,.033],[.014,0]],n*2,upright)
    g.band(aged(ash,.891),p,.047,.052,.046,.043,.0006,n*2,upright)
    g.turn(fill,p,[[.033,0],[.038,.041],[.049,.039],[.064,.018],[.066,0]],n*2,upright)
    g.beam(brass,[p[0],.081,.031],[p[0]-.019,.141,-.022],.004,.007,.001)
    pad(b,aged(brass,.763),[p[0],.084,.035],[.005,.014,.009],upright,n,5)
    if(fine)for(let i=0;i<24;i++){
      const a=i*2.383,d=.012+.021*noise(i+j*121),x=p[0]+d*Math.sin(a),z=p[2]+d*Math.cos(a)
      const h=.093-.54*(d-.013)
      g.pipe(aged(fill,.698+.47*noise(i)),[x,h-.005,z],[x+.002,h+.002,z],.002,5)
    }
  }
  for(let i=0;i<2;i++){
    const p:V=[-.021+.112*i,.029,-.05]
    g.turn(i?aged(clay,.786):clay,p,[[0,0],[0,.029],[.021,.045],[.082,.044],[.088,.039],[.092,0]],n*2,upright)
    g.turn(aged(wood,.706+i*.22),p,[[.087,.038],[.089,.047],[.101,.047],[.111,.034],[.115,0]],n*2,upright)
    g.band(aged(brass,.816),p,.11,.131,.013,0,.002,n,upright)
  }
}

export function spices(b:Bench){
  if(b.theme==='alpine')mills(b)
  else if(b.theme==='ice')measured(b)
  else spiceBar(b)
}
