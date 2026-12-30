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
  const throat=w-.589,returnLip=w-.041
  contour([
    [.974,throat,returnLip,dark,frame],
    [1.018,throat,returnLip,zincTop,trim],
    [1.054,throat,returnLip,steel,zincTop],
    [1.133,w-.51,w-.12],
  ])
  web(returnLip,.974,throat,.974,dark)
  if(near){
    // Folded drip edge, 5 m replaceable cappings, isolation gasket
    // and stainless fishplates flush with the upper bearing datum.
    web(w-.51,1.133,w-.462,1.133,steel)
    web(w-.188,1.133,w-.12,1.133,frame)
    const cover=(lo:number,hi:number,m:typeof zinc)=>web(w-.462,1.133,w-.188,1.133,m,lo,hi)
    for(let i=-10;i<10;i++){
      const z=5*i
      cover(z,z+.058,rubber)
      cover(z+.058,z+.194,i%4===0?trim:steel)
      cover(z+.194,z+4.818,zincTop)
      cover(z+4.818,z+4.964,steel)
      cover(z+4.964,z+5,rubber)
    }
  }else web(w-.51,1.133,w-.12,1.133,zincTop)
  for(const [lo,hi] of [[-50,-49.45],[-.283,.283],[49.45,50]]){
    contour([
      [.244,toe,heel,frame,skin],[.331,toe+.087,heel-.087,trim,frame],
      [.9,toe+.087,heel-.087,skin,dark],[.974,throat,returnLip],
    ],lo,hi)
  }
  for(let i=-9;i<=9;i++){
    if(!i)continue
    const z=5*i
    t.box(frame,p(9.388,.603,z),[.417,.748,.211])
    if(near)standard(a,z,i)
    else t.box(zinc,p(9.162,.878,z),[.161,.135,.093])
  }
  for(const end of [-1,1]){
    const bar=(x:number,y:number,u:number,v:number,m:typeof zinc)=>{
      t.box(m,p(x,y,24.872*end),[u,v,49.249])
    }
    // There is a real line of sight through both drainage and wind
    // slots. The rail set keeps the clear gaps below 105 mm high.
    if(ice){
      bar(9.494,.48,.113,.463,skin)
      bar(9.3845,.652,.106,.045,trim)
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

// Recessed escape markers point to the nearer landing. Only the leading
// arrow is an active safety optic. Its metal returns meet the backing.
function location(a:Side,z:number){
  const {t,p,s,pad,pin,dry,ice}=a
  const end=Math.sign(z)
  pad(s.frame,9.226,.583,z,2.145,.477,.283,.066)
  pad(dark,9.2,.581,z,1.952,.381,.056,.047)
  t.box(dry?bone:ice?oxide:amber,p(9.193,.588,z-.681*end),[.045,.193,.181])
  t.box(steel,p(9.188,.584,z-.252*end),[.042,.073,.487])
  for(const offset of [.196,.473])for(const q of [-1,1]){
    const c=z+offset*end
    const blade=(x:number)=>[
      p(x,.58,c+.035*end),p(x,.58,c+.122*end),
      p(x,.58+.127*q,c-.005*end),p(x,.58+.127*q,c-.092*end),
    ]
    const f=blade(9.174),b=blade(9.2)
    t.face(f,offset>.3?s.glow:bone,a.west)
    t.face([f[1],f[2],b[2],b[1]],zinc,[0,q,end])
    t.face([f[2],f[3],b[3],b[2]],zinc,[0,q,0])
    t.face([f[3],f[0],b[0],b[3]],zinc,[0,-q,-end])
  }
  pin(9.2,.491,z+.791*end,.028)
}
