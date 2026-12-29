// Independent CPU renderers from the first WebGPU port. Reference images
// for the GPU field generation tests only, never imported by the game.
const clamp = value => Math.max(0, Math.min(1, value))
const fieldSpan=12288
const middleOf=(axis)=>axis[axis.length>>1]??0
const poolSize=512
export function poolField(region,sun){
 const n=poolSize,d=fieldSpan/n
 const pixels=new Uint8Array(n*n*4),floor=new Float32Array(n*n)
 const {east,south,vertices,sea}=region
 // The survey moves with the ship, and this map lies around its middle.
 const along=(axis)=>{
   const indices=new Uint16Array(n),weights=new Float32Array(n),middle=middleOf(axis)
   for(let i=0,j=0;i<n;i++){
     const x=middle+(i+.5-n/2)*d
     while(j<axis.length-2&&axis[j+1]<x)j++
     indices[i]=j
     weights[i]=clamp((x-axis[j])/(axis[j+1]-axis[j]))
   }
   return {indices,weights}
 }
 const w=east.length
 if(w>1){
   const across=along(east),down=along(south)
   for(let y=0;y<n;y++){
    for(let x=0;x<n;x++){
      const k=4*(down.indices[y]*w+across.indices[x])
      const b=vertices[k+4],c=vertices[k+w*4]
      let a=vertices[k],u=across.weights[x],v=down.weights[y]
      if(u+v>1){a=vertices[k+4*(w+1)];[u,v]=[1-v,1-u]}
      floor[y*n+x]=Math.max(sea,a+u*(b-a)+v*(c-a))
    }
   }
 }else floor.fill(sea)
 const steps=[]
 for(let i=1;i<100;i*=1.63){
    steps.push({x:Math.round(i*sun.x),z:Math.round(i*sun.z),height:i*sun.y*d})
 }
 // Horizon height in the light direction allows shafts to continue
 // through the valley even when the sun is hidden from the surface itself.
 for(let y=0;y<n;y++){
   for(let x=0;x<n;x++){
      const index=x+n*y,at=index*4
      const level=floor[index],height=Math.max(0,Math.min(65535,Math.round(level*16)))
      let blocker=level
      for(const s of steps){
         const i=x+s.x,j=y+s.z
         if(i<0||j<0||i>=n||j>=n)break
         blocker=Math.max(blocker,floor[i+n*j]-s.height)
      }
      pixels[at]=height>>8;pixels[at+1]=height&255
      pixels[at+2]=Math.min(255,(blocker-level)*.35)
      pixels[at+3]=255
   }
 }
 return pixels
}
