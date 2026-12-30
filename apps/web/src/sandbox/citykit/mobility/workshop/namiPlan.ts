// Nami's sealed glass and its view out through the opposite side use
// this same set of hard points. Foot Z,Y,X then head Z,Y,X in metres.
// The first pair bound the solid tail cheek. The quarter light begins
// at the second and ends at the rear door shut.
export const namiRails:[number,number,number,number,number,number][]=[
  [-2.061,1.043,.776, -1.326,1.393,.608],
  [-1.712,1.018,.839, -1.202,1.416,.637],
  [-.940,.982,.837, -.805,1.477,.690],
  [-.184,.950,.828, -.221,1.521,.731],
  [.944,.938,.831, .367,1.489,.693],
  [1.490,.926,.816, .671,1.419,.632],
]

// Finished floor over the sealed .386 m traction cassette, and the
// horizontal centre of the squab. The shoulders and neck supports
// stay on their original axes beside the lowered glass.
export const namiFloor=.428,namiSquab=.555

// Locate the belt beneath the cant rail and inside the retractor post.
// Extend that line below the sill to the lower roller on the same web.
export const webFoot=.595,webX=.69,webLean=-.039
export const namiWeb=(front:boolean)=>{
  const [a,y,w,c,h,x]=namiRails[front?3:2]
  const span=(front?1.395:1.35)-webFoot
  const t=(webFoot+span-y)/(h-y)
  const low=a+(c-a)*(webFoot-y)/(h-y)
  return {span,low,high:a+(c-a)*t,ear:w+(x-w)*t-.019}
}
