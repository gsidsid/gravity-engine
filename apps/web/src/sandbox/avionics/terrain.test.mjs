// node --test src/sandbox/avionics/terrain.test.mjs from apps/web
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderSurvey, unproject, contourInterval } from './terrain.ts'
import { depthScale, lens, maxRange, projector } from '../maneuver/lens.ts'
import { movePoint } from '../maneuver/chart.ts'
import { strokeRoute } from '../maneuver/trace.ts'
import { contours } from '../view/contours.ts'

const epsilon = (a, b, tol = 1e-4) => assert.ok(Math.abs(a-b) < tol, a+' vs '+b)
const grid = (x, z, height) => {
  const vertices = new Float32Array(x.length*z.length*4)
  z.forEach((s,j) => x.forEach((e,i) => { vertices[4*(i+j*x.length)] = height(e,s) }))
  return { east: Float64Array.from(x), south: Float64Array.from(z), vertices }
}
const plain = (h = 0) => {
  const axis = Array.from({length:41},(_,i)=>(i-20)*10)
  return { base: grid(axis,axis,()=>h), port: false }
}
const view = (settings = {}) => ({
  origin:[0,0,0], x:160, y:120, width:320, height:240,
  az:0, el:.57, factor:2, interval:contourInterval(2), radius:maxRange, ...settings,
})
function render(q, map) {
  const count = q.width*q.height
  const depth = new Float32Array(count), image = new Uint8ClampedArray(count*4)
  renderSurvey(q,map,image,depth)
  return {depth,image}
}

test('measured heights survive projection, tile edges, and inverse landing picks', () => {
  const axis = Array.from({length:65},(_,i)=>(i-32)*15)
  const terrain = (x,z) => 7 + x*.07 + z*.12
  const base = grid(axis,axis,terrain)
  for (const el of [.3,.61,Math.PI/2]) {
    const q = view({az:.48,el,origin:[-27,30,16]})
    const {depth} = render(q,{base})
    const project = projector(q,q.origin,{x:q.x,y:q.y,w:0,h:0})
    for (let y = 28; y < 215; y += 13) for (let x = 13; x < 312; x += 11) {
      const d = depth[y*q.width+x]
      assert.ok(Number.isFinite(d),'unbroken coverage across shared edges')
      const [east,h,south] = unproject(q,x+.5,y+.5,d)
      epsilon(h,terrain(east,south))
      const p = project([east,h,south])
      epsilon(x+.5,p.x)
      epsilon(y+.5,p.y)
      epsilon(d,(.5-p.z)*depthScale)
    }
  }
})

test('gentle dry land is distinguished from water, roofs and regional samples', () => {
  const q = view({el:Math.PI/2})
  const center = q.x + q.width*q.y
  const sample = map => {
    const {image,depth} = render(q,map)
    return { height:depth[center], rgb:image.slice(4*center,4*center+3) }
  }
  const field = plain(2)
  const land = sample(field)
  assert.equal(land.height,2)
  assert.ok(land.rgb[1] > land.rgb[2])
  const water = sample({...field,sea:4})
  assert.equal(water.height,4)
  assert.ok(water.rgb[1] < water.rgb[2])
  const building = sample({...field, site:{base:2,central:[[0,0,12,14,37]],districts:[]}})
  assert.equal(building.height,39)
  assert.ok(building.rgb[1] < building.rgb[2])
  const info = sample({base:grid([120,130],[120,130],()=>5),regional:field.base})
  assert.equal(info.height,2)
  assert.ok(info.rgb[1] < info.rgb[2])
  const fine = sample({...field,detail:grid([-10,10],[-10,10],()=>1)})
  assert.equal(fine.height,1,'a coarser patch must not cover a depression in the measured window')
})

test('a surface pan, reference slice and free look stop at the local ground', () => {
  const l = lens(), ship=[0,36,0], frame=(kind='surface')=>l.frame(
    {x:0,y:0,w:550,h:430},kind,ship,10,true,[ship],undefined,false,()=>42)
  frame()
  l.angle(0,-Math.PI)
  l.move([4,-200,8])
  l.command('level',-1e6)
  const f = frame()
  assert.ok(f.el > 0 && f.origin[1] >= 42 && f.level >= 42)
  l.release()
  l.command('front')
  assert.equal(frame().el,0)
  const side = view({el:0})
  const section = render(side,plain(0))
  assert.equal(section.depth[side.x+side.width*(side.y-1)],-Infinity)
  assert.equal(section.depth[side.x+side.width*side.y],0)
  frame('station')
  l.angle(1,-.52)
  assert.equal(frame('station').el,-.52,'free station inspection can still look up')
  const stopped = movePoint({p:[0,100,0],speed:0},true,0,1000,
    {...view(),ground:4,chart:plain(4),support:2.65})
  assert.equal(stopped.p[1],6.65)
})

test('a straight path behind an intervening ridge fades, while a landing selects its visible face', t => {
  const q = view({el:.52})
  const map = {base:grid([-200,-18,-8,8,18,200],[-200,-10,0,10,20,200],
    (x,z)=>Math.abs(x)<=8 && z===10 ? 26 : 0)}
  let renders = 0
  const prior = globalThis.document
  t.after(()=>{ if (prior) globalThis.document=prior; else delete globalThis.document })
  globalThis.document = {createElement(){return {getContext:()=>({
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}), putImageData(){renders++},
  })}}}
  const draws = []
  const canvas = {
    canvas:{width:640,height:480}, getTransform:()=>({a:2,d:2}),
    save(){},restore(){},drawImage(){},globalAlpha:1,
    beginPath(){},moveTo(){},lineTo(){},setLineDash(dash){this.dash=dash},
    stroke(){draws.push({alpha:this.globalAlpha,dash:this.dash})},
  }
  const project = projector(q,q.origin,{x:q.x,y:q.y,w:0,h:0})
  const plate = contours()
  const paint = ()=>plate.draw(canvas,map,project,q.origin,q,maxRange,true,.8,q.origin)
  const relief = paint()
  paint()
  assert.equal(renders,1,'a stable or paused view reuses the prior plate')
  const concealed = project([0,0,-9])
  assert.ok(relief.hidden(concealed))
  assert.ok(!relief.hidden(project([0,30,-9])))
  assert.ok(!relief.hidden(project([45,0,-9])))
  strokeRoute(canvas,[project([-45,1,-9]),project([45,1,-9])],60,relief,'white',1.5)
  assert.ok(draws.some(s=>s.alpha < .3 && s.dash.length))
  assert.ok(draws.some(s=>s.alpha > .6 && !s.dash.length))
  const start = [45,0,-9], marker = project(start)
  const landed = movePoint({p:start,speed:0,land:true},false,concealed.x-marker.x,concealed.y-marker.y,
    {...q,ground:0,chart:map,screen:project,pick:relief.pick,plane:'horizontal'})
  assert.equal(landed.land,true)
  assert.ok(landed.p[2]>10 && landed.p[2]<20)
  epsilon(landed.p[1],2.6*(20-landed.p[2]))
  epsilon(project(landed.p).x,concealed.x,.5)
  epsilon(project(landed.p).y,concealed.y,1.5)
  plate.dispose()
})
