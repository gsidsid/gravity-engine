export const concoursePlan={
  arcade:{halfX:76,halfZ:48,height:80},
  exchange:{halfX:84,halfZ:54,height:128}
} as const
export type Design=keyof typeof concoursePlan
export type Interchange={
 design:Design
 /** Centre of the track crossing. Finished forecourt level, in site metres. */
 x:number; z:number; base:number
 /** Radians clockwise. Positive rotation takes local +X towards +Z. */
 turn:number; seed:number
 /** Open promenade on west and east, in local order. */
 links?:readonly [boolean,boolean]
 /** Extension below grade for a hillside site, in metres. */
 embed?:number
}
export const rail=11.434
export const floor=12.6
export const walk=13.2
export const edge=6.66
export const signs=[-1,1]
// The five actual pieces that touch the terrain. The cantilevered bridge,
// roof and two chamfered corners opposite the towers may overhang a slope.
// Coordinates are along and across the rails, independent of the compass.
export function foundations(design:Design){
 const {halfZ}=concoursePlan[design]
 return [
   {x:0,z:0,rx:67.72,rz:25.14,cut:8.27},
   ...signs.map(s=>({x:0,z:s*(halfZ+24.85)/2,rx:25.24,rz:(halfZ-24.85)/2,cut:6.35})),
   ...signs.map(s=>({x:s*41.54,z:s*35.77,rx:24.66,rz:11.93,cut:4.38}))
 ]
}

type Stop=Pick<Interchange,'x'|'z'|'turn'|'seed'>&{y:number}
type Ground=(x:number,z:number)=>number

// A rail stop fixes the platform datum. Never move a platform away from
// the train to conceal a high ridge. Survey each octagon at its vertices,
// changes of width, and six metre or finer intervals along both axes.
export function surveyConcourse(stop:Stop,design:Design,ground:Ground,links?:Interchange['links']){
 const {x,z,turn,seed,y}=stop, base=y-rail
 const s=Math.sin(turn),c=Math.cos(turn)
 if(!Object.hasOwn(concoursePlan,design)||![x,z,turn,seed,base].every(Number.isFinite))throw new RangeError('Invalid interchange stop')
 let upper=-Infinity, lower=Infinity
 function sample(a:number,b:number){
   const h=ground(x+a*c-b*s,z+a*s+b*c)
   if(!Number.isFinite(h))throw new RangeError('Missing interchange terrain')
   upper=Math.max(upper,h)
   lower=Math.min(lower,h)
 }
 for(const p of foundations(design)){
   for(const sign of signs){
    for(const [lo,hi] of [[0,p.rz-p.cut],[p.rz-p.cut,p.rz]]){
     const count=Math.ceil((hi-lo)/6)
     for(let row=0;row<=count;row++){
      if(row===0&&(lo>0||sign<0))continue
      const v=lo+(hi-lo)*row/count
      const width=p.rx-Math.max(0,v-p.rz+p.cut)
      const n=Math.ceil(width/6)
      for(let j=-n;j<=n;j++) sample(p.x+width*j/n,p.z+sign*v)
     }
    }
   }
 }
 const clearance=Math.abs(base-upper)<1e-6?0:base-upper,drop=base-lower
 // Embed at least half a metre into the lowest sample. A taller site
 // requires a different route or shaped terrain, never a floating plinth.
 const embed=Math.min(40,Math.max(1,Math.ceil(drop+.5)))
 const site:Interchange={x,z,base,turn,seed,design,embed,links}
 return {site,clearance,drop,fit:clearance>=0&&drop+.5<=embed}
}

// At the regional gateway the tall exchange signals freight and connections.
// Most way stations keep the lower daylight canopy. Harsh, exposed corridors
// favor the overlapping blade roof with fewer glazed openings.
export function stationDesign(data:{theme:string,seed:number},station:{line:number,stop:number,seed:number}):Design {
 const industrial=data.theme==='badlands'||data.theme==='ice'
 const departure=(data.seed+station.line)%3
 const position=(station.stop+departure)%3
 return (industrial?position!==1:position===0)?'exchange':'arcade'
}
