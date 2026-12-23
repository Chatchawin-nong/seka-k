// อ่านไฟล์ BOQ (Excel, Word, PDF ที่มีตัวอักษร, CSV, ข้อความที่วาง) แล้วแปลงเป็นรายการ + จำนวนเงิน
// ทำงานในเครื่องของผู้ใช้ทั้งหมด ไม่ส่งไฟล์ออกไปที่ใด
window.KImport = (() => {
  const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/';
  const loaded = {};
  const load = path => loaded[path] ||= new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = CDN + path; s.onload = ok;
    s.onerror = () => { delete loaded[path]; no(new Error('โหลดตัวอ่านไฟล์ไม่ได้ กรุณาตรวจอินเทอร์เน็ต หรือใช้วิธีวางตารางแทน')); };
    document.head.append(s);
  });
  const norm = window.KRules.norm;

  // "1,234.50" → 123450 สตางค์ · คืน null ถ้าไม่ใช่ตัวเลขล้วน
  function satang(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? Math.round(+(v * 100).toFixed(4)) : null;
    const m = norm(v).replace(/[,\s฿]|บาท/g, '').match(/^(\d+)(?:\.(\d*))?$/);
    if (!m) return null;
    const d = ((m[2] || '') + '000').slice(0, 3);
    return Number(m[1]) * 100 + Number(d.slice(0, 2)) + (d[2] >= '5' ? 1 : 0);
  }

  const fromText = text => text.split(/\r?\n/).map(l => l.split(l.includes('\t') ? '\t' : /\s{2,}|\|/).map(c => c.trim()));

  function fromCsv(text) {
    const rows = [[]]; let cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true;
      else if (c === ',') { rows.at(-1).push(cell); cell = ''; }
      else if (c === '\n') { rows.at(-1).push(cell.replace(/\r$/, '')); cell = ''; rows.push([]); }
      else cell += c;
    }
    rows.at(-1).push(cell);
    return rows;
  }

  async function fromPdf(buf) {
    await load('pdf.js/3.11.174/pdf.min.js');
    const lib = window.pdfjsLib;
    lib.GlobalWorkerOptions.workerSrc = CDN + 'pdf.js/3.11.174/pdf.worker.min.js';
    const doc = await lib.getDocument({ data: buf, isEvalSupported: false }).promise, grid = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const lines = [];
      for (const it of (await (await doc.getPage(p)).getTextContent()).items) {
        if (!it.str.trim()) continue;
        const x = it.transform[4], y = it.transform[5], h = Math.abs(it.transform[3]) || 10;
        let l = lines.find(l => Math.abs(l.y - y) < h * 0.45);
        if (!l) lines.push(l = { y, items: [] });
        l.items.push({ x, end: x + it.width, h, s: it.str.replace(/\0/g, '') });
      }
      lines.sort((a, b) => b.y - a.y);
      for (const l of lines) {
        l.items.sort((a, b) => a.x - b.x);
        const cells = []; let last = null;
        for (const it of l.items) {
          if (last && it.x - last.end < it.h * 0.9) cells[cells.length - 1] += (it.x - last.end > it.h * 0.25 ? ' ' : '') + it.s;
          else cells.push(it.s);
          last = it;
        }
        // ตำแหน่งคอลัมน์ใน PDF ไม่แน่นอน จึงเหลือเพียง ชื่อรายการ | จำนวนเงินตัวสุดท้ายของบรรทัด
        const isNum = c => satang(c) !== null, firstText = cells.findIndex(c => /[ก-๙a-z]{2}/i.test(c));
        if (firstText < 0 || /รายการ.*(จำนวน|หน่วย|ราคา)/.test(cells.join(' '))) continue;   // ข้ามหัวตารางที่ซ้ำทุกหน้า
        const nums = cells.slice(firstText + 1).filter(isNum);
        const stop = cells.findIndex((c, i) => i > firstText && isNum(c));
        const name = cells.slice(firstText, stop < 0 ? undefined : stop).join(' ');
        grid.push([name, nums.length > 1 ? nums.length : '', nums.length ? nums.at(-1) : '']);
      }
    }
    if (grid.map(r => r[0]).join('').length < 20) throw new Error('ไฟล์ PDF นี้เป็นภาพสแกน ไม่มีตัวอักษรให้อ่าน กรุณาใช้ไฟล์ Excel ต้นฉบับ หรือคัดลอกตารางมาวาง');
    return [{ name: 'PDF', grid: [['รายการ', 'จำนวน', 'จำนวนเงินรวม'], ...grid], pdf: true }];
  }

  async function read(file) {
    const ext = file.name.split('.').pop().toLowerCase();
    if (file.size > 30 * 1024 * 1024) throw new Error('ไฟล์ใหญ่เกิน 30 MB');
    if (ext === 'csv' || ext === 'txt') {
      const buf = await file.arrayBuffer();
      let text; try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { text = new TextDecoder('windows-874').decode(buf); }
      return [{ name: file.name, grid: ext === 'csv' ? fromCsv(text) : fromText(text) }];
    }
    const buf = await file.arrayBuffer();
    if (['xlsx', 'xls', 'xlsm', 'ods'].includes(ext)) {
      await load('xlsx/0.18.5/xlsx.full.min.js');
      const X = window.XLSX, wb = X.read(buf, { type: 'array' });
      return wb.SheetNames.map(name => ({ name, grid: X.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: true, defval: '', blankrows: false }) })).filter(s => s.grid.length);
    }
    if (ext === 'docx') {
      await load('mammoth/1.6.0/mammoth.browser.min.js');
      const html = (await window.mammoth.convertToHtml({ arrayBuffer: buf })).value;
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const t = [...doc.querySelectorAll('table')].map((t, i) => ({ name: 'ตารางที่ ' + (i + 1), grid: [...t.rows].map(r => [...r.cells].map(c => c.textContent.trim())) }));
      if (!t.length) throw new Error('ไม่พบตารางในไฟล์ Word นี้');
      return t;
    }
    if (ext === 'pdf') return fromPdf(buf);
    throw new Error('รองรับไฟล์ Excel (.xlsx .xls) Word (.docx) PDF และ CSV เท่านั้น');
  }

  const isText = c => typeof c === 'string' && /[ก-๙a-z]/i.test(c);

  // เดาว่าคอลัมน์ไหนคือชื่อรายการและจำนวนเงิน ผู้ใช้เปลี่ยนได้
  function guess(grid) {
    const width = Math.max(...grid.map(r => r.length));
    let head = grid.slice(0, 60).findIndex(r => r.some(c => /รายการ|รายละเอียด|description/i.test(norm(c)) && norm(c).length < 60)
      && r.some(c => /หน่วย|จำนวน|ปริมาณ|ราคา|เงิน|unit|qty|amount/i.test(norm(c)) && !/รายการ/.test(norm(c))));
    const title = Array(width).fill('');
    let first = 0;
    if (head >= 0) {
      first = head + 1;
      while (first < head + 3 && first < grid.length && !grid[first].some(c => satang(c) > 0 && String(c).length > 1) && grid[first].some(c => /ราคา|เงิน|หน่วย|จำนวน|บาท/.test(norm(c)))) first++;
      for (let r = head; r < first; r++) for (let c = 0; c < width; c++) title[c] += ' ' + norm(grid[r][c]);
    }
    const body = grid.slice(first), count = (c, test) => body.reduce((n, r) => n + (test(r[c]) ? 1 : 0), 0);
    const cols = [...Array(width).keys()];
    let name = cols.find(c => /รายการ|รายละเอียด|description/i.test(title[c]));
    if (name === undefined) name = cols.reduce((b, c) => body.reduce((n, r) => n + (isText(r[c]) ? r[c].length : 0), 0) > body.reduce((n, r) => n + (isText(r[b]) ? r[b].length : 0), 0) ? c : b, 0);
    const score = c => {
      const n = count(c, v => satang(v) > 0);
      if (!n || c === name) return -1;
      const t = title[c].replace(/\s/g, '');
      return (/รวมค่าวัสดุ|วัสดุและค่าแรง|รวมเป็นเงิน|เป็นเงิน|รวมเงิน|จำนวนเงินรวม|ราคารวม|รวมราคา|total|amount/i.test(t) ? 100 : /จำนวนเงิน/.test(t) ? 60 : /ต่อหน่วย|หน่วยละ|ปริมาณ|จำนวน|ลำดับ/.test(t) ? 1 : 20) + c / 100;
    };
    const amount = cols.reduce((b, c) => score(c) > score(b) ? c : b, 0);
    const qty = cols.find(c => c !== name && c !== amount && /ปริมาณ|จำนวน(?!เงิน)|qty/i.test(title[c].replace(/\s/g, '')));
    const next = cols.find(c => c > name && title[c].trim());
    return { head, first, title, name, nameEnd: next ?? name + 1, amount: score(amount) > 0 ? amount : -1, qty: qty ?? -1, width };
  }

  const TOTAL = /^(รวม|ยอด(รวม|ยก|เงิน)|ผลรวม|คิดเป็น|รวมทั้ง|ภาษี|ค่า ?factor|factor|ราคากลาง|เฉลี่ย|total|sub ?total|grand|vat|ตัวอักษร|\(?ตัวอักษร)/i;

  function extract(grid, g) {
    const items = [], skipped = [];
    let section = '';
    const qtyUsed = g.qty >= 0 && grid.slice(g.first).filter(r => satang(r[g.amount]) > 0 && satang(r[g.qty]) > 0).length >= 2;
    for (const r of grid.slice(g.first)) {
      const name = norm(r.slice(g.name, Math.max(g.nameEnd, g.name + 1)).filter(c => c !== '' && c != null).join(' ')).replace(/^[-•–*]+\s*/, '');
      const amt = satang(r[g.amount]);
      if (!name || /^รายการ$/.test(name) || !/[ก-๙a-z]/i.test(name)) continue;
      if (!(amt > 0)) { if (!TOTAL.test(name) && name.length < 150) section = name; continue; }
      const item = { name, amt, section };
      if (TOTAL.test(name)) skipped.push({ ...item, why: 'แถวยอดรวม' });
      else if (qtyUsed && !(satang(r[g.qty]) > 0)) { skipped.push({ ...item, why: 'ไม่มีปริมาณ น่าจะเป็นยอดรวมของหัวข้อ' }); section = name; }
      else items.push(item);
    }
    return { items, skipped };
  }

  return { read, fromText, guess, extract, satang };
})();
