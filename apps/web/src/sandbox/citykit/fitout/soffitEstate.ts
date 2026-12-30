import { freightBay } from './freightBay.ts'
import type { Drawing } from '../../urban/estates/drawing'
import { metal } from '../../port/metalwork'
import { X, Y, Z } from '../../vessel/geometry'
import {
  type Bench, bench, brass, felt, gun, hands, iron, nickel, porcelain, seal, steel,
} from './supportsKit.ts'

const lamp=metal.optic(0xffce91)
const jade=metal.optic(0x8ec3b5)
const drain=metal.turned(0x916e47)

// The floor of the public court is also the lid of this beam. The wall
// plate collects loads from the infill while the long edge girder lands
// on a pair of 1240 mm piers. The central joint sits above the entrance.
export function weatherEdge(site:Drawing,u:number,v:number){
  const {lease,hot,cold,p,core}=site
  const a=bench(site.g.g,site.theme,lease.name+' cornice',0,v,site.near)
  const {t,box,at,fine}=a
  const end=u-2.1,span=2*end
  const freight=lease.use===3
  const pairs=Math.ceil(end/(freight?18:lease.use===1?15.5:19.4))
  const n=pairs*2,pitch=span/n
  const y=5.874
  t.face([at(-u,y,2.105),at(u,y,2.105),at(u,6,2.105),at(-u,6,2.105)],p.rib,Z)
  t.face([at(-u,y,0),at(u,y,0),at(u,y,2.105),at(-u,y,2.105)],site.soffit,[0,-1,0])
  for(const s of hands){
    const x=s*u
    t.face([at(x,y,0),at(x,y,2.105),at(x,6,2.105),at(x,6,0)],p.frame,[s,0,0])
    box(p.flank,x-s*.146,5.527,1.036,.254,.733,2.071)
  }
  box(site.soffit,0,5.504,.241,span+3.967,.781,.426)
  box(core,0,5.613,1.75,span+3.939,.543,.28)
  if(hot){
    box(p.frame,0,5.337,1.752,span+3.994,.123,.507)
    box(p.rib,0,5.802,1.895,span+3.963,.113,.318)
  }else if(cold){
    box(p.flank,0,5.359,1.372,span+3.918,.321,.851)
    box(gun,0,5.289,1.878,span+3.926,.157,.316)
  }else{
    box(p.frame,0,5.324,1.761,span+3.973,.157,.428)
    box(drain,0,5.795,2.02,span+3.976,.164,.152)
  }
  const job={...a,site,freight}
  for(let i=0;i<=n;i++){
    const x=i*pitch-end
    const bearing=i===0||i===n
    bracket(job,x,bearing)
    if(bearing){
      const s=i===0?-1:1
      box(site.concrete,x,5.207,.633,1.284,.221,1.26)
      box(core,x,5.343,.606,1.182,.138,1.19)
      if(fine){
        const q=x+s*.351
        box(site.lining,q,5.272,1.253,.292,.222,.169)
        a.stud(nickel,q,5.246,1.333,.052)
        if(!hot&&!cold&&s===lease.direction){
          t.pipe(drain,at(q,5.56,.98),at(q,5.56,1.664),.094,9)
          t.pipe(steel,at(q,5.56,1.452),at(q,5.56,1.584),.128,8)
          box(gun,q,5.453,1.094,.241,.361,.324)
        }
      }
    }
    if(i===n)break
    const mid=x+pitch*.5
    const hand=i<n*.5?-1:1
    const entry=i===n*.5||i===n*.5-1
    if(hot)rack(job,mid,pitch,hand,entry)
    else if(cold)cartridge(job,mid,pitch,hand,entry)
    else pan(job,mid,pitch,hand,entry)
    if(!cold && lease.name==='Hammer Yard' && (i===0||i===n-1))
      freightBay(a,mid,pitch,hand,hot,hand===lease.direction)
  }
}

type Rail=Bench&{site:Drawing;freight:boolean}

function bracket(a:Rail,x:number,bearing:boolean){
  const {site,box,t,at,stud,fine}=a
  const {hot,cold,core,p,lining}=site
  const width=bearing?.643:cold?.486:.318
  if(hot){
    // A built-up member. The flanges overhang an exposed web,
    // leaving the opposite end of the bearing visible from below.
    box(p.frame,x,5.521,1.025,width*.42,.717,1.984)
    box(lining,x,5.164,1.051,width,.132,1.902)
    box(core,x,5.815,1.014,width+.124,.143,1.814)
  }else if(cold){
    box(p.rib,x,5.489,1.063,width,.773,1.982)
    box(p.frame,x,5.186,.915,width+.093,.18,1.377)
  }else{
    const r=width*.5
    t.loft(site.concrete,[
      [.069,.393,r,0,5.488],[.955,.393,r,0,5.488],
      [1.287,.318,r,0,5.563],[1.971,.318,r,0,5.563],
    ],at(x,0,0),[Z,Y,X])
  }
  box(cold?p.shell:hot?iron:p.flank,x,5.497,1.948,width+.042,.527,.224)
  if(!fine)return
  box(core,x,5.501,2.061,width-.022,.351,.034)
  const q=bearing?2:1
  for(let k=0;k<q;k++)for(const s of hands)
    stud(bearing?brass:steel,x+(q>1?k?.174:-.174:0),5.501+s*.094,2.071,.041)
  if(!bearing){
    box(steel,x,5.222,.249,width+.047,.237,.393)
    box(gun,x,5.268,.426,width+.108,.141,.083)
  }
}

// Glazed ceramic lids protect the drainage pan. A narrow open seam
// is left between each pair. The outlet sits on the weather side.
function pan(a:Rail,x:number,w:number,s:number,entry:boolean){
  const {site,box,t,at,fine,stud}=a
  const span=w*.5-.331
  for(const k of hands){
    const u=x+k*(span*.5+.027)
    box(site.ceramic,u,5.524,1.928,span,.389,.206)
    if(fine){
      box(site.back,u,5.361,2.029,span-.093,.047,.037)
      box(steel,u,5.694,2.026,span-.11,.06,.055)
      for(const h of hands)stud(nickel,u+h*(span*.5-.156),5.594,2.027,.031)
    }
  }
  // The second transverse carries the removable luminaire tray.
  box(site.p.rib,x,5.566,.987,.221,.683,1.728)
  if(!fine)return
  t.pipe(drain,at(x-w*.5+.074,5.553,1.416),at(x+w*.5-.074,5.553,1.416),.076,7)
  for(const h of hands){
    const q=x+h*w*.26
    box(gun,q,5.711,1.405,.126,.349,.195)
    t.pipe(steel,at(q-.084,5.553,1.416),at(q+.084,5.553,1.416),.11,8)
  }
  const u=x-s*w*(entry?.281:.165)
  const length=Math.min(3.71,w*(entry?.293:.203))
  box(site.core,u,5.713,.826,length+.116,.353,.542)
  box(seal,u,5.555,.827,length,.17,.393)
  box(entry?jade:nickel,u,5.481,.827,length-.177,.079,.163)
  for(const k of hands)box(brass,u+k*(length*.5-.099),5.506,.835,.138,.161,.401)
}

// Warm intake on the underside. The cassettes open outwards over the
// pavement, independently of the heat exchanger's fixed feed trunk.
function cartridge(a:Rail,x:number,w:number,s:number,entry:boolean){
  const {site,box,stud,fine}=a
  const back=x-s*w*.171
  const span=w*.301
  box(site.ceramic,back,5.591,1.898,w*.623,.502,.327)
  box(site.p.frame,x+s*w*.311,5.604,1.961,span+.276,.449,.153)
  box(site.p.shell,x,5.507,.754,w-.59,.603,1.159)
  if(!fine)return
  box(felt,back,5.231,1.046,w*.563,.169,.532)
  for(let j=0;j<4;j++)box(steel,back,5.153,.864+j*.124,w*.547,.085,.067)
  for(const k of hands){
    const q=back+k*w*.277
    box(site.p.rib,q,5.242,1.048,.169,.252,.643)
    box(site.lining,q,5.564,2.064,.172,.333,.051)
    stud(steel,q,5.512,2.079,.038)
    stud(steel,q,5.668,2.079,.038)
  }
  const u=x+s*w*.311
  box(iron,u,5.565,2.037,span-.128,.26,.088)
  box(entry?lamp:porcelain,u,5.564,2.073,span-.294,.102,.042)
  box(steel,u,5.295,.851,span-.034,.261,.542)
  box(gun,u,5.181,.85,span-.164,.12,.421)
  for(const k of hands)box(entry?lamp:nickel,u,5.131,.85+k*.109,span-.421,.05,.069)
}

// Removable dust lids are separated by open pin pockets. The conduit
// tray and hydraulic line can be unshipped without disturbing the web.
function rack(a:Rail,x:number,w:number,s:number,entry:boolean){
  const {site,box,t,at,stud,fine,freight}=a
  const {p,lining}=site
  const offset=freight?.167:.219
  for(const k of hands){
    const q=x+w*k*offset
    box(lining,q,5.561,1.911,.25,.434,.281)
    box(p.frame,q,5.493,.916,.138,.782,1.549)
    box(p.rib,q,5.183,.957,.287,.141,1.522)
  }
  box(p.flank,x,5.592,1.916,w*(offset*2)-.346,.323,.106)
  if(!fine)return
  const left=x-w*.5+.073,right=x+w*.5-.073
  for(const k of hands){
    const z=.866+k*.184
    t.pipe(k===s?brass:seal,at(left,5.451,z),at(right,5.451,z),k===s?.086:.063,7)
    const q=x+w*k*offset
    box(steel,q,5.43,.845,.176,.301,.682)
    box(gun,q,5.559,2.045,.161,.301,.042)
    stud(nickel,q,5.56,2.061,.068)
    const n=x+w*k*(offset+.5)*.5
    box(iron,n,5.599,1.917,w*(.41-offset),.315,.113)
    if(k!==s||freight)for(const d of hands)
      box(steel,n,5.583+d*.067,1.985,w*(.392-offset),.069,.139)
    else box(entry?lamp:lining,n,5.603,1.963,w*(.396-offset),.084,.094)
  }
  box(p.frame,x,5.362,.858,.283,.337,.82)
  box(iron,x,5.539,.497,.229,.729,.193)
  box(steel,x,5.558,1.229,.246,.696,.185)
}
