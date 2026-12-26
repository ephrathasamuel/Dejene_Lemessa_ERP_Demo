import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Camera, Printer, ScanLine, X } from 'lucide-react'
import { code128, findCode, readPicture, type Hit } from './codes'
import { useApp } from './store'
import { Field, Num, Sheet } from './ui'

/* The lines of a label, drawn as shapes, so they stay sharp on paper. */
export function Lines({ text }: { text: string }) {
  const w = code128(text); let x = 10, d = ''; w.forEach((n, i) => { if (i % 2 === 0) d += `M${x} 0h${n}v40h${-n}z`; x += n })
  return <svg className="lines" viewBox={`0 0 ${x + 10} 40`} preserveAspectRatio="none" shapeRendering="crispEdges" role="img" aria-label={text}><path d={d} /></svg>
}
/* Labels for shelves, boxes and machines, on normal paper or label paper. */
export interface Label { code: string; name: string; small?: string }
export function Labels({ list, onClose, title = 'Labels to print' }: { list: Label[]; onClose: () => void; title?: string }) {
  const [n, setN] = useState<number | ''>(1), c = Math.max(1, Math.min(60, Number(n) || 1)), all = list.flatMap(l => Array.from({ length: c }, () => l))
  return <Sheet title={title} onClose={onClose} wide><div className="acts labact"><div style={{ width: 130 }}><Field label="Copies of each"><Num value={n} min={1} max={60} onChange={setN} /></Field></div><button className="btn main" onClick={() => print()}><Printer size={16} />Print {all.length} {all.length === 1 ? 'label' : 'labels'}</button></div>
    <ul className="labels">{all.slice(0, 400).map((l, i) => <li key={i}><b>{l.name}</b><Lines text={l.code} /><span translate="no">{l.code}</span>{l.small && <small>{l.small}</small>}</li>)}</ul></Sheet>
}

type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> }
/* The camera stays open until it is closed, so many boxes can follow each other. A code counts after it was read twice. */
export function Cam({ onCode, label = 'Scan with the camera' }: { onCode: (text: string) => void; label?: string }) {
  const [on, set] = useState(false)
  return <><button type="button" className="btn" aria-label={label} title={label} onClick={() => set(true)}><Camera size={17} /></button>{on && <Eye onCode={onCode} onClose={() => set(false)} />}</>
}
function Eye({ onCode, onClose }: { onCode: (t: string) => void; onClose: () => void }) {
  const v = useRef<HTMLVideoElement>(null), [bad, setBad] = useState(''), [got, setGot] = useState(''), cb = useRef(onCode); cb.current = onCode
  useEffect(() => {
    let stop = false, timer = 0, cam: MediaStream | null = null, last = '', done = '', at = 0; const c = document.createElement('canvas')
    const D = (window as any).BarcodeDetector, det: Detector | null = D ? (() => { try { return new D({ formats: ['code_128', 'ean_13'] }) } catch { return null } })() : null
    const look = async () => {
      if (stop) return; const e = v.current; let t: string | null = null
      if (e && e.videoWidth) {
        if (det) try { t = (await det.detect(e))[0]?.rawValue || null } catch { t = null }
        if (!t) { const w = Math.min(1100, e.videoWidth), h = Math.round(e.videoHeight * w / e.videoWidth); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(e, 0, 0, w, h); t = readPicture(g.getImageData(0, 0, w, h).data, w, h) }
        if (t && t === last && !(t === done && Date.now() - at < 2500)) { done = t; at = Date.now(); setGot(t); navigator.vibrate?.(60); cb.current(t) } else if (t && t === done) at = Date.now()
        if (t) last = t
      }
      timer = window.setTimeout(look, 110)
    }
    if (!navigator.mediaDevices?.getUserMedia) setBad('This browser gives no camera. Type the code, or use a hand scanner.')
    else navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } }).then(m => { cam = m; if (stop) { m.getTracks().forEach(x => x.stop()); return } if (v.current) { v.current.srcObject = m; void v.current.play().catch(() => {}) } void look() }).catch(() => { if (!stop) setBad('The camera is closed for this page. Allow it in the browser, or type the code.') })
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }; document.addEventListener('keydown', k, true)
    return () => { stop = true; clearTimeout(timer); cam?.getTracks().forEach(x => x.stop()); document.removeEventListener('keydown', k, true) }
  }, [])
  return createPortal(<div className="eye" role="dialog" aria-label="Camera"><div className="eyev">{bad ? <p>{bad}</p> : <><video ref={v} muted playsInline /><i /></>}</div><div className="eyeb"><span>{got ? <><small>Last code</small><b translate="no">{got}</b></> : <small>Hold the lines inside the frame.</small>}</span><button type="button" className="btn" onClick={onClose}><X size={16} />Close the camera</button></div></div>, document.body)
}
/* One box for three ways: a hand scanner types and presses Enter, a person types, or the camera reads. */
export function Scan({ onHit, hint = 'Scan, or type the code and Enter' }: { onHit: (h: Hit) => void; hint?: string }) {
  const { s, say } = useApp(), [v, set] = useState(''), go = (t: string) => { const h = findCode(s, t); set(''); if (h) onHit(h); else say(`Nothing here has the code ${t.trim().slice(0, 30)}.`, true) }
  return <div className="scan"><div className="find"><ScanLine size={17} /><input aria-label="Code" placeholder={hint} value={v} autoComplete="off" onChange={e => set(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && v.trim()) { e.preventDefault(); go(v) } }} /></div><Cam onCode={go} /></div>
}
