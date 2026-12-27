import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { AlertTriangle, Check, Download, ExternalLink, FileSpreadsheet, FileText, Package } from 'lucide-react'
import { useApp } from './store'
import { Card, Empty, Field, KV, More, Page, Pick, Seg, Sheet, Stat, Tag } from './ui'
import { useLang } from './lang'
import { t } from './i18n/t'
import { pagesOf } from './control'
import { birr, br, cashOf, date, DIV, hm, num, role } from './rules'
import { checker, filingOf, isTin, KINDS_TAX, maker, markOf, PORTAL, report, SALARY, sampleTin, stageOf, TAX, taxMonths, type Problem, type Report, type Stage } from './tax'
import { dayLong, end, ethiopian, fileName, longMonth, taxPdf, taxSheet } from './taxfile'
import { zip } from './xlsx'
import type { Div, TaxKind } from './types'

const DIVS: Div[] = ['trading', 'construction', 'fitness']
const TAG: Record<Stage, ['mute' | 'warn' | 'info' | 'good', string]> = { open: ['mute', 'Not prepared'], ready: ['warn', 'Waits for a second person'], agreed: ['info', 'Ready to send'], sent: ['good', 'Sent'] }
const keep = (b: Blob, name: string) => { const a = document.createElement('a'), u = URL.createObjectURL(b); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 8000) }
const XL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const say2 = (r: Report) => (r.due < 0 ? `${birr(-r.due)} carried forward` : r.due ? birr(r.due) : 'Nothing to pay')

export function Taxes() {
  const { s, who, say } = useApp(), am = useLang() === 'am', me = role(who!), all = me.div === 'central' ? DIVS : [me.div as Div], q = new URLSearchParams(useLocation().search), months = taxMonths(s), kinds = KINDS_TAX.filter(k => pagesOf(s, who!).includes('/payroll') || !SALARY.includes(k))
  const ask = q.get('open')?.split('.') as [TaxKind, Div] | undefined, [m, setM] = useState(q.get('month') || months[1] || months[0]), [d, setD] = useState<Div>(ask?.[1] && all.includes(ask[1]) ? ask[1] : all[0]), [open, setOpen] = useState<TaxKind | null>(ask && kinds.includes(ask[0]) ? ask[0] : null), [busy, setBusy] = useState(false), key = q.toString()
  useEffect(() => { if (!ask) return; setM(q.get('month') || months[0]); if (all.includes(ask[1])) setD(ask[1]); if (kinds.includes(ask[0])) setOpen(ask[0]) }, [key])
  const list = kinds.map(k => ({ k, r: report(s, k, d, m), f: filingOf(s, k, d, m) })), left = list.filter(x => !x.f?.sent), next = left.map(x => x.r.last).sort()[0], late = next && next < s.day, running = m >= s.day.slice(0, 7)
  const pack = async () => { setBusy(true); try { const files: [string, Uint8Array][] = []; for (const { r, f } of list) { files.push([fileName(r) + '.pdf', new Uint8Array(await (await taxPdf(s, r, f, am)).arrayBuffer())], [fileName(r) + '.xlsx', taxSheet(s, r, f, am)]) } keep(new Blob([zip(files) as BlobPart], { type: 'application/zip' }), `Tax-reports-${DIV[d].short}-${m}.zip`); say('All reports are downloaded.') } catch { say('The download did not work. Try again.', true) } finally { setBusy(false) } }
  const cur = list.find(x => x.k === open)
  return <Page title="Tax reports" tone={all.length > 1 ? 'central' : all[0]} sub="Filled from the books and the paid salaries." right={<><Portal /><button className="btn" disabled={busy} onClick={pack}><Package size={16} />{busy ? 'Working' : 'Download all'}</button></>}>
    <div className="bar"><div className="filters">{all.length > 1 && <Seg label="Company" value={d} onChange={v => setD(v as Div)} items={DIVS.map(x => [x, DIV[x].short])} />}<div style={{ width: 210 }}><Pick label="Month" value={m} onChange={setM} items={months.map(x => [x, longMonth(x)])} /></div></div><span className="quiet" translate="no">{ethiopian(m + '-01', am)} {t('to')} {ethiopian(end(m), am)}</span></div>
    <div className="stats three"><Stat label="Still to pay" value={br(left.reduce((a, x) => a + Math.max(0, x.r.due), 0))} note={running ? 'So far, the month is running' : `${left.length} of ${list.length} not sent`} /><Stat label="Send before the end of" value={next ? date(new Date(next + 'T12:00').getTime()) : 'All sent'} note={late ? 'Already passed' : undefined} tone={late ? 'bad' : undefined} /><Stat label="In cash and bank" value={br(cashOf(s, d))} /></div>
    <Card className="flush"><ul className="rows">{list.map(({ k, r, f }) => { const st = stageOf(f), bad = r.problems.filter(p => p.stop).length; return <li key={k}><button onClick={() => setOpen(k)}><span className="rmain"><b>{TAX[k].name}</b><small>{f?.sent ? `Sent on ${date(f.sent.at)}` : `Last day ${dayLong(r.last)}`}</small></span><span className="rnum">{say2(r)}</span><span className="rtag">{f?.back ? <Tag k="bad">Sent back</Tag> : st === 'open' && running ? <Tag>Month is running</Tag> : st === 'open' && bad ? <Tag k="warn">Something is missing</Tag> : <Tag k={TAG[st][0]}>{TAG[st][1]}</Tag>}</span></button></li> })}</ul></Card>
    <p className="quiet">The figures and files are ready to copy into the tax office portal. Its own form may ask for more, so compare the first report with your tax advisor.</p>
    {cur && <One key={cur.k + d + m} r={cur.r} onClose={() => setOpen(null)} />}
  </Page>
}

/* The portal opens beside this program. No figure and no name goes with the click. */
const Portal = () => <a className="btn" href={PORTAL} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} />Open the tax office portal</a>

function One({ r, onClose }: { r: Report; onClose: () => void }) {
  const { s, who, run, say } = useApp(), am = useLang() === 'am', f = filingOf(s, r.kind, r.div, r.month), st = stageOf(f), changed = !!f && !f.sent && f.mark !== markOf(r), [ref, setRef] = useState(''), [note, setNote] = useState(''), [no, setNo] = useState(false), [busy, setBusy] = useState(false)
  const make = maker(r.kind, r.div), check = checker(r.kind, r.div), stop = r.problems.filter(p => p.stop), hints = r.problems.filter(p => !p.stop), again = !f || !!f.back || changed, running = r.month >= s.day.slice(0, 7)
  const pdf = async () => { setBusy(true); try { keep(await taxPdf(s, r, f, am), fileName(r) + '.pdf') } catch { say('The download did not work. Try again.', true) } finally { setBusy(false) } }
  const steps: [string, string, boolean][] = [[role(make).title, f && !again ? `Prepared, ${date(f.at)} ${hm(f.at)}` : 'Prepares it', !!f && !again], [role(check).title, f?.ok ? `Agreed, ${date(f.ok.at)} ${hm(f.ok.at)}` : 'Agrees to it', !!f?.ok && !again], [role(check).title, f?.sent ? `Sent, number ${f.sent.ref}` : 'Sends and pays it', !!f?.sent]]
  return <Sheet title={TAX[r.kind].name} onClose={onClose} wide>
    <div className="rtop"><span className="quiet">{DIV[r.div].name}, {longMonth(r.month)}</span><Tag k={TAG[st][0]}>{TAG[st][1]}</Tag></div>
    <KV rows={[...r.sums.map(([a, n], i): [string, string, string?] => [a, num(n), i === r.sums.length - 1 ? 'sum' : undefined]), ['Last day', dayLong(r.last)]]} />
    <div className="acts"><button className="btn main" disabled={busy} onClick={pdf}><FileText size={16} />PDF</button><button className="btn" onClick={() => keep(new Blob([taxSheet(s, r, f, am) as BlobPart], { type: XL }), fileName(r) + '.xlsx')}><FileSpreadsheet size={16} />Excel</button>{st !== 'sent' && st !== 'agreed' && <span className="quiet"><Download size={14} /> Says draft until the second person agrees</span>}</div>
    {!f?.sent && !running && (stop.length > 0 || hints.length > 0) && <ul className="plain checks">{stop.map(p => <Fix key={p.text} p={p} div={r.div} />)}{hints.map(p => <li key={p.text}><span className="quiet">{p.text}</span></li>)}</ul>}
    {!running && <ul className="mend">{steps.map(([a, b, ok], i) => <li key={i} className={ok ? 'ok' : ''}><i>{ok && <Check size={14} />}</i><span><b>{a}</b><small>{b}</small></span></li>)}</ul>}
    {f?.back && <p className="note bad"><AlertTriangle size={16} />{f.back}</p>}{changed && !f?.back && <p className="note"><AlertTriangle size={16} />A figure changed after the report was prepared. It has to be prepared again.</p>}
    {who === make && again && !running && <button className="btn main" disabled={stop.length > 0} onClick={() => run({ t: 'taxReady', kind: r.kind, div: r.div, month: r.month }, 'Prepared. The second person can look at it now.')}>Prepare the report</button>}
    {who === check && f && !again && !f.ok && !no && <div className="acts"><button className="btn main" onClick={() => run({ t: 'taxOk', id: f.id }, 'Agreed. It can be sent now.')}>I agree</button><button className="btn" onClick={() => setNo(true)}>Send back</button></div>}
    {who === check && f && !f.sent && !again && no && <div className="decide"><Field label="What must be corrected"><input value={note} maxLength={120} onChange={e => setNote(e.target.value)} /></Field><div className="acts"><button className="btn main" onClick={() => { if (run({ t: 'taxBack', id: f.id, note }, 'Sent back.')) setNo(false) }}>Send back</button><button className="btn" onClick={() => setNo(false)}>Cancel</button></div></div>}
    {who === check && f?.ok && !f.sent && !again && !no && <div className="decide"><h3>After sending it to the tax office</h3><p className="quiet">This program does not send it by itself. Write the number you received.{r.due > 0 ? ` ${birr(r.due)} leaves the bank account of the company.` : ''}</p>{r.kind !== 'pension' && <Portal />}<Field label="Number from the tax office"><input name="ref" value={ref} maxLength={40} onChange={e => setRef(e.target.value)} /></Field><button className="btn main" onClick={() => run({ t: 'taxSent', id: f.id, ref }, 'Recorded as sent.')}>{r.due > 0 ? 'Record as sent and paid' : 'Record as sent'}</button></div>}
    {r.tables.map(T => <section key={T.name} className="taxt"><h3>{T.name} <em>{T.rows.length}</em></h3>{T.rows.length ? <More list={T.rows} n={6}>{shown => <div className="scroll"><table className="tbl"><thead><tr>{T.head.map((h, i) => <th key={i} className={T.nums.includes(i) ? 'n' : ''}>{h}</th>)}</tr></thead><tbody>{shown.map((row, j) => <tr key={j}>{row.map((c, i) => (i === 0 ? <th key={i}>{/^\d{4}-/.test(String(c)) ? dayLong(String(c)) : c}</th> : <td key={i} className={T.nums.includes(i) ? 'n' : ''}>{typeof c === 'number' ? num(c) : c}</td>))}</tr>)}</tbody></table></div>}</More> : <Empty>Nothing in this month.</Empty>}</section>)}
  </Sheet>
}
/* What is missing can be written here by the person who may write it. */
function Fix({ p, div }: { p: Problem; div: Div }) {
  const { s, who, run } = useApp(), [v, setV] = useState(''), d = role(who!).div, can = p.fix === 'staff' ? who === 'hr' : p.fix === 'paper' ? who === `acct_${div}` || who === checker('vat', div) || who === 'finance' : p.fix === 'firm' && (who === 'finance' || who === 'hr' || d === div)
  return <li><span><b><AlertTriangle size={15} className="warn" /> {p.text}</b>{can && s.firms[div] && sampleTin(s.firms[div]) && p.fix === 'firm' && <small>Ten digits</small>}</span>{can && <span className="acts"><input aria-label={t('Tax number')} inputMode="numeric" maxLength={10} placeholder={t('Ten digits')} value={v} onChange={e => setV(e.target.value.replace(/\D/g, ''))} /><button className="btn sm main" disabled={!isTin(v)} onClick={() => run({ t: 'tinSet', what: p.fix, id: p.id || div, tin: v }, 'The tax number is saved.')}>Save</button></span>}</li>
}
