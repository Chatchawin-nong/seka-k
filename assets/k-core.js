// ส่วนคำนวณค่า K ล้วน ๆ ไม่ยุ่งกับหน้าจอ
// ใช้เลขจำนวนเต็มทั้งหมด (ดัชนี×10, สัมประสิทธิ์×100, K×1000, เงินเป็นสตางค์) จึงไม่มีเศษคลาดเคลื่อนของทศนิยมคอมพิวเตอร์
// วันที่ทุกตัวเป็นข้อความ พ.ศ. "2569-02-28" เดือนเป็น "2569-02" เทียบก่อนหลังได้ตรง ๆ
window.KCore = (() => {
  // มติ ครม. 19 พ.ค. 2569 · สงป. นร 0719.1/ว 190 (28 พ.ค. 2569) · นร 0719.1/ว 233 (20 ส.ค. 2569)
  const MEASURE = { start: '2569-02-28', end: '2569-09-30', deadline: '2569-12-29' };
  const inWindow = d => !!d && d >= MEASURE.start && d <= MEASURE.end;

  // ผนวก ข หมวด ค ข้อ 3: หารให้เสร็จก่อน ใช้ทศนิยม 3 ตำแหน่งทุกขั้นตอน ไม่ปัดเศษ แล้วจึงคูณสัมประสิทธิ์
  function calcK(formula, baseIndex, sendIndex) {
    const terms = formula.t.map(([code, coef]) => {
      const o = baseIndex[code], t = sendIndex[code];
      if (!o || !t) throw new Error('ไม่มีดัชนี ' + code);
      const q = Math.floor(t * 1000 / o);
      const p = Math.floor(coef * q / 100);
      return { code, coef, o, t, q, p };
    });
    const k = formula.c * 10 + terms.reduce((s, x) => s + x.p, 0);
    return { formula, terms, k, proof: prove(formula, terms, k) };
  }

  // ตรวจย้อนด้วยวิธีที่ไม่ใช้การหาร: ผลที่ตัดแล้วต้องอยู่ในช่วงที่ถูกเพียงช่วงเดียว
  function prove(formula, terms, k) {
    const weights = formula.c + terms.reduce((s, x) => s + x.coef, 0);
    const steps = terms.every(x => x.q * x.o <= x.t * 1000 && x.t * 1000 < (x.q + 1) * x.o
      && x.p * 100 <= x.coef * x.q && x.coef * x.q < (x.p + 1) * 100);
    // ค่าก่อนตัดหลังคูณ (หน่วย 1/100000) ต้องมากกว่าหรือเท่ากับ K และต่างไม่ถึง 0.001 ต่อพจน์
    const uncut = formula.c * 1000 + terms.reduce((s, x) => s + x.coef * x.q, 0);
    const gap = uncut - k * 100;
    return { ok: weights === 100 && steps && gap >= 0 && gap < 100 * terms.length, uncut, gap };
  }

  // หักเกณฑ์: band 40 = ±4% (ปกติ), 20 = ±2% (มาตรการ) · ผลบวก = จ่ายเพิ่ม ผลลบ = เรียกคืน
  const adjust = (k, band) => k > 1000 + band ? k - 1000 - band : k < 1000 - band ? k - 1000 + band : 0;

  // สตางค์ × ส่วนต่าง ÷ 1000 ปัดครึ่งขึ้นที่สตางค์
  function money(satang, adj) {
    const x = BigInt(satang) * BigInt(adj), a = x < 0n ? -x : x, r = (a * 2n + 1000n) / 2000n;
    return Number(x < 0n ? -r : r);
  }

  function addDays(d, n) {
    const [y, m, day] = d.split('-').map(Number), x = new Date(Date.UTC(y - 543, m - 1, day + n));
    return `${x.getUTCFullYear() + 543}-${String(x.getUTCMonth() + 1).padStart(2, '0')}-${String(x.getUTCDate()).padStart(2, '0')}`;
  }
  function today() {
    const x = new Date();
    return `${x.getFullYear() + 543}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  }
  const validDate = d => /^\d{4}-\d\d-\d\d$/.test(d) && addDays(d, 0) === d;

  // คิดทั้งสัญญา 1 แบบ · measure = true ใช้มาตรการปี 2569, false = ตามเงื่อนไขสัญญาเดิม
  function compute({ contract, inst, rows }, measure, indexOf, formulas) {
    const useApproval = measure && inWindow(contract.signD);
    const base = useApproval ? contract.apprM : contract.openM;
    const out = inst.map((it, n) => {
      const mine = rows.filter(r => r.inst === it.id);
      const r = { it, no: n + 1, base, useApproval, errs: [], groups: [], total: 0,
        send: it.date ? it.date.slice(0, 7) : '', band: measure && inWindow(it.date) ? 20 : 40,
        inAmt: 0, outAmt: 0, askAmt: 0 };
      for (const x of mine) r[x.cls === 'in' ? 'inAmt' : x.cls === 'out' ? 'outAmt' : 'askAmt'] += x.amt;
      if (!base) r.errs.push(useApproval ? 'ยังไม่ได้เลือกเดือนที่เห็นชอบราคากลาง (ขั้นที่ 1)' : 'ยังไม่ได้เลือกเดือนที่เปิดซอง/เสนอราคา (ขั้นที่ 1)');
      if (!it.date) r.errs.push('ยังไม่ได้เลือกวันส่งมอบงาน (ขั้นที่ 2)');
      if (base && it.date && r.send < base) r.errs.push('วันส่งมอบงานอยู่ก่อนเดือนฐาน กรุณาตรวจวันที่');
      const late = it.late && contract.endD && it.date > contract.endD;
      r.endM = late ? contract.endD.slice(0, 7) : '';
      if (it.late && !contract.endD) r.errs.push('ติ๊กว่าส่งช้า แต่ยังไม่ได้ใส่วันสิ้นสุดสัญญา (ขั้นที่ 1)');
      for (const m of new Set([base, r.send, r.endM])) if (m && !indexOf(m)) r.errs.push(`กระทรวงพาณิชย์ยังไม่ประกาศดัชนีเดือน ${m} หรือยังไม่มีในระบบ ให้รอดัชนี ห้ามใช้เดือนใกล้เคียง`);
      if (r.errs.length) return r;

      const byFormula = new Map();
      for (const x of mine) if (x.cls === 'in') byFormula.set(x.f, (byFormula.get(x.f) || 0) + x.amt);
      for (const f of formulas) {
        if (!byFormula.has(f.id)) continue;
        const amt = byFormula.get(f.id);
        try {
          const actual = calcK(f, indexOf(base), indexOf(r.send));
          let use = actual, other = null;
          if (r.endM) {                       // ผนวก ข หมวด ค ข้อ 5: ใช้ค่า K ที่น้อยกว่า
            const atEnd = calcK(f, indexOf(base), indexOf(r.endM));
            [use, other] = atEnd.k < actual.k ? [atEnd, actual] : [actual, atEnd];
          }
          if (!use.proof.ok || (other && !other.proof.ok)) throw new Error('สมการตรวจไม่ผ่าน');
          const adj = adjust(use.k, r.band), g = { f, amt, use, other, usedEnd: !!other && use !== actual, adj, money: money(amt, adj) };
          if (other && adj < 0) { g.altAdj = adjust(other.k, r.band); g.altMoney = money(amt, g.altAdj); }
          r.groups.push(g);
        } catch (e) { r.errs.push(`สูตร ${f.id}: ${e.message}`); }
      }
      r.total = r.groups.reduce((s, g) => s + g.money, 0);
      return r;
    });
    return { measure, inst: out, total: out.reduce((s, r) => s + r.total, 0), ready: out.every(r => !r.errs.length) };
  }

  return { MEASURE, inWindow, calcK, adjust, money, addDays, today, validDate, compute };
})();
