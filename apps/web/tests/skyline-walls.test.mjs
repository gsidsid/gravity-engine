import assert from 'node:assert/strict'
import test from 'node:test'
import { bindWalls, pairedWalls, wallIndices, wallMiddle } from '../src/sandbox/renderer/walls.ts'

function terraces(count = 3) {
  const position = [], normal = [], indices = [], panel = [], uv2 = []
  for (let i = 0; i < count; i++) {
    const corners = [[-60+6*i,-24+5*i],[79-7*i,-24+5*i],[79-7*i,31],[ -60+6*i,31]]
    for (const [side,dir] of [[0,0,-1],[1,1,0],[2,0,1],[3,-1,0],[4,0,0]].map(
      ([side,x,z]) => [side,[x,side===4?1:0,z]])) {
      const k = position.length/3
      for (let j = 0; j < 4; j++) {
        const [x,z] = corners[side===4 ? j : (side+(j===1||j===2?1:0))%4]
        position.push(x, i*12+(j<2||side===4?12:0), z)
        normal.push(...dir)
        panel.push(0,0,side===4?74:72,.36)
        uv2.push((x*.849+z*.749)/17.3, j===0?12:0)
      }
      for (const v of side===4?[0,1,2,0,2,3]:[0,2,1,0,3,2]) indices.push(k+v)
    }
  }
  return { data:{ position, normal, uv2, indices }, panel }
}

test('keep every roof and one face of each opposing pair, preserving winding', () => {
  for (const n of [1,2,3]) {
    const part=terraces(n), source=part.data.indices
    assert.ok(pairedWalls(part))
    const list=wallIndices(source)
    assert.equal(list.length,18*n)
    for (let k=0; k<n; k++) {
      assert.deepEqual(list.slice(k*18,k*18+12),source.slice(k*30,k*30+12))
      assert.deepEqual(list.slice(k*18+12,k*18+18),source.slice(k*30+24,k*30+30))
      for (let i=0; i<8; i++)
        assert.equal(wallMiddle(part.data,k*20+i),wallMiddle(part.data,k*20+(i&4)))
      for (let i=16;i<20;i++) assert.equal(wallMiddle(part.data,k*20+i),0)
    }
  }
})

test('retain the entire draw for non-vertical, mismatched, reversed or missing sides', () => {
  for (const change of [
    p=>p.data.position[3*23+2]++,
    p=>p.data.normal[3*19]++,
    p=>p.panel[4*28+2]++,
    p=>p.data.indices[30]=17,
    p=>p.data.indices.pop(),
    p=>p.data.normal[9]++,
    p=>{ for(let i=0;i<4;i++)p.data.position[3*i]*=-1 },
    p=>{p.panel=undefined},
  ]) {
    const p=terraces()
    change(p)
    assert.equal(pairedWalls(p),false)
  }
})

test('a rotating eye selects every visible wall of each offset tier across a chart rebase', () => {
  const {data}=terraces()
  const render=(yaw,angle,x,z,ortho=false)=>{
    const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(angle),s=Math.sin(angle)
    const m=[],camera={mode:ortho?1:0,globalPosition:{x:5000+x*a+z*b,z:-2000-x*b+z*a}}
    m[0]=a;m[2]=-b;m[8]=b;m[10]=a;m[12]=5000;m[14]=-2000
    const view=[]
    view[2]=-x*a-z*b;view[10]=x*b-z*a
    let eye
    bindWalls({updateFloat4(key,...args){assert.equal(key,'cityEye');eye=args}},
      {activeCamera:camera,getViewMatrix:()=>({m:view})},
      {metadata:{pairedWalls:true},getWorldMatrix:()=>({m})})
    const localX=(x-14*eye[2])*c-(z-38*eye[2])*s
    const localZ=(x-14*eye[2])*s+(z-38*eye[2])*c
    for(let i=0;i<60;i+=4) {
      const k=3*i,nx=data.normal[k],nz=data.normal[k+2]
      if(data.normal[k+1])continue
      const visible=nx*(localX-data.position[k]*eye[2])+nz*(localZ-data.position[k+2]*eye[2])>.0001
      const first=i%20>=8?i-8:i
      const ux=data.normal[3*first],uz=data.normal[3*first+2]
      const delta=(eye[0]-14*eye[2])*(c*ux+s*uz)+(eye[1]-38*eye[2])*(-s*ux+c*uz)
      const picked=first+(delta<wallMiddle(data,first)*eye[2]?8:0)
      if(visible)assert.equal(picked,i)
    }
  }
  for (const yaw of [-1.25,0,2.7]) for(const angle of [0,.21,1.46,2.9,4.77])
    for(let t=0;t<360;t+=3) {
      for (const r of [5,44,1700,53000]) render(yaw,angle,r*Math.cos(t),r*Math.sin(t))
      render(yaw,angle,Math.cos(t),Math.sin(t),true)
    }
})
