// Hosted Node 24. Exercise the actual prepared six-lane mesh after the
// placement deformation, including the first roll-in at medium detail.
// Pass seatplan-snowport/live.json to register the two full-size photos.
import { readFileSync } from 'node:fs'
import { Works, library } from '../terrace/load.mjs'
const { deck } = await library('../urban/motorways/deck.ts')
const { prepareWorks } = await library('../port/prepared.ts')
const { bend, profiles } = await library('mobility/ordinary/curvature.ts')
const { streetPlan } = await library('projectors/plan.ts')
const { orbits } = await library('orbits/survey.ts')
const { paving } = await library('orbits/alignment.ts')
const { reach, bank } = await library('lifts/survey.ts')
const { workSide } = await library('mobility/ordinary/workSide.ts')
const { dot, sub, unit } = await library('../vessel/geometry.ts')
const old = { alpine:[494,5126,20558], ice:[538,5098,18554], badlands:[502,4906,20434] }
const problems = new Set()
const totals = { profiles:0, rolls:0, intakes:0, channels:0, hot:0, caps:0, lenses:0, probes:0 }
function check(ok,key,...note) {
  if (ok || problems.has(key)) return
  problems.add(key)
  if (problems.size<=22) console.log('FAIL', key, ...note)
}
const round = v => +v.toFixed(4)
const sides = [-1,1]
const point = (a,k) => [a[3*k],a[3*k+1],a[3*k+2]]
const drains = [-16,-8,0,8,16], shoes = [-12.61,-5.17,5.36,13.28]
function model(theme,lod,curve=0) {
  const w = new Works()
  deck(w,theme,lod,0,0,curve)
  const bake=prepareWorks(w,false,true)
  let baked=bake.next()
  while (!baked.done) baked=bake.next()
  const {data:{position:p,indices:idx,normal:n},panel,optical,lamps}=baked.value
  const key=[theme,lod,curve].join('/'), tris=idx.length/3
  const test = (yes,msg,...note) => check(yes,key+' '+msg,...note)
  const stats = { key,tris }
  if (!curve) {
    const diff=tris-old[theme][lod]
    test(diff<=[0,1120,2432][lod] && (lod||!diff),'stock growth',diff)
    stats.delta=diff
  }
  test(!optical&&!lamps?.length,'energized reflector',lamps?.length)
  totals.profiles++
  if (!lod) return stats
  for (const s of sides) {
    const uprights=[],beds=[]
    for(let i=0;i<idx.length;i+=3) {
      const a=idx[i],b=idx[i+1],c=idx[i+2]
      const A=point(p,a),B=point(p,b),C=point(p,c)
      if(Math.min(A[2]*s,B[2]*s,C[2]*s)<11.90 || Math.max(A[1],B[1],C[1])<-.0001)continue
      const X=sub(B,A),Y=sub(C,A)
      const cold=panel[4*a]>=0||panel[4*b]>=0||panel[4*c]>=0
      const face=(j,k,rows)=>{
        const det=X[0]*Y[j]-Y[0]*X[j]
        if(Math.abs(det)<1e-9)return
        rows.push({A,X,Y,det,j,k,cold,l:Math.min(A[0],B[0],C[0])-.00001,
          r:Math.max(A[0],B[0],C[0])+.00001})
      }
      if(n[3*a+2]*s<-.49)face(1,2,uprights)
      if(n[3*a+1]>.7)face(2,1,beds)
    }
    // Deformation up to 12.40 m is a rigid lateral shift. Beyond
    // that the outside lip can compress slightly in a tight bend.
    const rows=bend(curve)?.rows
    function delta(x) {
      if(!rows)return 0
      let k=1
      while(k+1<rows.length && rows[k].x<x)k++
      const a=rows[k-1],b=rows[k]
      return a.offset+(x-a.x)*(b.offset-a.offset)/(b.x-a.x)
    }
    function trace(x,y,top=false) {
      const d=delta(x)
      if(top)y=s*y+d
      let best=top?-Infinity:Infinity,hot=false
      for(const {A,X,Y,det,j,k,cold,l,r} of top?beds:uprights) {
        if(x<l||x>r)continue
        const u=x-A[0],v=y-A[j],alpha=(u*Y[j]-v*Y[0])/det,beta=(X[0]*v-X[j]*u)/det
        if(alpha<-.00001||beta<-.00001||alpha+beta>1.00001)continue
        const p=A[k]+X[k]*alpha+Y[k]*beta
        if(top?p>best:s*(p-d)<best){best=top?p:s*(p-d);hot=!cold}
      }
      totals.probes++
      if(!Number.isFinite(best))test(false,'open section',x,y,s)
      if(top && best<.1) {
        test(hot,'frozen drain',x,y,s,best)
        if(hot)totals.hot++
      }
      return best
    }
    const half=theme==='ice'?.71:theme==='badlands'?.438:.56
    for(const x of drains) {
      const seat=trace(x+half+.1,.059)
      const throat=trace(x+.072,.059)
      test(Math.abs(seat-12.38)<.0001 && throat-seat>.114 && throat-seat<.233,'intake depth',s,x,seat,throat)
      const t=trace(x+.197,.115)
      test(Math.abs(t-seat)<.0001,'lintel',t,seat,x)
      const ys=Array.from({length:35},(_,j)=>trace(x+half*((j+.195)/17.5-1),12.19,true))
      let holes=0
      for(let j=1;j<ys.length;j++)if(ys[j]<.001&&ys[j-1]>=.017)holes++
      const clear=Math.min(...ys),rib=Math.max(...ys)
      test(Math.abs(clear)<.0001 && rib>.018 && rib<.039 && holes>=2,'blocked or painted grate',x,s,holes,ys)
      const ramp=trace(x+.019,12.11,true)
      test(Math.abs(ramp-rib)<.0001,'raised bar toe',x,s,rib,ramp)
      totals.intakes++
      totals.channels+=holes
    }
    for (const x of shoes) {
      const span=trace(x-.6,1.235),pad=trace(x-.018,1.235)
      test(span-pad>.021 && span-pad<.062,'splice penetration',x,span,pad)
      totals.caps++
    }
    for (const x of [-9,9]) {
      const root=trace(x+.061,.68), end=trace(x+.319,.68)
      test(end-root>.029 && end-root<.069 && root>12.347 && end<12.42,'reflector incidence',root,end)
      totals.lenses++
    }
    totals.rolls++
  }
  return stats
}
for(const climate of (process.env.THEMES??'alpine,ice,badlands').split(',')) {
  const profiles = [model(climate,0)]
  for(const lod of [1,2])for(const code of [0,-7,7])profiles.push(model(climate,lod,code))
  console.log('actual section and deltas',profiles)
}

// Camera registration uses the actual motorway's cut, orientation,
// axial stretch and lift shafts. This measures screen coverage for
// constituent hardware only. Exclude the subject's vehicle envelope.
const photos=[
  ['237',[-10514.908431046537,829.8117308,-1081.484949286046],[-10518.849138275573,829.01888,-1088.6109896472728],.6821589015],
  ['241',[-10434.259972210268,830.9918112,-1793.4719494433564],[-10439.558290269511,829.01888,-1787.4382909782275],.8410520323],
]
function sight(city) {
  const orbit=orbits(city)
  for (const [shot,eye,at,fov] of photos) {
    const d=unit(sub(at,eye)),r=unit([-d[2],0,d[0]])
    const up=[-r[2]*d[1],r[2]*d[0]-r[0]*d[2],r[0]*d[1]],f=355.5/Math.tan(.5*fov)
    const hits=[],aim=[]
    for(const road of city.motorways) {
      const [,, ,ward]=road[0]
      const [,,,,,,c,s]=city.wards[ward-1]
      if(Math.abs(road[0][1]-828)>.001)continue
      const lifts=bank(city,road),codes=profiles(road,c,s)
      for(let i=1;i<road.length;i++) {
        const [a,,b]=road[i-1],[x,y,z]=road[i]
        const dx=x-a,dz=z-b,len=Math.hypot(dx,dz)
        const across=(at[0]-a)*s+(at[2]-b)*c,along=(at[0]-a)*c-(at[2]-b)*s
        if(Math.abs(Math.abs(across)-9.94)>.002||along<0||along>len||codes[i]!==0)continue
        const link=orbit.joins.get(road)?.get(i)
        const mouth=link&&orbit.openings.has(link)?link:undefined
        const cuts=mouth&&paving(mouth,len,false)
        const count=cuts?.length??Math.max(1,Math.round(len/36))
        const h=Math.sign(across)
        for(let k=0;k<count;k++) {
          if(cuts?.[k].open && Math.sign(mouth.hand)===h)continue
          const start=(cuts?cuts[k].start:k/count)*len
          const end=(cuts?cuts[k].finish:(k+1)/count)*len
          const lo=start+(lifts&&i===1&&k===0?reach:0)
          const hi=end-(lifts&&i===road.length-1&&k===count-1?reach:0)
          const repair=!mouth&&lo===start&&hi===end?workSide(road[0][3],i,k,count,end-start):0
          if(repair===h)continue
          const x0=(lo+hi)*.5
          const world=(u,v,lateral)=>{
            const t=(x0+(hi-lo)*u/36)/len
            return [a+t*dx+s*h*lateral,y+v,b+t*dz+c*h*lateral]
          }
          const loc=p=>[(p[0]-at[0])*c-(p[2]-at[2])*s,p[1]-y,(p[0]-at[0])*s+(p[2]-at[2])*c]
          const occult=(p)=>{
            const q=loc(eye),v=sub(loc(p),q)
            let l=0,r=1
            for(const [axis,min,max] of [[0,-3.35,3.35],[1,0,2.9],[2,-1.23,1.23]]){
              if(Math.abs(v[axis])<1e-12){if(q[axis]<min||q[axis]>max)return false;continue}
              const s=(min-q[axis])/v[axis],t=(max-q[axis])/v[axis]
              l=Math.max(l,Math.min(s,t));r=Math.min(r,Math.max(s,t))
            }
            return l<r
          }
          for(const [tag,stations,height,z0,size] of [['inlet',drains,.06,12.38,.1],['cap',shoes,1.236,12.59,.158],['lens',[-9,9],.68,12.39,.089]]) {
            for(const station of stations) {
              const target=world(station,height,z0),ray=sub(target,eye),depth=dot(d,ray)
              if(depth<1 || depth>51 || occult(target))continue
              const x=632+dot(r,ray)*f/depth,v=355.5-dot(up,ray)*f/depth
              if(x<2||x>1261||v<2||v>709)continue
              hits.push({tag,ward,k,at:[round(x),round(v)],px:round(f*size/depth)})
              if(tag==='inlet' && !aim.length && f*size/depth>4){
                aim.push(['frost-'+shot+'-shoulder',world(station+3.8*h,1.15,10.15).map(round),
                  world(station,.56,12.52).map(round),.668])
              }
            }
          }
        }
      }
    }
    console.log('Frost submitted section coverage',shot,hits.length,hits.slice(0,8),JSON.stringify(aim))
    check(hits.some(h=>h.px>4),shot+' hardware below resolution')
  }
}
for (const path of process.argv.slice(2)) {
  const raw=JSON.parse(readFileSync(path,'utf8'))
  const city=streetPlan(raw.capital??raw)
  if(city.motorways?.some(r=>Math.abs(r[0][1]-828)<.0001 &&
    r.some(([x,,z])=>Math.abs(x+10465)<600&&Math.abs(z+1365)<1900))) sight(city)
}
console.log({...totals,flags:problems.size})
if(problems.size)process.exitCode=1
