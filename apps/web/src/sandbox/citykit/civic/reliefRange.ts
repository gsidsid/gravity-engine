import { formedTube,metal } from '../../port/metalwork'
import { sweep } from '../../urban/terminal/profiles'
import { type Shelter,alloy,bronze,green,hands,ivory,milk,steel,tar } from './reliefFrame.ts'

const fir=metal.grit(0x8e6344),sap=metal.grit(0xb88a5a)
const patina=metal.enamel(0x446859),lead=metal.carbon(0x394448)

// The two pitches drain to the middle. An open brass catch box takes
// water to the back and then down to the drain shoe by the left column.
export function rain(a:Shelter){
  const {b,t,g,p,level,fine,cross,stud}=a
  const soffit=(x:number)=>3.382+Math.abs(x)*.094
  sweep(g,[-3.498,0,3.498].map(x=>{
    const y=soffit(x)
    return [[x,y,-1.491],[x,y,1.274],[x,y+.159,1.274],[x,y+.159,-1.491]]
  }),[lead,patina,p.shell,patina],patina)
  b(bronze,0,3.358,-.073,.302,.169,2.809,.027)
  b(lead,0,3.312,-.037,.237,.102,2.778)
  for(const s of hands){
    const x=s*2.968
    b(lead,x,.117,-1.262,.433,.234,.347,.036)
    b(p.flank,x,1.794,-1.262,.262,3.338,.187,.012)
    b(p.frame,x,3.551,-.048,.194,.258,2.697)
    t.beam(p.frame,[x,2.53,-1.27],[x,3.508,.328],.137,.134)
    b(bronze,s*1.098-.787,3.622,1.221,.109,.193,.242,.013)
    b(lead,1.384*s,3.207,.037,.353,.107,1.668,.014)
    b(milk,1.384*s,3.153,.037,.184,.022,1.496)
    for(const k of hands){
      b(steel,1.384*s,3.367,k*.666+.037,.109,.296,.092)
      if(level)b(green,x+k*.126,1.828,-1.242,.043,3.281,.228)
    }
    if(!level)continue
    for(const y of [.387,2.613,3.33]){
      b(patina,x,y,-1.255,.352,.136,.295,.014)
      for(const k of hands)stud(x+k*.087,y,-1.108,.019)
    }
    for(let j=1;j<=9;j++){
      const u=s*(j*.306+.044)
      b(j%3===1?sap:fir,u,soffit(u)-.024,-.086,.267,.088,2.631,.006)
    }
    for(const k of hands)b(alloy,1.384*s+.129*k,3.161,.037,.031,.064,1.601)
    if(fine){
      for(let j=0;j<6;j++)b(bronze,1.384*s,3.145,-.551+j*.236,.295,.024,.009)
      for(let j=0;j<7;j++){
        const u=s*(.437+j*.386)
        b(bronze,u,soffit(u)+.084,1.278,.118,.078,.026,.009)
        stud(u,soffit(u)+.084,1.291)
      }
    }
  }

  // A front-facing marker and a perpendicular panel high over the
  // transfer bay make the call point visible from along the walk.
  b(green,1.416,3.748,1.264,.831,.674,.294,.032)
  b(ivory,1.416,3.748,1.411,.713,.571,.037,.009)
  b(lead,1.416,3.748,1.431,.625,.527,.029)
  cross(1.416,3.748,1.449,.443)
  b(green,3.23,4.042,-.783,.376,.819,.883,.039)
  cross(3.424,4.042,-.783,.561,1)
  if(!level)return
  b(p.frame,-2.586,.229,-1.35,.318,.458,.284,.023)
  b(steel,-2.586,.471,-1.35,.269,.089,.243)
  formedTube(t,bronze,[[0,3.356,-1.343],[0,3.062,-1.343],[-2.586,3.062,-1.343],[-2.586,.43,-1.343]],.072,.139,fine?14:7)
  for(const y of [.58,1.277,2.574]){
    b(alloy,-2.775,y,-1.323,.409,.061,.079)
    t.pipe(steel,[-2.586,y-.046,-1.343],[-2.586,y+.046,-1.343],.093,fine?12:6)
  }
  for(const x of [-.819,-2.118]){
    b(steel,x,3.275,-1.345,.052,.491,.045)
    t.pipe(patina,[x-.071,3.062,-1.343],[x+.071,3.062,-1.343],.081,fine?12:6)
  }
  if(fine)for(const k of hands){
    b(p.dark,.168*k,3.351,-.061,.042,.086,2.674)
    b(steel,.138*k,3.342,1.298,.047,.187,.054)
    for(const s of hands)stud(1.416+s*.367,3.748+.289*k,1.411)
  }
}
