# คู่มือการติดตั้งและตั้งค่า — Graphic Studio Pro v2.0.0

## 1. การติดตั้งผ่านหน้าจัดการโมดูลของ EDMS Core (แนะนำ)
1. เข้าสู่ระบบ EDMS Core ด้วยสิทธิ์ **Admin** แล้วเปิดเมนู **`/modules`** (จัดการโมดูล)
2. กด **"อัปโหลดแพ็กเกจโมดูล (.zip)"** แล้วเลือกไฟล์ `edms-module-design.zip` หรือ `Graphic-Studio-Pro-v2.0.0.zip`
3. ระบบจะดำเนินการอัตโนมัติในขั้นตอนเดียว:
   - แตกไฟล์โค้ด Backend (`index.mjs`, `db.mjs`, `aiProvider.mjs`, `collabHub.mjs`, `seedTemplates.mjs`) และ Frontend SPA (`/public/app/*`)
   - รัน `database/schema.sql` และ `database/migrations.sql` เพื่อสร้าง/อัปเดตตารางทั้ง 11 ตาราง (รวม `design_brand_kits` และคอลัมน์ `scope`, `review_status`, `review_note`)
   - ลงทะเบียนสิทธิ์การใช้งาน RBAC ทั้ง 6 รายการเข้าสู่หน้า `/permissions`
   - เมาท์เส้นทาง `/design`, `/m_design`, `/design-app/*` และ `/api/design/*`

## 2. การอัปเกรดจาก v1.0.0
- ตารางเดิมจะไม่สูญหาย — ระบบจะเพิ่มคอลัมน์ใหม่อย่างปลอดภัยผ่าน `database/migrations.sql` และ `ALTER TABLE` แบบ idempotent
- เทมเพลตหมวดหมู่เดิมจาก v1.0.0 จะถูกแปลงแสดงผลร่วมกับ 14 หมวดหมู่ใหม่โดยอัตโนมัติ
- หากใช้โหมด JSON Store ไฟล์ข้อมูลอยู่ที่ `modules/design/database/data.json` (ไม่ถูกเขียนทับเมื่อแพ็กเกจใหม่ถูกแตกทับ)

## 3. การตั้งค่า AI Design Assistant (ไม่บังคับ)
- หากต้องการเปิดใช้งานฟีเจอร์ AI (สร้างเลย์เอาต์, แนะนำชุดสี, ร่างข้อความ, Infographic, SVG Vector และวิจารณ์ดีไซน์) ให้กำหนดตัวแปรสภาพแวดล้อมบนเซิร์ฟเวอร์:
  ```env
  GEMINI_API_KEY=your_gemini_api_key_here
  ```
- โหมด **Magic Resize** ทำงานแบบ Deterministic บนเซิร์ฟเวอร์ได้ทันทีแม้ไม่มี `GEMINI_API_KEY`
- ระบบไม่มีการจำลองผลลัพธ์ AI หากไม่พบ Key จะแจ้งสถานะตามจริงในแท็บ AI และคืนค่า HTTP `503` พร้อมคำแนะนำตั้งค่า

## 4. คำสั่ง Build และ Pack สำหรับนักพัฒนา
```bash
# 1. Build Frontend SPA (React + Vite + Fabric.js v7) -> modules/design/public/app
npm run build:design

# 2. สร้างไฟล์ ZIP แพ็กเกจและอัปเดต data/edms_modules.json
npm run package:design
```
ผลลัพธ์จะได้ไฟล์แพ็กเกจมาตรฐาน 2 จุดที่พร้อมนำไปแจกจ่ายหรืออัปโหลดทันที:
- `module-packages/edms-module-design.zip`
- `Graphic-Studio-Pro-v2.0.0.zip`
