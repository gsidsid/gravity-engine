import { sandContact } from '../../src/sandbox/land/contactClimate.ts'

export function contactProbe(high,drawn,bytes,water,input) {
  if(!sandContact(high))throw Error('Unqualified contact patch')
  const grass=high.grass.slice()
  for(let i=0;i<grass.length;i+=4)grass[i]=.95
  if(sandContact({...high,grass}))throw Error('Accepted a planted control')
  const wet=[]
  // Replace the live pages through the real contact water uploader.
  // Preserve all heights, coordinates, materials and station inputs.
  const flooded=water((values,x,z,w,h)=>wet.push([x,z,w,h,bytes(values)]))
  flooded.show(drawn.map(t=>{
    const shape=t.shape.slice()
    for(let k=3;k<shape.length;k+=4)shape[k]=230
    return {...t,shape}
  }))
  flooded.place(high.east[0],high.south[0])
  if(wet.length!==10)throw Error('Incomplete flooded-page control')
  const marker='#if !defined(DUNE_TILE) || defined(CONTACT_GROUND)\n  if(pooled>-.45){'
  if(input.source.fragmentSource.split(marker).length!==2)throw Error('Unexpected water shader')
  input.contact.probe={grass:bytes(grass),wet}
}
