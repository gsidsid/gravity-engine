import { type Yard, sides, rib, zinc, ink } from '../../urban/admiralty/works'
import { type V } from '../../vessel/geometry'
import { pad, slab, jamb, legend, beacon, weld, lamp, intake } from '../fabric/armour'
import { marine, trench, rescue, cold, nickel, sodium, chalk } from '../summits/section'

// Quick-disconnect foam cabinet with twin cylinder cradles, a hose reel
// and a weatherproof operating panel accessible from the clear aisle.
export function fireCabinet(d:Yard,x:number,y:number,z:number,s:number){
  const {t,box,fine,mid}=d
  const a=x-s*2.989,b=x+s*4.249,v=z+6.674
  pad(d,x,z,15.471,16.312,y,y+1.271,2.413,d.lip,.201)
  slab(d,[a,y+5.134,8.828,8.444,1.115],z-6.786,v,rescue,.454,nickel)
  const panel:[number,number,number,number,number]=[a,y+4.368,6.541,5.144,.883]
  slab(d,panel,v-.124,v+.119,trench)
  jamb(d,panel,v+.119,.916,.56,weld)
  box(cold,a,y+6.143,v+.384,4.528,.296,.657)
  legend(d,'FIRE',a,y+7.896,v+.027,5.294,1.783,chalk)
  t.pipe(zinc,[a,y+3.842,v],[a,y+3.842,v+1.263],1.639,mid?12:8)
  t.pipe(ink,[a,y+3.842,v+1.159],[a,y+3.842,v+1.512],1.214,mid?12:8)
  t.pipe(rescue,[a,y+3.842,v+1.379],[a,y+3.842,v+1.736],.647,8)
  for(const e of sides) {
    const c=z+3.721*e
    const r=mid?12:8
    t.pipe(d.service,[b,y+1.049,c],[b,y+7.191,c],2.454,r)
    t.pipe(d.lip,[b,y+6.64,c],[b,y+8.431,c],1.939,r,1.163)
    t.pipe(zinc,[b,y+8.272,c],[b,y+9.013,c],.481,8)
    box(rescue,b,y+9.094,c,2.362,.451,.967,.135)
    if(!mid)continue
    t.pipe(nickel,[b,y+4.132,c],[b,y+4.711,c],2.696,r)
    if(fine)for(const h of [2.427,5.824])t.pipe(ink,[b,y+h,c],[b,y+h+.413,c],2.512,r)
  }
  if(!mid)return
  const p=a-s*4.524
  box(ink,p,y+3.769,z,1.313,3.771,4.891,.246)
  box(d.hull,p-s*.604,y+3.67,z,.459,3.086,3.388,.127)
  box(d.glass,p-s*.837,y+3.86,z,.156,1.452,2.487)
  box(lamp,p-s*.89,y+2.771,z,.174,.189,2.162)
}

function locker(d:Yard,x:number,y:number,z:number,cool:boolean) {
  const {t,box,mid,fine}=d
  const stock=cool?chalk:marine
  const v=z+4.811
  slab(d,[x,y+3.088,13.667,6.176,.849],z-4.811,v,stock,.357,nickel)
  if(cool)intake(d,x,y+3.612,v,7.736,3.408,6)
  else {
    const p:[number,number,number,number,number]=[x,y+3.198,9.626,4.381,.521]
    slab(d,p,v-.106,v+.094,trench)
    jamb(d,p,v+.094,.491,.403,d.lip)
    box(nickel,x,y+3.08,v+.285,.317,3.739,.561)
  }
  for(const s of sides){
    const p=x+s*5.722
    box(rib,p,y+3.273,v+.164,1.128,5.141,.994,.181)
    box(cool?cold:sodium,p,y+4.219,v+.62,.771,.581,.376)
    if(!mid)continue
    for(const e of sides){
      const a=x+s*6.856,b=z+3.659*e
      box(d.lip,a,y+3.108,b,.53,5.511,.949,.169)
      if(fine)for(const h of [.93,5.199])
        t.pipe(zinc,[a-s*.169,y+h,b],[a+s*.612,y+h,b],.211,7)
    }
    box(ink,x+s*6.671,y+3.179,z,.658,3.542,6.066,.164)
    if(fine)for(let j=-2;j<=2;j++)box(weld,x+s*6.958,y+3.149,z+1.194*j,.33,3.249,.627)
  }
}

export function freight(d:Yard,x:number,y:number,z:number){
  const {box}=d
  pad(d,x,z,17.341,44.318,y,y+1.426,1.827,weld,.182)
  for(let j=0;j<3;j++){
    const v=z+12.926*(j-1)
    locker(d,x,y+1.283,v,j===2)
    if(j===0)locker(d,x+.241,y+7.375,v+.116,true)
    for(const s of sides) {
      const a=x+s*7.621
      box(marine,a,y+1.863,v,1.635,1.761,9.481,.326)
      box(rescue,a,y+2.331,v+4.729,1.066,.673,.314)
    }
  }
  for(const s of sides)
    box(cold,x+s*4.694,y+.773,z+22.079,4.262,.392,.364)
}

// Driverless push tractor. Stub axles run out through separate dark
// wheel housings. The service version carries a baffled de-icing tank
// and a stowed delivery boom instead of an insulated pallet.
export function tug(d:Yard,x:number,y:number,z:number,tender:boolean) {
  const {box,t,mid,fine}=d
  const stock=tender?rescue:marine
  const n=fine?16:mid?12:8
  const f=z+19.157
  pad(d,x,z-1.326,12.491,35.673,y+1.729,y+3.27,2.116,rib,.34)
  for(const s of sides) {
    const a=x+s*5.563
    for(const j of [-1,0,1]){
      const v=z+j*13.641+(j===0?1.16:0)
      t.pipe(ink,[a-s*1.12,y+1.827,v],[a+s*1.483,y+1.827,v],1.808,n)
      t.pipe(nickel,[a+s*1.398,y+1.827,v],[a+s*1.886,y+1.827,v],1.241,n)
      t.pipe(tender?marine:rescue,[a+s*1.82,y+1.827,v],[a+s*2.139,y+1.827,v],.664,n)
      box(stock,a+s*.186,y+3.942,v,3.686,.973,5.678,.365)
      if(!fine)continue
      for(let k=0;k<6;k++){
        const u=y+1.827+.918*Math.cos(k*Math.PI/3)
        const b=v+.918*Math.sin(k*Math.PI/3)
        t.pipe(rib,[a+s*1.811,u,b],[a+s*2.114,u,b],.132,6)
      }
    }
    box(d.lip,a,y+2.878,z+7.747,1.991,1.918,4.344,.284)
    box(ink,a+s*.979,y+2.761,z+7.747,.38,.999,3.667)
  }
  const center=y+4.773
  slab(d,[x,center,11.928,5.271,[.683,.683,1.863,1.863]],z+7.382,f,stock,.446,nickel)
  const p:[number,number,number,number,number]=[x,center+.749,8.362,2.496,.627]
  slab(d,p,f-.184,f+.118,d.glass)
  jamb(d,p,f+.118,.664,.374,d.service)
  box(ink,x,center-1.631,f+.269,10.214,1.461,1.236,.238)
  for(const s of sides)box(cold,x+s*3.468,center-1.416,f+.891,2.115,.438,.316)
  pad(d,x,z+11.781,5.781,4.712,y+7.296,y+7.919,.721,weld,.114)
  box(lamp,x,y+7.996,z+12.764,3.867,.282,1.77)
  if(tender){
    const u=y+6.339
    t.pipe(nickel,[x,u,z-16.914],[x,u,z+4.37],3.46,n)
    for(const k of [-1,0,1]) {
      const b=z-6.48+k*8.41
      t.pipe(marine,[x,u,b-.585],[x,u,b+.638],3.792,n)
      box(stock,x-4.013,y+4.991,b,2.777,4.362,1.411,.342)
    }
    t.pipe(d.service,[x-4.192,y+6.828,z-17.353],[x-4.192,y+6.828,z+5.638],1.136,n)
    t.pipe(rescue,[x-4.192,y+6.828,z+4.987],[x-4.192,y+6.828,z+6.863],1.294,n,.663)
    beacon(d,x+3.56,y+7.113,z+10.216,.394)
  } else {
    for(const s of sides){
      const a=x+s*3.641
      box(weld,a,y+3.568,z-6.142,1.89,1.628,20.627,.473)
      box(s===1?zinc:rescue,a,y+4.321,z-6.082,1.113,.469,19.149)
    }
    const a=z-7.536
    pad(d,x,a,10.37,14.747,y+4.148,y+6.121,2.296,d.lip,.318)
    box(d.hull,x,y+6.264,a,7.749,.568,11.471,.207)
  }
  if(!mid)return
  const a=x+3.462
  for(const s of sides){
    const q:V=[x+s*4.194,y+7.196,z+15.428]
    t.pipe(zinc,q,[q[0],y+8.151,q[2]],.167,7)
    t.pipe(cold,[q[0],y+7.991,q[2]],[q[0],y+8.331,q[2]],.217,7)
  }
  box(rib,a,y+7.401,z+11.56,.836,.152,1.619)
}
