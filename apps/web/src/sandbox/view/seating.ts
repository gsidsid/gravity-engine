import {surveyReach} from '../land/tile.ts'
import {copyField} from './seatTiles.ts'
import {grain,seating,type Seat,type SeatBand,type Spot} from '../simulation/survey.ts'

const {step,half,rows}=seating
// Cap a job at the amount of work in 48 full rows, about 0.15 s.
const swath=48
type Job=SeatBand&{end:number,at?:Spot}

/** ground_seat samples an odd-width square, and can return just some
 * rows. Move its origin by whole strides to read a rectangular strip
 * at precisely the same lattice addresses as the complete survey. */
export function seatGrid({at=[0,0],from,end,strip}:Job):[number,number,number,number,number,number]{
 if(!strip)return [step/8,half,from,end,...at]
 const [column,width]=strip,h=width>>1,j=(from+end)>>1
 return [step/8,h,from-j+h,end-j+h,at[0]+(column+h-half)*step,at[1]+(j-half)*step]
}

function copy(next:Seat,to:number,src:Seat,start:number,count:number){
 next.heights.set(src.heights.subarray(start,start+count),to)
 next.cover.set(src.cover.subarray(grain*start,grain*(start+count)),grain*to)
 copyField(next,to,src,start,count)
}

export function putSeat(next:Seat,band:SeatBand&Seat){
 if(!band.strip){copy(next,band.from*rows,band,0,band.heights.length);return}
 const [column,width]=band.strip
 for(let i=0,j=band.from;i<band.heights.length;i+=width,j++)copy(next,j*rows+column,band,i,width)
}

/** Only the same world and road plan can supply the previous seat.
 * Neither plants still drawing there nor a later turn may see it change.
 * Return the count still to arrive and a small copy for each reply. */
export function seatBands(
 next:Seat,at:Spot|undefined,port:boolean,send:(job:Job)=>void,
 previous?:Seat,before:Spot=[0,0],
){
 let missing=0,jobs=0
 function bands(start:number,stop:number,strip?:Job['strip'],limit=swath){
   const width=strip?.[1]??rows
   const height=Math.min(width,Math.floor(limit*rows/width))
   for(let from=start;from<stop;from+=height){
     const end=Math.min(stop,from+height)
     send({at,from,end,strip})
     missing+=(end-from)*width
     jobs++
   }
 }
 const dx=((at?.[0]??0)-before[0])/step,dz=((at?.[1]??0)-before[1])/step
 // One additional column rounds up an even displacement. Avoid tiny
 // squares and frequent messages when the flight is nearly northbound.
 const width=dx?Math.max(33,Math.abs(dx)|1):0
 const reach=surveyReach(port)
 if(!previous||!at||!Number.isInteger(dx)||!Number.isInteger(dz)||
     width>=rows||Math.abs(dz)>=rows||previous.heights.length!==rows*rows||
     previous.cover.length!==grain*rows*rows||
     width&&Math.max(Math.abs(at[0]),Math.abs(at[1]))+half*step>reach){
   // A strip's displaced centre must fit inside the landing patch.
   bands(0,rows)
   return {missing}
 }
 const start=Math.max(0,-dz),stop=Math.min(rows,rows-dz)
 const west=dx<0?width:0,n=rows-width
 // Even a short north/south shift needs several replies to spread
 // the old rows across. Keep the ordinary 48-row cold jobs intact.
 const limit=width?swath:Math.max(1,Math.min(swath,Math.ceil(Math.abs(dz)/10)))
 bands(0,start,undefined,limit)
 if(width)bands(start,stop,[dx<0?0:n,width])
 bands(stop,rows,undefined,limit)
 // Faulting in all 10 MB inside one flight tick can cost half a frame.
 // Share the overlap among upcoming worker replies. A flood of other
 // replies only makes it ready sooner. Never delay the last band.
 const batch=Math.ceil((stop-start)/Math.max(1,jobs))
 let row=start
 const source=previous
 function carry(){
   const end=Math.min(stop,row+batch)
   if(!width)copy(next,row*rows,source,(row+dz)*rows,(end-row)*rows)
   else for(let j=row;j<end;j++)copy(next,j*rows+west,source,(j+dz)*rows+west+dx,n)
   row=end
   return row===stop
 }
 if(!jobs){carry();return {missing}}
 return {missing,carry}
}
