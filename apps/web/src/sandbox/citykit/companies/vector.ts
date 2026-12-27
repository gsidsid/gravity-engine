// Printing plates are simple closed paths in a design coordinate system
// with the baseline at 100. Curves get subdivided before extrusion. Clip
// each scan band to the counterspaces, leaving no hidden front faces.
export type Dot=[number,number]
export type Cut={ tiles:Dot[][]; sides:[Dot,Dot,number][] }
type Stroke=[Dot,Dot]
const cache=new Map<string,Cut>()

function contours(path:string,steps:number) {
  const parts=path.match(/[MLCZ]|-?[0-9]+(?:\.[0-9]+)?/g)!
  const loops:Dot[][]=[]
  let row:Dot[]=[]
  let i=0
  const read=():Dot=>[+parts[i++],+parts[i++]]
  while(i<parts.length){
    const op=parts[i++]
    if(op==='M'){
      row=[read()]
      loops.push(row)
    }else if(op==='L')row.push(read())
    else if(op==='C'){
      const a=row[row.length-1],b=read(),c=read(),d=read()
      for(let j=1;j<steps;j++){
        const t=j/steps,r=1-t
        const point=(axis:number)=>a[axis]*r*r*r+3*b[axis]*t*r*r+3*c[axis]*r*t*t+d[axis]*t*t*t
        row.push([point(0),Math.round(point(1)*4)*.25])
      }
      row.push(d)
    }else if(op!=='Z')throw new Error('Unexpected plate command '+op)
  }
  return loops
}
const spans=([[,a],[,b]]:Stroke,y:number)=>(a>y)!==(b>y)
const xAt=([[x,a],[u,b]]:Stroke,y:number)=>x+(u-x)*(y-a)/(b-a)

export function cut(path:string,steps:number):Cut {
  const key=steps+path
  const previous=cache.get(key)
  if(previous)return previous
  const segments:Stroke[]=[]
  const levels=new Set<number>()
  for(const ring of contours(path,steps))for(let j=0;j<ring.length;j++){
    const p=ring[j],q=ring[(j+1)%ring.length]
    if(p[0]===q[0]&&p[1]===q[1])continue
    levels.add(p[1])
    segments.push([p,q])
  }
  const tiles:Dot[][]=[]
  const rows=[...levels].sort((a,b)=>a-b)
  for(let i=1;i<rows.length;i++){
    const y=rows[i-1],z=rows[i],m=(y+z)*.5
    const active=segments.filter(e=>spans(e,m)).sort((p,q)=>xAt(p,m)-xAt(q,m))
    for(let j=0;j<active.length;j+=2){
      const a=active[j],b=active[j+1]
      const l=xAt(a,y),r=xAt(b,y),s=xAt(b,z),t=xAt(a,z)
      if(r<l-.0001||s<t-.0001)throw new Error('Crossed edges on '+path)
      const strip:Dot[]=[[l,y]]
      if(r-l>.0001)strip.push([r,y])
      strip.push([s,z])
      if(s-t>.0001)strip.push([t,z])
      if(strip.length>2)tiles.push(strip)
    }
  }
  const sides:Cut['sides']=[]
  for(const [a,b] of segments){
    const dx=b[0]-a[0],dy=b[1]-a[1],k=.0001/Math.hypot(dx,dy)
    const x=(a[0]+b[0])*.5+dy*k,y=(a[1]+b[1])*.5-dx*k
    let inside=false
    for(const e of segments)if(spans(e,y)&&xAt(e,y)>x)inside=!inside
    sides.push([a,b,inside?-1:1])
  }
  const result={tiles,sides}
  cache.set(key,result)
  return result
}
