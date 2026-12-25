import { useState } from 'react'
import { ChevronLeft, ChevronRight, Undo2, Redo2, RotateCcw, Spline } from 'lucide-react'
import { clamp, type HullShape } from '../vessel/shape'
import { Drawing } from './drawing'
import {
  format,
  globalFields,
  isLocal,
  label,
  localFields,
  scaleOf,
  type Field,
  type View,
} from './model'
import { useLoft, type Editor } from './useLoft'
import './loft.css'

export type HullEditorProps = { value?: HullShape; change: (shape: HullShape) => void }

const views: View[] = ['plan', 'side', 'section']
const help: Record<Field, string> = {
  width: 'Full beam at this station',
  height: 'Full depth at this station',
  center: 'Vertical offset of this station',
  curvature: 'Cross-section exponent. 2.00 is elliptical. Increase for a broader shoulder.',
  span: 'Tip to tip',
  wingSweep: 'Sweep of the root-to-tip leading edge',
  fairingWidth: 'Width of the aft fairings relative to the station profile',
  crown: 'Body depth relative to the station profile',
}

function Adjustment({ field, editor }: { field: Field; editor: Editor }) {
  const { shape, index, active } = editor
  const { min, max, value } = scaleOf(shape, index, field)
  const text = format(shape, field, value)
  const fraction = max === min ? 0 : clamp((value - min) / (max - min))
  return (
    <div
      className="loft-field"
      role="slider"
      tabIndex={0}
      data-field={field}
      data-live={active === field}
      data-section={isLocal(field)}
      title={help[field]}
      aria-description={help[field]}
      aria-label={label[field]}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={text}
      {...editor.bind(field, index, (el, start) => {
        const r = el.querySelector('.loft-track')!.getBoundingClientRect()
        // Grab the thumb or a label without jumping to a new value.
        if (start < r.left || start > r.right || Math.abs(start - (r.left + r.width * fraction)) < 4)
          return (x) => value + ((x - start) / r.width) * (max - min)
        return (x) => min + clamp((x - r.left) / r.width) * (max - min)
      })}
    >
      <span>{label[field]}</span>
      <span className="loft-track">
        <i style={{ width: 100 * fraction + '%' }} />
      </span>
      <span className="loft-value">{text}</span>
    </div>
  )
}

export function HullEditor({ value, change }: HullEditorProps) {
  const editor = useLoft(value, change)
  const { shape, index, ordinal, active } = editor
  const [view, setView] = useState<View>('plan')
  const x = shape.sections[index].x
  return (
    <section
      className="loft-editor"
      aria-label="Airframe"
      data-editing={active}
      onKeyDown={editor.shortcuts}
    >
      <div className="loft-head">
        <div className="loft-views" role="group" aria-label="Hull projection">
          {views.map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              disabled={!!active}
            >
              {v}
            </button>
          ))}
        </div>
        <div className="loft-tools">
          <button
            type="button"
            onClick={editor.undo}
            title="Undo"
            aria-label="Undo airframe change"
            disabled={!!active || !editor.canUndo}
          >
            <Undo2 />
          </button>
          <button
            type="button"
            onClick={editor.redo}
            title="Redo"
            aria-label="Redo airframe change"
            disabled={!!active || !editor.canRedo}
          >
            <Redo2 />
          </button>
          <button
            type="button"
            onClick={editor.reset}
            title="Reset to stock"
            aria-label="Reset airframe"
            disabled={!!active || editor.isStock}
          >
            <RotateCcw />
          </button>
        </div>
      </div>
      <Drawing view={view} editor={editor} />
      <div className="loft-station">
        <button
          type="button"
          title="Previous station"
          aria-label="Previous station"
          disabled={!!active || editor.list.length < 2}
          onClick={() => editor.scroll(-1)}
        >
          <ChevronLeft />
        </button>
        <output>STA {String(ordinal + 1).padStart(2, '0')}</output>
        <button
          type="button"
          title="Next station"
          aria-label="Next station"
          disabled={!!active || editor.list.length < 2}
          onClick={() => editor.scroll(1)}
        >
          <ChevronRight />
        </button>
        <span>
          {x >= 0 ? '+' : ''}
          {x.toFixed(2)} m
        </span>
        <button
          type="button"
          title="Fit this station to its neighbors"
          aria-label="Smooth station"
          disabled={!!active}
          onClick={editor.smooth}
        >
          <Spline />
          Smooth
        </button>
      </div>
      <div className="loft-fields" role="group" aria-label="Station dimensions">
        {localFields.map((field) => (
          <Adjustment key={field} field={field} editor={editor} />
        ))}
      </div>
      <div className="loft-fields" role="group" aria-label="Whole hull">
        {globalFields.map((field) => (
          <Adjustment key={field} field={field} editor={editor} />
        ))}
      </div>
    </section>
  )
}
