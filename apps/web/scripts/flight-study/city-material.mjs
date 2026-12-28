// Diagnostic only. The rest of the real city still draws after each wall,
// including all depth ties. Two different tags distinguish surviving wall
// fragments from non-wall metadata that happens to equal a tag. Neither
// visible pixel counts nor deliberately broken images measure final FPS.
export function installWallStudy(request){
  const requireWallStudy=(ok,message)=>{if(!ok)throw Error('Wall study: '+message)}
  const branches=['unknown','stock','bare','cabin','plain','panes','sign','paint']
  const flags={skin:1,finish:2,fabric:4,roof:8,road:16}
  const codes={all:3,stock:4,panes:5,skin:6,grain:7,fabric:8,lighting:9,finish:10}
  const groups=request==='tags'?[]:request.split(',')
  requireWallStudy(groups.length===new Set(groups).size&&groups.every(k=>Object.hasOwn(codes,k)),'unknown or duplicate material group')
  const control='flightLabWallMode29'
  // Insert the classification *inside* the real branches. Do not guess
  // how many samples a material covers from its triangle or object count.
  function inject(text){
    if(!text.includes('#define SHADER_NAME fragment:')||
      !['CITY_OPAQUE','CITY_COVER','WALL_PANES','LUMEN','THIN_INSTANCES','PORT_FACE']
        .every(k=>new RegExp('^\\s*#define[ \\t]+'+k+'(?:[ \\t]+1)?[ \\t]*\\r?$','m').test(text)))return
    requireWallStudy(!/\b(discard|gl_FragDepth\w*|gl_SampleMask\w*)\b|flightLabWall/.test(text),'unsafe material or instrumentation collision')
    const put=(old,code)=>{
      requireWallStudy(text.split(old).length===2,'expected a single '+old)
      text=text.replace(old,()=>code)
    }
    const add=(at,body)=>put(at,at+'\n'+body+'\n')
    const cut=k=>groups.includes(k)?'if('+control+'=='+codes[k]+'){glFragColor=vec4(0.);lumenBase=vec4(0.);lumenNormal=vec4(0.);lumenMeta=vec4(0.);return;}':''
    const keep=k=>groups.includes(k)?control+'!='+codes[k]+'&&':''
    const mark=(id,number='0')=>'flightLabWallId29=ivec2('+id+','+number+');'
    const mask=feature=>'flightLabWallBits29|='+flags[feature]+';'
    const entry='void main(void) {'
    put(entry,'uniform highp int '+control+';\n'+entry+
      '\nivec2 flightLabWallId29=ivec2(0);int flightLabWallBits29=0;\n'+cut('all')+'\n')
    add('if(stock>=64){',mark(1,'stock')+cut('stock'))
    add('if(code>=0.){',mark(2,'int(code)'))
    add('if(vDiffuseUV.y< -3.5&&vDiffuseUV.y> -23.08){',mark(3))
    add('if(vDiffuseUV.y<0.){',mark(4))
    add('if(portPane(vDiffuseUV)){',mark(5,'id')+cut('panes'))
    add('if(id==12||id>=30){',mark(6,'id'))
    add('vec3 T,B;',mark(7,'id'))
    const call='lumenSkin(layer,lumenP,n,dpx,dpy,scale);'
    put('if(kindOut<1.5){\nSkin skin='+call,'if('+keep('skin')+'kindOut<1.5){\n'+mask('skin')+'\n'+
      (groups.includes('grain')?'Skin skin;\nif('+control+'==7)skin=Skin(vec3(1.),.5,vec3(0.),.5,0.);\nelse skin='+call:'Skin skin='+call))
    put('if(stockRough>=0.){','if('+keep('finish')+'stockRough>=0.){\n'+mask('finish'))
    add('if(stock>=76 && stock<=79 && n.y>.76){',mask('road'))
    put('if (px<2.4) {','if ('+keep('fabric')+'px<2.4) {\n'+mask('fabric'))
    add('if (roof && (poured || stock==68)) {',mask('roof'))
    if(groups.includes('lighting'))put('#undef lumenSkin\n{\nvec3 nCity=', '#undef lumenSkin\nif('+control+'!=9){\nvec3 nCity=')
    put('#define CUSTOM_FRAGMENT_MAIN_END',
      'if('+control+'==1||'+control+'==2){\n'+
      'lumenMeta=vec4(vec2(flightLabWallId29),float(flightLabWallBits29),'+control+'==1?43.:211.)/255.;\n}\n'+
      '#define CUSTOM_FRAGMENT_MAIN_END')
    return text
  }
  const matches=(group,branch,bits)=>group==='stock'||group==='panes'?branches[branch]===group:
    group==='all'||group==='lighting'||!!(bits&flags[group==='grain'?'skin':group])
  function census(first,second,stock,depth){
    const n=depth.length
    requireWallStudy(n&&first.length===4*n&&second.length===4*n&&stock.length===4*n,'metadata dimensions')
    const count={pixels:n,winning:0,branches:{},sheets:{},features:{},eligible:{}}
    const add=(field,key)=>field[key]=(field[key]??0)+1
    for(let i=0;i<n;i++){
      const j=4*i
      if(first[j+3]===second[j+3]){
        for(let k=j;k<j+4;k++)requireWallStudy(first[k]===stock[k]&&second[k]===stock[k],'unstable non-wall metadata')
        continue
      }
      const branch=first[j],sheet=first[j+1],bits=first[j+2]
      requireWallStudy(first[j+3]===43&&second[j+3]===211&&second[j]===branch&&second[j+1]===sheet&&
        second[j+2]===bits&&branch>0&&branch<branches.length&&bits<32&&depth[i]>=0&&depth[i]<1,'invalid or unclassified winning tag')
      count.winning++
      add(count.branches,branches[branch])
      add(count.sheets,branches[branch]+'/'+sheet)
      for(const [name,bit] of Object.entries(flags))if(bits&bit)add(count.features,name)
      for(const group of groups)if(matches(group,branch,bits))add(count.eligible,group)
    }
    requireWallStudy(count.winning>0,'no winning wall pixels')
    return count
  }
  // Tally distinct physical pixels, regardless of which channels change.
  // A depth or non-wall difference invalidates the entire study. A partial
  // branch omission can also change a derivative in a neighbouring helper
  // lane. Record these independently and reject that cost attribution,
  // leaving unrelated interventions and the exact winner census intact.
  function changes(group,reference,trial,first,second){
    const view=v=>new Uint32Array(v.buffer,v.byteOffset,v.byteLength/4)
    const a=reference.map(view),b=trial.map(view)
    const n=a[4].length,changed=[0,0,0,0]
    const spill={pixels:0,branches:{},changed:[0,0,0,0],examples:[]}
    let pixels=0
    for(let i=0;i<n;i++){
      requireWallStudy(a[4][i]===b[4][i],'omission changed depth')
      const j=i*4
      let hit=Number(a[0][j]!==b[0][j]||a[0][j+1]!==b[0][j+1]||a[0][j+2]!==b[0][j+2]||a[0][j+3]!==b[0][j+3])
      for(let k=1;k<4;k++)if(a[k][i]!==b[k][i])hit|=1<<k
      if(!hit)continue
      requireWallStudy(first[j+3]!==second[j+3],'omission escaped wall winners in '+group)
      const direct=matches(group,first[j],first[j+2])
      if(direct)pixels++
      else{
        const key=branches[first[j]]+'/'+first[j+1]
        spill.pixels++
        spill.branches[key]=(spill.branches[key]??0)+1
        if(spill.examples.length<8)spill.examples.push({index:i,key,hit,flags:first[j+2],
          old:[...a[0].subarray(j,j+4),a[1][i],a[2][i],a[3][i]],
          trial:[...b[0].subarray(j,j+4),b[1][i],b[2][i],b[3][i]]})
      }
      const counts=direct?changed:spill.changed
      for(let k=0;k<4;k++)if(hit&(1<<k))counts[k]++
    }
    return {pixels,changed,...(spill.pixels?{spill}:{})}
  }
  if(typeof window==='undefined')return {inject,census,changes,groups}
  requireWallStudy(!window.__cityMaterialStudy&&!window.__terrainDepth,'other intervention present')
  const proto=WebGL2RenderingContext.prototype,source=proto.shaderSource,attach=proto.attachShader
  const custom=new WeakSet(),activePrograms=new WeakSet()
  proto.shaderSource=function(shader,text){
    const variant=inject(text)
    if(variant)custom.add(shader)
    return source.call(this,shader,variant??text)
  }
  proto.attachShader=function(p,s){
    if(custom.has(s))activePrograms.add(p)
    return attach.call(this,p,s)
  }
  window.__cityMaterialStudy=({gl,group,report,rounds,original,next,capture,compare})=>{
    const stock=gl.getParameter(gl.CURRENT_PROGRAM)
    const selected=new Map()
    const queue=group._opaqueSubMeshes
    let parts=0
    for(let i=0;i<queue.length;i++){
      const part=queue.data[i],program=part.effect?.getPipelineContext()?.program
      if(!activePrograms.has(program))continue
      const mesh=part.getMesh()
      requireWallStudy(mesh.metadata?.streetWall&&mesh.metadata.streetInstances&&!mesh.metadata.cityEntry&&mesh.hasThinInstances,
        'unexpected wall program owner')
      if(!selected.has(program)){
        const slot=gl.getUniformLocation(program,control)
        requireWallStudy(slot&&gl.getUniform(program,slot)===0,'missing or active mode')
        selected.set(program,slot)
      }
      parts++
    }
    requireWallStudy(selected.size&&parts===report.families.WALL_PANES,'missing or extra wall draws')
    const info=report.wall={request,rounds,parts,programs:selected.size,rows:[],arms:{},complete:false}
    const switchMode=mode=>{
      for(const [p,loc] of selected){
        gl.useProgram(p)
        gl.uniform1i(loc,mode)
      }
      gl.useProgram(stock)
    }
    function run(mode){
      switchMode(mode)
      return capture()
    }
    const same=expected=>requireWallStudy(compare(expected,next).every(n=>!n),'repeated output changed')
    function stamp(mode){
      run(mode)
      const diff=compare(original,next)
      requireWallStudy(diff.every((n,k)=>k===3||!n),'tag modified unrelated outputs')
      return next[3].slice()
    }
    try{
      run(0)
      same(original)
      const first=stamp(1),second=stamp(2)
      const count=info.census=census(first,second,original[3],new Float32Array(original[4].buffer))
      for(const key of groups){
        const mode=codes[key],eligible=count.eligible[key]??0
        if(!eligible){
          info.arms[key]={eligible,skipped:true}
          continue
        }
        // One warm omission followed by a complete control before sampling.
        // Require repeated broken frames themselves to be stable as well.
        run(mode)
        const changed=changes(key,original,next,first,second)
        info.arms[key]={eligible,...changed}
        const expected=next.map(x=>x.slice())
        run(0)
        same(original)
        if(changed.spill)continue
        for(let i=0;i<rounds;i++){
          for(const omit of [false,true,true,false]){
            const timing=run(omit?mode:0)
            same(omit?expected:original)
            info.rows.push({key,omit,...timing})
          }
        }
      }
      run(0)
      same(original)
      info.complete=true
    }finally{switchMode(0)}
  }
}

export function estimateWall(report,request){
  const {groups}=installWallStudy(request)
  const {wall:w,rounds,calls,families,size}=report
  const count=w?.census
  const sum=record=>Object.values(record).reduce((acc,v)=>acc+v,0)
  if(!report.done||report.errors?.length||!w?.complete||w.request!==request||!w.programs||
    !w.parts||w.parts!==families.WALL_PANES||rounds!==w.rounds||!Number.isInteger(rounds)||rounds<1||
    count.pixels!==size[0]*size[1]||count.winning>report.covered||!(count.winning>0)||
    sum(count.branches)!==count.winning||sum(count.sheets)!==count.winning||
    Object.keys(w.arms).length!==groups.length)throw Error('Invalid final wall census')
  let cursor=0
  const result={}
  for(const key of groups){
    const arm=w.arms[key],eligible=count.eligible[key]??0
    if(!arm||arm.eligible!==eligible||eligible>count.winning||eligible<0||
      !eligible!==!!arm.skipped)throw Error('Missing wall intervention '+key)
    if(!eligible){result[key]={skipped:true,eligible:0};continue}
    if(!Number.isInteger(arm.pixels)||arm.pixels<0||arm.pixels>eligible||arm.changed?.length!==4||
      arm.changed.some(n=>!(n>=0&&n<=arm.pixels))||key==='all'&&arm.pixels!==count.winning)
      throw Error('Invalid affected wall pixel count')
    if(arm.spill){
      if(!(arm.spill.pixels>0&&sum(arm.spill.branches)===arm.spill.pixels&&
        arm.spill.pixels<=count.winning-eligible))throw Error('Invalid wall spill')
      result[key]={...arm,rejected:'Material omission changed other wall branches'}
      continue
    }
    const pairs=[]
    for(let i=0;i<rounds;i++){
      const rows=w.rows.slice(cursor,cursor+4)
      cursor+=4
      if(rows.length!==4||rows.some((r,j)=>r.key!==key||r.omit!==(j===1||j===2)||r.calls!==calls||
        !(Number.isFinite(r.elapsedMs)&&r.elapsedMs>0&&r.submitMs>=0&&r.submitMs<=r.elapsedMs)))
        throw Error('Incomplete wall sample for '+key)
      const [a,b,c,d]=rows
      const stockMs=(a.elapsedMs+d.elapsedMs)/2,omitMs=(b.elapsedMs+c.elapsedMs)/2
      pairs.push({stockMs,omitMs,savedMs:stockMs-omitMs,driftMs:Math.abs(a.elapsedMs-d.elapsedMs),
        submitDifferenceMs:(a.submitMs+d.submitMs-b.submitMs-c.submitMs)/2})
    }
    result[key]={...arm,pairs,meanSavedMs:pairs.reduce((a,b)=>a+b.savedMs,0)/rounds,
      minSavedMs:Math.min(...pairs.map(p=>p.savedMs)),maxSavedMs:Math.max(...pairs.map(p=>p.savedMs))}
  }
  if(cursor!==w.rows.length)throw Error('Extra wall samples')
  return {census:count,result,limits:'One pose on an instrumented shader. Surviving MRT pixels exclude overdraw and helper lanes. Omission times include draw submission and synchronized completion. Groups overlap and cannot be summed. No visual approval or FPS prediction.'}
}
