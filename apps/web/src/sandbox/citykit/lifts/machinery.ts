import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { stock } from '../../urban/terminal/profiles'
import { type Axes, X, Y, Z } from '../../vessel/geometry'
import { stroke, offset } from './survey.ts'

const pillar:Axes=[Y,Z,X], side:Axes=[Z,X,Y]
const pair=[-1,1]
const black=metal.elastic(0x15191d),seal=metal.cord(0x24292c)
const key=metal.turned(0x9eaba9),galv=metal.satin(0x747c7f)
const cut=metal.carbon(0x273035),body=metal.carbon(0x41494b)
const brass=metal.enamel(0xaf7431),red=metal.enamel(0x8b4733)
const mark=metal.stripe(0xd1bd8a),light=metal.optic(0xffcc89)
const white=metal.optic(0xc6e5e4)

// +Z is the service face, away from the street. Extrude the rails to
// the entire surveyed shaft height. The rung flight and brake cartridges
// remain independent of this stretch. A 3.218 m transfer slot runs
// between the polished keys with no transverse member inside the slot.
export function runner(g:Works,theme:PortTheme,lod:number){
  const q=g.g,t=stock[theme]
  for(const a of pair)for(const s of pair){
    const x=3.263*a,z=1.997*s
    if(!lod){
      q.box(t.frame,[x,50,z],[1.014,100,.682])
      q.box(t.rib,[x+.406*a,51,z],[.366,96.4,.551])
      continue
    }
    q.loft(t.dark,[[0,.303,.487,.106],[100,.303,.487,.106]],[x,0,z],pillar)
    q.box(cut,[a*3.716,49.896,z],[.207,99.476,.598])
    q.box(galv,[a*3.154,49.996,s*1.696],[.329,99.884,.156])
    q.box(black,[a*2.732,50.061,s*1.966],[.213,99.739,.45])
    // The outer skins are sacrificial. Ice has a closed insulated
    // duct, the ore line has a double channel for the dust purge.
    q.box(t.frame,[a*3.147,50.017,s*2.294],[.663,99.812,.127])
    if(theme==='ice'){
      q.box(t.flank,[a*3.819,50.134,z],[.159,99.564,.479])
      q.box(t.trim,[a*3.894,48.714,z-.128*s],[.036,94.21,.059])
    }else if(theme==='badlands'){
      for(const d of pair)q.box(d>0?red:galv,[a*3.816,49.653,z+.208*s*d],[.141,99.029,.106])
    }else{
      q.box(t.rib,[a*3.803,50.027,z],[.086,99.671,.348])
      q.box(t.trim,[a*3.846,50.367,z+.089*s],[.053,98.854,.074])
    }
    if(lod<2)continue
    q.box(key,[a*3.153,50.083,s*1.632],[.177,99.471,.04])
    q.pipe(galv,[a*2.613,.203,s*1.862],[a*2.613,99.802,s*1.862],.099,12)
    q.pipe(theme==='ice'?brass:seal,[a*2.627,.207,s*2.099],[a*2.627,99.763,s*2.099],.071,10)
    q.box(black,[a*3.242,49.351,s*2.356],[.273,97.472,.061])
    q.box(theme==='badlands'?brass:t.flank,[a*3.239,49.549,s*2.379],[.148,96.711,.036])
  }
  if(lod<1)return
  for(const a of pair)q.box(galv,[2.215+a*.267,49.866,2.411],[.071,99.661,.074])
  // End hangers support the ladder even on low wells where there are
  // only two intermediate ties. Intermediate brackets live on the ties.
  for(const y of [1.116,98.815]){
    q.box(body,[2.557,y,2.308],[1.361,.482,.207])
    q.box(t.rib,[2.879,y-.272,2.213],[.626,.197,.405])
  }
}

// A rung pack includes 40 individual grip bars in a nominal 12 m
// section. Shaft height is divided separately from the inspection ties.
export function ladder(g:Works){
  const q=g.g
  for(let j=0;j<40;j++){
    const h=.15+j*.3
    q.box(galv,[2.215,h,2.425],[.528,.043,.051])
    if(j%5===0)q.box(brass,[2.214,h+.008,2.447],[.422,.034,.024])
  }
}

// Split caliper and strand-jack head on the four guide posts. Viewed
// from the street, the piston and socket are framed by stepped returns.
function brake(g:Works,theme:PortTheme,lod:number,a:number,s:number,service:boolean){
  const q=g.g,t=stock[theme]
  const y=service?.32:-.07
  const x=a*3.269,z=s*2.035
  q.loft(t.frame,[[-1.136,.338,.548,.154],[-.876,.402,.654,.188],
    [.683,.402,.654,.188],[.991,.343,.556,.143]],[x,y,z],pillar)
  // The innermost face is 24 mm back from the side of the cut.
  q.box(t.rib,[a*3.861,y+.033,z],[.176,1.269,.533])
  q.box(black,[a*3.944,y+.037,z],[.053,1.073,.403])
  q.box(service?light:galv,[a*3.965,y+.263,z],[.02,.218,.312])
  if(lod<2)return
  for(const d of pair){
    q.box(galv,[a*3.958,y-.155+d*.293,z],[.033,.089,.267])
    q.box(key,[a*3.269+d*.289,y-.311,s*2.403],[.111,.158,.083])
  }
  const h=service?1.37:.829
  q.pipe(key,[a*2.627,y-.881,s*1.862],[a*2.627,y+h,s*1.862],.143,12)
  q.pipe(cut,[a*2.627,y+.702,s*1.862],[a*2.627,y+h+.082,s*1.862],.167,12)
  q.box(theme==='badlands'?brass:t.flank,[a*2.704,y+.51,s*2.171],[.455,.333,.377])
}

export function crosshead(g:Works,theme:PortTheme,lod:number,service:boolean){
  const q=g.g,t=stock[theme]
  for(const s of pair){
    const z=1.991*s
    q.box(t.frame,[0,0,z],[6.918,.692,.484])
    for(const a of pair){
      q.beam(t.rib,[a*1.459,.185,z],[a*2.987,1.713,z],.446,.498)
      if(!lod)continue
      brake(g,theme,lod,a,s,service)
      q.beam(cut,[a*1.579,.224,z+.211*s],[a*2.934,1.579,z+.211*s],.253,.174)
      if(service)q.beam(t.dark,[a*1.014,-.231,z],[a*2.826,-2.043,z],.543,.403)
      else q.box(galv,[a*2.133,-.298,z],[1.512,.393,.562])
    }
    if(!lod)continue
    q.loft(cut,[[-.089,1.793,.363,.132],[.089,1.793,.363,.132]],[0,.038,2.263*s],side)
    q.box(black,[0,.013,2.352*s],[3.181,.471,.064])
    q.box(service?white:light,[0,.104,2.383*s],[service?1.242:.571,.136,.056])
    if(service){
      q.loft(t.rib,[[-.263,1.498,.42,.194],[.263,1.498,.42,.194]],[0,-.684,z],side)
      q.box(black,[0,-.699,s*2.236],[2.399,.48,.089])
      if(theme==='ice'){
        for(const a of pair)q.box(t.flank,[a*.741,-.668,s*2.296],[1.336,.419,.092])
      }else if(theme==='badlands'){
        for(let i=-4;i<=4;i++)q.box(i%3?red:brass,[i*.244,-.694,s*2.298],[.129,.391,.102])
      }else{
        q.box(t.trim,[0,-.687,s*2.278],[2.184,.359,.074])
        for(const a of pair)q.box(galv,[a*.886,-.687,s*2.322],[.094,.402,.064])
      }
    }
    if(s>0)q.box(body,[2.356,.028,2.278],[1.251,.19,.253])
    if(lod<2)continue
    for(const a of pair){
      q.box(galv,[a*1.289,.018,2.397*s],[.173,.391,.06])
      q.box(key,[a*1.29,.129,2.427*s],[.087,.091,.042])
      q.box(black,[a*.941,-.178,2.37*s],[.352,.113,.087])
      q.box(mark,[a*.944,-.179,2.421*s],[.303,.065,.031])
      q.beam(galv,[a*1.682,.336,s*2.301],[a*2.852,1.506,s*2.301],.087,.076)
    }
  }
}

export function wellHead(g:Works,theme:PortTheme,lod:number,s:number){
  const q=g.g,t=stock[theme],z=s*offset
  for(const d of pair){
    const u=z+d*2.043
    q.box(t.frame,[stroke,-3.23,u],[7.734,1.468,.688])
    q.box(galv,[stroke,-3.926,u],[7.484,.219,.664])
    q.box(black,[stroke,-4.042,u],[3.731,.149,.547])
    q.box(s===d?light:white,[stroke,-4.111,u],[3.417,.066,.196])
    for(const a of pair){
      const x=stroke+a*3.193
      q.loft(t.rib,[[-5.795,.336,.471,.097],[-5.585,.409,.676,.137],
        [-3.711,.409,.676,.137]],[x,0,u],pillar)
      if(lod>1){
        q.box(cut,[x,-4.741,u+.395*d],[.979,1.241,.115])
        for(const k of pair)q.box(galv,[x+.314*k,-4.719,u+.451*d],[.168,1.092,.098])
      }
    }
  }
}

export function receivingBay(g:Works,theme:PortTheme,lod:number,s:number){
  const q=g.g,t=stock[theme],z=s*offset
  // Overhead framing begins beyond the loaded pallet's entire sweep.
  q.box(t.dark,[12.774,4.812,z],[3.587,.847,4.771])
  for(const a of pair){
    const u=z+a*2.025
    q.box(t.frame,[12.762,2.366,u],[3.735,4.477,.659])
    q.box(t.rib,[12.796,1.116,u],[3.802,1.891,.785])
    if(!lod)continue
    q.box(cut,[12.277,2.709,u+.332*a],[2.421,1.589,.107])
    q.box(galv,[12.151,2.702,u+.386*a],[1.711,1.343,.099])
    q.box(t.dark,[12.135,2.712,u+.438*a],[1.378,1.024,.066])
    for(let i=-2;i<=2;i++)
      q.box(theme==='ice'?brass:galv,[12.141,2.716+i*.171,u+.469*a],[1.185,.061,.073])
    if(lod<2)continue
    for(const k of pair){
      q.pipe(seal,[11.223+k*.113,1.743,u+.386*a],[11.223+k*.113,4.309,u+.386*a],.074,10)
      q.box(body,[11.227+k*.115,4.289,u+.299*a],[.176,.328,.24])
    }
  }
  if(!lod)return
  q.box(black,[11.588,4.386,z],[.819,.171,3.259])
  q.box(white,[11.582,4.313,z],[.371,.086,2.872])
  q.box(t.frame,[12.459,5.248,z],[3.072,.243,4.187])
  q.box(seal,[12.394,5.359,z],[2.462,.204,3.554])
  for(let k=-2;k<=2;k++)q.box(t.flank,[12.408+.429*k,5.455,z],[.321,.167,3.301])
}
