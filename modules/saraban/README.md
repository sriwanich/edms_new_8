# ระบบสารบรรณอิเล็กทรอนิกส์ (saraban v3.6.0)

รับ-ส่งหนังสือราชการ คำสั่ง/ประกาศ หนังสือเวียน บันทึกภายใน แนบไฟล์หลายรายการ ชั้นความลับ กฎรันเลขหนังสืออัตโนมัติ แฟ้มดิจิทัล ผูกสิทธิ์ RBAC และใช้การเข้าสู่ระบบรวมศูนย์ผ่าน EDMS Core (SSO)

## โครงสร้างแพ็กเกจ (.zip) แบบ Self-Contained
- `module.manifest.json` — ข้อมูลโมดูล เส้นทาง สิทธิ์การใช้งาน (RBAC 14 รายการ) และสเปกฐานข้อมูล
- `index.mjs` — Express Router และหน้าจอโมดูลทั้งหมด (`/edms`, `/m_edms`, `/saraban-system`, `/saraban/api/*`)
- `db.mjs` — ชั้นเชื่อมต่อฐานข้อมูล MySQL + Local JSON (`db_store.json`) และ Hooks สำหรับ Export/Restore/Purge
- `views/edms.ejs` — เทมเพลตหน้าจอระบบสารบรรณ
- `database/schema.sql` — คำสั่ง MySQL CREATE TABLE IF NOT EXISTS สำหรับตารางสารบรรณ
- `database/seed.sql` — ข้อมูลทั้งหมดในรูปแบบ SQL INSERT IGNORE
- `database/drop.sql` — คำสั่งลบตารางของโมดูลเมื่อถอดออก
- `database/data.json` — ฐานข้อมูล JSON Snapshot สำหรับกู้คืนอัตโนมัติ
- `uploads/attachments/saraban/` — ไฟล์แนบเอกสาร
- `public/index.html` — หน้าสรุปและปุ่มเข้าใช้งานโมดูล

## วิธีติดตั้งกลับเข้าสู่ระบบ
1. เข้าสู่หน้า `/modules` (จัดการโมดูล) ในฐานะผู้ดูแลระบบ (Admin)
2. อัปโหลดไฟล์ `edms-module-saraban.zip` หรือกดปุ่มติดตั้งจากคลังแพ็กเกจ
3. ระบบจะติดตั้งโค้ด ฐานข้อมูล ไฟล์แนบ และลงทะเบียนสิทธิ์ RBAC 14 รายการเข้าหน้า `/permissions` อัตโนมัติ
