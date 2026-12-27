// Wheel-thrown stoneware. Every vessel has a real foot, rolled lip,
// hollow neck and return glaze. Small flat rings show where a kiln prop
// prevented the glaze from running under the base.
import { type V, type Coating, X, Y, Z, tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, sides, upright } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, iron, label, nickel, noise, scuffs } from './fabrication.ts'
import { haze, linen, mill, oxide, pewter, runoff, tar } from './salvage.ts'
import { cubic, strand } from './tailor.ts'
import { cheek, push } from './machinery.ts'

export const clay=metal.grit(0x75543e),clinker=metal.grit(0x473629),bone=metal.ceramic(0x999286)
export const celadon=metal.ceramic(0x54625d),cobalt=metal.ceramic(0x343f49),umber=metal.ceramic(0x5c4538)
export const glaze=[cobalt,bone,celadon,umber,aged(cobalt,1.348)]

export function pitcher(b:Bench,c:V,r:number,h:number,stock:Coating,loop:boolean){
  const {g,n,fine}=b
  const [x,y,z]=c
  g.turn(stock,c,[[0,0],[0,r*.476],[h*.049,r*.522],[h*.109,r*.677],[h*.261,r*.879],[h*.471,r],
    [h*.612,r*.954],[h*.747,r*.726],[h*.807,r*.47],[h*.846,r*.351],[h*.943,r*.346],
    [h*.961,r*.418],[h*.989,r*.422],[h,r*.376],[h,r*.311],[h*.956,r*.282],[h*.833,r*.281],
    [h*.769,r*.442],[h*.703,r*.703],[h*.577,r*.899],[h*.455,r*.919],[h*.269,r*.804],[h*.086,r*.477],[h*.079,0]],n,upright)
  g.band(aged(clay,.916),c,h*.032,h*.071,r*.585,r*.492,.002,n,upright)
  if(loop){
    const arc=cubic([x+.31*r,y+.86*h,z],[x+1.289*r,y+.988*h,z],[x+1.609*r,y+.726*h,z],[x+.95*r,y+.544*h,z],fine?14:8)
    strand(b,aged(stock,.837),arc,.119*r,fine?9:6)
  }
  if(!fine)return
  const finish=stock===bone?cobalt:aged(bone,.827)
  g.turn(finish,c,[[.426*h,.96*r],[.43*h,1.007*r],[.462*h,1.015*r],[.467*h,.977*r]],n,upright)
  g.turn(aged(stock,.671),c,[[.554*h,.929*r],[.562*h,.981*r],[.578*h,.972*r],[.581*h,.92*r]],n,upright)
}

export function cup(b:Bench,c:V,r:number,h:number,stock:Coating){
  const {g,n,fine}=b
  g.turn(stock,c,[[0,0],[0,.74*r],[.091*h,.793*r],[.814*h,.976*r],[.964*h,r],[h,.939*r],
    [.998*h,.91*r],[.338*h,.753*r],[.141*h,.703*r],[.09*h,0]],n,upright)
  if(fine)g.band(aged(stock,.741),c,h*.739,h*.795,r*.983,r*.937,.001,n,upright)
}

// The outer taper of each bowl rests on the inner taper below it.
// A stack includes a shallow exterior foot on the bottom piece only.
export function bowls(b:Bench,c:V,r:number,count:number,stock:Coating){
  const {g,n,fine}=b
  const h=.723*r
  for(let i=0;i<count;i++){
    const v=h*i*.155,finish=aged(stock,.899+.119*noise(i+1))
    g.turn(finish,c,[[v,0],[v,.448*r],[v+.079*h,.46*r],[v+.173*h,.619*r],[v+.377*h,.791*r],
      [v+.733*h,.944*r],[v+.938*h,r],[v+h,.98*r],[v+h,.934*r],[v+.789*h,.898*r],
      [v+.494*h,.77*r],[v+.296*h,.587*r],[v+.178*h,.392*r],[v+.167*h,0]],n,upright)
    if(fine)g.band(i%2?aged(stock,.681):aged(bone,.88),c,v+.917*h,v+.963*h,r*1.007,r*.976,.001,n,upright)
  }
}

export function trough(b:Bench,[x,y,z]:V,w:number){
  const {g,fine}=b
  g.box(aged(oxide,.72),[x,y+.041,z],[w,.085,.331],.013)
  for(let j=0;j<5;j++){
    const u=x+(j-2)*w*.187
    const c:V=[u,y+.081,z]
    cup(b,c,.136,.216,glaze[j])
    g.pipe(aged(glaze[j],.763),[u,y+.21,z],[u,y+.257,z],.129,b.n)
    if(!fine)continue
    for(let i=0;i<(j===2?3:1);i++){
      const d=.041*Math.sin(j*4.171+i)
      const tip:V=[u+d,y+.368+i*.047,z-.103]
      g.pipe(aged(b.m.inlay,.613),[u-.04+.034*i,y+.217,z+.033],tip,.009,8)
      g.pipe(nickel,[tip[0],tip[1]-.023,tip[2]+.013],[tip[0],tip[1]+.014,tip[2]-.012],.014,8)
      g.pipe(aged(glaze[j],.622),[tip[0],tip[1]+.012,tip[2]-.011],[tip[0],tip[1]+.056,tip[2]-.037],.016,9,.006)
    }
    label(b,[u,y+.042,z+.1655],.189,.059,'G'+(13+j),linen,tar,true)
  }
}

// Trimming bench with cutting wire, a clay-coated kidney scraper,
// pressed ribs and folded paper order in a sprung clip.
export function ribs(b:Bench,[x,y,z]:V){
  const {g,m,fine}=b
  g.box(aged(m.inlay,.676),[x,y+.021,z],[.732,.047,.423],.011)
  for(const s of sides){
    const u=x+.282*s
    g.pipe(aged(clay,.767),[u,y+.054,z-.141],[u+.017*s,y+.064,z+.076],.021,10)
    g.pipe(nickel,[u+.009*s,y+.064,z+.047],[u+.022*s,y+.064,z+.091],.024,10)
  }
  strand(b,aged(nickel,.718),cubic([x-.292,y+.071,z+.062],[x-.258,y+.054,z-.104],[x+.217,y+.043,z+.168],[x+.302,y+.074,z+.077],19),.003,6)
  g.box(aged(m.trim,.687),[x+.114,y+.053,z-.107],[.184,.019,.124],.009)
  g.pipe(clinker,[x+.067,y+.049,z-.095],[x+.067,y+.067,z-.095],.022,11)
  g.box(aged(linen,.978),[x-.108,y+.046,z-.061],[.181,.009,.193],.003)
  g.box(ash,[x-.109,y+.051,z-.136],[.092,.012,.023],.003)
  if(fine){
    for(let i=0;i<6;i++)g.box(aged(tar,.741),[x-.117,y+.051,z-.103+i*.021],[i%3?.124:.091,.002,.005])
    scuffs(b,[x-.299,y+.0445,z+.151],X,Y,.562,.031,67,clay,17)
    g.pipe(ash,[x+.102,y+.058,z+.132],[x+.274,y+.067,z+.164],.016,8)
    g.pipe(nickel,[x+.041,y+.061,z+.123],[x+.143,y+.058,z+.141],.009,8)
  }
}

export function turntable(b:Bench,[x,y,z]:V,stock:Coating){
  const {g,n,fine,m}=b
  const c:V=[x,y,z]
  g.band(mill,c,-.003,.111,.554,0,.031,n*2,upright)
  g.turn(aged(stock,.793),c,[[.078,0],[.078,.439],[.181,.477],[.301,.392],[.528,.273],[.63,.289],[.67,.334],[.693,0]],n*2,upright)
  g.band(aged(pewter,.71),c,.599,.744,.459,0,.031,n*2,upright)
  g.band(clinker,c,.721,.796,.389,0,.017,n*2,upright)
  g.band(aged(clay,.743),c,.791,.844,.321,0,.011,n*2,upright)
  pitcher(b,[x,y+.842,z],.204,.537,aged(clay,1.194),false)
  g.box(ash,[x+.102,y+.356,z+.382],[.361,.297,.149],.023)
  g.box(aged(iron,.721),[x+.111,y+.361,z+.448],[.281,.214,.071],.013)
  push(b,[x+.193,y+.376,z+.483],.041,m.accent)
  label(b,[x+.052,y+.354,z+.4835],.083,.073,'04',linen,tar)
  cheek(b,aged(ash,.913),x-.307,.217,[[y+.092,z+.127],[y+.097,z+.621],[y+.192,z+.603],[y+.268,z+.259]])
  g.box(aged(m.frame,.775),[x-.308,y+.221,z+.462],[.199,.026,.327],.006)
  if(fine){
    for(let i=0;i<16;i++){
      const a=tau*i/16
      bolt(b,[x+.421*Math.cos(a),y+.744,z+.421*Math.sin(a)],.021,Y)
    }
    for(let i=0;i<3;i++)g.band(aged(clay,.81+.057*i),c,.841,.846,.226+.036*i,.213+.036*i,.002,n*2,upright)
    boltSet(b,[x+.11,y+.36,z+.4835],.23,.163,.015)
    runoff(b,[x+.107,y+.396,z+.4835],Z,.236,.101,clinker,71,11)
  }
}

export function firingShelf(b:Bench,[x,y,z]:V,w:number){
  const {g,m,fine}=b
  for(const s of sides)g.box(aged(iron,.721),[x+s*(w*.5-.043),y+1.167,z-.129],[.093,2.351,.209],.013)
  g.box(blueing,[x,y+1.151,z-.197],[w,2.293,.129],.011)
  for(let j=0;j<4;j++){
    const h=y+.164+.617*j
    g.box(aged(m.inlay,.633),[x,h,z],[w+.097,.096,.532],.011)
    for(let i=0;i<4;i++){
      const u=x+(i-1.5)*w*.227
      if(i===2&&j===1)continue
      if(j===1||j===3)bowls(b,[u,h+.047,z+.064],.153,3-(i%2),glaze[(i+j)%glaze.length])
      else firedOrder(b,[u,h+.047,z+.039],.131,.347+.128*noise(i*j+2+i),glaze[(i*2+j)%5],(i+j)%4)
      if(fine)label(b,[u,h,z+.266],.171,.061,'B'+(7+i+4*j),linen,tar,true)
    }
    if(fine)for(const s of sides)g.beam(haze,[x+s*w*.451,h-.164,z-.153],[x+s*w*.451,h-.019,z+.19],.029,.037,.007)
  }
}
// The orders are not interchangeable. A mineral carafe has a short
// carrying shoulder, the sealing jar has a plug, and a trial crucible
// keeps a wide interior and heavy heat band for handling with tongs.
export function firedOrder(b:Bench,c:V,r:number,h:number,stock:Coating,kind:number){
  const {g,m,n,fine}=b,[x,y,z]=c
  if(kind===0){pitcher(b,c,r,h,stock,true); return}
  if(kind===1){
    g.turn(stock,c,[[0,0],[0,.719*r],[.067*h,.832*r],[.531*h,.911*r],[.574*h,.833*r],[.597*h,.374*r],[.932*h,.363*r],[.947*h,.433*r],[.984*h,.421*r],[h,.361*r],[h,.259*r],[.571*h,.282*r],[.502*h,.774*r],[.063*h,.683*r],[.059*h,0]],n,upright)
    g.band(aged(clinker,.721),c,.121*h,.154*h,.873*r,.802*r,.003,n,upright)
    g.band(aged(m.trim,.712),c,.748*h,.837*h,.413*r,.319*r,.003,n,upright)
    if(fine){
      g.box(ash,[x,y+.336*h,z+.872*r],[1.13*r,.173*h,.026],.006)
      label(b,[x,y+.331*h,z+.872*r+.013],.946*r,.147*h,'C2',linen,tar,true)
    }
    return
  }
  if(kind===2){
    g.turn(stock,c,[[0,0],[0,.726*r],[.058*h,.806*r],[.113*h,.956*r],[.681*h,r],[.752*h,.763*r],[.766*h,.718*r],[.766*h,0]],n,upright)
    g.band(aged(iron,.689),c,.686*h,.751*h,.968*r,0,.009,n,upright)
    g.turn(aged(stock,.793),c,[[.738*h,0],[.738*h,.933*r],[.801*h,.957*r],[.883*h,.638*r],[.882*h,.19*r],[.942*h,.178*r],[.961*h,.299*r],[h,.288*r],[h,0]],n,upright)
    for(const s of sides){
      const u=x+r*.891*s
      g.box(aged(iron,.689),[u,y+.639*h,z],[r*.287,.283*h,.413*r],.009)
      g.pipe(pewter,[u,y+.723*h,z-.261*r],[u,y+.723*h,z+.245*r],.019,9)
      if(fine)bolt(b,[u,y+.723*h,z+.245*r],.021)
    }
    return
  }
  g.turn(aged(stock,.832),c,[[0,0],[0,.389*r],[.053*h,.474*r],[.143*h,.512*r],[.711*h,.982*r],[.759*h,r],[.796*h,.971*r],[.797*h,.853*r],[.705*h,.877*r],[.187*h,.445*r],[.148*h,0]],n,upright)
  g.band(aged(clay,.812),c,.594*h,.667*h,.951*r,.825*r,.004,n,upright)
  g.band(aged(oxide,.733),c,.791*h,.808*h,.961*r,.866*r,.001,n,upright)
  if(fine){
    for(let j=0;j<4;j++){
      const a=j*tau/4
      const u=x+r*.905*Math.sin(a),d=z+r*.905*Math.cos(a)
      g.pipe(aged(iron,.718),[u,y+.611*h,d],[u,y+.773*h,d],.018,7)
    }
  }
}
