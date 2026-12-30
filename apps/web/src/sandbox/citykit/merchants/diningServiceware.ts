import { metal } from '../../port/metalwork'
import type { Axes, Coating } from '../../vessel/geometry'
import { type Bench, pair } from '../tenants/workbench'

const up:Axes=[[0,1,0],[1,0,0],[0,0,-1]]
const china=metal.ceramic(0xe3dcc2),celadon=metal.ceramic(0x92b7aa),jade=metal.ceramic(0x305a56)
const wax=metal.grit(0xb77940),iron=metal.satin(0x303736),spoon=metal.turned(0xc5b99d)
const folded=metal.cord(0xe8ceb3),cloth=metal.cord(0x994738)
const tea=metal.amber(0x673814),soup=metal.enamel(0xb0471d),flour=metal.grit(0xe1b275)

function cup(b:Bench,x:number,y:number,z:number,col:Coating,low=false){
  const {t,at,fine,box}=b
  const h=low?.074:.108
  t.turn(col,at(x,y,z),[[-.002,0],[-.002,.031],[.014,.041],[h,.054],
    [h+.0015,.045],[h-.017,.043],[h-.02,0]],fine?12:8,up)
  if(fine){
    t.pipe(tea,at(x,y+h-.021,z),at(x,y+h-.012,z),.042,11)
    if(!low){
      for(const k of [.028,.081])box(col,x+.065,y+k,z,.052,.012,.017)
      box(col,x+.087,y+.052,z,.013,.058,.015)
    }
  }
}

// Raised lid and swing handle clear the pour. Turn the spout away from
// the window. It remains attached even in the short production profile.
function pot(b:Bench,x:number,y:number,z:number){
  const {t,at,box,fine,ice}=b
  const col=ice?china:celadon
  t.turn(col,at(x,y,z),[[-.002,0],[-.002,.071],[.023,.113],[.107,.117],
    [.152,.074],[.157,0]],fine?14:9,up)
  t.pipe(jade,at(x,y+.143,z),at(x,y+.169,z),.083,10,.059)
  box(iron,x,y+.178,z,.051,.031,.039)
  t.pipe(col,at(x-.084,y+.062,z-.012),at(x-.187,y+.151,z-.066),.039,8,.021)
  for(const s of pair)box(iron,x+s*.094,y+.187,z,.013,.18,.022)
  box(wax,x,y+.269,z,.207,.029,.032)
  if(fine)for(const s of pair)t.pipe(spoon,at(x+s*.094,y+.101,z+.024),
    at(x+s*.094,y+.101,z+.074),.015,7)
}

function plate(b:Bench,x:number,y:number,z:number,bowl:boolean){
  const {t,at,fine}=b
  const n=fine?14:9
  if(bowl){
    t.turn(b.dry?celadon:china,at(x,y,z),[[-.002,0],[-.002,.062],
      [.013,.073],[.084,.131],[.092,.133],[.094,.122],[.018,.055],[.018,0]],n,up)
    if(fine)t.pipe(soup,at(x,y+.017,z),at(x,y+.058,z),.102,12)
  }else{
    t.turn(china,at(x,y,z),[[-.003,0],[-.003,.076],[.027,.138],
      [.034,.135],[.017,.086],[.014,0]],n,up)
    b.box(b.ice?cloth:folded,x+.003,y+.029,z,.102,.031,.178)
    if(fine)b.box(b.ice?folded:cloth,x+.001,y+.042,z+.019,.109,.021,.038)
  }
}
function sourdough(b:Bench,x:number,y:number,z:number){
  const {box,pan,t,at,fine}=b
  // Cut loaf, folded liner, edge-on cooling slots. A single serving,
  // not a uniform product shelf in front of the baker's pass.
  pan(wax,x,y+.013,z,.289,.029,.207,.012)
  box(folded,x-.018,y+.028,z+.022,.262,.009,.213)
  t.loft(flour,[[-.077,.054,.037,.019],[-.046,.074,.058,.026],
    [.055,.073,.054,.021],[.079,.046,.034,.012]],at(x-.017,y+.069,z-.005),b.view)
  if(fine){
    for(const i of [-1,0,1])
      t.beam(wax,at(x-.068,y+.116,z-.021+i*.029),at(x+.02,y+.121,z+.007+i*.029),.012,.01)
    box(iron,x+.107,y+.047,z+.015,.022,.043,.074)
    box(spoon,x+.103,y+.045,z-.071,.012,.026,.121)
  }
}

function rest(b:Bench,x:number,y:number,z:number,sticks:boolean){
  const {box}=b
  box(sticks?cloth:folded,x,y+.005,z,.219,.012,.089)
  if(b.fine){
    for(const s of pair)box(sticks?wax:spoon,x-.018,y+.014,z+s*.013,.214,.009,sticks?.007:.012)
    if(!sticks)box(spoon,x-.104,y+.016,z-.013,.047,.011,.019)
  }
}

// Seated two-tops: clear, in service or prepared for the next course.
// A folded table line and serving board are legible from the footway.
export function placeSetting(b:Bench,x:number,y:number,z:number,style:number,seed:number,w:number){
  const a=w*.224
  if(style===0){
    b.box(wax,x,y+.012,z-.043,w*.722,.027,.253)
    if(seed%3===1){
      cup(b,x-a,y+.024,z-.024,jade,true)
      cup(b,x+a,y+.024,z-.054,china,true)
      rest(b,x+.024,y,z+.14,false)
    }else{
      pot(b,x+.031,y+.025,z-.061)
      cup(b,x+a+.037,y+.026,z+.006,celadon,true)
      if(seed%2)cup(b,x-a-.034,y+.026,z+.006,jade,true)
    }
  }else if(style===1){
    cup(b,x-a,y,z+.04,b.dry?china:celadon)
    plate(b,x+a,y,z-.036,false)
    rest(b,x-a,y,z-.136,false)
  }else if(style===2){
    sourdough(b,x-a,y,z-.052)
    cup(b,x+a,y,z+.066,china)
    if(seed%2)rest(b,x+a,y,z-.115,false)
  }else if(style===3){
    plate(b,x+a,y,z-.038,true)
    rest(b,x+a,y,z+.163,true)
    if(seed%2)plate(b,x-a,y,z+.044,true)
    else cup(b,x-a,y,z-.027,b.ice?celadon:china,true)
  }else{
    const laid=seed%3!==2
    plate(b,x-a,y,z-.029,false)
    rest(b,x-a,y,z+.169,false)
    if(laid)plate(b,x+a,y,z+.037,false)
    else cup(b,x+a,y,z-.014,celadon)
    if(laid)rest(b,x+a,y,z-.166,false)
  }
}

// Preserve space for elbows. The occupied portion stays within the
// rail's 377 mm depth and the spoon is retained by the lip.
export function atRail(b:Bench,x:number,y:number,z:number,style:number,seed:number){
  if(style===2){
    sourdough(b,x-.096,y,z-.017)
    cup(b,x+.179,y,z+.023,china)
  }else if(style===0&&seed%2===0){
    pot(b,x+.063,y,z-.018)
    cup(b,x-.18,y,z+.042,china,true)
  }else if(style===3){
    plate(b,x-.042,y,z,true)
    if(b.fine)for(const s of pair)b.box(wax,x+.139+s*.014,y+.009,z,.009,.023,.231)
  }else{
    cup(b,x-.078,y,z-.027,style===1?china:celadon,style===0)
    rest(b,x+.106,y,z+.049,false)
  }
}
