import { type Axes, type V, X, Y, Z } from '../../vessel/geometry'
import { type Yard, back, sides, ink, rib, zinc } from '../../urban/admiralty/works'
import { cast, weld } from '../fabric/armour'
import { basalt, marine, nickel, rescue, trench } from '../summits/section'

// Inside the surveyed caisson. At maximum depth there is 16.59 m of
// service space on the inland side and 4.886 m on the eastern/western
// returns. The top course seats the carved cliff, including its heel
// at z=-1758.966. Keep the receiving tracks flush at z=-832 throughout.
const rear:Axes=[back,Y,X]
const wall=-1759.41
const edges=4.886
const belt=-235.205
type Station=[y:number,halfDepth:number,halfWidth:number,clip:number,z:number]
const lowering=(y:number,z:number,inset=0):Station=>
  [y,(-832-z)*.5,844-inset,11,(z-832)*.5]
const ledges=[
  lowering(-292,-1770.17),lowering(-283.48,-1775.53),
  lowering(-278.6,-1775.53),lowering(-262.48,wall,edges),
  lowering(-207.93,wall,edges),lowering(-192.26,-1775.08),
  lowering(-186.23,-1775.08),lowering(-174,-1762.85),
]

// Grouted paired tendons bear on an inclined thrust plate. The
// sacrificial covers can be removed individually between the ribs.
function anchor(d:Yard,x:number,span:number,exposed:boolean){
  const {box,mid,t,fine}=d
  const p:V=[x,belt,wall],w=span*.5
  t.loft(d.spine,[[-1.75,29.18,w,3.571],[7.433,29.18,w,3.571],
    [12.137,24.476,w-1.914,2.048]],p,rear)
  t.loft(trench,[[11.816,21.174,w-3.02,1.811],[12.816,21.174,w-3.02,1.811]],p,rear)
  for(const s of sides){
    const y=belt+s*13.407
    box(exposed?marine:cast,x,y,wall-12.97,span-8.47,12.414,1.337,.625)
    if(!mid)continue
    for(const k of sides){
      const a=x+k*(w-7.184)
      t.pipe(weld,[a,y,wall-13.39],[a,y,wall-14.34],2.194,10,1.88)
      t.pipe(ink,[a,y,wall-14.21],[a,y,wall-14.63],1.487,10)
      if(fine)t.pipe(nickel,[a,y,wall-14.55],[a,y,wall-15.269],1.035,6)
    }
  }
  box(exposed?rescue:rib,x,belt,wall-12.941,span-8.126,1.811,.512)
}

// Pitched hoods exhaust above the heated gutter. Each vane is seated in
// a dark, recessed backplate. Leave the mouths open between the lips.
function vent(d:Yard,x:number,w:number,panels:number,high:boolean){
  const {box,t,mid,fine}=d
  const height=high?37.817:28.216,y=high?-232.44:-237.337
  const origin:V=[x,y,wall]
  t.loft(marine,[[-.577,height*.5+2.811,w*.5,4.712],
    [6.832,height*.5+2.811,w*.5,4.712],[8.633,height*.5+1.01,w*.5-1.801,3.219]],origin,rear)
  const pitch=(w-6.871)/panels
  for(let i=0;i<panels;i++){
    const a=x+pitch*(i-(panels-1)/2)
    const h=height*.5-1.644
    t.loft(ink,[[8.324,h,pitch*.5-1.764,2.715],
      [9.078,h,pitch*.5-1.764,2.715]],[a,y,wall],rear)
    const n=high?6:4
    for(let j=0;j<n;j++){
      const b=y+(j-(n-1)/2)*(height-7.717)/n
      t.loft(j===0?nickel:basalt,[
        [8.874,1.569,pitch*.5-3.682,.51,.566],
        [11.479,.648,pitch*.5-3.682,.315,-.507]
      ],[a,b,wall],rear)
    }
    if(mid){
      const side=i%2?1:-1
      box(weld,a+side*pitch*.297,y,wall-11.629,.777,height-8.37,1.173,.158)
      if(fine)for(const s of sides){
        const u=a+s*(pitch*.5-2.746)
        box(zinc,u,y,wall-9.264,.623,height-11.312,.741,.145)
      }
    }
  }
  box(d.lip,x,y+height*.5+2.609,wall-6.972,w-11.189,2.984,10.192,.737)
  if(mid)for(const s of sides){
    box(d.light,x+s*w*.302,y+height*.5+1.126,wall-10.89,8.287,.564,.817)
  }
}

// A single pressure shell between the two buried sockets. Sweep both
// returns on a 9.6 m centreline radius. The only end caps are behind
// the lower wall, including the chamfer beside the outermost sockets.
function returnPipe({t,mid,fine}:Yard,l:number,r:number,y:number,z:number){
  const n=fine?20:mid?16:12,steps=fine?8:mid?5:3,bend=9.6
  const left=l+1.91,right=r-1.91
  const circle=Array.from({length:n},(_,i)=>{
    const a=2*Math.PI*i/n
    return [Math.cos(a),Math.sin(a)]
  })
  const section=(x:number,a:number,seat=false)=>{
    const s=Math.sin(a),c=-Math.cos(a)
    return circle.map(([u,v])=>{
      const radius=bend+5.433*u
      const p:V=[x+radius*s,y+5.433*v,seat?-1721.89:z+bend+radius*c]
      const normal:V=[s*u,v,c*u]
      return {p,normal}
    })
  }
  const turn=Math.PI*.5
  const path=[section(left,-turn,true)]
  for(let i=-steps;i<=0;i++)path.push(section(left,turn*i/steps))
  for(let i=0;i<=steps;i++)path.push(section(right,turn*i/steps))
  path.push(section(right,turn,true))
  for(const end of [path[0],path.at(-1)!])t.face(end.map(v=>v.p),cast,Z)
  for(let j=1;j<path.length;j++)for(let i=0;i<n;i++){
    const k=(i+1)%n
    const patch=[path[j-1][i],path[j-1][k],path[j][k],path[j][i]]
    t.face(patch.map(v=>v.p),cast,patch[0].normal,patch.map(v=>v.normal))
  }
  for(const x of [left-bend,right+bend]){
    t.pipe(rib,[x,y,-1736.63],[x,y,-1725.77],7.613,n)
    if(mid)t.pipe(nickel,[x,y,-1738.19],[x,y,-1736.11],6.552,n)
  }
}

// Flanged isolation gate with an overhead actuator. The ochre lock
// dog on the inspection side remains legible from the service road.
function lockValve({t,box,fine,mid,feature}:Yard,x:number,y:number,z:number){
  const n=fine?20:mid?16:12
  box(marine,x,y,z-.614,11.719,15.844,13.244,2.019)
  for(const s of sides){
    t.pipe(weld,[x+s*5.514,y,z],[x+s*7.573,y,z],7.139,n)
    if(mid)t.pipe(zinc,[x+s*7.369,y,z],[x+s*8.283,y,z],6.233,n)
  }
  t.pipe(rib,[x,y+7.411,z],[x,y+11.731,z],3.118,n,2.16)
  box(weld,x+1.32,y+11.734,z,8.021,3.982,5.714,.823)
  t.pipe(ink,[x,y,z-6.927],[x,y,z-9.438],5.011,n,4.583)
  t.beam(feature,[x-2.136,y-2.136,z-9.849],[x+2.136,y+2.136,z-9.849],1.782,1.673,.317)
  if(!mid)return
  t.pipe(zinc,[x,y,z-10.216],[x,y,z-11.124],1.13,6)
  box(rescue,x+4.389,y+11.814,z-2.962,1.113,2.197,.672,.21)
  if(fine)for(const s of sides)for(const k of sides){
    const a=x+4.415*s,b=y+5.436*k
    t.pipe(nickel,[a,b,z-6.926],[a,b,z-7.94],.529,6)
  }
}

// Sleeves pass through the restrained pipe at each support. Set the
// lock in a free bay between shoes, clear of the elbows at either end.
function drain(d:Yard,l:number,r:number,axis:number,count:number) {
  const {t,box,mid,fine}=d
  const z=-1749.68,pitch=(r-l-13.766)/(count-1)
  returnPipe(d,l,r,axis,z)
  lockValve(d,l+6.883+pitch*(count===5?2.5:.5),axis,z)
  for(let i=0;i<count;i++){
    const x=l+6.883+pitch*i
    box(rib,x,axis,-1738.81,10.332,16.419,22.493,2.433)
    t.pipe(i===0?rescue:weld,[x-2.816,axis,z],[x+2.816,axis,z],6.861,mid?14:10)
    if(mid)for(const s of sides){
      const a=x+s*2.439
      t.pipe(zinc,[a-.521,axis,z],[a+.521,axis,z],7.137,16)
      if(fine)box(marine,x,axis+s*9.416,-1737.037,6.379,3.014,19.873,.598)
    }
  }
}

// Shallow keyed stonework on the returns where the quarry intersects
// the exposed end planes of the summit. The long bars are not lights.
function returns(d:Yard,s:number,z:number,width:number,n:number){
  const {t,box,mid,fine}=d
  const x=-1096+s*(844-edges),pitch=width/n
  const axes:Axes=[[s,0,0],Y,Z]
  for(let i=0;i<n;i++){
    const p=z+(i-(n-1)*.5)*pitch,h=i%3?21.837:24.267
    const w=pitch*.5-1.124
    t.loft(i%3?basalt:d.spine,[[-.931,h,w,5.353],[2.183,h,w,5.353],
      [3.174,h-.991,w-.991,4.471]],[x,belt,p],axes)
    if(!mid)continue
    for(const a of sides){
      const q=p+a*w*.716
      box(ink,x+s*3.292,belt,q,.496,h*1.754,3.713,.164)
      for(const b of sides){
        const y=belt+b*h*.572
        t.pipe(weld,[x+s*3.419,y,q],[x+s*3.899,y,q],1.642,10)
        if(fine)t.pipe(rib,[x+s*3.815,y,q],[x+s*4.257,y,q],1.207,6)
      }
    }
    if(i===0)box(d.feature,x+s*3.293,belt+h*.81,p,.557,1.319,w)
  }
}

export function cutBank(d:Yard){
  d.t.loft(basalt,ledges,[-1096,0,0],[Y,Z,X])
  // The intervening rock faces are solid. Install service equipment
  // only in the open passes and behind the power conduits at the east.
  anchor(d,-1906,21.23,false)
  vent(d,-1851,79,2,false)
  drain(d,-1874,-1809,-308.479,2)
  anchor(d,-1542,23.45,true)
  vent(d,-1477,101,3,true)
  anchor(d,-1411,24.47,true)
  drain(d,-1541,-1415,-315.067,3)
  anchor(d,-513,26.07,false)
  vent(d,-462,69,2,true)
  anchor(d,-410,23.94,true)
  vent(d,-352,84,3,false)
  anchor(d,-295,21.87,false)
  drain(d,-517,-314,-310.412,5)
  returns(d,-1,-1601,219,4)
  returns(d,-1,-1210,72,1)
  returns(d,1,-1258,248,5)
  returns(d,1,-908,84,2)
}
