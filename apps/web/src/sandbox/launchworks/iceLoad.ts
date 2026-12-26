import survey from '../berths/airfields.json' with { type: 'json' }

const [x, z, r] = survey.ice.carrier.map((v) => v.toFixed(3))

// Insert in Frost's existing rime pass, before the powder is composited.
// The insulated side galleries collect long drifts. The wet trench, the
// carrier and a narrow service lane remain clear under running heaters.
export const iceLoad = String.raw`
    {
      vec2 dock=p-vec2(${x},${z});
      vec2 a=abs(dock);
      if(max(a.x,a.y)<${r}){
        float wake=siteNoise(dock*vec2(.012,.118)+vec2(.12*pack,.52*shelf));
        float track=abs(a.x-99.);
        float lens=1.-smoothstep(67.,73.,a.x);
        float dry=lens*(1.-smoothstep(113.,171.,a.y));
        float roof=smoothstep(.64,.965,localNormal.y);
        float stand=(1.-smoothstep(39.,42.,track))*(1.-smoothstep(81.,90.,a.y));
        if(siteP.y<51.){
          float walk=stand*(1.-smoothstep(5.,7.4,track+.73*(wake-.5)));
          float hatch=stand*smoothstep(26.,30.,track);
          float deiced=max(dry,max(walk,hatch));
          if(siteP.y<.24&&dock.x>145.){
            // Heated wheel paths around the east end of the transfer
            // station and through the open throat of the deicer.
            float elbow=abs(dock.y+15.)-61.;
            float gate=max(205.-dock.x,a.y-13.8);
            float fork=max(elbow,abs(dock.x-206.)-6.4);
            vec2 turn=abs(vec2(dock.x-180.,elbow))-vec2(26.,6.4);
            float road=min(min(gate,fork),max(turn.x,turn.y));
            float slush=3.17*(wake-.5)+1.87*(crust-.5);
            deiced=max(deiced,1.-smoothstep(-1.,2.7,road+slush));
          }
          // Melt under gratings, softer at the open ends of the channels.
          load+=.38*deiced+.083*stand;
          fresh+=roof*(.087+.043*(wake-.5)+.037*shelf);
          if(abs(siteP.y-41.35)<.13&&stand>.25){
            float border=edgeFade(abs(track-5.37),.21+.38*pix);
            float stripe=step(.52,fract(dock.y*.12));
            float warning=edgeFade(track,.21+.19*pix)*stripe;
            float clear=1.-smoothstep(.36,2.9,pix);
            color.rgb*=1.-walk*(.21-.075*pack);
            color.rgb+=vec3(.58,.39,.14)*clear*(border+.77*warning);
          }
        }else{
          // Prevent frost from striping the upper surface of the fins.
          float airframe=(1.-smoothstep(25.,33.,dock.y))*(1.-smoothstep(115.,121.,a.x));
          load+=.42*airframe;
          fresh+=roof*(.133+.034*(wake-.5));
        }
      }
    }`
