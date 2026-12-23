{
const { INDEX, FORMULAS, byId, TYPES, classify } = window.KRules;
const Core = window.KCore, Imp = window.KImport, DATA = window.K_INDEX;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const FULL = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const framed = window.self !== window.top;
const KEY = 'seka-k-v1';

/* ---------- รูปแบบตัวเลขและวันที่ ---------- */
const baht = s => (s < 0 ? '-' : '') + Math.floor(Math.abs(s) / 100).toLocaleString('en-US') + '.' + String(Math.abs(s) % 100).padStart(2, '0');
const k3 = k => (k < 0 ? '-' : '') + Math.floor(Math.abs(k) / 1000) + '.' + String(Math.abs(k) % 1000).padStart(3, '0');
const ix = v => Math.floor(v / 10) + '.' + v % 10;
const coef = c => (c / 100).toFixed(2);
const long7 = (t, o) => { const x = Math.floor(t * 1e7 / o); return Math.floor(x / 1e7) + '.' + String(x % 1e7).padStart(7, '0'); };
const mLabel = m => m ? `${MONTHS[+m.slice(5, 7) - 1]} ${m.slice(0, 4)}` : '-';
const dLabel = d => d ? `${+d.slice(8)} ${mLabel(d)}` : '-';
const formulaText = f => 'K = ' + [f.c ? coef(f.c) : '', ...f.t.map(([c, w]) => `${w === 100 ? '' : coef(w) + ' '}${c}t/${c}o`)].filter(Boolean).join(' + ');

/* ---------- ดัชนี ---------- */
const LAST = Object.keys(DATA.rows).sort().at(-1);
const indexOf = m => { const r = DATA.rows[m]; return r && Object.fromEntries(DATA.codes.map((c, i) => [c, r[i]])); };

/* ---------- ข้อมูลงาน ---------- */
let uid = Date.now();
const id = () => 'x' + (++uid).toString(36);
const blank = () => ({ demo: false, contract: { name: '', no: '', by: '', amt: '', type: 'road', adj: '', signD: '', openM: '', apprM: '', endD: '', reqD: '', claim: '' }, inst: [{ id: id(), date: '', late: false, final: false }], rows: [], confirmed: false });
function sane(s) {   // รับเฉพาะรูปแบบที่รู้จัก เผื่อไฟล์งานเสียหรือถูกแก้
  const b = blank(), c = s?.contract || {}, str = (v, n = 250) => typeof v === 'string' ? v.slice(0, n) : '';
  const day = v => Core.validDate(str(v)) ? v : '', mon = v => /^\d{4}-(0[1-9]|1[0-2])$/.test(str(v)) ? v : '';
  b.demo = !!s?.demo; b.confirmed = !!s?.confirmed;
  b.contract = { name: str(c.name), no: str(c.no), by: str(c.by), amt: str(c.amt, 30), type: TYPES[c.type] ? c.type : 'road', adj: ['yes', 'no', 'unsure'].includes(c.adj) ? c.adj : '',
    signD: day(c.signD), openM: mon(c.openM), apprM: mon(c.apprM), endD: day(c.endD), reqD: day(c.reqD), claim: ['yes', 'no', 'notyet'].includes(c.claim) ? c.claim : '' };
  const map = {};
  if (Array.isArray(s?.inst) && s.inst.length) b.inst = s.inst.slice(0, 100).map(x => { const n = id(); map[x.id] = n; return { id: n, date: day(x.date), late: !!x.late, final: !!x.final }; });
  if (Array.isArray(s?.rows)) b.rows = s.rows.slice(0, 5000).map(r => {
    const cls = r.cls === 'in' && byId[r.f] ? 'in' : r.cls === 'out' ? 'out' : 'ask';
    return { id: id(), name: str(r.name, 500), section: str(r.section, 200), amt: Number.isSafeInteger(r.amt) && r.amt >= 0 ? r.amt : 0, inst: map[r.inst] || b.inst[0].id, cls, f: byId[r.f] ? r.f : '', why: str(r.why, 400), src: str(r.src, 200) };
  });
  return b;
}
let S = blank();
try { const old = JSON.parse(localStorage.getItem(KEY)); if (old) S = sane(old); } catch {}
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };

/* ---------- ช่องเลือกวันที่แบบ พ.ศ. ---------- */
const thisYear = +Core.today().slice(0, 4);
function dateBox(box, value, monthOnly, label, onChange) {
  const [y, m, d] = (value || '').split('-');
  const opt = (v, t, sel) => `<option value="${v}"${v === sel ? ' selected' : ''}>${t}</option>`;
  const years = []; for (let i = thisYear + 1; i >= 2555; i--) years.push(String(i));
  box.innerHTML = `<div class="ds">${monthOnly ? '' : `<select aria-label="${label} วัน">${opt('', 'วัน')}${[...Array(31).keys()].map(i => opt(String(i + 1).padStart(2, '0'), i + 1, d)).join('')}</select>`}
    <select aria-label="${label} เดือน">${opt('', 'เดือน')}${FULL.map((n, i) => opt(String(i + 1).padStart(2, '0'), n, m)).join('')}</select>
    <select aria-label="${label} ปี พ.ศ.">${opt('', 'ปี พ.ศ.')}${years.map(v => opt(v, v, y)).join('')}</select></div>`;
  const wrap = box.firstElementChild, sel = [...wrap.children];
  wrap.onchange = () => {
    const v = sel.map(s => s.value), full = v.every(Boolean);
    let out = full ? (monthOnly ? `${v[1]}-${v[0]}` : `${v[2]}-${v[1]}-${v[0]}`) : '';
    const wrong = full && !monthOnly && !Core.validDate(out);
    wrap.classList.toggle('err', wrong);
    onChange(wrong ? '' : out);
  };
}

/* ---------- แถบสถานะมาตรการ ---------- */
function drawMeasure() {
  const now = Core.today(), M = Core.MEASURE;
  const dayNo = d => { const [y, m, dd] = d.split('-').map(Number); return Date.UTC(y - 543, m - 1, dd) / 864e5; };
  const zero = dayNo('2569-01-01'), pos = d => (dayNo(d) - zero) / 365 * 100, left = dayNo(M.deadline) - dayNo(now);
  const a = pos(M.start), b = pos(M.end) + 100 / 365;
  const title = left > 0 ? `มาตรการพิเศษช่วงสงคราม: ผู้รับจ้างยื่นขอได้อีก ${left} วัน` : left === 0 ? 'มาตรการพิเศษช่วงสงคราม: วันนี้เป็นวันสุดท้ายที่ยื่นขอได้' : 'มาตรการพิเศษช่วงสงคราม: หมดเวลายื่นขอแล้ว';
  $('measure').innerHTML = `<h2>${title}</h2>
    <div class="track" role="img" aria-label="ปี 2569: หัก 2 เปอร์เซ็นต์ สำหรับงานส่งมอบ 28 กุมภาพันธ์ ถึง 30 กันยายน นอกนั้นหัก 4 เปอร์เซ็นต์ ยื่นขอได้ถึง 29 ธันวาคม">
      <div class="seg" style="left:0;width:${a}%">4%</div><div class="seg hot" style="left:${a}%;width:${b - a}%">งวดที่ส่งช่วงนี้ หัก 2%</div><div class="seg" style="left:${b}%;width:${100 - b}%">4%</div>
      ${now >= '2569-01-01' && now <= '2569-12-31' ? `<div class="mark" style="left:${pos(now)}%"><span>วันนี้</span></div>` : ''}    </div>
    <div class="months" aria-hidden="true">${MONTHS.map(m => `<span>${m}</span>`).join('')}</div>
    <p>${left >= 0
      ? `ช่วงส่งมอบงานที่ได้สิทธิ์สิ้นสุดเมื่อ 30 ก.ย. 2569 แต่งวดที่ส่งในช่วงนั้นยังขอหักแบบ 2% ได้ ถ้าหนังสือถึงเทศบาล <b>ไม่เกิน 29 ธ.ค. 2569</b> งวดที่ส่งตั้งแต่ 1 ต.ค. 2569 ใช้เกณฑ์ปกติ 4%`
      : `พ้น 29 ธ.ค. 2569 แล้ว ใช้หัก 2% ได้เฉพาะงวดที่ส่งมอบ 28 ก.พ. ถึง 30 ก.ย. 2569 และผู้รับจ้างยื่นหนังสือไว้ทันกำหนด นอกนั้นใช้เกณฑ์ปกติ 4%`} <a href="#learn">อ่านรายละเอียด</a></p>`;
}

/* ---------- ขั้นที่ 1 ---------- */
const TEXT = { cName: 'name', cNo: 'no', cBy: 'by', cAmt: 'amt' };
const measureCase = () => Core.inWindow(S.contract.signD) || S.inst.some(i => Core.inWindow(i.date));
function drawContract() {
  const c = S.contract;
  for (const [el, k] of Object.entries(TEXT)) $(el).value = c[k];
  $('cType').value = c.type;
  for (const n of ['adj', 'claim']) document.querySelectorAll(`input[name=${n}]`).forEach(r => r.checked = r.value === c[n]);
  document.querySelectorAll('[data-date]').forEach(b => dateBox(b, c[b.dataset.date], 'month' in b.dataset, b.parentElement.querySelector('.lab').textContent, v => { c[b.dataset.date] = v; changed(); }));
  $('demoNote').hidden = !S.demo;
}
function drawConditions() {
  const c = S.contract, n = $('adjNote');
  n.hidden = !c.adj || c.adj === 'yes';
  n.className = 'notice ' + (c.adj === 'no' ? 'bad' : 'warn');
  n.textContent = c.adj === 'no' ? 'ถ้าประกาศไม่ได้ระบุ ถือว่าไม่ใช่สัญญาแบบปรับราคาได้ คิดค่า K ไม่ได้ แม้ในสัญญาจะเขียนไว้ ถ้าประกาศระบุแต่สัญญาไม่ระบุ เทศบาลต้องพิจารณาเรื่องแก้ไขสัญญาก่อน (คู่มือสำนักงบประมาณ บทที่ 4 ข้อ 2.3-2.4)'
    : 'ให้เปิดประกาศประกวดราคาและสัญญา หาคำว่า "สัญญาแบบปรับราคาได้" และดูว่ากำหนดสูตรข้อใดไว้ ผลด้านล่างใช้เป็นตัวเลขประมาณการได้เท่านั้น';
  $('apprBox').hidden = !Core.inWindow(c.signD);
  $('claimBox').hidden = !measureCase();
}

/* ---------- ขั้นที่ 2 ---------- */
function drawInst() {
  $('insts').innerHTML = S.inst.map((it, n) => `<div class="inst" data-id="${it.id}"><b>งวดที่ ${n + 1}</b><div class="when"></div>
    <div class="ticks"><label class="tick"><input type="checkbox" data-k="late"${it.late ? ' checked' : ''}> ส่งช้าเพราะผู้รับจ้าง</label>
    <label class="tick"><input type="checkbox" data-k="final"${it.final ? ' checked' : ''}> เป็นงวดสุดท้าย</label></div>
    ${S.inst.length > 1 ? '<button type="button" class="link" data-del>ลบงวด</button>' : '<span></span>'}<p class="hint"></p></div>`).join('');
  document.querySelectorAll('.inst').forEach((el, n) => {
    const it = S.inst[n];
    dateBox(el.querySelector('.when'), it.date, false, `วันส่งมอบงวดที่ ${n + 1}`, v => { it.date = v; changed(); });
    el.querySelectorAll('[data-k]').forEach(b => b.onchange = () => {
      if (b.dataset.k === 'final' && b.checked) { S.inst.forEach(x => x.final = false); document.querySelectorAll('.inst [data-k=final]').forEach(x => x.checked = x === b); }
      it[b.dataset.k] = b.checked; changed();
    });
    const del = el.querySelector('[data-del]');
    if (del) del.onclick = () => { S.inst.splice(n, 1); S.rows.forEach(r => { if (r.inst === it.id) r.inst = S.inst[0].id; }); drawInst(); drawRows(); changed(); };
  });
}
function instHints() {
  document.querySelectorAll('.inst').forEach((el, n) => {
    const it = S.inst[n], c = S.contract, out = [];
    if (it.date) {
      out.push(indexOf(it.date.slice(0, 7)) ? `ใช้ดัชนีเดือน ${mLabel(it.date.slice(0, 7))}` : `ดัชนีเดือน ${mLabel(it.date.slice(0, 7))} ยังไม่มีในระบบ (ล่าสุด ${mLabel(LAST)}) ต้องรอประกาศ`);
      out.push(Core.inWindow(it.date) ? 'อยู่ในช่วงมาตรการพิเศษ' : 'ใช้เกณฑ์ปกติ 4%');
      if (it.date > Core.today()) out.push('วันส่งมอบยังมาไม่ถึง');
      if (c.endD && it.date > c.endD && !it.late) out.push('ส่งหลังวันสิ้นสุดสัญญา ถ้าช้าเพราะผู้รับจ้าง ให้ติ๊ก "ส่งช้าเพราะผู้รับจ้าง"');
    }
    el.querySelector('.hint').textContent = out.join(' · ');
  });
}

/* ---------- ขั้นที่ 3: นำเข้าไฟล์ ---------- */
let sheets = [];
async function readFile(file) {
  if (!file) return;
  $('fileMsg').textContent = `กำลังอ่าน ${file.name}`;
  $('importer').hidden = true;
  try { openSheets(await Imp.read(file)); $('fileMsg').textContent = `อ่าน ${file.name} แล้ว ตรวจตัวอย่างด้านล่างก่อนนำเข้า`; }
  catch (e) { $('fileMsg').textContent = 'อ่านไฟล์ไม่สำเร็จ: ' + e.message; }
}
function openSheets(list) {
  sheets = list.map(s => { const g = Imp.guess(s.grid); return { ...s, g, n: g.amount >= 0 ? Imp.extract(s.grid, g).items.length : 0 }; });
  if (!sheets.length) throw new Error('ไม่พบข้อมูลในไฟล์');
  drawImporter(sheets.reduce((b, s, i) => s.n > sheets[b].n ? i : b, 0));
}
function drawImporter(i, extra = {}) {
  const s = sheets[i], g = { ...s.g, ...extra };
  if (extra.name !== undefined) g.nameEnd = g.name + 1;
  const { items, skipped } = g.amount >= 0 ? Imp.extract(s.grid, g) : { items: [], skipped: [] };
  const col = c => `คอลัมน์ ${c < 26 ? String.fromCharCode(65 + c) : c + 1}${g.title[c]?.trim() ? ' ' + g.title[c].trim().slice(0, 40) : ''}`;
  const cols = sel => [...Array(g.width).keys()].map(c => `<option value="${c}"${c === sel ? ' selected' : ''}>${esc(col(c))}</option>`).join('');
  const total = items.reduce((n, x) => n + x.amt, 0), box = $('importer');
  box.hidden = false;
  box.innerHTML = `<h3 style="margin-top:0">ตรวจก่อนนำเข้า</h3>
    ${s.pdf ? '<p class="notice warn">ไฟล์ PDF อาจอ่านตัวเลขหรือสระคลาดเคลื่อน กรุณาเทียบทุกแถวกับต้นฉบับ ถ้ามีไฟล์ Excel ให้ใช้ Excel แทน</p>' : ''}
    <div class="form">
      ${sheets.length > 1 ? `<label>ชีตหรือตาราง<select id="impSheet">${sheets.map((x, n) => `<option value="${n}"${n === i ? ' selected' : ''}>${esc(x.name)} (${x.n} รายการ)</option>`).join('')}</select></label>` : ''}
      <label>ชื่อรายการอยู่ที่<select id="impName">${cols(g.name)}</select></label>
      <label>จำนวนเงินรวมอยู่ที่<select id="impAmt"><option value="-1">เลือกคอลัมน์</option>${cols(g.amount)}</select></label>
      <label>ราคาในไฟล์รวม Factor F แล้วหรือยัง<select id="impF"><option value="">เลือกคำตอบ</option><option value="y">รวมแล้ว</option><option value="n">ยังไม่รวม</option></select></label>
      <label id="impFBox" hidden>ค่า Factor F ตามเอกสารสัญญา<input id="impFv" type="text" inputmode="decimal" placeholder="เช่น 1.3074"></label>
    </div>
    <p style="margin-top:12px">พบ <b>${items.length}</b> รายการ รวม <b>${baht(total)}</b> บาท ในไฟล์</p>
    <div class="scroll" style="max-height:260px;overflow-y:auto"><table><thead><tr><th>รายการ</th><th class="n">จำนวนเงิน</th></tr></thead><tbody>${items.map(x => `<tr><td>${esc(x.name)}</td><td class="n">${baht(x.amt)}</td></tr>`).join('') || '<tr><td colspan="2">ไม่พบรายการ ลองเปลี่ยนคอลัมน์หรือชีต</td></tr>'}</tbody></table></div>
    ${skipped.length ? `<details><summary>ข้าม ${skipped.length} แถวที่น่าจะเป็นยอดรวม</summary>${skipped.map((x, n) => `<label class="tick" style="margin-bottom:6px"><input type="checkbox" data-back="${n}"> นำเข้าด้วย: ${esc(x.name)} ${baht(x.amt)} (${esc(x.why)})</label>`).join('')}</details>` : ''}
    <div class="actions"><button id="impGo" type="button" class="primary">นำเข้าและแยกรายการ</button><button id="impNo" type="button">ยกเลิก</button><span id="impMsg" class="status" aria-live="polite"></span></div>`;
  if ($('impSheet')) $('impSheet').onchange = e => drawImporter(+e.target.value);
  $('impName').onchange = e => drawImporter(i, { ...extra, name: +e.target.value });
  $('impAmt').onchange = e => drawImporter(i, { ...extra, amount: +e.target.value });
  $('impF').onchange = e => $('impFBox').hidden = e.target.value !== 'n';
  $('impNo').onclick = () => { box.hidden = true; $('fileMsg').textContent = ''; };
  $('impGo').onclick = () => {
    const take = [...items, ...skipped.filter((_, n) => box.querySelector(`[data-back="${n}"]`)?.checked)];
    let F = 10000n;
    if (!take.length) return void ($('impMsg').textContent = 'ยังไม่มีรายการให้นำเข้า');
    if (!$('impF').value) return void ($('impMsg').textContent = 'กรุณาตอบว่าราคารวม Factor F แล้วหรือยัง');
    if ($('impF').value === 'n') {
      const m = $('impFv').value.trim().match(/^([12])(?:\.(\d{1,4}))?$/);
      if (!m) return void ($('impMsg').textContent = 'กรุณาใส่ค่า Factor F เช่น 1.3074');
      F = BigInt(m[1] + (m[2] || '').padEnd(4, '0'));
    }
    for (const x of take) addRow(x.name, Number((BigInt(x.amt) * F * 2n + 10000n) / 20000n), x.section);
    S.confirmed = false; box.hidden = true;
    $('fileMsg').textContent = `นำเข้า ${take.length} รายการแล้ว กรุณาตรวจทุกแถว โดยเฉพาะแถวสีเหลือง`;
    drawRows(); changed();
  };
}
function addRow(name, amt, section = '') {
  S.rows.push({ id: id(), name, section, amt, inst: S.inst[0].id, ...classify(name, section, S.contract.type) });
}

/* ---------- ขั้นที่ 3: ตารางรายการ ---------- */
const groups = [...new Set(FORMULAS.map(f => f.group))];
const choice = r => `<option value="ask"${r.cls === 'ask' ? ' selected' : ''}>ยังไม่แน่ใจ ต้องตัดสินใจ</option><option value="out"${r.cls === 'out' ? ' selected' : ''}>ไม่คิดค่า K</option>`
  + groups.map(g => `<optgroup label="${g}">${FORMULAS.filter(f => f.group === g).map(f => `<option value="${f.id}"${r.cls === 'in' && r.f === f.id ? ' selected' : ''}>สูตร ${f.id} ${f.name}</option>`).join('')}</optgroup>`).join('');
const whyHtml = r => `${esc(r.why)}${r.src ? ` <span class="src">(${esc(r.src)})</span>` : ''}${r.cls === 'ask' && r.f ? ` <button type="button" class="link" data-act="accept">ใช้สูตร ${r.f}</button>` : ''}${r.cls === 'in' && byId[r.f].warn ? `<br><b>${byId[r.f].warn}</b>` : ''}`;

function drawRows() {
  const many = S.inst.length > 1;
  $('rowsBox').innerHTML = !S.rows.length ? '' : `<div class="sum" id="sums"></div><p id="match" class="notice"></p>
    <div class="scroll"><table class="rows"><thead><tr><th>รายการ</th><th>ค่างาน (บาท)</th><th>คิดค่า K อย่างไร</th>${many ? '<th class="w">งวดที่</th>' : ''}<th></th></tr></thead><tbody>
    ${S.rows.map(r => `<tr class="${r.cls}" data-id="${r.id}"><td><textarea rows="1" data-f="name" aria-label="ชื่อรายการ">${esc(r.name)}</textarea></td>
      <td><input class="n" data-f="amt" inputmode="decimal" aria-label="ค่างาน" value="${r.amt ? baht(r.amt) : ''}"></td>
      <td><select data-f="cls" aria-label="การคิดค่า K">${choice(r)}</select><p class="why">${whyHtml(r)}</p></td>
      ${many ? `<td><select data-f="inst" aria-label="งวดที่">${S.inst.map((it, n) => `<option value="${it.id}"${it.id === r.inst ? ' selected' : ''}>${n + 1}</option>`).join('')}</select></td>` : ''}
      <td>${many ? '<button type="button" class="link" data-act="split">แบ่งงวด</button>' : ''}<button type="button" class="link" data-act="del">ลบ</button></td></tr>`).join('')}</tbody></table></div>
    <label class="tick" style="margin-top:12px"><input type="checkbox" id="confirmed"${S.confirmed ? ' checked' : ''}> ตรวจครบทุกแถวแล้ว และสูตรที่ใช้มีกำหนดไว้ในสัญญา</label>`;
  if ($('confirmed')) $('confirmed').onchange = e => { S.confirmed = e.target.checked; changed(); };
  drawSums();
}
function drawSums() {
  if (!S.rows.length) return;
  const t = { in: 0, out: 0, ask: 0 }, n = { in: 0, out: 0, ask: 0 };
  for (const r of S.rows) { t[r.cls] += r.amt; n[r.cls]++; }
  $('sums').innerHTML = `<div class="good">คิดค่า K ได้ ${n.in} รายการ<b>${baht(t.in)}</b></div><div class="zero">ไม่คิดค่า K ${n.out} รายการ<b>${baht(t.out)}</b></div><div class="warn">ต้องตัดสินใจ ${n.ask} รายการ<b>${baht(t.ask)}</b></div>`;
  const all = t.in + t.out + t.ask, want = Imp.satang(S.contract.amt), m = $('match');
  if (!want) { m.className = 'notice'; m.textContent = `รวมทุกรายการ ${baht(all)} บาท ใส่ค่างานตามสัญญาในขั้นที่ 1 เพื่อให้ระบบตรวจว่ารายการครบ`; }
  else if (want === all) { m.className = 'notice good'; m.textContent = `รวมทุกรายการ ${baht(all)} บาท ตรงกับค่างานตามสัญญา`; }
  else { m.className = 'notice warn'; m.textContent = `รวมทุกรายการ ${baht(all)} บาท ${all > want ? 'มากกว่า' : 'น้อยกว่า'}ค่างานตามสัญญา ${baht(Math.abs(all - want))} บาท ให้หาสาเหตุก่อน เช่น รายการตกหล่น นับซ้ำ หรือยังไม่รวม Factor F`; }
}
$('rowsBox').addEventListener('change', e => {
  const tr = e.target.closest('tr[data-id]'), k = e.target.dataset.f; if (!tr || !k) return;
  const r = S.rows.find(x => x.id === tr.dataset.id), v = e.target.value;
  if (k === 'name') r.name = v.slice(0, 500);
  if (k === 'inst') r.inst = v;
  if (k === 'amt') { r.amt = Imp.satang(v) ?? 0; e.target.value = r.amt ? baht(r.amt) : ''; }
  if (k === 'cls') setChoice(r, v);
  // รายการที่พิมพ์เอง: เสนอการจำแนกเมื่อใส่ชื่อครั้งแรก
  if (k === 'name' && r.fresh) { Object.assign(r, classify(r.name, '', S.contract.type)); delete r.fresh; }
  if (k !== 'inst') { S.confirmed = false; if ($('confirmed')) $('confirmed').checked = false; }
  if (k === 'cls' || k === 'name') refreshRow(tr, r);
  drawSums(); changed();
});
function setChoice(r, v) {
  if (v === 'ask' || v === 'out') { r.cls = v; if (v === 'out') r.f = ''; } else { r.cls = 'in'; r.f = v; }
  r.why = 'เจ้าหน้าที่เลือกเอง'; r.src = r.cls === 'in' ? `เอกสารผนวก ข ข้อ ${r.f}: ${byId[r.f].when}` : '';
}
function refreshRow(tr, r) { tr.className = r.cls; tr.querySelector('[data-f=cls]').innerHTML = choice(r); tr.querySelector('.why').innerHTML = whyHtml(r); }
$('rowsBox').addEventListener('click', e => {
  const act = e.target.dataset.act; if (!act) return;
  const tr = e.target.closest('tr'), n = S.rows.findIndex(x => x.id === tr.dataset.id), r = S.rows[n];
  S.confirmed = false;
  if (act === 'accept') { setChoice(r, r.f); }
  if (act === 'del') S.rows.splice(n, 1);
  if (act === 'split') {
    const half = Math.floor(r.amt / 2), at = S.inst.findIndex(i => i.id === r.inst);
    S.rows.splice(n + 1, 0, { ...r, id: id(), amt: half, inst: S.inst[Math.min(at + 1, S.inst.length - 1)].id }); r.amt -= half;
  }
  drawRows(); changed();
});

/* ---------- ขั้นที่ 4: ผล ---------- */
function evaluate() {
  const c = S.contract, special = measureCase(), late = Core.today() > Core.MEASURE.deadline;
  const useMeasure = special && (c.claim === 'yes' || (c.claim !== 'no' && !late));
  const normal = Core.compute(S, false, indexOf, FORMULAS);
  const measure = useMeasure ? Core.compute(S, true, indexOf, FORMULAS) : null;
  return { special, useMeasure, pending: useMeasure && c.claim !== 'yes', normal, measure, main: measure || normal };
}
const verdictOf = m => m > 0 ? ['good', 'เทศบาลจ่ายเพิ่มให้ผู้รับจ้าง'] : m < 0 ? ['bad', 'เทศบาลเรียกเงินคืนจากผู้รับจ้าง'] : ['zero', 'ไม่ต้องปรับราคา'];

function explain(g, band) {
  const p = band / 10, d = g.use.k - 1000, pct = x => (Math.abs(x) / 10).toFixed(1) + '%';
  if (!d) return 'ต้นทุนไม่เปลี่ยนแปลง จึงไม่ปรับราคา';
  const move = `ต้นทุน${d > 0 ? 'สูงขึ้น' : 'ลดลง'} ${pct(d)}`;
  return g.adj ? `${move} เกินเกณฑ์ ${p}% จึง${g.adj > 0 ? 'จ่ายเพิ่ม' : 'เรียกคืน'}เฉพาะส่วนที่เกิน ${pct(g.adj)}` : `${move} ไม่เกินเกณฑ์ ${p}% จึงไม่ปรับราคา`;
}
function workTable(calc) {
  const f = calc.formula;
  return `<table class="work"><thead><tr><th>ดัชนี</th><th class="n">เดือนส่งมอบ ÷ เดือนฐาน</th><th class="n">ผลหาร</th><th class="n">ตัดเหลือ 3 ตำแหน่ง</th><th class="n">× สัมประสิทธิ์</th><th class="n">ผลคูณ</th><th class="n">ตัดเหลือ 3 ตำแหน่ง</th></tr></thead><tbody>
    ${f.c ? `<tr><td>ค่าคงที่</td><td colspan="5"></td><td class="n">${k3(f.c * 10)}</td></tr>` : ''}
    ${calc.terms.map(x => `<tr><td>${x.code} ${esc(INDEX[x.code].split(' (')[0])}</td><td class="n">${ix(x.t)} ÷ ${ix(x.o)}</td><td class="n">${long7(x.t, x.o)}</td><td class="n">${k3(x.q)}</td><td class="n">${coef(x.coef)}</td><td class="n">${(x.coef * x.q / 1e5).toFixed(5)}</td><td class="n">${k3(x.p)}</td></tr>`).join('')}
    <tr><th colspan="6">ค่า K</th><th class="n">${k3(calc.k)}</th></tr></tbody></table>`;
}
function band(r) { return r.band === 20 ? 'หัก 2% ตามมาตรการพิเศษ' : 'หัก 4% ตามเกณฑ์ปกติ'; }
const limitText = (g, r) => g.adj > 0 ? `${k3(g.use.k)} - ${k3(1000 + r.band)} = ${k3(g.adj)}` : g.adj < 0 ? `${k3(1000 - r.band)} - ${k3(g.use.k)} = ${k3(-g.adj)}` : `อยู่ระหว่าง ${k3(1000 - r.band)} ถึง ${k3(1000 + r.band)}`;

function deadlines(E) {
  const out = [], last = S.inst.find(i => i.final && i.date), c = S.contract, now = Core.today();
  if (last) {
    const due = Core.addDays(last.date, 90);
    if (c.reqD) out.push(c.reqD <= due ? ['good', `ผู้รับจ้างยื่นขอทันกำหนด 90 วันตามสัญญา (รับ ${dLabel(c.reqD)} ครบกำหนด ${dLabel(due)})`] : ['bad', `ผู้รับจ้างยื่นขอเกิน 90 วันตามสัญญา (รับ ${dLabel(c.reqD)} ครบกำหนด ${dLabel(due)}) หมดสิทธิ์ขอเงินเพิ่ม แต่เทศบาลยังต้องเรียกคืนถ้าผลเป็นลบ`]);
    else out.push([now > due ? 'bad' : 'warn', `ผู้รับจ้างต้องยื่นขอเงินเพิ่มภายใน 90 วันหลังส่งงวดสุดท้าย ครบกำหนด ${dLabel(due)}${now > due ? ' ซึ่งผ่านไปแล้ว' : ' ถ้าตรงวันหยุดให้ยื่นก่อน'}`]);
  } else out.push(['', 'ยังไม่ระบุงวดสุดท้าย กำหนด 90 วันตามสัญญาจึงยังไม่เริ่มนับ ผู้รับจ้างขอเป็นรายงวดได้']);
  if (E.pending) out.push(['warn', 'ผลนี้ใช้มาตรการพิเศษ โดยถือว่าผู้รับจ้างจะยื่นหนังสือถึงเทศบาลไม่เกิน 29 ธ.ค. 2569 ถ้าไม่ยื่นภายในวันนั้น ให้ใช้ผลตามสัญญาเดิม']);
  if (E.special && !E.useMeasure && c.claim !== 'no') out.push(['warn', 'พ้นกำหนด 29 ธ.ค. 2569 แล้ว จึงใช้เกณฑ์ตามสัญญาเดิม ถ้าผู้รับจ้างยื่นไว้ทัน ให้เลือก "เทศบาลรับหนังสือแล้ว" ในขั้นที่ 1']);
  if (E.useMeasure && c.claim === 'yes' && c.reqD > Core.MEASURE.deadline) out.push(['bad', 'วันที่รับหนังสือขออยู่หลัง 29 ธ.ค. 2569 ไม่ตรงกับคำตอบว่ายื่นทันกำหนด กรุณาตรวจ']);
  if (E.useMeasure && Core.inWindow(c.signD) && S.inst.some(i => i.date > Core.MEASURE.deadline)) out.push(['warn', 'มีงวดส่งมอบหลัง 29 ธ.ค. 2569 หนังสือเวียนไม่ได้เขียนชัดว่ายังใช้เดือนเห็นชอบราคากลางเป็นเดือนฐานได้หรือไม่ ควรหารือสำนักงบประมาณ']);
  if (E.useMeasure && E.main.inst.some(r => r.endM && Core.inWindow(r.it.date) !== Core.inWindow(c.endD))) out.push(['warn', 'งวดที่ส่งช้าคร่อมช่วงมาตรการ โปรแกรมใช้วันส่งมอบจริงเลือกเกณฑ์ 2% หรือ 4% ไม่มีหนังสือกำหนดเรื่องนี้โดยตรง ควรหารือสำนักงบประมาณ']);
  return out;
}

function drawResult() {
  const box = $('result'), c = S.contract;
  $('outActions').hidden = true;
  if (c.adj === 'no') return void (box.innerHTML = '<p class="notice bad">สัญญานี้คิดค่า K ไม่ได้ เพราะไม่ได้ระบุว่าเป็นสัญญาแบบปรับราคาได้ (ดูคำอธิบายในขั้นที่ 1)</p>');
  if (!S.rows.some(r => r.amt)) return void (box.innerHTML = '<p class="muted">ใส่ข้อมูลขั้นที่ 1 ถึง 3 ให้ครบ ผลจะแสดงที่นี่ทันที</p>');
  const E = evaluate(), M = E.main, errs = M.inst.flatMap(r => r.errs.map(x => [r.no, x])), asks = S.rows.filter(r => r.cls === 'ask').length;
  if (!M.ready) box.innerHTML = `<div class="notice bad"><b>ยังสรุปยอดไม่ได้</b><ul>${errs.map(([n, x]) => `<li>งวดที่ ${n}: ${esc(x.replace(/\d{4}-\d\d/g, m => mLabel(m)))}</li>`).join('')}</ul></div>`;
  else {
    const [cls, text] = verdictOf(M.total), draft = !S.confirmed || asks || c.adj !== 'yes';
    box.innerHTML = `<div class="verdict ${cls}">${text}<b>${M.total ? baht(Math.abs(M.total)) + ' บาท' : 'คงค่างานตามสัญญา'}</b>${M.inst.length > 1 ? `ผลรวมสุทธิ ${M.inst.length} งวด` : ''}</div>
      ${draft ? `<p class="notice warn">ยังเป็นตัวเลขเบื้องต้น: ${[asks && `มี ${asks} รายการที่ยังไม่ได้ตัดสินใจ และยังไม่รวมในผล`, !S.confirmed && 'ยังไม่ได้ติ๊กยืนยันว่าตรวจรายการครบ', c.adj !== 'yes' && 'ยังไม่ได้ยืนยันว่าเป็นสัญญาแบบปรับราคาได้'].filter(Boolean).join(' · ')}</p>` : ''}`;
  }
  if (E.measure?.ready) {
    const N = E.normal;
    box.innerHTML += N.ready ? `<div class="scroll"><table><thead><tr><th>เปรียบเทียบ</th><th class="n">เงินเพิ่ม (+) หรือเรียกคืน (-)</th></tr></thead><tbody>
      <tr><td>ใช้มาตรการพิเศษปี 2569</td><td class="n">${baht(M.total)}</td></tr><tr><td>ตามสัญญาเดิม (หัก 4% และใช้เดือนเปิดซอง)</td><td class="n">${baht(N.total)}</td></tr>
      <tr><th>ส่วนต่างจากมาตรการ (ถ้าเคยเบิกแบบ 4% แล้ว ขอเพิ่มได้เท่านี้)</th><th class="n">${baht(M.total - N.total)}</th></tr></tbody></table></div>`
      : '<p class="muted">ถ้าใส่เดือนเปิดซองด้วย จะเห็นผลเปรียบเทียบกับเงื่อนไขสัญญาเดิม</p>';
  }
  box.innerHTML += deadlines(E).map(([k, t]) => `<p class="notice ${k}">${t}</p>`).join('');
  box.innerHTML += M.inst.filter(r => !r.errs.length).map(r => `<div class="res"><h3>งวดที่ ${r.no}: ${baht(r.total)} บาท</h3>
    <p class="muted">ส่งมอบ ${dLabel(r.it.date)} · เดือนฐาน ${mLabel(r.base)} (${r.useApproval ? 'เดือนเห็นชอบราคากลาง' : 'เดือนเปิดซอง'}) · ${band(r)}</p>
    ${r.groups.map(g => `<div class="g"><div class="line"><span><b>สูตร ${g.f.id} ${g.f.name}</b><br><span class="muted">ค่างาน ${baht(g.amt)} บาท</span></span><span class="k">K = ${k3(g.use.k)}</span></div>
      <div class="line"><span>${explain(g, r.band)}</span><span class="m">${baht(g.money)} บาท</span></div>
      ${g.other ? `<p class="notice">ส่งงานช้า: K เดือน${g.usedEnd ? 'สิ้นสุดสัญญา' : 'ส่งมอบจริง'} ${k3(g.use.k)} น้อยกว่าหรือเท่ากับ K เดือน${g.usedEnd ? 'ส่งมอบจริง' : 'สิ้นสุดสัญญา'} ${k3(g.other.k)} จึงใช้ค่าที่น้อยกว่า${g.adj < 0 ? ` แต่คู่มือข้อ 3.5 ให้ใช้ค่าที่มากกว่าเมื่อเรียกเงินคืน ซึ่งจะได้ ${baht(g.altMoney)} บาท ควรหารือสำนักงบประมาณก่อนเรียกคืน` : ''}</p>` : ''}
      <details><summary>ดูวิธีคิดทีละบรรทัด</summary><p>${formulaText(g.f)}</p><div class="scroll">${workTable(g.use)}</div>
      <p style="margin-top:8px">หักเกณฑ์: ${limitText(g, r)}<br>เงิน: ${baht(g.amt)} × ${k3(Math.abs(g.adj))} = ${baht(Math.abs(g.money))} บาท<br>ตรวจย้อน: ผ่าน ค่าก่อนตัดเศษ ${(g.use.proof.uncut / 1e5).toFixed(5)} ต่างจาก K ${(g.use.proof.gap / 1e5).toFixed(5)} (ต้องไม่ติดลบ และน้อยกว่า ${k3(g.use.terms.length)})</p></details></div>`).join('') || '<p class="muted">งวดนี้ไม่มีรายการที่คิดค่า K</p>'}</div>`).join('');
  $('outActions').hidden = !M.ready;
}

/* ---------- ใบคำนวณสำหรับพิมพ์หรือวางใน Word ---------- */
function reportHtml() {
  const E = evaluate(), M = E.main, c = S.contract, [, text] = verdictOf(M.total), asks = S.rows.filter(r => r.cls === 'ask').length;
  const td = 'border:1px solid #444;padding:3px 6px;vertical-align:top;', T = (head, rows) => `<table style="border-collapse:collapse;width:100%;margin:6px 0 12px;font-size:13px"><thead><tr>${head.map(h => `<th style="${td}background:#eee">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(x => { const num = /^-?[\d,]+\.\d+$/.test(x); return `<td style="${td}${num ? 'text-align:right;white-space:nowrap' : ''}">${x}</td>`; }).join('')}</tr>`).join('')}</tbody></table>`;
  const draft = !S.confirmed || asks || c.adj !== 'yes' || E.pending;
  return `<div style="font-family:'TH Sarabun New','Sarabun',sans-serif;color:#000">
  <h2 style="text-align:center;color:#000;margin:0">ใบคำนวณเงินเพิ่มหรือลดค่างานตามสัญญาแบบปรับราคาได้ (ค่า K)</h2><p style="text-align:center">เทศบาลตำบลเซกา จังหวัดบึงกาฬ</p>
  ${S.demo ? '<p style="text-align:center"><b>ข้อมูลตัวอย่าง ห้ามใช้เบิกจ่าย</b></p>' : draft ? `<p><b>ร่าง ยังไม่สมบูรณ์:</b> ${[asks && `มี ${asks} รายการที่ยังไม่ตัดสินใจ`, !S.confirmed && 'ยังไม่ยืนยันการแยกรายการ', c.adj !== 'yes' && 'ยังไม่ยืนยันว่าเป็นสัญญาแบบปรับราคาได้', E.pending && 'ผู้รับจ้างยังไม่ยื่นขอใช้มาตรการพิเศษ'].filter(Boolean).join(' / ')}</p>` : ''}
  <p>โครงการ ${esc(c.name) || '........................'}<br>สัญญาเลขที่ ${esc(c.no) || '............'} ลงวันที่ ${dLabel(c.signD)} · ผู้รับจ้าง ${esc(c.by) || '........................'}<br>ค่างานตามสัญญา ${Imp.satang(c.amt) ? baht(Imp.satang(c.amt)) : '............'} บาท · เปิดซอง/เสนอราคา ${mLabel(c.openM)}${c.apprM && Core.inWindow(c.signD) ? ` · เห็นชอบราคากลาง ${mLabel(c.apprM)}` : ''} · สิ้นสุดสัญญา ${dLabel(c.endD)} · รับหนังสือขอค่า K ${dLabel(c.reqD)}</p>
  <h3>1. สรุปผล</h3><p><b>${text}${M.total ? ` ${baht(Math.abs(M.total))} บาท` : ''}</b></p>
  ${T(['งวด', 'ส่งมอบ', 'เดือนฐาน', 'เกณฑ์', 'สูตร', 'ค่างานที่คิดค่า K', 'K', 'ส่วนเกินเกณฑ์', 'เงินเพิ่ม/ลด (บาท)'], M.inst.flatMap(r => r.groups.map(g => [`${r.no}`, dLabel(r.it.date), mLabel(r.base), `±${r.band / 10}%`, g.f.id, baht(g.amt), k3(g.use.k), k3(g.adj), baht(g.money)])))}
  ${E.measure && E.normal.ready ? `<p>ตามมาตรการพิเศษ ${baht(M.total)} บาท · ตามสัญญาเดิม ${baht(E.normal.total)} บาท · ส่วนต่าง ${baht(M.total - E.normal.total)} บาท</p>` : ''}
  <h3>2. วิธีคำนวณ</h3>${M.inst.flatMap(r => r.groups.map(g => `<p><b>งวดที่ ${r.no} สูตร ${g.f.id} ${g.f.name}</b><br>${formulaText(g.f)}<br>ดัชนีเดือน ${mLabel(g.usedEnd ? r.endM : r.send)} เทียบเดือน ${mLabel(r.base)}</p>
    ${T(['ดัชนี', 'เดือนส่งมอบ', 'เดือนฐาน', 'ผลหาร (ตัด 3 ตำแหน่ง)', 'สัมประสิทธิ์', 'ผลคูณ (ตัด 3 ตำแหน่ง)'], [...(g.f.c ? [['ค่าคงที่', '', '', '', '', k3(g.f.c * 10)]] : []), ...g.use.terms.map(x => [`${x.code} ${INDEX[x.code].split(' (')[0]}`, ix(x.t), ix(x.o), k3(x.q), coef(x.coef), k3(x.p)]), ['<b>ค่า K</b>', '', '', '', '', k3(g.use.k)]])}
    <p>หักเกณฑ์: ${limitText(g, r)} · ${baht(g.amt)} × ${k3(Math.abs(g.adj))} = ${baht(Math.abs(g.money))} บาท${g.other ? `<br>ส่งงานช้า: ใช้ค่าที่น้อยกว่าระหว่าง ${k3(g.use.k)} กับ ${k3(g.other.k)} ตามผนวก ข หมวด ค ข้อ 5${g.adj < 0 ? ` ถ้าใช้ค่าที่มากกว่าตามคู่มือข้อ 3.5 จะได้ ${baht(g.altMoney)} บาท` : ''}` : ''}</p>`)).join('')}
  <h3>3. การแยกรายการ</h3>${T(['รายการ', 'งวด', 'ค่างาน (บาท)', 'ผล', 'เหตุผลและที่มา'], S.rows.map(r => [esc(r.name), `${S.inst.findIndex(i => i.id === r.inst) + 1}`, baht(r.amt), r.cls === 'in' ? `สูตร ${r.f}` : r.cls === 'out' ? 'ไม่คิดค่า K' : 'ยังไม่ตัดสินใจ', esc(r.why + (r.src ? ` (${r.src})` : ''))]))}
  <p>หลักเกณฑ์: มติ ครม. 22 ส.ค. 2532 (ว 109) เอกสารผนวก ข${E.measure ? ' · มติ ครม. 19 พ.ค. 2569 · สำนักงบประมาณ ว 190 และ ว 233 ปี 2569' : ''} · ดัชนีกระทรวงพาณิชย์ ปีฐาน 2530 ดึงข้อมูลเมื่อ ${fetched()} · จำนวนเงินปัดที่สตางค์</p>
  <table style="width:100%;margin-top:30px;text-align:center"><tr>${['ผู้จัดทำ', 'ผู้ตรวจสอบ', 'ผู้เห็นชอบ'].map(x => `<td style="padding:10px">ลงชื่อ ........................................<br>( ........................................ )<br>${x}<br>วันที่ ........................</td>`).join('')}</tr></table></div>`;
}
const fetched = () => { const d = new Date(DATA.fetchedAt); return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear() + 543}`; };

/* ---------- เรียนรู้ ดัชนี ตรวจ ---------- */
function drawLearn() {
  const show = () => { const q = $('fSearch').value.trim().toLowerCase(); $('fTable').tBodies[0].innerHTML = FORMULAS.filter(f => !q || `${f.id} ${f.group} ${f.name} ${f.when}`.toLowerCase().includes(q)).map(f => `<tr><td>${f.id}</td><td><b>${f.name}</b><br><span class="muted">${f.when}${f.warn ? `<br>${f.warn}` : ''}</span></td><td>${formulaText(f)}</td></tr>`).join('') || '<tr><td colspan="3">ไม่พบ ลองใช้คำอื่น</td></tr>'; };
  $('fSearch').oninput = show; show();
  $('codes').innerHTML = Object.entries(INDEX).map(([c, n]) => `<div><dt>${c}</dt><dd>${n}</dd></div>`).join('');
}
function drawIndex() {
  const years = [...new Set(Object.keys(DATA.rows).map(k => k.slice(0, 4)))].sort().reverse();
  $('indexInfo').textContent = `ข้อมูลล่าสุดเดือน ${mLabel(LAST)} ดึงจากกระทรวงพาณิชย์เมื่อ ${fetched()}`;
  $('ixYear').innerHTML = years.map(y => `<option>${y}</option>`).join('');
  const show = () => { const y = $('ixYear').value; $('ixTable').innerHTML = `<thead><tr><th>ดัชนี</th>${MONTHS.map(m => `<th>${m}</th>`).join('')}</tr></thead><tbody>${DATA.codes.map((c, i) => `<tr><td title="${INDEX[c]}"><b>${c}</b> ${INDEX[c].split(' (')[0]}</td>${MONTHS.map((_, m) => { const v = DATA.rows[`${y}-${String(m + 1).padStart(2, '0')}`]?.[i]; return `<td>${v ? ix(v) : '-'}</td>`; }).join('')}</tr>`).join('')}</tbody>`; };
  $('ixYear').onchange = show; show();
}
function selfTest() {
  const keys = Object.keys(DATA.rows).sort(), out = [], T = (name, fn) => { let r; try { r = fn(); } catch (e) { r = [false, e.message]; } out.push([name, ...r]); };
  T('สูตรครบ 35 ข้อ และค่าคงที่รวมสัมประสิทธิ์ได้ 1.00 ทุกข้อ', () => { const bad = FORMULAS.filter(f => f.c + f.t.reduce((s, x) => s + x[1], 0) !== 100); return [FORMULAS.length === 35 && !bad.length, `${FORMULAS.length} สูตร`]; });
  T('ถ้าราคาไม่เปลี่ยน ค่า K ต้องเท่ากับ 1.000', () => { const x = indexOf(LAST); return [FORMULAS.every(f => Core.calcK(f, x, x).k === 1000), 'ทุกสูตร']; });
  T('ตรวจย้อนการตัดทศนิยมด้วยวิธีที่สอง', () => { let n = 0, bad = 0; const use = keys.filter(k => k >= '2560'); for (let a = 0; a < use.length; a += 3) for (let b = a; b < use.length; b += 4) for (const f of FORMULAS) { n++; if (!Core.calcK(f, indexOf(use[a]), indexOf(use[b])).proof.ok) bad++; } return [!bad, `${n.toLocaleString()} กรณี ผิดพลาด ${bad}`]; });
  T('เงินตรงกับตัวอย่างในคู่มือสำนักงบประมาณ (ภาคผนวก ช ตัวอย่างที่ 2)', () => [[1128, 8932000], [1129, 9033500], [1145, 10657500]].every(([k, m]) => Core.money(101500000, Core.adjust(k, 40)) === m) ? [true, 'ค่างาน 1,015,000 บาท K 1.128, 1.129, 1.145 ได้ 89,320 / 90,335 / 106,575 บาท'] : [false, '']);
  T('วันครบ 90 วันตรงกับตัวอย่างในคู่มือสำนักงบประมาณ', () => [Core.addDays('2543-10-20', 90) === '2544-01-18' && Core.addDays('2543-07-31', 90) === '2543-10-29' && Core.addDays('2569-09-30', 90) === Core.MEASURE.deadline, '20 ต.ค. 2543 ครบ 18 ม.ค. 2544 และ 30 ก.ย. 2569 ครบ 29 ธ.ค. 2569']);
  T('ขอบเขตเกณฑ์ 4% และ 2%', () => [Core.adjust(1040, 40) === 0 && Core.adjust(1041, 40) === 1 && Core.adjust(960, 40) === 0 && Core.adjust(959, 40) === -1 && Core.adjust(1020, 20) === 0 && Core.adjust(1021, 20) === 1 && Core.adjust(980, 20) === 0 && Core.adjust(979, 20) === -1, 'K เท่ากับ 1.040, 0.960, 1.020, 0.980 พอดี ไม่ปรับราคา']);
  T('ช่วงวันที่ของมาตรการพิเศษ', () => [!Core.inWindow('2569-02-27') && Core.inWindow('2569-02-28') && Core.inWindow('2569-09-30') && !Core.inWindow('2569-10-01'), '28 ก.พ. และ 30 ก.ย. 2569 อยู่ในช่วง ส่วน 27 ก.พ. และ 1 ต.ค. อยู่นอกช่วง']);
  T('ดัชนีครบทั้ง 13 ตัว ทุกเดือนตั้งแต่ปี 2560', () => { const use = keys.filter(k => k >= '2560'), hole = use.filter(k => DATA.rows[k].length !== 13 || DATA.rows[k].some(v => !(v > 0))); const want = (+LAST.slice(0, 4) - 2560) * 12 + +LAST.slice(5); return [!hole.length && use.length === want, `${use.length} เดือน ถึง ${mLabel(LAST)}`]; });
  $('tests').innerHTML = out.map(([n, ok, d]) => `<li class="${ok ? 'good' : 'bad'}"><b>${ok ? 'ผ่าน' : 'ไม่ผ่าน ห้ามใช้ผลคำนวณ'}: ${n}</b><br>${esc(d)}</li>`).join('');
  return out.every(x => x[1]);
}

/* ---------- ไฟล์งาน ตัวอย่าง และปุ่มต่าง ๆ ---------- */
let saver = framed ? null : { save: ({ filename, data }) => { const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); } };
$('saveJob').hidden = !saver; $('print').hidden = framed;
if (framed && window.claude?.use) window.claude.use('downloads').then(d => { saver = d; $('saveJob').hidden = !d; }).catch(() => {});
$('saveJob').onclick = async () => { try { await saver.save({ filename: `ค่าK-${(S.contract.no || S.contract.name || 'งาน').replace(/[\\/:*?"<>|]/g, '-').slice(0, 60)}.json`, data: new Blob([JSON.stringify(S)], { type: 'application/json' }) }); } catch {} };
$('openJob').onclick = () => $('jobFile').click();
$('jobFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const j = JSON.parse(await f.text()); if (!j?.contract || !Array.isArray(j.rows)) throw 0; S = sane(j); drawAll(); } catch { $('fileMsg').textContent = 'เปิดไฟล์งานไม่ได้ ไฟล์นี้ไม่ใช่ไฟล์งานค่า K'; $('fileMsg').scrollIntoView({ block: 'center' }); } };

let armed = 0;
const twice = (btn, fn) => { const label = btn.textContent; btn.onclick = () => { if (btn.dataset.sure) { delete btn.dataset.sure; btn.textContent = label; clearTimeout(armed); fn(); } else { btn.dataset.sure = 1; btn.textContent = 'กดอีกครั้งเพื่อยืนยัน'; armed = setTimeout(() => { delete btn.dataset.sure; btn.textContent = label; }, 4000); } }; };
twice($('reset'), () => { S = blank(); $('importer').hidden = true; $('fileMsg').textContent = ''; drawAll(); });
twice($('clearRows'), () => { S.rows = []; S.confirmed = false; drawRows(); changed(); });
twice($('reclass'), () => { S.rows.forEach(r => Object.assign(r, classify(r.name, r.section, S.contract.type))); S.confirmed = false; drawRows(); changed(); });
function loadDemo() {
  S = blank(); S.demo = true;
  Object.assign(S.contract, { name: 'ก่อสร้างถนนคอนกรีตเสริมเหล็กและเสริมผิวแอสฟัลต์คอนกรีต (ตัวอย่างสมมติ)', no: 'ตัวอย่าง/2568', by: 'ห้างหุ้นส่วนจำกัด ตัวอย่าง', amt: '4,000,000.00', type: 'road', adj: 'yes', signD: '2568-05-15', openM: '2568-04', endD: '2569-12-15', claim: 'notyet' });
  S.inst = [{ id: id(), date: '2569-08-20', late: false, final: false }, { id: id(), date: '2569-11-10', late: false, final: true }];
  [['งานเกรดปรับเกลี่ยและบดอัดชั้นทางเดิม', 180000], ['งานรองพื้นทางลูกรังบดอัดแน่น', 420000], ['ผิวทางคอนกรีตเสริมเหล็ก หนา 0.15 ม.', 1450000], ['งาน Prime Coat', 90000, 1], ['ผิวทางแอสฟัลต์คอนกรีต หนา 0.05 ม.', 1560000, 1], ['งานตีเส้นจราจรเทอร์โมพลาสติก', 120000, 1], ['ป้ายจราจรและป้ายโครงการ', 60000, 1], ['งานขอบคันหิน', 120000, 1]]
    .forEach(([n, a, i]) => { addRow(n, a * 100); if (i) S.rows.at(-1).inst = S.inst[1].id; });
  drawAll();
}
$('demo').onclick = () => { if (!S.demo && S.rows.length && !$('demo').dataset.sure) { $('demo').dataset.sure = 1; $('demo').textContent = 'ข้อมูลเดิมจะหาย กดอีกครั้งเพื่อยืนยัน'; setTimeout(() => { delete $('demo').dataset.sure; $('demo').textContent = 'ลองดูตัวอย่าง'; }, 4000); return; } delete $('demo').dataset.sure; $('demo').textContent = 'ลองดูตัวอย่าง'; loadDemo(); };

$('cType').innerHTML = Object.entries(TYPES).map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
for (const [el, k] of Object.entries(TEXT)) $(el).oninput = e => { S.contract[k] = e.target.value; if (k === 'amt') drawSums(); changed(); };
$('cAmt').onblur = e => { const v = Imp.satang(e.target.value); if (v) { S.contract.amt = e.target.value = baht(v); store(); } };
$('cType').onchange = e => { S.contract.type = e.target.value; changed(); };
for (const n of ['adj', 'claim']) $(n).onchange = e => { S.contract[n] = e.target.value; changed(); };
$('addInst').onclick = () => { S.inst.push({ id: id(), date: '', late: false, final: false }); drawInst(); drawRows(); changed(); };
$('addRow').onclick = () => { S.rows.push({ id: id(), name: '', section: '', amt: 0, inst: S.inst[0].id, cls: 'ask', f: '', why: 'พิมพ์ชื่อรายการแล้วระบบจะเสนอสูตรให้', src: '', fresh: true }); S.confirmed = false; drawRows(); changed(); [...document.querySelectorAll('.rows textarea')].at(-1).focus(); };
$('pick').onclick = () => $('file').click();
$('file').onchange = e => { readFile(e.target.files[0]); e.target.value = ''; };
const drop = $('drop');
for (const t of ['dragenter', 'dragover']) drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add('over'); });
for (const t of ['dragleave', 'drop']) drop.addEventListener(t, e => { e.preventDefault(); drop.classList.remove('over'); });
drop.addEventListener('drop', e => readFile(e.dataTransfer.files[0]));
$('pasteOpen').onclick = () => { $('pasteBox').hidden = !$('pasteBox').hidden; if (!$('pasteBox').hidden) $('pasteText').focus(); };
$('pasteGo').onclick = () => { const t = $('pasteText').value; if (!t.trim()) return; try { openSheets([{ name: 'ตารางที่วาง', grid: Imp.fromText(t) }]); $('fileMsg').textContent = 'อ่านตารางแล้ว ตรวจตัวอย่างด้านล่างก่อนนำเข้า'; } catch (e) { $('fileMsg').textContent = e.message; } };
$('print').onclick = () => { $('report').innerHTML = reportHtml(); window.print(); };
$('copyReport').onclick = async () => {
  const html = reportHtml(), tmp = document.createElement('div'); tmp.innerHTML = html;
  try { await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([tmp.textContent], { type: 'text/plain' }) })]); $('copyMsg').textContent = 'คัดลอกแล้ว เปิด Word แล้วกด Ctrl+V'; }
  catch {
    // เบราว์เซอร์ที่ไม่ให้เขียนคลิปบอร์ดแบบใหม่: เลือกข้อความแล้วใช้คำสั่งคัดลอกเดิม
    tmp.style.cssText = 'position:fixed;left:-9999px;background:#fff'; document.body.append(tmp); getSelection().selectAllChildren(tmp);
    $('copyMsg').textContent = document.execCommand('copy') ? 'คัดลอกแล้ว เปิด Word แล้วกด Ctrl+V' : 'เบราว์เซอร์ไม่อนุญาตให้คัดลอก'; getSelection().removeAllRanges(); tmp.remove();
  }
};

function changed() { drawConditions(); instHints(); if (testsOk) drawResult(); store(); }
function drawAll() { drawContract(); drawInst(); drawRows(); changed(); }
function route() {
  const views = ['calc', 'learn', 'index', 'check'], v = views.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'calc';
  document.querySelectorAll('[data-view]').forEach(e => e.hidden = e.dataset.view !== v);
  document.querySelectorAll('.tabs a').forEach(a => a.hash === '#' + v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $('measure').hidden = v !== 'calc';
}
addEventListener('hashchange', () => { route(); scrollTo(0, 0); });

let testsOk = true;
drawMeasure(); drawLearn(); drawIndex();
testsOk = selfTest();
if (!testsOk) $('result').innerHTML = '<p class="notice bad">โปรแกรมตรวจตัวเองไม่ผ่าน จึงไม่แสดงผลคำนวณ เปิดหน้า "ตรวจความถูกต้อง" เพื่อดูรายละเอียด</p>';
drawAll(); route();
}
