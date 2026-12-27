/* ─────────────────────────────────────────────────────────────────────────────
 * EDMS Surveys — Crystal Reports-style Banded Report Engine
 * Isomorphic module (Node.js SSR + Browser Preview via /saraban/api/surveys/report-engine.js)
 * Strictly NO external imports so the browser bundle transform works cleanly.
 * ───────────────────────────────────────────────────────────────────────────── */

export const REPORT_CATEGORIES = [
  { id: 'rsvp_acknowledgment', label: 'แบบตอบรับ & ยืนยัน (ราชการไทย)', shortLabel: 'แบบตอบรับราชการ', icon: 'bi-check2-square' },
  { id: 'satisfaction', label: 'แบบประเมินความพึงพอใจ (ก.พ.ร.)', shortLabel: 'รายงานประเมินผล', icon: 'bi-bar-chart-line' },
  { id: 'training_quiz', label: 'แบบทดสอบ / อบรม', shortLabel: 'รายงานผลสอบ/อบรม', icon: 'bi-mortarboard' },
  { id: 'disaster_readiness', label: 'ความพร้อมรับมือสาธารณภัย', shortLabel: 'รายงานความพร้อม', icon: 'bi-shield-check' },
  { id: 'general', label: 'แบบฟอร์มทั่วไป', shortLabel: 'รายงานทั่วไป', icon: 'bi-file-earmark-text' },
];

export const REPORT_BAND_ORDER = [
  { key: 'reportHeader', label: 'Report Header (หัวรายงาน)', desc: 'แสดงครั้งเดียวด้านบนสุดของเอกสาร เช่น ตราครุฑ ชื่อหน่วยงาน ชื่อแบบรายงาน' },
  { key: 'pageHeader', label: 'Page Header (หัวกระดาษ)', desc: 'แสดงด้านบนของทุกหน้า เช่น เลขที่หนังสือ วันที่พิมพ์ หัวตาราง' },
  { key: 'details', label: 'Details (รายละเอียดข้อมูล)', desc: 'พื้นที่เนื้อหาหลัก ตารางผู้ตอบ กล่องตอบรับ คำตอบรายข้อ กราฟสรุปผล' },
  { key: 'reportFooter', label: 'Report Footer (ท้ายรายงาน)', desc: 'แสดงครั้งเดียวท้ายเอกสาร เช่น สรุปยอดรวม บล็อกลงนาม หมายเหตุ' },
  { key: 'pageFooter', label: 'Page Footer (ท้ายกระดาษ)', desc: 'แสดงด้านล่างของทุกหน้า เช่น เลขหน้า วันเวลาพิมพ์ ข้อมูลหน่วยงาน' },
];

export const REPORT_TOOLBOX = [
  { type: 'logo', label: 'ตราครุฑ / โลโก้', icon: 'bi-patch-check', group: 'header' },
  { type: 'heading', label: 'หัวเรื่อง / ชื่อรายงาน', icon: 'bi-type-h1', group: 'text' },
  { type: 'text', label: 'ข้อความทางการ / ย่อหน้า', icon: 'bi-text-paragraph', group: 'text' },
  { type: 'field', label: 'ฟิลด์ข้อมูล (Label: Token)', icon: 'bi-braces', group: 'text' },
  { type: 'meta_table', label: 'ตารางอ้างอิงเอกสาร', icon: 'bi-table', group: 'data' },
  { type: 'respondent_table', label: 'ตารางข้อมูลผู้ตอบ', icon: 'bi-person-vcard', group: 'data' },
  { type: 'rsvp_box', label: 'กล่องตัวเลือกตอบรับราชการ', icon: 'bi-ui-radios', group: 'gov' },
  { type: 'kpi_strip', label: 'การ์ดสรุปตัวเลข (KPI)', icon: 'bi-speedometer2', group: 'analytics' },
  { type: 'answers_detail', label: 'รายละเอียดคำตอบรายข้อ', icon: 'bi-list-check', group: 'data' },
  { type: 'analytics_summary', label: 'กราฟและตารางสถิติรวม', icon: 'bi-bar-chart-fill', group: 'analytics' },
  { type: 'checklist_table', label: 'ตารางตรวจสอบรายการ', icon: 'bi-card-checklist', group: 'gov' },
  { type: 'signature_block', label: 'บล็อกลงนามราชการไทย', icon: 'bi-pen', group: 'gov' },
  { type: 'qr_verify', label: 'กล่อง QR / รหัสอ้างอิง', icon: 'bi-qr-code', group: 'gov' },
  { type: 'divider', label: 'เส้นคั่น', icon: 'bi-hr', group: 'layout' },
  { type: 'spacer', label: 'ช่องว่างแนวตั้ง', icon: 'bi-distribute-vertical', group: 'layout' },
  { type: 'page_break', label: 'ตัวแบ่งหน้า (Page Break)', icon: 'bi-file-break', group: 'layout' },
  { type: 'page_info', label: 'เลขหน้า / วันเวลาพิมพ์', icon: 'bi-hash', group: 'layout' },
];

export const REPORT_TOKENS = [
  { group: 'หน่วยงาน', token: '{{org.name}}', label: 'ชื่อหน่วยงาน (เต็ม)' },
  { group: 'หน่วยงาน', token: '{{org.subtitle}}', label: 'ชื่อหน่วยงานรอง' },
  { group: 'หน่วยงาน', token: '{{org.short}}', label: 'ชื่อย่อหน่วยงาน' },
  { group: 'แบบฟอร์ม', token: '{{survey.title}}', label: 'ชื่อแบบฟอร์ม' },
  { group: 'แบบฟอร์ม', token: '{{survey.id}}', label: 'รหัสแบบฟอร์ม' },
  { group: 'แบบฟอร์ม', token: '{{survey.description}}', label: 'คำชี้แจง/วัตถุประสงค์' },
  { group: 'แบบฟอร์ม', token: '{{survey.categoryLabel}}', label: 'ประเภทแบบฟอร์ม' },
  { group: 'แบบฟอร์ม', token: '{{survey.department}}', label: 'กลุ่มงานรับผิดชอบ' },
  { group: 'เอกสารราชการ', token: '{{doc.refNo}}', label: 'เลขที่หนังสืออ้างอิง' },
  { group: 'เอกสารราชการ', token: '{{doc.recipient}}', label: 'เรียน (ตำแหน่งผู้รับ)' },
  { group: 'ผู้ตอบ (รายบุคคล)', token: '{{resp.id}}', label: 'รหัสอ้างอิงคำตอบ' },
  { group: 'ผู้ตอบ (รายบุคคล)', token: '{{resp.name}}', label: 'ชื่อ-นามสกุลผู้ตอบ' },
  { group: 'ผู้ตอบ (รายบุคคล)', token: '{{resp.department}}', label: 'สังกัด/หน่วยงานผู้ตอบ' },
  { group: 'ผู้ตอบ (รายบุคคล)', token: '{{resp.position}}', label: 'ตำแหน่งผู้ตอบ' },
  { group: 'ผู้ตอบ (รายบุคคล)', token: '{{resp.phone}}', label: 'เบอร์โทรศัพท์' },
  { group: 'ผู้ตอบ (รายบุคคล)', token: '{{resp.email}}', label: 'อีเมล' },
  { group: 'ผู้ตอบ (รายบุคคล)', token: '{{resp.submittedThai}}', label: 'วันเวลาที่ส่ง (สั้น)' },
  { group: 'ผู้ตอบ (รายบุคคล)', token: '{{resp.submittedDateThai}}', label: 'วันที่ส่ง (เต็ม พ.ศ.)' },
  { group: 'ผู้ตอบ (รายบุคคล)', token: '{{resp.durationThai}}', label: 'เวลาที่ใช้ตอบ' },
  { group: 'ผู้ตอบ (รายบุคคล)', token: '{{resp.scoreText}}', label: 'คะแนนที่ได้' },
  { group: 'ผู้ตอบ (รายบุคคล)', token: '{{resp.resultLabel}}', label: 'ผลสอบ/สถานะ' },
  { group: 'สถิติรวม', token: '{{stats.totalResponses}}', label: 'จำนวนผู้ตอบทั้งหมด' },
  { group: 'สถิติรวม', token: '{{stats.avgScore}}', label: 'คะแนนเฉลี่ย (สอบ)' },
  { group: 'สถิติรวม', token: '{{stats.avgRating}}', label: 'ค่าเฉลี่ยความพึงพอใจ' },
  { group: 'สถิติรวม', token: '{{stats.sd}}', label: 'ส่วนเบี่ยงเบน (S.D.)' },
  { group: 'สถิติรวม', token: '{{stats.levelText}}', label: 'ระดับผลประเมิน (ก.พ.ร.)' },
  { group: 'สถิติรวม', token: '{{stats.passRate}}', label: 'อัตราผ่านเกณฑ์ (%)' },
  { group: 'ระบบ/หน้า', token: '{{now.dateThai}}', label: 'วันที่พิมพ์ (พ.ศ.)' },
  { group: 'ระบบ/หน้า', token: '{{now.timeThai}}', label: 'เวลาที่พิมพ์' },
];

export const REPORT_FONT_OPTIONS = [
  { id: 'sarabun', label: 'Sarabun (ราชการไทย)', stack: "'Sarabun', 'TH Sarabun New', 'Noto Sans Thai', sans-serif" },
  { id: 'noto_sans_thai', label: 'Noto Sans Thai (ทันสมัย)', stack: "'Noto Sans Thai', 'Inter', 'Sarabun', sans-serif" },
  { id: 'inter', label: 'Inter + Noto Sans Thai', stack: "'Inter', 'Noto Sans Thai', 'Sarabun', sans-serif" },
  { id: 'noto_serif_thai', label: 'Noto Serif Thai (พิธีการ)', stack: "'Noto Serif Thai', 'Sarabun', serif" },
];

const ALLOWED_ELEMENT_TYPES = new Set(REPORT_TOOLBOX.map((t) => t.type));
const ALLOWED_SIZES = new Set(['A4', 'A5', 'Letter']);
const ALLOWED_ORIENTS = new Set(['portrait', 'landscape']);
const ALLOWED_MODES = new Set(['auto', 'individual', 'summary']);
const ALLOWED_ALIGNS = new Set(['left', 'center', 'right']);
const ALLOWED_FONTS = new Set(REPORT_FONT_OPTIONS.map((f) => f.id));
const ALLOWED_DIVIDER_STYLES = new Set(['solid', 'dashed', 'double']);
const ALLOWED_WIDTHS = new Set(['25%', '33.33%', '50%', '66.66%', '75%', '100%']);
const ALLOWED_CATEGORY_IDS = new Set(REPORT_CATEGORIES.map((c) => c.id));

function rptEscHtml(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function rptClamp(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function rptSafeHex(raw, fallback) {
  const s = String(raw || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toLowerCase() : fallback;
}

function rptSafeColor(raw, fallback) {
  const s = String(raw || '').trim();
  if (!s) return fallback;
  if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toLowerCase();
  if (/^transparent$/i.test(s)) return 'transparent';
  return fallback;
}

function rptSafeUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/[\x00-\x1f\x7f]/.test(s)) return '';
  if (s.startsWith('/') && !s.startsWith('//')) return s.slice(0, 500);
  if (s.startsWith('data:image/')) return s.slice(0, 200000);
  try {
    const parsed = new URL(s);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString().slice(0, 1000);
    }
    return '';
  } catch {
    return '';
  }
}

function rptUid(prefix = 'el') {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;
}

function buildElement(type, overrides = {}) {
  const base = {
    id: overrides.id || rptUid(type),
    type,
    label: '',
    text: '',
    width: '100%',
    align: 'left',
    fontFamily: '',
    fontSize: 0,
    bold: false,
    italic: false,
    color: '',
    bgColor: '',
    borderWidth: 0,
    borderStyle: 'solid',
    borderColor: '',
    padding: 0,
    marginBottom: 8,
    visible: true,
    props: {},
  };
  const out = { ...base, ...overrides };
  out.props = { ...(overrides.props || {}) };
  return out;
}

export function buildPresetTemplate(categoryId) {
  const cat = ALLOWED_CATEGORY_IDS.has(categoryId) ? categoryId : 'general';

  if (cat === 'rsvp_acknowledgment') {
    return {
      id: 'preset_rsvp_gov',
      label: 'แบบตอบรับราชการไทย (ทางการ)',
      category: 'rsvp_acknowledgment',
      mode: 'individual',
      page: {
        size: 'A4',
        orientation: 'portrait',
        marginsMm: { top: 18, right: 20, bottom: 18, left: 22 },
        showGrid: false,
        watermarkText: '',
        fontFamily: 'sarabun',
        baseFontSize: 15,
        primaryColor: '#0f172a',
        accentColor: '#0f172a',
        borderColor: '#cbd5e1',
        showPageBorder: false,
      },
      bands: {
        reportHeader: {
          visible: true,
          minHeight: 110,
          bgColor: '',
          borderBottom: false,
          padding: 4,
          items: [
            buildElement('logo', {
              id: 'rsvp_garuda',
              align: 'center',
              marginBottom: 6,
              props: { source: 'garuda', customUrl: '', height: 76, caption: '' },
            }),
            buildElement('heading', {
              id: 'rsvp_title',
              text: 'แบบตอบรับ',
              align: 'center',
              fontSize: 22,
              bold: true,
              marginBottom: 2,
            }),
            buildElement('text', {
              id: 'rsvp_sub',
              text: '{{survey.title}}',
              align: 'center',
              fontSize: 15,
              bold: true,
              marginBottom: 10,
            }),
            buildElement('divider', {
              id: 'rsvp_div1',
              marginBottom: 12,
              props: { style: 'solid', thickness: 1, color: '#0f172a' },
            }),
          ],
        },
        pageHeader: {
          visible: true,
          minHeight: 28,
          bgColor: '',
          borderBottom: false,
          padding: 2,
          items: [
            buildElement('field', {
              id: 'rsvp_ref',
              width: '50%',
              label: 'เลขที่หนังสืออ้างอิง',
              text: '{{doc.refNo}}',
              fontSize: 13,
              marginBottom: 4,
            }),
            buildElement('field', {
              id: 'rsvp_date',
              width: '50%',
              align: 'right',
              label: 'วันที่ส่งแบบตอบรับ',
              text: '{{resp.submittedDateThai}}',
              fontSize: 13,
              marginBottom: 4,
            }),
          ],
        },
        details: {
          visible: true,
          minHeight: 260,
          bgColor: '',
          borderBottom: false,
          padding: 4,
          items: [
            buildElement('text', {
              id: 'rsvp_to',
              text: 'เรียน  {{doc.recipient}}',
              fontSize: 15,
              bold: true,
              marginBottom: 8,
            }),
            buildElement('text', {
              id: 'rsvp_intro',
              text: '          ตามที่ {{org.subtitle}} ได้มีหนังสือเชิญเข้าร่วม/ดำเนินการตามเรื่อง "{{survey.title}}" นั้น {{survey.description}} ข้าพเจ้าขอแจ้งผลการตอบรับดังรายละเอียดต่อไปนี้',
              fontSize: 14,
              marginBottom: 12,
              props: { indent: true },
            }),
            buildElement('respondent_table', {
              id: 'rsvp_resp',
              label: 'ข้อมูลผู้ตอบรับ',
              marginBottom: 12,
              props: { showContact: true, showDuration: false, showScore: false, showRefId: true },
            }),
            buildElement('rsvp_box', {
              id: 'rsvp_status_box',
              label: 'ความประสงค์ในการตอบรับ',
              marginBottom: 12,
              props: {
                heading: 'ผลการตอบรับเข้าร่วม / ยืนยันการดำเนินการ',
                option1: 'ยินดีเข้าร่วมด้วยตนเอง / รับทราบและยืนยันการดำเนินการ',
                option2: 'ไม่สามารถเข้าร่วมได้',
                option3: 'มอบหมายผู้แทนเข้าร่วมแทน (โปรดระบุรายละเอียดในช่องคำตอบด้านล่าง)',
              },
            }),
            buildElement('answers_detail', {
              id: 'rsvp_answers',
              label: 'รายละเอียดเพิ่มเติมตามแบบตอบรับ',
              marginBottom: 10,
              props: { style: 'compact_gov', showExamMeta: false, showNumbers: true },
            }),
          ],
        },
        reportFooter: {
          visible: true,
          minHeight: 120,
          bgColor: '',
          borderBottom: false,
          padding: 6,
          items: [
            buildElement('text', {
              id: 'rsvp_closing',
              text: '          จึงเรียนมาเพื่อโปรดทราบ',
              fontSize: 14,
              marginBottom: 16,
            }),
            buildElement('signature_block', {
              id: 'rsvp_sign',
              marginBottom: 10,
              props: {
                count: 1,
                align: 'right',
                signer1Prefix: 'ลงชื่อ',
                signer1Role: 'ผู้ตอบรับ / ผู้แจ้งข้อมูล',
                signer1Name: '{{resp.name}}',
                signer1Position: '{{resp.position}}',
                signer1Date: '{{resp.submittedDateThai}}',
                signer2Prefix: 'ลงชื่อ',
                signer2Role: 'ผู้รับเรื่อง / เจ้าหน้าที่ตรวจสอบ',
                signer2Name: '',
                signer2Position: '',
                signer2Date: '',
              },
            }),
            buildElement('qr_verify', {
              id: 'rsvp_qr',
              align: 'left',
              marginBottom: 4,
              props: { note: 'เอกสารอิเล็กทรอนิกส์จากระบบแบบฟอร์มออนไลน์ · รหัสอ้างอิง {{resp.id}}' },
            }),
          ],
        },
        pageFooter: {
          visible: true,
          minHeight: 24,
          bgColor: '',
          borderBottom: false,
          padding: 4,
          items: [
            buildElement('divider', {
              id: 'rsvp_fdiv',
              marginBottom: 4,
              props: { style: 'solid', thickness: 1, color: '#e2e8f0' },
            }),
            buildElement('page_info', {
              id: 'rsvp_pinfo',
              fontSize: 11,
              color: '#64748b',
              marginBottom: 0,
              props: { leftText: '{{org.subtitle}} — แบบตอบรับราชการอิเล็กทรอนิกส์', showPrintTime: true, showPageNum: true },
            }),
          ],
        },
      },
    };
  }

  if (cat === 'satisfaction') {
    return {
      id: 'preset_satisfaction_opdc',
      label: 'แบบรายงานผลการประเมินความพึงพอใจ (ก.พ.ร.)',
      category: 'satisfaction',
      mode: 'summary',
      page: {
        size: 'A4',
        orientation: 'portrait',
        marginsMm: { top: 14, right: 14, bottom: 16, left: 14 },
        showGrid: false,
        watermarkText: '',
        fontFamily: 'sarabun',
        baseFontSize: 14,
        primaryColor: '#0f172a',
        accentColor: '#1e3a8a',
        borderColor: '#cbd5e1',
        showPageBorder: false,
      },
      bands: {
        reportHeader: {
          visible: true,
          minHeight: 92,
          bgColor: '',
          borderBottom: true,
          padding: 6,
          items: [
            buildElement('logo', {
              id: 'sat_logo',
              width: '25%',
              align: 'left',
              marginBottom: 4,
              props: { source: 'rayong', customUrl: '', height: 60, caption: '' },
            }),
            buildElement('heading', {
              id: 'sat_head',
              width: '75%',
              text: 'รายงานสรุปผลการประเมินความพึงพอใจ',
              align: 'left',
              fontSize: 18,
              bold: true,
              marginBottom: 2,
            }),
            buildElement('text', {
              id: 'sat_sub',
              text: '{{org.subtitle}} · ประเภท: {{survey.categoryLabel}} · เรื่อง: {{survey.title}}',
              fontSize: 13,
              color: '#475569',
              marginBottom: 4,
            }),
          ],
        },
        pageHeader: {
          visible: true,
          minHeight: 24,
          bgColor: '#f8fafc',
          borderBottom: true,
          padding: 4,
          items: [
            buildElement('page_info', {
              id: 'sat_ph',
              fontSize: 11,
              color: '#475569',
              marginBottom: 0,
              props: { leftText: 'รายงาน ก.พ.ร. — {{survey.title}}', showPrintTime: true, showPageNum: false },
            }),
          ],
        },
        details: {
          visible: true,
          minHeight: 280,
          bgColor: '',
          borderBottom: false,
          padding: 6,
          items: [
            buildElement('meta_table', {
              id: 'sat_meta',
              label: 'ข้อมูลอ้างอิงแบบประเมิน',
              marginBottom: 10,
              props: { showDescription: true, showCategory: true, showSurveyId: true },
            }),
            buildElement('kpi_strip', {
              id: 'sat_kpi',
              label: 'ตัวชี้วัดภาพรวม (KPI Summary)',
              marginBottom: 12,
              props: {
                metrics: ['totalResponses', 'avgRating', 'sd', 'levelText'],
              },
            }),
            buildElement('analytics_summary', {
              id: 'sat_analytics',
              label: 'ผลการวิเคราะห์รายข้อและกราฟแท่งการแจกแจงความถี่',
              marginBottom: 12,
              props: { showBars: true, showComments: true, showCriteria: true },
            }),
            buildElement('answers_detail', {
              id: 'sat_individual',
              label: 'รายละเอียดคำตอบรายบุคคล (เมื่อพิมพ์โหมดรายบุคคล)',
              marginBottom: 8,
              props: { style: 'table_clean', showExamMeta: false, showNumbers: true, onlyWhenIndividual: true },
            }),
          ],
        },
        reportFooter: {
          visible: true,
          minHeight: 100,
          bgColor: '',
          borderBottom: false,
          padding: 6,
          items: [
            buildElement('text', {
              id: 'sat_note',
              text: 'เกณฑ์การแปลผลค่าเฉลี่ย (ระดับ 1–5): 4.50–5.00 = มากที่สุด · 3.50–4.49 = มาก · 2.50–3.49 = ปานกลาง · 1.50–2.49 = น้อย · 1.00–1.49 = น้อยที่สุด',
              fontSize: 12,
              color: '#475569',
              bgColor: '#f8fafc',
              borderWidth: 1,
              borderColor: '#e2e8f0',
              padding: 8,
              marginBottom: 12,
            }),
            buildElement('signature_block', {
              id: 'sat_sign',
              marginBottom: 4,
              props: {
                count: 2,
                signer1Prefix: 'ลงชื่อ',
                signer1Role: 'ผู้จัดทำรายงานสรุปผล',
                signer1Name: '',
                signer1Position: '',
                signer1Date: '',
                signer2Prefix: 'ลงชื่อ',
                signer2Role: 'ผู้ตรวจทาน / หัวหน้าหน่วยงาน',
                signer2Name: '',
                signer2Position: '',
                signer2Date: '',
              },
            }),
          ],
        },
        pageFooter: {
          visible: true,
          minHeight: 24,
          bgColor: '',
          borderBottom: false,
          padding: 4,
          items: [
            buildElement('divider', { id: 'sat_fdiv', marginBottom: 4, props: { style: 'solid', thickness: 1, color: '#e2e8f0' } }),
            buildElement('page_info', {
              id: 'sat_pf',
              fontSize: 11,
              color: '#64748b',
              marginBottom: 0,
              props: { leftText: '{{org.subtitle}} — รายงานผลการประเมินความพึงพอใจ', showPrintTime: true, showPageNum: true },
            }),
          ],
        },
      },
    };
  }

  if (cat === 'training_quiz') {
    return {
      id: 'preset_training_exam',
      label: 'แบบรายงานผลการทดสอบ / อบรม',
      category: 'training_quiz',
      mode: 'auto',
      page: {
        size: 'A4',
        orientation: 'portrait',
        marginsMm: { top: 14, right: 14, bottom: 16, left: 14 },
        showGrid: false,
        watermarkText: '',
        fontFamily: 'sarabun',
        baseFontSize: 14,
        primaryColor: '#0f172a',
        accentColor: '#1e3a8a',
        borderColor: '#cbd5e1',
        showPageBorder: false,
      },
      bands: {
        reportHeader: {
          visible: true,
          minHeight: 90,
          bgColor: '',
          borderBottom: true,
          padding: 6,
          items: [
            buildElement('logo', {
              id: 'ex_logo',
              width: '25%',
              align: 'left',
              marginBottom: 4,
              props: { source: 'rayong', customUrl: '', height: 58, caption: '' },
            }),
            buildElement('heading', {
              id: 'ex_title',
              width: '75%',
              text: 'แบบรายงานผลการทดสอบและวัดสมรรถนะ',
              align: 'left',
              fontSize: 18,
              bold: true,
              marginBottom: 2,
            }),
            buildElement('text', {
              id: 'ex_sub',
              text: '{{org.subtitle}} · หลักสูตร/แบบทดสอบ: {{survey.title}}',
              fontSize: 13,
              color: '#475569',
              marginBottom: 4,
            }),
          ],
        },
        pageHeader: {
          visible: true,
          minHeight: 22,
          bgColor: '#f8fafc',
          borderBottom: true,
          padding: 3,
          items: [
            buildElement('page_info', {
              id: 'ex_ph',
              fontSize: 11,
              color: '#475569',
              marginBottom: 0,
              props: { leftText: 'รหัสแบบทดสอบ: {{survey.id}}', showPrintTime: true, showPageNum: false },
            }),
          ],
        },
        details: {
          visible: true,
          minHeight: 260,
          bgColor: '',
          borderBottom: false,
          padding: 6,
          items: [
            buildElement('meta_table', {
              id: 'ex_meta',
              label: 'ข้อมูลหลักสูตร / แบบทดสอบ',
              marginBottom: 10,
              props: { showDescription: true, showCategory: true, showSurveyId: true },
            }),
            buildElement('kpi_strip', {
              id: 'ex_kpi',
              label: 'สรุปผลคะแนนการทดสอบ',
              marginBottom: 10,
              props: { metrics: ['totalResponses', 'avgScore', 'passRate', 'scoreOrStatus'] },
            }),
            buildElement('respondent_table', {
              id: 'ex_resp',
              label: 'ข้อมูลผู้เข้าทดสอบ (เฉพาะรายบุคคล)',
              marginBottom: 10,
              props: { showContact: true, showDuration: true, showScore: true, showRefId: true, onlyWhenIndividual: true },
            }),
            buildElement('answers_detail', {
              id: 'ex_ans',
              label: 'กระดาษคำตอบและผลการตรวจให้คะแนนรายข้อ',
              marginBottom: 10,
              props: { style: 'exam_sheet', showExamMeta: true, showNumbers: true, onlyWhenIndividual: true },
            }),
            buildElement('analytics_summary', {
              id: 'ex_stat',
              label: 'สรุปสถิติคะแนนและการตอบรายข้อ',
              marginBottom: 8,
              props: { showBars: true, showComments: true, onlyWhenSummary: true },
            }),
          ],
        },
        reportFooter: {
          visible: true,
          minHeight: 96,
          bgColor: '',
          borderBottom: false,
          padding: 6,
          items: [
            buildElement('signature_block', {
              id: 'ex_sign',
              marginBottom: 6,
              props: {
                count: 2,
                signer1Prefix: 'ลงชื่อ',
                signer1Role: 'ผู้ตรวจข้อสอบ / เจ้าหน้าที่ผู้จัดทำ',
                signer1Name: '',
                signer1Position: '',
                signer1Date: '',
                signer2Prefix: 'ลงชื่อ',
                signer2Role: 'ประธานกรรมการ / หัวหน้าหน่วยงาน',
                signer2Name: '',
                signer2Position: '',
                signer2Date: '',
              },
            }),
          ],
        },
        pageFooter: {
          visible: true,
          minHeight: 24,
          bgColor: '',
          borderBottom: false,
          padding: 4,
          items: [
            buildElement('divider', { id: 'ex_fdiv', marginBottom: 4, props: { style: 'solid', thickness: 1, color: '#e2e8f0' } }),
            buildElement('page_info', {
              id: 'ex_pf',
              fontSize: 11,
              color: '#64748b',
              marginBottom: 0,
              props: { leftText: '{{org.subtitle}} — รายงานผลการทดสอบและอบรม', showPrintTime: true, showPageNum: true },
            }),
          ],
        },
      },
    };
  }

  if (cat === 'disaster_readiness') {
    return {
      id: 'preset_disaster_readiness',
      label: 'แบบรายงานการตรวจสอบความพร้อมรับมือสาธารณภัย',
      category: 'disaster_readiness',
      mode: 'individual',
      page: {
        size: 'A4',
        orientation: 'portrait',
        marginsMm: { top: 14, right: 14, bottom: 16, left: 14 },
        showGrid: false,
        watermarkText: '',
        fontFamily: 'sarabun',
        baseFontSize: 14,
        primaryColor: '#0f172a',
        accentColor: '#b45309',
        borderColor: '#cbd5e1',
        showPageBorder: true,
      },
      bands: {
        reportHeader: {
          visible: true,
          minHeight: 88,
          bgColor: '',
          borderBottom: true,
          padding: 6,
          items: [
            buildElement('logo', {
              id: 'dr_logo',
              width: '25%',
              align: 'left',
              marginBottom: 4,
              props: { source: 'ddpm', customUrl: '', height: 58, caption: '' },
            }),
            buildElement('heading', {
              id: 'dr_title',
              width: '75%',
              text: 'แบบรายงานผลการตรวจสอบความพร้อมรับมือสาธารณภัย',
              align: 'left',
              fontSize: 17,
              bold: true,
              marginBottom: 2,
            }),
            buildElement('text', {
              id: 'dr_sub',
              text: '{{org.subtitle}} · กลุ่มงานรับผิดชอบ: {{survey.department}}',
              fontSize: 13,
              color: '#475569',
              marginBottom: 4,
            }),
          ],
        },
        pageHeader: {
          visible: true,
          minHeight: 22,
          bgColor: '#fffbeb',
          borderBottom: true,
          padding: 4,
          items: [
            buildElement('field', {
              id: 'dr_ref',
              width: '50%',
              label: 'เลขที่แบบรายงาน',
              text: '{{doc.refNo}}',
              fontSize: 12,
              marginBottom: 0,
            }),
            buildElement('field', {
              id: 'dr_dt',
              width: '50%',
              align: 'right',
              label: 'วันที่รายงาน',
              text: '{{resp.submittedDateThai}}',
              fontSize: 12,
              marginBottom: 0,
            }),
          ],
        },
        details: {
          visible: true,
          minHeight: 260,
          bgColor: '',
          borderBottom: false,
          padding: 6,
          items: [
            buildElement('meta_table', {
              id: 'dr_meta',
              label: 'ข้อมูลภารกิจการตรวจสอบ',
              marginBottom: 10,
              props: { showDescription: true, showCategory: true, showSurveyId: true },
            }),
            buildElement('respondent_table', {
              id: 'dr_resp',
              label: 'ข้อมูลหน่วยงาน / ผู้รายงานสถานการณ์',
              marginBottom: 10,
              props: { showContact: true, showDuration: false, showScore: false, showRefId: true },
            }),
            buildElement('checklist_table', {
              id: 'dr_chk',
              label: 'ตารางรายการตรวจสอบความพร้อม (Readiness Checklist)',
              marginBottom: 10,
              props: { showRemarks: true },
            }),
          ],
        },
        reportFooter: {
          visible: true,
          minHeight: 96,
          bgColor: '',
          borderBottom: false,
          padding: 6,
          items: [
            buildElement('signature_block', {
              id: 'dr_sign',
              marginBottom: 6,
              props: {
                count: 2,
                signer1Prefix: 'ลงชื่อ',
                signer1Role: 'ผู้รายงาน / ผู้ตรวจสอบ',
                signer1Name: '{{resp.name}}',
                signer1Position: '{{resp.position}}',
                signer1Date: '{{resp.submittedDateThai}}',
                signer2Prefix: 'ลงชื่อ',
                signer2Role: 'หัวหน้ากลุ่มงาน / ผู้อำนวยการ',
                signer2Name: '',
                signer2Position: '',
                signer2Date: '',
              },
            }),
          ],
        },
        pageFooter: {
          visible: true,
          minHeight: 24,
          bgColor: '',
          borderBottom: false,
          padding: 4,
          items: [
            buildElement('divider', { id: 'dr_fdiv', marginBottom: 4, props: { style: 'solid', thickness: 1, color: '#e2e8f0' } }),
            buildElement('page_info', {
              id: 'dr_pf',
              fontSize: 11,
              color: '#64748b',
              marginBottom: 0,
              props: { leftText: '{{org.subtitle}} — รายงานความพร้อมรับมือสาธารณภัย', showPrintTime: true, showPageNum: true },
            }),
          ],
        },
      },
    };
  }

  // Default / General Official Government Report
  return {
    id: 'preset_general_gov',
    label: 'แบบรายงานผลการตอบแบบฟอร์มราชการไทย (ทั่วไป)',
    category: 'general',
    mode: 'individual',
    page: {
      size: 'A4',
      orientation: 'portrait',
      marginsMm: { top: 14, right: 14, bottom: 16, left: 14 },
      showGrid: false,
      watermarkText: '',
      fontFamily: 'sarabun',
      baseFontSize: 14,
      primaryColor: '#0f172a',
      accentColor: '#1e3a8a',
      borderColor: '#cbd5e1',
      showPageBorder: false,
    },
    bands: {
      reportHeader: {
        visible: true,
        minHeight: 90,
        bgColor: '',
        borderBottom: true,
        padding: 6,
        items: [
          buildElement('logo', {
            id: 'gen_logo',
            width: '25%',
            align: 'left',
            marginBottom: 4,
            props: { source: 'rayong', customUrl: '', height: 58, caption: '' },
          }),
          buildElement('heading', {
            id: 'gen_title',
            width: '75%',
            text: 'แบบรายงานผลการตอบแบบฟอร์มออนไลน์',
            align: 'left',
            fontSize: 18,
            bold: true,
            marginBottom: 2,
          }),
          buildElement('text', {
            id: 'gen_sub',
            text: '{{org.subtitle}} · ฝ่าย/กลุ่มรับผิดชอบ: {{survey.department}}',
            fontSize: 13,
            color: '#475569',
            marginBottom: 4,
          }),
        ],
      },
      pageHeader: {
        visible: false,
        minHeight: 22,
        bgColor: '',
        borderBottom: true,
        padding: 3,
        items: [
          buildElement('page_info', {
            id: 'gen_ph',
            fontSize: 11,
            color: '#475569',
            marginBottom: 0,
            props: { leftText: '{{survey.title}}', showPrintTime: true, showPageNum: false },
          }),
        ],
      },
      details: {
        visible: true,
        minHeight: 260,
        bgColor: '',
        borderBottom: false,
        padding: 6,
        items: [
          buildElement('meta_table', {
            id: 'gen_meta',
            label: 'ข้อมูลอ้างอิงแบบฟอร์ม',
            marginBottom: 10,
            props: { showDescription: true, showCategory: true, showSurveyId: true },
          }),
          buildElement('respondent_table', {
            id: 'gen_resp',
            label: 'ข้อมูลผู้ส่งแบบฟอร์ม',
            marginBottom: 10,
            props: { showContact: true, showDuration: true, showScore: false, showRefId: true, onlyWhenIndividual: true },
          }),
          buildElement('answers_detail', {
            id: 'gen_ans',
            label: 'รายละเอียดคำตอบรายข้อ',
            marginBottom: 10,
            props: { style: 'table_clean', showExamMeta: false, showNumbers: true, onlyWhenIndividual: true },
          }),
          buildElement('analytics_summary', {
            id: 'gen_stat',
            label: 'สรุปสถิติภาพรวม',
            marginBottom: 8,
            props: { showBars: true, showComments: true, onlyWhenSummary: true },
          }),
        ],
      },
      reportFooter: {
        visible: true,
        minHeight: 96,
        bgColor: '',
        borderBottom: false,
        padding: 6,
        items: [
          buildElement('signature_block', {
            id: 'gen_sign',
            marginBottom: 6,
            props: {
              count: 2,
              signer1Prefix: 'ลงชื่อ',
              signer1Role: 'ผู้จัดทำรายงาน',
              signer1Name: '',
              signer1Position: '',
              signer1Date: '',
              signer2Prefix: 'ลงชื่อ',
              signer2Role: 'ผู้ตรวจทาน / หัวหน้าหน่วยงาน',
              signer2Name: '',
              signer2Position: '',
              signer2Date: '',
            },
          }),
        ],
      },
      pageFooter: {
        visible: true,
        minHeight: 24,
        bgColor: '',
        borderBottom: false,
        padding: 4,
        items: [
          buildElement('divider', { id: 'gen_fdiv', marginBottom: 4, props: { style: 'solid', thickness: 1, color: '#e2e8f0' } }),
          buildElement('page_info', {
            id: 'gen_pf',
            fontSize: 11,
            color: '#64748b',
            marginBottom: 0,
            props: { leftText: '{{org.subtitle}}', showPrintTime: true, showPageNum: true },
          }),
        ],
      },
    },
  };
}

export const REPORT_PRESETS = Object.fromEntries(
  REPORT_CATEGORIES.map((c) => [c.id, buildPresetTemplate(c.id)])
);

export const DEFAULT_REPORT_CONFIG = {
  version: 1,
  templatesByCategory: REPORT_CATEGORIES.reduce((acc, c) => {
    acc[c.id] = buildPresetTemplate(c.id);
    return acc;
  }, {}),
};

export function sanitizeReportElement(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const type = String(raw.type || '').trim();
  if (!ALLOWED_ELEMENT_TYPES.has(type)) return null;
  const props = raw.props && typeof raw.props === 'object' ? raw.props : {};
  const cleanProps = {};
  for (const [k, v] of Object.entries(props)) {
    const safeKey = String(k).replace(/[^a-zA-Z0-9_]/g, '').slice(0, 40);
    if (!safeKey) continue;
    if (typeof v === 'boolean') cleanProps[safeKey] = v;
    else if (typeof v === 'number' && Number.isFinite(v)) cleanProps[safeKey] = rptClamp(v, -1000, 2000, 0);
    else if (Array.isArray(v)) cleanProps[safeKey] = v.slice(0, 12).map((it) => String(it || '').slice(0, 80));
    else if (typeof v === 'string') {
      if (safeKey === 'customUrl' || safeKey.toLowerCase().endsWith('url')) {
        cleanProps[safeKey] = rptSafeUrl(v);
      } else if (safeKey === 'color') {
        cleanProps[safeKey] = rptSafeColor(v, '');
      } else if (safeKey === 'style' && type === 'divider') {
        cleanProps[safeKey] = ALLOWED_DIVIDER_STYLES.has(v) ? v : 'solid';
      } else {
        cleanProps[safeKey] = v.slice(0, 1200);
      }
    }
  }
  const width = ALLOWED_WIDTHS.has(String(raw.width || '')) ? String(raw.width) : '100%';
  const align = ALLOWED_ALIGNS.has(String(raw.align || '')) ? String(raw.align) : 'left';
  const fontFamily = ALLOWED_FONTS.has(String(raw.fontFamily || '')) ? String(raw.fontFamily) : '';
  return {
    id: String(raw.id || rptUid(type)).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || rptUid(type),
    type,
    label: String(raw.label || '').slice(0, 160),
    text: String(raw.text || '').slice(0, 2500),
    width,
    align,
    fontFamily,
    fontSize: raw.fontSize ? Math.round(rptClamp(raw.fontSize, 0, 42, 0)) : 0,
    bold: Boolean(raw.bold),
    italic: Boolean(raw.italic),
    color: rptSafeColor(raw.color, ''),
    bgColor: rptSafeColor(raw.bgColor, ''),
    borderWidth: Math.round(rptClamp(raw.borderWidth, 0, 6, 0)),
    borderStyle: ALLOWED_DIVIDER_STYLES.has(String(raw.borderStyle || '')) ? String(raw.borderStyle) : 'solid',
    borderColor: rptSafeColor(raw.borderColor, ''),
    padding: Math.round(rptClamp(raw.padding, 0, 40, 0)),
    marginBottom: Math.round(rptClamp(raw.marginBottom !== undefined ? raw.marginBottom : 8, 0, 60, 8)),
    visible: raw.visible !== undefined ? Boolean(raw.visible) : true,
    props: cleanProps,
  };
}

export function sanitizeReportTemplate(raw, categoryFallback = 'general') {
  const cat = ALLOWED_CATEGORY_IDS.has(String(raw?.category || ''))
    ? String(raw.category)
    : (ALLOWED_CATEGORY_IDS.has(categoryFallback) ? categoryFallback : 'general');
  const preset = buildPresetTemplate(cat);
  if (!raw || typeof raw !== 'object') return preset;

  const p = raw.page && typeof raw.page === 'object' ? raw.page : {};
  const m = p.marginsMm && typeof p.marginsMm === 'object' ? p.marginsMm : {};
  const cleanPage = {
    size: ALLOWED_SIZES.has(String(p.size || '')) ? String(p.size) : preset.page.size,
    orientation: ALLOWED_ORIENTS.has(String(p.orientation || '')) ? String(p.orientation) : preset.page.orientation,
    marginsMm: {
      top: Math.round(rptClamp(m.top !== undefined ? m.top : preset.page.marginsMm.top, 4, 40, preset.page.marginsMm.top)),
      right: Math.round(rptClamp(m.right !== undefined ? m.right : preset.page.marginsMm.right, 4, 40, preset.page.marginsMm.right)),
      bottom: Math.round(rptClamp(m.bottom !== undefined ? m.bottom : preset.page.marginsMm.bottom, 4, 40, preset.page.marginsMm.bottom)),
      left: Math.round(rptClamp(m.left !== undefined ? m.left : preset.page.marginsMm.left, 4, 40, preset.page.marginsMm.left)),
    },
    showGrid: Boolean(p.showGrid),
    watermarkText: String(p.watermarkText || '').trim().slice(0, 80),
    fontFamily: ALLOWED_FONTS.has(String(p.fontFamily || '')) ? String(p.fontFamily) : preset.page.fontFamily,
    baseFontSize: Math.round(rptClamp(p.baseFontSize !== undefined ? p.baseFontSize : preset.page.baseFontSize, 10, 22, preset.page.baseFontSize)),
    primaryColor: rptSafeHex(p.primaryColor, preset.page.primaryColor),
    accentColor: rptSafeHex(p.accentColor, preset.page.accentColor),
    borderColor: rptSafeHex(p.borderColor, preset.page.borderColor),
    showPageBorder: Boolean(p.showPageBorder),
  };

  const rawBands = raw.bands && typeof raw.bands === 'object' ? raw.bands : {};
  const cleanBands = {};
  for (const bMeta of REPORT_BAND_ORDER) {
    const k = bMeta.key;
    const srcBand = rawBands[k] && typeof rawBands[k] === 'object' ? rawBands[k] : preset.bands[k];
    const items = Array.isArray(srcBand?.items)
      ? srcBand.items.slice(0, 40).map(sanitizeReportElement).filter(Boolean)
      : preset.bands[k].items;
    cleanBands[k] = {
      visible: srcBand?.visible !== undefined ? Boolean(srcBand.visible) : preset.bands[k].visible,
      minHeight: Math.round(rptClamp(srcBand?.minHeight !== undefined ? srcBand.minHeight : preset.bands[k].minHeight, 0, 800, preset.bands[k].minHeight)),
      bgColor: rptSafeColor(srcBand?.bgColor, ''),
      borderBottom: Boolean(srcBand?.borderBottom),
      padding: Math.round(rptClamp(srcBand?.padding !== undefined ? srcBand.padding : (preset.bands[k].padding || 4), 0, 32, 4)),
      items,
    };
  }

  return {
    id: String(raw.id || preset.id).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || preset.id,
    label: String(raw.label || preset.label).trim().slice(0, 140) || preset.label,
    category: cat,
    mode: ALLOWED_MODES.has(String(raw.mode || '')) ? String(raw.mode) : preset.mode,
    page: cleanPage,
    bands: cleanBands,
  };
}

export function sanitizeReportConfig(raw) {
  let obj = raw;
  if (typeof raw === 'string') {
    try { obj = JSON.parse(raw); } catch { obj = {}; }
  }
  if (!obj || typeof obj !== 'object') obj = {};
  const srcMap = obj.templatesByCategory && typeof obj.templatesByCategory === 'object'
    ? obj.templatesByCategory
    : {};
  const templatesByCategory = {};
  for (const c of REPORT_CATEGORIES) {
    templatesByCategory[c.id] = srcMap[c.id]
      ? sanitizeReportTemplate(srcMap[c.id], c.id)
      : buildPresetTemplate(c.id);
  }
  return {
    version: 1,
    templatesByCategory,
  };
}

export function resolveTemplateForSurvey(reportConfig, survey, overrideCategory = '') {
  const cleanCfg = sanitizeReportConfig(reportConfig);
  const catRaw = String(overrideCategory || survey?.category || 'general').trim();
  const cat = ALLOWED_CATEGORY_IDS.has(catRaw) ? catRaw : 'general';
  if (!overrideCategory && survey?.settings?.reportTemplateOverride && typeof survey.settings.reportTemplateOverride === 'object') {
    return sanitizeReportTemplate(survey.settings.reportTemplateOverride, cat);
  }
  return cleanCfg.templatesByCategory[cat] || buildPresetTemplate(cat);
}

export function getFontStackById(fontId) {
  const found = REPORT_FONT_OPTIONS.find((f) => f.id === fontId);
  return found ? found.stack : REPORT_FONT_OPTIONS[0].stack;
}

export function resolveReportLogoSrc(source, customUrl, fallbackLogoUrl) {
  const src = String(source || '').trim().toLowerCase();
  if (src === 'custom') return rptSafeUrl(customUrl) || fallbackLogoUrl || '/images/logo.webp';
  if (src === 'garuda') return '/garuda-authentic-clean.png';
  if (src === 'ddpm') return '/ddpm-logo.svg';
  if (src === 'rayong') return fallbackLogoUrl || '/images/logo.webp';
  if (src === 'none') return '';
  return fallbackLogoUrl || '/images/logo.webp';
}

export function interpretSatisfactionLevel(avg) {
  const n = Number(avg);
  if (!Number.isFinite(n) || n <= 0) return '—';
  if (n >= 4.5) return 'มากที่สุด';
  if (n >= 3.5) return 'มาก';
  if (n >= 2.5) return 'ปานกลาง';
  if (n >= 1.5) return 'น้อย';
  return 'น้อยที่สุด';
}

export function computeSummaryStats(survey, responses, analytics) {
  const list = Array.isArray(responses) ? responses : [];
  const totalResponses = list.length;
  const qStats = Array.isArray(analytics?.questionStats) ? analytics.questionStats : [];
  const ratingAvgs = [];
  const allSdVals = [];
  for (const qs of qStats) {
    if (qs && !qs.isSection && typeof qs.avg === 'number' && Number.isFinite(qs.avg)) {
      ratingAvgs.push(qs.avg);
      if (typeof qs.sd === 'number' && Number.isFinite(qs.sd)) allSdVals.push(qs.sd);
    }
    if (qs && qs.kind === 'matrix' && Array.isArray(qs.matrixSummary)) {
      for (const mr of qs.matrixSummary) {
        if (typeof mr.avg === 'number' && Number.isFinite(mr.avg)) ratingAvgs.push(mr.avg);
      }
    }
  }
  const avgRating = ratingAvgs.length > 0
    ? Number((ratingAvgs.reduce((a, b) => a + b, 0) / ratingAvgs.length).toFixed(2))
    : null;
  const avgSd = allSdVals.length > 0
    ? Number((allSdVals.reduce((a, b) => a + b, 0) / allSdVals.length).toFixed(2))
    : null;

  const scored = list.filter((r) => r && r.totalScore !== null && r.totalScore !== undefined && Number.isFinite(Number(r.totalScore)));
  const avgScore = scored.length > 0
    ? Number((scored.reduce((a, b) => a + Number(b.totalScore), 0) / scored.length).toFixed(2))
    : null;
  const passedCnt = scored.filter((r) => r.isPassed === true).length;
  const passRate = scored.length > 0 ? Math.round((passedCnt / scored.length) * 100) : null;

  return {
    totalResponses,
    avgRating,
    sd: avgSd,
    avgScore,
    passRate,
    levelText: avgRating !== null ? interpretSatisfactionLevel(avgRating) : '—',
  };
}

export function buildTokenMap(ctxData) {
  const s = ctxData?.survey || {};
  const r = ctxData?.selectedResponse || null;
  const b = ctxData?.siteBrand || {};
  const st = ctxData?.stats || {};
  const orgName = b.title || 'ระบบบริหารจัดการเอกสารอิเล็กทรอนิกส์ (EDMS)';
  const orgSub = b.subtitle || 'สำนักงานป้องกันและบรรเทาสาธารณภัยจังหวัดระยอง';
  const orgShort = b.shortSubtitle || 'สนง.ปภ.จังหวัดระยอง';
  const refNo = s.settings?.docRefNo || s.docRefNo || `ปภ.รย/${String(s.id || '').slice(-6).toUpperCase() || '001'}`;
  const recipient = s.settings?.docRecipient || `หัวหน้า${orgShort}`;

  let scoreText = '—';
  let resultLabel = '—';
  if (r && r.totalScore !== null && r.totalScore !== undefined) {
    scoreText = `${r.totalScore}${r.maxScore ? ' / ' + r.maxScore : ''} คะแนน${r.percentage != null ? ' (' + r.percentage + '%)' : ''}`;
    resultLabel = r.isDisqualified ? 'ถูกตัดสิทธิ์' : (r.reviewStatus === 'pending' ? 'รอตรวจอัตนัย' : (r.isPassed === true ? 'ผ่านเกณฑ์' : (r.isPassed === false ? 'ไม่ผ่านเกณฑ์' : 'บันทึกแล้ว')));
  }

  return {
    'org.name': orgName,
    'org.subtitle': orgSub,
    'org.short': orgShort,
    'survey.title': s.title || '—',
    'survey.id': s.id || '—',
    'survey.description': s.description || '—',
    'survey.categoryLabel': s.categoryLabel || s.category || 'ทั่วไป',
    'survey.department': s.department || orgShort,
    'doc.refNo': refNo,
    'doc.recipient': recipient,
    'resp.id': r?.id || '—',
    'resp.name': r?.respondentName || 'ผู้ตอบไม่ระบุชื่อ',
    'resp.department': r?.respondentDepartment || '—',
    'resp.position': r?.respondentPosition || '—',
    'resp.phone': r?.respondentPhone || '—',
    'resp.email': r?.respondentEmail || '—',
    'resp.submittedThai': r?.submittedThai || '—',
    'resp.submittedDateThai': r?.submittedDateThai || ctxData?.generatedDateThai || '—',
    'resp.submittedTimeThai': r?.submittedTimeThai || '—',
    'resp.durationThai': ctxData?.durationThai || '—',
    'resp.scoreText': scoreText,
    'resp.resultLabel': resultLabel,
    'stats.totalResponses': String(st.totalResponses ?? 0),
    'stats.avgScore': st.avgScore !== null && st.avgScore !== undefined ? String(st.avgScore) : '—',
    'stats.avgRating': st.avgRating !== null && st.avgRating !== undefined ? String(st.avgRating) : '—',
    'stats.sd': st.sd !== null && st.sd !== undefined ? String(st.sd) : '—',
    'stats.levelText': st.levelText || '—',
    'stats.passRate': st.passRate !== null && st.passRate !== undefined ? `${st.passRate}%` : '—',
    'now.dateThai': ctxData?.generatedDateThai || '—',
    'now.timeThai': ctxData?.generatedTimeThai || '—',
  };
}

export function interpolateReportTokens(raw, tokenMap) {
  return String(raw == null ? '' : raw).replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (_, k) => {
    return Object.prototype.hasOwnProperty.call(tokenMap, k) ? String(tokenMap[k] ?? '') : '';
  });
}

function detectRsvpSelection(individualItems, resp) {
  const hay = [];
  if (Array.isArray(individualItems)) {
    for (const it of individualItems) {
      if (it && !it.isSection && it.answered) {
        if (it.type === 'rsvp_status' || /ตอบรับ|เข้าร่วม|ยืนยัน/.test(String(it.title || ''))) {
          hay.push(String(it.displayText || ''));
        }
      }
    }
  }
  const joined = hay.join(' ') || String(resp?.rsvpStatus || '');
  if (/มอบหมาย|ผู้แทน|แทน/.test(joined)) return 3;
  if (/ไม่สะดวก|ไม่สามารถ|ไม่เข้าร่วม|ปฏิเสธ/.test(joined)) return 2;
  if (/ยินดี|เข้าร่วม|ยืนยัน|รับทราบ|ตกลง|ไป|ได้/.test(joined)) return 1;
  return 0;
}

function renderReportElementHtml(el, template, ctxData, tokenMap, opts) {
  if (!el || el.visible === false) return '';
  const mode = opts.mode || 'individual';
  if (el.props?.onlyWhenIndividual && mode !== 'individual' && !opts.isDesignMode) return '';
  if (el.props?.onlyWhenSummary && mode !== 'summary' && !opts.isDesignMode) return '';

  const accent = template.page?.accentColor || '#0f172a';
  const primary = template.page?.primaryColor || '#0f172a';
  const borderCol = el.borderColor || template.page?.borderColor || '#cbd5e1';
  const styleParts = [
    `width:${el.width || '100%'}`,
    `box-sizing:border-box`,
    `text-align:${el.align || 'left'}`,
    `margin-bottom:${Number(el.marginBottom ?? 8)}px`,
  ];
  if (el.fontFamily) styleParts.push(`font-family:${getFontStackById(el.fontFamily)}`);
  if (el.fontSize > 0) styleParts.push(`font-size:${el.fontSize}px`);
  if (el.bold) styleParts.push('font-weight:700');
  if (el.italic) styleParts.push('font-style:italic');
  if (el.color) styleParts.push(`color:${el.color}`);
  if (el.bgColor && el.bgColor !== 'transparent') styleParts.push(`background:${el.bgColor}`);
  if (el.borderWidth > 0) styleParts.push(`border:${el.borderWidth}px ${el.borderStyle || 'solid'} ${borderCol}`);
  if (el.padding > 0) styleParts.push(`padding:${el.padding}px`);

  const wrapCls = opts.isDesignMode
    ? `cr-el${opts.selectedId === el.id ? ' is-selected' : ''}`
    : 'cr-view-el';
  const wrapAttr = opts.isDesignMode
    ? ` data-cr-el="${rptEscHtml(el.id)}" data-cr-band="${rptEscHtml(opts.bandKey)}" draggable="true"`
    : '';
  const toolbar = opts.isDesignMode
    ? `<div class="cr-el-bar" aria-hidden="true">
         <span class="cr-el-tag">${rptEscHtml(el.label || el.type)}</span>
         <button type="button" class="cr-el-btn" data-cr-act="up" data-cr-el="${rptEscHtml(el.id)}" title="เลื่อนขึ้น"><i class="bi bi-arrow-up"></i></button>
         <button type="button" class="cr-el-btn" data-cr-act="down" data-cr-el="${rptEscHtml(el.id)}" title="เลื่อนลง"><i class="bi bi-arrow-down"></i></button>
         <button type="button" class="cr-el-btn" data-cr-act="dup" data-cr-el="${rptEscHtml(el.id)}" title="ทำซ้ำ"><i class="bi bi-copy"></i></button>
         <button type="button" class="cr-el-btn is-del" data-cr-act="del" data-cr-el="${rptEscHtml(el.id)}" title="ลบ"><i class="bi bi-trash3"></i></button>
       </div>`
    : '';

  const s = ctxData?.survey || {};
  const r = ctxData?.selectedResponse || null;
  const indItems = Array.isArray(ctxData?.individualItems) ? ctxData.individualItems : [];
  const analytics = ctxData?.analytics || {};
  const stats = ctxData?.stats || {};
  let inner = '';

  switch (el.type) {
    case 'logo': {
      const logoSrc = resolveReportLogoSrc(el.props?.source, el.props?.customUrl, ctxData?.reportLogoUrl);
      const h = rptClamp(el.props?.height, 28, 140, 64);
      const cap = el.props?.caption ? `<div class="cr-logo-cap">${rptEscHtml(interpolateReportTokens(el.props.caption, tokenMap))}</div>` : '';
      inner = logoSrc
        ? `<div class="cr-logo-wrap" style="text-align:${el.align || 'center'};"><img src="${rptEscHtml(logoSrc)}" alt="ตราหน่วยงาน" style="height:${h}px;max-width:100%;object-fit:contain;" onerror="this.style.display='none'">${cap}</div>`
        : `<div class="cr-muted-box">ไม่แสดงโลโก้</div>`;
      break;
    }
    case 'heading': {
      const txt = interpolateReportTokens(el.text || '{{survey.title}}', tokenMap);
      inner = `<h1 class="cr-heading" style="color:${el.color || primary};margin:0;line-height:1.28;">${rptEscHtml(txt)}</h1>`;
      break;
    }
    case 'text': {
      const txt = interpolateReportTokens(el.text || '', tokenMap);
      const indent = el.props?.indent ? 'text-indent:2.2em;' : '';
      inner = `<div class="cr-text" style="white-space:pre-line;line-height:1.65;${indent}">${rptEscHtml(txt)}</div>`;
      break;
    }
    case 'field': {
      const lbl = el.label ? `<span class="cr-field-lbl">${rptEscHtml(el.label)}:</span> ` : '';
      const val = interpolateReportTokens(el.text || '', tokenMap);
      inner = `<div class="cr-field">${lbl}<span class="cr-field-val">${rptEscHtml(val)}</span></div>`;
      break;
    }
    case 'divider': {
      const st = ALLOWED_DIVIDER_STYLES.has(el.props?.style) ? el.props.style : 'solid';
      const th = rptClamp(el.props?.thickness, 1, 6, 1);
      const col = el.props?.color || borderCol;
      inner = `<hr style="border:0;border-top:${th}px ${st} ${rptEscHtml(col)};margin:4px 0;">`;
      break;
    }
    case 'spacer': {
      const h = rptClamp(el.props?.height, 4, 200, 20);
      inner = `<div style="height:${h}px;">${opts.isDesignMode ? `<span class="cr-spacer-hint">ช่องว่าง ${h}px</span>` : ''}</div>`;
      break;
    }
    case 'page_break': {
      inner = opts.isDesignMode
        ? `<div class="cr-page-break-hint"><i class="bi bi-file-break"></i> ตัวแบ่งหน้า (Page Break)</div>`
        : `<div class="cr-page-break" style="page-break-before:always;break-before:page;"></div>`;
      break;
    }
    case 'page_info': {
      const leftTxt = interpolateReportTokens(el.props?.leftText || '{{org.subtitle}}', tokenMap);
      const parts = [];
      if (el.props?.showPrintTime !== false) parts.push(`พิมพ์เมื่อ ${tokenMap['now.dateThai']} ${tokenMap['now.timeThai']} น.`);
      if (el.props?.showPageNum !== false) parts.push(`<span class="cr-page-num">หน้า 1 / 1</span>`);
      inner = `<div class="cr-page-info"><span>${rptEscHtml(leftTxt)}</span><span>${parts.join(' · ')}</span></div>`;
      break;
    }
    case 'meta_table': {
      const rows = [
        `<tr><th>ชื่อเรื่อง / แบบฟอร์ม</th><td colspan="3"><strong>${rptEscHtml(s.title || '—')}</strong></td></tr>`,
      ];
      if (el.props?.showCategory !== false || el.props?.showSurveyId !== false) {
        rows.push(`<tr><th>หมวดหมู่</th><td>${rptEscHtml(s.categoryLabel || s.category || '—')}</td><th>รหัสแบบฟอร์ม</th><td class="cr-mono">${rptEscHtml(s.id || '—')}</td></tr>`);
      }
      if (el.props?.showDescription !== false) {
        rows.push(`<tr><th>คำชี้แจง / วัตถุประสงค์</th><td colspan="3">${rptEscHtml(s.description || '—')}</td></tr>`);
      }
      inner = `<table class="cr-table cr-meta-table"><tbody>${rows.join('')}</tbody></table>`;
      break;
    }
    case 'respondent_table': {
      const titleBar = el.label ? `<div class="cr-sec-title" style="border-left-color:${rptEscHtml(accent)};">${rptEscHtml(el.label)}</div>` : '';
      if (!r) {
        inner = `${titleBar}<div class="cr-muted-box">ยังไม่มีข้อมูลผู้ตอบแบบฟอร์ม (แสดงตัวอย่างโครงสร้าง)</div>`;
      } else {
        const rows = [
          `<tr><th>ชื่อ-นามสกุล</th><td><strong>${rptEscHtml(r.respondentName || 'ผู้ตอบไม่ระบุชื่อ')}</strong></td><th>หน่วยงาน / สังกัด</th><td>${rptEscHtml(r.respondentDepartment || '—')}</td></tr>`,
          `<tr><th>ตำแหน่ง</th><td>${rptEscHtml(r.respondentPosition || '—')}</td><th>${el.props?.showRefId !== false ? 'รหัสอ้างอิงคำตอบ' : 'วันที่ส่ง'}</th><td class="cr-mono">${rptEscHtml(el.props?.showRefId !== false ? (r.id || '—') : (r.submittedThai || '—'))}</td></tr>`,
        ];
        if (el.props?.showContact !== false && (r.respondentPhone || r.respondentEmail)) {
          rows.push(`<tr><th>เบอร์โทรศัพท์</th><td>${rptEscHtml(r.respondentPhone || '—')}</td><th>อีเมล</th><td>${rptEscHtml(r.respondentEmail || '—')}</td></tr>`);
        }
        if (el.props?.showDuration !== false) {
          rows.push(`<tr><th>วันเวลาที่ส่ง (พ.ศ.)</th><td>${rptEscHtml(r.submittedThai || '—')}</td><th>เวลาที่ใช้ตอบ</th><td>${rptEscHtml(tokenMap['resp.durationThai'])}</td></tr>`);
        }
        if (el.props?.showScore && r.totalScore !== null && r.totalScore !== undefined) {
          rows.push(`<tr><th>คะแนนที่ได้</th><td class="cr-num"><strong>${rptEscHtml(tokenMap['resp.scoreText'])}</strong></td><th>ผลการประเมิน</th><td><strong>${rptEscHtml(tokenMap['resp.resultLabel'])}</strong></td></tr>`);
        }
        inner = `${titleBar}<table class="cr-table cr-meta-table"><tbody>${rows.join('')}</tbody></table>`;
      }
      break;
    }
    case 'rsvp_box': {
      const heading = el.props?.heading || 'ผลการตอบรับเข้าร่วม / ยืนยันการดำเนินการ';
      const opt1 = el.props?.option1 || 'ยินดีเข้าร่วมด้วยตนเอง / รับทราบและยืนยันการดำเนินการ';
      const opt2 = el.props?.option2 || 'ไม่สามารถเข้าร่วมได้';
      const opt3 = el.props?.option3 || 'มอบหมายผู้แทนเข้าร่วมแทน';
      const sel = detectRsvpSelection(indItems, r);
      const box = (idx, txt) => `<div class="cr-rsvp-opt"><span class="cr-chk${sel === idx ? ' is-checked' : ''}">${sel === idx ? '&#10003;' : ''}</span><span>${rptEscHtml(txt)}</span></div>`;
      inner = `<div class="cr-rsvp-box" style="border-color:${rptEscHtml(borderCol)};">
        <div class="cr-rsvp-head" style="color:${rptEscHtml(primary)};">${rptEscHtml(heading)}</div>
        ${box(1, opt1)}
        ${box(2, opt2)}
        ${box(3, opt3)}
      </div>`;
      break;
    }
    case 'kpi_strip': {
      const metrics = Array.isArray(el.props?.metrics) && el.props.metrics.length
        ? el.props.metrics
        : ['totalResponses', 'avgRating', 'sd', 'levelText'];
      const meta = {
        totalResponses: { label: 'ผู้ตอบทั้งหมด (คน)', val: stats.totalResponses ?? 0 },
        avgRating: { label: 'ค่าเฉลี่ยรวม (เต็ม 5)', val: stats.avgRating !== null && stats.avgRating !== undefined ? stats.avgRating.toFixed(2) : '—' },
        sd: { label: 'ส่วนเบี่ยงเบน (S.D.)', val: stats.sd !== null && stats.sd !== undefined ? stats.sd.toFixed(2) : '—' },
        levelText: { label: 'ระดับผลประเมิน', val: stats.levelText || '—' },
        avgScore: { label: 'คะแนนเฉลี่ย', val: stats.avgScore !== null && stats.avgScore !== undefined ? stats.avgScore : '—' },
        passRate: { label: 'อัตราผ่านเกณฑ์', val: stats.passRate !== null && stats.passRate !== undefined ? `${stats.passRate}%` : '—' },
        scoreOrStatus: { label: 'สถานะผลลัพธ์', val: r ? tokenMap['resp.resultLabel'] : (stats.passRate != null ? `ผ่าน ${stats.passRate}%` : '—') },
      };
      const cards = metrics.slice(0, 4).map((mk) => {
        const m = meta[mk] || { label: mk, val: '—' };
        return `<div class="cr-kpi-cell"><div class="cr-kpi-val" style="color:${rptEscHtml(accent)};">${rptEscHtml(m.val)}</div><div class="cr-kpi-lbl">${rptEscHtml(m.label)}</div></div>`;
      }).join('');
      inner = `<div class="cr-kpi-grid" style="grid-template-columns:repeat(${Math.min(4, Math.max(1, metrics.length))},minmax(0,1fr));">${cards}</div>`;
      break;
    }
    case 'answers_detail': {
      const titleBar = el.label ? `<div class="cr-sec-title" style="border-left-color:${rptEscHtml(accent)};">${rptEscHtml(el.label)}</div>` : '';
      if (!r || !indItems.length) {
        inner = `${titleBar}<div class="cr-muted-box">${r ? 'แบบฟอร์มนี้ยังไม่มีรายการคำถาม' : 'ยังไม่มีคำตอบรายบุคคล — เลือกผู้ตอบจากแถบด้านบนเพื่อดูข้อมูลจริง'}</div>`;
        break;
      }
      const rows = indItems.map((it) => {
        if (it.isSection) {
          return `<tr class="cr-row-section"><td colspan="${el.props?.showExamMeta ? 3 : 2}">${rptEscHtml(it.title)}</td></tr>`;
        }
        let valHtml = '—';
        if (it.answered) {
          if (it.kind === 'image' && it.imageSrc) {
            valHtml = `<img src="${rptEscHtml(it.imageSrc)}" alt="ลายมือชื่อ" style="max-height:70px;border:1px solid #cbd5e1;padding:2px;background:#fff;">`;
          } else if (it.kind === 'matrix' && Array.isArray(it.matrixRows)) {
            valHtml = it.matrixRows.map((mr) => `<div>• ${rptEscHtml(mr.label)}: <strong>${rptEscHtml(mr.colLabel || mr.value)}</strong></div>`).join('');
          } else if (Array.isArray(it.selectedList) && it.selectedList.length) {
            valHtml = it.selectedList.map((o) => `<div>☑ ${rptEscHtml(o)}</div>`).join('');
          } else if (Array.isArray(it.rankingItems) && it.rankingItems.length) {
            valHtml = it.rankingItems.map((rk, idx) => `<div>${idx + 1}. ${rptEscHtml(rk)}</div>`).join('');
          } else {
            valHtml = `<span style="white-space:pre-line;">${rptEscHtml(it.displayText || '—')}</span>`;
          }
        } else {
          valHtml = '<span style="color:#94a3b8;">— ไม่ได้ระบุคำตอบ —</span>';
        }
        const eg = it.examGrade || (r.questionResults && it.id ? r.questionResults[it.id] : null);
        const scoreCell = el.props?.showExamMeta
          ? `<td class="cr-num" style="width:110px;">${eg ? `${rptEscHtml(eg.earnedPoints ?? 0)}/${rptEscHtml(eg.maxPoints ?? 0)}` : '—'}</td>`
          : '';
        return `<tr><td style="width:42%;vertical-align:top;"><strong>${el.props?.showNumbers !== false ? `${rptEscHtml(it.num)}. ` : ''}${rptEscHtml(it.title)}</strong></td><td style="vertical-align:top;">${valHtml}</td>${scoreCell}</tr>`;
      }).join('');
      const headCols = el.props?.showExamMeta
        ? '<th>ข้อคำถาม</th><th>คำตอบ</th><th style="width:110px;text-align:right;">คะแนน</th>'
        : '<th>ข้อคำถาม</th><th>คำตอบ</th>';
      inner = `${titleBar}<table class="cr-table"><thead><tr>${headCols}</tr></thead><tbody>${rows}</tbody></table>`;
      break;
    }
    case 'checklist_table': {
      const titleBar = el.label ? `<div class="cr-sec-title" style="border-left-color:${rptEscHtml(accent)};">${rptEscHtml(el.label)}</div>` : '';
      const qList = indItems.filter((it) => !it.isSection);
      if (!qList.length) {
        inner = `${titleBar}<div class="cr-muted-box">ยังไม่มีรายการตรวจสอบในแบบฟอร์มนี้</div>`;
        break;
      }
      const rows = qList.map((it) => {
        const txt = String(it.displayText || '');
        const isReady = /พร้อม|ครบ|ผ่าน|มี|ได้|ปกติ|ดำเนินการแล้ว/.test(txt) && !/ไม่พร้อม|ไม่ครบ|ไม่ผ่าน|ไม่มี|ขาด/.test(txt);
        const isNotReady = /ไม่พร้อม|ไม่ครบ|ไม่ผ่าน|ไม่มี|ขาด|ชำรุด/.test(txt);
        const statusBadge = !it.answered ? '—' : (isReady ? '<span class="cr-tag-ok">✓ พร้อม</span>' : (isNotReady ? '<span class="cr-tag-err">✕ ต้องแก้ไข</span>' : '<span class="cr-tag-neu">บันทึกแล้ว</span>'));
        return `<tr><td style="width:38px;text-align:center;" class="cr-num">${rptEscHtml(it.num)}</td><td>${rptEscHtml(it.title)}</td><td style="width:28%;">${rptEscHtml(it.answered ? txt : '—')}</td><td style="width:110px;text-align:center;">${statusBadge}</td></tr>`;
      }).join('');
      inner = `${titleBar}<table class="cr-table"><thead><tr><th style="width:38px;">ที่</th><th>รายการตรวจสอบ</th><th style="width:28%;">ผลการตรวจสอบ</th><th style="width:110px;text-align:center;">สถานะ</th></tr></thead><tbody>${rows}</tbody></table>`;
      break;
    }
    case 'analytics_summary': {
      const titleBar = el.label ? `<div class="cr-sec-title" style="border-left-color:${rptEscHtml(accent)};">${rptEscHtml(el.label)}</div>` : '';
      const qStats = Array.isArray(analytics?.questionStats) ? analytics.questionStats : [];
      if (!qStats.length) {
        inner = `${titleBar}<div class="cr-muted-box">ยังไม่มีข้อมูลสถิติรวม (แสดงเมื่อมีคำถามและผู้ตอบแบบฟอร์ม)</div>`;
        break;
      }
      const blocks = qStats.map((qs, idx) => {
        if (qs.isSection) return `<div class="cr-sec-divider">${rptEscHtml(qs.title)}</div>`;
        if (qs.kind === 'matrix' && Array.isArray(qs.matrixSummary)) {
          const mRows = qs.matrixSummary.map((mr) => {
            const pct = mr.avg != null ? Math.min(100, Math.round((mr.avg / 5) * 100)) : 0;
            return `<tr><td>${rptEscHtml(mr.label)}</td><td class="cr-num" style="width:70px;">${rptEscHtml(mr.count)}</td><td class="cr-num" style="width:70px;"><strong>${mr.avg != null ? mr.avg.toFixed(2) : '—'}</strong></td><td style="width:130px;"><div class="cr-bar-track"><div class="cr-bar-fill" style="width:${pct}%;background:${rptEscHtml(accent)};"></div></div></td><td style="width:90px;text-align:center;">${rptEscHtml(interpretSatisfactionLevel(mr.avg))}</td></tr>`;
          }).join('');
          return `<div class="cr-stat-block"><div class="cr-stat-q">${rptEscHtml(qs.title)}</div><table class="cr-table"><thead><tr><th>ประเด็นการประเมิน</th><th style="width:70px;text-align:right;">n</th><th style="width:70px;text-align:right;">เฉลี่ย</th><th style="width:130px;">สัดส่วน</th><th style="width:90px;text-align:center;">ระดับ</th></tr></thead><tbody>${mRows}</tbody></table></div>`;
        }
        if (Array.isArray(qs.distribution) && qs.distribution.length > 0) {
          const dRows = qs.distribution.map((d) => `<tr><td>${rptEscHtml(d.label)}</td><td class="cr-num" style="width:66px;">${rptEscHtml(d.count)}</td><td class="cr-num" style="width:66px;">${rptEscHtml(d.pct)}%</td>${el.props?.showBars !== false ? `<td style="width:140px;"><div class="cr-bar-track"><div class="cr-bar-fill" style="width:${Math.min(100, Math.max(0, Number(d.pct || 0)))}%;background:${rptEscHtml(accent)};"></div></div></td>` : ''}</tr>`).join('');
          const avgMeta = qs.avg != null ? ` · ค่าเฉลี่ย ${qs.avg}${qs.sd != null ? ` (S.D. ${qs.sd})` : ''} · ระดับ${interpretSatisfactionLevel(qs.avg)}` : '';
          return `<div class="cr-stat-block"><div class="cr-stat-q">${rptEscHtml(qs.title)} <span class="cr-stat-meta">(ตอบ ${qs.answeredCount || 0} คน${rptEscHtml(avgMeta)})</span></div><table class="cr-table"><thead><tr><th>ตัวเลือก / ระดับ</th><th style="width:66px;text-align:right;">จำนวน</th><th style="width:66px;text-align:right;">ร้อยละ</th>${el.props?.showBars !== false ? '<th style="width:140px;">กราฟแท่ง</th>' : ''}</tr></thead><tbody>${dRows}</tbody></table></div>`;
        }
        if (el.props?.showComments !== false && Array.isArray(qs.samples) && qs.samples.length > 0) {
          return `<div class="cr-stat-block"><div class="cr-stat-q">${rptEscHtml(qs.title)} <span class="cr-stat-meta">(ข้อเสนอแนะ ${qs.answeredCount || 0} รายการ)</span></div><ul class="cr-comments">${qs.samples.slice(0, 12).map((txt) => `<li>${rptEscHtml(txt)}</li>`).join('')}</ul></div>`;
        }
        return '';
      }).join('');
      inner = `${titleBar}${blocks || '<div class="cr-muted-box">ยังไม่มีคำตอบสำหรับสร้างกราฟสรุป</div>'}`;
      break;
    }
    case 'signature_block': {
      const count = Number(el.props?.count) === 1 ? 1 : 2;
      const cell = (n) => {
        const prefix = el.props?.[`signer${n}Prefix`] || 'ลงชื่อ';
        const role = el.props?.[`signer${n}Role`] || (n === 1 ? 'ผู้จัดทำรายงาน' : 'ผู้ตรวจทาน / หัวหน้าหน่วยงาน');
        const name = interpolateReportTokens(el.props?.[`signer${n}Name`] || '', tokenMap);
        const pos = interpolateReportTokens(el.props?.[`signer${n}Position`] || '', tokenMap);
        const dt = interpolateReportTokens(el.props?.[`signer${n}Date`] || '', tokenMap);
        return `<td class="cr-sign-cell">
          <div class="cr-sign-line">(${rptEscHtml(prefix)}) ................................................... ${n === 1 && count === 1 ? '' : ''}</div>
          <div>(${name ? rptEscHtml(name) : '...................................................'})</div>
          <div class="cr-sign-role">${pos ? rptEscHtml(pos) : rptEscHtml(role)}</div>
          <div class="cr-sign-date">วันที่ ${dt ? rptEscHtml(dt) : '.......... เดือน ...................... พ.ศ. ..........'}</div>
        </td>`;
      };
      inner = `<table class="cr-sign-table"><tbody><tr>${count === 1 ? (el.props?.align === 'right' ? '<td style="width:45%;"></td>' + cell(1) : cell(1)) : cell(1) + cell(2)}</tr></tbody></table>`;
      break;
    }
    case 'qr_verify': {
      const note = interpolateReportTokens(el.props?.note || 'รหัสอ้างอิงเอกสาร {{resp.id}}', tokenMap);
      const refCode = r?.id || s.id || 'EDMS-REF';
      inner = `<div class="cr-qr-box">
        <div class="cr-qr-badge"><i class="bi bi-qr-code"></i></div>
        <div>
          <div class="cr-qr-title">เอกสารยืนยันระบบ EDMS</div>
          <div class="cr-qr-sub">${rptEscHtml(note)}</div>
          <div class="cr-mono" style="font-size:11px;color:#475569;">REF: ${rptEscHtml(refCode)}</div>
        </div>
      </div>`;
      break;
    }
    default:
      inner = `<div class="cr-muted-box">${rptEscHtml(el.type)}</div>`;
  }

  return `<div class="${wrapCls}"${wrapAttr} style="${rptEscHtml(styleParts.join(';'))}">${toolbar}${inner}</div>`;
}

export function renderCrystalReportHtml(templateInput, ctxData, opts = {}) {
  const template = sanitizeReportTemplate(templateInput, ctxData?.survey?.category || 'general');
  const mode = opts.mode && opts.mode !== 'auto'
    ? opts.mode
    : (template.mode === 'auto'
        ? (ctxData?.selectedResponse ? 'individual' : 'summary')
        : (template.mode || 'individual'));
  const stats = ctxData?.stats || computeSummaryStats(ctxData?.survey, ctxData?.responses, ctxData?.analytics);
  const fullCtx = { ...ctxData, stats };
  const tokenMap = buildTokenMap(fullCtx);
  const p = template.page;
  const fontStack = getFontStackById(p.fontFamily);
  const isWord = Boolean(opts.isWordDownload);
  const isDesignMode = Boolean(opts.isDesignMode);

  const paperStyle = [
    `font-family:${fontStack}`,
    `font-size:${p.baseFontSize}px`,
    `color:${p.primaryColor}`,
    `padding:${p.marginsMm.top}mm ${p.marginsMm.right}mm ${p.marginsMm.bottom}mm ${p.marginsMm.left}mm`,
    p.showPageBorder ? `border:1px solid ${p.borderColor}` : '',
  ].filter(Boolean).join(';');

  const watermarkHtml = (p.watermarkText && !isWord)
    ? `<div class="cr-watermark" aria-hidden="true">${Array.from({ length: 6 }).map(() => `<span>${rptEscHtml(p.watermarkText)}</span>`).join('')}</div>`
    : '';

  const bandsHtml = REPORT_BAND_ORDER.map((bMeta) => {
    const band = template.bands[bMeta.key];
    if (!band) return '';
    if (!band.visible && !isDesignMode) return '';
    const bStyle = [
      `min-height:${band.minHeight || 0}px`,
      `padding:${band.padding ?? 4}px`,
      band.bgColor && band.bgColor !== 'transparent' ? `background:${band.bgColor}` : '',
      band.borderBottom ? `border-bottom:1px solid ${p.borderColor}` : '',
    ].filter(Boolean).join(';');
    const itemsHtml = band.items.map((el) =>
      renderReportElementHtml(el, template, fullCtx, tokenMap, {
        ...opts,
        mode,
        bandKey: bMeta.key,
      })
    ).join('');
    const bandCls = isDesignMode
      ? `cr-band${!band.visible ? ' is-hidden' : ''}${opts.selectedBand === bMeta.key && !opts.selectedId ? ' is-selected' : ''}`
      : `cr-view-band cr-band-${bMeta.key}`;
    const bandHead = isDesignMode
      ? `<div class="cr-band-head" data-cr-select-band="${bMeta.key}">
           <span><i class="bi bi-grip-horizontal"></i> ${rptEscHtml(bMeta.label)}${!band.visible ? ' (ซ่อน)' : ''}</span>
           <span class="cr-band-actions">
             <button type="button" class="cr-band-btn" data-cr-band-toggle="${bMeta.key}" title="แสดง/ซ่อน"><i class="bi ${band.visible ? 'bi-eye' : 'bi-eye-slash'}"></i></button>
           </span>
         </div>`
      : '';
    return `<section class="${bandCls}" data-cr-band-drop="${bMeta.key}" style="${rptEscHtml(bStyle)}">
      ${bandHead}
      <div class="cr-band-body">${itemsHtml || (isDesignMode ? '<div class="cr-drop-empty">คลิกหรือลากคอมโพเนนต์จากแถบซ้ายมาวางในส่วนนี้</div>' : '')}</div>
    </section>`;
  }).join('');

  return `<div class="cr-paper-inner${p.showGrid && isDesignMode ? ' has-grid' : ''}${p.orientation === 'landscape' ? ' is-landscape' : ''}" data-cr-size="${rptEscHtml(p.size)}" style="${rptEscHtml(paperStyle)}">${watermarkHtml}<div class="cr-paper-flow">${bandsHtml}</div></div>`;
}
