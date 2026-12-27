import { type V } from '../../vessel/geometry'
import { cast, dark, die, gun, nickel, rect, rivet, screw, side, sole, steel } from '../mobility/machining.ts'
import { forward, signs } from './fabrication.ts'
import { tint } from './joinery.ts'
import { noise, seep, stepWear } from './wear.ts'
import { type Lift, amber, bumper, gallery, label, lamp, ochre, soot, spruce } from './marketLiftStock.ts'

// The call switch is mounted outside the pocket. A small lamp above the
// key shows the car's current floor, independent of the landing number.
function call(a:Lift,y:number,open:boolean) {
  const {g,fine,light,edge}=a
  const p:V=[-1.439,y+1.109,1.578]
  const q=(x:number,h:number,d:number):V=>[p[0]+x,p[1]+h,p[2]+d]
  die(a,gun,p,forward,rect(.341,.805),.15,.051,fine?3:1)
  g.box(steel,q(0,0,.008),[.283,.727,.039],fine?.012:0)
  g.box(dark,q(0,.199,.031),[.224,.219,.034],fine?.011:0)
  label(a,q(0,.198,.048),'1',.164,open?light:amber)
  const center=q(0,-.066,.032)
  g.band(dark,center,-.018,.026,.097,0,0,fine?22:8,forward)
  g.band(nickel,center,.017,.037,.087,.067,.003,fine?20:8,forward)
  g.band(open?light:amber,center,.02,.038,.071,0,0,fine?20:8,forward)
  g.box(edge,q(0,.309,.059),[.244,.032,.126],fine?.003:0)
  if(!fine)return
  const s=open?-1:1
  for(const t of signs) {
    g.beam(gun,q(t*.036,-.066-s*.013,.071+.0004*t),q(0,-.066+s*.019,.071+.0004*t),.012,.005)
    for(const h of [-.329,.328])screw(a,q(.11*t,h,.0275),forward,.022)
  }
  label(a,q(0,-.228,.0275),'CALL',.042)
  for(let i=0;i<4;i++)for(let j=0;j<2;j++)g.box(soot,q((i-1.5)*.028,-.291+j*.012,.029),[.017,.006,.005])
}

function shut(a:Lift,s:number,y:number) {
  const {g,skin,frame,fine,m,edge}=a
  const x=.54*s
  g.box(frame,[x,y+1.273,1.204],[1.074,2.531,.111],fine?.014:0)
  for(const [h,height] of [[.618,1.184],[2.172,.658]]){
    g.box(skin,[x,y+h,1.266],[.997,height,.059],fine?.018:0)
    if(fine){
      for(let j=-2;j<=2;j++)g.box(frame,[x+.157*j,y+h,1.293],[.035,height-.148,.022],.006)
      for(const t of signs)rivet(a,[x+.44*t,y+h+.5*height-.055,1.2955],forward,.016)
    }
  }
  g.box(dark,[x,y+1.53,1.265],[.867,.598,.056],fine?.027:0)
  g.box(m.glass,[x,y+1.53,1.295],[.773,.487,.035],fine?.013:0)
  for(let j=-2;j<=2;j++)g.box(steel,[x+.139*j,y+1.53,1.314],[.023,.552,.03])
  g.box(nickel,[x,y+.237,1.306],[.984,.371,.041],fine?.008:0)
  g.box(gun,[x,y+.892,1.315],[1.017,.119,.068],fine?.009:0)
  g.box(edge,[.044*s,y+1.26,1.325],[.053,2.476,.033])
  g.box(dark,[s*.014,y+1.262,1.334],[.028,2.473,.029])
  if(fine){
    seep(a,[x+.26*s,y+.392,1.3265],.222,.268,17+s)
    label(a,[x,y+.889,1.349],s<0?'KEEP':'CLEAR',.075)
    for(const t of signs)for(const h of [.1,.38])rivet(a,[x+.425*t,y+h,1.3265],forward,.019)
  }
}

export function portal(a:Lift,y:number) {
  const {g,frame,skin,fine,edge,ice,dry,m}=a
  const open=y===gallery
  for(const s of signs){
    // Fixed landing door and the travelling gate have separate tracks.
    // Both parking recesses are backed. The upper car closes the well.
    if(!open)shut(a,s,y)
    else {
      g.box(steel,[s*1.57,y+1.267,1.202],[1.068,2.515,.092])
      g.box(ochre,[s*1.049,y+1.272,1.246],[.039,2.467,.046])
    }
    g.box(frame,[s*1.599,y+1.276,1.394],[1.071,2.555,.135])
    g.box(skin,[s*1.596,y+1.296,1.462],[.927,2.333,.049],fine?.013:0)
    g.box(steel,[s*1.097,y+1.261,1.39],[.076,2.521,.229])
    g.box(gun,[s*1.111,y+1.286,1.511],[.096,2.548,.049])
    g.box(open?a.light:amber,[s*1.112,y+2.118,1.535],[.026,.654,.009])
    g.box(edge,[s*1.967,y+1.282,1.501],[.109,2.414,.054])
    g.box(cast,[s*1.589,y+.252,1.502],[.831,.477,.079],fine?.018:0)
    g.box(dark,[s*1.584,y+.281,1.558],[.776,.139,.051],fine?.009:0)
    if(fine){
      for(const t of signs)for(const h of [.112,.417])rivet(a,[s*1.581+t*.339,y+h,1.5415],forward,.023,nickel)
      seep(a,[s*1.964,y+2.399,1.528],.091,.524,7*s)
      for(let i=0;i<5;i++)g.box(gun,[s*1.489,y+2.075+.057*i,1.489],[.469,.021,.019])
      for(let i=0;i<16;i++)g.box(i%5?nickel:ochre,[s*1.1,y+.137+i*.117,1.539],[.034,.007,.011])
    }
  }
  call(a,y,open)
  g.box(gun,[1.495,y+1.592,1.49],[.628,.783,.053],fine?.017:0)
  label(a,[1.495,y+1.668,1.5165],open?'1':'G',.452)
  if(fine)label(a,[1.495,y+1.312,1.5165],open?'MARKET':'STREET',.072,a.light)
  g.box(frame,[0,y+2.78,1.31],[4.461,.547,.414],fine?.019:0)
  g.box(gun,[0,y+2.786,1.524],[2.222,.423,.074],fine?.017:0)
  label(a,[0,y+2.79,1.561],open?'OPEN':'LIFT',.253,open?a.light:m.glow)
  for(const s of signs)bumper(a,[s*1.618,y+2.798,1.568],forward,.918,.164)
  lamp(a,[0,y+2.511,1.332],sole,1.622)
  // Replaceable sill combs stop below a laden truck's path.
  for(let i=0;i<5;i++)g.box(i%2===1?gun:nickel,[0,y+.001,1.044+i*.077],[2.079,.007,.072])
  if(!open) {
    g.box(gun,[0,3.856,1.236],[4.39,1.638,.186])
    for(let j=-3;j<=3;j++) {
      const x=j*.588
      g.box(tint(ice?skin:dry?frame:spruce,.82+.25*noise(2.14*j)),[x,3.88,1.357],[.567,1.539,.096])
      if(fine) {
        for(const t of signs)for(const h of [3.192,4.427])rivet(a,[x+t*.203,h,1.405],forward,.019)
        if(j%2)seep(a,[x-.161,4.435,1.405],.157,.487,j+9)
      }
    }
    for(let j=0;j<4;j++)g.box(edge,[0,3.469+j*.207,1.436],[4.474,.089,.121])
  } else {
    g.box(frame,[0,8.693,1.257],[4.464,.87,.343])
    for(let j=0;j<4;j++)g.box(edge,[0,8.413+j*.166,1.465],[4.192,.097,.142])
  }
}

function cabinControls(a:Lift) {
  const {g,fine,light}=a
  const b=side(-1)
  g.box(gun,[1.69,6.382,.496],[.114,.781,.382],fine?.019:0)
  g.box(nickel,[1.627,6.378,.496],[.029,.712,.331],fine?.007:0)
  for(let i=0;i<3;i++){
    const y=6.167+.214*i
    g.band(dark,[1.612,y,.542],-.012,.021,.075,0,0,fine?14:8,b)
    g.band(i===2?light:i===0?amber:steel,[1.612,y,.542],.012,.034,.059,0,.004,fine?16:8,b)
    if(fine)label(a,[1.6125,y,.414],['SOS','G','1'][i],.033,soot,b)
  }
}

export function car(a:Lift) {
  const {g,skin,frame,fine,edge,walk,m}=a
  // 18 mm transfer gap to the landing, with a kick apron below the car.
  g.box(gun,[0,5.129,-.752],[3.673,.181,3.498],fine?.012:0)
  g.box(walk,[0,5.222,-.737],[3.603,.052,3.474])
  g.box(steel,[0,4.887,.941],[2.316,.421,.084])
  g.box(frame,[0,8.039,-.751],[3.667,.218,3.464],fine?.023:0)
  g.box(frame,[0,6.617,-2.413],[3.61,2.767,.108])
  for(let j=-2;j<=2;j++){
    const x=.68*j
    g.box(tint(skin,.869+.199*noise(j*1.77)),[x,6.636,-2.345],[.662,2.633,.07],fine?.008:0)
    if(fine)seep(a,[x+.139,7.836,-2.31],.321,.624,48+j)
  }
  g.box(gun,[0,6.988,-2.297],[1.551,.548,.057],fine?.012:0)
  label(a,[0,6.988,-2.2685],'2400 KG',.198)
  g.box(edge,[0,5.59,-2.293],[3.447,.43,.077])
  g.pipe(nickel,[-1.687,6.212,-2.222],[1.687,6.212,-2.222],.029,fine?12:6)
  for(const s of signs) {
    g.box(skin,[s*1.777,6.618,-.715],[.12,2.773,3.371])
    g.box(edge,[s*1.715,5.614,-.991],[.071,.403,2.692])
    g.box(gun,[s*1.409,6.611,.908],[.677,2.771,.127])
    for(let j=0;j<2;j++){
      g.box(steel,[s*(1.336+.037*j),6.59,.774+.064*j],[.585,2.639,.054])
      g.box(dark,[s*(1.055+.038*j),6.598,.77+.071*j],[.024,2.58,.082])
    }
    g.pipe(nickel,[s*1.613,6.212,-2.239],[s*1.613,6.212,.133],.029,fine?12:6)
    for(const z of [-2.094,-.938,.087])g.box(cast,[s*1.664,6.19,z],[.154,.065,.047])
    g.box(steel,[s*1.146,6.204,-2.236],[.056,.076,.188])
    lamp(a,[s*.639,7.878,-.759],sole,1.128)
    g.box(m.glow,[s*1.664,7.697,-.747],[.132,.085,2.937],fine?.018:0)
    // Fixed guide T and the top and bottom car shoes. The rolling land
    // runs continuously between the two stops.
    g.box(steel,[s*1.986,4.493,-.746],[.047,8.894,.158])
    g.box(nickel,[s*1.921,4.48,-.746],[.127,8.82,.049])
    for(const h of [5.185,8.033])g.box(gun,[s*1.827,h,-.746],[.242,.276,.311],fine?.026:0)
    if(fine) {
      for(let i=0;i<8;i++)g.box(cast,[s*1.711,6.67,-2.139+.396*i],[.041,2.413,.029])
      for(let j=0;j<5;j++)stepWear(a,[s*.561,gallery,-2.148+j*.519],.756,.349,61+j*s)
    }
  }
  cabinControls(a)
}
