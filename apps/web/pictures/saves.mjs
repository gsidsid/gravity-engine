import { readFileSync,writeFileSync } from 'node:fs'
const R=new URL('../src/',import.meta.url).pathname
const g=await import(R+'pkg/gravity.js');g.initSync({module:readFileSync(R+'pkg/gravity_bg.wasm')})
const replies=[];globalThis.self={postMessage:r=>replies.push(structuredClone(r))}
await import(R+'sandbox/simulation/flight.worker.ts')
const S=await import(R+'sandbox/simulation/schema.ts'),{unit,scale,add,mag,local,surfaceVelocity}=await import(R+'sandbox/simulation/frames.ts')
const send=async d=>{await self.onmessage({data:structuredClone(d)});const r=replies.pop();if(r.kind==='error')throw Error(r.message);return r}
const file=new URL('saves.json',import.meta.url),out=process.argv[2]?JSON.parse(readFileSync(file)):{}
const H=t=>t.craft.altitude_m-t.air.ground_m
for(const [name,m,h,v,place] of [['ice10','ice',10,0],['dune10','dune',10,0],['forest10','forest',10,0],['ocean10','ocean',10,0],['ice30','ice',30,70],['dune30','dune',30,70],['forest30','forest',30,70],['ocean30','ocean',30,70],['meadow10','meadow',10,0],['meadow30','meadow',30,70],
 ['gsand10','dune',10,0,[-23.188,52.9814]],['gpan10','dune',10,0,[25.8649,-104.7515]],['gstone10','dune',10,0,[26.2901,-124.8136]],['gmeadow10','meadow',10,0,[42.2281,-139.4487]],['gnorth10','ice',10,0,[66,30]],['gsnow10','ice',10,0,[-52.186,39.852]],['gtropic10','forest',10,0,[-4.342,-137.086]]].filter(r=>!process.argv[2]||r[0].startsWith(process.argv[2]))){
 let t=(await send({kind:'reset',setup:{...S.preset(m),vehicle:'kestrel',...place?{globe:true,seed:2026,place:place.map(v=>Math.round(v*1e6))}:{}}})).tick
 try{ for(let i=0;i<40&&!t.air;i++)t=(await send({kind:'pilot',dt:.1,axes:[0,0,0],assist:true,throttle:0,samples:false})).tick; if(!t.air)throw Error('no air, alt '+t.craft.altitude_m)
 const f=local(t.craft.state.position_m)
 const at=async(alt)=>{const s=S.saveFrame(t),r=mag(t.craft.state.position_m);const up=unit(t.craft.state.position_m);
  const pos=scale(up,S.RADIUS+t.air.ground_m+alt);const sp=7.2921159e-5
  s.craft={...s.craft,position_m:pos};const w=surfaceVelocity({...s.craft,velocity_m_s:[0,0,0]}).map(x=>-x)
  s.craft.velocity_m_s=add(w,scale(f.east,v));s.air=undefined;delete s.air
  if(s.systems)s.systems.switches={...s.systems.switches,down:h<20};return s}
 // Look for level ground near the site, then note the ground around it.
 const base=t.craft.state.position_m;const probe=async(e,n)=>{const g=structuredClone(S.saveFrame(t));delete g.air
  const p0=add(base,add(scale(f.east,e),scale(f.north,n)));g.craft={...g.craft,position_m:scale(unit(p0),S.RADIUS+2600)};g.craft.velocity_m_s=surfaceVelocity({...g.craft,velocity_m_s:[0,0,0]}).map(x=>-x)
  await send({kind:'restore',save:g});return (await send({kind:'pilot',dt:.001,axes:[0,0,0],assist:true,throttle:0,samples:false})).tick.air.ground_m}
 let best,score=1e9
 for(const [e,n] of [[0,0],[150,0],[-150,0],[0,150],[0,-150],[150,150],[-150,150],[150,-150],[-150,-150],[300,0],[-300,0],[0,300],[0,-300],...[500,800,1200].flatMap(r=>[0,1,2,3,4,5,6,7].map(k=>[r*Math.cos(k*Math.PI/4),r*Math.sin(k*Math.PI/4)]))]){
  const g=[];for(const [a,b] of [[0,0],[35,0],[-35,0],[0,35],[0,-35],...(v?[[70,0],[140,0]]:[])])g.push(await probe(e+a,n+b))
  const k=Math.max(...g)-Math.min(...g)+Math.hypot(e,n)*.005;if(process.env.V)console.log(e,n,k);if(k<score){score=k;best=[e,n,g[0]]}}
 const [e,n,g0]=best,p1=add(base,add(scale(f.east,e),scale(f.north,n)))
 const around={};for(const [x,z] of [[-24,22],[-30,26],[26,30],[-45,20],[-20,-40],[0,45],[-60,12],[40,-30]])around[x+','+z]=(await probe(e+x,n-z))-g0
 const save=structuredClone(S.saveFrame(t));delete save.air
 save.craft={...save.craft,position_m:scale(unit(p1),S.RADIUS+g0+h+4.1)};save.craft.velocity_m_s=add(surfaceVelocity({...save.craft,velocity_m_s:[0,0,0]}).map(x=>-x),scale(f.east,v))
 if(save.systems)save.systems.switches={...save.systems.switches,down:h<20}
 let q=(await send({kind:'restore',save})).tick,seen=[]
 for(let i=0;i<30;i++){q=(await send({kind:'pilot',dt:.1,axes:[0,0,0],assist:true,throttle:0,samples:false})).tick;if(i%10==9)seen.push(H(q).toFixed(1))}
 {const w=q.air.environment;console.log(name,'dust',w.dust_kg_m3?.toExponential(2),'sight',(w.visibility_m/1000).toFixed(1),'wind',Math.hypot(w.wind_m_s[0],w.wind_m_s[2]).toFixed(1),'K',w.temperature_k.toFixed(0),'cloud',w.cloud.toFixed(2),'rain',w.rain_mm_h)}
 out[name]={mission:m,save:JSON.parse(JSON.stringify(save)),around,at:[e,n]}
 console.log(name,'spread',score.toFixed(1),best.map(x=>x.toFixed(0)).join(),seen.join(' '),JSON.stringify(Object.values(around).map(x=>+x.toFixed(1))))
 }catch(e){console.log(name,e.stack.slice(0,300))}
}
writeFileSync(new URL('saves.json',import.meta.url),JSON.stringify(out))
