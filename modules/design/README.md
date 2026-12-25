# ระบบออกแบบกราฟิกและสื่อประชาสัมพันธ์ (Graphic Studio Pro v2.0.0)

โมดูลออกแบบกราฟิกออนไลน์ระดับมืออาชีพสำหรับ **EDMS Core** (Canva-class Editor) พัฒนาต่อยอดบนสถาปัตยกรรมเดิมของระบบ (React + Vite + Zustand + Fabric.js v7 + Express `.mjs` + MySQL/JSON + Real-time WebSocket) โดยไม่รบกวนหรือทำซ้ำระบบหลัก

## ความสามารถหลัก (Pro v2.0.0)

### 1. Professional Design Editor
- **Infinite Pan Canvas**: เลื่อนแคนวาสอิสระ (`Space + Drag`, เครื่องมือ Hand `H`, `Ctrl + Wheel` ซูมตามเคอร์เซอร์)
- **Visual Rulers & Draggable Guides**: ไม้บรรทัดแกน X/Y (`px`, `mm`, `cm`, `in`) ลากเส้นไกด์จากไม้บรรทัด ลากปรับตำแหน่งหรือลบทิ้งได้
- **Smart Snapping**: ดูดติดกริด (Snap to Grid), ดูดติดกึ่งกลางแคนวาส, เส้นไกด์แมนนวล และ Smart Alignment ระหว่างขอบ/จุดกึ่งกลางวัตถุข้างเคียง
- **การจัดการวัตถุและหน้า**: Multi-select, Group/Ungroup, Lock/Unlock, Align/Distribute, Blend Modes 9 โหมด, Opacity, Context Menu, Floating Quick-Action Bar, คัดลอกวัตถุข้ามหน้า (Cross-page Clipboard & Copy to Page), Undo/Redo สูงสุด 50 ขั้น และ Multi-page Management

### 2. Design Elements & Live Data Objects
- **Shapes, Lines & Connectors**: รูปทรงเรขาคณิต เส้นตรง เส้นประ ลูกศร 1-2 หัว และเส้นเชื่อม (Elbow / Curved Connectors)
- **Custom SVG & Palette Recolor**: นำเข้า SVG จากไฟล์หรือวางโค้ดลงบนแคนวาสพร้อมแก้ไขสีรายจุดในพาเลต SVG
- **Live Editable Objects**:
  - **QR Code Generator (`qrcode`)**: แก้ข้อความ/URL สีพื้น สีโมดูล และ Error Correction Level แล้วสร้าง QR จริงบนแคนวาสทันที
  - **Charts & KPIs**: Bar, Line, Pie, Donut และ KPI Card แก้ชื่อ ป้ายกำกับ ค่าตัวเลข และสีชุดข้อมูลได้สด
  - **Data Tables**: เพิ่ม/ลบแถว-คอลัมน์ แก้ข้อความหัวตาราง/ข้อมูลและสีพื้น-เส้นขอบได้ทันที
  - **Frames & Photo Grids**: กรอบภาพและ Photo Grid 2/3/4/6 ช่อง รองรับการใส่ภาพลงเฉพาะช่องแบบ ClipPath

### 3. Advanced Thai/English Typography
- รองรับสระบน-ล่างและวรรณยุกต์ภาษาไทยอย่างสมบูรณ์ (`splitByGrapheme: false`)
- ฟอนต์ไทย/อังกฤษมาตรฐาน 13 แบบ (รวม `Anuphan`, `Sarabun`, `TH Sarabun New`, `Prompt`, `Kanit`, `Chakra Petch`) + อัปโหลดฟอนต์เพิ่มเติม (`.ttf`, `.otf`, `.woff2`)
- **Text Effects 7 แบบ**, สีเดี่ยว/Gradient Text Fill, Outline/Stroke, Shadow, Background, Line Height, Letter Spacing และ **Curved Text on Path**

### 4. Photo Editing Studio
- อัปโหลดและลากวางภาพจากเครื่อง, Crop/Resize/Rotate/Flip, เปลี่ยนภาพในกรอบ, เปลี่ยนภาพพื้นหลังแคนวาส
- **Filters ครบชุด**: Brightness, Contrast, Saturation, Blur, **Sharpen (Convolute)**, **Duotone (ColorMatrix)** และ Presets 5 สไตล์
- **Mask & Focal Point**: Mask รูปวงกลม มุมโค้ง ข้าวหลามตัด หกเหลี่ยม และดาว 5 แฉก พร้อมปรับ **Focal Point X/Y** และ **Zoom ภายใน Mask**
- **Background Removal**: ลบพื้นหลังจริงด้วยไลบรารี `Sharp` บนฝั่ง Server

### 5. Template Library (14 หมวดหมู่ + Personal / Organization Scopes)
- รองรับครบ 14 หมวดหมู่มาตรฐาน: `Facebook Post`, `Facebook Cover`, `Facebook Story`, `Instagram Post`, `Instagram Story`, `YouTube Thumbnail`, `Presentation`, `Poster`, `Infographic`, `Brochure`, `Certificate`, `Business Card`, `Invitation`, `Document`
- พร้อมเทมเพลตตั้งต้น 15 รายการ แยกสิทธิ์ **เทมเพลตส่วนตัว (`personal`)** และ **เทมเพลตองค์กร (`organization`)**

### 6. Brand Kit & AI Assistant
- **Brand Kit (`design_brand_kits`)**: จัดการสีประจำองค์กร จานสี ฟอนต์ประจำแบรนด์ โลโก้ สื่อประจำแบรนด์ และ **Reusable Components** แยก Personal/Organization
- **AI Assistant (`aiProvider.mjs`)**: ขับเคลื่อนด้วย `@google/genai` (`gemini-helium`) ในโหมด Layout, Palette, Copywriting, Infographic, SVG Vector Background และ Design Critique + **Magic Resize** ปรับขนาดและจัดองค์ประกอบสัดส่วนอัตโนมัติ (ไม่มีการจำลองผลลัพธ์หากยังไม่ตั้งค่า `GEMINI_API_KEY`; รายงานสถานะจริงผ่าน `GET /api/design/ai/status`)

### 7. Import / Export / Collaboration / Review Workflow
- **Import**: PNG/JPG/WEBP, SVG (แก้ไขได้), PDF (`pdfjs-dist` เลือกหน้าที่ต้องการนำเข้า), และโปรเจกต์ `.edmsdesign.json`
- **Export**: PNG, JPG, WEBP, SVG, PDF (A4/A3/Letter/Custom), Print-Ready PDF (Bleed 3mm + Crop Marks), Transparent PNG, เฉพาะวัตถุที่เลือก (Selection Only), ZIP หลายหน้า และไฟล์สำรอง `.edmsdesign.json`
- **Review & Governance**: สถานะตรวจงาน (`draft`, `in_review`, `approved`, `changes_requested`), Real-time Presence/Cursors/Patches, Optimistic Concurrency (`409 Conflict` Modal) และประวัติเวอร์ชัน

## โครงสร้างตารางฐานข้อมูล (`database/schema.sql`)
- `design_workspaces`, `design_folders`, `design_projects`, `design_document_permissions`, `design_document_invitations`, `design_document_comments`, `design_document_activity_logs`, `design_versions`, `design_templates`, `design_assets`, `design_brand_kits`

ดูรายละเอียดการติดตั้งและรายการเปลี่ยนแปลงเพิ่มเติมได้ที่ `INSTALLATION.md` และ `CHANGELOG.md`
