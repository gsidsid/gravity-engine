import type { ReturnLight } from '../tenants/returnsPlan'

// Measured between the compression shoes, before the external putty bead.
// Use the same dimensions for the opaque structure and both thermal plies.
export const cabinBars=[1.211,3.047,5.739,7.538]
export const cabinSill=1.933,cabinHead=4.31,cabinFace=-10.206
export const cabinLights=cabinBars.slice(1).map((right,i)=>{
  const left=cabinBars[i],span=right-left-.082
  const panel:ReturnLight={name:'SEN',wall:0,back:0,liner:0,glass:0,span:span+.038,
    sill:cabinSill-.031,head:cabinHead+.024,height:cabinHead-cabinSill,hatch:-1,bars:[0,1]}
  return {panel,x:(left+right)*.5}
})
