// One compiled shader for every arm. The original branch uses 2x2 including
// the original history coordinates. Coarser path grids rotate through every
// offset within the same 32-frame phase period used by the image review.
export function pathGridSource(text) {
  const phase='ivec2 pathOffset(float sequence){'
  const main='void main(){'
  const pass=text.includes(phase)?
    text.includes('bounceNow,mirrorNow,guideNow')?'gather':
    text.includes('stride,level,frame')?'smooth':
    text.includes('bouncePast,guidePast')?'trace':null:
    text.includes('uniform sampler2D bounceMap,mirrorMap,guideMap;')&&
      text.includes('int kindAt(ivec2 t)')?'shade':null
  if(!pass)return
  function replace(marker,next){
    if(text.split(marker).length!==2)throw Error('Changed '+pass+' shader at '+marker)
    text=text.replace(marker,()=>next)
  }
  const size=pass==='trace'?'guidePast':pass==='gather'?'guideNow':'guideMap'
  replace(main,main+'\n  int studyGrid=clamp(int(round(full.x/float(textureSize('+size+',0).x))),2,4);')
  if(pass!=='shade'){
    // The 2x2 phase advances the quadrant every frame. The next two bits
    // advance the within-quadrant sample. For 3x3, alternate centre, corners
    // and edges, then restart at the same point on the 32-frame cycle.
    replace(phase,`ivec2 studyPair(float sequence);
ivec2 pathOffset(float sequence,int stepSize){
  ivec2 q=studyPair(sequence);
  if(stepSize==2)return q;
  if(stepSize==4)return 2*q+studyPair(floor(sequence*.25));
  int i=int(mod(sequence,32.))%9;
  if(i==0)return ivec2(1);
  if(i<=4)return 2*studyPair(float(i-1));
  return i==5?ivec2(1,0):i==6?ivec2(1,2):i==7?ivec2(0,1):ivec2(2,1);
}
ivec2 studyPair(float sequence){`)
    replace('pathOffset(frame)','pathOffset(frame,studyGrid)')
    replace('min(p*2+','min(p*studyGrid+')
  }
  if(pass==='gather'){
    // A previous ray is at its actual previous path offset. For partial
    // cells the four-neighbour loop clamps its taps as in the release.
    replace('vec2 at=uv*size-.5-(vec2(o)-.5)*.5,f=fract(at);',
      `vec2 at=uv*size-.5-(vec2(o)-.5)*.5;
    if(studyGrid>2)at=(uv*full-.5-vec2(pathOffset(max(0.,frame-1.),studyGrid)))/float(studyGrid);
    vec2 f=fract(at);`)
  }
  if(pass==='smooth'){
    replace('min(t*2+o','min(t*studyGrid+o')
    replace('depth*lens.y*4./full.y','depth*lens.y*float(2*studyGrid)/full.y')
    for(const which of ['p','t']){
      const old='(vec2('+which+')+.5)/vec2(size)'
      replace(old,'(studyGrid==2?'+old+':(vec2(min('+which+'*studyGrid+o,ivec2(full)-1))+.5)/full)')
    }
  }
  if(pass==='shade'){
    replace('vec2 at=(vec2(q)+.5)*.5-.5','vec2 at=(vec2(q)+.5)/float(studyGrid)-.5')
    replace('kindAt(t*2)!=5||kindAt(t*2+1)!=5','kindAt(t*studyGrid)!=5||kindAt(t*studyGrid+(studyGrid-1))!=5')
  }
  return {pass,text}
}
