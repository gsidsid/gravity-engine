import { type V, type Coating, tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, upright, coal, steel } from './craft.ts'
import { aged, ash, blueing, buff, nickel, noise } from './fabrication.ts'
import { linen, oxide, tar } from './salvage.ts'
import { letters } from './signs.ts'

const coffee=metal.enamel(0x342015),crema=metal.grit(0x996336)
const enamel=metal.enamel(0x2e4552),glaze=metal.ceramic(0x774833),slip=metal.ceramic(0xa48d67)

function fill(b:Bench,[x,y,z]:V,h:number,r:number,paint:Coating){
  const {g,n,fine}=b
  g.band(paint,[x,y,z],h-.016,h,r,0,.001,n*2,upright)
  if(!fine)return
  for(let j=0;j<15;j++){
    const a=j*.317,radius=r*(.79+.131*noise(j+8)),q=.001+.0027*noise(j)
    const p:V=[x+radius*Math.cos(a),y+h,z+radius*Math.sin(a)]
    g.band(aged(crema,.823+noise(j+6)*.436),p,-.0007,.00039+.0003*noise(j-.447),q,q*.61,0,7,upright)
  }
}

// Cups retain the serving diameter and seat height of their counter rigs.
// Rolled paper for the steam bar, double-wall metal for the heated tray,
// and a wheel-thrown cup with an exposed clay foot for the camp press.
export function sealCup(b:Bench,c:V){
  const {g,n,fine,theme}=b,[x,y,z]=c
  const k=n*2
  if(theme==='alpine'){
    g.turn(linen,c,[[0,0],[0,.034],[.004,.034],[.006,.032],[.099,.045],[.103,.046],
      [.106,.043],[.081,.039],[.013,.029],[.007,0]],k,upright)
    g.turn(oxide,c,[[.021,.034],[.024,.036],[.069,.042],[.072,.041],[.072,.039],[.024,.033]],k,upright)
    g.band(buff,c,.101,.105,.0463,.042,.0008,k,upright)
    fill(b,c,.094,.042,coffee)
    if(fine){
      for(let j=0;j<26;j++){
        const a=j*tau/26
        g.pipe(aged(oxide,1.24),[x+.036*Math.sin(a),y+.026,z+.036*Math.cos(a)],
          [x+.041*Math.sin(a),y+.067,z+.041*Math.cos(a)],.0013,5)
      }
      g.box(linen,[x,y+.047,z+.038],[.039,.031,.01],.002)
      letters(b,'R4',[x,y+.046,z+.044],.014,tar)
    }
  }else if(theme==='ice'){
    g.turn(steel,c,[[0,0],[0,.036],[.005,.041],[.078,.044],[.088,.046],[.093,.046],[.094,.041],
      [.088,.039],[.014,.033],[.011,0]],k,upright)
    g.band(coal,c,.006,.017,.043,.038,.002,k,upright)
    g.band(enamel,c,.028,.069,.045,.04,.004,k,upright)
    g.band(blueing,c,.042,.055,.046,.044,0,k,upright)
    if(fine){
      for(let j=0;j<12;j++){
        const a=j*tau/12
        g.pipe(aged(nickel,.839),[x+.044*Math.sin(a),y+.036,z+.044*Math.cos(a)],
          [x+.044*Math.sin(a),y+.062,z+.044*Math.cos(a)],.0025,6)
      }
    }
    fill(b,c,.083,.04,aged(coffee,1.274))
  }else{
    g.turn(glaze,c,[[0,0],[0,.028],[.004,.029],[.007,.026],[.012,.033],[.029,.042],
      [.051,.045],[.077,.044],[.081,.041],[.08,.038],[.048,.039],[.024,.035],[.014,.023],[.013,0]],k,upright)
    g.band(ash,c,.006,.011,.03,.027,.001,k,upright)
    g.band(slip,c,.061,.068,.045,.042,.001,k,upright)
    g.band(aged(glaze,.617),c,.07,.076,.0447,.042,.0007,k,upright)
    if(fine)for(let j=0;j<4;j++)g.band(aged(glaze,.749+j*.081),c,.036+j*.006,.039+j*.006,.0456,.042,.0007,k,upright)
    fill(b,c,.069,.0395,aged(coffee,.869))
  }
}
