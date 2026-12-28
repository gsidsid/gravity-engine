// Raw registered RGB, including the craft and the entire output. No
// alignment, masking, denoising or resizing. A directional movement can
// be large even in a perfect rendering. Subtract the control's signed
// change from the trial's, including illumination and disocclusion.
export function pictureDelta(a,b,w,h,prior){
  const size=w*h
  if(!size||a.length!==size*3||b.length!==a.length)throw Error('Missing RGB or size mismatch')
  let error=0,hot=0,dark=0,worst=0,location,gap=0,worstGap=0,gapLocation,left=0,right=0
  for(let y=0;y<h;y+=16)for(let x=0;x<w;x+=16){
    const endY=Math.min(y+16,h),endX=Math.min(x+16,w)
    let tile=0,change=0
    for(let v=y;v<endY;v++)for(let u=x;u<endX;u++){
      const i=3*(v*w+u)
      let total=0
      for(let k=i;k<i+3;k++){
        total+=Math.abs(a[k]-b[k])
        if(prior){
          const p=a[k]-prior.a[k],q=b[k]-prior.b[k]
          left+=Math.abs(p)
          right+=Math.abs(q)
          change+=Math.abs(p-q)
        }
      }
      tile+=total
      if(total>3*25.5)hot++
      if(Math.max(a[i],a[i+1],a[i+2])>=55&&Math.max(b[i],b[i+1],b[i+2])<6)dark++
    }
    const scale=(endY-y)*(endX-x)*3*255
    error+=tile
    gap+=change
    if(tile/scale>worst){worst=tile/scale;location=[x,y]}
    if(change/scale>worstGap){worstGap=change/scale;gapLocation=[x,y]}
  }
  const scale=size*3*255
  return {mae:error/scale,hot:hot/size,dark:dark/size,worstTile:worst,location,
    temporal:prior?gap/scale:null,worstTemporalTile:prior?worstGap:null,gapLocation,
    controlMotion:prior?left/scale:null,trialMotion:prior?right/scale:null}
}

const source=shot=>shot.png?Buffer.from(shot.png,'base64'):shot.file
const uniform=rgb=>rgb.subarray(3).equals(rgb.subarray(0,-3))
export async function comparePictures(a,b,{readShot=source}={}){
  const frames=[],errors=[]
  if(a.timed||b.timed||!a.shots.length||a.shots.length!==b.shots.length)
    return {errors:['Missing or unequal diagnostic replays'],frames,summary:null}
  let prior
  try{
    const {default:sharp}=await import('sharp')
    const [w,h]=a.launch.output
    const decoded=async (shot,log)=>{
      const data=await readShot(shot,log)
      if(!data)throw Error('Missing PNG at '+shot.index)
      const rgb=await sharp(data).toColourspace('srgb').removeAlpha().raw().toBuffer({resolveWithObject:true})
      if(rgb.info.width!==w||rgb.info.height!==h||rgb.info.channels!==3)
        throw Error('Incorrect image dimensions at '+shot.index)
      return rgb.data
    }
    for(const [j,shot] of a.shots.entries()){
      const {index}=shot
      if(index!==b.shots[j].index||index<=(prior?.index??-1))throw Error('Unmatched shot '+j)
      const f=a.frames[index],g=b.frames[index]
      const [left,right]=await Promise.all([decoded(shot,a),decoded(b.shots[j],b)])
      if(uniform(left)||uniform(right))throw Error('Uniform RGB image at '+index)
      const delta=pictureDelta(left,right,w,h,prior?.index===index-1?prior:null)
      if(delta.controlMotion===0||delta.trialMotion===0)errors.push('Repeated picture during motion at '+index)
      frames.push({index,...delta,phase:[f.phase,g.phase],render:[f.render,g.render],
        ...(a.syncPhase?{count:[f.count,g.count],film:[f.filmFrame??f.count,g.filmFrame??g.count],
          historyAge:[f.historyAge,g.historyAge]}:{}),
        sun:[f.sun,g.sun],issues:[f.issues,g.issues]})
      prior={index,a:left,b:right}
    }
  }catch(e){
    return {errors:[String(e)],frames,summary:null}
  }
  const summary={n:frames.length,adjacent:frames.filter(f=>f.temporal!==null).length,
    phaseMismatch:frames.filter(f=>f.phase[0]!==f.phase[1]).length,
    renderMismatch:frames.filter(f=>String(f.render[0])!==String(f.render[1])).length}
  if(a.syncPhase){
    summary.historyAgeMismatch=frames.filter(f=>f.historyAge[0]!==f.historyAge[1]).length
    // Film grain uses a different period than the Halton camera jitter.
    summary.grainPhaseMismatch=frames.filter(f=>f.film[0]%61!==f.film[1]%61).length
  }
  for(const key of ['mae','hot','dark','worstTile','temporal','worstTemporalTile','controlMotion','trialMotion']){
    const sorted=frames.filter(f=>Number.isFinite(f[key])).sort((a,b)=>a[key]-b[key])
    summary[key]=sorted.length?{mean:sorted.reduce((s,f)=>s+f[key],0)/sorted.length,
      p95:sorted[Math.ceil(.95*sorted.length)-1][key],max:sorted.at(-1)[key],at:sorted.at(-1).index}:null
  }
  return {errors,frames,summary}
}
