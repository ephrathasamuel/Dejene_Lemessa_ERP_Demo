/* A small writer for zip and Excel files, so no package has to be loaded. */
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0 })
export const crc = (b: Uint8Array) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
export function zip(files: [string, Uint8Array][], when = new Date()): Uint8Array {
  const T = (when.getHours() << 11) | (when.getMinutes() << 5), D = ((when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate(), out: Uint8Array[] = [], dir: Uint8Array[] = []; let pos = 0
  const head = (sig: number, more: number[]) => { const b = new DataView(new ArrayBuffer(4 + more.length * 2)); b.setUint32(0, sig, true); more.forEach((x, i) => b.setUint16(4 + i * 2, x, true)); return new Uint8Array(b.buffer) }, lo = (n: number) => n & 0xffff, hi = (n: number) => n >>> 16
  for (const [name, b] of files) {
    const n = new TextEncoder().encode(name), c = crc(b), base = [20, 0x800, 0, T, D, lo(c), hi(c), lo(b.length), hi(b.length), lo(b.length), hi(b.length), n.length, 0]
    dir.push(head(0x02014b50, [20, ...base, 0, 0, 0, 0, 0, lo(pos), hi(pos)]), n); const h = head(0x04034b50, base); out.push(h, n, b); pos += h.length + n.length + b.length
  }
  const size = dir.reduce((a, x) => a + x.length, 0), all = [...out, ...dir, head(0x06054b50, [0, 0, files.length, files.length, lo(size), hi(size), lo(pos), hi(pos), 0])], r = new Uint8Array(all.reduce((a, x) => a + x.length, 0)); let i = 0
  for (const x of all) { r.set(x, i); i += x.length } return r
}
export type Row = (string | number)[]
export interface Sheet { name: string; rows: Row[]; bold: number[]; wide?: number[]; hold?: number }
const esc = (x: string) => x.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const col = (i: number) => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + i % 26)
/* Numbers stay numbers and tax numbers stay text, so no leading zero is lost and nothing can run as a formula. */
export function xlsx(sheets: Sheet[], when = new Date()): Uint8Array {
  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', ns = 'http://schemas.openxmlformats.org/', f: [string, string][] = [
    ['[Content_Types].xml', `<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${ns}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `<workbook xmlns="${ns}spreadsheetml/2006/main" xmlns:r="${ns}officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<Relationships xmlns="${ns}package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${ns}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${ns}officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `<styleSheet xmlns="${ns}spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf xfId="0"/><xf xfId="0" fontId="1" applyFont="1"/><xf xfId="0" numFmtId="3" applyNumberFormat="1"/><xf xfId="0" numFmtId="3" fontId="1" applyFont="1" applyNumberFormat="1"/></cellXfs></styleSheet>`],
    ...sheets.map((s, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, `<worksheet xmlns="${ns}spreadsheetml/2006/main">${s.hold ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="${s.hold}" topLeftCell="A${s.hold + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` : ''}${s.wide ? `<cols>${s.wide.map((w, c) => `<col min="${c + 1}" max="${c + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` : ''}<sheetData>${s.rows.map((r, y) => `<row r="${y + 1}">${r.map((c, x) => (c === '' ? '' : typeof c === 'number' ? `<c r="${col(x)}${y + 1}" s="${s.bold.includes(y) ? 3 : 2}"><v>${c}</v></c>` : `<c r="${col(x)}${y + 1}" t="inlineStr"${s.bold.includes(y) ? ' s="1"' : ''}><is><t xml:space="preserve">${esc(c)}</t></is></c>`)).join('')}</row>`).join('')}</sheetData></worksheet>`]),
  ]
  return zip(f.map(([n, x]) => [n, new TextEncoder().encode(X + x)]), when)
}
