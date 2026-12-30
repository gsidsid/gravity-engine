// Coordinates in metres, foot Z,Y,X followed by head Z,Y,X. The same
// chords locate the glazing, the roof gutters, the belts and the far
// openings of the optical cabin. From the hatch forward the bays are
// painted D-post, fixed luggage light, rear door, full front door.
export const namiRails:[number,number,number,number,number,number][]=[
  [-2.036,.969,.776, -1.479,1.318,.612],
  [-1.638,1.022,.811, -1.345,1.336,.649],
  [-.974,.938,.831, -.823,1.369,.688],
  [-.213,.916,.831, -.258,1.377,.685],
  [1.062,.904,.803, .291,1.35,.634],
]

// Low touring pack, mat and seat carriage. The top of the backrest
// follows the cushion while retaining the full guide-pin travel.
export const namiFloor=.318,namiSquab=.439
export const namiBack=1.107,namiBench=1.054
export const namiMeterY=.916,namiDisplayY=.877
export const namiShelf=.873
export const webFoot=.563,webX=.69,webLean=-.039
export const namiWeb=(front:boolean)=>{
  const [a,y,w,c,h,x]=namiRails[front?3:2]
  const span=(front?1.255:1.222)-webFoot
  const t=(webFoot+span-y)/(h-y)
  const low=a+(c-a)*(webFoot-y)/(h-y)
  return {span,low,high:a+(c-a)*t,ear:w+(x-w)*t-.019}
}
