import type { Coating, V } from '../../../vessel/geometry'
import { type Car, seal, iron, steel, sides } from '../../../urban/fleet/schedule'
import { type Section, hydraulic, oil, insert, flank, pin, top } from './form'
import { press, roll } from '../motor/pressingDie'

// The internal datum sees both sides of the load horn and duct seams.
function ends(b:Car,rows:V[][],ribs:Section[],m:Coating,s=1){
  for(const i of [0,rows.length-1]){
    const row=rows[i],[z,,l,h,,,x=0]=ribs[i]
    const point:V=[s*x,l+.424*(h-l),z]
    for(let j=1;j<row.length;j++)b.t.face([point,row[j-1],row[j]],m,[0,0,i?1:-1])
  }
}

// A crowned overhang directs water into the two narrow gutters, clear
// of the cab door. The last return folds down onto the clearance lights.
export function rainBrow(b:Car,screen:number){
  const ribs:Section[]=[
    [1.786,.724,2.232,2.336,.033,.038],[2.097,.907,2.216,2.369,.044,.052],
    [2.302,1.008,2.201,2.374,.055,.049],[screen-.021,1.057,2.171,2.347,.064,.061],
    [screen+.098,1.029,2.143,2.308,.047,.054],[screen+.188,.968,2.126,2.261,.041,.05],
    [screen+.254,.853,2.127,2.223,.029,.044],[screen+.29,.754,2.129,2.202,.022,.029],
    [screen+.298,.719,2.132,2.195,.018,.019],
  ]
  const rows=ribs.map(([z,w,l,h,k,r])=>{
    const p=(u:number,y:number):V=>[u,y,z]
    const half=[
      p(-w+k,l),p(-w+.27*k,l+.216*k),p(-w,l+k),p(-w,h-r),
      p(-w+.24*r,h-.324*r),p(-w+.878*r,h-.007),
      p(-w*.877,h-.004),p(-w*.822,h-.013),
      p(-w*.789,h-.014),p(-w*.756,h-.005),p(-w*.559,h-.002),
    ]
    const row=[...half,p(0,h),...half.reverse().map(([x,y]):V=>[-x,y,z])]
    row.push(row[0])
    return row
  })
  press(b,b.ink,rows,1,0,5)
  press(b,b.accent,rows,1,5,7)
  press(b,seal,rows,1,7,8)
  press(b,b.ink,rows,1,8,14)
  press(b,seal,rows,1,14,15)
  press(b,b.accent,rows,1,15,17)
  press(b,b.ink,rows,1,17,22)
  press(b,iron,rows,1,22)
  // The visor is wider than the ducts. Its central datum cannot see
  // through both lips of the rain gutter. Bring every rib down to the
  // same ledge, then close the convex lower half in one piece.
  for(const i of [0,rows.length-1]){
    const row=rows[i],[z,,l,h]=ribs[i],out:V=[0,0,i?1:-1]
    const foot=(j:number):V=>[row[j][0],l+.4*(h-l),z]
    for(let j=3;j<19;j++)
      b.t.face([row[j],row[j+1],foot(j+1),foot(j)],b.ink,out)
    b.t.face([row[0],row[1],row[2],foot(3),foot(19),row[20],row[21],row[22]],iron,out)
  }
  if(!b.fine)return
  for(const s of sides){
    // Folded splash guard. Bleed the end of the rain gutter to either
    // side of the insulated cab, above the existing side marker.
    roll(b,hydraulic,[
      [2.407,.021,.019,.009,s*1.013,2.293],
      [2.512,.026,.021,.009,s*1.038,2.285],
      [2.656,.024,.019,.009,s*1.047,2.27],
      [2.736,.016,.013,.008,s*1.024,2.25],
    ])
    for(const [x,y,z] of [[1.059,2.287,2.517],[1.067,2.268,2.651]])pin(b,[s*x,y,z],flank(s),.012)
  }
}

// Air channel from the compressor plant over the cab to the windfoil.
// The leading half is shallow, the pressure side rises abruptly over the
// condenser. The top service band and its saddles follow the same die.
export function airChannel(b:Car,s:number){
  const ribs:Section[]=[
    [1.209,.081,2.475,2.753,.027,.043,.76],
    [1.364,.122,2.411,2.729,.045,.056,.761],
    [1.517,.143,2.344,2.691,.061,.059,.763],
    [1.725,.156,2.287,2.613,.056,.063,.776],
    [1.924,.156,2.276,2.538,.044,.062,.792],
    [2.166,.161,2.293,2.493,.037,.053,.804],
    [2.388,.163,2.303,2.461,.032,.041,.819],
    [2.532,.145,2.291,2.418,.031,.034,.835],
    [2.619,.116,2.277,2.384,.031,.021,.842],
  ]
  const p=(x:number,y:number,z:number):V=>[s*x,y,z]
  const rows=ribs.map(([z,w,l,h,k,r,x=0])=>{
    const at=(u:number,v:number)=>p(x+u,v,z)
    const face=[at(-w+k,l),at(-w,l+k),at(-w,h-r),at(-w+r*.241,h-.324*r),
      at(-w+r,h-.009),at(-w*.14,h),at(-w*.071,h-.008),at(w*.309,h-.007),
      at(w*.382,h),at(w-r*.87,h-.006),at(w-r*.194,h-r*.477),at(w,h-r),
      at(w,l+k),at(w-.272*k,l+.21*k),at(w-k,l)]
    face.push(face[0])
    return face
  })
  press(b,b.ink,rows,s,0,5)
  press(b,seal,rows,s,5,6)
  press(b,hydraulic,rows,s,6,7)
  press(b,steel,rows,s,7,8)
  press(b,b.ink,rows,s,8,14)
  press(b,iron,rows,s,14)
  ends(b,rows,ribs,iron,s)
  for(const i of [2,4,6]){
    const [z,w,,h,,,x=0]=ribs[i]
    const slope=(ribs[i+1][3]-ribs[i-1][3])/(ribs[i+1][0]-ribs[i-1][0])
    const saddle=[-.037,-.026,.026,.037].map(d=>[
      z+d,w*(Math.abs(d)>.03?.31:.416),.018,.008,s*(x+.128*w),
      h+d*slope+(Math.abs(d)>.03?-.014:.001),
    ] as [number,number,number,number,number,number])
    roll(b,iron,saddle)
    if(b.fine)pin(b,p(x+.129*w,h+.017,z),top,.014)
  }
  // Recessed access panel on the outer web beside the upper cooler.
  // Its lower edge provides a drain in slush and a dust outlet in heat.
  const icy=b.theme==='ice',dry=b.theme==='badlands'
  const slots=dry?6:icy?3:4
  for(let i=0;i<slots;i++){
    const u=i/(slots-1),z=1.539+.284*u
    const x=.917+.033*u,y=2.492-.057*u
    const w=dry?.033:icy?.069:.052
    insert(b,oil,p(x,y,z),flank(s),w,icy?.073:.117,.012,.042,.005)
    if(!b.fine)continue
    const a=p(x-.004,y+(icy?.027:.048),z-w*.373)
    const c=p(x+.006,y-(icy?.013:.031),z+w*.345)
    b.t.beam(icy?b.livery:hydraulic,a,c,.016,.021,.003)
  }
}

// The two load horns sweep inboard in front of the front axle. Keep
// the dark impact strip on the outward face all the way to the lamp.
export function frontWing(b:Car,s:number){
  const ribs:Section[]=[
    [2.403,.131,1.023,1.195,.032,.033,.946],
    [2.555,.127,.934,1.197,.035,.042,.992],
    [2.686,.127,.873,1.198,.039,.048,1.011],
    [2.794,.129,.849,1.217,.043,.053,1.004],
    [2.897,.129,.836,1.233,.049,.066,.986],
    [3.009,.139,.829,1.208,.044,.064,.942],
    [3.086,.146,.826,1.149,.039,.051,.872],
    [3.142,.142,.831,1.04,.031,.038,.777],
    [3.176,.125,.839,.931,.021,.026,.708],
  ]
  const rows=ribs.map(([z,w,l,h,a,c,x=0])=>{
    const p=(u:number,y:number):V=>[s*(x+u),y,z]
    const belt=l+.644*(h-l),r=Math.min(.031,.104*(h-l))
    const row=[p(a-w,l),p(-w,l+a),p(-w,h-c),p(c*.364-w,h-.14*c),
      p(0,h),p(w-1.148*c,h-.003),p(w-.187*c,h-.288*c),p(w,h-.74*c),
      p(w+.003,belt+r),p(w-.003,belt+r*.57),p(w-.005,belt-r*.628),
      p(w,belt-r),p(w,l+a),p(w-a,l)]
    row.push(row[0])
    return row
  })
  press(b,b.ink,rows,s,0,8)
  press(b,steel,rows,s,8,9)
  press(b,oil,rows,s,9,11)
  press(b,b.ink,rows,s,11,14)
  ends(b,rows,ribs,b.ink,s)
  if(b.fine)b.t.pipe(hydraulic,[s*1.11,1.121,2.722],[s*1.137,1.121,2.722],.024,8)
}

export function loadBrow(b:Car,m:Coating,rows:Section[]) {
  roll(b,m,rows.map(([z,w,l,h,a,c,x=0])=>[b.nose+z,w,.5*(h-l),.45*a+.55*c,x,.5*(h+l)]),true)
}
