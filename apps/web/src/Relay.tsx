import { useEffect, useRef, useState } from 'react'
import { connectRelay, type RelaySnapshot, type RelayVerb } from '../../host/client'
import { RadioTower, X } from 'lucide-react'

export type Actor = 'alpha' | 'beta' | 'observer'
export default function Relay({ initial, close }: { initial: Actor; close: () => void }) {
  const [actor, setActor] = useState<Actor>(initial)
  const [view, setView] = useState<RelaySnapshot>()
  const [status, setStatus] = useState('Connecting')
  const client = useRef<ReturnType<typeof connectRelay> | null>(null)
  useEffect(() => {
    setStatus('Connecting')
    setView(undefined)
    const c = connectRelay({ actor, onSnapshot: setView, onStatus: setStatus })
    client.current = c
    return () => c.disconnect()
  }, [actor])
  const offline = status === 'Offline'
  const action = (verb: RelayVerb) => () => {
    if (!offline) client.current?.act(verb)
  }
  return (
    <section className="float relay" aria-label="Shared power relay">
      <header>
        <RadioTower size={18} />
        <strong>Shared power relay</strong>
        <button title="Close relay" onClick={close}>
          <X />
        </button>
      </header>
      <div className="inset">
        <label>
          Session
          <select value={actor} onChange={(e) => setActor(e.target.value as Actor)}>
            <option value="alpha">Alpha</option>
            <option value="beta">Beta</option>
            <option value="observer">Observer</option>
          </select>
        </label>
        <p role="status">{status}</p>
        {offline && <p>Waiting for the local host on port 8765. Reconnecting automatically.</p>}
        {view && !offline && (
          <>
            <label>
              Stored energy
              <output>
                {view.energy.toLocaleString()} / {view.capacity.toLocaleString()}
              </output>
            </label>
            <progress value={view.energy} max={view.capacity} />
            <p>
              {view.active ? 'Running · ' + (view.remainingMs / 1000).toFixed(2) + ' s left' : 'Idle'} ·{' '}
              {view.owner === 'self'
                ? 'You control this relay'
                : view.owner === 'none'
                  ? 'Available'
                  : 'In use'}
            </p>
            {actor !== 'observer' && (
              <div className="actions">
                <button
                  disabled={view.owner === 'other'}
                  onClick={action(view.owner === 'self' ? 'release' : 'claim')}
                >
                  {view.owner === 'self' ? 'Release' : 'Claim'}
                </button>
                <button disabled={view.owner !== 'self' || view.active} onClick={action('run')}>
                  Run 4 s
                </button>
                <button onClick={action('drain')}>Drain 5,000</button>
                <button disabled={view.active} onClick={action('refill')}>
                  Refill
                </button>
              </div>
            )}
          </>
        )}
        <p>This apparatus runs independently of orbital playback. Open another tab to share control.</p>
      </div>
    </section>
  )
}
