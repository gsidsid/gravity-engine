// Common field-replaceable kiosk modules. Contacts, release plates and
// the printed chit are scaled with the reader's mounting holes.
import { type V, X, Z } from '../../vessel/geometry'
import { type Bench, sides, coal, steel } from './craft.ts'
import { aged, ash, bezel, blueing, bolt, boltSet, iron, label, nickel, plate, scuffs } from './fabrication.ts'
import { linen, mill, oxide, pewter, runoff, tar } from './salvage.ts'
import { letters } from './signs.ts'

export function slip(b:Bench,[x,y,z]:V,w:number){
  const {g,fine,m}=b
  const p=(a:number,h:number,d:number):V=>[x+a*w,y+h*w,z+d*w]
  g.box(blueing,p(0,0,.029),[w,.343*w,.228*w],.016)
  g.box(steel,p(0,.097,.125),[.873*w,.099*w,.122*w],.009)
  g.box(coal,p(0,.021,.144),[.794*w,.084*w,.08*w],.004)
  g.box(m.signal,p(.369,-.086,.144),[.104*w,.026*w,.013*w])
  g.beam(aged(linen,1.102),p(-.063,.024,.164),p(-.063,-.042,.312),.0026,.468*w)
  g.beam(linen,p(-.063,-.038,.31),p(-.063,-.367,.383),.0021,.466*w)
  if(fine){
    for(let j=0;j<6;j++){
      const y=.069+j*.047,d=.32+j*.01
      g.box(ash,p(-.091,-y,d),[(j===0?.31:j%2?.27:.215)*w,(j? .011:.021)*w,.004])
    }
    for(const s of sides)bolt(b,p(s*.427,-.076,.143),.016)
  }
}

export function reader(b:Bench,[x,y,z]:V,width:number,name:string,state:string){
  const {g,fine,m}=b
  const p=(a:number,h:number,d:number):V=>[x+a*width,y+h*width,z+d*width]
  const dim=(w:number,h:number,d:number):V=>[w*width,h*width,d*width]
  plate(b,p(0,0,.063),width,width*1.26,width*.172,aged(m.frame,.859),.038)
  plate(b,p(0,.173,.143),width*.914,width*.821,width*.079,blueing,.028)
  g.box(m.glass,p(0,.179,.182),dim(.829,.696,.033),.006)
  bezel(b,p(0,.179,.186),width*.887,width*.762,width*.042,nickel,width*.043)
  letters(b,name,p(0,.378,.202),width*Math.min(.133,.696/(name.length*.93)),m.signal)
  letters(b,state,p(-.124,.133,.202),width*.094,aged(linen,1.217))
  for(let j=0;j<5;j++){
    const w=j===4?.081:.111
    g.box(j===4?mill:m.signal,p(-.27+j*.131,-.024,.199),dim(w,.029,.009))
  }
  g.box(ash,p(.251,.151,.2),dim(.167,.182,.012))
  for(const s of sides)g.beam(m.glow,p(.204,.154+s*.048,.207),p(.293,.154,.207),width*.014,width*(.011+.002*s))
  // Reed switches in two moulded keys, plus a steel payment slot.
  plate(b,p(.179,-.403,.154),width*.478,width*.286,width*.071,mill,.022)
  g.box(coal,p(.18,-.376,.189),dim(.388,.071,.051),.006)
  g.box(pewter,p(.181,-.359,.211),dim(.311,.024,.017),.002)
  g.box(m.glow,p(.184,-.461,.19),dim(.171,.021,.007))
  for(const s of sides){
    const u=-.337+(s+1)*.092
    g.pipe(iron,p(u,-.4,.134),p(u,-.4,.19),width*.083,12)
    g.pipe(s>0?aged(m.accent,.718):pewter,p(u,-.4,.184),p(u,-.4,.207),width*.064,12)
    if(fine){
      g.box(coal,p(u,-.397,.208),dim(.067,.013,.006))
      if(s>0)g.box(coal,p(u,-.397,.21),dim(.013,.064,.006))
    }
  }
  if(fine){
    boltSet(b,p(0,-.012,.149),.864*width,1.067*width,.013)
    runoff(b,p(.274,-.524,.149),Z,width*.241,.074*width,tar,16,7)
    scuffs(b,p(-.351,-.533,.149),X,Z,.285*width,.017,18,oxide,7)
    label(b,p(-.244,.559,.1825),width*.249,.034,'T7',tar,linen,true)
  }
}
