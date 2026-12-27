import { Y } from '../../vessel/geometry'
import { yard } from '../mobility/coachwork.ts'
import { socket, street } from './fabrication.ts'
import { alpineSurvey } from './drawingBenchAlpine.ts'
import { iceSurvey } from './drawingBenchIce.ts'
import { desertSurvey } from './drawingBenchDust.ts'

export const drawingBench=street('drawing-bench',[4.57,1.57,1.983],
  'Face the scale toward the working aisle. Keep the rear plotter accessible and leave the chart rolls clear to lift out.',
  [.43,.653,1.312,.437],({w,theme,fine})=>{
    const shop=yard(w,theme,fine)
    if(shop.ice)iceSurvey(shop)
    else if(shop.dust)desertSurvey(shop)
    else alpineSurvey(shop)
  },
  socket('anchor',[-1.8,0,.47]),
  socket('radio',[-1.649,.904,.195],Y),
  socket('folio',[-.657,.904,.193],Y),
  socket('shelf',[.487,.904,.12],Y),
  socket('maps',[1.536,.904,.089],Y))
