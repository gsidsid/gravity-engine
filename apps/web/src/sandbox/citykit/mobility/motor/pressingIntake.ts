import { type V, X, Y, Z } from '../../../vessel/geometry'
import { type Car, iron, steel, seal } from '../../../urban/fleet/schedule'
import { black, edge, panel } from './die'
import { press } from './pressingDie'

// The lip facing the sliding door is closer to the axle in cold weather.
// Copper has a wider face for the same flow at lower dust velocity.
export const frontLip=(b:Car)=>b.theme==='ice'?-1.63:b.theme==='badlands'?-1.421:-1.528
export const vaneCount=(b:Car)=>!b.mid?3:b.theme==='ice'?4:b.theme==='badlands'?7:5
const rear=-2.142

export function airBlade(b:Car,s:number,j:number){
  const count=vaneCount(b),u=j/(count-1)
  const y=1.282+.624*u,ice=b.theme==='ice',sand=b.theme==='badlands'
  if(!b.mid){
    // Keep all three broad blades ahead of the reduced black backplate.
    const z=-2.079+u*.068,w=ice?.062:.036
    const h=1.294+.582*u,a=frontLip(b)
    b.t.loft(ice?b.livery:panel,[
      [z,.024,w,.014,s*1.072,h],
      [z+.046,.031,w,.016,s*1.074,h+.013],
      [a-.12,.033,w*.826,.019,s*1.067,h+.036],
      [a-.074,.019,w*.622,.011,s*1.054,h+.024],
    ],[0,0,0],[Z,X,Y])
    return
  }
  const height=ice?.139:sand?.071:.093
  const front=frontLip(b),span=front-rear
  // The deep foot penetrates the dark bulkhead. A folded flange at the
  // leading edge catches the light above the shadow between the blades.
  const rows=[0,.137,.826,1].map(v=>{
    const tip=v===0||v===1
    const z=rear+.037+(span-.074)*v
    const level=y+(v-.5)*(sand?.023:ice?.003:.012)
    const p=(x:number,k:number):V=>[s*(x-(tip?.036:0)),level+k*height,z]
    const row=[p(1.019,.484),p(1.064,ice?.331:.246),p(1.09,.06),
      p(1.098,-.09),p(1.095,-.212),p(1.079,ice?-.359:-.263),p(1.019,.045)]
    row.push(row[0])
    return row
  })
  press(b,sand?panel:steel,rows,s,0,2)
  press(b,ice?b.livery:sand?iron:edge,rows,s,2,4)
  press(b,black,rows,s,4)
  for(const i of [0,3])b.t.face(rows[i].slice(0,-1),seal,[0,0,i?1:-1])
}

export function exchange(b:Car,s:number){
  const front=frontLip(b)
  const p=(x:number,y:number,z:number):V=>[s*x,y,z]
  const ring=(x:number,d:number)=>{
    const a=rear+d,c=front-d,l=1.115+d,h=2.093-d
    const row=[p(x,l,a+.038),p(x,l,c-.075),p(x,l+.015,c-.038),p(x,l+.078,c),
      p(x,h-.062,c),p(x,h-.014,c-.028),p(x,h,c-.067),p(x,h,a+.104),
      p(x,h-.019,a+.069),p(x,h-.096,a),p(x,l+.056,a),p(x,l+.02,a+.011)]
    row.push(row[0])
    return row
  }
  // The cavity has real returns. Leave a continuous black shadow below
  // every blade, ahead of the main structural web and the lower post.
  const rim=[ring(.95,0),ring(1.033,.001),ring(1.059,.01),ring(1.067,.022),
    ring(1.069,.046),ring(1.066,.055),ring(1.056,.061),ring(1.025,.071)]
  press(b,b.accent,rim.slice(0,4),s)
  press(b,panel,rim.slice(3,6),s)
  press(b,seal,rim.slice(5),s)
  b.t.face(rim[0].slice(0,-1),iron,[-s,0,0])
  b.t.face(rim.at(-1)!.slice(0,-1),black,[s,0,0])
  for(let j=0;j<vaneCount(b);j++)airBlade(b,s,j)
  if(!b.fine)return
  for(const z of [rear+.123,front-.113])for(const y of [1.151,2.057]){
    b.t.pipe(iron,p(1.061,y,z),p(1.076,y,z),.014,8)
    b.t.pipe(edge,p(1.074,y,z),p(1.079,y,z),.008,6)
  }
}
