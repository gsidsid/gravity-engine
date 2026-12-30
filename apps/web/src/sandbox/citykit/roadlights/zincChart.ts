import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'

// Use only unclaimed face dimensions on these two assemblies. Never take
// a heated surface, lacquer, sign, retroreflector, rubber seal or lamp.
// The material itself, its roughness, UVs and normals are untouched.
function metal(id:number){
  return id===64||id===65||id===66||id===68||id===72||id===74
}

/** A rail is shared by different length and shear instances. Store the
 * station in the unscaled drawing so a rain track follows its fastener,
 * even on a short bay. The other axis runs -1..1 across each fold. */
export function zincChart(g:Works,theme:PortTheme,tower:boolean,first:number,flat:number){
  const {flats,norm,pos}=g.g,stop=pos.length/3,last=flats.length
  const datum=theme==='ice'?200:theme==='badlands'?208:192
  const prior=g.chartStock
  g.chartStock=(p,f)=>{
    prior?.(p,f)
    // The half webs below the wearing course, polar trace protection,
    // emergency equipment and the lamp arm have separate finishes.
    const piece=(y:number,z:number)=>{
      if(tower)return y>3.15||y<1.03?-1:y<1.533?1:0
      if(y<-.003||y>1.351)return -1
      if(z<.64)return 4
      if(z<12.25||y<.044)return -1
      return z<12.782?2:3
    }
    const raw=(a:number,b:number,id:number)=>{
      for(let i=a*4;i<b*4;i+=4)if(f[i]||f[i+1]||f[i+2]!==id)return false
      return true
    }
    const same=(a:number,b:number)=>Math.abs(p[3*a]-p[3*b])<.000008&&
      Math.abs(p[3*a+1]-p[3*b+1])<.000008&&Math.abs(p[3*a+2]-p[3*b+2])<.000008

    // The indexed ends of a turned part comprise alternating centre
    // and rim samples. Require an entire closed disk with a common
    // centre before using it. Never infer a bolt from colour or size
    // alone, or change the smooth normals on the adjoining shank.
    function caps(a:number,b:number){
      for(let i=a;i+11<b;i+=2){
        const k=same(i,i+2)?0:same(i+1,i+3)?1:-1
        if(k<0)continue
        const c=i+k,r=i+1-k,id=f[4*c+2]
        let end=i+4
        while(end<b&&same(c,end+k))end+=2
        const sides=(end-i)/2-1
        if(sides>=6&&(sides<=10||sides===16)&&metal(id)&&same(r,end-1-k)&&raw(i,end,id)){
          const x=p[3*c],y=p[3*c+1],z=p[3*c+2]
          const top=Math.abs(norm[3*c+1])>.97
          if((top||Math.abs(norm[3*c+2])>.97)&&piece(y,Math.abs(z))>=0){
            const v=top?2:1
            const radius=Math.hypot(p[3*r]-x,p[3*r+v]-p[3*c+v])
            // The large Copper separator flange has a machined land
            // between the six pins and the inner elastomer seal. Its
            // disk is a cabinet face. Only the six pins are fasteners.
            if(tower&&!top&&theme==='badlands'&&(sides===9||sides===16)&&
              Math.abs(radius-.221)<.00002&&Math.abs(Math.abs(x)-.149)<.0001){
              for(let j=i;j<end;j++){
                f[4*j]=datum+.32*(p[3*j+1]-y)/radius
                f[4*j+1]=p[3*j]-64
              }
            }else if(sides<=10&&radius>=.011&&radius<.081){
              const id=datum+(top?7:sides===6?5:6)
              for(let j=i;j<end;j++){
                f[4*j]=id+.32*(p[3*j+v]-p[3*c+v])/radius
                f[4*j+1]=-64+(p[3*j]-x)/radius
              }
            }
          }
        }
        i=end-2
      }
    }

    let cursor=first
    for(let i=flat;i<last;i++){
      const [a,n]=flats[i],b=a+n
      if(a>cursor)caps(cursor,a)
      cursor=b
      const id=f[4*a+2]
      if(!metal(id)||!raw(a,b,id))continue
      const axis=Math.abs(norm[3*a+1])>.967?2:1
      let lo=Infinity,hi=-Infinity,h=0,z=0
      for(let v=a;v<b;v++){
        const t=p[3*v+axis]
        lo=Math.min(lo,t);hi=Math.max(hi,t)
        h+=p[3*v+1];z+=p[3*v+2]
      }
      const face=piece(h/n,Math.abs(z/n))
      if(face<0)continue
      const inv=hi-lo>.006?.64/(hi-lo):0
      const mid=(hi+lo)*.5
      for(let v=a;v<b;v++){
        f[4*v]=datum+face+(p[3*v+axis]-mid)*inv
        f[4*v+1]=p[3*v]-64
      }
    }
    if(stop>cursor)caps(cursor,stop)
  }
}
