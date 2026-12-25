# บันทึกการเปลี่ยนแปลง — Graphic Studio (`design`)

## [2.0.0] - 2026-12-25
### เพิ่มใหม่ (Added)
- **Professional Canvas & Navigation**:
  - Infinite Pan (`Space + Drag`, เครื่องมือ Hand `H`, `Ctrl + Wheel` ซูมเข้าหาตำแหน่งเมาส์)
  - Visual X/Y Rulers (`px`, `mm`, `cm`, `in`) พร้อมลากเส้นไกด์ (Manual Guides) ปรับตำแหน่งและลบได้
  - Smart Object-to-Object Alignment Snapping, Guide Snapping และ Toggle Snap/Grid
  - Right-click Context Menu และ Floating Selection Quick-Action Bar
  - Cross-page Object Clipboard (Copy/Paste วัตถุข้ามหน้า) และคำสั่ง Copy Selection to Page
  - Blend Modes 9 โหมด (`globalCompositeOperation`)
- **Elements & Live Widgets**:
  - Live-editable QR Code Generator (`qrcode`), Charts & KPIs (Bar, Line, Pie, Donut, KPI), และ Data Tables
  - Interactive Multi-slot Photo Grids (2/3/4/6 ช่อง) รองรับอัปโหลด/เปลี่ยนภาพแยกเฉพาะช่อง
  - Custom SVG Paste/File Import และตัวแก้สี SVG Palette รายสี
  - Connectors แบบ Elbow และ Curved พร้อม Patterns (Dots, Grid, Stripes)
- **Typography & Photo Studio**:
  - Text Effects 7 แบบ (Shadow, Lift, Outline, Hollow, Neon, Echo), Curved Text on Path และ Gradient Fill
  - Sharpen (`Convolute`), Duotone (`ColorMatrix`), Star Mask และตัวปรับ Focal Point X/Y + Scale ภายใน Mask
- **Templates, Brand Kit, AI & Workflows**:
  - ขยายคลังเทมเพลตเป็น 14 หมวดหมู่มาตรฐาน + Personal/Organization Scopes พร้อมสร้าง/แก้ไข/ลบเทมเพลตส่วนตัว
  - เพิ่มตาราง `design_brand_kits` และ API `/api/design/brand-kits` พร้อมคลัง Reusable Components
  - AI Assistant โหมดใหม่: Infographic, SVG Background, Design Critique และ **Magic Resize** (`/api/design/ai/magic-resize`) พร้อมรายงานสถานะ API จริง (`GET /api/design/ai/status`)
  - Import Engine (`.edmsdesign.json`, SVG Vector, Multi-page PDF ผ่าน `pdfjs-dist`) และ Export ZIP Multi-page + `.edmsdesign.json`
  - Optimistic Concurrency (`version` check -> HTTP `409 VERSION_CONFLICT`) พร้อมหน้าต่างเลือก Reload/Overwrite ใน Editor
  - Review Workflow (`draft`, `in_review`, `approved`, `changes_requested`) บนทั้ง Editor และ Dashboard
  - อัปเกรด `/design-studio/vite.config.ts` สร้าง SPA bundle ล่าสุดและสคริปต์ `scripts/repackage-design-module.cjs`

## [1.0.0] - 2026-12-24
- เวอร์ชันเริ่มต้น: Dashboard, Multi-page Canvas, Basic Elements, Collaboration, Templates (12 หมวดหมู่), Version History และ Export PNG/JPG/WEBP/SVG/PDF
