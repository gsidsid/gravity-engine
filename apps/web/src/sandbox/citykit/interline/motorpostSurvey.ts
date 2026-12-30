import type { StationBox } from '../../simulation/sites'

type Row={box:StationBox}

/** Centre on A1 road grade. Keep the pole plumb on either slope, with no
 * pitch in the instance. The deep feet engage the deck at |grade|≤.025.
 * Both clearances include a service vehicle on the outer shoulder. */
export function* motorpostBoxes(x:number,y:number,z:number,dx:number,dz:number,route:boolean,approach=false,opening=false):Generator<Row>{
  function seat(a:number,b:number,u:number,v:number,lo:number,hi:number):Row{
    const i=(a+b)*.5,j=(u+v)*.5
    return {box:[x+dx*i-dz*j,z+dz*i+dx*j,(b-a)*.5,(v-u)*.5,y+lo,hi-lo,dx,-dz]}
  }
  if(approach){
    // Three independent islands, with the open carriageways in between.
    yield seat(-1.748,1.748,-.699,.699,1.046,3.122)
    for(const s of [-1,1])if(!opening||s>0)
      yield seat(-1.798,1.798,s*14.921-.807,s*14.921+.807,1.411,3.982)
  }else if(route){
    for(const s of [-1,1])yield seat(-2.34,2.34,s*15.03-.95,s*15.03+.95,1.07,21.96)
    yield seat(-3.98,3.98,-15.967,15.967,9.26,17.64)
  }else{
    yield seat(-1.748,1.748,-.695,.695,1.046,21.96)
    yield seat(-2.08,2.08,-12.45,12.45,13.724,21.91)
  }
}
