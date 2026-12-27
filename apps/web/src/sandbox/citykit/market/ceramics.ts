import { part } from './part.ts'
import { firing } from './firehouse.ts'
import { wares } from './galley.ts'
import { stencils } from './stencil.ts'

export const ceramics=[
  part('shopfront','shard-kiln',[5.843,4.847,4.984],
    'Space the ceramic furnaces off the cut end of the firing lane. Provide protected air supply and stack headroom, cart access at the back left and room to usher out hot work.',
    [.761,1.782,1.977,1.833],['kiln-door',[-1.97,.102,-2.212],[0,0,-1]],firing),
  part('shopfront','tablewares',[3.087,1.987,2.421],
    'Set at a galley goods wicket. Leave room on the public side for withdrawing a full rack. Preserve rear access to replenish the cassettes.',
    [.616,1.329,1.992,.639],['galley-feed',[-1.139,0,.013],[0,-1,0]],wares),
  part('shopfront','stencil-trade',[3.047,1.428,2.452],
    'Insert in a numbered tile and transfer shop. Feed clean steel blanks from the rear and provide a separate front tray for used stencils.',
    [.418,1.718,1.541,.529],['cutter-rail',[1.173,0,-.024],[0,-1,0]],stencils),
]
