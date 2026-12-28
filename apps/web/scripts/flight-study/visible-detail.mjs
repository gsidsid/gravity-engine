// Review hints, never acceptance criteria. Both the ordinary image comparison
// and the independent repeat remain available with every difference intact.
import {matchRoutes} from './route.mjs'

// Measure a whole 16x16 neighbourhood, not just the single worst pixel.
// A real hole can be locally flat, change colour, or change over time.
// Inspect both references separately. Replacing the trial with a blur or a
// picture that merely has plausible edge energy must not pass the raw test.
export function localDetail([a,b,t],w,h) {
  if(![w,h].every(v=>Number.isSafeInteger(v)&&v>0)||
     ![a,b,t].every(x=>x?.length===3*w*h))throw Error('Expected three full RGB pictures')
  let most,softest
  for(let y=0;y<h;y+=16)for(let x=0;x<w;x+=16) {
    const r=Math.min(x+16,w),bottom=Math.min(y+16,h)
    let da=0,db=0,dr=0,steps=0
    const energy=[0,0,0]
    // Keep incomplete border tiles. A horizon can fit in one row.
    for(let v=y;v<bottom;v++)for(let u=x;u<r;u++){
      let k=(v*w+u)*3
      for(let i=0;i<3;i++,k++){
        da+=Math.abs(t[k]-a[k])
        db+=Math.abs(t[k]-b[k])
        dr+=Math.abs(a[k]-b[k])
        function edge(p){
          energy[0]+=Math.abs(a[k]-a[p])
          energy[1]+=Math.abs(b[k]-b[p])
          energy[2]+=Math.abs(t[k]-t[p])
          steps++
        }
        if(u>x)edge(k-3)
        if(v>y)edge(k-w*3)
      }
    }
    const scale=(r-x)*(bottom-y)*3*255
    const errors=[da/scale,db/scale,dr/scale]
    const edges=energy.map(s=>steps?s/(steps*255):0)
    const contrast=Math.min(edges[0],edges[1])-edges[2]
    const score=Math.min(errors[0],errors[1])
    const tile={at:[x,y],size:[r-x,bottom-y],errors,edges,contrast,score}
    if(!most||most.score<score)most=tile
    if(!softest||softest.contrast<contrast)softest=tile
  }
  return {most,softest}
}

const counts=['branches','triangles','drawn']
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
export function poseDetail(frames,forest) {
  const [a,b,t]=frames
  if(frames.length!==3||!frames.every(f=>f&&f.index===a.index))throw Error('Missing or shifted pose')
  const issues=[]
  for(const name of ['phase','historyAge','projection','render','output','sun']){
    if(a[name]==null||!same(b[name],a[name])||!same(t[name],a[name]))issues.push(name)
  }
  const grain=f=>f.filmFrame??f.count
  if(!frames.every(f=>Number.isSafeInteger(grain(f))&&grain(f)%61===grain(a)%61))issues.push('grain')
  if(!frames.every(f=>f.tiles?.covered===true&&f.tiles.lensReady===true))issues.push('terrain')
  const result={index:a.index,issues}
  if(!forest)return result
  for(const name of counts){
    const values=frames.map(f=>f.woods?.[name])
    if(values.some(x=>!Number.isSafeInteger(x)||x<0))throw Error('Missing '+name+' at pose '+a.index)
    const [base,repeat,trial]=values
    const both=Math.min(base,repeat),either=Math.max(base,repeat)
    const lost=Math.max(0,both-trial)
    result[name]={values,lost,fraction:both?lost/both:0,
      gained:Math.max(0,trial-either),spread:either-both}
  }
  return result
}

export async function reviewDetail(base,repeat,trial,read){
  const all=[base,repeat,trial],errors=[],frames=[]
  const evidence={frames,errors,complete:false,
    order:['base','repeat','trial'],claim:'Independent diagnostics only. Counts are submitted work, not winning fragments or proof of equivalent trees. The raw pictures govern.'}
  try{
    if(!all.every(Boolean))throw Error('Missing repeat or replay')
    if(all.some(l=>l.timed||!l.syncPhase||l.mode!==base.mode||
        l.shots?.length!==base.steps+1||l.shots.some((s,i)=>s.index!==i)))
      throw Error('Require a synchronized picture for every pose')
    for(const pair of [[base,trial],[base,repeat],[repeat,trial]])errors.push(...matchRoutes(...pair))
    if(errors.length)return evidence
    const [w,h]=base.launch.output
    for(let i=0;i<=base.steps;i++){
      const row=poseDetail(all.map(x=>x.frames[i]),base.site==='forest')
      const arrays=await Promise.all(all.map((x,s)=>read(x.shots[i],s)))
      Object.assign(row,localDetail(arrays,w,h))
      frames.push(row)
    }
    const worst=fn=>frames.reduce((a,b)=>fn(a)>=fn(b)?a:b).index
    evidence.peak={difference:worst(f=>f.most.score),softening:worst(f=>f.softest.contrast)}
    if(base.site==='forest'){
      evidence.peak.loss=worst(f=>f.branches.lost)
      evidence.peak.repeat=worst(f=>f.branches.spread)
    }
    evidence.mismatched=frames.filter(f=>f.issues.length).map(f=>f.index)
    evidence.complete=true
  }catch(e){errors.push(String(e?.message??e))}
  return evidence
}
