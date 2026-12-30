// Hosted-only dedicated trace proof. The floor is a real two-triangle
// leaf beneath a translated chart origin. Use the production BVH walk
// and exact vertex sag, not a plane intersection as a substitute for it.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {root,library} from '../terrace/load.mjs'
import {bench,save} from './chromeShelf.mjs'
const src=path=>readFileSync(new URL(path,root),'utf8')
const {viewTraversal}=await library('../light/trace.ts')
const shader=src('light/passes.ts'),port=src('port/finish.ts')
const motion=src('light/motion.ts').match(/export const restless\s*=\s*(\d+)/)?.[1]
assert.equal(motion,'31')
assert(port.includes('worldPos.y-=fall(worldPos.xyz)'))
const fall=src('land/curve.ts').match(/float fall\(vec3 at\)\{.*?\}/)?.[0]
assert(fall)
const i=shader.indexOf('  vec3 from=rayOrigin(P,P+N*lift+V*lift*.5,code);')
const j=shader.indexOf('  float sun=0.;',i)
assert(i>0&&j>i)
const actual=shader.slice(i,j).replace('${restless}',motion)
assert(actual.includes('streetLens.x')&&actual.includes('chartBend'))
const main=`
precision highp float;
precision highp int;
uniform vec3 datum;
uniform vec2 streetLens;
uniform float activeWeb;
out vec4 result;
`+viewTraversal+'\n'+fall.replace('BEND','chartBend')+`
void main(){
  int code=int(gl_FragCoord.x);
  float row=gl_FragCoord.y;
  float height=.149+.0317*row;
  vec3 P=datum+vec3(.3*cos(row),height,.38*sin(row));
  P.y-=fall(P);
  traceStatic=activeWeb>.5;
  vec3 V=normalize(vec3(-.1,.2,-.7));
  vec3 N=normalize(vec3(1.,.19*sin(.6*row),-.38));
  float lift=.0097;
  vec3 legacy=rayOrigin(P,P+N*lift+V*lift*.5,code);
  vec3 ground=rayOrigin(P,P+N*lift+V*lift*.5,0);
  ${actual}
  vec3 ray=normalize(vec3(sin(row),-.21-row*.012,cos(row)));
  Hit sampled=castRay(from,ray,96.);
  Hit old=castRay(legacy,ray,96.);
  bool selected=code>=248&&streetLens.x>.01&&activeWeb>.5;
  vec3 truth=selected?ground:legacy;
  float measured=sampled.solid<0?-1.:sampled.t;
  float previous=old.solid<0?-1.:old.t;
  result=vec4(length(from-truth),from.y-legacy.y,measured,previous);
}`
const report=await bench(page=>page.evaluate(({src})=>{
  const {program,draw,colour,pixels,gl}=lab,P=program(src)
  const store=new Float32Array(2048*4)
  store.set([
    -40,-.125,-40,-34,  40,.125,40,-1,
    58,22,58,0,  59,26,59,0,
    1,0,0,0,  0,1,0,0,  0,0,1,0, -67,1,1,0,
    -40,0,-40,0,  0,0,80,.7,  80,0,0,0,
    40,0,40,0,  0,0,-80,.7,  -80,0,0,0])
  const web=colour(2048,1,{type:gl.FLOAT,bytes:store,linear:false})
  const W=256,H=48,T=colour(W,H)
  let moved=0,restored=0,external=0,drift=0,leak=0,err=0,worst=0
  const rows=[]
  const views=[[-5006.66,39.26,850.06],[-4594.1,40.46,1061.8],[-4567.95,-122.58,-11190.03],[0,0,0]]
  for(const [x,y,z]of views)for(const radius of [1e6,6371e3])for(const theta of [0,1.704]){
    const s=Math.sin(theta),c=Math.cos(theta),toSite=[c,0,-s,0, 0,1,0,0, s,0,c,0, -(x*c+z*s),-y,z*-c+x*s,1]
    const site={datum:[x,y,z],roots:[0,0,0,1],toSite,streetRise:0,chartBend:.5/radius}
    let reach=0,n=0,recover=0
    for(const [activeWeb,amount]of [[1,1],[1,.011],[1,.01],[1,0],[0,1]]){
      const values=pixels(draw(P,T,{web},{...site,activeWeb,streetLens:[amount,0]}))
      for(let j=0;j<H;j++)for(let code=0;code<W;code++){
        const k=(j*W+code)*4
        const [shift,difference,hit,old]=values.subarray(k,k+4)
        if(!Number.isFinite(shift+difference+hit+old))throw Error('nonfinite trace')
        drift=Math.max(drift,shift)
        if(code<248||!activeWeb||amount<=.01){
          external++
          leak=Math.max(leak,Math.abs(difference),Math.abs(hit-old))
          continue
        }
        n++
        const row=j+.5
        const fall=((x+.3*Math.cos(row))**2+(z+.38*Math.sin(row))**2)/(2*radius)
        err=Math.max(err,Math.abs(difference-fall)/Math.max(1,fall))
        if(hit<=0||hit>=96)throw Error('missed loaded road '+[x,y,z,j,code,hit,difference])
        const ny=.19*Math.sin(.6*row),lift=.0097*(ny/Math.hypot(1,ny,-.38)+.1/Math.hypot(-.1,.2,-.7))
        const height=.149+.0317*row+lift
        const depth=hit*(.21+row*.012)/Math.hypot(1,.21+row*.012)
        worst=Math.max(worst,Math.abs(depth-height))
        if(old<0){restored++;recover++}
        if(difference>.001)moved++
        reach=Math.max(reach,difference)
      }
    }
    rows.push({x,z,radius,theta,n,reach,recover})
  }
  return {moved,restored,external,drift,leak,err,worst,rows}
},{src:main}))
save('fenderRoot',report)
console.table(report.rows)
console.log({...report,rows:undefined})
assert(report.moved>9000&&report.restored>9000)
assert(report.drift===0&&report.leak===0&&report.external>800000,'other receiver changed')
assert(report.worst<.0016&&report.err<.0011,'height or cast error')
