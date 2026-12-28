import { formedTube } from '../../port/metalwork'
import { X, Y, Z, type Coating } from '../../vessel/geometry'
import { both, brass, cold, flax, gun, lamp, nickel, seal, steel, type Equipment } from './portEquipment'

// A short splash-proof fitting suspended by two folded straps. The
// reflector and recessed diffuser have independent fronts and soffits.
export function strip(b:Equipment,x:number,roof:number,z:number,w:number,warm=true){
  const {box,mid,fine}=b
  if(!mid)return
  for(const side of both)box(steel,x+side*w*.361,roof-.106,z,.067,.291,.142)
  box(gun,x,roof-.263,z,w,.163,.359,.039)
  box(nickel,x,roof-.323,z+.019,w-.082,.104,.331,.031)
  // Urban illuminance reads stock 70 directly, including its face area.
  // A second point lamp beneath this diffuser would count the output twice.
  box(warm?lamp:cold,x,roof-.374,z+.041,w-.211,.083,.262,.028)
  if(!fine)return
  for(const side of both)box(b.coat,x+side*(w*.5-.087),roof-.304,z,.083,.201,.405,.017)
}

// All actuator fronts face the service gallery. The throat of the wheel
// remains open between the keyed boss and the return on the cast rim.
export function wheel(b:Equipment,x:number,y:number,z:number,r:number,m:Coating){
  const {t,fine,mid}=b
  t.pipe(steel,[x,y,z-.422],[x,y,z-.044],.057,mid?10:6)
  t.turn(m,[x,y,z],[[-.145,0],[-.145,.073],[-.094,.092],[-.012,.08],[-.012,0]],mid?12:7,[Z,X,Y])
  t.turn(m,[x,y,z],[[-.021,r-.024],[-.025,r+.014],[-.008,r+.031],[.017,r+.022],
    [.024,r-.006],[.011,r-.025],[-.021,r-.024]],fine?23:12,[Z,X,Y])
  for(let i=0;i<3;i++){
    const a=i*Math.PI*2/3+.128
    t.beam(m,[x,y,z-.087],[x+Math.cos(a)*r,y+Math.sin(a)*r,z],.038,.041)
  }
  if(mid)t.pipe(nickel,[x,y,z-.019],[x,y,z+.026],.049,6)
}

// Front plane is the lens bead, support plugs 200 mm into the instrument rack.
export function dial(b:Equipment,x:number,y:number,z:number,r:number,angle:number){
  const {t,fine}=b
  t.turn(gun,[x,y,z],[[-.206,0],[-.206,r*.69],[-.151,r],[-.035,r],[-.025,0]],fine?20:10,[Z,X,Y])
  t.turn(nickel,[x,y,z],[[-.053,r-.01],[-.034,r+.013],[-.011,r+.013],[0,r-.011],[0,r-.024],[-.028,r-.03]],fine?20:10,[Z,X,Y])
  t.pipe(flax,[x,y,z-.041],[x,y,z-.021],r-.022,fine?20:10)
  if(!fine)return
  for(let i=0;i<11;i++){
    const a=Math.PI*(1.216-1.432*i/10),c=Math.cos(a),s=Math.sin(a)
    const p=r-(i%5?.054:.071),q=r-.033
    t.beam(i>8?b.coat:gun,[x+c*p,y+s*p,z-.019],[x+c*q,y+s*q,z-.019],.008,.009)
  }
  t.beam(gun,[x,y,z-.016],[x+Math.cos(angle)*(r-.046),y+Math.sin(angle)*(r-.046),z-.016],.014,.013)
  t.pipe(brass,[x,y,z-.022],[x,y,z-.004],.022,10)
}

/** Fall protection at a maintenance opening. Separate return rail
 * and bolted stanchion feet, each set directly on the tank lid. */
export function rail(b:Equipment,x:number,y:number,z:number,w:number,h:number,m:Coating=steel){
  if(!b.mid)return
  const {t,box,fine}=b,a=x-w*.5,c=x+w*.5
  formedTube(t,m,[[a,y-.042,z],[a,y+h,z],[c,y+h,z],[c,y-.042,z]],.042,.112,fine?10:6)
  t.pipe(m,[a-.008,y+.46*h,z],[c+.008,y+.46*h,z],.026,fine?9:6)
  const count=Math.ceil(w/2.525)
  for(let i=0;i<=count;i++){
    const q=a+w*i/count
    if(i>0&&i<count)t.pipe(m,[q,y-.034,z],[q,y+h+.007,z],.039,fine?9:6)
    box(gun,q,y+.016,z,.204,.078,.177,.024)
    if(fine)t.pipe(nickel,[q,y+.043,z],[q,y+.163,z],.056,9)
  }
}

export function hatch(b:Equipment,x:number,y:number,z:number){
  const {t,box,mid,fine}=b
  box(gun,x,y+.048,z,1.34,.158,1.145,.075)
  box(b.coat,x,y+.141,z,1.241,.133,1.073,.051)
  if(!mid)return
  for(const side of both){
    const a=x+side*.395
    t.pipe(steel,[a-.111,y+.143,z-.518],[a+.111,y+.143,z-.518],.097,10)
    box(nickel,a,y+.153,z+.504,.091,.163,.14,.02)
  }
  if(fine){
    formedTube(t,steel,[[x-.164,y+.19,z+.284],[x-.164,y+.317,z+.284],
      [x+.164,y+.317,z+.284],[x+.164,y+.19,z+.284]],.027,.056,8)
    box(seal,x,y+.203,z-.256,.703,.023,.123)
  }
}
