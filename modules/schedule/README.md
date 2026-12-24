# โมดูลระบบปฏิทินและนัดหมายงาน (Schedule & Executive Calendar)

โมดูลแบบ Self-contained สำหรับระบบปฏิทินและนัดหมายงานผู้บริหาร รวม View templates, public routes (`/schedule`, `/m_schedule`, `/calendar`, `/cards`, `/shows`, `/report`), APIs (`/api/events/:id`, `/api/leaves`, `/api/check-conflict`, `/api/calendar-feed.ics`, `/api/export-events`, `/api/export-csv`, `/api/compact-*`), ระบบจัดการวาระงาน/ถังขยะ/สถานะปฏิบัติราชการ/ชุดเวรพิธีการ/ข้อมูลพื้นฐาน, และ Permission definition ไว้ในแพ็กเกจเดียว

## รูปแบบสิทธิ์การเข้าถึง (Authentication & Public Views)
- หน้า `/schedule` (`/desktop`, `/index_desktop.php`) และ `/m_schedule` (`/index_mobile.php`) เปิดเป็น **Public** ให้บุคคลทั่วไปเข้าชมได้โดยไม่ต้อง Login (หรือควบคุมสิทธิ์เมื่อ Login แล้วผ่าน `page_home`)
- หน้า `/calendar`, `/cards`, `/shows` รองรับการเปิดเป็น Public และคัดกรองข้อมูลภายในตามสิทธิ์ `view_private_live_board`
- หน้าบริหารจัดการ (`/dashboard`, `/manage`, `/addEvent`, `/editEvent`, `/trash`, `/duty-status`, `/ceremonial-teams`, `/chairman`, `/dress`, `/categories`) ใช้การยืนยันตัวตนและ RBAC ร่วมกับ EDMS Core

## โครงสร้างภายในโมดูล
- `module.manifest.json`: เมทาดาทาโมดูล + 29 สิทธิ์ RBAC + ตารางฐานข้อมูล 17 ตาราง
- `index.mjs`: ตัวเชื่อม Express Router, Root Router และ Database Hooks
- `db.mjs`: จัดการ schema, snapshot, restore และ purge ข้อมูลปฏิทิน/นัดหมายงาน
- `helpers.mjs`: ยูทิลิตีแปลงเวลา วันที่ ปฏิทิน และไฟล์แนบ
- `routes/publicRoutes.mjs`: หน้าสาธารณะและหน้ารายงานราชการ (`/schedule`, `/m_schedule`, `/report`, `/calendar`, `/cards`, `/shows`)
- `routes/apiRoutes.mjs`: APIs ปฏิทิน นัดหมาย เวอร์ชันย่อ และการส่งออก
- `routes/adminRoutes.mjs`: หน้าจัดการวาระงาน แดชบอร์ด สถานะปฏิบัติราชการ และข้อมูลพื้นฐาน
- `views/`: เทมเพลต EJS ทั้งหมด 20 หน้าของระบบปฏิทินและนัดหมายงาน
- `database/`: `schema.sql`, `seed.sql`, `drop.sql` และ `data.json`
