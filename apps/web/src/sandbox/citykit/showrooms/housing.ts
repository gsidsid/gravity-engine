import { tile } from '../../port/kit'
import { core, windows } from '../../headhouses/section'
import { occupied } from '../stackskin/rooms.ts'
import { both, seal, iron, nickel, lamp, type Drawing } from './stock.ts'

// The lift shafts are continuous from the foundations to the mechanical
// crown. They are outside the pressure glazing, paired across the street.
// The glass line and the overlying roof never exceed the residential line.
function shafts(d:Drawing,foot:number){
  const {g,h,box,plaque,post,face,rim,shell,coat,ice,sand,mid,pg,arc}=d
  const w=pg?3.32:arc?5.76:4.95
  const x=h.x+w+1.07
  const z=h.z-(pg?7:arc?11:9)
  const depth=pg?6.75:arc?10.3:8.9
  const k=pg?1.12:1.65
  for(const s of both)for(const b of both){
    core(g,x*s,z*b,[
      [foot,w,depth,k,iron],[foot+5.17,w,depth,k,shell],
      [h.floor-9,w,depth,k,coat],[h.floor-.77,w,depth,k,face],
      [h.roof,w,depth,k,coat],[h.roof+1.58,w,depth,k,rim]
    ])
    const end=b*(z+depth),outer=s*(x+w)
    post(face,s*x,end+b*.22,foot+.37,h.roof-.26,w*.92,.74,.14)
    post(iron,outer+s*.34,b*z,foot+.48,h.roof-1.53,1.01,depth*1.15,.19)
    // Plant risers in the outer return. Heated drains are enclosed, dry
    // screens use double flanges, rain conductors remain exposed.
    for(const r of both){
      const a=b*z+r*depth*.381
      const m=ice?rim:sand?coat:nickel
      post(m,outer+s*.98,a,foot+2.79,h.roof-1.11,.5,ice?1.3:.77,.09)
      if(!mid)continue
      const n=Math.floor((h.roof-foot)/(ice?24:32))
      for(let j=1;j<n;j++){
        const y=foot+1+(h.roof-foot-3)*j/n
        box(shell,outer+s*1.09,y,a,.62,.61,2.17,.09)
      }
    }
    const high=h.soffit-h.floor
    plaque(tile.rib,x*s,h.floor+high*.53,end+b*.605,b,w*.76,high*.73,0x7d7870)
    if(!mid)continue
    for(const r of both){
      post(rim,x*s+w*.64*r,end+.08*b,foot+.29,h.floor-10,.22,.48)
      box(iron,x*s+w*r*.66,h.roof-1.12,end+.19*b,.76,1.59,.78,.13)
      box(lamp,x*s+w*r*.66,h.roof-1.04,end+.61*b,.5,.76,.13,.05)
    }
  }
}

// The two wider terraces have their own covered high-street front.
// Tenant fronts sit behind a five-metre public colonnade. Solid backs
// stop the light of the opposite street bleeding through the rear doors.
function podium(d:Drawing,w:number,z:number){
  const {g,arc,h,box,post,plaque,light,coat,shell,rim,face,ice,sand,mid,fine}=d
  const height=arc?14:11
  const half=h.u-.6,depth=h.v-.6
  core(g,0,0,[
    [0,half,depth,4,iron],[.37,half,depth,4,coat]
  ])
  core(g,0,0,[
    [.22,w-1,z-.92,2.8,seal],[height-2,w-1,z-.92,2.8,windows(tile.workshop,tile.vent,tile.shutter,shell)],
  ])
  core(g,0,0,[
    [height-2.3,half-.8,depth-.8,4,iron],[height-1.76,half-.8,depth-.8,4,face],
    [height-.49,half-.8,depth-.8,4,coat],[height,half-.8,depth-.8,4,rim]
  ])
  const count=arc?12:16
  const run=2*(w-5)/count
  for(const s of both){
    const line=s*(depth-4.54)
    const wall=s*(z-.92)
    for(let j=0;j<=count;j++){
      const x=(j-count*.5)*run
      post(j%4?coat:shell,x,line,.24,height-2.02,arc?2.43:1.73,2.46,.19)
      if(!mid)continue
      post(rim,x,line+s*1.21,.32,height-2.22,.61,.28,.06)
      light(x,height-3.32,line+s*1.368,.33,1.19,s)
      box(face,x,.77,line,arc?2.79:2.11,.98,2.85,.12)
      if(j===count)continue
      const a=x+run*.5
      const open=(j+1)%4===2
      const strip=ice?6.5:sand?7:5.49
      box(iron,a,3.6,wall+s*.31,run-.15,6.59,.92,.11)
      plaque(open?tile.door:j%3?tile.workshop:tile.shutter,a,3.37,wall+.792*s,s,run-1.34,5.29)
      box(shell,a,6.78,wall+s*(strip*.5-.12),run-.08,.42,strip,.071)
      light(a,6.77,wall+s*(strip-.1),open?run*.67:2.01,.128,s,open?0xffdc9b:0xd1e3dc)
      if(fine){
        for(const k of both){
          post(rim,a+k*(run*.5-.41),wall+s*.81,.37,6.6,.41,.55,.05)
          box(iron,a+k*2.2,1.11,wall+s*2.3,.32,1.59,.38,.07)
          box(lamp,a+k*2.2,1.93,wall+s*2.3,.27,.12,.31,.036)
        }
      }
    }
  }
  return height
}

// A complete storey is copied only along Y. Every pier, jamb and return
// stays plumb. The intermediate floors contain ducts and service access.
export function housing(d:Drawing,plinth:number){
  const {g,h,pg,arc,coat,face,rim,shell,theme,lod,mid,ice,sand,post,box,plaque}=d
  const w=h.x+(pg?2.7:arc?6.7:6.3)
  const z=h.z+(pg?2.13:arc?4.23:3.5)
  const base=pg?plinth:podium(d,w,z)
  const cap=h.floor-8.96
  const floors=pg?4:arc?2:1
  const pitch=(cap-base)/floors
  const cut=pg?3.53:arc?4.92:3.2
  const room=occupied(g,theme,lod,h.id,'housing')
  const recess=pg?0:arc?6.36:3.47
  const slot=pg?0:arc?17.28:12.11
  // At the wide observatory and the solar works the banks stand on
  // opposite sides of a recessed service gallery. The room wings and
  // the centre return rise through the same bearings on every floor.
  const wings=pg?[[0,w,0]]:[
    [-(w+slot)/2,(w-slot)/2,0],[(w+slot)/2,(w-slot)/2,0],[0,slot,recess],
  ]
  for(const [x,a,setback] of wings){
    const b=z-setback
    const notch=setback?1.16:cut
    const levels:Parameters<typeof core>[3]=[[base-.31,a,b,notch,shell]]
    for(let k=0;k<floors;k++){
      const lo=base+k*pitch,hi=lo+pitch
      const y=lo+(k?2.86:1.2)
      const plant=setback?windows(tile.ribbon,tile.vent,tile.ribbon,face):
        windows(tile.windows,tile.windows,tile.windows,coat)
      // Draw the entire wall as one ordered run of levels. Neighbouring
      // courses share a seam without concealed end caps.
      levels.push([y,a,b,notch,setback?face:coat],
        [hi-1.54,a,b,notch,plant],[hi-.12,a,b,notch,rim])
      if(k===0)continue
      for(const s of both){
        const front=s*(b+.231)
        box(iron,x,lo+.95,front,(a-notch)*2,2.68,.61,.098)
        if(mid)plaque(tile.vent,x,lo+1.03,front+s*.328,s,2*(a-notch)-1,1.81,0x97958b)
      }
    }
    core(room,x,0,levels)
    for(const s of both){
      const front=s*b
      const n=setback?2:pg?6:arc?4:8
      const space=2*(a-notch-1.44)/n
      for(let j=0;j<=n;j++){
        if(!arc&&!pg&&j%2)continue
        const i=x+space*(j-n*.5)
        const width=setback?1.45:j%3===0?2.36:1.12
        const r=sand?1.52:ice?.72:1
        post(j%3?rim:shell,i,front+s*r*.43,base-.22,cap+.25,width,r,.14)
        if(!mid)continue
        if(ice){
          post(face,i,front+s*r*.92,base+.17,cap-.07,width*.65,.31,.08)
        }else if(sand){
          for(const side of both)post(coat,i+side*.41*width,front+s*1.5,base+.74,cap-.18,.26,1.53,.048)
        }else{
          post(iron,i,front+s*1.04,base+.29,cap-.24,width*.68,.48,.079)
          post(rim,i+.16*width,front+s*1.28,base+.84,cap-.31,.13,.21)
        }
      }
      if(!mid||setback)continue
      // Cantilevered brise-soleil on the solar laboratories. On the
      // ice site the same mounting recess holds snow-catch flashing.
      const amount=pg?7:arc?6:10
      const reach=ice?.57:sand?2.34:1.39
      for(let j=1;j<=amount;j++){
        const yy=base+(cap-base)*j/(amount+1)
        if(Math.abs(yy-(base+pitch*Math.round((yy-base)/pitch)))<3)continue
        box(arc?rim:coat,x,yy,front+s*reach*.45,2*(a-notch)-.47,ice?1.1:.5,reach,.079)
      }
    }
  }
  shafts(d,pg?base-.73:.19)
  const lip=pg?1.63:1.31
  core(g,0,0,[
    [cap-.53,w-.42,z-.37,cut,iron],[cap+1.2,w-.42,z-.37,cut,rim],
    [h.floor-2.36,w-.42,z-.37,cut,face],[h.floor-lip,w-.42,z-.37,cut,iron],
    [h.floor,w-.42,z-.37,cut,coat]
  ])
  for(const s of both){
    const end=s*(z-.37)
    const run=2*(w-cut-5)
    const n=pg?10:arc?12:16
    for(let j=0;j<n;j++){
      const x=run*((j+.5)/n-.5)
      plaque(tile.vent,x,h.floor-5.24,end+s*.024,s,run/n-1.18,3.88,0x9b9893)
      if(mid)box(shell,x,h.floor-3.06,end+s*.37,run/n-.21,.36,.93,.07)
    }
  }
}
