# เว็บคำนวณค่า K เทศบาลตำบลเซกา

เว็บหน้าเดียว ไม่มีเซิร์ฟเวอร์ ไม่มีรหัสผ่าน ข้อมูลที่กรอกและไฟล์ BOQ อยู่ในเครื่องผู้ใช้เท่านั้น

| ไฟล์ | หน้าที่ |
|---|---|
| `index.html`, `assets/style.css`, `assets/app.js` | หน้าจอ บทเรียน ใบคำนวณ |
| `assets/k-core.js` | การคำนวณ (จำนวนเต็มล้วน) และวันที่ของมาตรการปี 2569 |
| `assets/rules.js` | สูตร 35 ข้อ และกฎจำแนกรายการ |
| `assets/import.js` | อ่าน Excel, Word, PDF, CSV |
| `data/k-index.js` | ดัชนีจากกระทรวงพาณิชย์ เก็บเป็นค่า x10 |
| `scripts/fetch-index.ps1` | ดึงดัชนีใหม่ |

## ปรับปรุงดัชนีทุกเดือน

```powershell
powershell -ExecutionPolicy Bypass -File scripts/fetch-index.ps1 -RecentMonths 6
```

ไม่ใส่ `-RecentMonths` คือดึงใหม่ทั้งหมด ใช้เมื่อสงสัยว่ากระทรวงพาณิชย์แก้ดัชนีย้อนหลัง
จากนั้นเผยแพร่เว็บใหม่ หรือถ้าใช้ GitHub Pages ไฟล์ `.github/workflows/update.yml` จะดึงและเผยแพร่ให้ทุกวัน

## เปิดดูในเครื่อง

```powershell
powershell -ExecutionPolicy Bypass -File scripts/serve.ps1 -Port 8791
```

## เมื่อหลักเกณฑ์เปลี่ยน

- วันที่ของมาตรการพิเศษ: `MEASURE` ใน `assets/k-core.js` และข้อความใน `index.html`, `assets/app.js`
- สูตรหรือกฎจำแนก: `assets/rules.js`
- เปิดหน้า "ตรวจความถูกต้อง" ทุกครั้งหลังแก้ ต้องผ่านทุกข้อ

ที่มา: คู่มือค่า K สำนักงบประมาณ (ก.พ. 2555), ว 124/2562, ว 190/2569, ว 233/2569, ดัชนี สนค. กระทรวงพาณิชย์
แนวทางศึกษาเพิ่มเติมจากโยธาไทย (yotathai.com)
