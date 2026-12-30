import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { Coating, V } from '../../vessel/geometry'
import type { Pass } from './earth'

const steel=metal.satin(0x666e6a),web=metal.carbon(0x293031),liner=metal.carbon(0x181f20)
const wood=metal.grit(0x865f3e),stone=metal.grit(0x767669),cap=metal.satin(0x959e99)
const bar=metal.enamel(0x434f50),oxide=metal.grit(0x784230),clay=metal.grit(0xb17c50)
const copper=metal.satin(0xb27c4e),enamel=metal.enamel(0xafb9b8)
const louvre=metal.enamel(0x495967),amber=metal.optic(0xe4aa68)

// Public access between two root cells, in the six metre alley. All
// machinery sits in the two outer 94 cm strips, with a 4.12 m through walk.
export function gallery(w:Works,theme:PortTheme,level:Pass,x:number,length:number,
                        seed:number) {
  const g=w.g,cold=theme==='ice',dry=theme==='badlands'
  const L=length/2,hand=seed%2===0?-1:1
  const b=(m:Coating,u:number,h:number,z:number,a:number,t:number,d:number,cut=0)=>
    g.box(m,[x+u,h+t/2,z*hand],[a,t,d],level===2?cut:0)
  const post=(u:number,y:number,z:number):V=>[x+u,y,hand*z]
  const stem=(m:Coating,p:V,q:V,h:number,d:number)=>g.beam(m,p,q,h,d)
  const plinth=cold?web:dry?oxide:stone
  // Walkable groove sill and two debris slots. Where paths intersect,
  // the low drainage course passes under the transverse approach.
  const strip=(m:Coating,a:number,d:number,y:number,z:number,half:number)=>{
    g.face([post(a,y,z-half),post(a,y,z+half),post(d,y,z+half),post(d,y,z-half)],m,[0,1,0])
  }
  const floor=metal.footway(cold?0x565e5d:dry?0x8d745e:0x6c7165)
  strip(floor,-L,L,.038,0,2.85)
  for(const s of [-1,1]){
    strip(liner,-L,L,.046,s*1.95,.119)
    strip(steel,-L,L,.049,s*2.057,.02)
    if(level){
      const n=Math.ceil(length/1.74)
      for(let i=0;i<n;i++){
        const a=-L+i*length/n
        strip(metal.grate(0x494f4e),a+.018,a+length/n-.013,.053,s*1.93,.082)
        if(s===1)strip(web,a+.005,a+.032,.045,0,1.831)
      }
    }
  }
  const bays=Math.ceil((length-1.2)/6.9),step=(length-1.2)/bays
  const pegs=Array.from({length:bays+1},(_,i)=>step*(i-bays/2))

  if(!dry&&!cold){
    // Timber caps on split precast saddles. Keep the bays at the ends
    // empty for turning carts. Short sleeves suspend a slender handrail
    // on the basin side, independent of the timber expansion joints.
    for(let i=0;i<bays;i++){
      const u=pegs[i]+step/2,r=i%2===0?-1:1
      if((i+seed)%4===2)continue
      const size=Math.min(5,step-.74)
      b(plinth,u,.012,2.512*r,size,.293,.612,.032)
      b(web,u,.305,2.503*r,size-.084,.06,.576,.013)
      if(!level)b(wood,u,.365,2.511*r,size+.066,.097,.672)
      else {
        for(let j=-2;j<=2;j++)b(j===1?metal.grit(0x765436):wood,
          u,.365,2.511*r+j*.137,size+.066,.097,.124,.008)
        for(const side of [-1,1]){
          const sx=u+side*(size*.5-.203)
          b(web,sx,.05,2.907*r,.084,.932,.083,.009)
          b(steel,sx,.072,2.907*r,.127,.126,.129,.006)
          if(level===2)for(const z of [2.23,2.79])
            b(cap,sx,.46,z*r,.028,.008,.028,.003)
        }
        b(steel,u,.98,2.907*r,size-.056,.058,.067,.009)
      }
    }
    return
  }

  // The warm return runs at seat height. A second, smaller service line
  // disappears into its own insulated sleeve at each structural bay.
  if(cold) {
    for(const z of [-2.571,2.571]){
      const a=post(pegs[0],.733,z),d=post(pegs[bays],.733,z)
      if(level){
        g.pipe(steel,a,d,.232,level===2?18:9)
        const side=z<0?-1:1
        g.pipe(copper,post(pegs[0],1.092,z),post(pegs[bays],1.092,z),.083,level===2?12:7)
        for(let i=0;i<bays;i++){
          const u=pegs[i]+step*.39
          g.pipe(bar,post(u-.161,.733,z),post(u+.161,.733,z),.275,level===2?18:9)
          if(level===2)for(const j of [-1,1])
            g.pipe(cap,post(u+j*.083-.017,.733,z),post(u+j*.083+.017,.733,z),.287,16)
          if(level===2)b(web,u,.449,z+side*.142,.108,.614,.076,.014)
        }
      }else stem(steel,a,d,.373,.398)
    }
  }
  const H=cold?3.82:4.48
  for(let i=0;i<=bays;i++){
    const u=pegs[i]
    for(const s of [-1,1]){
      const z=2.571*s
      b(plinth,u,0,z,.63,.39,.651,.049)
      b(cold?bar:web,u,.388,z,.294,H-.387,.299,.017)
      if(level){
        b(cap,u,.386,z,.388,.053,.409,.007)
        b(cold?enamel:oxide,u,.435,z,.12,H-.446,.317,.011)
        b(steel,u,H-.309,z,.357,.253,.36,.019)
        if(level===2){
          for(const v of [-.226,.226])for(const q of [-.227,.227])
            b(cap,u+v,.389,z+q,.043,.033,.042,.006)
          b(bar,u,H-.251,z,.403,.052,.41,.006)
        }
      }
    }
    if(cold||level) b(cold?steel:bar,u,H,0,.214,.183,5.653,.021)
  }
  for(const z of [-2.534,2.534]){
    b(web,0,H-.063,z,length-.46,.329,.216,.011)
    if(level)b(cold?cap:clay,0,H+.214,z,length-.59,.018,.25,.004)
  }

  // Frost's narrow, heated centre lights slide between insulated
  // leaves. Copper uses spaced sailcloth on a shallow two-way cable
  // catenary. No leading edges or diagonal public floors.
  for(let i=0;i<bays;i++){
    const u=pegs[i]+step/2
    if(cold){
      b(bar,u,H+.18,0,step-.065,.14,5.035,.023)
      for(const j of [-1,1]){
        b(enamel,u,H+.32,j*1.49,step-.093,.156,2.051,.029)
        if(level) {
          b(steel,u,H+.414,j*2.579,step-.074,.136,.179,.018)
          b(steel,u,H+.475,j*1.429,step-.145,.027,.063,.007)
          b(web,u,H+.02,j*1.846,step*.45,.178,.234,.013)
          b(amber,u,H+.002,j*1.846,step*.43,.019,.095,.004)
        }
      }
      w.heatedFloor(()=>b(louvre,u,H+.32,0,step-.054,.086,.887,.023))
      if(level===2)for(const t of [-.348,-.174,0,.174,.348])
        b(cap,u+step*t,H+.402,0,.048,.047,.944,.006)
    }else{
      if((i+seed)%5===3)continue
      const pigment=i%3?clay:metal.grit(0x91604a)
      const slices=[2,5,9][level]
      function pin(t:number,s:number):V{
        const drop=(.27+.049*Math.cos(i))*Math.sin(Math.PI*t)
        return post(u+(t-.5)*(step-.197),H+.191-drop,s*(2.543-.64*drop))
      }
      for(let k=0;k<slices;k++){
        const a=k/slices,d=(k+1)/slices
        for(const r of [-1,1]){
          const sheet=[pin(a,r),pin(d,r),pin(d,0),pin(a,0)]
          g.face(sheet,pigment,[0,1,0])
          g.face(sheet,metal.grit(0x886446),[0,-1,0])
          if(level)stem(web,pin(a,r),pin(d,r),.039,.043)
        }
      }
      if(level===2){
        for(const v of [0,1])for(const j of [-1,1]){
          const q=pin(v,j),stay=post(u+(v-.5)*step,H+.076,j*2.551)
          stem(copper,stay,q,.067,.058)
        }
      }
    }
  }
}
