import { metal } from '../../port/metalwork'
import { type Coating, X, Y, Z } from '../../vessel/geometry'
import towers from '../../urban/commissions.json' with { type: 'json' }
import precincts from '../../urban/precincts/sizes.json' with { type: 'json' }
import type { Gallery } from './salesKit'
import { iron, nickel, seal, sides } from './yard'

// A relief is a sequence of pierced and folded sheets. The reflected
// highlight on the bevel follows every shoulder of the cut. Successive
// profiles lap at different depths, including where peaks cross.
function ridge(a:Gallery,coat:Coating,lip:Coating,L:number,R:number,z:number,
               rear:number,base:number,points:number[],h:number){
  const {t}=a
  const span=(R-L)/(points.length-1)
  for(let i=1;i<points.length;i++){
    const l=L+span*(i-1),r=L+i*span,y=points[i-1],b=points[i]
    t.face([[l,base,z],[r,base,z],[r,b-h,z],[l,y-h,z]],coat,Z)
    t.face([[l,y-h,z],[r,b-h,z],[r,b,z-h],[l,y,z-h]],lip,[0,1,1])
    t.face([[l,y,z-h],[r,b,z-h],[r,b,rear],[l,y,rear]],coat,Y)
    if(i===1)t.face([[l,base,rear],[l,base,z],[l,y-h,z],[l,y,rear]],coat,[-1,0,0])
    if(i===points.length-1)t.face([[r,base,rear],[r,base,z],[r,b-h,z],[r,b,rear]],coat,X)
  }
  t.face([[L,base,z],[R,base,z],[R,base,rear],[L,base,rear]],coat,[0,-1,0])
}

const alpine=[
  [1.93,2.20,2.61,2.49,2.72,2.82,2.33,2.26,2.54,2.14,2.24,1.94,2.06,2.22,2.32,2.63,2.61,2.85,2.47,2.58,2.21,2.11,1.87],
  [2.13,2.03,1.73,1.94,1.81,1.84,2.16,2.13,2.35,2.41,1.93,2.05,1.84,1.86,1.57,1.66,1.64,1.96,2.04,2.3,2.16,2.46,2.57],
  [1.15,1.29,1.24,1.53,1.57,1.68,1.53,1.47,1.28,1.23,1.33,1.08,1.04,1.12,1.03,1.17,1.32,1.56,1.71,1.78,1.91,1.68,1.61],
]
const ice=[
  [2.41,2.64,2.67,2.6,2.2,2.23,2.28,2.22,2.17,2.33,2.55,2.59,2.92,2.86,2.84,2.63,2.5,2.4,2.61,2.71,2.66],
  [1.88,1.86,1.86,2.02,2.06,1.81,1.62,1.66,1.77,1.77,1.81,2.14,2.23,2.18,2.04,1.93,1.96,1.91,1.93,2.01,2.03],
  [1.46,1.32,1.28,1.1,1.09,1.03,.94,.98,.97,1.08,1.32,1.36,1.37,1.52,1.57,1.46,1.39,1.48,1.67,1.76,1.72],
]

export function landscape(a:Gallery){
  const {box,v,trim,t,ice:cold,dry}=a
  const L=11.891,R=a.u-1.398,w=R-L,x=(R+L)*.5,z=v-14.126
  const tin=metal.satin(cold?0xbcc7c5:dry?0xc29a76:0xb9ad91)
  const skies=metal.satin(cold?0x899fa8:dry?0x9b7c63:0xa1927f)
  const tones=(cold?[0x677a83,0x556271,0x373e4a]:dry?[0x8a6549,0x6b4638,0x503534]:
    [0x796e63,0x595551,0x3a3938]).map(c=>metal.satin(c))
  box(a.wall,x,1.829,z-.352,w+.211,3.618,.788)
  box(iron,x,1.898,z-.013,w,2.705,.178)
  box(skies,x,1.908,z+.073,w-.168,2.539,.119)
  const sun=x+w*(cold?-.217:dry?.218:.068)
  t.pipe(trim,[sun,2.445,z+.112],[sun,2.445,z+.164],.562,a.fine?40:22)
  t.pipe(tin,[sun,2.445,z+.15],[sun,2.445,z+.176],.526,a.fine?40:22)
  const n=a.fine?58:28
  for(let i=0;i<3;i++){
    const dunes=()=>Array.from({length:n+1},(_,j)=>{
      const u=j/n
      return 2.33-i*.398+.294*Math.sin(8.5*u+2.62*i)+.131*Math.sin(17.2*u+i*3.27)+
        .043*Math.sin(28.7*u+1.124*i)
    })
    const row=dry?dunes():cold?ice[i]:alpine[i]
    ridge(a,tones[i],i===1?trim:tin,L+.15+.008*i,R-.15-.008*i,z+.207+i*.061,z+.116,
      .812-.042*i,row,i===0?.021:.013)
  }
  // The old rail occupies the first terrace, its trestles disappearing
  // into the closest outcrop. Use a different horizon for the polar shelf.
  if(!dry){
    const run=cold?.382*w:.448*w,h=cold?1.386:1.619
    box(nickel,x,h,z+.277,run,.046,.074)
    for(let j=0;j<8;j++){
      const k=x+run*(j/7-.5)
      box(cold?nickel:iron,k,h-.249,z+.28,.057,.479,.05)
      if(a.fine)box(tin,k,h-.064,z+.298,.153,.059,.039)
    }
  }
  for(const s of sides){
    box(trim,x+s*(w*.5-.076),1.916,z+.148,.101,2.628,.203)
    box(trim,x,1.915+1.271*s,z+.161,w-.161,.072,.216)
  }
  const bronze=metal.turned(0x8b725c)
  box(iron,x,.377,z+.103,w+.073,.705,.477)
  box(bronze,x,.648,z+.289,w-.09,.044,.183)
  if(a.fine)for(let j=1;j<=25;j++){
    const k=L+.58+(w-1.16)*j/26
    box(j%4?seal:bronze,k,.353,z+.339,.024,.428,.022)
  }
}

// Relief of the central basin in brushed pewter. Both tower series are
// cut directly from their catalogue section widths and heights. The
// exposed monorail crosses the foreground on small oxidised brass piers.
export function silhouette(a:Gallery){
  const {box,v,ice,dry,fine}=a
  const L=11.931,R=a.u-1.367,w=R-L,x=.5*(L+R),z=v-14.185
  const cold=metal.satin(ice?0xb6c4c8:dry?0xb8aaa0:0xacbcb8)
  const zinc=metal.satin(ice?0x718a97:dry?0x878178:0x708584)
  const lead=metal.satin(ice?0x496274:dry?0x5e5b58:0x536564)
  const low=metal.carbon(ice?0x37424e:dry?0x454341:0x384e50)
  box(zinc,x,1.855,z-.285,w+.313,3.682,.797)
  box(cold,x,1.953,z+.11,w,2.587,.134,.039)
  const sun=x+(ice?-4.25:dry?5.139:.06)
  a.t.pipe(a.lining,[sun,2.381,z+.127],[sun,2.381,z+.197],.523,fine?36:16)
  for(let j=0;j<3;j++){
    const material=[zinc,lead,low][j]
    const catalogue=j===1?towers:precincts
    const scale=[.0073,.00287,.0046][j]
    const d=z+.221+.06*j
    let k=L+.107+j*.017
    for(let i=0;k<R-.196;i++){
      const [u,p,h]=catalogue[(i*5+j+(ice?2:dry?1:0))%catalogue.length]
      const width=2*u*scale,height=h*scale,H=.704+height+(j===0?.616:j===1?.268:.12)
      if(k+width>R-.122)break
      const q=k+width*.5,B=.715+.018*j
      box(material,q,(B+H)*.5,d-.08,width,H-B,.16)
      if(j===1){
        box(material,q+width*.07,H+.023,d-.096,width*.638,.082,.137)
        if(h>=460)box(lead,q-width*.073,H+.104,d-.101,.018,.233,.134)
      }
      if(fine)for(let e=1;e<=3;e++){
        const level=H-e*p*scale*.397
        if(level>B+.051)box((e+i)%5?cold:a.lining,q,level,d-.001,width*.565,.016,.021)
      }
      k+=width+.054+(j===1?.239:.029)
    }
  }
  box(low,x,.525,z+.139,w-.04,.958,.464)
  box(a.field,x,1.238,z+.397,w-.356,.102,.122)
  box(nickel,x,1.279,z+.442,w-.384,.032,.072)
  for(let j=0;j<17;j++){
    const k=x+(j-8)*(w-.625)/16
    box(low,k,1.009,z+.379,.082,.455,.084)
    if(fine)a.t.beam(lead,[k,1.042,z+.389],[k+.135,1.206,z+.39],.042)
  }
  if(fine)for(let j=0;j<5;j++){
    const k=L+4.821+j*.553
    box(a.lining,k,1.377,z+.39,.535,.167,.105,.025)
    box(lead,k,1.399,z+.444,.414,.064,.018)
  }
  box(a.trim,x,.811,z+.353,w-.192,.03,.064)
}
