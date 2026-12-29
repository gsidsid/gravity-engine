import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from '../../../tests/gpu-fixture.mjs'

// Independent scalar implementation of the original cell and gradient
// fields. In particular check the phase at map seams, corner slices and
// off-centre voxels so a rotated, constant or repeated volume cannot pass.
function reference(field, [x,y,z], size) {
  const add = (v, t) => v.map((c,i) => c+(Array.isArray(t)?t[i]:t))
  const fract = n => n-Math.floor(n)
  const clamp = n => Math.min(1,Math.max(n,0))
  function chance(c,n) {
    const v = c.map((q,i) => Math.imul(((q%n)+n)%n+[n*7,3,11][i],1664525)+1013904223)
    for (let pass=0;pass<2;pass++) {
      for (let k=0;k<3;k++) v[k]=(v[k]+Math.imul(v[(k+1)%3],v[(k+2)%3]))>>>0
      if (!pass) for (let k=0;k<3;k++) v[k]^=v[k]>>>16
    }
    return v.map(q=>(q>>>8)/16777216)
  }
  function noise(p,n,gradient) {
    const base = p.map(t=>Math.floor(n*t)), f=p.map(t=>fract(n*t))
    let total=gradient?0:9
    const u=f.map(t=>t**3*(t*(t*6-15)+10))
    for(let i=gradient?0:-1;i<=1;i++) for(let j=gradient?0:-1;j<=1;j++) for(let k=gradient?0:-1;k<=1;k++) {
      const o=[i,j,k], random=chance(add(base,o),n)
      if (gradient) {
        const slope=random.reduce((s,t,b)=>s+(2*t-1)*(f[b]-o[b]),0)
        total+=slope*o.reduce((w,b,d)=>w*(b?u[d]:1-u[d]),1)
      } else total=Math.min(total,random.reduce((s,t,b)=>s+(o[b]+t-f[b])**2,0))
    }
    return gradient?total:1-Math.min(1,Math.sqrt(total))
  }
  const p=[(x+.5)/size,(y+.5)/size,field===2?.37:(z+.5)/size]
  const puffs=(v,n)=>.6*noise(v,n)+.27*noise(add(v,.31),2*n)+.13*noise(add(v,.67),4*n)
  const swirl=(v,n)=>clamp(.5+.72*[0,1,2,3].reduce((s,i)=>s+.55*noise(add(v,.17*i),n*2**i,true)/2**i,0))
  if(field===0)return [clamp(.62*(puffs(p,4)+swirl(p,4))-.02),puffs(add(p,.2),9),puffs(add(p,.4),20),swirl(add(p,.6),8)]
  if(field===1)return [puffs(p,5),swirl(p,6),puffs(add(p,.5),12),1]
  const bend=[swirl(add(p,.1),5)*.09,swirl(add(p,.7),5)*.09,0]
  return [puffs(add(p,bend),9),swirl(p,3),noise(add(add(p,bend),.21),6),puffs(add(add(p,bend.map(t=>.4*t)),.5),23)]
}

// node apps/web/src/sandbox/sky/generation.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('cloud compute reproduces the atmospheric fields and every mip level', async () => {
    const result = await withGPU(async () => {
      const { scene, read } = window.fixture
      const { createCloudscape } = await import('/src/sandbox/sky/noise.ts')
      const clouds = createCloudscape(scene)
      for (let i=0;!clouds.ready&&i<3000;i++) await new Promise(resolve=>setTimeout(resolve,10))
      if (!clouds.ready) throw Error('Cloud compute did not finish')
      const results=[]
      for (const field of [clouds.base,clouds.fine,clouds.map]) {
        const t=field.getInternalTexture()._hardwareTexture.underlyingResource
        const n=t.width, m=n-1, z=t.depthOrArrayLayers-1
        const probes=[[0,0,0],[m,m,z],[0,m,z],[m,0,0],[n>>1,n>>1,z>>1],[n>>2,9,z>>2],[21,n-13,z?41:0]]
        const cells=[]
        for(const [x,y,layer] of probes)cells.push([...await read(t,{x,y,z:layer,width:1,height:1})])
        const levels=[]
        for(let level=1;level<t.mipLevelCount;level++) {
          const lower=await read(t,{level:level-1,width:2,height:2})
          const upper=z?await read(t,{level:level-1,width:2,height:2,z:1}):lower
          const mean=Array.from({length:4},(_,i)=>[0,4,8,12].reduce((s,j)=>s+lower[i+j]+upper[i+j],0)/8)
          const sample=[...await read(t,{level,width:1,height:1})]
          levels.push({mean,sample})
        }
        results.push({n,probes,cells,levels})
      }
      return results
    }, undefined, { flight: false })
    for (const [i,{n,probes,cells,levels}] of result.entries()) {
      assert.equal(n,[128,64,512][i])
      assert.equal(levels.length, Math.log2(n))
      for (const [j,point] of probes.entries()) {
        const expected=reference(i,point,n)
        cells[j].forEach((v,k)=>assert.ok(Math.abs(v-255*expected[k])<=2,JSON.stringify({i,point,k,v,expected})))
      }
      for(const {mean,sample} of levels)
        sample.forEach((v,k)=>assert.ok(Math.abs(v-mean[k])<=2,JSON.stringify({i,mean,sample})))
      assert.ok(levels.at(-1).sample[0]>0)
    }
  })
