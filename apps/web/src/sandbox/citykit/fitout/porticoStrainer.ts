import type { Coating } from '../../vessel/geometry'
import { seal,steel,iron,green } from './supportsKit'
import { bite,bronze,cold,cut,level,pin,rose,sill,tar,wet,zinc,type Bed } from './porticoKit'

// A removable grille. The lowest point is still above the foundation,
// with a dark narrow slot and light on just the upturned lip. The bars
// return into their rails at both ends, even on the skew bronze casts.
function basket(p:Bed,l:number,r:number,a:number,d:number){
  const {ice,dry,quad,tile}=p
  const rim=ice?sill:dry?cut:bronze
  tile(rim,l,r,a,a+.024)
  tile(rim,l,r,d-.024,d)
  const low=a+.024,hi=d-.024
  const dx=ice?0:dry?-.042:.082
  // The rain grille crosses 82 mm in just 148 mm. Allow an extra
  // 2 mm run on the upslope so the true crossfall at right angles
  // to the bars stays shallower than 31 degrees on that sharp skew.
  const land=ice||dry?.039:.041
  const run=r-l-Math.abs(dx)-.112
  const tooth=ice?.071:dry?.087:.096
  const n=Math.round(run/tooth),w=run/n
  const emit=(m:Coating,x:number,u:number,h=level,k=level)=>
    quad(m,[[x,h,low],[u,k,low],[u+dx,k,hi],[x+dx,h,hi]])
  const start=l+.056+Math.max(0,-dx)
  quad(rim,[[l,level,low],[start,level,low],[start+dx,level,hi],[l,level,hi]])
  for(let i=0;i<n;i++){
    const x=start+w*i
    const y=level-.0057
    emit(ice?cold:wet,x,x+.013,level,y)
    emit(bite,x+.013,x+.03,y,y)
    emit(i%5===2?pin:sill,x+.03,x+land,y,level)
    emit(i===1&&dry?rose:rim,x+land,x+w)
  }
  const end=start+run
  quad(rim,[[end,level,low],[r,level,low],[r,level,hi],[end+dx,level,hi]])
  // Inside the bearing rails, turned to meet both higher lands.
  for(const s of [-1,1]){
    const z=s<0?low:hi
    for(let i=0;i<n;i++){
      const x=start+w*i+(s>0?dx:0)
      p.t.face([[x,level,z],[x+.013,level-.0057,z],[x+.03,level-.0057,z],[x+land,level,z]],
        tar,[0,0,-s])
    }
  }
}

// Doubled tongues turn one side of the grille out of a hinge. The dark
// field inside the operator's socket keeps the keeper distinct from the
// polished rim. All surfaces are flush at the kerb.
function key(p:Bed,l:number,r:number,a:number,d:number,hand:number){
  const {ice,dry,tile}=p
  const panel=dry?rose:ice?cold:green
  const u=l+.027,v=r-.027
  tile(cut,l,u,a,d)
  tile(cut,v,r,a,d)
  const t=(a+d)*.5+hand*.022
  tile(panel,u,v,a,t-.041)
  tile(bite,u,v,t-.041,t+.041)
  tile(steel,u,v,t+.041,t+.065)
  tile(panel,u,v,t+.065,d)
}

// Narrow anti-icing loop, intercepted storm drain or heavy silt trench
// along the public edge. The crosswalk is a solid bridge over the slot.
export function strainer(p:Bed,a:number,d:number,half:number){
  const {ice,dry,tile,aisle,end,fine}=p
  const x=aisle.x,w=end.x
  const rail=ice?zinc:dry?cut:bronze
  tile(tar,-half,half,a,a+.024)
  tile(rail,-half,half,a+.024,a+.051)
  tile(rail,-half,half,d-.041,d-.022)
  tile(bite,-half,half,d-.022,d)
  const lo=a+.051,hi=d-.041
  const run=(l:number,r:number,seed:number)=>{
    const n=Math.max(1,Math.ceil((r-l)/(fine?(dry?2.009:2.829):8.026)))
    const pitch=(r-l)/n
    for(let j=0;j<n;j++){
      const u=l+j*pitch,v=u+pitch-.019
      const index=(seed+j)%7
      const active=index===3&&fine
      const paint=ice?(index===4?cold:iron):dry?(index===6?rose:tar):wet
      tile(paint,u,v,lo,lo+.043)
      tile(active?tar:bite,u,v,lo+.043,lo+.062)
      tile(paint,u,v,lo+.062,hi)
      tile(active?zinc:seal,v,v+.019,lo,hi)
    }
  }
  // Two collector runs and the two corner discharges. Keep their
  // strainers just to the approach side of each vertical return.
  let start=-half
  for(const [seat,hand] of [[-w,1],[-x,-1],[x,1],[w,-1]]){
    const off=seat+hand*(ice?.491:dry?.217:.308)
    const gap=ice?.515:dry?.843:.663
    const l=off-gap,r=off+gap
    if(start<0&&l>0){
      run(start,-3.516,2)
      const m=ice?cold:dry?cut:green
      for(const s of [-1,1]){
        const x=s<0?-3.516:0
        tile(rail,x,x+.071,lo,hi)
        tile(m,x+.071,x+3.446,lo,hi)
        tile(sill,x+3.446,x+3.516,lo,hi)
      }
      run(3.516,l,3)
    }else run(start,l,hand+3)
    if(!fine)tile(cut,l,r,lo,hi)
    else{
      key(p,l,l+.136,lo,hi,hand)
      basket(p,l+.136,r-.136,lo,hi)
      key(p,r-.136,r,lo,hi,-hand)
    }
    start=r
  }
  run(start,half,4)
}
