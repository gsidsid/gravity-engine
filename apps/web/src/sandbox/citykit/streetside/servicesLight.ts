// Measurements are in the same unscaled, street-facing frame as the
// switchboards. The optical edge is (x,y,z). The back of each pressed
// hood lands on its own sill at Z=mount. Short reveals fit underneath an
// existing shelf or strike plate instead of carrying a second canopy.
export type Task = {
  x:number
  y:number
  z:number
  width:number
  mount:number
  throw:number
  flux:number
  recess:boolean
  header?:boolean
}

function hood(x:number,y:number,z:number,width:number,mount:number,reach:number,flux:number,recess=false):Task {
  return {x,y,z,width,mount,throw:reach,flux,recess}
}
const lip=(x:number,y:number,z:number,width:number,mount:number,reach:number,flux:number)=>
  hood(x,y,z,width,mount,reach,flux,true)

export const serviceCircuits:Record<string,Task[]>={
  // Range. The desk and its lower return are separated by a solid
  // shelf. A small second light lives in the rolled edge below it.
  'weir-transformer':[
    hood(-.958,1.974,.819,1.032,.6715,1.54,1.19),
    // Separate low strip over the fin cassette. Its rear return
    // bolts to the existing .4945 m header, clear of the oil loop.
    {...hood(.625,1.766,.811,1.349,.4945,1.589,.783),header:true},
  ],
  'wharf-parcels':[
    hood(-.612,2.264,.871,1.566,.839,1.57,.96),
    hood(.821,2.017,.847,1.322,.7605,2.556,1.38),
    lip(-.786,1.053,.754,.749,.7375,.87,.91),
    lip(-.554,1.569,.571,.274,.511,.534,.84),
  ],
  'sorting-carts':[
    ...[-.79,.79].flatMap(x=>[
      hood(x,1.717,.847,1.211,.709,1.22,1.28),
      lip(x,1.207,.7656,.613,.741,.872,1.09),
    ]),
  ],
  // Frost. The heat trace and the exterior service lamp have separate
  // faces. The thermostat has to be readable with its own cover down.
  'glycol-rectifier':[
    hood(-.366,2.295,.783,1.246,.5975,1.725,1.05),
    hood(.756,2.562,.797,.619,.653,1.699,.91),
  ],
  'roller-post':[
    hood(-.676,2.113,.813,.487,.6385,1.566,1.01),
    hood(.384,2.454,.826,1.136,.716,1.968,.81),
    lip(.317,2.008,.795,.916,.7645,1.057,.74),
    lip(.333,1.056,.824,.692,.7935,.562,.788),
  ],
  'fibre-pulper':[
    hood(-.319,1.674,.863,.887,.682,1.046,1.24),
    lip(.729,1.294,.537,.409,.4725,.631,.99),
  ],
  // Copper. Two separate lamps at the lower parcel handles keep
  // their load limits out of the pneumatic shutter's shadow.
  'rotary-converter':[
    hood(-1.049,1.791,.785,.982,.533,1.46,1.44),
    // The rotator's ribs are set far inside the end shields. Give
    // them a wider caged strip and enough throw to catch the tie rod.
    hood(.544,1.925,.829,1.517,.7835,1.925,1.223),
  ],
  'dispatch-rack':[
    hood(0,1.704,.783,.421,.572,1.166,1.22),
    ...[-.974,.974].flatMap(x=>[
      hood(x,1.823,.862,.904,.7355,1.004,1.272),
      lip(x,.974,.871,.569,.756,.482,1.006),
    ]),
  ],
  'scrap-baler':[
    hood(-.404,1.821,.847,1.836,.7165,1.437,1.286),
    hood(1.244,1.401,.843,.523,.674,.961,1.256),
  ],
}
export const serviceNames=Object.keys(serviceCircuits)

// Leave the U channel and all portFace stock values intact. Sixteenths
// in V are exact across the vertex/fragment handover. The two ranges
// distinguish light falling on stock from the actual opal glass insert.
export const serviceChart=(index:number,source=false)=>
  (source?-49:-48)-(index+.5)/16
