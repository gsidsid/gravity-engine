export type Edition={width:number;data:Uint8Array}
export type LampColour=[power:number,red:number,green:number,blue:number]

// Ember colours have a photometric luminance of one. Preserve energy
// when changing from the artwork's RGB values to the light solver.
export function luminous(r:number,g:number,b:number,power:number):LampColour {
  const y=.2126*r+.7152*g+.0722*b
  return y>1e-7?[power*y,r/y,g/y,b/y]:[0,1,1,1]
}

// Integrate the front of one physical light box, in the same orientation
// and transfer curve as media/screens. The LED sheet is already in CPU
// memory at print time. No texture readback or per-frame image work.
// A column of samples follows the world axis, from the ground upwards.
export function printedLight(plate:Edition,row:number,w:number,h:number,part:number,total:number):LampColour {
  const {data,width}=plate
  let red=0,green=0,blue=0
  function sample(x:number,y:number,gain=1) {
    const p=4*((row*256+Math.floor(y))*width+Math.floor(x))
    red+=data[p]*data[p]*gain
    green+=data[p+1]*data[p+1]*gain
    blue+=data[p+2]*data[p+2]*gain
  }
  const across=12,down=9
  const span=Math.min(10.2,.43*w)
  for(let j=0;j<down;j++)for(let i=0;i<across;i++){
    // Stagger samples to avoid locking to the pitch of the slats or type.
    const x=(i+(j%3+.5)/3)/across,y=(j+(i%4+.5)/4)/down
    const u=w>h?(part+x)/total:x
    const v=1-(w>h?y:(part+y)/total)
    if(h<3){
      const q=(u-.5)*w/span
      const a=(Math.abs(q)-.05)/.95
      if(a>=0&&a<=1){
        const t=Math.max(0,Math.min(1,.5+(v-.5)*h*.81))
        sample(1544+496*(q<0?1-a:a),q<0?8+88*t:112+88*t,q<0?1:.72)
      }else if(a>1)sample(1640,230,.215) // luminous tubes beyond the wordmark
    }else if(w<h)sample(584+944*v,248-240*u)
    else sample(8+560*u,8+240*v)
  }
  const k=1/(255*255*across*down)
  const y=(.2126*red+.7152*green+.0722*blue)*k
  // The driver limits full-white current. A dark panel stays dark, while
  // dense white lettering still lays a visible reflection on wet metal.
  return luminous(red*k,green*k,blue*k,192/(.34+y))
}
