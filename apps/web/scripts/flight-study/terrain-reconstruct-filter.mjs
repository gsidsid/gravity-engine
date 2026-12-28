// The marker is present only on the ordinary final grow() path. Earlier
// exits (including open water and buried snow) stay native. Even a tagged
// draw with a covered road, mud, wet mirror or pond gets no replacement.
export function markTerrain(text){
  if(!text.includes('vec3 p=landPoint;')||!text.includes('lumenSurface(')||
    !/^\s*#define\s+(TILED|CONTACT_GROUND)\b/m.test(text))return
  const tail=/grow\(\);\s*(glFragColor|gl_FragColor)\s*=\s*glimpse\.a\s*>\s*0\.\s*\?\s*seenAround\(\)\s*:\s*vec4\(0\.\)\s*;/g
  const main=/void\s+main\s*\([^)]*\)\s*\{/g
  if(text.match(tail)?.length!==1||text.match(main)?.length!==1||text.includes('studyLandOwner'))
    throw Error('Unrecognized deferred terrain epilogue')
  return text.replace(main,'uniform highp int studyLandOwner;\n$&').replace(tail,
    '$&\nif(studyLandOwner!=0&&glimpse.a<=0.)$1.a=-512.-(range<400.?1.:0.)-'+
    '((open_<1.||still_>0.||mire>0.||gRough<.5||gKind!=1.)?2.:0.);')
}

// Serialized for the disposable study page. Input is a bottom-up main MRT.
// No hidden full-resolution normal or base texels enter the estimator.
// Coverage, class, road/gloss eligibility and actual depth ARE assumed known.
export function reconstruct(w,h,src,near,far,step){
  const pixels=w*h
  if(![1,2,4].includes(step)||w<8||h<8||!(near>0&&far>near)||
    src.length!==5||src.some((a,i)=>a.length!==4*pixels||!(i?a instanceof Uint8Array:a instanceof Float32Array)))
    throw Error('Invalid material input')
  const [lit,normal,base,meta,z]=src
  const depth=new Float32Array(z.buffer,z.byteOffset,pixels)
  const result=[lit.slice(),normal.slice(),base.slice(),meta.slice(),z]
  const [clear,nOut,bOut,mOut]=result
  const available=new Uint8Array(pixels),distance=new Float32Array(pixels)
  const counts={pixels,tagged:0,protected:0,near:0,far:0,groups:0,mixed:0,depth:0,
    boundary:0,contrast:0,accepted:0,replaced:0,nearReplaced:0,farReplaced:0}
  for(let i=0;i<pixels;i++){
    const k=4*i,mark=-512-lit[k+3]
    if(mark<0||mark>3||!Number.isInteger(mark))continue
    if(lit[k]||lit[k+1]||lit[k+2])throw Error('Marked terrain emits light')
    clear[k+3]=0
    counts.tagged++
    if(mark>=2||meta[k+3]!==1||meta[k]||!(depth[i]>=0&&depth[i]<.9999995)){
      counts.protected++
      continue
    }
    available[i]=1+mark
    distance[i]=near/(1-depth[i]+depth[i]*(near/far))
    if(mark)counts.near++
    else counts.far++
  }
  if(step===1)return {result,counts}
  function decode(i,arr,k){
    const j=i*4
    let x=(normal[j]*256+normal[j+2])*2/65535-1,y=(normal[j+1]*256+normal[j+3])*2/65535-1
    const z=1-Math.abs(x)-Math.abs(y),t=Math.max(0,-z)
    x+=x>=0?-t:t
    y+=y>=0?-t:t
    const d=1/Math.sqrt(x*x+y*y+z*z)
    arr[k]=x*d;arr[k+1]=y*d;arr[k+2]=z*d
  }
  function encode(i,x,y,z){
    const d=1/(Math.abs(x)+Math.abs(y)+Math.abs(z))
    x*=d;y*=d
    const a=z>=0?x:(1-Math.abs(y))*(x>=0?1:-1)
    const b=z>=0?y:(1-Math.abs(x))*(y>=0?1:-1)
    const u=Math.round((a+1)*32767.5),v=Math.round((b+1)*32767.5)
    nOut[i]=u>>>8;nOut[i+1]=v>>>8;nOut[i+2]=u&255;nOut[i+3]=v&255
  }
  // One lower-centre representative per complete cell. Interpolate albedo
  // in linear light and normals as unit vectors, never packed octets.
  const cols=Math.floor(w/step),rows=Math.floor(h/step),mid=(step>>1)-1
  const points=new Float64Array(cols*rows*9),valid=new Uint8Array(cols*rows)
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    const i=(y*step+mid)*w+x*step+mid,j=i*4,q=y*cols+x,k=q*9
    if(!available[i])continue
    valid[q]=available[i]
    decode(i,points,k)
    for(let c=0;c<3;c++)points[k+c+3]=base[j+c]**2
    points[k+6]=base[j+3];points[k+7]=meta[j+1];points[k+8]=meta[j+2]
  }
  const out=new Float64Array(9),ref=new Float64Array(3)
  const error={maxBase:0,maxNormalDeg:0,over5Deg:0,over15Deg:0,baseSum:0,normalSum:0,
    linearReference:0,linearRebuilt:0,roughSum:0,sunSum:0,aoSum:0,exact:0}
  for(let y=1;y<rows-1;y++)cell:for(let x=1;x<cols-1;x++){
    counts.groups++
    const q=y*cols+x,k=q*9,origin=y*step*w+x*step
    let low=Infinity,high=0
    for(let b=-1;b<=step;b++)for(let a=-1;a<=step;a++){
      const i=origin+b*w+a
      if(!valid[q]||available[i]!==valid[q]){counts.mixed++;continue cell}
      low=Math.min(low,distance[i]);high=Math.max(high,distance[i])
    }
    if(high-low>.05+low*.015*step){counts.depth++;continue}
    for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){
      const other=q+b*cols+a,j=other*9
      if(valid[other]!==valid[q]||Math.abs(distance[origin+(mid+b*step)*w+mid+a*step]-low)>.1+low*.035*step){
        counts.boundary++;continue cell
      }
      if(points[j]*points[k]+points[j+1]*points[k+1]+points[j+2]*points[k+2]<.94||
        Math.abs(points[j+6]-points[k+6])>32||Math.abs(points[j+7]-points[k+7])>64||
        Math.abs(points[j+8]-points[k+8])>64){counts.contrast++;continue cell}
      for(let c=3;c<=5;c++)if(Math.abs(Math.sqrt(points[j+c])-Math.sqrt(points[k+c]))>32){
        counts.contrast++;continue cell
      }
    }
    counts.accepted++
    for(let b=0;b<step;b++)for(let a=0;a<step;a++){
      if(a===mid&&b===mid)continue
      const i=origin+b*w+a,j=i*4,dx=a<mid?-9:9,dy=b<mid?-cols*9:cols*9
      const u=Math.abs(a-mid)/step,v=Math.abs(b-mid)/step
      for(let c=0;c<9;c++){
        const p=k+c
        out[c]=((1-u)*points[p]+u*points[p+dx])*(1-v)+((1-u)*points[p+dy]+u*points[p+dy+dx])*v
      }
      encode(j,out[0],out[1],out[2])
      for(let c=0;c<3;c++)bOut[j+c]=Math.round(Math.sqrt(out[c+3]))
      bOut[j+3]=Math.round(out[6])
      mOut[j+1]=Math.round(out[7]);mOut[j+2]=Math.round(out[8])
      counts.replaced++
      if(valid[q]===2)counts.nearReplaced++
      else counts.farReplaced++
      // Consult the full native fields only after committing this estimate.
      decode(i,ref,0)
      const dot=(ref[0]*out[0]+ref[1]*out[1]+ref[2]*out[2])/Math.hypot(out[0],out[1],out[2])
      const angle=Math.acos(Math.max(-1,Math.min(1,dot)))*180/Math.PI
      error.maxNormalDeg=Math.max(error.maxNormalDeg,angle)
      error.normalSum+=angle
      if(angle>5)error.over5Deg++
      if(angle>15)error.over15Deg++
      let exact=true
      for(let c=0;c<4;c++){
        if(base[j+c]!==bOut[j+c]||normal[j+c]!==nOut[j+c]||meta[j+c]!==mOut[j+c])exact=false
        if(c===3)break
        const d=Math.abs(base[j+c]-bOut[j+c])
        error.maxBase=Math.max(error.maxBase,d)
        error.baseSum+=d
        error.linearReference+=base[j+c]**2
        error.linearRebuilt+=bOut[j+c]**2
      }
      if(exact)error.exact++
      error.roughSum+=Math.abs(base[j+3]-bOut[j+3])
      error.sunSum+=Math.abs(meta[j+1]-mOut[j+1])
      error.aoSum+=Math.abs(meta[j+2]-mOut[j+2])
    }
  }
  return {result,counts,error}
}
