// land/tiles.ts height() always uses level zero for CPU contact normals,
// including when a finer grid is selected for the camera. Match the two
// triangle expressions (including addition order) from within().
export function contactHeights(tile,quads,cell,course){
  const span=quads*cell
  const min=d=>Math.floor(Math.min(...course.map(p=>p[d]-128))/span)
  const max=d=>Math.floor(Math.max(...course.map(p=>p[d]+128))/span)
  const west=min(0),north=min(1),east=max(0),south=max(1),width=east-west+1
  const all=[],addresses=[]
  for(let z=north;z<=south;z++)for(let x=west;x<=east;x++){
    const packet=tile(0,x,z)
    if(!packet.heights||packet.heights.length<(quads+1)**2)throw Error('Missing level-zero heights')
    all.push(packet.heights)
    addresses.push([0,x,z])
  }
  function height(x,z){
    const a=Math.floor(x/span),b=Math.floor(z/span)
    if(a<west||b<north||a>east||b>south)throw Error('Contact left its source tiles')
    const h=all[a-west+(b-north)*width]
    const u=x/cell,v=z/cell,i=Math.floor(u),j=Math.floor(v)
    const k=i-a*quads+(j-b*quads)*(quads+1),s=u-i,t=v-j
    return s+t<=1
      ? h[k]*(1-s-t)+h[k+1]*s+h[k+quads+1]*t
      : h[k+quads+2]*(s+t-1)+h[k+1]*(1-t)+h[k+quads+1]*(1-s)
  }
  return {height,addresses}
}
