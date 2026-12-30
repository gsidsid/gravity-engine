import { type Yard, sides, ink, rib, zinc } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { label, legend as print } from '../../port/legends'
import { cast, lamp, legend, slab } from '../fabric/armour'
import { cabinPanes } from '../fitout/liftGlass'

export const frost=metal.ceramic(0xd1cfc1)
export const shade=metal.carbon(0x232b32)
export const glass=metal.glass(0x17303b)
export const jade=metal.optic(0x9fe9d8)
export const bronze=metal.turned(0xb7955e)
export const slip=metal.grate(0x525153)
export const grit=metal.grit(0x7b7870)
export const copper=metal.enamel(0x904c33)
export const blue=metal.enamel(0x2c5d73)
export const plum=metal.enamel(0x8e4355)
export const leaf=metal.enamel(0x406459)
export const moss=metal.grit(0x425948)

export const routes=[
  {name:'METRO',paint:blue},
  {name:'FLIGHT ACADEMY',paint:blue},
  {name:'MARLOWE MEDICAL',paint:plum},
  {name:'GARDENS',paint:bronze},
  {name:'CENTRAL',paint:leaf},
  {name:'MINE EXCHANGE',paint:copper},
  {name:'COOPERATIVE',paint:leaf},
  {name:'FOUNDRY',paint:copper},
]

// Illuminated 4:1 direction panel. Two metal clips close over its quiet
// margin, so the printed glass has a physical fixing on the enclosure.
export function sign(d:Yard,x:number,y:number,z:number,w:number,id:number) {
  const h=w*.25
  d.box(ink,x,y,z+.026,w+.137,h+.112,.136)
  print(d.t,id,[x,y,z+.105],w,h,.48)
  for(const s of sides)d.box(d.lip,x+s*w*.49,y,z+.101,.048,h+.021,.069)
}

// The cabin doors retract into the two side pockets. Keep the threshold
// flush with the pavement. The call pad and access card reader are on
// the right-hand outer pier where they can be reached from either side.
export function doors(d:Yard,x:number,z:number) {
  const {box,mid,fine}=d
  const first=d.t.pos.length/3
  box(ink,x,1.362,z+.035,2.51,2.724,.161)
  for(const s of sides){
    const u=x+s*.572
    box(frost,u,1.264,z+.132,1.127,2.528,.094)
    if(!mid){
      box(d.sheen,u,1.591,z+.189,.864,1.138,.039)
      continue
    }
    box(rib,u,1.582,z+.173,.959,1.262,.042)
    box(d.sheen,u,1.591,z+.194,.864,1.138,.029)
    box(d.lip,x+s*1.193,1.349,z+.163,.098,2.698,.211)
    box(jade,x+s*1.19,1.911,z+.269,.028,1.227,.037)
    if(fine){
      box(d.service,u,.682,z+.176,1.048,.114,.032)
      for(let j=0;j<4;j++)box(zinc,u,.184+j*.066,z+.166,.814,.026,.054)
      box(rib,x+s*.072,1.296,z+.187,.036,2.391,.034)
    }
  }
  box(jade,x,2.639,z+.14,1.87,.068,.075)
  cabinPanes(d,first,x,0,true)
}

export function call(d:Yard,x:number,z:number) {
  const {box,mid,fine}=d
  box(cast,x,1.416,z+.048,.45,.956,.168)
  box(jade,x,1.694,z+.137,.318,.226,.045)
  if(!mid)return
  slab(d,[x,1.313,.376,.437,.067],z+.113,z+.18,d.lip,.026)
  box(shade,x,1.354,z+.187,.27,.196,.053)
  box(lamp,x,1.116,z+.15,.233,.049,.094)
  if(!fine)return
  d.t.pipe(d.feature,[x,1.352,z+.196],[x,1.352,z+.232],.079,16)
  d.t.pipe(zinc,[x,1.352,z+.225],[x,1.352,z+.247],.054,16)
  for(const s of sides)for(let i=0;i<4;i++)
    box(ink,x+s*.109,1.004+i*.023,z+.136,.139,.009,.019)
}

export function lineboard(d:Yard,x:number,y:number,z:number,name:string) {
  d.box(shade,x,y,z+.061,7.26,.974,.223)
  // The transit pictogram is legible before the letter strokes resolve.
  sign(d,x-2.32,y,z+.172,1.819,label.transit)
  if(d.mid)legend(d,name,x+1.14,y,z+.193,4.32,.482,frost)
  else d.box(d.light,x+1.07,y,z+.173,3.79,.182,.044)
}

// Bronze transoms break between panes. Keep the darkest surface behind
// the glass and physically return both the drip edge and the sill.
export function ribbon(d:Yard,x:number,y:number,z:number,w:number,h:number) {
  const {box,mid,fine}=d
  box(ink,x,y,z+.032,w,h,.197)
  box(d.sheen,x,y+.026,z+.127,w-.219,h-.257,.114)
  box(frost,x,y+h*.5-.071,z+.158,w+.107,.204,.485)
  if(!mid)return
  box(d.service,x,y-h*.5+.109,z+.125,w+.016,.237,.458)
  const n=Math.ceil(w/2.86)
  for(let i=1;i<n;i++){
    const u=x+w*(i/n-.5)
    box(i%3?d.lip:rib,u,y,z+.201,i%3?.086:.168,h-.195,.176)
    if(fine&&i%3===0)box(zinc,u,y+.117,z+.288,.067,h-.623,.071)
  }
  if(fine)box(rib,x,y+h*.186,z+.218,w-.116,.075,.107)
}
