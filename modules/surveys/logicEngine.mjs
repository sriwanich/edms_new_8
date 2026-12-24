/**
 * SurveyKing-Compatible Survey Logic Engine (Pure JS, Zero eval/new Function)
 * Supports:
 * - Display Logic (show / hide / visibleRule)
 * - Dynamic Required Logic (require / requiredRule)
 * - Skip & Jump Logic (jump_to / jumpRule)
 * - Early Finish / Disqualify Logic (finish / finishRule)
 * - Custom Validation Logic (validate / validateRule)
 * - Auto-Calculation Logic (calculate — Excel-like safe formulas)
 * - Text Replacement / Piping ({{q_id}}, {q_id}, replaceTextRule)
 * - Post-Submit Conditional Redirect Logic (redirectRules / settings.redirectUrl)
 * - Logic Graph Analysis & Cycle Detection (analyzeSurveyLogic)
 * - Exam / Quiz Auto-Scoring (calculateExamScore)
 */

export const LOGIC_OPERATORS = [
  { value: 'equals', label: 'เท่ากับ (=)' },
  { value: 'not_equals', label: 'ไม่เท่ากับ (≠)' },
  { value: 'contains', label: 'มีข้อความ / เลือกตัวเลือก' },
  { value: 'not_contains', label: 'ไม่มีข้อความ / ไม่ได้เลือก' },
  { value: 'starts_with', label: 'ขึ้นต้นด้วย' },
  { value: 'ends_with', label: 'ลงท้ายด้วย' },
  { value: 'gt', label: 'มากกว่า (>)' },
  { value: 'gte', label: 'มากกว่าหรือเท่ากับ (≥)' },
  { value: 'lt', label: 'น้อยกว่า (<)' },
  { value: 'lte', label: 'น้อยกว่าหรือเท่ากับ (≤)' },
  { value: 'is_empty', label: 'เว้นว่าง / ยังไม่ตอบ' },
  { value: 'is_not_empty', label: 'มีคำตอบแล้ว' },
  { value: 'in', label: 'อยู่ในรายการ (คั่นด้วย ,)' },
  { value: 'not_in', label: 'ไม่อยู่ในรายการ (คั่นด้วย ,)' },
  { value: 'regex', label: 'ตรงตามรูปแบบ (Regex)' },
];

export const LOGIC_ACTIONS = [
  { value: 'show', label: 'แสดงคำถามนี้ (Show)' },
  { value: 'hide', label: 'ซ่อนคำถามนี้ (Hide)' },
  { value: 'require', label: 'บังคับให้ตอบ (Require)' },
  { value: 'jump_to', label: 'กระโดดไปข้ออื่น (Jump To)' },
  { value: 'finish', label: 'จบแบบสำรวจทันที (Finish)' },
  { value: 'validate', label: 'ตรวจสอบเงื่อนไข (Validate)' },
  { value: 'calculate', label: 'คำนวณค่าอัตโนมัติ (Calculate)' },
];

export const FORMULA_FUNCTIONS_DOC = [
  { name: 'IF', sig: 'IF(cond, thenVal, elseVal)', desc: 'คืนค่าตามเงื่อนไข' },
  { name: 'AND', sig: 'AND(c1, c2, ...)', desc: 'จริงเมื่อทุกเงื่อนไขเป็นจริง' },
  { name: 'OR', sig: 'OR(c1, c2, ...)', desc: 'จริงเมื่อมีอย่างน้อย 1 เงื่อนไขเป็นจริง' },
  { name: 'NOT', sig: 'NOT(cond)', desc: 'กลับค่าตรรกะ' },
  { name: 'SUM', sig: 'SUM(a, b, ...)', desc: 'ผลรวมตัวเลข' },
  { name: 'AVERAGE', sig: 'AVERAGE(a, b, ...)', desc: 'ค่าเฉลี่ย' },
  { name: 'MIN', sig: 'MIN(a, b, ...)', desc: 'ค่าต่ำสุด' },
  { name: 'MAX', sig: 'MAX(a, b, ...)', desc: 'ค่าสูงสุด' },
  { name: 'ROUND', sig: 'ROUND(num, digits)', desc: 'ปัดทศนิยม' },
  { name: 'ABS', sig: 'ABS(num)', desc: 'ค่าสัมบูรณ์' },
  { name: 'COUNT', sig: 'COUNT(a, b, ...)', desc: 'นับจำนวนที่มีคำตอบ' },
  { name: 'CONCAT', sig: 'CONCAT(a, b, ...)', desc: 'เชื่อมข้อความ' },
  { name: 'CONTAINS', sig: 'CONTAINS(val, search)', desc: 'ตรวจสอบว่ามีข้อความ/ตัวเลือก' },
  { name: 'ISEMPTY', sig: 'ISEMPTY(val)', desc: 'ตรวจสอบว่าว่างหรือไม่' },
  { name: 'LEN', sig: 'LEN(text)', desc: 'ความยาวข้อความ' },
  { name: 'COALESCE', sig: 'COALESCE(a, b, ...)', desc: 'คืนค่าแรกที่ไม่ว่าง' },
];

function isBlank(val) {
  if (val === null || val === undefined) return true;
  if (typeof val === 'string') return val.trim() === '';
  if (Array.isArray(val)) return val.length === 0 || val.every(isBlank);
  if (typeof val === 'object') {
    const keys = Object.keys(val);
    return keys.length === 0 || keys.every((k) => isBlank(val[k]));
  }
  return false;
}

function toNum(val) {
  if (typeof val === 'number') return Number.isFinite(val) ? val : NaN;
  if (typeof val === 'boolean') return val ? 1 : 0;
  if (val === null || val === undefined) return NaN;
  const s = String(val).replace(/,/g, '').trim();
  if (s === '') return NaN;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

function toText(val) {
  if (val === null || val === undefined) return '';
  if (Array.isArray(val)) return val.map(toText).filter(Boolean).join(', ');
  if (typeof val === 'object') {
    if (val.district || val.subdistrict) {
      return [val.district, val.subdistrict].filter(Boolean).join(' / ');
    }
    if (val.name || val.dept || val.department || val.position) {
      return [val.name, val.position, val.dept || val.department].filter(Boolean).join(' ');
    }
    return Object.values(val).map(toText).filter(Boolean).join(', ');
  }
  return String(val);
}

function toBool(val) {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val !== 0 && !Number.isNaN(val);
  if (val === null || val === undefined) return false;
  if (Array.isArray(val)) return val.length > 0;
  if (typeof val === 'object') return !isBlank(val);
  const s = String(val).trim().toLowerCase();
  if (s === '' || s === 'false' || s === '0' || s === 'no' || s === 'null' || s === 'undefined') return false;
  return true;
}

function flattenArgs(args) {
  const out = [];
  for (const a of args) {
    if (Array.isArray(a)) {
      for (const item of a) out.push(item);
    } else {
      out.push(a);
    }
  }
  return out;
}

function matchOptionText(answer, targetText) {
  const needle = String(targetText ?? '').trim().toLowerCase();
  if (!needle) return false;
  if (Array.isArray(answer)) {
    return answer.some((item) => {
      const s = toText(item).trim().toLowerCase();
      return s === needle || s.includes(needle);
    });
  }
  const s = toText(answer).trim().toLowerCase();
  return s === needle || s.includes(needle);
}

export function resolveVariable(ref, answers, questionMap) {
  const cleanRef = String(ref || '').trim();
  if (!cleanRef) return '';

  // Support SurveyKing option-check syntax: {q_id:optionText} -> boolean
  const colonIdx = cleanRef.indexOf(':');
  if (colonIdx > 0) {
    const qid = cleanRef.slice(0, colonIdx).trim();
    const optNeedle = cleanRef.slice(colonIdx + 1).trim();
    const val = answers ? answers[qid] : undefined;
    return matchOptionText(val, optNeedle);
  }

  // Support dotted sub-property: {q_matrix.row_id} or {q_contact.name} or {q_id.score}
  const dotIdx = cleanRef.indexOf('.');
  if (dotIdx > 0) {
    const qid = cleanRef.slice(0, dotIdx).trim();
    const subKey = cleanRef.slice(dotIdx + 1).trim();
    const val = answers ? answers[qid] : undefined;
    if (subKey === 'score') {
      const n = toNum(val);
      if (Number.isFinite(n)) return n;
      const q = questionMap?.get(qid);
      if (q && Array.isArray(q.options)) {
        const matched = q.options.find((o) => {
          if (typeof o === 'string') return o === toText(val);
          return String(o?.id || '') === toText(val) || String(o?.text || o?.label || o?.value || '') === toText(val);
        });
        if (matched && typeof matched === 'object' && matched.score !== undefined) {
          return toNum(matched.score) || 0;
        }
      }
      return 0;
    }
    if (subKey === 'text' || subKey === 'label') return toText(val);
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      return val[subKey] !== undefined ? val[subKey] : '';
    }
    return '';
  }

  return answers && answers[cleanRef] !== undefined ? answers[cleanRef] : '';
}

// ─── Safe Recursive-Descent Formula Tokenizer & Parser (Zero eval) ─────────

function tokenizeFormula(expr) {
  const tokens = [];
  const s = String(expr || '');
  let i = 0;
  const maxLen = 2000;
  if (s.length > maxLen) {
    throw new Error('สูตรยาวเกินกำหนด (สูงสุด 2,000 ตัวอักษร)');
  }

  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) { i++; continue; }

    // {{q_id}} or {q_id} variable reference
    if (ch === '{') {
      const isDouble = s[i + 1] === '{';
      const start = i + (isDouble ? 2 : 1);
      const endDelim = isDouble ? '}}' : '}';
      const end = s.indexOf(endDelim, start);
      if (end < 0) throw new Error('พบเครื่องหมาย { ที่ยังไม่ปิดด้วย }');
      const ref = s.slice(start, end).trim();
      if (!ref) throw new Error('พบตัวแปร {} ที่ว่างเปล่า');
      tokens.push({ type: 'VAR', value: ref });
      i = end + endDelim.length;
      continue;
    }

    // String literal ('...' or "...")
    if (ch === '"' || ch === "'") {
      const quote = ch;
      i++;
      let str = '';
      let closed = false;
      while (i < s.length) {
        if (s[i] === '\\' && i + 1 < s.length) {
          str += s[i + 1];
          i += 2;
        } else if (s[i] === quote) {
          i++;
          closed = true;
          break;
        } else {
          str += s[i++];
        }
      }
      if (!closed) throw new Error('พบข้อความที่ยังไม่ปิดเครื่องหมายคำพูด');
      tokens.push({ type: 'STR', value: str });
      continue;
    }

    // Number literal
    if (/\d/.test(ch) || (ch === '.' && /\d/.test(s[i + 1] || ''))) {
      let numStr = '';
      let seenDot = false;
      while (i < s.length && (/\d/.test(s[i]) || (s[i] === '.' && !seenDot))) {
        if (s[i] === '.') seenDot = true;
        numStr += s[i++];
      }
      tokens.push({ type: 'NUM', value: Number(numStr) });
      continue;
    }

    // Two-char operators
    const two = s.slice(i, i + 2);
    if (two === '==' || two === '!=' || two === '<>' || two === '>=' || two === '<=' || two === '&&' || two === '||') {
      tokens.push({ type: 'OP', value: two });
      i += 2;
      continue;
    }

    // Single-char operators & punctuation
    if ('+-*/%><=!(),'.includes(ch)) {
      if (ch === '(') tokens.push({ type: 'LPAREN', value: ch });
      else if (ch === ')') tokens.push({ type: 'RPAREN', value: ch });
      else if (ch === ',') tokens.push({ type: 'COMMA', value: ch });
      else tokens.push({ type: 'OP', value: ch });
      i++;
      continue;
    }

    // Identifiers (function names, TRUE/FALSE, AND/OR/NOT, or bare question IDs)
    if (/[A-Za-z_]/.test(ch)) {
      let id = '';
      while (i < s.length && /[A-Za-z0-9_.]/.test(s[i])) {
        id += s[i++];
      }
      tokens.push({ type: 'IDENT', value: id });
      continue;
    }

    throw new Error(`พบอักขระที่ไม่รองรับในสูตร: "${ch}"`);
  }

  return tokens;
}

const FORMULA_FUNCS = {
  IF: (args) => (toBool(args[0]) ? (args[1] !== undefined ? args[1] : true) : (args[2] !== undefined ? args[2] : false)),
  IFS: (args) => {
    for (let i = 0; i < args.length - 1; i += 2) {
      if (toBool(args[i])) return args[i + 1];
    }
    return args.length % 2 === 1 ? args[args.length - 1] : '';
  },
  AND: (args) => args.every(toBool),
  OR: (args) => args.some(toBool),
  NOT: (args) => !toBool(args[0]),
  TRUE: () => true,
  FALSE: () => false,
  SUM: (args) => flattenArgs(args).reduce((acc, v) => {
    const n = toNum(v);
    return acc + (Number.isFinite(n) ? n : 0);
  }, 0),
  AVERAGE: (args) => {
    const nums = flattenArgs(args).map(toNum).filter(Number.isFinite);
    if (!nums.length) return 0;
    return nums.reduce((a, b) => a + b, 0) / nums.length;
  },
  AVG: (args) => FORMULA_FUNCS.AVERAGE(args),
  MIN: (args) => {
    const nums = flattenArgs(args).map(toNum).filter(Number.isFinite);
    return nums.length ? Math.min(...nums) : 0;
  },
  MAX: (args) => {
    const nums = flattenArgs(args).map(toNum).filter(Number.isFinite);
    return nums.length ? Math.max(...nums) : 0;
  },
  ROUND: (args) => {
    const n = toNum(args[0]);
    if (!Number.isFinite(n)) return 0;
    const d = Math.max(0, Math.min(8, Math.floor(toNum(args[1]) || 0)));
    const f = Math.pow(10, d);
    return Math.round(n * f) / f;
  },
  FIXED: (args) => {
    const n = toNum(args[0]);
    if (!Number.isFinite(n)) return '';
    const d = Math.max(0, Math.min(8, Math.floor(toNum(args[1]) || 2)));
    return n.toFixed(d);
  },
  FLOOR: (args) => {
    const n = toNum(args[0]);
    return Number.isFinite(n) ? Math.floor(n) : 0;
  },
  CEIL: (args) => {
    const n = toNum(args[0]);
    return Number.isFinite(n) ? Math.ceil(n) : 0;
  },
  ABS: (args) => {
    const n = toNum(args[0]);
    return Number.isFinite(n) ? Math.abs(n) : 0;
  },
  SQRT: (args) => {
    const n = toNum(args[0]);
    return Number.isFinite(n) && n >= 0 ? Math.sqrt(n) : 0;
  },
  POW: (args) => {
    const a = toNum(args[0]);
    const b = toNum(args[1]);
    return Number.isFinite(a) && Number.isFinite(b) ? Math.pow(a, b) : 0;
  },
  MOD: (args) => {
    const a = toNum(args[0]);
    const b = toNum(args[1]);
    return Number.isFinite(a) && Number.isFinite(b) && b !== 0 ? a % b : 0;
  },
  COUNT: (args) => flattenArgs(args).filter((v) => !isBlank(v)).length,
  COUNTA: (args) => flattenArgs(args).filter((v) => !isBlank(v)).length,
  CONCAT: (args) => flattenArgs(args).map(toText).join(''),
  CONCATENATE: (args) => flattenArgs(args).map(toText).join(''),
  LEN: (args) => toText(args[0]).length,
  LOWER: (args) => toText(args[0]).toLowerCase(),
  UPPER: (args) => toText(args[0]).toUpperCase(),
  TRIM: (args) => toText(args[0]).trim(),
  LEFT: (args) => toText(args[0]).slice(0, Math.max(0, Math.floor(toNum(args[1]) || 0))),
  RIGHT: (args) => {
    const s = toText(args[0]);
    const n = Math.max(0, Math.floor(toNum(args[1]) || 0));
    return n === 0 ? '' : s.slice(-n);
  },
  MID: (args) => {
    const s = toText(args[0]);
    const start = Math.max(0, Math.floor(toNum(args[1]) || 1) - 1);
    const len = Math.max(0, Math.floor(toNum(args[2]) || s.length));
    return s.slice(start, start + len);
  },
  CONTAINS: (args) => matchOptionText(args[0], toText(args[1])),
  STARTSWITH: (args) => toText(args[0]).toLowerCase().startsWith(toText(args[1]).toLowerCase()),
  ENDSWITH: (args) => toText(args[0]).toLowerCase().endsWith(toText(args[1]).toLowerCase()),
  ISEMPTY: (args) => isBlank(args[0]),
  ISBLANK: (args) => isBlank(args[0]),
  ISNUMBER: (args) => Number.isFinite(toNum(args[0])),
  NUMBER: (args) => {
    const n = toNum(args[0]);
    return Number.isFinite(n) ? n : 0;
  },
  TEXT: (args) => toText(args[0]),
  COALESCE: (args) => {
    for (const a of args) {
      if (!isBlank(a)) return a;
    }
    return '';
  },
  IFERROR: (args) => {
    const v = args[0];
    if (v === undefined || v === null || (typeof v === 'number' && !Number.isFinite(v))) {
      return args[1] !== undefined ? args[1] : '';
    }
    return v;
  },
  IN: (args) => {
    const target = toText(args[0]).trim().toLowerCase();
    const list = flattenArgs(args.slice(1)).map((x) => toText(x).trim().toLowerCase());
    return list.includes(target);
  },
};

function compareValues(left, right, op) {
  if (op === '==' || op === '=') {
    if (Array.isArray(left)) return matchOptionText(left, toText(right));
    const ln = toNum(left);
    const rn = toNum(right);
    if (Number.isFinite(ln) && Number.isFinite(rn) && toText(left) !== '' && toText(right) !== '') {
      return ln === rn;
    }
    return toText(left).trim().toLowerCase() === toText(right).trim().toLowerCase();
  }
  if (op === '!=' || op === '<>') {
    return !compareValues(left, right, '==');
  }
  const ln = toNum(left);
  const rn = toNum(right);
  if (Number.isFinite(ln) && Number.isFinite(rn)) {
    if (op === '>') return ln > rn;
    if (op === '>=') return ln >= rn;
    if (op === '<') return ln < rn;
    if (op === '<=') return ln <= rn;
  }
  const ls = toText(left);
  const rs = toText(right);
  if (op === '>') return ls > rs;
  if (op === '>=') return ls >= rs;
  if (op === '<') return ls < rs;
  if (op === '<=') return ls <= rs;
  return false;
}

export function extractFormulaReferences(expr) {
  const refs = new Set();
  const s = String(expr || '');
  if (!s.trim()) return [];
  try {
    const tokens = tokenizeFormula(s);
    for (const t of tokens) {
      if (t.type === 'VAR') {
        const base = String(t.value).split(/[:.]/)[0].trim();
        if (base) refs.add(base);
      }
    }
  } catch {
    const re = /\{\{?([A-Za-z0-9_.:-]+)\}\}?/g;
    let m;
    while ((m = re.exec(s)) !== null) {
      const base = String(m[1]).split(/[:.]/)[0].trim();
      if (base) refs.add(base);
    }
  }
  return Array.from(refs);
}

export function evaluateFormula(expr, answers, questionMap) {
  const raw = String(expr || '').trim();
  if (!raw) return undefined;
  const tokens = tokenizeFormula(raw);
  if (tokens.length === 0) return undefined;

  let pos = 0;
  let depth = 0;
  const MAX_DEPTH = 40;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseOr() {
    let left = parseAnd();
    while (peek()) {
      const t = peek();
      if ((t.type === 'OP' && t.value === '||') || (t.type === 'IDENT' && t.value.toUpperCase() === 'OR')) {
        consume();
        const right = parseAnd();
        left = toBool(left) || toBool(right);
      } else {
        break;
      }
    }
    return left;
  }

  function parseAnd() {
    let left = parseEquality();
    while (peek()) {
      const t = peek();
      if ((t.type === 'OP' && t.value === '&&') || (t.type === 'IDENT' && t.value.toUpperCase() === 'AND')) {
        consume();
        const right = parseEquality();
        left = toBool(left) && toBool(right);
      } else {
        break;
      }
    }
    return left;
  }

  function parseEquality() {
    let left = parseComparison();
    while (peek() && peek().type === 'OP' && ['==', '=', '!=', '<>'].includes(peek().value)) {
      const op = consume().value;
      const right = parseComparison();
      left = compareValues(left, right, op);
    }
    return left;
  }

  function parseComparison() {
    let left = parseAdditive();
    while (peek() && peek().type === 'OP' && ['>', '>=', '<', '<='].includes(peek().value)) {
      const op = consume().value;
      const right = parseAdditive();
      left = compareValues(left, right, op);
    }
    return left;
  }

  function parseAdditive() {
    let left = parseMultiplicative();
    while (peek() && peek().type === 'OP' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const right = parseMultiplicative();
      if (op === '+') {
        const ln = toNum(left);
        const rn = toNum(right);
        if (typeof left === 'string' && left !== '' && !Number.isFinite(ln)) {
          left = toText(left) + toText(right);
        } else if (typeof right === 'string' && right !== '' && !Number.isFinite(rn)) {
          left = toText(left) + toText(right);
        } else {
          left = (Number.isFinite(ln) ? ln : 0) + (Number.isFinite(rn) ? rn : 0);
        }
      } else {
        left = (Number.isFinite(toNum(left)) ? toNum(left) : 0) - (Number.isFinite(toNum(right)) ? toNum(right) : 0);
      }
    }
    return left;
  }

  function parseMultiplicative() {
    let left = parseUnary();
    while (peek() && peek().type === 'OP' && (peek().value === '*' || peek().value === '/' || peek().value === '%')) {
      const op = consume().value;
      const right = parseUnary();
      const ln = toNum(left);
      const rn = toNum(right);
      if (op === '*') left = (Number.isFinite(ln) ? ln : 0) * (Number.isFinite(rn) ? rn : 0);
      else if (op === '/') left = Number.isFinite(rn) && rn !== 0 ? (Number.isFinite(ln) ? ln : 0) / rn : 0;
      else left = Number.isFinite(rn) && rn !== 0 ? (Number.isFinite(ln) ? ln : 0) % rn : 0;
    }
    return left;
  }

  function parseUnary() {
    const t = peek();
    if (t && t.type === 'OP' && (t.value === '!' || t.value === '-')) {
      consume();
      const val = parseUnary();
      if (t.value === '!') return !toBool(val);
      return -(Number.isFinite(toNum(val)) ? toNum(val) : 0);
    }
    if (t && t.type === 'OP' && t.value === '+') {
      consume();
      const val = parseUnary();
      return Number.isFinite(toNum(val)) ? toNum(val) : 0;
    }
    return parsePrimary();
  }

  function parsePrimary() {
    depth++;
    if (depth > MAX_DEPTH) throw new Error('สูตรซ้อนลึกเกินไป');
    try {
      const t = peek();
      if (!t) throw new Error('สูตรไม่สมบูรณ์');

      if (t.type === 'NUM' || t.type === 'STR') {
        consume();
        return t.value;
      }

      if (t.type === 'VAR') {
        consume();
        return resolveVariable(t.value, answers, questionMap);
      }

      if (t.type === 'LPAREN') {
        consume();
        const val = parseOr();
        if (!peek() || peek().type !== 'RPAREN') {
          throw new Error('ขาดวงเล็บปิด )');
        }
        consume();
        return val;
      }

      if (t.type === 'IDENT') {
        const name = consume().value;
        const upper = name.toUpperCase();

        // Function call
        if (peek() && peek().type === 'LPAREN') {
          consume();
          const args = [];
          if (peek() && peek().type !== 'RPAREN') {
            args.push(parseOr());
            while (peek() && peek().type === 'COMMA') {
              consume();
              args.push(parseOr());
            }
          }
          if (!peek() || peek().type !== 'RPAREN') {
            throw new Error(`ขาดวงเล็บปิด ) ของฟังก์ชัน ${upper}`);
          }
          consume();
          const fn = FORMULA_FUNCS[upper];
          if (!fn) {
            throw new Error(`ไม่รู้จักฟังก์ชัน "${name}"`);
          }
          return fn(args);
        }

        if (upper === 'TRUE') return true;
        if (upper === 'FALSE') return false;
        if (upper === 'NULL') return '';

        // Bare question ID reference
        return resolveVariable(name, answers, questionMap);
      }

      throw new Error(`พบโทเค็นที่ไม่คาดคิด: "${t.value}"`);
    } finally {
      depth--;
    }
  }

  const result = parseOr();
  if (pos < tokens.length) {
    throw new Error(`พบข้อความส่วนเกินในสูตร: "${tokens[pos].value}"`);
  }
  return result;
}

export function validateFormula(expr, availableQuestionIds = []) {
  const raw = String(expr || '').trim();
  if (!raw) return { ok: true, empty: true, references: [], unknownRefs: [], error: null };
  try {
    const tokens = tokenizeFormula(raw);
    const refs = extractFormulaReferences(raw);
    // Dry-run parse against empty answers to verify syntax & function names
    evaluateFormula(raw, {}, new Map());
    const idSet = new Set(Array.isArray(availableQuestionIds) ? availableQuestionIds.map(String) : []);
    const unknownRefs = idSet.size > 0 ? refs.filter((r) => !idSet.has(r)) : [];
    return { ok: true, empty: false, tokenCount: tokens.length, references: refs, unknownRefs, error: null };
  } catch (err) {
    return {
      ok: false,
      empty: false,
      references: extractFormulaReferences(raw),
      unknownRefs: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

// ─── Condition & Rule Evaluation ───────────────────────────────────────────

export function evaluateCondition(cond, answers, questionMap) {
  if (!cond || typeof cond !== 'object') return false;
  const qid = String(cond.triggerQuestionId || cond.questionId || '').trim();
  if (!qid) return false;
  const op = String(cond.operator || 'equals').trim().toLowerCase();
  const targetRaw = cond.triggerValue !== undefined ? cond.triggerValue : cond.value;
  const val = resolveVariable(qid, answers, questionMap);

  if (op === 'is_empty' || op === 'empty') return isBlank(val);
  if (op === 'is_not_empty' || op === 'not_empty') return !isBlank(val);

  if (isBlank(val) && !['not_equals', 'not_contains', 'not_in'].includes(op)) {
    return false;
  }

  const valText = toText(val).trim();
  const valLower = valText.toLowerCase();
  const targetText = toText(targetRaw).trim();
  const targetLower = targetText.toLowerCase();

  switch (op) {
    case 'equals':
    case 'eq':
    case '=':
    case '==':
      if (Array.isArray(val)) return val.some((x) => toText(x).trim().toLowerCase() === targetLower);
      if (Number.isFinite(toNum(val)) && Number.isFinite(toNum(targetRaw)) && valText !== '' && targetText !== '') {
        return toNum(val) === toNum(targetRaw);
      }
      return valLower === targetLower;
    case 'not_equals':
    case 'neq':
    case '!=':
      return !evaluateCondition({ ...cond, operator: 'equals' }, answers, questionMap);
    case 'contains':
    case 'includes':
      return matchOptionText(val, targetText);
    case 'not_contains':
      return !matchOptionText(val, targetText);
    case 'starts_with':
      return valLower.startsWith(targetLower);
    case 'ends_with':
      return valLower.endsWith(targetLower);
    case 'gt':
    case '>': {
      const a = toNum(val); const b = toNum(targetRaw);
      return Number.isFinite(a) && Number.isFinite(b) && a > b;
    }
    case 'gte':
    case '>=': {
      const a = toNum(val); const b = toNum(targetRaw);
      return Number.isFinite(a) && Number.isFinite(b) && a >= b;
    }
    case 'lt':
    case '<': {
      const a = toNum(val); const b = toNum(targetRaw);
      return Number.isFinite(a) && Number.isFinite(b) && a < b;
    }
    case 'lte':
    case '<=': {
      const a = toNum(val); const b = toNum(targetRaw);
      return Number.isFinite(a) && Number.isFinite(b) && a <= b;
    }
    case 'in': {
      const items = targetText.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
      if (Array.isArray(val)) return val.some((x) => items.includes(toText(x).trim().toLowerCase()));
      return items.includes(valLower);
    }
    case 'not_in':
      return !evaluateCondition({ ...cond, operator: 'in' }, answers, questionMap);
    case 'regex': {
      if (!targetText || targetText.length > 200 || valText.length > 1000) return false;
      try {
        return new RegExp(targetText, 'i').test(valText);
      } catch {
        return false;
      }
    }
    default:
      return valLower === targetLower;
  }
}

export function evaluateRuleConditions(rule, answers, questionMap) {
  if (!rule || typeof rule !== 'object') return false;
  if (rule.enabled === false) return false;

  // Formula-backed rule takes precedence if specified
  if (typeof rule.formula === 'string' && rule.formula.trim()) {
    try {
      return toBool(evaluateFormula(rule.formula, answers, questionMap));
    } catch {
      return false;
    }
  }

  const conditions = Array.isArray(rule.conditions) ? rule.conditions : [];
  if (conditions.length === 0) return false;
  const matcher = String(rule.conditionMatch || rule.match || 'all').toLowerCase();
  if (matcher === 'any' || matcher === 'or') {
    return conditions.some((c) => evaluateCondition(c, answers, questionMap));
  }
  if (matcher === 'none' || matcher === 'not') {
    return !conditions.some((c) => evaluateCondition(c, answers, questionMap));
  }
  return conditions.every((c) => evaluateCondition(c, answers, questionMap));
}

export function interpolateText(template, answers, questionMap) {
  const s = String(template ?? '');
  if (!s || !s.includes('{')) return s;
  return s.replace(/\{\{?\s*([A-Za-z0-9_.:-]+)\s*\}\}?/g, (match, ref) => {
    const baseId = String(ref).split(/[:.]/)[0].trim();
    if (questionMap && !questionMap.has(baseId) && !['totalScore', 'score'].includes(baseId)) {
      return match;
    }
    const val = resolveVariable(ref, answers, questionMap);
    return isBlank(val) ? '___' : toText(val);
  });
}

export function isSafeRedirectUrl(url) {
  const s = String(url || '').trim();
  if (!s) return false;
  if (s.startsWith('/') && !s.startsWith('//')) return true;
  try {
    const parsed = new URL(s);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function countQuestionLogicRules(q) {
  if (!q || typeof q !== 'object') return 0;
  let count = Array.isArray(q.logicRules) ? q.logicRules.length : 0;
  for (const key of ['visibleRule', 'requiredRule', 'jumpRule', 'finishRule', 'validateRule', 'calculate']) {
    if (typeof q[key] === 'string' && q[key].trim()) count++;
  }
  return count;
}

export function countSurveyLogicRules(survey) {
  if (!survey || typeof survey !== 'object') return 0;
  const qs = Array.isArray(survey.questions) ? survey.questions : [];
  let total = qs.reduce((acc, q) => acc + countQuestionLogicRules(q), 0);
  const redir = survey.settings?.redirectRules;
  if (Array.isArray(redir)) total += redir.length;
  return total;
}

// ─── Full Survey Logic Evaluator ───────────────────────────────────────────

export function evaluateSurveyLogic(survey, rawAnswers = {}) {
  const questions = Array.isArray(survey?.questions) ? survey.questions : [];
  const questionMap = new Map();
  const questionIndex = new Map();
  questions.forEach((q, idx) => {
    if (q && q.id) {
      questionMap.set(String(q.id), q);
      questionIndex.set(String(q.id), idx);
    }
  });

  const workingAnswers = { ...(rawAnswers && typeof rawAnswers === 'object' ? rawAnswers : {}) };
  const calculatedValues = {};
  const visibleMap = {};
  const requiredMap = {};
  const validationErrors = {};
  const skippedByJump = {};
  let activeJump = null;
  let finishTriggered = null;
  const ruleDiagnostics = [];

  // Multi-pass evaluation (max 4) for chained calculations -> visibility -> jump -> validation
  for (let pass = 0; pass < 4; pass++) {
    let changed = false;

    // 1. Auto-calculation rules (SurveyKing `calculate` attribute + `action: 'calculate'`)
    for (const q of questions) {
      if (!q?.id) continue;
      const qid = String(q.id);
      let calcExpr = typeof q.calculate === 'string' && q.calculate.trim() ? q.calculate.trim() : '';
      if (!calcExpr && Array.isArray(q.logicRules)) {
        const calcRule = q.logicRules.find((r) => r && r.enabled !== false && r.action === 'calculate' && typeof r.formula === 'string' && r.formula.trim());
        if (calcRule) calcExpr = calcRule.formula.trim();
      }
      if (calcExpr) {
        try {
          const val = evaluateFormula(calcExpr, workingAnswers, questionMap);
          const cleanVal = typeof val === 'number' && !Number.isFinite(val) ? '' : val;
          if (workingAnswers[qid] !== cleanVal) {
            workingAnswers[qid] = cleanVal;
            changed = true;
          }
          calculatedValues[qid] = cleanVal;
        } catch (err) {
          if (pass === 3) {
            ruleDiagnostics.push({ questionId: qid, type: 'calculate', error: err instanceof Error ? err.message : String(err) });
          }
        }
      }
    }

    // 2. Visibility rules (`show`, `hide`, `visibleRule`)
    for (const q of questions) {
      if (!q?.id) continue;
      const qid = String(q.id);
      let visible = q.hidden === true ? false : true;
      const rules = Array.isArray(q.logicRules) ? q.logicRules : [];
      const showRules = rules.filter((r) => r && r.enabled !== false && r.action === 'show');
      const hideRules = rules.filter((r) => r && r.enabled !== false && r.action === 'hide');

      if (showRules.length > 0) {
        visible = showRules.some((r) => evaluateRuleConditions(r, workingAnswers, questionMap));
      }
      if (hideRules.length > 0 && hideRules.some((r) => evaluateRuleConditions(r, workingAnswers, questionMap))) {
        visible = false;
      }
      if (typeof q.visibleRule === 'string' && q.visibleRule.trim()) {
        try {
          visible = toBool(evaluateFormula(q.visibleRule, workingAnswers, questionMap));
        } catch (err) {
          if (pass === 3) {
            ruleDiagnostics.push({ questionId: qid, type: 'visibleRule', error: err instanceof Error ? err.message : String(err) });
          }
        }
      }

      if (visibleMap[qid] !== visible) {
        visibleMap[qid] = visible;
        changed = true;
      }
    }

    if (!changed && pass >= 1) break;
  }

  // 3. Jump / Skip & Early Finish Logic (evaluated sequentially across visible questions)
  const skippedIndices = new Set();
  for (let idx = 0; idx < questions.length; idx++) {
    const q = questions[idx];
    if (!q?.id) continue;
    const qid = String(q.id);
    if (skippedIndices.has(idx)) {
      visibleMap[qid] = false;
      continue;
    }
    if (!visibleMap[qid]) continue;

    const rules = Array.isArray(q.logicRules) ? q.logicRules : [];

    // Early finish (`finishRule` or `action: 'finish'`)
    if (!finishTriggered) {
      for (const r of rules) {
        if (r && r.enabled !== false && r.action === 'finish') {
          if (evaluateRuleConditions(r, workingAnswers, questionMap)) {
            finishTriggered = {
              fromQuestionId: qid,
              ruleId: r.id || '',
              message: interpolateText(
                String(r.finishMessage || r.message || 'ขอบคุณที่ร่วมตอบแบบสำรวจ (สิ้นสุดตามเงื่อนไขที่กำหนด)').trim(),
                workingAnswers,
                questionMap
              ),
            };
            break;
          }
        }
      }
      if (!finishTriggered && typeof q.finishRule === 'string' && q.finishRule.trim()) {
        try {
          const res = evaluateFormula(q.finishRule, workingAnswers, questionMap);
          if (typeof res === 'string' && res.trim() !== '') {
            finishTriggered = { fromQuestionId: qid, ruleId: 'finishRule', message: interpolateText(res.trim(), workingAnswers, questionMap) };
          } else if (res === true) {
            finishTriggered = {
              fromQuestionId: qid,
              ruleId: 'finishRule',
              message: interpolateText(
                String(q.finishMessage || 'ขอบคุณที่ร่วมตอบแบบสำรวจ (สิ้นสุดตามเงื่อนไขที่กำหนด)').trim(),
                workingAnswers,
                questionMap
              ),
            };
          }
        } catch (err) {
          ruleDiagnostics.push({ questionId: qid, type: 'finishRule', error: err instanceof Error ? err.message : String(err) });
        }
      }
      if (finishTriggered) {
        for (let k = idx + 1; k < questions.length; k++) {
          const kq = questions[k];
          if (kq?.id) {
            skippedIndices.add(k);
            visibleMap[String(kq.id)] = false;
            skippedByJump[String(kq.id)] = { fromQuestionId: qid, ruleId: finishTriggered.ruleId, reason: 'finish' };
          }
        }
        break;
      }
    }

    // Jump To (`jumpRule` or `action: 'jump_to'`)
    let targetId = '';
    let jumpRuleId = '';
    for (const r of rules) {
      if (r && r.enabled !== false && r.action === 'jump_to' && r.targetQuestionId) {
        if (evaluateRuleConditions(r, workingAnswers, questionMap)) {
          targetId = String(r.targetQuestionId).trim();
          jumpRuleId = r.id || '';
          break;
        }
      }
    }
    if (!targetId && typeof q.jumpRule === 'string' && q.jumpRule.trim()) {
      try {
        const res = evaluateFormula(q.jumpRule, workingAnswers, questionMap);
        if (typeof res === 'string' && res.trim() !== '') {
          targetId = res.trim();
          jumpRuleId = 'jumpRule';
        }
      } catch (err) {
        ruleDiagnostics.push({ questionId: qid, type: 'jumpRule', error: err instanceof Error ? err.message : String(err) });
      }
    }

    if (targetId === '__END__') {
      activeJump = { fromQuestionId: qid, targetQuestionId: '__END__', ruleId: jumpRuleId };
      finishTriggered = {
        fromQuestionId: qid,
        ruleId: jumpRuleId,
        message: interpolateText(
          String(q.finishMessage || 'ขอบคุณที่ร่วมตอบแบบสำรวจ (ข้ามไปยังขั้นตอนส่งคำตอบตามเงื่อนไข)').trim(),
          workingAnswers,
          questionMap
        ),
      };
      for (let k = idx + 1; k < questions.length; k++) {
        const kq = questions[k];
        if (kq?.id) {
          skippedIndices.add(k);
          visibleMap[String(kq.id)] = false;
          skippedByJump[String(kq.id)] = { fromQuestionId: qid, ruleId: jumpRuleId, reason: 'jump_end' };
        }
      }
      break;
    } else if (targetId && questionIndex.has(targetId)) {
      const targetIdx = questionIndex.get(targetId);
      // Guard against infinite backward jumps
      if (targetIdx > idx) {
        activeJump = { fromQuestionId: qid, targetQuestionId: targetId, ruleId: jumpRuleId };
        for (let k = idx + 1; k < targetIdx; k++) {
          const kq = questions[k];
          if (kq?.id) {
            skippedIndices.add(k);
            visibleMap[String(kq.id)] = false;
            skippedByJump[String(kq.id)] = { fromQuestionId: qid, ruleId: jumpRuleId, reason: 'jump_to', targetQuestionId: targetId };
          }
        }
      }
    }
  }

  // 4. Dynamic Required & Validation Rules (on visible questions only)
  const visibleQuestionIds = [];
  for (const q of questions) {
    if (!q?.id) continue;
    const qid = String(q.id);
    if (!visibleMap[qid]) {
      requiredMap[qid] = false;
      continue;
    }
    visibleQuestionIds.push(qid);

    let isReq = Boolean(q.required);
    const rules = Array.isArray(q.logicRules) ? q.logicRules : [];
    const reqRules = rules.filter((r) => r && r.enabled !== false && r.action === 'require');
    if (reqRules.some((r) => evaluateRuleConditions(r, workingAnswers, questionMap))) {
      isReq = true;
    }
    if (typeof q.requiredRule === 'string' && q.requiredRule.trim()) {
      try {
        if (toBool(evaluateFormula(q.requiredRule, workingAnswers, questionMap))) {
          isReq = true;
        }
      } catch (err) {
        ruleDiagnostics.push({ questionId: qid, type: 'requiredRule', error: err instanceof Error ? err.message : String(err) });
      }
    }
    requiredMap[qid] = isReq;

    // Validation rules (action: 'validate' — triggers error when rule matches!)
    for (const r of rules) {
      if (r && r.enabled !== false && r.action === 'validate') {
        if (evaluateRuleConditions(r, workingAnswers, questionMap)) {
          validationErrors[qid] = String(r.errorMessage || r.message || 'คำตอบไม่ผ่านเงื่อนไขการตรวจสอบ').trim();
          break;
        }
      }
    }
    if (!validationErrors[qid] && typeof q.validateRule === 'string' && q.validateRule.trim()) {
      try {
        const res = evaluateFormula(q.validateRule, workingAnswers, questionMap);
        if (typeof res === 'string' && res.trim() !== '') {
          validationErrors[qid] = res.trim();
        } else if (res === false) {
          validationErrors[qid] = String(q.validateMessage || 'คำตอบไม่ผ่านเงื่อนไขการตรวจสอบ').trim();
        }
      } catch (err) {
        ruleDiagnostics.push({ questionId: qid, type: 'validateRule', error: err instanceof Error ? err.message : String(err) });
      }
    }
  }

  // 5. Text piping interpolation map (title, description, thankYouMessage)
  const pipedTitles = {};
  const pipedDescriptions = {};
  for (const q of questions) {
    if (!q?.id) continue;
    const qid = String(q.id);
    pipedTitles[qid] = interpolateText(q.title || '', workingAnswers, questionMap);
    if (q.description) {
      pipedDescriptions[qid] = interpolateText(q.description, workingAnswers, questionMap);
    }
  }

  // 6. Post-submit Redirect Logic (`settings.redirectRules` & `settings.redirectUrl`)
  let redirectUrl = null;
  const redirectRules = Array.isArray(survey?.settings?.redirectRules) ? survey.settings.redirectRules : [];
  for (const r of redirectRules) {
    if (!r || r.enabled === false || !r.targetUrl) continue;
    if (evaluateRuleConditions(r, workingAnswers, questionMap)) {
      const piped = interpolateText(r.targetUrl, workingAnswers, questionMap);
      if (isSafeRedirectUrl(piped)) {
        redirectUrl = piped;
        break;
      }
    }
  }
  if (!redirectUrl && survey?.settings?.redirectUrl) {
    const piped = interpolateText(survey.settings.redirectUrl, workingAnswers, questionMap);
    if (isSafeRedirectUrl(piped)) {
      redirectUrl = piped;
    }
  }

  // 7. Build effective answers (strip hidden/skipped non-calculated answers)
  const effectiveAnswers = {};
  for (const q of questions) {
    if (!q?.id) continue;
    const qid = String(q.id);
    if (visibleMap[qid] || Object.prototype.hasOwnProperty.call(calculatedValues, qid)) {
      if (workingAnswers[qid] !== undefined) {
        effectiveAnswers[qid] = workingAnswers[qid];
      }
    }
  }
  // Preserve any extra keys not matching a hidden question
  for (const [k, v] of Object.entries(workingAnswers)) {
    if (!questionMap.has(k) && v !== undefined) {
      effectiveAnswers[k] = v;
    }
  }

  return {
    visibleMap,
    requiredMap,
    calculatedValues,
    skippedByJump,
    activeJump,
    finishTriggered,
    validationErrors,
    pipedTitles,
    pipedDescriptions,
    pipedThankYouTitle: interpolateText(survey?.settings?.thankYouTitle || '', workingAnswers, questionMap),
    pipedThankYouMessage: interpolateText(survey?.settings?.thankYouMessage || '', workingAnswers, questionMap),
    redirectUrl,
    visibleQuestionIds,
    effectiveAnswers,
    ruleDiagnostics,
  };
}

// ─── Exam / Quiz Scoring Helper ────────────────────────────────────────────

export function calculateExamScore(survey, answers = {}) {
  const questions = Array.isArray(survey?.questions) ? survey.questions : [];
  let maxScore = 0;
  let totalScore = 0;
  let hasScorable = false;

  for (const q of questions) {
    const pts = toNum(q?.points);
    if (!Number.isFinite(pts) || pts <= 0) continue;
    if (!q.correctOptionId && q.correctAnswer === undefined) continue;
    hasScorable = true;
    maxScore += pts;
    const ans = answers[q.id];
    if (ans === undefined || ans === null || ans === '') continue;

    if (q.correctOptionId && Array.isArray(q.options)) {
      const correctOpt = q.options.find((o) => typeof o === 'object' && String(o?.id || '') === String(q.correctOptionId));
      const correctText = correctOpt ? String(correctOpt.text || correctOpt.label || correctOpt.value || '') : '';
      const ansText = toText(ans).trim();
      if (ansText === String(q.correctOptionId) || (correctText && ansText === correctText.trim())) {
        totalScore += pts;
      }
    } else if (q.correctAnswer !== undefined) {
      if (toText(ans).trim().toLowerCase() === toText(q.correctAnswer).trim().toLowerCase()) {
        totalScore += pts;
      }
    }
  }

  if (!hasScorable) return { totalScore: null, maxScore: null, isPassed: null };
  const pct = maxScore > 0 ? (totalScore / maxScore) * 100 : 0;
  const passing = toNum(survey?.settings?.passingScore);
  const isPassed = Number.isFinite(passing) ? pct >= passing : null;
  return { totalScore, maxScore, percentage: Math.round(pct), isPassed };
}

// ─── Logic Flow Analyzer (Graph, Cycle Check, Missing Refs) ────────────────

export function analyzeSurveyLogic(survey) {
  const questions = Array.isArray(survey?.questions) ? survey.questions : [];
  const idSet = new Set(questions.map((q) => String(q?.id || '')).filter(Boolean));
  const idOrder = new Map();
  questions.forEach((q, idx) => {
    if (q?.id) idOrder.set(String(q.id), idx);
  });

  const nodes = [];
  const edges = [];
  const warnings = [];

  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    if (!q?.id) continue;
    const qid = String(q.id);
    const rules = Array.isArray(q.logicRules) ? q.logicRules : [];
    const nodeSummary = {
      id: qid,
      index: i + 1,
      title: String(q.title || `ข้อ ${i + 1}`),
      type: String(q.type || 'text_short'),
      required: Boolean(q.required),
      ruleCount: countQuestionLogicRules(q),
      actions: [],
      hasFormula: Boolean(
        (q.visibleRule || '').trim() ||
        (q.requiredRule || '').trim() ||
        (q.jumpRule || '').trim() ||
        (q.finishRule || '').trim() ||
        (q.validateRule || '').trim() ||
        (q.calculate || '').trim()
      ),
    };

    for (const r of rules) {
      if (!r || r.enabled === false) continue;
      nodeSummary.actions.push(r.action);
      const conds = Array.isArray(r.conditions) ? r.conditions : [];
      for (const c of conds) {
        const src = String(c?.triggerQuestionId || '').trim();
        if (src && !idSet.has(src)) {
          warnings.push(`ข้อ ${i + 1}: อ้างอิงคำถามต้นทาง "${src}" ที่ไม่พบในแบบสำรวจ`);
        } else if (src) {
          edges.push({ from: src, to: qid, type: r.action, label: `${r.action}: ${c.operator} ${c.triggerValue || ''}`.trim() });
          if (idOrder.get(src) > i && ['show', 'hide', 'require'].includes(r.action)) {
            warnings.push(`ข้อ ${i + 1}: เงื่อนไข ${r.action} อ้างอิงข้อ ${idOrder.get(src) + 1} ซึ่งอยู่ด้านล่าง`);
          }
          if (src === qid && ['show', 'hide'].includes(r.action)) {
            warnings.push(`ข้อ ${i + 1}: ตรรกะแสดง/ซ่อนอ้างอิงตัวเอง (อาจทำให้ซ่อนถาวร)`);
          }
        }
      }
      if (r.action === 'jump_to') {
        const tgt = String(r.targetQuestionId || '').trim();
        if (!tgt) {
          warnings.push(`ข้อ ${i + 1}: กฎกระโดด (Jump To) ยังไม่ได้เลือกคำถามปลายทาง`);
        } else if (tgt !== '__END__' && !idSet.has(tgt)) {
          warnings.push(`ข้อ ${i + 1}: กฎกระโดดชี้ไปยังคำถาม "${tgt}" ที่ไม่มีอยู่`);
        } else if (tgt !== '__END__' && idOrder.get(tgt) <= i) {
          warnings.push(`ข้อ ${i + 1}: กฎกระโดดชี้ไปยังข้อด้านบน/ข้อเดิม (ระบบจะข้ามการกระโดดย้อนกลับเพื่อกัน Loop)`);
        } else if (tgt) {
          edges.push({ from: qid, to: tgt, type: 'jump_to', label: tgt === '__END__' ? 'จบแบบสำรวจ' : `ข้ามไปข้อ ${idOrder.get(tgt) + 1}` });
        }
      }
      if (typeof r.formula === 'string' && r.formula.trim()) {
        const check = validateFormula(r.formula, Array.from(idSet));
        if (!check.ok) warnings.push(`ข้อ ${i + 1} (สูตร ${r.action}): ${check.error}`);
        else if (check.unknownRefs.length) warnings.push(`ข้อ ${i + 1} (สูตร ${r.action}): ไม่พบตัวแปร ${check.unknownRefs.join(', ')}`);
      }
    }

    for (const fKey of ['visibleRule', 'requiredRule', 'jumpRule', 'finishRule', 'validateRule', 'calculate']) {
      if (typeof q[fKey] === 'string' && q[fKey].trim()) {
        const check = validateFormula(q[fKey], Array.from(idSet));
        if (!check.ok) warnings.push(`ข้อ ${i + 1} (${fKey}): ${check.error}`);
        else if (check.unknownRefs.length) warnings.push(`ข้อ ${i + 1} (${fKey}): ไม่พบตัวแปร ${check.unknownRefs.join(', ')}`);
        check.references.forEach((ref) => {
          if (idSet.has(ref)) {
            edges.push({ from: ref, to: qid, type: fKey, label: fKey });
          }
        });
      }
    }

    nodes.push(nodeSummary);
  }

  return {
    nodes,
    edges,
    warnings: Array.from(new Set(warnings)),
    totalRules: countSurveyLogicRules(survey),
  };
}
