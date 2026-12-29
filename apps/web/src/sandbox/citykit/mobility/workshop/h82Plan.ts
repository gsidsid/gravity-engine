// HARROW H82 electric airside hauler. X is local to the isolated
// single-seat shell. The right-hand landing houses its ventilation
// plant. Z and Y share the 6.44 m commercial chassis datum.
export const h82X=-.178
export const h82Rails:[number,number,number,number,number,number][]=[
  [.803,1.409,.779, .861,2.251,.707],
  [1.23,1.324,.811, 1.286,2.285,.743],
  [2.353,1.253,.809, 2.243,2.268,.735],
  [2.822,1.239,.795, 2.63,2.236,.713],
  [3.028,1.282,.695, 2.811,2.131,.639],
]
export const h82Ink=0x727a6a
export const h82Badge=(s:number)=>s>0?1.06:.865
