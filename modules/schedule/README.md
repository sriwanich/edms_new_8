# โมดูลระบบปฏิทินและนัดหมายงาน (Schedule & Executive Calendar) — v3.2.0

โมดูลแบบ Self-contained สำหรับระบบปฏิทินและนัดหมายงานผู้บริหาร รวม View templates, public routes (`/schedule`, `/m_schedule`, `/calendar`, `/cards`, `/shows`, `/report`), APIs (`/api/events/:id`, `/api/leaves`, `/api/check-conflict`, `/api/calendar-feed.ics`, `/api/export-events`, `/api/export-csv`, `/api/compact-*`), ระบบจัดการวาระงาน/ถังขยะ/สถานะปฏิบัติราชการ/ชุดเวรพิธีการ/ข้อมูลพื้นฐาน, **หน้าตั้งค่ารวมศูนย์แบบแบ่งหมวดหมู่ (`/schedule-settings`, `/m_schedule_settings`)**, ข้อมูลวันหยุดราชการ, การตั้งค่า Google Calendar & LINE OA/Bot (24h Scheduler, Auto-Reply, Flex Studio), และ Permission definition ไว้ในแพ็กเกจเดียว

## รูปแบบสิทธิ์การเข้าถึง (Authentication & Public Views)
- หน้า `/schedule` (`/desktop`, `/index_desktop.php`) และ `/m_schedule` (`/index_mobile.php`) เปิดเป็น **Public** ให้บุคคลทั่วไปเข้าชมได้โดยไม่ต้อง Login (หรือควบคุมสิทธิ์เมื่อ Login แล้วผ่าน `page_home`)
- หน้า `/calendar`, `/cards`, `/shows` รองรับการเปิดเป็น Public และคัดกรองข้อมูลภายในตามสิทธิ์ `view_private_live_board`
- หน้าบริหารจัดการ (`/dashboard`, `/manage`, `/addEvent`, `/editEvent`, `/trash`, `/duty-status`, `/ceremonial-teams`, `/chairman`, `/dress`, `/categories`) ใช้การยืนยันตัวตนและ RBAC ร่วมกับ EDMS Core
- หน้าตั้งค่ารวมศูนย์ `/schedule-settings` (และ `/m_schedule_settings`) จำกัดสิทธิ์ `schedule_manage_settings` หรือ `manage_integrations` และแบ่งออกเป็น 5 แท็บ:
  1. **ทั่วไป & รายงาน**: ค่าเริ่มต้นรายงาน, ชื่อผู้บริหาร, ตรวจชนเวลา, iCal Feed (.ics), เขตเวลา
  2. **Google Calendar**: Calendar ID, อีเมลผู้เข้าร่วมถาวร, Real-time Sync, ทดสอบ/ซิงค์ทั้งหมด/กู้คืนวาระที่หายไป (Credentials และ Google OAuth 1-Click อยู่ที่ EDMS Core)
  3. **LINE OA & Bot**: แบ่ง 4 แท็บย่อย (แจ้งเตือน & คิว 24 ชม., บอทตอบกลับอัตโนมัติ + จำลองคำตอบ, Flex Template Studio, ประวัติ & Webhook Targets)
  4. **วันหยุดราชการ**: ค้นหา/กรองปี เพิ่ม แก้ไข ลบ และนำเข้าวันหยุดตั้งต้นปี 2569–2570 จาก `data/holidays/`
  5. **ข้อมูลพื้นฐาน**: สรุปจำนวนและทางลัดจัดการประเภทภารกิจ ประธาน การแต่งกาย ชุดเวรพิธีการ สถานะปฏิบัติราชการ และถังขยะ
- `POST /api/line/webhook` ตรวจสอบลายเซ็น HMAC (`x-line-signature`) ทุกครั้ง

## โครงสร้างภายในโมดูล
- `module.manifest.json`: เมทาดาทาโมดูล v3.2.0 + 30 สิทธิ์ RBAC + ตารางฐานข้อมูล (รวม `schedule_settings`)
- `index.mjs`: ตัวเชื่อม Express Router, Root Router และ Database Hooks
- `db.mjs`: จัดการ schema, snapshot, restore และ purge ข้อมูลปฏิทิน/นัดหมายงาน
- `helpers.mjs`: ยูทิลิตีแปลงเวลา วันที่ ปฏิทิน ไฟล์แนบ และ helper สำหรับ `schedule_settings`
- `routes/publicRoutes.mjs`: หน้าสาธารณะและหน้ารายงานราชการ (`/schedule`, `/m_schedule`, `/report`, `/calendar`, `/cards`, `/shows`)
- `routes/apiRoutes.mjs`: APIs ปฏิทิน นัดหมาย เวอร์ชันย่อ และการส่งออก
- `routes/adminRoutes.mjs`: หน้าจัดการวาระงาน แดชบอร์ด สถานะปฏิบัติราชการ และข้อมูลพื้นฐาน
- `routes/settingsRoutes.mjs`: หน้าตั้งค่ารวมศูนย์ (`/schedule-settings`, `/m_schedule_settings`) และ API ทั้งหมดสำหรับทั่วไป, Google Calendar, LINE OA/Bot และวันหยุดราชการ
- `data/holidays/`: ไฟล์ข้อมูลวันหยุดราชการตั้งต้น (`thai_holidays_2026.json`, `thai_holidays_2027.json`)
- `views/`: เทมเพลต EJS ทั้งหมด 21 หน้า (รวม `schedule_settings.ejs`)
- `database/`: `schema.sql`, `migrations.sql`, `seed.sql`, `drop.sql` และ `data.json`

