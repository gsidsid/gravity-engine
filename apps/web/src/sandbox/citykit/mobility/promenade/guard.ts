import { rail } from '../passage'
import { type Side, dark, rubber, zinc, steel, bone, amber, oxide, old } from './work'

// The end standards carry the 314 mm boarding lights. An equally deep
// centre splice separates the two tensioned rail sets. Keep those three
// sections identical across the full rise and close the actual openings.
export function parapet(a:Side){
  const {s,contour,web,p,t,ice,dry,near}=a
  const {w,frame,skin,trim}=s
  const zincTop=dry?old:ice?frame:zinc
  const toe=rail+.112,heel=w-.028
  contour([
    [0,rail,w-.14,dark,frame],[.132,rail,w-.14,frame],
    [.197,rail+.065,w-.075,zinc,trim],[.244,toe,heel],
  ])
  web(toe,.244,heel,.244,rubber)
  const throat=rail+.174,returnLip=w-.082
  contour([
    [.974,throat,returnLip,dark,frame],
    [1.018,throat-.044,returnLip+.044,zincTop,trim],
    [1.061,throat-.044,returnLip+.044,steel,zincTop],
    [1.133,throat+.028,returnLip-.028],
  ])
  web(returnLip,.974,throat,.974,dark)
  web(throat+.028,1.133,returnLip-.028,1.133,zincTop)
  for(const [lo,hi] of [[-50,-49.45],[-.283,.283],[49.45,50]]){
    contour([
      [.244,toe,heel,frame,skin],[.329,toe+.085,heel-.085,trim,frame],
      [.867,toe+.085,heel-.085,skin,dark],[.974,throat,returnLip],
    ],lo,hi)
  }
  for(let i=-9;i<=9;i++){
    if(!i)continue
    const z=5*i
    t.box(frame,p(9.388,.603,z),[.417,.748,.211])
    if(near)standard(a,z,i)
  }
  for(const end of [-1,1]){
    const bar=(x:number,y:number,u:number,v:number,m:typeof zinc)=>{
      t.box(m,p(x,y,24.872*end),[u,v,49.249])
    }
    // There is a real line of sight through both drainage and wind
    // slots. The rail set keeps the clear gaps below 105 mm high.
    if(ice){
      bar(9.494,.48,.113,.463,skin)
      bar(9.417,.652,.106,.045,trim)
      bar(9.333,.796,.136,.056,zinc)
      bar(9.333,.906,.136,.054,steel)
    }else if(dry){
      for(let j=0;j<5;j++)bar(9.473-j*.047,.319+j*.144,.164,.058,j===0?trim:frame)
    }else{
      for(const y of [.346,.514,.682,.85])bar(9.494,y,.117,.078,y<.4?frame:zinc)
    }
    // Separate low handhold anchored into the end and centre standards.
    bar(9.115,.893,.078,.072,dry?old:rubber)
  }
  for(let i=-10;i<10;i++){
    const z=5*i+2.5
    const n=(i+13*a.d+36)%5
    if(ice){
      if(near&&n===2){
        t.box(dark,p(9.551,.466,z),[.041,.259,3.18])
        t.box(steel,p(9.57,.498,z),[.022,.067,2.967])
      }
    }else if(dry){
      // Scab plates on the dust side protect groups of open louvers.
      if(n<2)t.box(skin,p(9.572,.505,z),[.117,.481,4.84])
    }else if(n!==0){
      t.box(n===2?frame:skin,p(9.569,.478,z),[.091,n===3?.457:.333,4.853])
    }
    if(near&&n===1)location(a,z)
  }
}

// Galvanised web, slotted base shoe, drive pin and insulating collars.
// The lower rail runs through a clevis on the promenade side.
function standard(a:Side,z:number,i:number){
  const {p,t,s,pin,pad,ice,dry}=a
  t.box(dark,p(9.412,.267,z),[.589,.118,.385])
  t.box(zinc,p(9.194,.621,z),[.122,.627,.313])
  t.box(steel,p(9.086,.877,z),[.171,.137,.105])
  t.box(rubber,p(9.114,.891,z+.077),[.096,.098,.052])
  t.box(dry?old:s.frame,p(9.597,.566,z),[.156,.671,.287])
  if(i%2===0){
    pad(dark,9.107,.556,z,.347,.394,.056,.036)
    pad(ice?oxide:dry?bone:s.trim,9.081,.578,z,.205,.199,.044,.043)
    pin(9.107,.432,z,.024)
    pin(9.107,.701,z,.024)
  }else{
    t.box(zinc,p(9.676,.512,z),[.037,.315,.211])
    t.box(ice?amber:bone,p(9.702,.529,z),[.034,.057,.173])
  }
}

// Exposed service identification faces point in towards the walk.
// The keyed bars remain distinct from the wider emergency reflectors.
function location(a:Side,z:number){
  const {t,p,s,pad,pin,dry,ice}=a
  pad(s.frame,9.226,.583,z,2.145,.477,.283,.066)
  pad(dark,9.2,.581,z,1.952,.381,.056,.047)
  t.box(dry?bone:ice?oxide:amber,p(9.193,.612,z-.641),[.045,.136,.321])
  for(let j=0;j<4;j++){
    t.box(j===0?s.trim:zinc,p(9.181,.609,z-.248+j*.219),[.041,.088,.153])
  }
  pin(9.2,.491,z+.791,.028)
}
