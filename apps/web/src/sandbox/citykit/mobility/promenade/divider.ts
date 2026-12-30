import { divider, promenade } from '../passage'
import { type Side, type Fold, amber, bone, steel, zinc, dark, rubber, old, oxide } from './work'

export function crashWall(a:Side){
  const {s,p,t,near,dry,ice,web,contour}=a
  const {frame,trim,skin}=s
  const rows:Fold[]=[
    [0,divider,promenade,frame,dark],
    [.132,divider,promenade,frame],
    [.227,divider+.095,promenade-.095,skin,frame],
    [.287,6.215,6.625,frame,dark],
    [.347,6.275,6.565,dark,frame],
    [.507,6.275,6.565,zinc,skin],
    [.577,6.205,6.635,trim,skin],
    [.639,6.205,6.635,steel,trim],
    [.706,6.272,6.568,dark],
    [.825,6.272,6.568,frame,zinc],
    [.886,6.211,6.629,zinc,frame],
    [.97,6.211,6.629,steel,zinc],
    [1.032,6.273,6.567],
  ]
  contour(rows)
  web(6.273,1.032,6.313,1.032,steel)
  web(6.313,1.032,6.509,1.032,dry?old:frame)
  web(6.509,1.032,6.567,1.032,zinc)
  // Compression strips and handrail mounting pads run in paired bays,
  // staggered against the large standards on the city-facing railing.
  for(let i=-10;i<10;i++){
    const z=i*5+2.5
    if(!near){
      if(i%2!==0)continue
      t.box(ice?amber:bone,p(6.569,.762,z),[.043,.073,1.658])
      continue
    }
    const k=(i+3*a.d+25)%5
    const x=6.626
    t.box(dark,p(6.544,.772,z),[.119,.121,4.81])
    t.box(k===1||k===4?ice?oxide:bone:trim,p(6.607,.784,z),[.068,.061,k===1?1.83:3.924])
    t.box(frame,p(x,.326,z),[.083,.112,4.772])
    if(i%2===0){
      t.box(dark,p(6.258,.421,z),[.076,.137,3.618])
      t.box(ice?bone:amber,p(6.205,.436,z),[.036,.082,1.35])
    }
    if(k===0||k===3)lock(a,z)
    else if(k===2)hatch(a,z)
    else flange(a,z)
  }
}

function lock(a:Side,z:number){
  const {p,t,pad,pin,ice,dry}=a
  for(const q of [-1,1]){
    const u=z+q*2.196
    pad(rubber,6.686,.555,u,.238,.503,.125,.051,true)
    pad(zinc,6.702,.54,u,.161,.363,.052,.031,true)
    pin(6.702,.667,u,.022,true)
    pin(6.702,.411,u,.022,true)
  }
  t.box(ice?oxide:dry?amber:zinc,p(6.637,.59,z),[.023,.062,1.742])
}

function flange(a:Side,z:number){
  const {t,p,s}=a
  t.box(s.frame,p(6.559,.446,z),[.074,.212,2.733])
  t.box(zinc,p(6.602,.439,z),[.056,.086,2.632])
  t.box(dark,p(6.587,.896,z),[.119,.121,.334])
}

function hatch(a:Side,z:number){
  const {p,t,pad,pin,dry,ice,s}=a
  pad(dark,6.645,.49,z,1.611,.447,.148,.052,true)
  pad(ice?old:dry?s.frame:s.skin,6.669,.493,z,1.497,.367,.047,.034,true)
  t.box(dark,p(6.673,.531,z-.348),[.047,.143,.563])
  t.box(ice?amber:bone,p(6.699,.54,z-.356),[.026,.045,.334])
  for(let i=0;i<4;i++){
    t.box(zinc,p(6.678,.501,z+.136+.095*i),[.043,.164,.051])
  }
  for(const q of [-1,1])pin(6.669,.44,z+q*.649,.021,true)
}
