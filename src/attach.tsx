import { useEffect, useRef, useState } from 'react'
import { Download, FileText, Paperclip, Trash2 } from 'lucide-react'
import { filesOf, mayFile, PER, settled } from './files'
import { date, hm, role } from './rules'
import { useApp } from './store'
import type { FileNote } from './types'

/* The papers and photos of one record. The same small block stands in every place that has a paper. */
export function Files({ id, title = 'Papers and photos', hint }: { id: string; title?: string; hint?: string }) {
  const { s, who, addFile, run } = useApp(), pick = useRef<HTMLInputElement>(null), [busy, setBusy] = useState(false), [open, setOpen] = useState<string | null>(null), list = filesOf(s, id)
  if (!mayFile(s, who!, id)) return null
  const take = async (f?: File) => { if (!f) return; setBusy(true); await addFile(id, f); setBusy(false); if (pick.current) pick.current.value = '' }
  return <section className="files"><div className="fhead"><h3>{title}</h3>{list.length < PER && <><input ref={pick} type="file" hidden accept="image/*,application/pdf" onChange={e => void take(e.target.files?.[0])} /><button type="button" className="btn sm" disabled={busy} onClick={() => pick.current?.click()}><Paperclip size={15} />{busy ? 'Sending' : 'Add a photo or PDF'}</button></>}</div>
    {list.length ? <ul>{list.map(f => <li key={f.id}><button type="button" className="frow" aria-expanded={open === f.id} onClick={() => setOpen(open === f.id ? null : f.id)}><Thumb f={f} /><span><b translate="no">{f.name}</b><small>{role(f.by).title}, {date(f.at)} {hm(f.at)}</small></span></button>{f.by === who && !settled(s, id) && <button type="button" className="icon" aria-label="Remove this file" onClick={() => { if (run({ t: 'fileDel', id: f.id }, 'Removed.')) setOpen(null) }}><Trash2 size={16} /></button>}{open === f.id && <Look f={f} />}</li>)}</ul> : <p className="quiet">{hint || 'Nothing is attached yet.'}</p>}</section>
}
function useData(f: FileNote, on = true) {
  const { getFile } = useApp(), [d, set] = useState<string | null | undefined>(undefined)
  useEffect(() => { if (!on) return; let live = true; void getFile(f).then(x => { if (live) set(x) }); return () => { live = false } }, [f.key, on])
  return d
}
function Thumb({ f }: { f: FileNote }) { const photo = f.type !== 'application/pdf', d = useData(f, photo); return <i className="thumb">{photo && d ? <img src={`data:${f.type};base64,${d}`} alt="" /> : <FileText size={18} />}</i> }
function Look({ f }: { f: FileNote }) {
  const d = useData(f), save = () => { const u = URL.createObjectURL(new Blob([Uint8Array.from(atob(d!), c => c.charCodeAt(0))], { type: f.type })), a = document.createElement('a'); a.href = u; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 2000) }
  if (d === undefined) return <p className="quiet flook">Opening</p>
  if (d === null) return <p className="quiet flook">This file is not here any more.</p>
  return <div className="flook">{f.type !== 'application/pdf' && <img src={`data:${f.type};base64,${d}`} alt={f.name} />}<button type="button" className="btn sm" onClick={save}><Download size={15} />Save on this device, {Math.max(1, Math.round(f.size / 1000))} KB</button></div>
}
