import { type Axes,X,Y,Z } from '../../vessel/geometry'
import { casing,sides,seal,iron,charcoal,steel,zinc,cast,copper,caution } from '../crown/shop'
import { type Unit,sign,white } from './work'
import { fan,fins,flue } from '../crown/machine'
import { hatch } from '../crown/service'
import { reservoir,rail } from './reservoir'

const along:Axes=[Z,X,Y]

// Three independent backwash circuits. Water rises over a bump stop,
// enters the submerged return, then passes through a strainer. Each
// impeller has its own shaft, isolation gate and uncoupling sleeve.
function pumps(a:Unit) {
  const { block,near,lod,hot,cold,at,g }=a
  const y=2.164,z=11.313
  casing(a,-1.765,z,[[0,29.753,5.384,.655,iron],[.489,29.753,5.384,.655,zinc],
    [.783,29.165,4.796,.483,a.paint]],a.seam)
  if(!lod){
    block(a.seam,-1.617,y,z,28.327,.934,.861)
    for(const x of [-11.939,-2.562,8.226])block(a.paint,x,1.78,z,2.416,2.117,3.661)
    return
  }
  const n=near?16:10
  g.pipe(a.seam,at(-15.013,y,z),at(10.061,y,z),.478,n)
  for(const [i,x] of [-11.939,-2.562,8.226].entries()){
    const m=cold?copper:hot?a.paint:i===1?a.band:steel
    const r=i===2?.689:.543
    block(iron,x,1.262,z,2.623,1.014,3.575,.146)
    block(i%2?a.paint:cast,x,y,z,2.171,1.744,2.111,.237)
    const right=x+1.324
    g.pipe(zinc,at(right-.321,y,z),at(right+.527,y,z),.564,n)
    g.turn(m,at(x,y,z),[[.997,r],[1.468,r],[1.58,r*1.066],[1.837,r*1.066],[1.837,0]],n,along)
    g.turn(charcoal,at(x,y,z),[[1.823,r*.847],[1.967,r*.779],[1.967,0]],n,along)
    block(iron,x,3.238,z,1.753,.563,1.441,.128)
    block(a.band,x,3.429,z+.714,1.192,.244,.149)
    block(cold?a.insulator:a.paint,x,3.847,z,1.517,.731,1.287,.074)
    // Three lines enter the tank and treatment house at different levels.
    const h=3.049+i*.371
    a.tube(m,[[x,y,z-.471],[x,y,z-1.958],[x,h,z-1.958-h+y],[x,h,i===2?4.41:6.113]],
      .353,.441,near?14:8)
    const q=z-1.58
    g.pipe(iron,at(x,y,q-.149),at(x,y,q+.149),.463,n)
    if(!near)continue
    for(const k of [-1,1]){
      block(zinc,x+k*.535,3.862,z,.141,.787,1.417)
      const u=x+k*1.939
      g.pipe(caution,at(u-.136,y,z),at(u+.136,y,z),.627,12)
    }
    for(let k=0;k<4;k++)block(iron,x,3.612+.133*k,z+.646,.734,.042,.062)
    // Service panel below the removable pump cover.
    g.turn(steel,at(x,y,z),[[1.945,r*.538],[2.027,r*.531],[2.027,0]],14,along)
    g.turn(seal,at(x,y,z),[[2.016,r*.439],[2.074,r*.42],[2.074,0]],14,along)
    block(a.light,x-.017,y+.152,z+2.076,.164,.039,.038)
  }
  for(const x of [-7.914,2.451,4.983]){
    block(iron,x,1.423,z,.483,1.322,.842)
    block(zinc,x,1.745,z,.687,.299,1.173,.034)
    if(!near)continue
    block(a.band,x,2.451,z,.153,.718,1.052)
    block(iron,x,2.864,z,.377,.253,.211)
  }
  // The two dead ends take removable flush fittings. The gauge stalks
  // are visible from the curb above the valve spindles.
  for(const [u,s] of [[-15.016,-1],[10.066,1]]) {
    const axes:Axes=[[s,0,0],Y,[0,0,s]]
    const c=at(u,y,z)
    g.turn(iron,c,[[-.242,.476],[-.242,.673],[.119,.673],[.244,.548],[.244,0]],n,axes)
    g.turn(zinc,c,[[.231,.319],[.326,.262],[.326,0]],n,axes)
    block(a.seam,u,.984,z,.796,.977,1.038)
    block(steel,u,1.439,z,.697,.259,1.237)
    block(iron,u,3.012,z,.216,.898,.291)
    block(a.paint,u,3.483,z,1.341,.939,.642,.082)
    block(seal,u,3.493,z+.314,1.113,.717,.112)
    block(a.light,u+.09,3.653,z+.36,.633,.114,.053)
    if(near)for(let j=-2;j<=2;j++)block(j===1?a.band:zinc,u+j*.162,3.327,z+.371,.087,.15,.057)
  }
  if(near){
    rail(a,-6.81,.782,9.316,5.146,false)
    for(let i=0;i<7;i++) {
      const u=-14.451+3.823*i
      block(iron,u,.796,13.482,3.644,.072,.29)
      for(let j=0;j<7;j++)block(j===1?caution:cast,u+(j-3)*.479,.84,13.485,.169,.056,.267)
    }
  }
}

// Split pressure rack. A filter cartridge comes out vertically without
// striking a connection to the adjoining bank or the service wall.
function filters(a:Unit,x:number,z:number,y:number){
  const { turn,block,lod,cold,near,hot }=a
  const count=hot?2:cold?1:3,step=8.569/count
  const half=step*.379
  const n=near?20:lod?12:8
  for(let j=0;j<count;j++){
    const u=x+step*(j+.5-count*.5)
    const h=cold?2.943:hot?3.719:j%2?3.623:2.816
    if(cold){
      casing(a,u,z,[[y,8.617,5.496,.835,iron],[y+2.013,8.617,5.496,.835,
        a.insulator],[y+2.562,7.519,4.398,.514,zinc]],a.paint)
      if(lod)hatch(a,u,z,y+2.562,6.673,3.741,a.band,.519)
      continue
    }
    turn(iron,u,y,z,[[0,half*.973],[.447,half*.973],[.724,half*.818]],n)
    turn(a.paint,u,y,z,[[.724,half*.818],[h-.339,half*.818],[h,half*.524],[h,0]],n)
    if(!lod)continue
    for(const k of [.379,.81]){
      turn(a.seam,u,y,z,[[k*h,half*.807],[k*h,half*.9],[k*h+.136,half*.9],[k*h+.136,half*.807]],n)
    }
    block(a.band,u,y+h*.564,z+half*.794,half*.772,.546,.172)
    if(!near)continue
    block(white,u,y+h*.631,z+half*.793+.076,half*.365,.072,.061)
    turn(zinc,u,y,z,[[h-.013,.249],[h+.203,.249],[h+.203,0]],12)
    a.tube(copper,[[u,y+.947,z],[u,y+.947,z-1.384],[u,y+.447,z-1.884],[u,y-.218,z-1.884]],.139,.219)
  }
}

function plant(a:Unit) {
  const { block,near,hot,cold,lod }=a
  const x=10.419,z=-3.871,l=10.936,d=18.611,y=hot?6.741:cold?8.167:7.315
  const front=z+d*.5
  casing(a,x,z,[[0,l-.538,d-.538,.962,iron],[.438,l,d,1.121,a.paint],
    [y-2.756,l,d,1.121,a.seam],[y-2.476,l,d,1.121,a.pane],[y-.593,l,d,1.121,a.seam],
    [y-.218,l+.694,d+.694,1.324,zinc],[y,l+.258,d+.258,1.196,a.paint]],cast)
  filters(a,x,z-4.883,y)
  if(!lod)return
  const q=z+3.262
  if(hot){
    flue(a,x-1.936,y,q,1.984,3.773,cast)
    flue(a,x+2.081,y,q+1.875,1.473,2.465,a.seam)
  }else if(cold){
    casing(a,x,q,[[y,8.677,9.816,1.311,a.seam],[y+1.493,8.677,9.816,1.311,
      a.insulator],[y+2.345,6.973,8.112,.812,cast]],zinc)
    fins(a,x, y+.836,q+4.908,5.864,1.036,1,cast,5)
    hatch(a,x,q,y+2.345,5.926,7.216,a.insulator,.419)
  } else {
    fan(a,x,y,q+.996,3.822,1.726,11)
  }
  for(const s of sides){
    const u=x+l*.5*s
    block(iron,u,2.851,z,.213,3.428,14.891)
    for(let j=0;j<4;j++){
      const z0=z+(j-1.5)*3.66
      block(a.seam,u+s*.105,2.818,z0,.161,3.171,3.471)
      if(!near)continue
      for(let i=0;i<7;i++)block(i===0?a.band:a.paint,u+s*.176,1.708+i*.37,z0,.127,.156,3.294)
    }
    // The side rails turn down into the outer pair of wall cassettes.
    const X=x+s*4.851
    rail(a,X,y,z,14.137,true)
    block(a.band,x+s*3.283,y-1.534,front,.154,2.122,.397)
  }
  sign(a,'WATER',x,y-1.571,front+.129,6.43,1.377,a.seam)
  block(iron,x+2.477,2.06,front,2.334,3.481,.256,.074)
  block(a.paint,x+2.473,2.046,front+.141,2.066,3.241,.112)
  block(white,x+2.497,3.45,front+.199,1.443,.096,.066)
  if(!near)return
  for(const j of [-1,0,1]){
    const u=x+2.47+.525*j
    block(a.seam,u,2.351,front+.227,.458,1.317,.122)
    block(j===-1?a.light:seal,u,2.57,front+.289,.321,.167,.037)
  }
  for(const k of [-1,1]){
    const X=x+k*4.223
    a.g.pipe(steel,a.at(X,1.819,front+.048),a.at(X,y-.208,front+.048),.094,12)
  }
  for(const k of [-3,-2,-1,0,1,2,3]){
    const v=z+2.102*k
    for(const s of sides)block(zinc,x+s*(l*.5-.064),y-1.587,v,.192,1.883,.113)
  }
}

export function water(a:Unit){
  reservoir(a)
  plant(a)
  pumps(a)
}
