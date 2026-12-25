function makeObj(overrides) {
  return {
    originX: 'left',
    originY: 'top',
    angle: 0,
    scaleX: 1,
    scaleY: 1,
    opacity: 1,
    visible: true,
    selectable: true,
    evented: true,
    ...overrides,
  };
}

function makeText(text, opts) {
  return makeObj({
    type: 'Textbox',
    text,
    fontFamily: opts.fontFamily || 'Anuphan',
    fontSize: opts.fontSize || 32,
    fontWeight: opts.fontWeight || 'normal',
    fontStyle: opts.fontStyle || 'normal',
    fill: opts.fill || '#09090b',
    textAlign: opts.textAlign || 'left',
    lineHeight: opts.lineHeight || 1.25,
    charSpacing: opts.charSpacing || 0,
    width: opts.width || 400,
    splitByGrapheme: false,
    ...opts,
  });
}

function makeRect(opts) {
  return makeObj({
    type: 'Rect',
    rx: 0,
    ry: 0,
    strokeWidth: 0,
    ...opts,
  });
}

function makeCircle(opts) {
  return makeObj({
    type: 'Circle',
    strokeWidth: 0,
    ...opts,
  });
}

function makeLine(x1, y1, x2, y2, stroke = '#09090b', strokeWidth = 2) {
  return makeObj({
    type: 'Line',
    x1,
    y1,
    x2,
    y2,
    left: Math.min(x1, x2),
    top: Math.min(y1, y2),
    width: Math.abs(x2 - x1),
    height: Math.abs(y2 - y1),
    stroke,
    strokeWidth,
    fill: null,
  });
}

export const BUILTIN_DESIGN_TEMPLATES = [
  {
    id: 'tpl_infographic_safety',
    name: 'อินโฟกราฟิกมาตรการป้องกันภัย (A4)',
    description: 'เทมเพลตอินโฟกราฟิกแนวตั้งสำหรับสื่อประชาสัมพันธ์ความรู้และขั้นตอนปฏิบัติ 3 ขั้นตอน',
    category: 'Infographics',
    width: 794,
    height: 1123,
    unit: 'px',
    background: '#f8fafc',
    thumbnail: '',
    isBuiltin: true,
    createdBy: 'system',
    pages: [
      {
        id: 'p1',
        name: 'หน้า 1',
        background: '#f8fafc',
        objects: [
          makeRect({ left: 0, top: 0, width: 794, height: 240, fill: '#0f172a', customName: 'แถบส่วนหัว' }),
          makeRect({ left: 48, top: 44, width: 140, height: 6, fill: '#f59e0b', customName: 'เส้นเน้นส่วนหัว' }),
          makeText('แนวทางเตรียมความพร้อม\nรับมือภัยธรรมชาติอย่างปลอดภัย', {
            left: 48, top: 68, width: 698, fontSize: 40, fontWeight: 'bold', fill: '#ffffff', lineHeight: 1.25, customName: 'หัวข้อหลัก',
          }),
          makeText('สำนักงานป้องกันและบรรเทาสาธารณภัย · คู่มือประชาชนฉบับย่อ', {
            left: 48, top: 184, width: 698, fontSize: 18, fill: '#cbd5e1', customName: 'คำบรรยายรอง',
          }),
          // Step 1
          makeRect({ left: 48, top: 288, width: 698, height: 190, rx: 14, ry: 14, fill: '#ffffff', stroke: '#e2e8f0', strokeWidth: 1, customName: 'การ์ดขั้นตอน 1' }),
          makeCircle({ left: 78, top: 342, radius: 40, fill: '#0f172a', customName: 'วงกลมเลข 1' }),
          makeText('01', { left: 78, top: 362, width: 80, fontSize: 32, fontWeight: 'bold', fill: '#ffffff', textAlign: 'center', customName: 'เลข 01' }),
          makeText('ติดตามพยากรณ์อากาศและประกาศเตือนภัย', { left: 190, top: 326, width: 520, fontSize: 24, fontWeight: 'bold', fill: '#0f172a', customName: 'หัวข้อ 1' }),
          makeText('ตรวจสอบข่าวสารจากหน่วยงานราชการและระบบแจ้งเตือนฉุกเฉินอย่างสม่ำเสมอ พร้อมวางแผนเส้นทางอพยพสำรองในชุมชน', {
            left: 190, top: 372, width: 520, fontSize: 17, fill: '#475569', lineHeight: 1.55, customName: 'รายละเอียด 1',
          }),
          // Step 2
          makeRect({ left: 48, top: 506, width: 698, height: 190, rx: 14, ry: 14, fill: '#ffffff', stroke: '#e2e8f0', strokeWidth: 1, customName: 'การ์ดขั้นตอน 2' }),
          makeCircle({ left: 78, top: 560, radius: 40, fill: '#1d4ed8', customName: 'วงกลมเลข 2' }),
          makeText('02', { left: 78, top: 580, width: 80, fontSize: 32, fontWeight: 'bold', fill: '#ffffff', textAlign: 'center', customName: 'เลข 02' }),
          makeText('จัดเตรียมกระเป๋าฉุกเฉินประจำบ้าน', { left: 190, top: 544, width: 520, fontSize: 24, fontWeight: 'bold', fill: '#0f172a', customName: 'หัวข้อ 2' }),
          makeText('เตรียมน้ำดื่ม อาหารแห้ง ยาสามัญ ไฟฉาย แบตเตอรี่สำรอง และสำเนาเอกสารสำคัญไว้ในที่หยิบใช้งานได้ทันที', {
            left: 190, top: 590, width: 520, fontSize: 17, fill: '#475569', lineHeight: 1.55, customName: 'รายละเอียด 2',
          }),
          // Step 3
          makeRect({ left: 48, top: 724, width: 698, height: 190, rx: 14, ry: 14, fill: '#ffffff', stroke: '#e2e8f0', strokeWidth: 1, customName: 'การ์ดขั้นตอน 3' }),
          makeCircle({ left: 78, top: 778, radius: 40, fill: '#d97706', customName: 'วงกลมเลข 3' }),
          makeText('03', { left: 78, top: 798, width: 80, fontSize: 32, fontWeight: 'bold', fill: '#ffffff', textAlign: 'center', customName: 'เลข 03' }),
          makeText('แจ้งเหตุฉุกเฉินตลอด 24 ชั่วโมง', { left: 190, top: 762, width: 520, fontSize: 24, fontWeight: 'bold', fill: '#0f172a', customName: 'หัวข้อ 3' }),
          makeText('หากพบสถานการณ์ฉุกเฉินหรือต้องการความช่วยเหลือ สามารถติดต่อสายด่วนนิรภัย 1784 หรือศูนย์ประสานงานในพื้นที่', {
            left: 190, top: 808, width: 520, fontSize: 17, fill: '#475569', lineHeight: 1.55, customName: 'รายละเอียด 3',
          }),
          // Footer
          makeRect({ left: 48, top: 960, width: 698, height: 112, rx: 14, ry: 14, fill: '#0f172a', customName: 'แถบติดต่อท้าย' }),
          makeText('สายด่วนนิรภัย 1784', { left: 82, top: 988, width: 420, fontSize: 30, fontWeight: 'bold', fill: '#f59e0b', customName: 'เบอร์สายด่วน' }),
          makeText('ให้บริการรับแจ้งเหตุและประสานความช่วยเหลือตลอด 24 ชั่วโมง', { left: 82, top: 1030, width: 600, fontSize: 16, fill: '#e2e8f0', customName: 'ข้อความท้าย' }),
        ],
      },
    ],
  },
  {
    id: 'tpl_poster_event',
    name: 'โปสเตอร์งานประชุมสัมมนา (Minimalist)',
    description: 'โปสเตอร์ประชาสัมพันธ์งานประชุมหรืออบรม สไตล์โมเดิร์นคมชัด พร้อมพื้นที่รูปภาพและรายละเอียดเวลา',
    category: 'Posters',
    width: 794,
    height: 1123,
    unit: 'px',
    background: '#111827',
    thumbnail: '',
    isBuiltin: true,
    createdBy: 'system',
    pages: [
      {
        id: 'p1',
        name: 'หน้า 1',
        background: '#111827',
        objects: [
          makeRect({ left: 56, top: 64, width: 682, height: 995, fill: 'transparent', stroke: '#374151', strokeWidth: 2, customName: 'กรอบตกแต่ง' }),
          makeText('ANNUAL SYMPOSIUM 2026', { left: 96, top: 120, width: 600, fontSize: 18, fontWeight: 'bold', fill: '#f59e0b', charSpacing: 160, customName: 'คิกเกอร์' }),
          makeText('การประชุมเชิงปฏิบัติการ\nด้านการออกแบบสื่อดิจิทัล\nยุคใหม่สำหรับองค์กร', {
            left: 96, top: 170, width: 600, fontSize: 48, fontWeight: 'bold', fill: '#f9fafb', lineHeight: 1.28, customName: 'หัวข้อโปสเตอร์',
          }),
          makeLine(96, 430, 320, 430, '#f59e0b', 4),
          makeText('ยกระดับการสื่อสารภาครัฐและเอกชนด้วยเครื่องมือออกแบบ\nที่รวดเร็ว แม่นยำ และเป็นระบบมาตรฐานเดียวกัน', {
            left: 96, top: 468, width: 580, fontSize: 22, fill: '#d1d5db', lineHeight: 1.55, customName: 'คำโปรย',
          }),
          makeRect({ left: 96, top: 620, width: 602, height: 210, fill: '#1f2937', rx: 12, ry: 12, customName: 'กล่องกำหนดการ' }),
          makeText('วันที่จัดงาน', { left: 132, top: 656, width: 200, fontSize: 15, fill: '#9ca3af', customName: 'ป้ายวันที่' }),
          makeText('24 ธันวาคม 2569  เวลา 09:00 – 16:30 น.', { left: 132, top: 682, width: 520, fontSize: 23, fontWeight: 'bold', fill: '#ffffff', customName: 'ข้อมูลวันที่' }),
          makeText('สถานที่', { left: 132, top: 736, width: 200, fontSize: 15, fill: '#9ca3af', customName: 'ป้ายสถานที่' }),
          makeText('ห้องประชุมใหญ่ ชั้น 3 ศูนย์ราชการจังหวัดระยอง', { left: 132, top: 762, width: 520, fontSize: 21, fill: '#f3f4f6', customName: 'ข้อมูลสถานที่' }),
          makeText('ลงทะเบียนเข้าร่วมฟรี · รับจำนวนจำกัด 120 ท่าน', { left: 96, top: 940, width: 600, fontSize: 20, fontWeight: 'bold', fill: '#f59e0b', textAlign: 'center', customName: 'ข้อความลงทะเบียน' }),
        ],
      },
    ],
  },
  {
    id: 'tpl_presentation_deck',
    name: 'สไลด์นำเสนอผู้บริหาร (16:9 · 2 หน้า)',
    description: 'เทมเพลตสไลด์นำเสนอ 2 หน้า (หน้าปก + หน้าสรุปข้อมูล KPI) รองรับ Multi-page เต็มรูปแบบ',
    category: 'Presentations',
    width: 1280,
    height: 720,
    unit: 'px',
    background: '#ffffff',
    thumbnail: '',
    isBuiltin: true,
    createdBy: 'system',
    pages: [
      {
        id: 'p1',
        name: 'สไลด์ปก',
        background: '#09090b',
        objects: [
          makeRect({ left: 0, top: 0, width: 24, height: 720, fill: '#e4e4e7', customName: 'แถบซ้าย' }),
          makeText('EXECUTIVE REPORT · Q4 2026', { left: 96, top: 180, width: 700, fontSize: 18, fill: '#a1a1aa', charSpacing: 140, customName: 'ป้ายรายงาน' }),
          makeText('รายงานผลการดำเนินงาน\nประจำไตรมาสที่ 4 พ.ศ. 2569', {
            left: 96, top: 224, width: 920, fontSize: 58, fontWeight: 'bold', fill: '#ffffff', lineHeight: 1.24, customName: 'หัวข้อสไลด์',
          }),
          makeText('กลุ่มงานยุทธศาสตร์และการจัดการข้อมูล · เอกสารประกอบการประชุมประจำเดือน', {
            left: 96, top: 410, width: 820, fontSize: 22, fill: '#d4d4d8', customName: 'คำบรรยายสไลด์',
          }),
          makeLine(96, 520, 480, 520, '#3f3f46', 2),
          makeText('23 ธันวาคม 2569', { left: 96, top: 546, width: 400, fontSize: 18, fill: '#a1a1aa', customName: 'วันที่' }),
        ],
      },
      {
        id: 'p2',
        name: 'สรุปตัวชี้วัด',
        background: '#fafafa',
        objects: [
          makeText('สรุปตัวชี้วัดสำคัญประจำไตรมาส', { left: 72, top: 56, width: 900, fontSize: 38, fontWeight: 'bold', fill: '#09090b', customName: 'หัวข้อหน้า 2' }),
          makeLine(72, 120, 1208, 120, '#e4e4e7', 2),
          makeRect({ left: 72, top: 168, width: 352, height: 220, rx: 12, ry: 12, fill: '#ffffff', stroke: '#e4e4e7', strokeWidth: 1, customName: 'การ์ด KPI 1' }),
          makeText('เอกสารดำเนินการเสร็จสิ้น', { left: 100, top: 204, width: 296, fontSize: 18, fill: '#71717a', customName: 'ชื่อ KPI 1' }),
          makeText('1,284', { left: 100, top: 248, width: 296, fontSize: 64, fontWeight: 'bold', fill: '#09090b', customName: 'ตัวเลข KPI 1' }),
          makeText('+18.4% เทียบกับไตรมาสก่อน', { left: 100, top: 332, width: 296, fontSize: 15, fill: '#15803d', customName: 'ผลต่าง KPI 1' }),

          makeRect({ left: 464, top: 168, width: 352, height: 220, rx: 12, ry: 12, fill: '#ffffff', stroke: '#e4e4e7', strokeWidth: 1, customName: 'การ์ด KPI 2' }),
          makeText('อัตราการตอบสนองภายใน SLA', { left: 492, top: 204, width: 296, fontSize: 18, fill: '#71717a', customName: 'ชื่อ KPI 2' }),
          makeText('96.8%', { left: 492, top: 248, width: 296, fontSize: 64, fontWeight: 'bold', fill: '#09090b', customName: 'ตัวเลข KPI 2' }),
          makeText('สูงกว่าเป้าหมาย 95.0%', { left: 492, top: 332, width: 296, fontSize: 15, fill: '#1d4ed8', customName: 'ผลต่าง KPI 2' }),

          makeRect({ left: 856, top: 168, width: 352, height: 220, rx: 12, ry: 12, fill: '#ffffff', stroke: '#e4e4e7', strokeWidth: 1, customName: 'การ์ด KPI 3' }),
          makeText('ความพึงพอใจของผู้รับบริการ', { left: 884, top: 204, width: 296, fontSize: 18, fill: '#71717a', customName: 'ชื่อ KPI 3' }),
          makeText('4.8 / 5', { left: 884, top: 248, width: 296, fontSize: 64, fontWeight: 'bold', fill: '#09090b', customName: 'ตัวเลข KPI 3' }),
          makeText('จากแบบประเมิน 642 รายการ', { left: 884, top: 332, width: 296, fontSize: 15, fill: '#52525b', customName: 'ผลต่าง KPI 3' }),

          makeRect({ left: 72, top: 432, width: 1136, height: 212, rx: 12, ry: 12, fill: '#09090b', customName: 'กล่องข้อเสนอแนะ' }),
          makeText('ประเด็นสำคัญเพื่อการพัฒนาต่อเนื่อง', { left: 108, top: 468, width: 1000, fontSize: 24, fontWeight: 'bold', fill: '#ffffff', customName: 'หัวข้อข้อเสนอ' }),
          makeText('• ขยายการใช้งานระบบเอกสารอิเล็กทรอนิกส์ให้ครอบคลุมทุกกลุ่มงาน\n• พัฒนาสื่อประชาสัมพันธ์ดิจิทัลผ่านคลังเทมเพลตมาตรฐานของหน่วยงาน\n• ติดตามและประเมินผลแบบรายเดือนอย่างต่อเนื่อง', {
            left: 108, top: 514, width: 1000, fontSize: 19, fill: '#d4d4d8', lineHeight: 1.55, customName: 'รายการข้อเสนอ',
          }),
        ],
      },
    ],
  },
  {
    id: 'tpl_social_square',
    name: 'โพสต์โซเชียลมีเดีย (1:1 Clean Quote)',
    description: 'การ์ดข้อความสำหรับ Facebook / Instagram ขนาด 1080×1080 px สะอาดตา อ่านง่ายบนมือถือ',
    category: 'Social Media',
    width: 1080,
    height: 1080,
    unit: 'px',
    background: '#f4f4f5',
    thumbnail: '',
    isBuiltin: true,
    createdBy: 'system',
    pages: [
      {
        id: 'p1',
        name: 'หน้า 1',
        background: '#f4f4f5',
        objects: [
          makeRect({ left: 80, top: 80, width: 920, height: 920, rx: 24, ry: 24, fill: '#ffffff', stroke: '#e4e4e7', strokeWidth: 2, customName: 'พื้นการ์ด' }),
          makeRect({ left: 148, top: 164, width: 64, height: 8, fill: '#09090b', customName: 'ขีดตกแต่ง' }),
          makeText('ประกาศประชาสัมพันธ์', { left: 148, top: 204, width: 780, fontSize: 24, fontWeight: 'bold', fill: '#71717a', customName: 'ป้ายหัวเรื่อง' }),
          makeText('เปิดให้บริการช่องทาง\nยื่นคำร้องออนไลน์\nสะดวก รวดเร็ว ทุกที่ทุกเวลา', {
            left: 148, top: 280, width: 784, fontSize: 64, fontWeight: 'bold', fill: '#09090b', lineHeight: 1.28, customName: 'ข้อความหลัก',
          }),
          makeText('สามารถติดตามสถานะเอกสารได้แบบเรียลไทม์ผ่านระบบ EDMS Core ตลอด 24 ชั่วโมง', {
            left: 148, top: 650, width: 740, fontSize: 28, fill: '#52525b', lineHeight: 1.5, customName: 'คำอธิบาย',
          }),
          makeLine(148, 820, 932, 820, '#e4e4e7', 2),
          makeText('EDMS Rayong · Public Information', { left: 148, top: 860, width: 520, fontSize: 22, fontWeight: 'bold', fill: '#09090b', customName: 'ชื่อหน่วยงาน' }),
          makeText('2569', { left: 760, top: 860, width: 172, fontSize: 22, fill: '#71717a', textAlign: 'right', customName: 'ปี พ.ศ.' }),
        ],
      },
    ],
  },
  {
    id: 'tpl_certificate_thai',
    name: 'เกียรติบัตรมาตรฐาน (A4 แนวนอน)',
    description: 'เทมเพลตเกียรติบัตร / ใบประกาศนียบัตร กรอบคู่เรียบหรู รองรับฟอนต์ไทยราชการ',
    category: 'Certificates',
    width: 1123,
    height: 794,
    unit: 'px',
    background: '#fffdf7',
    thumbnail: '',
    isBuiltin: true,
    createdBy: 'system',
    pages: [
      {
        id: 'p1',
        name: 'เกียรติบัตร',
        background: '#fffdf7',
        objects: [
          makeRect({ left: 32, top: 32, width: 1059, height: 730, fill: 'transparent', stroke: '#92400e', strokeWidth: 4, customName: 'กรอบนอก' }),
          makeRect({ left: 48, top: 48, width: 1027, height: 698, fill: 'transparent', stroke: '#d97706', strokeWidth: 1.5, customName: 'กรอบใน' }),
          makeText('ใบประกาศเกียรติคุณ', { left: 112, top: 132, width: 900, fontFamily: 'Noto Serif Thai', fontSize: 52, fontWeight: 'bold', fill: '#78350f', textAlign: 'center', customName: 'หัวเรื่องเกียรติบัตร' }),
          makeText('ขอมอบเกียรติบัตรฉบับนี้ให้ไว้เพื่อแสดงว่า', { left: 162, top: 228, width: 800, fontFamily: 'Sarabun', fontSize: 24, fill: '#44403c', textAlign: 'center', customName: 'คำเกริ่น' }),
          makeText('นายสมชาย ใจดี', { left: 162, top: 296, width: 800, fontFamily: 'Noto Serif Thai', fontSize: 46, fontWeight: 'bold', fill: '#0c0a09', textAlign: 'center', customName: 'ชื่อผู้รับเกียรติบัตร' }),
          makeLine(280, 368, 843, 368, '#d97706', 2),
          makeText('ได้ผ่านการเข้าร่วมโครงการอบรมเชิงปฏิบัติการด้านการบริหารจัดการเอกสารอิเล็กทรอนิกส์\nและได้แสดงถึงความมุ่งมั่นในการพัฒนาประสิทธิภาพการปฏิบัติราชการอย่างดียิ่ง', {
            left: 162, top: 400, width: 800, fontFamily: 'Sarabun', fontSize: 22, fill: '#44403c', textAlign: 'center', lineHeight: 1.55, customName: 'รายละเอียดโครงการ',
          }),
          makeText('ให้ไว้ ณ วันที่ 23 ธันวาคม พ.ศ. 2569', { left: 162, top: 516, width: 800, fontFamily: 'Sarabun', fontSize: 20, fill: '#57534e', textAlign: 'center', customName: 'วันที่มอบ' }),
          makeLine(390, 626, 733, 626, '#78350f', 1),
          makeText('(ผู้มีอำนาจลงนาม)', { left: 360, top: 642, width: 403, fontFamily: 'Sarabun', fontSize: 20, fontWeight: 'bold', fill: '#1c1917', textAlign: 'center', customName: 'ชื่อผู้ลงนาม' }),
          makeText('ผู้อำนวยการสำนักงาน', { left: 360, top: 672, width: 403, fontFamily: 'Sarabun', fontSize: 17, fill: '#57534e', textAlign: 'center', customName: 'ตำแหน่งผู้ลงนาม' }),
        ],
      },
    ],
  },
  {
    id: 'tpl_business_card',
    name: 'นามบัตรองค์กร (90×55 มม.)',
    description: 'เทมเพลตนามบัตร 2 ด้าน (หน้า-หลัง) โทนขาว-ดำโมเดิร์น สัดส่วนมาตรฐานงานพิมพ์',
    category: 'Business Cards',
    width: 1063,
    height: 650,
    unit: 'px',
    background: '#ffffff',
    thumbnail: '',
    isBuiltin: true,
    createdBy: 'system',
    pages: [
      {
        id: 'p1',
        name: 'ด้านหน้า',
        background: '#09090b',
        objects: [
          makeRect({ left: 0, top: 0, width: 1063, height: 14, fill: '#f59e0b', customName: 'แถบสีด้านบน' }),
          makeText('RAYONG EDMS STUDIO', { left: 88, top: 240, width: 880, fontSize: 48, fontWeight: 'bold', fill: '#ffffff', charSpacing: 100, textAlign: 'center', customName: 'ชื่อองค์กร' }),
          makeText('ระบบบริหารจัดการเอกสารอิเล็กทรอนิกส์และสื่อประชาสัมพันธ์', { left: 88, top: 320, width: 880, fontSize: 24, fill: '#a1a1aa', textAlign: 'center', customName: 'คำบรรยาย' }),
        ],
      },
      {
        id: 'p2',
        name: 'ด้านหลัง',
        background: '#ffffff',
        objects: [
          makeRect({ left: 0, top: 0, width: 22, height: 650, fill: '#09090b', customName: 'แถบข้าง' }),
          makeText('นางสาวพิมพ์ชนก วัฒนากูล', { left: 88, top: 150, width: 640, fontSize: 42, fontWeight: 'bold', fill: '#09090b', customName: 'ชื่อ-นามสกุล' }),
          makeText('นักวิชาการออกแบบและสื่อสารองค์กร', { left: 88, top: 214, width: 640, fontSize: 24, fill: '#52525b', customName: 'ตำแหน่ง' }),
          makeLine(88, 286, 360, 286, '#d97706', 3),
          makeText('โทรศัพท์: 038-000-000 ต่อ 104\nอีเมล: design@example.go.th\nเว็บไซต์: https://edms.example.go.th\nที่อยู่: ศูนย์ราชการจังหวัดระยอง ถนนสุขุมวิท', {
            left: 88, top: 332, width: 820, fontSize: 22, fill: '#27272a', lineHeight: 1.7, customName: 'ข้อมูลติดต่อ',
          }),
        ],
      },
    ],
  },
  {
    id: 'tpl_banner_wide',
    name: 'แบนเนอร์ประชาสัมพันธ์แนวนอน (1200×400)',
    description: 'แบนเนอร์สำหรับเว็บไซต์ แดชบอร์ด หรือหัวเอกสารออนไลน์ พร้อมปุ่ม Call-to-Action',
    category: 'Banners',
    width: 1200,
    height: 400,
    unit: 'px',
    background: '#0f172a',
    thumbnail: '',
    isBuiltin: true,
    createdBy: 'system',
    pages: [
      {
        id: 'p1',
        name: 'แบนเนอร์',
        background: '#0f172a',
        objects: [
          makeCircle({ left: 880, top: -80, radius: 260, fill: '#1e293b', customName: 'วงกลมตกแต่ง' }),
          makeText('DIGITAL WORKPLACE 2026', { left: 72, top: 76, width: 700, fontSize: 16, fontWeight: 'bold', fill: '#f59e0b', charSpacing: 160, customName: 'คิกเกอร์' }),
          makeText('ยกระดับงานสื่อสารด้วย\nGraphic Design Studio', { left: 72, top: 112, width: 740, fontSize: 52, fontWeight: 'bold', fill: '#ffffff', lineHeight: 1.2, customName: 'หัวข้อแบนเนอร์' }),
          makeText('สร้าง แก้ไข และส่งออกสื่อประชาสัมพันธ์ระดับมืออาชีพได้ทันทีบนเว็บเบราว์เซอร์', { left: 72, top: 264, width: 720, fontSize: 20, fill: '#cbd5e1', customName: 'คำโปรยแบนเนอร์' }),
          makeRect({ left: 900, top: 168, width: 224, height: 64, rx: 10, ry: 10, fill: '#ffffff', customName: 'ปุ่มดำเนินการ' }),
          makeText('เริ่มต้นใช้งาน', { left: 900, top: 184, width: 224, fontSize: 22, fontWeight: 'bold', fill: '#0f172a', textAlign: 'center', customName: 'ข้อความปุ่ม' }),
        ],
      },
    ],
  },
  {
    id: 'tpl_announcement_official',
    name: 'ประกาศสำคัญประจำหน่วยงาน (A4)',
    description: 'เทมเพลตประกาศแจ้งข่าวสาร วันหยุด หรือมาตรการองค์กร รูปแบบชัดเจนอ่านง่าย',
    category: 'Announcements',
    width: 794,
    height: 1123,
    unit: 'px',
    background: '#ffffff',
    thumbnail: '',
    isBuiltin: true,
    createdBy: 'system',
    pages: [
      {
        id: 'p1',
        name: 'ประกาศ',
        background: '#ffffff',
        objects: [
          makeRect({ left: 0, top: 0, width: 794, height: 18, fill: '#dc2626', customName: 'แถบเน้นด้านบน' }),
          makeText('ประกาศแจ้งข่าวสาร', { left: 64, top: 88, width: 666, fontSize: 44, fontWeight: 'bold', fill: '#09090b', textAlign: 'center', customName: 'หัวข้อประกาศ' }),
          makeText('เรื่อง แนวทางการให้บริการและวันปิดทำการประจำปี', { left: 64, top: 158, width: 666, fontSize: 24, fontWeight: 'bold', fill: '#dc2626', textAlign: 'center', customName: 'ชื่อเรื่อง' }),
          makeLine(120, 224, 674, 224, '#e4e4e7', 2),
          makeText('เรียน ผู้รับบริการและเจ้าหน้าที่ทุกท่าน\n\nด้วยสำนักงานฯ ขอแจ้งกำหนดการปรับปรุงระบบสารสนเทศเพื่อยกระดับประสิทธิภาพการให้บริการเอกสารอิเล็กทรอนิกส์ โดยระบบจะกลับมาให้บริการตามปกติในวันทำการถัดไป\n\nขออภัยในความไม่สะดวกมา ณ โอกาสนี้ หากมีข้อสงสัยหรือต้องการประสานงานเร่งด่วน กรุณาติดต่อศูนย์ประสานงานกลาง', {
            left: 88, top: 276, width: 618, fontFamily: 'Sarabun', fontSize: 24, fill: '#18181b', lineHeight: 1.7, customName: 'เนื้อหาประกาศ',
          }),
          makeRect({ left: 88, top: 710, width: 618, height: 160, rx: 12, ry: 12, fill: '#f4f4f5', customName: 'กล่องรายละเอียด' }),
          makeText('วันและเวลาดำเนินการ', { left: 120, top: 740, width: 500, fontSize: 18, fontWeight: 'bold', fill: '#52525b', customName: 'หัวกล่อง' }),
          makeText('วันเสาร์ที่ 26 ธันวาคม 2569  เวลา 22:00 – 02:00 น.', { left: 120, top: 778, width: 560, fontSize: 24, fontWeight: 'bold', fill: '#09090b', customName: 'วันเวลา' }),
          makeText('ช่องทางติดต่อสอบถาม: 038-000-000', { left: 120, top: 824, width: 560, fontSize: 18, fill: '#52525b', customName: 'เบอร์ติดต่อ' }),
          makeText('ประกาศ ณ วันที่ 23 ธันวาคม พ.ศ. 2569\nฝ่ายบริหารงานทั่วไปและสารสนเทศ', {
            left: 88, top: 940, width: 618, fontFamily: 'Sarabun', fontSize: 20, fill: '#52525b', textAlign: 'center', lineHeight: 1.6, customName: 'ท้ายประกาศ',
          }),
        ],
      },
    ],
  },
  {
    id: 'tpl_report_cover',
    name: 'ปกเล่มรายงานประจำปี (A4)',
    description: 'ปกเล่มรายงานสรุปผลโครงการหรือรายงานประจำปี ดีไซน์ Editorial สะอาดตา',
    category: 'Reports',
    width: 794,
    height: 1123,
    unit: 'px',
    background: '#ffffff',
    thumbnail: '',
    isBuiltin: true,
    createdBy: 'system',
    pages: [
      {
        id: 'p1',
        name: 'หน้าปก',
        background: '#ffffff',
        objects: [
          makeRect({ left: 0, top: 0, width: 794, height: 520, fill: '#18181b', customName: 'พื้นดำบน' }),
          makeText('ANNUAL REPORT', { left: 72, top: 84, width: 650, fontSize: 20, fill: '#a1a1aa', charSpacing: 220, customName: 'ป้ายอังกฤษ' }),
          makeText('2569', { left: 72, top: 132, width: 650, fontSize: 124, fontWeight: 'bold', fill: '#ffffff', customName: 'ปี พ.ศ.' }),
          makeLine(72, 326, 220, 326, '#f59e0b', 5),
          makeText('รายงานสรุปผลการดำเนินงาน\nประจำปีงบประมาณ พ.ศ. 2569', { left: 72, top: 364, width: 650, fontSize: 38, fontWeight: 'bold', fill: '#f4f4f5', lineHeight: 1.32, customName: 'ชื่อรายงาน' }),
          makeText('ข้อมูลสถิติ ผลการดำเนินงานตามแผนยุทธศาสตร์ และแนวทางการพัฒนาองค์กรดิจิทัลอย่างยั่งยืน', {
            left: 72, top: 616, width: 620, fontSize: 24, fill: '#3f3f46', lineHeight: 1.55, customName: 'คำนำปก',
          }),
          makeLine(72, 920, 722, 920, '#e4e4e7', 2),
          makeText('สำนักงานบริหารจัดการข้อมูลและเอกสารอิเล็กทรอนิกส์', { left: 72, top: 960, width: 650, fontSize: 20, fontWeight: 'bold', fill: '#09090b', customName: 'หน่วยงาน' }),
          makeText('พิมพ์เผยแพร่: ธันวาคม 2569', { left: 72, top: 996, width: 650, fontSize: 16, fill: '#71717a', customName: 'เดือนที่พิมพ์' }),
        ],
      },
    ],
  },
  {
    id: 'tpl_document_memo',
    name: 'แบบฟอร์มบันทึกเอกสารภายใน (A4)',
    description: 'หน้าเอกสารทางการพร้อมโครงหัวเรื่อง ตารางสาระสำคัญ และช่องลงนาม',
    category: 'Documents',
    width: 794,
    height: 1123,
    unit: 'px',
    background: '#ffffff',
    thumbnail: '',
    isBuiltin: true,
    createdBy: 'system',
    pages: [
      {
        id: 'p1',
        name: 'หน้า 1',
        background: '#ffffff',
        objects: [
          makeText('บันทึกข้อความ', { left: 72, top: 68, width: 650, fontFamily: 'Sarabun', fontSize: 38, fontWeight: 'bold', fill: '#09090b', textAlign: 'center', customName: 'หัวเอกสาร' }),
          makeLine(72, 134, 722, 134, '#09090b', 2),
          makeText('ส่วนราชการ  กลุ่มงานบริหารงานทั่วไป โทร. 038-000-000\nที่  รย 0000/______          วันที่  23 ธันวาคม 2569\nเรื่อง  ขออนุมัติดำเนินการจัดทำสื่อประชาสัมพันธ์ดิจิทัล', {
            left: 72, top: 158, width: 650, fontFamily: 'Sarabun', fontSize: 22, fill: '#09090b', lineHeight: 1.75, customName: 'หัวบันทึก',
          }),
          makeLine(72, 294, 722, 294, '#d4d4d8', 1),
          makeText('เรียน  ผู้อำนวยการสำนักงาน\n\n       ด้วยกลุ่มงานฯ มีความประสงค์จะจัดทำสื่อประชาสัมพันธ์และอินโฟกราฟิกเพื่อเผยแพร่ข้อมูลข่าวสารแก่ประชาชนผ่านช่องทางออนไลน์และบอร์ดประชาสัมพันธ์ จึงใคร่ขออนุมัติใช้รูปแบบและแผนการดำเนินงานตามรายละเอียดที่แนบมาพร้อมนี้\n\n       จึงเรียนมาเพื่อโปรดพิจารณาอนุมัติ', {
            left: 72, top: 326, width: 650, fontFamily: 'Sarabun', fontSize: 22, fill: '#18181b', lineHeight: 1.75, customName: 'เนื้อหาบันทึก',
          }),
          makeText('(....................................................)\nตำแหน่ง ............................................', {
            left: 380, top: 760, width: 342, fontFamily: 'Sarabun', fontSize: 20, fill: '#18181b', textAlign: 'center', lineHeight: 1.8, customName: 'ช่องลงนาม',
          }),
        ],
      },
    ],
  },
  {
    id: 'tpl_invitation_card',
    name: 'บัตรเชิญร่วมงาน (แนวตั้ง 5×7)',
    description: 'การ์ดเชิญร่วมงานพิธี เปิดตัวโครงการ หรือประชุมพิเศษ สไตล์เรียบหรู',
    category: 'Invitations',
    width: 750,
    height: 1050,
    unit: 'px',
    background: '#f9f7f4',
    thumbnail: '',
    isBuiltin: true,
    createdBy: 'system',
    pages: [
      {
        id: 'p1',
        name: 'บัตรเชิญ',
        background: '#f9f7f4',
        objects: [
          makeRect({ left: 48, top: 48, width: 654, height: 954, fill: 'transparent', stroke: '#b45309', strokeWidth: 2, customName: 'กรอบทอง' }),
          makeText('ขอเรียนเชิญร่วมงาน', { left: 96, top: 180, width: 558, fontFamily: 'Noto Serif Thai', fontSize: 24, fill: '#92400e', textAlign: 'center', customName: 'คำเชิญ' }),
          makeText('พิธีเปิดศูนย์\nออกแบบสื่อดิจิทัล\nและนวัตกรรมองค์กร', { left: 96, top: 248, width: 558, fontFamily: 'Noto Serif Thai', fontSize: 48, fontWeight: 'bold', fill: '#1c1917', textAlign: 'center', lineHeight: 1.32, customName: 'ชื่องาน' }),
          makeLine(275, 488, 475, 488, '#b45309', 2),
          makeText('วันจันทร์ที่ 11 มกราคม 2570\nเวลา 09:00 – 12:00 น.\nณ ห้องประชุมอาคารอำนวยการ ชั้น 2', {
            left: 96, top: 536, width: 558, fontFamily: 'Sarabun', fontSize: 24, fill: '#44403c', textAlign: 'center', lineHeight: 1.8, customName: 'กำหนดการ',
          }),
          makeText('กรุณายืนยันการเข้าร่วมภายในวันที่ 5 มกราคม 2570', { left: 96, top: 820, width: 558, fontFamily: 'Sarabun', fontSize: 18, fill: '#78716c', textAlign: 'center', customName: 'RSVP' }),
        ],
      },
    ],
  },
  {
    id: 'tpl_edu_worksheet',
    name: 'สื่อการเรียนรู้ / สรุปบทเรียน (A4)',
    description: 'หน้าสื่อการเรียนรู้ 3 หัวข้อ พร้อมพื้นที่สรุปและคำถามทบทวน',
    category: 'Educational Materials',
    width: 794,
    height: 1123,
    unit: 'px',
    background: '#ffffff',
    thumbnail: '',
    isBuiltin: true,
    createdBy: 'system',
    pages: [
      {
        id: 'p1',
        name: 'ใบความรู้',
        background: '#ffffff',
        objects: [
          makeRect({ left: 0, top: 0, width: 794, height: 140, fill: '#1d4ed8', customName: 'ส่วนหัว' }),
          makeText('ใบความรู้สรุปประเด็นสำคัญ', { left: 56, top: 42, width: 682, fontSize: 36, fontWeight: 'bold', fill: '#ffffff', customName: 'หัวใบความรู้' }),
          makeText('หัวข้อ: หลักการออกแบบสื่อสิ่งพิมพ์และสื่อดิจิทัล (Visual Hierarchy)', { left: 56, top: 94, width: 682, fontSize: 18, fill: '#dbeafe', customName: 'ชื่อบทเรียน' }),
          makeText('1. ขนาดและความเปรียบต่าง (Scale & Contrast)', { left: 56, top: 188, width: 682, fontSize: 24, fontWeight: 'bold', fill: '#1e3a8a', customName: 'ข้อ 1' }),
          makeText('ใช้ขนาดตัวอักษรที่แตกต่างกันอย่างชัดเจนระหว่างหัวเรื่อง รองหัวเรื่อง และเนื้อหา เพื่อให้ผู้อ่านจับประเด็นสำคัญได้ภายใน 3 วินาทีแรก', {
            left: 56, top: 230, width: 682, fontSize: 19, fill: '#334155', lineHeight: 1.6, customName: 'คำอธิบาย 1',
          }),
          makeText('2. พื้นที่ว่างและการจัดวาง (Whitespace & Alignment)', { left: 56, top: 344, width: 682, fontSize: 24, fontWeight: 'bold', fill: '#1e3a8a', customName: 'ข้อ 2' }),
          makeText('เว้นระยะขอบและช่องว่างระหว่างกลุ่มข้อมูลอย่างสม่ำเสมอ ใช้เส้นแนวจัดวางเพื่อสร้างความเป็นระเบียบและอ่านง่าย', {
            left: 56, top: 386, width: 682, fontSize: 19, fill: '#334155', lineHeight: 1.6, customName: 'คำอธิบาย 2',
          }),
          makeText('3. การเลือกใช้ชุดสีและฟอนต์ (Color & Typography)', { left: 56, top: 500, width: 682, fontSize: 24, fontWeight: 'bold', fill: '#1e3a8a', customName: 'ข้อ 3' }),
          makeText('ยึดหลัก 60–30–10 คือ สีพื้นหลัง 60% สีโครงสร้าง 30% และสีเน้น 10% พร้อมเลือกใช้ไม่เกิน 2 ตระกูลฟอนต์ต่อหนึ่งงานออกแบบ', {
            left: 56, top: 542, width: 682, fontSize: 19, fill: '#334155', lineHeight: 1.6, customName: 'คำอธิบาย 3',
          }),
          makeRect({ left: 56, top: 688, width: 682, height: 220, rx: 12, ry: 12, fill: '#eff6ff', stroke: '#bfdbfe', strokeWidth: 1.5, customName: 'กล่องแบบฝึกหัด' }),
          makeText('คำถามทบทวนความเข้าใจ', { left: 88, top: 720, width: 618, fontSize: 22, fontWeight: 'bold', fill: '#1e40af', customName: 'หัวแบบฝึกหัด' }),
          makeText('• ลองระบุว่างานออกแบบชิ้นใดใช้หลักการ 60–30–10 ได้เหมาะสมที่สุด\n• ปรับแก้หัวข้อหลักและข้อความรองให้มีลำดับชั้นชัดเจนขึ้น 2 ระดับ\n• ทดลองจัดแนววัตถุให้ตรงกึ่งกลางหน้ากระดาษด้วย Smart Guides', {
            left: 88, top: 766, width: 618, fontSize: 18, fill: '#1e293b', lineHeight: 1.75, customName: 'เนื้อหาแบบฝึกหัด',
          }),
        ],
      },
    ],
  },
];
