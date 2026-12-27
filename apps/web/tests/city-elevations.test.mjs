// Inspect the actual far-view mesh, its winding and the corresponding texels
// at each side of a test building. No browser, scene or terrain generation.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { registerHooks } from 'node:module'

const root=new URL('../src/sandbox/',import.meta.url)
const hooks=registerHooks({
  resolve(name,context,next){
    if(context.parentURL?.startsWith(root.href)&&name.startsWith('.')){
      if(name.endsWith('.json'))return {...next(name,context),importAttributes:{type:'json'}}
      if(!name.endsWith('.ts'))name+='.ts'
    }
    return next(name,context)
  },
})
const { Works, tile }=await import('../src/sandbox/port/kit.ts')
const { metal }=await import('../src/sandbox/port/metalwork.ts')
const { survey, album, size, pages, roofSurface }=await import('../src/sandbox/urban/daylight/roofs.ts')
const { elevationFace }=await import('../src/sandbox/urban/daylight/elevations.ts')
hooks.deregister()

test('each direction sees its own material, glazing and reveals including the last atlas cell',()=>{
  const plan=album()
  assert.equal(plan.length,size*size*pages*4)
  const model=new Works()
  const top=[[-20,15,-12],[20,15,-12],[20,15,12],[-20,15,12]]
  const walls=top.map((a,i)=>{
    const b=top[(i+1)%4]
    return [a,b,[b[0],0,b[2]],[a[0],0,a[2]]]
  })
  const normals=[[0,0,-1],[1,0,0],[0,0,1],[-1,0,0]]
  const masonry=metal.grit(0x929967)
  model.g.face(walls[0],metal.satin(0xdb3b17),normals[0])
  model.g.face(walls[1],metal.enamel(0x5268af),normals[1])
  model.sheet(tile.windows,0xffffff,walls[2],normals[2])
  model.g.face(walls[3],metal.glass(),normals[3])
  model.g.face(top,masonry,[0,1,0])
  // A service core obscures the middle bays of the southern windows.
  model.g.box(metal.carbon(),[0,6,12.5],[8,12,1])
  for(const slot of [0,15,16,177,255]){
    const study={slot,width:20,depth:13,height:15}
    survey(plan,model,study)
    const distant=new Works()
    for(let i=0;i<4;i++)elevationFace(distant,walls[i],normals[i],i,masonry,study)
    roofSurface(distant,top,masonry,study)
    const {uv,pos,norm}=distant.g.content()
    const at=(face,s=.5,t=.5)=>{
      const offset=face*8
      const u=uv[offset]*(1-s)+uv[offset+2]*s
      const v=uv[offset+1]*(1-t)+uv[offset+5]*t
      const x=Math.floor(size*(u+1.46)/.43),y=Math.floor(size*pages*(-v-(face===4?32:34)))
      assert.ok(x>=0&&x<size&&y>=0&&y<size*pages)
      const k=(y*size+x)*4
      return [...plan.slice(k,k+4)]
    }
    assert.deepEqual(at(0),[219,59,23,0])
    assert.deepEqual(at(1),[82,104,175,0])
    assert.equal(at(2)[3],0)
    assert.ok(at(2,.2)[3]>100)
    assert.ok(at(3)[3]>180)
    assert.deepEqual(at(4),[146,153,103,255])
    for(let k=0;k<distant.g.idx.length;k+=3){
      const [a,b,c]=distant.g.idx.slice(k,k+3).map(i=>3*i)
      const [x,y,z]=[0,1,2].map(i=>pos[b+i]-pos[a+i])
      const [p,q,r]=[0,1,2].map(i=>pos[c+i]-pos[a+i])
      assert.ok((y*r-z*q)*norm[a]+(z*p-x*r)*norm[a+1]+(x*q-y*p)*norm[a+2]<0)
    }
  }
})
