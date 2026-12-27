/* Writes a PDF in the browser. The letters are embedded, so Amharic shows on every computer and the text can be searched and copied. */
type Face = 'L4' | 'L6' | 'E4' | 'E6'
interface Metric { box: number[]; up: number; down: number; g: Record<string, [number, number]> }
let metric: Record<Face, Metric> | null = null
const letters = new Map<Face, { size: number; z: Uint8Array }>()
const enc = (x: string) => Uint8Array.from(x, c => c.charCodeAt(0) & 255), hex = (n: number) => n.toString(16).padStart(4, '0').toUpperCase()
async function pack(b: Uint8Array) { return new Uint8Array(await new Response(new Blob([b as BlobPart]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()) }

export const W = 595, H = 842
export class Pdf {
  land: boolean; pages: string[] = []; now = ''; used = new Map<Face, Map<number, number>>()
  constructor(land = false) { this.land = land }
  get w() { return this.land ? H : W } get h() { return this.land ? W : H }
  static async open(land = false) { if (!metric) metric = await (await fetch('./fonts/metrics.json')).json(); return new Pdf(land) }
  page() { if (this.now) this.pages.push(this.now); this.now = ' ' }
  /* A text is cut into Latin and Ethiopic pieces. A letter neither has becomes a question mark. */
  runs(x: string, bold: boolean) {
    const L: Face = bold ? 'L6' : 'L4', E: Face = bold ? 'E6' : 'E4', out: { f: Face; g: [number, number][]; c: number[] }[] = []
    for (const ch of x) { const c = ch.codePointAt(0)!, f = metric![L].g[c] ? L : metric![E].g[c] ? E : L, g = metric![f].g[c] || metric![L].g[63]; let r = out[out.length - 1]; if (!r || r.f !== f) out.push(r = { f, g: [], c: [] }); r.g.push(g); r.c.push(c) }
    return out
  }
  width(x: string, size: number, bold = false) { return this.runs(x, bold).reduce((a, r) => a + r.g.reduce((n, g) => n + g[1], 0), 0) * size / 1000 }
  /* y counts from the top. right: x is the right edge. */
  text(x: number, y: number, s: string, size = 9, o: { bold?: boolean; right?: boolean; grey?: boolean } = {}) {
    if (o.right) x -= this.width(s, size, o.bold)
    for (const r of this.runs(s, !!o.bold)) {
      const u = this.used.get(r.f) || new Map(); this.used.set(r.f, u); r.g.forEach((g, i) => u.set(g[0], r.c[i]))
      this.now += `BT ${o.grey ? '0.38 0.42 0.45' : '0.08 0.12 0.15'} rg /${r.f} ${size} Tf 1 0 0 1 ${x.toFixed(2)} ${(this.h - y).toFixed(2)} Tm <${r.g.map(g => hex(g[0])).join('')}> Tj ET\n`; x += r.g.reduce((n, g) => n + g[1], 0) * size / 1000
    }
  }
  line(x: number, y: number, x2: number, strong = false) { this.now += `${strong ? '0.08 0.12 0.15 RG 0.9' : '0.82 0.85 0.87 RG 0.5'} w ${x.toFixed(2)} ${(this.h - y).toFixed(2)} m ${x2.toFixed(2)} ${(this.h - y).toFixed(2)} l S\n` }
  fill(x: number, y: number, w: number, h: number) { this.now += `0.945 0.955 0.96 rg ${x} ${(this.h - y - h).toFixed(2)} ${w} ${h} re f\n` }
  /* Words that do not fit go to the next line, a single long word is cut. */
  wrap(x: string, size: number, room: number, max = 3, bold = false) {
    const out: string[] = []; let cur = ''
    for (let w of x.split(/\s+/)) { while (this.width(w, size, bold) > room && w.length > 1) { let n = w.length - 1; while (n > 1 && this.width(w.slice(0, n), size, bold) > room) n--; if (cur) { out.push(cur); cur = '' } out.push(w.slice(0, n)); w = w.slice(n) } const t = cur ? cur + ' ' + w : w; if (this.width(t, size, bold) <= room) cur = t; else { out.push(cur); cur = w } }
    if (cur) out.push(cur); return out.slice(0, max)
  }
  /* One line for every page, written when the number of pages is known. */
  async done(title: string, foot: (n: number, of: number) => string): Promise<Blob> {
    this.page(); const n = this.pages.length, objs: Uint8Array[] = [], add = (b: string | Uint8Array) => objs.push(typeof b === 'string' ? enc(b) : b), join = (...p: (string | Uint8Array)[]) => { const a = p.map(x => (typeof x === 'string' ? enc(x) : x)), o = new Uint8Array(a.reduce((m, x) => m + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length } return o }
    const packed = (dict: string, z: Uint8Array) => join(`<< ${dict} /Filter /FlateDecode /Length ${z.length} >>\nstream\n`, z, '\nendstream'), stream = async (dict: string, b: Uint8Array) => packed(dict, await pack(b))
    this.pages = this.pages.map((p, i) => { this.now = p; this.text(40, this.h - 22, foot(i + 1, n), 7.5, { grey: true }); return this.now }); this.now = ''
    const faces = [...this.used.keys()], F = 4 + n * 2 // objects: 1 catalog, 2 pages, 3 info, then page and content, then five for each font
    add('<< /Type /Catalog /Pages 2 0 R >>'); add(`<< /Type /Pages /Count ${n} /Kids [${this.pages.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}] >>`)
    add(`<< /Title <FEFF${[...title].map(c => hex(c.charCodeAt(0))).join('')}> >>`)
    for (let i = 0; i < n; i++) { add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${this.w} ${this.h}] /Contents ${5 + i * 2} 0 R /Resources << /Font << ${faces.map((f, j) => `/${f} ${F + j * 5} 0 R`).join(' ')} >> >> >>`); add(await stream('', enc(this.pages[i]))) }
    for (const [j, f] of faces.entries()) {
      if (!letters.has(f)) { const b = new Uint8Array(await (await fetch(`./fonts/${f}.ttf`)).arrayBuffer()); letters.set(f, { size: b.length, z: await pack(b) }) }
      const m = metric![f], u = [...this.used.get(f)!].sort((a, b) => a[0] - b[0]), wide = new Map(Object.values(m.g).map(g => [g[0], g[1]])), b = F + j * 5, name = f[0] === 'L' ? 'PlexSans' : 'NotoEthiopic', parts: string[] = []
      for (let i = 0; i < u.length; i += 100) { const p = u.slice(i, i + 100); parts.push(`${p.length} beginbfchar\n${p.map(([g, c]) => `<${hex(g)}> <${hex(c)}>`).join('\n')}\nendbfchar`) }
      add(`<< /Type /Font /Subtype /Type0 /BaseFont /${name}${f[1]} /Encoding /Identity-H /DescendantFonts [${b + 1} 0 R] /ToUnicode ${b + 4} 0 R >>`)
      add(`<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${name}${f[1]} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${b + 2} 0 R /CIDToGIDMap /Identity /DW 500 /W [${u.map(([g]) => `${g} [${wide.get(g) ?? 500}]`).join(' ')}] >>`)
      add(`<< /Type /FontDescriptor /FontName /${name}${f[1]} /Flags 4 /FontBBox [${m.box.join(' ')}] /ItalicAngle 0 /Ascent ${m.up} /Descent ${m.down} /CapHeight 700 /StemV 80 /FontFile2 ${b + 3} 0 R >>`)
      add(packed(`/Length1 ${letters.get(f)!.size}`, letters.get(f)!.z))
      add(await stream('', enc(`/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CMapName /X def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n${parts.join('\n')}\nendcmap\nend\nend`)))
    }
    const out: Uint8Array[] = [enc('%PDF-1.5\n%\xE2\xE3\xCF\xD3\n')], at: number[] = []; let pos = out[0].length
    objs.forEach((o, i) => { at.push(pos); const b = join(`${i + 1} 0 obj\n`, o, '\nendobj\n'); out.push(b); pos += b.length })
    out.push(enc(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${at.map(x => String(x).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${pos}\n%%EOF`)); return new Blob(out as BlobPart[], { type: 'application/pdf' })
  }
}
