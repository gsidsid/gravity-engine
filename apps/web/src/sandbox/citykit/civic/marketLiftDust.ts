// Salvaged receiver bottles drive the air knives. Heavy formwork below
// protects the service gallery. The upper weather blades stand clear of
// the rope swept volume, even at the shallow lip of the return bends.
import { type V, roll } from '../../vessel/geometry'
import { at, cast, gun, rivet, side, steel } from '../mobility/machining.ts'
import { bleed, rust } from '../mobility/yardwear.ts'
import { forward, signs, vertical } from './fabrication.ts'
import { cord, tint } from './joinery.ts'
import { patina } from './mineral.ts'
import { noise } from './wear.ts'
import { type Lift, brass, label, lead, ochre, red, scale, soot, spoil, strand } from './marketLiftStock.ts'

function receiver(a:Lift,s:number,y:number) {
  const {g,frame,fine,skin}=a
  const x=2.353*s,z=-2.989,b=side(s),p:V=[x,y,z],n=fine?18:8
  const body=y>4?frame:skin
  g.turn(body,p,[[.076,0],[.076,.096],[.16,.188],[.263,.267],[.451,.284],[3.434,.284],
    [3.521,.279],[3.664,.237],[3.786,.128],[3.808,0]],n,vertical)
  g.band(brass,p,-.173,.132,.102,0,0,n,vertical)
  g.band(cast,p,3.752,4.103,.091,0,0,n,vertical)
  for(const h of [.472,1.107,3.183]){
    g.box(gun,[s*2.241,y+h,z],[.274,.192,.723])
    g.band(h<1?red:lead,p,h-.078,h+.078,.327,.242,fine?.013:0,n,vertical)
    if(fine)for(const d of signs)rivet(a,[s*2.378,y+h,z+d*.308],b,.024)
  }
  for(const h of [1.944,2.108])g.band(ochre,p,h-.049,h+.049,.299,.268,0,n,vertical)
  if(fine) {
    patina(a,p,3.178,.284,2.327,.284,n,1.21*s,1.137,6*y)
    patina(a,p,1.89,.284,1.294,.284,n,1.699*s,1.971,17*y,scale)
    for(let i=0;i<4;i++)g.band(steel,p,3.846+.055*i,3.885+.055*i,.127,.076,.008,10,vertical)
  }
}

function pier(a:Lift,s:number) {
  const {g,frame,fine,skin}=a
  const b=side(s)
  // Each pour has a shallow step, board traces and tapered ties. The
  // ribs support a tilted shield below a bank of inward-sloping filters.
  for(let i=0;i<4;i++){
    const w=.517-.042*i
    const p:V=[s*(2.129+w*.5),.372+.648*i,-.734]
    g.box(tint(spoil,.834+.194*noise(i+9*s)),p,[w,.648,3.284],fine?.027:0)
    if(fine){
      for(let j=-2;j<=2;j++) {
        const q=at(p,b,.628*j,.114,.5*w)
        g.band(soot,q,-.021,.013,.033,0,0,8,b)
        bleed(a.shop,q,b,.145,.299,i*17+j*5)
      }
      for(let j=-1;j<=1;j++)g.box(scale,at(p,b,-.037,.221*j,.5*w),[.021,3.069,.016],0,b)
      rust(a.shop,at(p,b,-.276,-.141,.5*w),b,.319,.123,i+13)
    }
  }
  for(const h of [2.784,4.694,8.696])g.box(frame,[2.351*s,h,-.798],[.439,.253,3.684],fine?.023:0)
  for(const z of [-2.451,-.384,.914]){
    g.box(red,[s*2.314,5.713,z],[.289,6.167,.184],fine?.027:0)
    g.box(gun,[s*2.466,5.726,z],[.072,6.092,.22],fine?.011:0)
    if(fine)for(let j=0;j<14;j++)rivet(a,[2.502*s,3.03+.423*j,z],b,.029)
  }
  for(let i=0;i<5;i++){
    const y=3.054+.319*i
    g.beam(i===1?ochre:lead,[2.304*s,y,-2.472],[2.444*s,y+.056,.966],.19,.151)
  }
  for(let i=0;i<8;i++){
    const y=4.909+i*.466
    const dim=.163+.016*noise(i*4)
    g.box(tint(i===4?frame:skin,.78+.34*noise(i)),[2.395*s,y,-.761],[3.484,.479,dim],
      fine?.017:0,[[0,0,1],[-.8*s,.6,0],[-.6,-.8*s,0]])
    if(fine)g.box(lead,[2.596*s,y-.132,-.739],[.073,.063,3.392],.011)
  }
  for(const y of [3.376,4.013])g.box(frame,[s*2.366,y,-1.459],[.463,.113,1.026])
  g.box(gun,[s*2.594,3.791,-1.459],[.137,1.213,.89],fine?.021:0,b)
  label(a,[s*2.6625,3.801,-1.459],'04',.649,ochre,b)
  for(const h of [.459,4.531])receiver(a,s,h)
  g.box(cast,[s*2.286,.208,-2.99],[.541,.345,.592],fine?.019:0)
  g.box(gun,[s*2.317,8.711,-2.99],[.369,.296,.543],fine?.027:0)
  g.pipe(brass,[s*2.58,3.228,-2.617],[s*2.58,8.797,-2.617],.043,fine?11:6)
  for(const h of [3.2,5.637,8.661])g.box(frame,[2.347*s,h,-2.631],[.576,.129,.172])
}

function shroud(a:Lift) {
  const {g,fine,frame,skin}=a
  for(const s of signs){
    const x=2.262*s,h=s>0?11.917:12.793
    g.box(gun,[x,9.28,-3.476],[.553,.376,.735],fine?.039:0)
    g.box(frame,[x,.5*(h+9.268),-3.548],[.375,h-9.268,.467],fine?.031:0)
    g.box(gun,[x,h-.279,-3.541],[.547,.693,.646],fine?.018:0)
    for(let j=0;j<4;j++)g.box(skin,[x,h-.46+.126*j,-3.195],[.511,.063,.132],0,roll(.317))
    g.box(red,[x,h+.053,-3.55],[.673,.126,.844],fine?.022:0)
    g.beam(skin,[x,9.147,.853],[x,11.235,-.116],.163,.199,fine?.018:0)
    g.box(frame,[x,9.42,-.277],[.277,.924,.313],fine?.019:0)
    cord(g,strand,[x,9.491,-.301],[x+s*.423,9.801,.799],[x+s*.271,9.245,2.693],[x,8.497,3.819],.039,fine?15:7)
    if(fine)for(let j=0;j<3;j++){
      g.box(steel,[x,9.914+.589*j,-3.544],[.451,.077,.524],.007)
      rivet(a,[x,9.914+.589*j,-3.282],forward,.029)
    }
  }
  g.box(frame,[0,11.113,-.179],[4.736,.174,.209])
  for(let i=0;i<4;i++){
    const y=9.822+i*.338,z=.619-i*.153
    g.box(i===2?red:skin,[0,y,z],[4.613,.109,.766],fine?.024:0,roll(.331))
    if(fine)g.box(lead,[0,y-.122,z+.354],[4.514,.092,.087],.013)
  }
  g.box(frame,[0,9.231,1.229],[4.799,.372,.341])
  for(const s of signs) {
    g.beam(skin,[s*2.266,9.234,1.116],[s*2.323,8.334,4.008],.186,.231,fine?.021:0)
    g.beam(steel,[s*2.297,7.941,1.356],[s*2.309,8.613,3.251],.153,.123)
    g.pipe(lead,[s*2.292,10.305,.303],[s*2.296,8.516,3.654],.037,8)
  }
  // Staggered overlapping baffles shed grit outboard. The shutters
  // can be changed individually without disturbing the support frames.
  for(let j=0;j<7;j++){
    const z=1.427+j*.387,y=9.249-j*.128
    g.box(tint(j===4?red:frame,.823+.264*noise(1.41*j)),[0,y,z],[5.093,.112,.561],fine?.017:0,roll(-.156))
    if(!fine)continue
    g.box(lead,[0,y+.046,z+.267],[5.021,.077,.056],.012)
    for(const x of [-2.29,-1.278,1.266,2.287])rivet(a,[x,y+.044,z+.295],forward,.027)
  }
  g.box(red,[0,8.449,3.929],[5.161,.247,.214],fine?.022:0)
  for(const x of [-1.408,-.071,1.275])g.box(steel,[x,8.351,3.969],[.177,.251,.213],fine?.014:0)
}

export function dustTower(a:Lift) {
  for(const s of signs)pier(a,s)
  shroud(a)
}
