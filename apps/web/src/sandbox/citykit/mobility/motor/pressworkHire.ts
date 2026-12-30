import { type Car, sides, iron, steel, seal } from '../../../urban/fleet/schedule'
import { type V, Z } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { castText } from '../../letterpress/cast'
import { type Post } from './glasshouse'
import { press } from './pressingDie'
import { black, edge, obsidian, lens, orange, panel, white } from './die'

const bronze=metal.turned(0x968368),roof=metal.ceramic(0x353635)

// Rolled roof edge of the Riva. Rain sheds into a real gutter under
// the raised drip rail. The inside rail follows the door frame exactly.
// Two extra bows keep the clamp seat level as the skin rolls away
// towards the screens. Rotate all folds of the return together.
export function cantRail(b:Car,s:number,posts:Post[]){
  const {fine,mid,t}=b
  const bow=(k:number,z:number):Post=>{
    const [,u,a,y]=posts[k],[,v,c]=posts[k+1]
    return [0,z,a+(c-a)*(z-u)/(v-u),y]
  }
  const rails=[posts[0],posts[1],bow(1,-.481),posts[2],bow(2,.108),posts[3]]
  const draw=[.791,.882,1,1,1,.708]
  const top=rails.map(([,z,x,y],i)=>{
    const p=(w:number,h:number):V=>[s*w,y+draw[i]*h,z]
    return [p(x,0),p(x+.004,.009),p(x+.008,.018),p(x+.005,.029),
      p(x-.004,.034),p(x-.015,.0345),p(x-.019,.026),
      p(x-.033,.024),p(x-.042,.032),p(x-.051,.048),
      p(x-.068,.057),p(x-.122,.062),p(.66*x,.068),p(.33*x,.071),p(0,.072)]
  })
  if(mid){
    press(b,seal,top,-s,0,2)
    press(b,edge,top,-s,2,5)
    press(b,black,top,-s,5,8)
    press(b,b.ink,top,-s,8,14)
  }else {
    const short=top.map(r=>[r[0],r[3],r[9],r[11],r[14]])
    press(b,iron,short,-s,0,1)
    press(b,b.ink,short,-s,1,4)
  }
  const underside=top.map(row=>[row[0],[0,row[0][1],row[0][2]] as V])
  press(b,black,underside,s)
  for(const k of [0,top.length-1]){
    const cap=top[k]
    const [x,y,z]=cap[0],hand=k?1:-1
    // Both folds are re-entrant. Their extended slopes meet the sill
    // 24 and 31.2 mm inboard, so put the fan root between them.
    const foot:V=[x-s*.028,y,z],out:V=[0,0,hand]
    const end=mid?cap:[cap[0],cap[3],cap[9],cap[11],cap[14]]
    for(let j=1;j<end.length;j++)t.face([foot,end[j-1],end[j]],iron,out)
    t.face([foot,end.at(-1)!,underside[k][1]],iron,out)
    if(!mid)continue
    // Fold the brow over the screen seal. Its end follows the rake
    // so the water return stays behind the lip at the A and D post.
    const hem=cap.slice(9).map(([w,h],i)=>{
      const d=.016+.012*i/5
      return [[w,h,z],[w,y+.025,z+hand*d],[w,y+.012,z+hand*(d+.003)],
        [w,y-.007,z+hand*.009],[w,y-.011,z-hand*.007]] as V[]
    })
    press(b,b.ink,hem,s*hand,0,2)
    press(b,black,hem,s*hand,2,4)
    const r=hem[0]
    t.face(r,iron,[s,0,0])
  }
  if(!fine)return
  // Two replaceable clips secure the outer water channel. They sit
  // clear of the forward ends, leaving the windscreen seal continuous.
  for(const i of [1,3]){
    const [x,y,z]=top[i][6]
    t.beam(panel,[x,y+.003,z-.039],[x,y+.003,z+.042],.007,.025)
    t.pipe(steel,[x,y+.002,z],[x,y+.008,z],.006,8)
  }
}

// A replaceable fare cassette, clamped across the reinforced centre
// post. The glass is proud of the lower drip lip. The two moulded
// light pipes share a level focal line, visible from either pavement.
const guide=metal.optic(0xaf601f),wick=metal.optic(0xe4a05c)
export function hail(b:Car){
  const {t,mid,fine}=b
  const mould=[-.163,.163].map(x=>{
    const p=(y:number,z:number):V=>[x,y,z]
    return [p(1.412,-.179),p(1.412,-.024),p(1.424,.008),
      p(1.43,.011),p(1.5,.011),p(1.505,.008),p(1.508,-.004),
      p(1.508,-.094),p(1.501,-.118),p(1.461,-.202),p(1.443,-.213),
      p(1.427,-.212),p(1.412,-.179)]
  })
  press(b,black,mould,1,0,3)
  press(b,obsidian,mould,1,3,4)
  press(b,bronze,mould,1,4,6)
  press(b,roof,mould,1,6,10)
  press(b,seal,mould,1,10,12)
  for(const s of sides){
    const at=(x:number,y:number,z:number):V=>[s*x,y,z]
    t.face(mould[s>0?1:0].slice(0,-1),panel,[s,0,0])
    // Wrap the optical extrusion in plan only. The rear leg ends on
    // the lens carrier with a clear drainage gap beneath the arm.
    const route=[
      [.154,-.012,.034,.999],[.184,-.013,.043,.999],
      [.289,-.023,.139,.99],[.352,-.039,.358,.934],
      [.386,-.063,.729,.685],[.405,-.101,.963,.27],
      [.407,-.123,1,0],[.407,-.203,1,0],
    ]
    const elbow=(fine?route:mid?[route[0],route[2],route[3],route[4],route[6],route[7]]:
      [route[0],route[3],route[5],route[7]]).map(([x,z,sin,cos])=>{
      const p=(y:number,d:number)=>at(x-d*sin,y,z-d*cos)
      return [p(1.432,.044),p(1.432,.009),p(1.438,.002),p(1.449,.001),
        p(1.451,-.002),p(1.457,-.003),p(1.471,-.002),p(1.474,0),
        p(1.483,-.001),p(1.489,.006),p(1.49,.037),p(1.482,.048),p(1.44,.048),p(1.432,.044)]
    })
    if(mid){
      press(b,black,elbow,s,0,3)
      press(b,orange,elbow,s,3,4)
      press(b,wick,elbow,s,4,5)
      press(b,guide,elbow,s,5,7)
      press(b,panel,elbow,s,7,8)
      press(b,edge,elbow,s,8,10)
      press(b,roof,elbow,s,10,13)
      t.face(elbow.at(-1)!.slice(0,-1),black,[0,0,-1])
    }else{
      const outline=elbow.map(r=>[r[0],r[2],r[4],r[6],r[9],r[11],r[13]])
      press(b,black,outline,s,0,2)
      press(b,guide,outline,s,2,3)
      press(b,edge,outline,s,3,5)
      press(b,roof,outline,s,5,6)
      t.face(outline.at(-1)!.slice(0,-1),black,[0,0,-1])
    }
    // A clamped shoe carries the optics and rear cable gland. The
    // matte pad contacts the roof below the load spreader on all LODs.
    // The simple distant roof is 3.6 mm below the close crown. Carry
    // 2 mm more stock beneath the seal, keeping its top at 1.438 m.
    t.box(seal,at(.368,1.423,-.18),[.094,.030,.212],mid?.009:0)
    t.box(roof,at(.367,1.443,-.201),[.076,.031,.156],mid?.006:0)
    if(!mid)continue
    t.pipe(iron,at(.345,1.457,-.231),at(.409,1.457,-.231),.031,fine?16:9)
    t.pipe(edge,at(.404,1.457,-.231),at(.415,1.457,-.231),.026,fine?16:9)
    t.pipe(black,at(.413,1.457,-.231),at(.418,1.457,-.231),.024,fine?16:9)
    t.pipe(lens,at(.415,1.457,-.231),at(.42,1.457,-.231),.016,fine?16:9,.014)
    t.beam(panel,at(.36,1.437,-.17),at(.151,1.436,-.17),.018,.043,.004)
    if(!fine)continue
    t.pipe(obsidian,at(.417,1.457,-.231),at(.422,1.457,-.231),.009,12,.008)
    for(const x of [.218,.324]){
      t.pipe(black,at(x,1.442,-.17),at(x,1.448,-.17),.012,10)
      t.pipe(steel,at(x,1.447,-.17),at(x,1.45,-.17),.007,6)
    }
    // Service strap wraps over the splice without covering the lens.
    t.box(bronze,at(.191,1.488,-.039),[.011,.01,.052],.002)
  }
  if(mid)castText(t,b.theme,'HIRE',.306,.066,white,Z,(x,v,d)=>[x,1.465+v,.0145+d],.006,seal,true)
  if(fine){
    // One radio feed moulded into the trailing cable cover.
    const sled=[[-.118,.041,1.488],[-.178,.036,1.483],[-.242,.025,1.454],[-.332,.012,1.429]].map(([z,x,h])=>
      [[-x,1.416,z],[-x,h-.006,z],[0,h,z],[x,h-.006,z],[x,1.416,z]] as V[])
    press(b,panel,sled,-1)
    t.face(sled.at(-1)!,seal,[0,0,-1])
  }
}

// The edge of the backlight runs from the luggage sill to the last
// roof station. It is a single narrow pillar, with a visible third
// window ahead of it. The quarter panel runs under the foot.
export function haunch(b:Car,s:number){
  const {mid,fine}=b
  const at=(x:number,y:number,z:number):V=>[s*x,y,z]
  const samples=fine?[-.062,0,.081,.259,.721,.916,1,1.037]:
    mid?[-.062,0,.141,.846,1,1.037]:[-.062,.1,.871,1.037]
  const post=samples.map(k=>{
    const x=.795-.149*k,y=.888+.449*k,z=-1.992+.619*k
    const w=k<0||k>1?.66:.997-.119*k
    const p=(a:number,h:number,d:number)=>at(x+w*a,y+w*h,z+w*d)
    return [p(-.033,-.026,-.031),p(-.027,.011,-.038),
      p(-.017,.027,-.029),p(.002,.031,-.022),p(.019,.016,.013),
      p(.018,.001,.03),p(.006,-.017,.047),p(-.022,-.029,.053)]
  })
  press(b,seal,post,s,0,2)
  press(b,b.ink,post,s,2,5)
  press(b,mid?bronze:panel,post,s,5,6)
  press(b,black,post,s,6,7)
}
