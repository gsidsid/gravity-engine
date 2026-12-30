import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import type { V } from '../../vessel/geometry'
import type { Prototype, Streets } from '../../urban/batches'
import type { Eye } from '../../metropolis/intercity'
import type { Section } from './traffic'
import type { Span } from './survey'
import { wearing } from './steel'

type Yard=Pick<Streets,'part'|'request'|'stand'|'visible'>
const near=186,medium=1180
const approach=near+32,preview=medium+92

/** The traffic survey owns 2.56 km sections. Restrict expensive pressed
 * hardware to short groups of intact spans. Count a short return as 16 m
 * because it has more folds per metre than a tangent. No new joints. */
export function railRuns(spans:Span[]){
  const slices:Span[][]=[]
  let run:Span[]=[],cost=0
  for(const span of spans){
    const next=Math.max(16,span.a.length)
    if(cost+next>248.001&&run.length){
      slices.push(run)
      run=[]
      cost=0
    }
    run.push(span)
    cost+=next
  }
  if(run.length)slices.push(run)
  return slices
}

function piece(spans:Span[],key:string,theme:PortTheme,origin:V){
  const a=spans[0].a,b=spans[spans.length-1].b
  const x=(a.x+b.x)/2,y=(a.y+b.y)/2,z=(a.z+b.z)/2
  let r=Math.hypot(b.x-x,b.y-y,b.z-z)
  for(const {a:p} of spans)r=Math.max(r,Math.hypot(p.x-x,p.y-y,p.z-z))
  // Yield between fabrication steps on transient models. Keep the exact
  // parent datum so adjoining mixed-detail end cuts quantise identically.
  const model=(lod:number)=>function* (g:Works){
    for(const span of spans){
      wearing(g,theme,[span],origin,lod)
      yield
    }
  }
  return {spans,x,y,z,radius:r+21,range:Infinity,visible:false,
    midKey:key+'/1',fineKey:key+'/2',mid:model(1),fine:model(2)}
}

function distance(eye:Eye,spans:Span[]){
  let best=Infinity
  for(const {a,b} of spans){
    const x=eye.x-a.x,z=eye.z-a.z
    const u=Math.min(a.length,Math.max(0,x*a.dx+z*a.dz))
    const h=eye.y-a.y-(b.y-a.y)*u/a.length
    best=Math.min(best,(x-u*a.dx)**2+(z-u*a.dz)**2+h*h)
  }
  return Math.sqrt(best)
}

/** Each frame uses either one continuous horizon mesh or a complete
 * set of visible short spans. Never cover the tar with a second skin. */
export function railBatch(streets:Yard,theme:PortTheme,batch:Section,i:number,horizon:Prototype[]){
  const {x,y,z}=batch,origin:V=[x,y,z],key='Orbital '+i
  const distant=streets.part(key+'/0',g=>wearing(g,theme,batch.spans,origin,0))
  horizon.push(distant)
  const pieces=railRuns(batch.spans).map((spans,j)=>piece(spans,key+'.'+j,theme,origin))
  const stand=(p:Prototype)=>streets.stand(p,x,y,z,1,0)
  return (eye:Eye,bound:number)=>{
    if(bound>=preview)return stand(distant)
    let nearest=Infinity
    for(const p of pieces){
      p.range=distance(eye,p.spans)
      nearest=Math.min(nearest,p.range)
    }
    if(nearest>=preview)return stand(distant)

    // An orbital is 2.56 km long. Don't withhold the rails under the
    // tyres until a distant run behind the driver has uploaded. Still
    // request those runs in case the driver turns around. Cap the spread
    // of priorities for the visible set so its last member cannot starve
    // behind an entire district of medium-distance street furniture.
    let complete=true
    const spread=Math.min(125,8+nearest*.39)
    const decks:Prototype[]=[]
    for(const p of pieces){
      const deck=streets.part(p.midKey,p.mid,true)
      p.visible=nearest<medium&&streets.visible(p.x,p.y,p.z,p.radius)
      const offset=Math.max(0,p.range-nearest)
      const priority=nearest+(p.visible?spread*offset/(offset+127):Math.min(125,17+offset*.18))
      if(!streets.request(deck,priority)&&p.visible)complete=false
      decks.push(deck)
    }
    if(!complete||nearest>=medium)return stand(distant)
    for(let j=0;j<pieces.length;j++){
      const p=pieces[j]
      if(!p.visible)continue
      if(p.range<approach){
        const fine=streets.part(p.fineKey,p.fine,true)
        if(streets.request(fine,p.range+11)&&p.range<near){
          stand(fine)
          continue
        }
      }
      stand(decks[j])
    }
  }
}
