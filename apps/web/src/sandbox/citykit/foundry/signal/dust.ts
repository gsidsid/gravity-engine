// A low-power semaphore with mechanically indexed vanes. It holds position
// even if the district feed drops. Only the fiducials and the downlight
// draw power after the buttress cam has locked in.
import { add, along, mul, sub, X, Y, Z, type Shell, type V } from '../../../vessel/geometry'
import { metal, milled, formedTube } from '../../../port/metalwork'
import { stamp } from '../../civic/joinery.ts'
import {
  alloy, bezier, carbon, front, sides, socketHead, steel, strand, tau, vertical,
} from '../form.ts'
import { scuff, weep, weld } from '../wear.ts'
import {
  amber, axle, black, boot, bracket, east, glass, iron, jacket,
  nickel, pin, plumb, salt, screws, tie, x,
} from './machine.ts'

const zinc=metal.satin(0x666059)
const plate=metal.enamel(0x5b4937)
const ash=metal.grit(0x443f39)
const canvas=metal.ceramic(0xd5bd86)
const cord=metal.cord(0x4a3931)
const guide=metal.turned(0xad8c64)
const faded=metal.grit(0xe39e4a)

function shoe(g:Shell,fine:boolean){
  const anchor:V=[x,0,-.036],n=fine?28:9
  const spur:V=[.215,0,-.081]
  for(const [i,p] of [anchor,spur].entries()){
    const r=i?.126:.205
    g.band(boot,p,0,.024,r,0,.004,n,plumb)
    g.band(iron,p,.018,.065,r,0,.009,n,plumb)
    g.band(plate,p,.061,.093,r*.854,0,.008,n,plumb)
    g.turn(iron,p,[[.087,r*.65],[.105,r*.67],[.168,r*.49],[.173,0]],n,plumb)
    for(let j=0;j<6;j++){
      const k=tau*(j+.25)/6
      const at:V=add(p,[.763*r*Math.sin(k),.09,.763*r*Math.cos(k)])
      g.band(faded,at,-.002,.009,.016,0,.002,6,plumb)
      if(fine)socketHead(g,add(at,[0,.009,0]),Y,.01)
    }
  }
  g.band(ash,anchor,.129,.949,.087,0,.017,n,plumb)
  g.band(steel,anchor,.247,.682,.091,.076,.006,n,plumb)
  for(const s of sides){
    const rail:V=add(anchor,[s*.105,0,.008])
    const upper:V=add(pin,[s*.117,0,0])
    g.loft(plate,[
      [.098,.029,.079,.007],[.173,.035,.071,.006],[.491,.016,.048,.005,0,-.008],
      [.848,.024,.051,.007],[1.032,.027,.066,.011],[1.186,.023,.104,.009],
      [1.364,.019,.061,.006],
    ],rail,vertical)
    g.band(black,upper,-.023,.027,.122,0,.007,n,bracket(s))
    g.box(zinc,add(rail,[s*.018,.563,.019]),[.033,.202,.083],.006)
    if(fine){
      for(const j of [.491,.645])
        socketHead(g,add(rail,[s*.0345,j,.019]),[s,0,0],.009)
    }
  }
  // A bolted raker replaces a massive plinth in loose road fill. Hydraulic
  // accumulator and drive cord can both be lifted clear of the open frame.
  const a:V=[.219,.154,-.081],b:V=[-.123,.798,-.01]
  const axis=along(a,b)
  g.pipe(alloy,a,b,.033,n)
  g.band(plate,a,.037,.416,.058,0,.006,n,axis)
  for(const t of [.061,.238,.389])g.band(nickel,a,t-.011,t+.011,.064,.055,.003,n,axis)
  for(const [j,end] of [a,b].entries()){
    g.band(iron,end,-.102,.097,.055,0,.006,n,front)
    g.band(carbon,end,.083,.124,.039,0,.006,n,front)
    if(fine)socketHead(g,add(end,[0,0,.124]),Z,j?.013:.018)
  }
  for(const h of [.202,.716,.827,1.157]){
    g.band(zinc,anchor,h-.031,h+.023,.12,0,.006,n,plumb)
    g.band(black,anchor,h-.016,h+.009,.124,.108,.003,n,plumb)
  }
  const door:V=[x,.484,.082]
  milled(g,black,door,.153,.278,.118,.023,.006,fine?5:1)
  g.band(iron,[x,.513,0],.118,.156,.061,0,.007,n,front)
  g.band(ash,[x,.513,0],.153,.16,.047,0,.003,n,front)
  const pack:V=[x,.669,-.163]
  g.band(jacket,pack,-.219,.176,.094,0,.009,n,plumb)
  g.band(zinc,pack,.15,.214,.098,0,.007,n,plumb)
  formedTube(g,tie,[[x,.847,-.16],[x,.94,-.227],[x,1.382,-.222],[x+.049,1.492,-.112],[.008,1.558,-.063]],.014,.08,fine?12:6)
  if(!fine)return
  g.band(guide,[x,.513,0],.158,.191,.027,0,.002,6,front)
  socketHead(g,[x,.513,.191],Z,.012)
  screws(g,add(door,[0,0,.059]),.117,.223)
  scuff(g,[x+.05,.376,.141],[x+.062,.451,.141],Z,.0027)
  weep(g,[x-.058,.59,.141],[.009,-.174,0],Z,.023,8)
  stamp(g,'A10',[x,.411,.141],.03,salt,X,Y,.001)
  weld(g,[x-.053,.36,.141],[x+.044,.36,.141],Z,.0028)
  for(let j=0;j<9;j++){
    const t=.25+j*.014
    g.band(j>6?steel:carbon,a,t,t+.006,.059,.056,.001,20,axis)
  }
  for(const j of [0,1]){
    const c=add(a,[0,.012,-.057-j*.02]),d:V=[-.173,.606,-.127-j*.044]
    strand(g,cord,bezier(c,[.215,.065,-.218],[-.041,.058,-.262],d,26),.011,9)
    g.pipe(zinc,add(d,[0,-.016,-.022]),add(d,[0,.023,0]),.017,12)
  }
}

function outrigger(g:Shell,fine:boolean){
  const n=fine?22:7
  axle(g,.181,fine)
  const high:V=[.339,1.925,0]
  const at=(u:number)=>add(pin,mul(sub(high,pin),u))
  const stop:V=[-.309,1.918,.001]
  for(const s of sides){
    const q:V=[0,0,s*.044]
    g.beam(plate,add(pin,q),add(high,q),.042,.044)
    g.pipe(zinc,add(pin,q),add(stop,q),.022,n)
  }
  const stop2=add(stop,[.084,-.096,0])
  g.beam(zinc,at(.409),stop2,.025,.034)
  g.beam(iron,stop,stop2,.026,.036)
  g.beam(black,stop2,[.021,1.895,0],.03,.038)
  const gear=at(.416)
  g.band(black,gear,-.087,.099,.08,0,.006,n,front)
  g.band(iron,gear,.085,.12,.065,0,.006,n,front)
  g.pipe(nickel,gear,[.112,1.917,.042],.023,n)
  formedTube(g,tie,[[x,1.327,0],[-.328,1.557,-.126],[-.327,1.952,-.029]],.018,.044,n)
  if(!fine)return
  for(let i=0;i<16;i++){
    const t=tau*i/16
    const p=(r:number):V=>add(gear,[Math.sin(t)*r,Math.cos(t)*r,.016])
    g.loft(zinc,[[0,.011,.064,.002],[.015,.009,.064,.002]],p(.075),
      [[Math.sin(t),Math.cos(t),0],[-Math.cos(t),Math.sin(t),0],Z])
  }
  socketHead(g,add(gear,[0,0,.12]),Z,.026)
  const spring=Array.from({length:147},(_,k):V=>{
    const p=at(.601+.293*k/146),t=tau*k/11
    return add(p,[.031*Math.cos(t),-.029*Math.cos(t),.044+.032*Math.sin(t)])
  })
  strand(g,guide,spring,.004,8)
  for(const t of [.596,.906]){
    const a=add(at(t),[0,0,.044])
    g.band(steel,a,-.014,.013,.044,0,.002,n,along(pin,high))
  }
  for(let j=0;j<4;j++){
    const p=at(.132+.188*j)
    g.band(nickel,p,-.075,.09,.019,0,.003,12,front)
    socketHead(g,add(p,[0,0,.09]),Z,.009)
  }
}

// Every louvre has two independently printed faces and an end spindle.
// The mask follows the surface of the blade and leaves the air gap open.
function vanes(g:Shell,fine:boolean){
  const n=fine?24:8
  for(const s of sides){
    const top:V=[.006,2.093+s*.228,-.018]
    g.box(iron,top,[.814,.061,.163],.008)
    g.box(black,add(top,[0,0,.073]),[.714,.038,.044],.004)
    const post:V=[.006+s*.342,2.093,-.013]
    g.box(plate,post,[.083,.463,.134],.006)
    g.box(black,add(post,[s*.035,0,0]),[.027,.432,.16],.004)
    if(fine){
      for(const h of [-.173,.005,.171]){
        socketHead(g,add(post,[s*.0485,h,-.029]),[s,0,0],.008,guide)
        g.box(iron,add(post,[0,h,.075]),[.052,.037,.046],.005)
        socketHead(g,add(post,[0,h,.098]),Z,.009)
      }
      for(const t of sides){
        socketHead(g,add(top,[t*.303,0,.095]),Z,.007)
        weep(g,add(top,[t*.303,0,.095]),[-.002,-.016,0],Z,.013,24+t)
      }
    }
  }
  for(let j=-6;j<=6;j++){
    const center:V=[.006,2.093+j*.03,0],lens=Math.abs(j)<5
    const paint=j===-3?ash:carbon
    g.box(paint,center,[.59,.026,.062],.002)
    // A consistent folded taper on each stripe gives a flat legible
    // line of motion even in the coarse asset.
    for(const s of sides){
      if(lens){
        for(const u of [-.179,0,.179]){
          const right=u+.076-.024*Math.abs(j),skew=j===0?0:Math.sign(j)*.0089
          const m=s===1?(u===0?faded:canvas):jacket
          const pos=(x:number,v:number,z:number)=>add(center,[s*x,v,s*z])
          const path=[[right-.059-skew,-.011],[right-skew,-.011],[right+skew,.011],[right-.059+skew,.011]]
          const pts=path.map(([u,v])=>pos(u,v,.0323))
          g.face(pts,m,[0,0,s])
          for(let k=0;k<4;k++){
            const l=(k+1)%4
            const p=pts[k],q=pts[l],d=sub(q,p),off:V=[0,0,-s*.0021]
            g.face([p,q,add(q,off),add(p,off)],m,[s*d[1],-s*d[0],0])
          }
        }
      }else if(Math.abs(j)===6){
        g.box(amber,add(center,[0,0,s*.032]),[.317,.006,.005],.001)
      }
      const stub:V=add(center,[s*.286,0,0])
      g.band(iron,stub,-.008,.04,.009,0,0,fine?10:6,bracket(s))
      if(!fine)continue
      g.band(guide,stub,-.002,.013,.013,.007,.002,12,bracket(s))
      for(const t of sides){
        const at=add(center,[s*.274,.001,t*.031])
        socketHead(g,at,[0,0,t],.004,iron)
      }
      g.pipe(steel,add(stub,[s*.018,0,-.009]),add(stub,[s*.018,0,.034]),.005,8)
    }
  }
  // Sealed eccentric drive. The compressor can be extracted from the
  // roadside without removing the louvres.
  const motor:V=[.298,1.844,-.002]
  g.band(black,motor,-.142,.089,.087,0,.009,n,front)
  g.band(plate,motor,.07,.123,.073,0,.012,n,front)
  g.band(guide,motor,.107,.136,.056,0,.004,n,front)
  g.band(boot,motor,.124,.141,.037,0,.001,n,front)
  if(!fine)return
  g.band(zinc,motor,.136,.153,.018,0,.002,6,front)
  for(let k=0;k<10;k++){
    const a=tau*k/10
    socketHead(g,add(motor,[.046*Math.cos(a),.046*Math.sin(a),.136]),Z,.005)
  }
  for(const s of sides){
    const x=.006+s*.304
    g.pipe(guide,[x,1.887,.033],[x,2.285,.033],.0051,9)
    for(let j=0;j<12;j++){
      const p:V=[x,1.92+j*.03,.033]
      g.pipe(steel,add(p,[s*.007,0,0]),add(p,[s*.007,.024,0]),.0031,6)
      g.band(zinc,p,-.009,.011,.006,0,.001,8,east)
    }
  }
}

// PV apron is raked away from the lane and back-braced to the index box.
// Wind can escape through both the joint at the ridge and the panel gap.
function collector(g:Shell,fine:boolean){
  const n=fine?16:6
  const end=(x:number,z:number):V=>[x,2.48-z*.416,z]
  for(const s of sides){
    const x=.007+s*.292
    g.pipe(iron,[x,2.337,-.018],end(x,-.154),.023,n)
    g.pipe(steel,[x,2.319,-.021],end(x,.132),.018,n)
    g.beam(black,end(x,-.236),end(x,.237),.025,.031)
  }
  for(const t of sides){
    const z=t*.117
    for(let j=0;j<3;j++){
      const x=.007+(j-1)*.264
      const p=end(x,z)
      const span=.206
      // Work in a right-handed frame fixed to the inclined light plane.
      const d:V=[0,-.384,.923335258]
      const u:V=[0,.923335258,.384]
      const rim=[d,X,u] as [V,V,V]
      g.loft(zinc,[[-span/2,.129,.024,.004],[span/2,.129,.024,.004]],p,rim)
      g.loft(glass,[[-span*.47,.121,.003,.002],[span*.47,.121,.003,.002]],add(p,mul(u,.024)),rim)
      if(!fine)continue
      const cell=(a:number,b:number,r:number)=>add(p,add(mul(X,a),add(mul(d,b),mul(u,r))))
      for(let k=0;k<9;k++){
        const i=-.106+.0265*k
        g.pipe(k%3===0?steel:black,cell(i,-.091,.027),cell(i,.091,.027),.00078,6)
      }
      for(const k of [-1,1]){
        const b=.042*k
        g.pipe(guide,cell(-.12,b,.0273),cell(.12,b,.0273),.0011,6)
        for(const s of sides)socketHead(g,cell(s*.119,k*.098,.024),u,.0042)
      }
    }
  }
  for(const z of [-.097,.152]){
    const y=2.454-z*.416
    g.pipe(iron,[-.39,y,z],[.409,y,z],.017,n)
  }
  if(fine){
    formedTube(g,tie,[[.242,2.486,-.164],[.327,2.391,-.224],[.374,2.226,-.163],[.355,2.126,-.047]],.009,.042,9)
    for(const x of [-.261,.285]){
      const c=end(x,.215)
      socketHead(g,c,Y,.009)
    }
  }
}

export function dust(g:Shell,fine:boolean){
  shoe(g,fine)
  outrigger(g,fine)
  vanes(g,fine)
  collector(g,fine)
}
