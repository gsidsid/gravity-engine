// Shared inputs for --contact in terrain-shader.mjs. Reproduce the parked
// 2 m tile grid and height ledger surrounding the moving 25 cm footprint.
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { contactHeights } from './terrain-heights.mjs'

export async function addContact(input, shots, {load, bytes, engine, key, land, geometry, unpack, tile}) {
  const { refine } = await load('land/detail')
  const { grain,look } = await load('view/detail')
  const { permits } = await load('land/climate')
  const { finest,spacing,coarsened,cell } = await load('land/tile')
  const { insets,span,insetColumn,insetWidth,below,width,height } = await load('land/footing')
  const { contactWater } = await load('renderer/contactWater')
  const { quads,tiles,uniforms,viewport }=input
  const step=spacing(finest), size=step*quads
  tiles.length=shots.length=0
  const drawn=[],labels=insets(span)
  for(let z=-2;z<2;z++)for(let x=-2;x<2;x++){
    const own=tile(finest,x,z), far=coarsened(own,own,tile(finest+1,x>>1,z>>1))
    if(!permits('WARM_TILE',own,far))throw Error('Unexpected cold tile')
    labels.add(own,tiles.length)
    drawn.push(own)
    const fields=['normal','climate','pasture','arid','earth','state','shape','burnt',...Object.keys(far)]
    tiles.push({level:finest,x,z,tileAt:[x*size,z*size,size],heights:bytes(own.heights),
      columns:Object.fromEntries(fields.map(k=>[k,bytes(own[k]??far[k])]))})
  }
  const patch=unpack(engine.landscape(key,true,0,0))
  const {east,south}=patch, n=east.length
  const {height:around}=contactHeights(tile,quads,cell,[[0,0]])
  const high=refine(land,geometry,patch,around)
  if(!high.nested||n!==257)throw Error('Expected nested contact packet')
  for(let k=0;k<high.heights.length;k++)high.position[3*k+1]=patch.vertices[4*k]
  const writes=[],map=new Float32Array(span*span)
  const write=(values,x,z,w,h)=>writes.push([x,z,w,h,bytes(values)])
  for(const [index,page] of labels.parents)map[index]=-1-page
  write(map,0,below,span,span)
  write(labels.labels,insetColumn,below,insetWidth,labels.labels.length/insetWidth)
  const water=contactWater(write)
  water.show(drawn)
  water.place(east[0],south[0])
  const contactBounds=[east[0],south[0],east[n-1],south[n-1]]
  uniforms.aperture=contactBounds.map((a,i)=>a+(i<2?.19:-.19))
  uniforms.contactBounds=contactBounds
  const attrs={position:'position',normal:'normal',uv:'uv',climate:'climate',pasture:'grass',
    arid:'mineral',earth:'earth',state:'state',burnt:'burnt'}
  input.contact={width,height,writes,indices:bytes(high.indices),
    columns:Object.fromEntries(Object.entries(attrs).map(([k,v])=>[k,bytes(high[v])]))}
  if(input.contactMaterial) {
    const {contactProbe}=await import('./terrain-contact-climate.mjs')
    contactProbe(high,drawn,bytes,contactWater,input)
  }
  input.contact.rings=input.rings.map(cells=>{
    const side=n-1, inner=side-2*cells
    return {cells,side,triangles:2*(side*side-inner*inner),innerRadius:east[n>>1]-east[cells]}
  })
  const center=high.heights[(n*n-1)/2]
  if(input.faces){
    const {addFaces}=await import('./terrain-faces.mjs')
    const {contactAtlas}=await load('land/footing')
    const {fall}=await load('land/curve')
    const atlas=contactAtlas(map,labels)
    drawn.forEach((t,i)=>atlas.update(i,t))
    const ledger=atlas.range(east[0],south[0])
    if(!ledger)throw Error('Missing contact envelope')
    return addFaces(input,shots,{bytes,high,ledger,center,fall})
  }
  const model=Matrix.Translation(0,-center,0)
  for(const [label,eye,aim,fov,contactShare] of [
    ['near',[0,3,0],[2,0,12],1.08,1],
    ['cockpit',[.8,8,0],[0,4,75],1.08,1],
    ['follow',[0,24,-55],[0,6,20],.75,1],
    ['turn',[52,18,22],[-21,4,-11],.75,1],
    ['oblique',[-36,40,37],[23,0,-60],.6,.85],
    ['landing',[0,59,4],[0,0,0],.75,1],
    ['rim',[45,22,0],[128,0,17],.37,1],
    ['rear',[-28,39,31],[0,1,-112],.75,.5],
    ['rising',[-10,120,62],[0,0,0],.92,.35],
    ['retract',[0,170,-80],[0,0,20],.92,0],
    ['zoom',[40,160,-340],[0,0,0],.75,1],
    ['far',[0,340,-780],[0,0,0],.75,1],
  ]){
    // The horizon and the open side of the rim fill the original
    // cockpit and rim centre crops. Aim those crops at real registered
    // vertices of the patch, without moving the observer or changing FOV.
    if(input.contactMaterial&&viewport[0]!==input.width&&(label==='cockpit'||label==='rim')){
      const {patchHeight}=await load('land/morph')
      const {fall}=await load('land/curve')
      const [x,z]=label==='cockpit'?[0,76]:[124,16]
      const i=east.indexOf(x),j=south.indexOf(z)
      if(i<0||j<0)throw Error('Missing aim vertex')
      const source=drawn.find(t=>!t.x&&!t.z).heights
      const target=patchHeight(high.position[(i+j*n)*3+1],()=>source[x/step+z/step*(quads+1)],
        x,z,contactBounds,contactShare)
      aim[0]=x
      aim[1]=target-center-fall(Math.hypot(x,z))
      aim[2]=z
    }
    look(fov,viewport[1])
    const view=Matrix.LookAtRH(Vector3.FromArray(eye),Vector3.FromArray(aim),Vector3.Up())
    const near=label==='cockpit'?.035:Math.max(.12,Math.hypot(...eye)*.001)
    const projection=Matrix.PerspectiveFovRH(fov,viewport[0]/viewport[1],near,52000)
    const order=tiles.map((t,i)=>({i,d:Math.hypot((t.x+.5)*size-eye[0],(t.z+.5)*size-eye[2])}))
      .sort((a,b)=>a.d-b.d).map(t=>t.i)
    for(let light=0;light<(input.contactMaterial?input.lights.length:1);light++){
      shots.push({label,order,light,fov,cameraPosition:eye,aim,contactShare,near,world:Array.from(model.m),
        worldViewProjection:Array.from(model.multiply(view).multiply(projection).m),
        eased:[0,0,0,0],detailGrain:grain(),glimpse:light===1?[1,.86,.56,.43]:[0,0,0,0]})
    }
  }
}

export function summarizeContact(rows) {
  const summary={}
  for(const key of Object.keys(rows[0].work))summary[key]=rows.reduce((sum,r)=>sum+r.work[key],0)
  return {...summary,avoidedFraction:1-summary.contactFirst/summary.tilesFirst}
}
