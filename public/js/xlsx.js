// كاتب Excel صغير دون مكتبات: أوراق من اليمين لليسار، صف عناوين مجمّد، ونصوص صريحة (لا تُنفَّذ كصيغ).
const enc = new TextEncoder();
const esc = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const T = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = ~0; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
function zip(files) {
  const parts = [], dir = []; let off = 0;
  for (const [name, text] of files) {
    const n = enc.encode(name), d = enc.encode(text), c = crc(d);
    const head = (sig, extra) => { const v = new DataView(new ArrayBuffer(sig === 0x04034b50 ? 30 : 46)); let p = 0; const u2 = (x) => { v.setUint16(p, x, true); p += 2; }, u4 = (x) => { v.setUint32(p, x, true); p += 4; }; u4(sig); if (extra) u2(20); u2(20); u2(0x0800); u2(0); u2(0); u2(0x5c21); u4(c); u4(d.length); u4(d.length); u2(n.length); u2(0); if (extra) { u2(0); u2(0); u2(0); u4(0); u4(off); } return new Uint8Array(v.buffer); };
    dir.push(head(0x02014b50, true), n); const h = head(0x04034b50); parts.push(h, n, d); off += h.length + n.length + d.length;
  }
  const size = dir.reduce((s, x) => s + x.length, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...dir, new Uint8Array(e.buffer)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
const col = (i) => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : "") + String.fromCharCode(65 + (i % 26));
/** sheets: [{name, widths, rows, header}] والخلية نص أو رقم أو {v, s}. الأنماط: 1 عنوان عمود، 2 عنوان، 3 نسبة، 4 منزلة عشرية */
export function workbook(sheets) {
  const main = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"', X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", pk = "http://schemas.openxmlformats.org/package/2006/relationships";
  const sheet = (s, i) => `${X}<worksheet ${main}><sheetViews><sheetView rightToLeft="1" workbookViewId="0"${i ? "" : ' tabSelected="1"'}>${s.header ? `<pane ySplit="${s.header}" topLeftCell="A${s.header + 1}" activePane="bottomLeft" state="frozen"/>` : ""}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="20"/><cols>${s.widths.map((w, j) => `<col min="${j + 1}" max="${j + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${s.rows.map((r, y) => `<row r="${y + 1}">${r.map((c, x) => {
    const o = c !== null && typeof c === "object" ? c : { v: c }, st = o.s ?? (s.header === y + 1 ? 1 : 0), ref = `r="${col(x)}${y + 1}" s="${st}"`;
    return o.v === null || o.v === undefined || o.v === "" ? "" : typeof o.v === "number" ? `<c ${ref}><v>${o.v}</v></c>` : `<c ${ref} t="inlineStr"><is><t xml:space="preserve">${esc(o.v)}</t></is></c>`;
  }).join("")}</row>`).join("")}</sheetData>${s.header && s.rows.length > s.header ? `<autoFilter ref="A${s.header}:${col(s.widths.length - 1)}${s.rows.length}"/>` : ""}</worksheet>`;
  const al = '<alignment horizontal="right" vertical="center" wrapText="1" readingOrder="2"/>', xf = (f, fi, n = 0) => `<xf numFmtId="${n}" fontId="${f}" fillId="${fi}" borderId="0" xfId="0" applyFont="1" applyFill="1" applyNumberFormat="1" applyAlignment="1">${al}</xf>`;
  return zip([
    ["[Content_Types].xml", `${X}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`],
    ["_rels/.rels", `${X}<Relationships xmlns="${pk}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `${X}<workbook ${main} xmlns:r="${rel}"><bookViews><workbookView/></bookViews><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `${X}<Relationships xmlns="${pk}">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId99" Type="${rel}/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", `${X}<styleSheet ${main}><fonts count="3"><font><sz val="12"/><name val="Arial"/></font><font><b/><sz val="12"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="16"/><color rgb="FF6D3D96"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF17625A"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5">${xf(0, 0)}${xf(1, 2)}${xf(2, 0)}${xf(0, 0, 9)}${xf(0, 0, 2)}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheet(s, i)]),
  ]);
}
