import { along, cross, unit, type Axes, type Coating, type V } from '../../vessel/geometry'
import { graphite, nickel, type Tool } from './yardTooling'
import { lip, pair } from './exhibit'

// A sheet may be a port/starboard reflection. A turned part must always
// see a right-handed mandrel or the indexed outer skin faces inwards.
export function fittings(f:Tool){
  const [u,,n]=f.frame
  const spindle:Axes=[n,u,unit(cross(n,u))]
  const {t,detail}=f.p
  const steps=detail>1?24:detail?14:8
  function cap(m:Coating,x:number,y:number,a:number,b:number,r:number,
    inside=0,facet=.007,count=steps){
    t.band(m,f.point(x,y,0),a,b,r,inside,detail?facet:0,count,spindle)
  }
  function turn(m:Coating,x:number,y:number,sections:[number,number][],count=steps){
    t.turn(m,f.point(x,y,0),sections,count,spindle)
  }
  function tube(m:Coating,a:V,b:V,r:number,n=detail>1?12:detail?9:6){
    t.pipe(m,f.point(...a),f.point(...b),r,n)
  }
  // Ferrule centred on the given station along an actual pipe axis.
  // The socket throat intersects the pipe, leaving the far end unobstructed.
  function collar(m:Coating,a:V,b:V,at:number,r:number,w:number,count=detail>1?14:8){
    const lo=f.point(...a),hi=f.point(...b)
    t.band(m,lo,at-w*.5,at+w*.5,r,.58*r,detail>1&&count>8?.006:0,count,along(lo,hi))
  }
  function run(m:Coating,path:V[],r:number,n=detail>1?10:7){
    for(let i=1;i<path.length;i++)tube(m,path[i-1],path[i],r,n)
  }
  // A split saddle, two mounting ears and a lock pin. The foot reaches
  // the backplate continuously behind the line.
  function yoke(x:number,y:number,z:number,level:number,r:number,colour:Coating){
    f.pad(graphite,x,y,.148,.112+2*r,level-.017,z+.067,.028)
    f.pad(colour,x,y,.104,.131+2*r,z+.035,z+r+.026,.019)
    for(const s of pair)f.bolt(x,y+s*(r+.021),z+r+.026,.027)
  }
  function gauge(x:number,y:number,z:number,r:number,lens:Coating){
    cap(lip,x,y,z-.031,z+.044,r,.747*r,.008,16)
    cap(graphite,x,y,z-.024,z+.018,.848*r,0,0,16)
    cap(lens,x,y,z+.009,z+.026,r*.62,0,.002,16)
    if(detail>1)cap(nickel,x,y,z+.019,z+.032,r*.667,r*.584,.002,16)
  }
  return {cap,turn,tube,collar,run,yoke,gauge}
}
