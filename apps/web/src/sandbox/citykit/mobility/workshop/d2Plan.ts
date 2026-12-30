// HARROW D2 four-wheel field ambulance / recovery carrier.
// Frame centre and lamp datums match the express staff transport.
// The cab is a separate structure from the quick-change equipment skid.
// Foot Z,Y,X then head Z,Y,X in metres, as measured at the window seals.
export const d2Rails:[number,number,number,number,number,number][]=[
  [-.684,1.267,.887, -.603,2.094,.827],
  [.241,1.229,.903, .196,2.117,.843],
  [1.299,1.218,.895, 1.127,2.098,.815],
  [1.687,1.245,.871, 1.367,2.048,.783],
]
export const d2Ink=0x953f2d
export const d2Badge=(s:number)=>s>0?1.044:.842
