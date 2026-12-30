import type { Yard } from '../../urban/admiralty/works'
import { type V, type Coating, sub, cross } from '../../vessel/geometry'
import { basalt, chalk, coat, cold, marine, nickel, pier, rescue, seal, seat, trench, web } from './section'
import { hood, screen, throat } from './duct'

/** The clear hole has 45° snipes only where the shear enters the two
 * floorplates. The front and rear stiffeners are independent weldments.
 * Nothing in the occupied storeys follows the sloping cut. */
function knees(d:Yard) {
  for(const s of [-1,1]){
    const face=(path:[number,number][]):[number,number][]=>s<0?path:
      path.map(([x,y]):[number,number]=>[-x,y]).reverse()
    web(d,marine,face([[-76,437],[-62,437],[-15,484],[-15,488],[-76,488]]),-59,56.3)
    web(d,nickel,face([[-72,445],[-63,445],[-25,483],[-25,485],[-72,485]]),55.98,62.14)
    web(d,trench,face([[-64,454],[-61,454],[-36,479],[-64,479]]),61.81,63.56)
    web(d,s<0?d.hull:d.spine,face([[-82,211.53],[-27,211.53],[-27,215],[-65,253],[-82,253]]),-46.2,48.79)
    web(d,marine,face([[-72,213],[-35,213],[-66,244],[-72,244]]),48.17,54.18)
    if(!d.mid)continue
    web(d,rescue,face([[-61,461],[-58,461],[-45,474],[-48,474]]),63.32,64.074)
    for(const x of [29.7,45.2]){
      const a=s*x
      seat(d,seal,[a-2.44,a+2.44,480.73,484.81,-53.44,53.72],.86)
    }
  }
}

// Fold the snow hood back into the upper gallery wall. The throat stays
// open all the way to the original glazing. Each successive 45° return
// shortens the eight arrises by the true normal offset. Keep z < 60 on
// this face and y > 547.5 over the full width of the pressure relief cut.
function visor(d:Yard) {
  const rim=(z:number,e:number):V[]=>{
    const l=-81.93+e,r=62.11-e,a=548.004+e,b=570.004-e
    const k=6.11-(2-Math.SQRT2)*e
    return [[l+k,a,z],[r-k,a,z],[r,a+k,z],[r,b-k,z],[r-k,b,z],[l+k,b,z],[l,b-k,z],[l,a+k,z]]
  }
  let row=rim(42.93,0)
  function fold(z:number,inset:number,skin:Coating,soffit=skin) {
    const next=rim(z,inset)
    for(let j=0;j<8;j++){
      const k=(j+1)%8
      const n=cross(sub(row[k],row[j]),sub(next[j],row[j]))
      d.t.face([row[j],row[k],next[k],next[j]],j===4?soffit:skin,n)
    }
    row=next
  }
  fold(58.162,0,d.alum,chalk)
  fold(59.036,.874,nickel)
  fold(59.036,4.16,chalk)
  fold(58.146,5.05,d.lip,marine)
  fold(55.23,5.05,d.spine,trench)
  fold(42.93,5.05,nickel,d.service)
  fold(42.93,0,seal)

  // Recessed warm inspection lamps sit inside the soffit. The raised
  // clamps straddle expansion joints, well above the visible glass.
  for(const x of [-53.689,-10.5,32.689]){
    hood(d,x,564.283,54.26,x===-10.5?15.78:11.67)
    if(!d.mid)continue
    coat(d,marine,[x-2.48,x+2.48,565.87,569.718,58.646,59.581],.629)
    coat(d,nickel,[x-1.791,x+1.791,566.543,569.274,59.466,59.733],.41)
    if(d.fine)for(const q of [-1,1]){
      const p=x+q*1.058
      coat(d,seal,[p-.097,p+.097,566.871,568.63,59.67,59.797])
    }
  }
}

// The lower gallery is close to the surveyed face. The primary girder
// has a porcelain drip edge and two shallower swept sills. Three narrow
// ties follow the actual mullions in each bank of pressure glass.
function ribbons(d:Yard) {
  seat(d,chalk,[-77.13,57.587,534.66,539.613,55.824,59.293],1.284)
  seat(d,d.alum,[-77.49,57.861,520.181,523.478,55.717,58.625],1.113)
  seat(d,chalk,[-77.37,57.49,500.601,504.831,55.913,59.339],1.141)
  coat(d,nickel,[-75.384,55.322,502.682,504.194,59.107,59.692],.618)
  for(const i of [-3,0,3]){
    const p=-11.07+14.372*i,q=-11.07+14.455776*i
    coat(d,d.lip,[p-.207,p+.207,504.616,520.743,55.71,58.121])
    coat(d,nickel,[q-.21,q+.21,523.123,535.21,55.651,58.404])
    if(!d.mid)continue
    coat(d,trench,[p-2.157,p+2.157,520.311,523.319,58.362,59.26],.673)
    coat(d,rescue,[p-1.486,p+1.486,521.239,522.79,59.11,59.461],.263)
    coat(d,d.service,[q-3.114,q+3.114,534.901,539.107,59.172,59.533],1.056)
    if(!d.fine)continue
    for(const s of [-1,1]){
      const x=q+s*1.624
      coat(d,d.lip,[x-.409,x+.409,535.92,538.523,59.422,59.694])
    }
  }
}

// Each end of the crossing lands on a deep shear key. A welded enamel
// sleeve goes through both floorplates. Ahead of it a white insulated
// return encloses the exposed ram, offset heat trace and two gland packs.
function anchor(d:Yard,s:number) {
  const x=s<0?-84.81:65.19
  coat(d,marine,[x-8.64,x+8.64,487.47,570.29,37.14,67.927],4.32)
  const bed=throat(d,x,528.92,16.73,81.573,67.52,74.86,4.274,2.566,chalk,seal)
  const ram=x+s*.971,returnLine=x-s*4.183
  coat(d,nickel,[ram-2.848,ram+2.848,502.128,553.82,bed-.137,72.694],1.076)
  coat(d,rescue,[returnLine-.677,returnLine+.677,501.17,554.93,bed-.111,71.208],.35)
  coat(d,d.spine,[x-5.38,x+5.38,491.17,506.86,bed-.164,73.73],2.696)
  coat(d,basalt,[x-5.494,x+5.494,548.18,566.49,bed-.194,73.267],2.748)
  coat(d,d.service,[x-5.176,x+5.176,521.46,530.34,bed-.086,74.124],1.187)
  coat(d,rescue,[x-4.14,x+4.14,523.122,526.271,73.824,74.514],.788)
  if(!d.mid)return
  coat(d,seal,[x-4.16,x+4.16,550.43,564.548,72.962,73.783],1.922)
  coat(d,marine,[x-3.239,x+3.239,551.263,563.817,73.462,74.156],1.555)
  hood(d,x,561.926,74.156,5.047)
  for(const y of [505.79,529.17,549.75]){
    coat(d,trench,[ram-3.412,ram+3.412,y-.921,y+.924,72.117,74.346],.593)
    if(d.fine)coat(d,nickel,[ram-2.953,ram+2.953,y-.28,y+.38,74.123,74.634])
  }
  if(!d.fine)return
  for(const q of [-1,1]){
    const u=x+q*2.888
    coat(d,trench,[u-.574,u+.574,493.887,503.816,73.544,74.238],.462)
    for(const y of [495.237,501.834])
      coat(d,nickel,[u-.365,u+.365,y-.393,y+.393,74.156,74.416],.171)
  }
  for(const y of [554.18,556.14,558.1])
    coat(d,d.lip,[x-2.226,x+2.226,y-.207,y+.25,74.031,74.429])
}

// Land the shoulders on opaque parts of each sleeve. The west lock has
// room for a long return. On the east, take the upper key down beside
// the desalination intake, leaving the high watch windows uncovered.
function shoulders(d:Yard) {
  web(d,chalk,[[-140.26,500.82],[-91.21,500.82],[-91.21,515.68],[-129.24,515.68],[-140.26,504.66]],65.85,72.63)
  web(d,chalk,[[-120.84,565.77],[-111.05,555.98],[-91.273,555.98],[-91.273,570.918],[-120.84,570.918]],65.378,71.467)
  web(d,chalk,[[71.98,498.37],[130.2,498.37],[130.2,501.44],[124.083,507.557],[71.98,507.557]],61.581,72.135)
  web(d,chalk,[[71.931,526.82],[80.412,526.82],[84.367,530.775],[84.367,553.11],[71.931,553.11]],62.193,72.036)
  if(!d.mid)return
  coat(d,trench,[-125.31,-94.74,503.18,512.664,72.418,73.239],2.143)
  coat(d,marine,[-123.144,-95.887,504.136,511.989,73.14,73.892],1.262)
  hood(d,-111,509.938,73.892,17.91)
  coat(d,marine,[75.731,121.147,500.337,505.716,71.852,72.624],1.61)
  coat(d,basalt,[74.622,82.528,530.773,550.167,71.943,72.693],2.642)
  if(!d.fine)return
  for(const x of [81.56,86.683,114.126])
    coat(d,nickel,[x-.587,x+.587,500.905,505.066,72.445,72.918])
  for(const x of [-121.748,-98.16])
    coat(d,d.lip,[x-.287,x+.287,505.488,510.603,73.774,74.376])
}

// Blankets on the west sleeve stop at the two observation slits. A
// relief damper vents below the lower one. The porcelain above it
// steps back from the moving key, leaving its mitre free to travel.
function blankets(d:Yard) {
  web(d,chalk,[[-202.31,506.82],[-196.84,501.35],[-145.31,501.35],
    [-132.41,514.25],[-132.41,515.3],[-202.31,515.3]],66.21,70.83)
  screen(d,-159.26,508.41,28.94,9.27,70.58,73.16,d.lip)
  web(d,chalk,[[-202.42,555.39],[-113.12,555.39],[-113.12,556.6],
    [-127.83,571.31],[-195.62,571.31],[-202.42,564.51]],66.32,71.11)
  // Paired drains straddle the condenser joint. The bends step out
  // over the projecting ledge below the 574 m bearing surface.
  for(const x of [-151.17,-141.48]){
    seat(d,d.lip,[x-1.71,x+1.71,572.13,580.16,53.18,59.37],.58)
    seat(d,basalt,[x-1.97,x+1.97,571.06,573.78,53.84,72.91],.83)
    coat(d,d.lip,[x-1.63,x+1.63,562.28,572.12,70.31,72.5],.63)
    coat(d,basalt,[x-2.93,x+2.93,555.81,563.54,70.91,71.76],.82)
    coat(d,seal,[x-1.976,x+1.976,557.13,561.49,71.58,72.08],.57)
    if(!d.mid)continue
    coat(d,marine,[x-2.21,x+2.21,566.13,567.42,70.92,72.79],.28)
    if(d.fine)coat(d,nickel,[x-2.49,x+2.49,561.72,562.61,71.53,72.72],.17)
  }
}

// The inlet is an independent steel cartridge in a frostproof ceramic
// ferrule. Its drive is behind the solid end cover, outside the stream.
// Both modules clear the sill above and the watch windows below.
function ferrule(d:Yard) {
  const bed=throat(d,122.4,539.24,74.36,30.1,61.86,69.58,6.777,4.13,chalk,seal)
  screen(d,122.4,539.24,65.67,21.47,bed-.28,67.64,basalt)
  web(d,chalk,[[160.36,524.17],[193.91,524.17],[193.91,546.42],
    [186.04,554.29],[160.36,554.29]],62.12,68.76)
  const drive=throat(d,167.39,539.12,8.23,21.42,68.48,70.65,2.88,1.33,d.lip,seal)
  coat(d,nickel,[166.34,168.44,530.24,548.11,drive-.12,69.83],.59)
  coat(d,rescue,[165.06,169.72,535.28,541.19,69.64,70.14],.73)
  if(!d.mid)return
  coat(d,d.lip,[178.21,190.64,527.33,528.56,68.57,69.32],.41)
  for(const y of [529.68,548.81]){
    coat(d,marine,[157.16,162.55,y-1.47,y+1.47,68.15,69.93],.51)
    if(d.fine)coat(d,nickel,[158.17,161.54,y-.52,y+.52,69.78,70.41],.16)
  }
}

// A rear wind apron above the offices and a narrower sill below. Both
// return into the vertical bearings before the walls turn to the towers.
function windward(d:Yard) {
  seat(d,chalk,[-82.84,60.16,531.104,539.804,-57.61,-47.895],3.434)
  seat(d,d.service,[-82.71,60.24,500.602,507.72,-54.477,-47.873],2.786)
  coat(d,basalt,[-88.144,-78.164,502.2,539.867,-59.128,-43.788],3.527)
  coat(d,nickel,[56.06,66.85,501.28,539.741,-58.524,-43.733],3.883)
  coat(d,chalk,[-82.626,60.787,550.197,567.681,-39.227,-36.892],4.359)
  if(!d.mid)return
  coat(d,d.lip,[-79,57.417,555.97,558.742,-39.483,-39.08],1.13)
  for(const x of [-71,-20,41]){
    coat(d,marine,[x-2.768,x+2.768,551.61,565.49,-39.857,-39.162],.986)
    coat(d,basalt,[x-4.68,x+4.68,531.47,539.42,-58.414,-57.46],1.693)
    if(d.fine)coat(d,nickel,[x-2.19,x+2.19,534.31,537.18,-58.81,-58.19],.74)
  }
}

export function passage(d:Yard) {
  knees(d)
  pier(d,trench,[-211.23,204.61,484,500,-65.14,65.73],10.41,1.76)
  // A long pressurised transport spine under a separately sealed cable
  // way. A cut between them admits light above the occupied gallery.
  pier(d,marine,[-96.24,74.1,500,540,-48.28,56.21],6.46,1.43,{
    front:[[505,520,'view',5],[523.72,534.4,'view',5]],
    rear:[[508.5,530.33,'office',12]],
  })
  pier(d,d.hull,[-99,78,547.5,570.48,-37.15,43.66],4.48,1.17,{
    front:[[555.13,562.88,'view',11]],
  })
  for(const x of [-71,-20,41]){
    seat(d,d.service,[x-4.39,x+4.39,539.64,548.17,-34.51,37.15],1.68)
  }
  // A steel sleeve carries the lands on each side. The cutout is
  // confined to the centre span, beneath the 582 m flight reserve.
  pier(d,d.alum,[-212.51,-83.14,499.86,574,-67.48,66.71],9.37,1.42,{
    front:[[516.47,536.14,'view',7],[542.62,554.47,'office',7]],
    rear:[[519.48,555.74,'return',25]],
    west:[[515.47,532.14,'view',12],[539,557.6,'office',12]],
  })
  pier(d,marine,[61.46,203.84,499.72,574,-66.91,62.43],8.18,1.73,{
    front:[[508,523.36,'view',10],[555,567.24,'view',7]],
    rear:[[507,524],[542,563.77,'office',12]],
    east:[[519.47,532.16,'view',12],[538.35,560.57,'return',29]],
  })
  blankets(d)
  ferrule(d)
  // Segmented extraction pipes below the travellers. The bright metal
  // hot rib follows the joints in the dark expansion housing.
  coat(d,basalt,[-99.1,77.65,486.37,497.51,65.32,68.18],3.17)
  coat(d,rescue,[-92.31,72.59,489.36,493.33,67.98,68.61],1.54)
  for(const x of [-73.11,-11.26,49.76]){
    coat(d,trench,[x-3.88,x+3.88,486.71,498.26,67.84,69.48],1.47)
    if(d.mid)coat(d,cold,[x-1.86,x+1.86,495.41,496.37,69.26,69.63],.25)
  }
  visor(d)
  ribbons(d)
  for(const s of [-1,1])anchor(d,s)
  shoulders(d)
  windward(d)
  // Exposed hot-water main and its two offset maintenance tracks.
  for(const z of [-19,14]) {
    seat(d,basalt,[-88.42,65.31,570.17,575.74,z-6.11,z+6.11],2.1)
    seat(d,nickel,[-88,64.52,575.56,579.36,z-4.46,z+4.46],1.81)
    if(!d.mid)continue
    for(let i=0;i<8;i++){
      const x=-77.44+i*18.81
      seat(d,i===0||i===7?marine:d.service,[x-.68,x+.68,574.28,580.61,z-6.47,z+6.47])
    }
  }
  if(!d.mid)return
  for(const x of [-50.38,24.1]){
    hood(d,x,542.14,37,13.64)
    // The hood stands on its own service riser within the pressure gap.
    seat(d,trench,[x-7.61,x+7.61,539.85,544.14,24.21,37],1.18)
  }
  for(const z of [-43.8,-11.75,23.65,47.59]){
    seat(d,basalt,[-44.8,44.8,481.79,484.52,z-2.13,z+2.13])
    if(d.fine)seat(d,nickel,[-39.7,39.7,481.54,481.98,z-.812,z+.812])
  }
}
