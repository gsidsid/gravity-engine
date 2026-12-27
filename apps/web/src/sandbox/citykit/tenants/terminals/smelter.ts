import { type Station, type Point, tile, metal, plate, rect, rail,
  marking, pocket, beacon, guard, sides } from './sill'
import { worksFloor, separator, shutters } from './casting'

const oxide=metal.grit(0x744638)
const iron=metal.carbon(0x3a3a39)
const firebrick=metal.grit(0x665448)
const heat=metal.optic(0xe89756)
const oil=metal.turned(0x705648)
const copper=metal.turned(0xa97554)
const coal=metal.elastic(0x201f20)

// Settling tower. Air can escape through the top: the concentric lips
// wrap around a dark open throat instead of terminating in a flat cap.
function throat(d:Station,x:number,z:number,r:number,y:number,h:number){
  const {top,mid,fine,leg,dark,edge,steel,stripe}=d
  const mouth=(w:number)=>rect(x-w,x+w,-z-w,-z+w,w*.46)
  plate(top,mouth(r+1.993),y-.267,y+4.256,leg,dark,.886,steel)
  const shell=mouth(r),inside=mouth(r-2.926)
  const lip=mouth(r+1.057)
  const ring=(a:Point[],b:Point[],start:number,end:number,hot:boolean)=>{
    const A=top.points(a,start),B=top.points(b,end)
    const apex=top.at(x,-z,(start+end)*.5)
    for(let i=0;i<8;i++){
      const j=(i+1)%8
      const outward=start===end?0:end>start?1:-1
      const u=(A[i][0]+A[j][0])*.5-apex[0],v=(A[i][2]+A[j][2])*.5-apex[2]
      d.t.face([A[i],A[j],B[j],B[i]],hot?i%2?leg:steel:
        outward===-1?coal:i%2?dark:iron,[u*outward,start===end?1:0,v*outward])
    }
  }
  ring(shell,shell,y+4.173,h-3.172,false)
  ring(shell,lip,h-3.172,h-2.115,true)
  ring(lip,lip,h-2.115,h,true)
  ring(lip,inside,h,h,true)
  ring(inside,inside,h,y+4.192,false)
  if(!mid)return
  for(const s of sides){
    const q=-z+s*r
    for(const k of sides){
      const u=x+k*r*.436
      rail(top,[[u,q-.839],[u,q+.821]],1.774,y+3.951,h-1.928,leg,steel)
      if(fine)rail(top,[[u,q-1.068],[u,q+1.014]],.972,y+4.318,h-4.683,edge,dark)
    }
  }
  for(let i=0;i<8;i++){
    const j=(i+1)%8
    const a=shell[i],b=shell[j]
    const at=(p:number):Point=>[a[0]+(b[0]-a[0])*p,a[1]+(b[1]-a[1])*p]
    rail(top,[at(.026),at(.974)],1.116,h-6.043,h-4.611,i%2?dark:stripe,leg,steel)
  }
}

// Four water-cooled flutes take the waste heat out of the furnace.
// Octagonal clamping bands, an inspection bridge and dusty replaceable
// wear panels sit inside the pier returns rather than on the corners.
function bank(d:Station,x:number,w:number,y:number,h:number,z:number,back:number,stack:number,draft=false){
  const {front:f,top,back:reverse,t,mid,fine,seal,leg,steel,edge,dark,stripe}=d
  const l=x-w,r=x+w
  const profile:Point[]=[[l,y-.185],[r,y-.185],[r,h-5.777],[r-5.777,h],[l+13.768,h],[l,h-13.768]]
  plate(f,profile,back,z,firebrick,iron,1.319,steel,dark)
  const tongue=rect(l+5.13,r-5.13,y+4.068,h-10.472,5.612)
  plate(f,tongue,z-.168,z+2.815,coal,leg,.917,oil)
  for(const s of sides){
    const q=x+s*(w-5.987)
    const limit=h-(s===1?5.413:11.315)
    plate(f,rect(q-4.872,q+4.872,y-.127,limit,3.174),z-.162,z+16.873,
      s===1?oxide:leg,dark,1.044,steel,iron)
    rail(f,[[q,y+3.184],[q,limit-4.613]],2.328,z+16.768,z+17.463,s===1?steel:seal,coal)
  }
  const pitch=(2*w-29.181)/4
  const radius=Math.min(4.189,pitch*.373)
  if(draft)separator(d,x,y,h,z)
  else for(let j=0;j<4;j++){
    const q=x+(j-1.5)*pitch
    const low=y+5.618,upper=h-9.48
    const coat=j===1?oil:j%2?steel:leg
    const v=z+8.613
    t.pipe(coat,[q,low,v],[q,upper,v],radius,mid?12:8)
    for(const u of [low+1.827,upper-1.676]){
      const a=q-radius-1.167,b=q+radius+1.167
      plate(f,rect(a,b,u-2.641,u+2.641,1.067),z+2.641,v+radius+.62,iron,leg,.483,steel)
      rail(f,[[a+1.163,u],[b-1.236,u]],.608,v+radius+.513,v+radius+.826,j===1?heat:stripe,dark)
    }
    if(!mid)continue
    for(let k=0;k<3;k++){
      const v0=low+6.438+(upper-low-12.863)*k/2
      t.pipe(k===1?copper:iron,[q,v0-.619,v],[q,v0+.617,v],radius+.513,fine?14:9)
    }
    if(!fine)continue
    for(const s of sides){
      const u=q+s*radius*.547
      t.pipe(copper,[u,low+2.979,v+radius*.867],[u,upper-2.873,v+radius*.867],.26,8)
    }
  }
  const ledge=y+6.324
  rail(f,[[l+7.274,ledge],[r-7.331,ledge]],2.167,z+10.813,z+17.714,leg,iron,seal)
  if(mid)guard(d,f,l+9.131,r-9.142,ledge+1.084,z+16.317)
  pocket(d,reverse,-r+7.171,-l+7.124,y+5.777,h-17.133,-back,tile.vent,2.626,mid?5:2)
  const clear=x+3.151,v=(back+z)*.5
  if(stack){
    const depth=z-back
    if(draft) {
      throat(d,x-17.713,v-depth*.184,11.608,h,h+stack)
      throat(d,x+14.963,v-depth*.184,13.121,h,h+21.064)
    } else throat(d,clear,v-depth*.184,Math.min(16.491,w*.398),h,h+stack)
    pocket(d,top,l+16.081,r-8.359,-z+8.284,-v+3.798,h,tile.grating,2.884,mid?5:2)
    beacon(d,r-11.061,back+10.31,h,h+5.416,true)
  }else{
    pocket(d,top,l+15.18,r-8.63,-z+7.13,-back-6.48,h,tile.vent,4.734,mid?6:2)
  }
  if(!fine)return
  for(const s of sides){
    const q=x+s*(w-5.989)
    for(let i=0;i<6;i++){
      const h0=y+5.11+i*(h-y-19.34)/6
      rail(f,[[q-2.111,h0],[q+2.111,h0]],.289,z+17.158,z+17.703,edge,iron)
    }
  }
}


// A hanging transfer bucket. Its reeving runs from a captured carriage
// to both sides of the trunnion beam. The lower ore outlet faces the
// landing cradle, with a visible vertical gap below the bucket.
function skip(d:Station,x:number,z:number,y:number,beam:number){
  const {front:f,top,mid,fine,seal,steel,dark,edge,stripe,t}=d
  const h=y+31.828
  const bucket:Point[]=[[x-10.152,y],[x+10.152,y],[x+26.436,y+16.284],
    [x+26.436,h],[x-26.436,h],[x-26.436,y+16.284]]
  plate(f,bucket,z-18.671,z+18.671,oxide,firebrick,1.378,oil,dark)
  const path:Point[]=[[x-26.821,h-2.316],[x+26.821,h-2.316]]
  rail(f,path,3.217,z-19.642,z+19.642,stripe,steel,iron)
  plate(f,rect(x-9.249,x+9.249,y-4.836,y+.931,1.667),z-12.78,z+12.872,dark,iron,.56,steel,seal)
  for(const s of sides){
    const q=x+s*21.893
    for(const e of sides){
      const v=z+13.263*e
      t.pipe(iron,[q,h-.93,v],[q,beam+1.077,v],.787,fine?12:6)
      const p=rect(q-1.185,q+1.185,-v-1.633,-v+1.633,.681)
      plate(top,p,h-.138,h+3.076,dark,steel,.182)
    }
    const side:Point[]=[[x+s*6.831,y+1.734],[x+s*23.416,y+18.319],[x+s*23.416,h-3.741]]
    rail(f,side,2.114,z+18.483,z+20.271,s<0?oil:firebrick,iron)
    if(mid)rail(f,side,.331,z+20.271,z+20.412,edge,seal)
  }
  plate(f,rect(x-34.319,x+34.319,beam-4.891,beam+2.482,2.281),
    z-19.885,z+19.197,firebrick,iron,.629,steel,dark)
  if(!mid)return
  pocket(d,f,x-16.127,x+16.127,y+14.513,h-5.937,z+18.671,tile.rib,1.807,4)
  marking(d,x,beam-1.184,z+19.197,25.185,5.816,'ORE')
  if(!fine)return
  for(let j=0;j<6;j++){
    const a=x+(j-2.5)*5.471
    rail(f,[[a,y+4.184],[a,y+12.198]],.783,z+17.813,z+19.497,iron,seal)
  }
}
// Overhead transfer line. The enclosed return leg is set behind the
// free standing girders. Keep the load and the two runway rails visible
// through the 266 m open frame even at the long range drawing.
function exchange(d:Station){
  const {front:f,top,back,steel,dark,leg,stripe,edge,mid,fine,t}=d
  const y=39.62,beam=104.51,l=-148.306,r=112.023
  const rear=rect(l-8.143,r+8.148,y-.148,89.621,8.431)
  plate(f,rear,-122.87,-68.325,iron,firebrick,1.179,steel,dark)
  for(let j=-1;j<=1;j++){
    const x=-18.13+79.716*j
    pocket(d,f,x-36.931,x+36.931,y+4.743,81.54,-68.325,j?tile.shutter:tile.vent,3.227,mid?6:1)
    pocket(d,back,x-35.116,x+35.116,y+9.243,81.18,122.87,j?tile.vent:tile.ribbon,3.34,mid?6:2)
    if(mid)for(const s of sides){
      const q=x+37.839*s
      rail(f,[[q,y+7.341],[q,80.377]],1.33,-68.427,-64.614,heat,iron)
    }
  }
  for(const x of [l,r]){
    const sign=x===l?1:-1
    for(const z of [-48.51,38.741]){
      const q=rect(x-12.671,x+12.671,-z-21.114,-z+21.114,5.317)
      plate(top,q,y-.228,beam+1.522,leg,iron,1.447,oil)
      const web:Point[]=[[x,z>0?y+4.751:y+6.751],[x,beam-22.75],[x+sign*23.27,beam+.52]]
      rail(f,web,8.194,z-12.733,z+22.178,oxide,dark,iron)
      rail(f,web,2.814,z+22.178,z+23.447,steel,iron)
      if(!mid)continue
      rail(f,web,.558,z+23.447,z+23.854,stripe,iron)
      for(const s of sides){
        const a=x+s*8.636
        t.pipe(steel,[a,y-.089,z+21.267],[a,beam+.147,z+21.267],1.437,fine?12:7)
        if(fine)for(let i=1;i<=5;i++){
          const q=y+i*(beam-y)/6
          t.pipe(dark,[a,q-1.284,z+21.267],[a,q+.854,z+21.267],1.928,12)
        }
      }
    }
  }
  for(const z of [26.227,53.164,-47.11]){
    const s=rect(l-14.021,r+14.011,beam,beam+19.843,5.519)
    plate(f,s,z-9.017,z+9.037,leg,iron,1.127,steel,coal)
    rail(f,[[l-8.416,beam+3.141],[r+8.324,beam+3.141]],
      2.128,z+8.87,z+10.427,oil,iron)
    if(!mid)continue
    pocket(d,f,l-1.536,r+1.536,beam+5.915,beam+17.092,z+9.037,tile.vent,1.862,fine?21:9)
    if(z>50)guard(d,f,l+5.713,r-5.716,beam+19.843,z+5.048)
  }
  for(const s of sides){
    const x=s<0?l:r
    const h=beam+19.843
    const cap=rect(x-7.43,x+7.43,-61.349,54.81,4.452)
    plate(top,cap,h-.127,h+6.517,oxide,leg,1.226,steel,dark)
    beacon(d,x,51.774,h+6.517,h+9.211,true)
  }
  for(const z of [-8.34,98.813]){
    plate(top,rect(l+21.32,r-20.461,-z-5.318,-z+5.318,2.892),y-.235,y+1.821,dark,steel,.771,leg)
    for(const s of sides)
      rail(top,[[l+25.972,-z+3.187*s],[r-24.318,-z+3.187*s]],.815,y+1.687,y+2.498,edge,iron)
  }
  // Carriage legs are directly below the rail centres.
  skip(d,-47.212,39.696,55.824,beam)
  worksFloor(d,y,beam)
  const q=rect(-84.56,-10.345,-61.328,-18.311,7.153)
  plate(top,q,y-.341,y+5.363,iron,oxide,.974,oil)
  pocket(d,top,-80.53,-14.321,-57.46,-22.444,y+5.363,tile.grating,2.871,mid?5:1)
  plate(f,rect(6.811,97.113,beam+4.813,beam+15.932,1.758),
    62.083,64.514,iron,dark,.273,steel)
  marking(d,51.911,beam+10.361,64.514,89.116,10.376,'EXCHANGE')
  // The inboard housing near the flight apron is a heat recovery bank.
  bank(d,-222.109,45.719,y,88.648,56.624,-119.213,18.871)
  bank(d,206.332,59.226,y,82.619,45.813,-116.652,25.66)
  marking(d,-138.103,11.24,123,51.81,5.719,'INTAKE')
}

// The west apron is served from three separate settling towers. Hot
// blast returns are hung from the two crossover bridges between them.
// The filter house on the approach side is kept deliberately lower.
function foundry(d:Station){
  const {top,front:f,back,seal,steel,dark,stripe,mid,fine,leg,t}=d
  const y=34
  bank(d,-231,45.961,y,73.263,29.339,-139.416,24.771)
  bank(d,-120,52.43,y,85.662,31.754,-145.378,32.944,true)
  bank(d,-12,43.277,y,78.823,24.753,-139.616,14.278)
  for(const [l,r] of [[-188.719,-169.639],[-70.618,-52.128],[28.412,64.872]]){
    const p=rect(l,r,28.324,84.517,3.425)
    plate(top,p,58.51,69.817,leg,steel,1.108,dark,iron)
    for(let i=0;i<3;i++){
      const z=-39.449-i*15.388
      t.pipe(i===1?steel:oil,[l,54.787,z],[r,54.787,z],2.342,mid?10:7)
      if(mid)t.pipe(iron,[l+1.87,54.787,z],[l+4.814,54.787,z],2.796,10)
    }
    if(mid)guard(d,f,l+.413,r-.517,69.817,-31.187)
  }
  const face=17.632
  const carrier:Point[]=[[56.314,y-.162],[274.415,y-.162],[274.415,58.451],
    [258.322,74.544],[67.326,74.544],[56.314,63.532]]
  plate(f,carrier,-141.149,face,leg,firebrick,1.19,steel,dark)
  pocket(d,back,-248.996,-75.294,y+4.131,68.337,141.149,tile.vent,2.211,mid?8:1)
  // Filter house lights pick out a glazed control capsule high above
  // the siding. The two support ends are separate from the clear throat.
  for(const x of [73.118,249.334]){
    const part=rect(x-10.174,x+10.174,y-.231,69.328,3.617)
    plate(f,part,face-.172,48.669,oxide,iron,.926,steel,dark)
    for(const s of sides){
      const u=x+4.761*s
      rail(f,[[u,39.86],[u,63.923]],2.024,48.513,49.166,iron,leg)
      rail(f,[[u,41.433],[u,61.281]],.617,49.061,49.517,heat,seal)
    }
  }
  const ledge=rect(65.143,257.683,65.189,77.758,4.446)
  plate(f,ledge,13.175,46.217,iron,leg,1.153,steel,seal)
  marking(d,157.643,71.479,46.217,101.183,9.671,'FREIGHT')
  const lip=rect(82.731,239.313,37.331,42.473,1.86)
  plate(f,lip,face-.196,46.751,steel,iron,.527,oil,dark)
  pocket(d,f,83.913,238.371,43.741,63.788,face,tile.ribbon,9.082,mid?11:3)
  if(mid){
    guard(d,f,87.872,234.917,42.473,43.993)
    for(let j=0;j<9;j++){
      const x=92.421+j*17.211
      rail(f,[[x,42.323],[x,65.347]],1.661,39.451,41.711,leg,dark,seal)
      rail(f,[[x,59.263],[x,63.247]],.548,41.681,42.129,stripe,iron)
      if(fine)for(const h of [47.914,54.166])
        rail(f,[[x-1.69,h],[x+1.698,h]],.639,41.519,42.78,steel,seal)
    }
  }
  for(const x of [108.14,201.347]) {
    const q=rect(x-37.35,x+37.35,8.24,120.673,6.643)
    plate(top,q,74.278,80.694,leg,firebrick,1.284,steel)
    pocket(d,top,x-29.332,x+29.332,15.618,112.57,80.694,tile.grating,3.816,mid?4:1)
    if(fine)for(const i of sides)
      rail(top,[[x+33.172*i,17.132],[x+33.172*i,110.072]],.772,80.422,81.312,oil,dark)
  }
}

export function smelter(d:Station,east:boolean){
  shutters(d,east)
  if(east)exchange(d)
  else foundry(d)
}
