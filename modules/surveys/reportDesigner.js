/* ─────────────────────────────────────────────────────────────────────────────
 * EDMS Surveys — Crystal Reports-style Report Designer Studio (Browser Client)
 * Loaded inside Settings -> "ตกแต่งรายงาน" tab (?view=settings&stab=report)
 * Depends on window.SurveyReportEngine (/saraban/api/surveys/report-engine.js)
 * ───────────────────────────────────────────────────────────────────────────── */
(function (global) {
  'use strict';

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function uid(prefix) {
    return (prefix || 'el') + '_' + Math.random().toString(36).slice(2, 7) + Date.now().toString(36).slice(-3);
  }

  function getPaperWidthPx(size, orientation) {
    // Base A4 portrait at 96dpi ~ 794px
    var base = { A4: [794, 1123], A5: [559, 794], Letter: [816, 1056] };
    var dims = base[size] || base.A4;
    return orientation === 'landscape' ? dims[1] : dims[0];
  }

  var TOOLBOX_GROUPS = [
    { key: 'header', label: 'หัวเอกสาร' },
    { key: 'text', label: 'ข้อความและฟิลด์' },
    { key: 'data', label: 'ตารางข้อมูล' },
    { key: 'gov', label: 'รูปแบบราชการไทย' },
    { key: 'analytics', label: 'สถิติและกราฟ' },
    { key: 'layout', label: 'จัดหน้า' },
  ];

  var DEFAULT_ELEMENT_PRESETS = {
    logo: { label: 'ตราครุฑ / โลโก้', align: 'center', props: { source: 'garuda', customUrl: '', height: 70, caption: '' } },
    heading: { label: 'หัวเรื่องรายงาน', text: 'รายงานสรุปผลแบบฟอร์ม', align: 'center', fontSize: 20, bold: true },
    text: { label: 'ข้อความทางการ', text: 'ระบุข้อความราชการหรือคำชี้แจง สามารถแทรกฟิลด์ข้อมูล เช่น {{survey.title}}', fontSize: 14, props: { indent: true } },
    field: { label: 'เลขที่หนังสือ', text: '{{doc.refNo}}', width: '50%', fontSize: 13 },
    meta_table: { label: 'ตารางอ้างอิงเอกสาร', props: { showCategory: true, showSurveyId: true, showDescription: true } },
    respondent_table: { label: 'ข้อมูลผู้ตอบ / ผู้ยื่นแบบฟอร์ม', props: { showRefId: true, showContact: true, showDuration: true, showScore: true } },
    rsvp_box: { label: 'กล่องตอบรับราชการ', props: { heading: 'ผลการตอบรับเข้าร่วม / ยืนยันการดำเนินการ', option1: 'ยินดีเข้าร่วมด้วยตนเอง', option2: 'ไม่สามารถเข้าร่วมได้', option3: 'มอบหมายผู้แทนเข้าร่วมแทน' } },
    kpi_strip: { label: 'การ์ดสรุป KPI', props: { metrics: ['totalResponses', 'avgRating', 'sd', 'levelText'] } },
    answers_detail: { label: 'รายละเอียดคำตอบรายข้อ', props: { showNumbers: true, showExamMeta: false } },
    analytics_summary: { label: 'กราฟและตารางสถิติรวม', props: { showBars: true, showComments: true } },
    checklist_table: { label: 'ตารางตรวจสอบรายการความพร้อม', props: {} },
    signature_block: { label: 'บล็อกลงนามราชการไทย', props: { count: 2, signer1Prefix: 'ลงชื่อ', signer1Role: 'ผู้จัดทำรายงาน', signer1Name: '', signer1Position: '', signer1Date: '', signer2Prefix: 'ลงชื่อ', signer2Role: 'ผู้ตรวจทาน / หัวหน้าหน่วยงาน', signer2Name: '', signer2Position: '', signer2Date: '' } },
    qr_verify: { label: 'กล่องยืนยัน QR', props: { note: 'เอกสารอิเล็กทรอนิกส์ยืนยันจากระบบ EDMS' } },
    divider: { label: 'เส้นคั่น', props: { style: 'solid', thickness: 1, color: '#0f172a' } },
    spacer: { label: 'ช่องว่าง', props: { height: 18 } },
    page_break: { label: 'ตัวแบ่งหน้า', props: {} },
    page_info: { label: 'เลขหน้าและเวลาพิมพ์', props: { leftText: '{{org.subtitle}}', showPrintTime: true, showPageNum: true } },
  };

  function createNewElement(type) {
    var preset = DEFAULT_ELEMENT_PRESETS[type] || {};
    return {
      id: uid(type),
      type: type,
      label: preset.label || type,
      text: preset.text || '',
      width: preset.width || '100%',
      align: preset.align || 'left',
      fontFamily: preset.fontFamily || '',
      fontSize: preset.fontSize || 0,
      bold: Boolean(preset.bold),
      italic: Boolean(preset.italic),
      color: preset.color || '',
      bgColor: preset.bgColor || '',
      borderWidth: preset.borderWidth || 0,
      borderStyle: preset.borderStyle || 'solid',
      borderColor: preset.borderColor || '',
      padding: preset.padding || 0,
      marginBottom: preset.marginBottom != null ? preset.marginBottom : 8,
      visible: true,
      props: clone(preset.props || {}),
    };
  }

  function ensureDraft(ctx) {
    var eng = global.SurveyReportEngine;
    if (!ctx.state.reportDraft) {
      var saved = ctx.state.settings && ctx.state.settings.reportConfig;
      ctx.state.reportDraft = eng.sanitizeReportConfig(saved || ctx.state.reportDefaults || eng.DEFAULT_REPORT_CONFIG);
    }
    if (!ctx.state.reportCat) ctx.state.reportCat = ctx.state.initialReportCat || 'rsvp_acknowledgment';
    if (!ctx.state.reportLeftTab) ctx.state.reportLeftTab = 'toolbox';
    if (!ctx.state.reportRightTab) ctx.state.reportRightTab = 'page';
    if (!ctx.state.reportSelBand) ctx.state.reportSelBand = 'details';
    if (!ctx.state.reportViewMode) ctx.state.reportViewMode = 'design';
    if (!ctx.state.reportZoom) ctx.state.reportZoom = 0.85;
    if (!ctx.state.reportHistory) ctx.state.reportHistory = { undo: [], redo: [] };
    if (!ctx.state.reportRespCache) ctx.state.reportRespCache = {};
    if (!ctx.state.reportSampleSurveyId) {
      var list = (ctx.state.data && ctx.state.data.surveys) || [];
      var matched = list.find(function (s) { return s.category === ctx.state.reportCat; }) || list[0];
      ctx.state.reportSampleSurveyId = matched ? matched.id : '';
    }
    return ctx.state.reportDraft;
  }

  function getActiveTemplate(ctx) {
    var eng = global.SurveyReportEngine;
    var draft = ensureDraft(ctx);
    var cat = ctx.state.reportCat || 'rsvp_acknowledgment';
    if (!draft.templatesByCategory[cat]) {
      draft.templatesByCategory[cat] = eng.buildPresetTemplate(cat);
    }
    return draft.templatesByCategory[cat];
  }

  function pushUndo(ctx) {
    var h = ctx.state.reportHistory;
    if (!h) return;
    h.undo.push(JSON.stringify(ctx.state.reportDraft));
    if (h.undo.length > 35) h.undo.shift();
    h.redo = [];
  }

  function findElementLoc(tpl, elId) {
    if (!tpl || !tpl.bands || !elId) return null;
    var keys = Object.keys(tpl.bands);
    for (var i = 0; i < keys.length; i++) {
      var bk = keys[i];
      var items = (tpl.bands[bk] && tpl.bands[bk].items) || [];
      for (var j = 0; j < items.length; j++) {
        if (items[j] && items[j].id === elId) {
          return { bandKey: bk, index: j, item: items[j] };
        }
      }
    }
    return null;
  }

  function buildIndividualItemsClient(survey, resp) {
    var qs = (resp && Array.isArray(resp.deliveredQuestions) && resp.deliveredQuestions.length)
      ? resp.deliveredQuestions
      : ((survey && Array.isArray(survey.questions)) ? survey.questions : []);
    var ans = (resp && resp.answers) || {};
    var qRes = (resp && resp.questionResults) || {};
    var num = 0;
    return qs.map(function (q) {
      if (q.type === 'section') {
        return { isSection: true, id: q.id, title: q.title || q.label || 'หัวข้อ' };
      }
      num += 1;
      var val = ans[q.id];
      var answered = val !== undefined && val !== null && val !== '' && (!Array.isArray(val) || val.length > 0);
      var displayText = '';
      var selectedList = null;
      var matrixRows = null;
      var rankingItems = null;
      var kind = 'text';
      var imageSrc = '';
      if (answered) {
        if (q.type === 'signature' && typeof val === 'string' && val.indexOf('data:image/') === 0) {
          kind = 'image';
          imageSrc = val;
        } else if (Array.isArray(val)) {
          if (q.type === 'ranking') {
            rankingItems = val.map(String);
          } else {
            selectedList = val.map(String);
          }
          displayText = val.join(', ');
        } else if (typeof val === 'object') {
          if (q.type === 'matrix' || Array.isArray(q.rows)) {
            kind = 'matrix';
            matrixRows = Object.keys(val).map(function (k) {
              var rowObj = (q.rows || []).find(function (rr) { return String(rr.id || rr.label || rr) === k; });
              return { label: rowObj ? (rowObj.label || k) : k, value: val[k], colLabel: String(val[k]) };
            });
          } else {
            displayText = JSON.stringify(val);
          }
        } else {
          displayText = String(val);
        }
      }
      return {
        isSection: false,
        id: q.id,
        num: num,
        type: q.type,
        title: q.title || q.label || ('ข้อ ' + num),
        answered: answered,
        displayText: displayText,
        selectedList: selectedList,
        matrixRows: matrixRows,
        rankingItems: rankingItems,
        kind: kind,
        imageSrc: imageSrc,
        examGrade: qRes[q.id] || null,
      };
    });
  }

  function buildAnalyticsClient(survey, responses) {
    var qs = (survey && Array.isArray(survey.questions)) ? survey.questions : [];
    var rList = Array.isArray(responses) ? responses : [];
    var questionStats = qs.map(function (q) {
      if (q.type === 'section') return { isSection: true, title: q.title || q.label || 'หัวข้อ' };
      var counts = {};
      var samples = [];
      var nums = [];
      var answeredCount = 0;
      rList.forEach(function (r) {
        var v = r && r.answers ? r.answers[q.id] : undefined;
        if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) return;
        answeredCount += 1;
        if (q.type === 'rating' || q.type === 'scale' || q.type === 'nps' || q.type === 'number') {
          var nv = Number(v);
          if (Number.isFinite(nv)) nums.push(nv);
          var lbl = String(v);
          counts[lbl] = (counts[lbl] || 0) + 1;
        } else if (Array.isArray(v)) {
          v.forEach(function (item) {
            var lbl2 = String(item);
            counts[lbl2] = (counts[lbl2] || 0) + 1;
          });
        } else if (typeof v === 'object') {
          samples.push(JSON.stringify(v));
        } else if (q.type === 'text' || q.type === 'textarea') {
          samples.push(String(v));
        } else {
          var lbl3 = String(v);
          counts[lbl3] = (counts[lbl3] || 0) + 1;
        }
      });
      var avg = null;
      var sd = null;
      if (nums.length) {
        var sum = nums.reduce(function (a, b) { return a + b; }, 0);
        avg = Math.round((sum / nums.length) * 100) / 100;
        if (nums.length > 1) {
          var vSum = nums.reduce(function (a, b) { return a + Math.pow(b - avg, 2); }, 0);
          sd = Math.round(Math.sqrt(vSum / (nums.length - 1)) * 100) / 100;
        } else {
          sd = 0;
        }
      }
      var distKeys = Object.keys(counts);
      var distribution = distKeys.map(function (k) {
        return {
          label: k,
          count: counts[k],
          pct: answeredCount > 0 ? Math.round((counts[k] / answeredCount) * 1000) / 10 : 0,
        };
      });
      return {
        isSection: false,
        id: q.id,
        title: q.title || q.label || q.id,
        kind: (q.type === 'rating' || q.type === 'scale') ? 'rating' : (q.type === 'matrix' ? 'matrix' : 'choice'),
        answeredCount: answeredCount,
        avg: avg,
        sd: sd,
        distribution: distribution,
        samples: samples,
      };
    });
    return { questionStats: questionStats };
  }

  function formatThaiDateNow() {
    var months = ['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
    var d = new Date();
    return {
      dateThai: d.getDate() + ' ' + months[d.getMonth()] + ' พ.ศ. ' + (d.getFullYear() + 543),
      timeThai: String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'),
    };
  }

  function formatThaiShort(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    var m = ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
    return d.getDate() + ' ' + m[d.getMonth()] + ' ' + (d.getFullYear() + 543) + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function formatDur(sec) {
    var n = Math.max(0, Number(sec || 0) || 0);
    if (!n) return '—';
    var m = Math.floor(n / 60);
    var s = n % 60;
    return m > 0 ? (m + ' นาที ' + s + ' วินาที') : (s + ' วินาที');
  }

  function buildPreviewContext(ctx) {
    var sList = (ctx.state.data && ctx.state.data.surveys) || [];
    var survey = sList.find(function (s) { return s.id === ctx.state.reportSampleSurveyId; }) || sList[0] || {
      id: 'survey_preview',
      title: 'แบบฟอร์มตัวอย่าง (' + ctx.state.reportCat + ')',
      description: 'กรุณาสร้างหรือเลือกแบบฟอร์มจริงจากเมนูด้านบนเพื่อดูข้อมูลจริง',
      category: ctx.state.reportCat,
      categoryLabel: ctx.state.reportCat,
      questions: [],
    };
    var rawResp = (ctx.state.reportRespCache && ctx.state.reportRespCache[survey.id]) || [];
    var responses = rawResp.map(function (r) {
      return Object.assign({}, r, {
        submittedThai: r.submittedThai || formatThaiShort(r.submittedAt),
        submittedDateThai: r.submittedDateThai || formatThaiDateNow().dateThai,
        submittedTimeThai: r.submittedTimeThai || formatThaiDateNow().timeThai,
      });
    });
    var isBlank = ctx.state.reportViewMode === 'blank';
    var selectedResponse = null;
    if (!isBlank && responses.length > 0) {
      if (ctx.state.reportSampleRespId) {
        selectedResponse = responses.find(function (r) { return String(r.id) === String(ctx.state.reportSampleRespId); }) || responses[0];
      } else {
        selectedResponse = responses[0];
      }
    }
    var indItems = selectedResponse ? buildIndividualItemsClient(survey, selectedResponse) : [];
    var analytics = isBlank ? { questionStats: [] } : buildAnalyticsClient(survey, rawResp);
    var now = formatThaiDateNow();
    var siteBrand = {
      title: (document.querySelector('.db-brand-title') && document.querySelector('.db-brand-title').textContent) || 'ระบบบริหารจัดการเอกสารอิเล็กทรอนิกส์ (EDMS)',
      subtitle: (document.querySelector('.db-brand-sub') && document.querySelector('.db-brand-sub').textContent) || 'สำนักงานป้องกันและบรรเทาสาธารณภัยจังหวัดระยอง',
      shortSubtitle: 'สนง.ปภ.จังหวัดระยอง',
    };
    return {
      survey: survey,
      responses: isBlank ? [] : responses,
      selectedResponse: selectedResponse,
      individualItems: indItems,
      analytics: analytics,
      siteBrand: siteBrand,
      reportLogoUrl: '/ddpm-logo.svg',
      generatedDateThai: now.dateThai,
      generatedTimeThai: now.timeThai,
      durationThai: selectedResponse ? formatDur(selectedResponse.timeSpentSeconds) : '—',
    };
  }

  function renderInspectorHtml(ctx, tpl) {
    var eng = global.SurveyReportEngine;
    var tab = ctx.state.reportRightTab || 'page';
    var loc = findElementLoc(tpl, ctx.state.reportSelId);
    if (tab === 'element' && !loc) tab = 'page';

    var tabsHtml = '<div class="cr-itabs">' +
      '<button type="button" class="cr-itab' + (tab === 'element' ? ' active' : '') + '" data-cr-rtab="element"' + (!loc ? ' disabled' : '') + '><i class="bi bi-sliders2"></i> วัตถุ</button>' +
      '<button type="button" class="cr-itab' + (tab === 'band' ? ' active' : '') + '" data-cr-rtab="band"><i class="bi bi-layers"></i> Band</button>' +
      '<button type="button" class="cr-itab' + (tab === 'page' ? ' active' : '') + '" data-cr-rtab="page"><i class="bi bi-file-earmark"></i> กระดาษ</button>' +
      '</div>';

    if (tab === 'element' && loc) {
      var el = loc.item;
      var p = el.props || {};
      var fontOpts = (eng.REPORT_FONT_OPTIONS || []).map(function (f) {
        return '<option value="' + esc(f.id) + '"' + (el.fontFamily === f.id ? ' selected' : '') + '>' + esc(f.label) + '</option>';
      }).join('');
      var widthOpts = ['25%', '33.33%', '50%', '66.66%', '75%', '100%'].map(function (w) {
        return '<option value="' + w + '"' + (el.width === w ? ' selected' : '') + '>' + w + '</option>';
      }).join('');

      var specific = '';
      if (el.type === 'logo') {
        specific = '<div class="cr-ig"><label>แหล่งตรา/โลโก้</label><select class="form-select form-select-sm" data-cr-prop="source">' +
          '<option value="garuda"' + (p.source === 'garuda' ? ' selected' : '') + '>ตราครุฑ (ทางการ)</option>' +
          '<option value="ddpm"' + (p.source === 'ddpm' ? ' selected' : '') + '>ตรา ปภ. (DDPM)</option>' +
          '<option value="survey"' + (p.source === 'survey' ? ' selected' : '') + '>โลโก้ประจำแบบฟอร์ม</option>' +
          '<option value="custom"' + (p.source === 'custom' ? ' selected' : '') + '>กำหนด URL เอง</option>' +
          '<option value="none"' + (p.source === 'none' ? ' selected' : '') + '>ไม่แสดงโลโก้</option>' +
          '</select></div>' +
          (p.source === 'custom' ? '<div class="cr-ig"><label>URL โลโก้</label><input class="form-control form-control-sm" data-cr-prop="customUrl" value="' + esc(p.customUrl || '') + '" placeholder="https://... หรือ /images/..."></div>' : '') +
          '<div class="cr-ig"><label>ความสูงโลโก้ (px)</label><input type="number" min="28" max="140" class="form-control form-control-sm" data-cr-prop="height" data-cr-num="1" value="' + esc(p.height || 70) + '"></div>' +
          '<div class="cr-ig"><label>คำบรรยายใต้โลโก้</label><input class="form-control form-control-sm" data-cr-prop="caption" value="' + esc(p.caption || '') + '"></div>';
      } else if (el.type === 'text') {
        specific = '<label class="cr-chk-line"><input type="checkbox" data-cr-prop="indent"' + (p.indent ? ' checked' : '') + '> ย่อหน้าแบบหนังสือราชการไทย</label>';
      } else if (el.type === 'divider') {
        specific = '<div class="cr-irow2">' +
          '<div class="cr-ig"><label>รูปแบบเส้น</label><select class="form-select form-select-sm" data-cr-prop="style"><option value="solid"' + (p.style === 'solid' ? ' selected' : '') + '>เส้นทึบ</option><option value="dashed"' + (p.style === 'dashed' ? ' selected' : '') + '>เส้นประ</option><option value="double"' + (p.style === 'double' ? ' selected' : '') + '>เส้นคู่</option></select></div>' +
          '<div class="cr-ig"><label>ความหนา (px)</label><input type="number" min="1" max="6" class="form-control form-control-sm" data-cr-prop="thickness" data-cr-num="1" value="' + esc(p.thickness || 1) + '"></div></div>' +
          '<div class="cr-ig"><label>สีเส้น</label><input type="color" class="form-control form-control-color form-control-sm" data-cr-prop="color" value="' + esc(p.color || '#0f172a') + '"></div>';
      } else if (el.type === 'spacer') {
        specific = '<div class="cr-ig"><label>ความสูงช่องว่าง (px)</label><input type="number" min="4" max="200" class="form-control form-control-sm" data-cr-prop="height" data-cr-num="1" value="' + esc(p.height || 18) + '"></div>';
      } else if (el.type === 'page_info') {
        specific = '<div class="cr-ig"><label>ข้อความฝั่งซ้าย</label><input class="form-control form-control-sm" data-cr-prop="leftText" value="' + esc(p.leftText || '{{org.subtitle}}') + '"></div>' +
          '<label class="cr-chk-line"><input type="checkbox" data-cr-prop="showPrintTime"' + (p.showPrintTime !== false ? ' checked' : '') + '> แสดงวันเวลาที่พิมพ์</label>' +
          '<label class="cr-chk-line"><input type="checkbox" data-cr-prop="showPageNum"' + (p.showPageNum !== false ? ' checked' : '') + '> แสดงเลขหน้า</label>';
      } else if (el.type === 'meta_table') {
        specific = '<label class="cr-chk-line"><input type="checkbox" data-cr-prop="showCategory"' + (p.showCategory !== false ? ' checked' : '') + '> แสดงหมวดหมู่</label>' +
          '<label class="cr-chk-line"><input type="checkbox" data-cr-prop="showSurveyId"' + (p.showSurveyId !== false ? ' checked' : '') + '> แสดงรหัสแบบฟอร์ม</label>' +
          '<label class="cr-chk-line"><input type="checkbox" data-cr-prop="showDescription"' + (p.showDescription !== false ? ' checked' : '') + '> แสดงคำชี้แจง/วัตถุประสงค์</label>';
      } else if (el.type === 'respondent_table') {
        specific = '<label class="cr-chk-line"><input type="checkbox" data-cr-prop="showRefId"' + (p.showRefId !== false ? ' checked' : '') + '> แสดงรหัสอ้างอิงคำตอบ</label>' +
          '<label class="cr-chk-line"><input type="checkbox" data-cr-prop="showContact"' + (p.showContact !== false ? ' checked' : '') + '> แสดงเบอร์โทร/อีเมล</label>' +
          '<label class="cr-chk-line"><input type="checkbox" data-cr-prop="showDuration"' + (p.showDuration !== false ? ' checked' : '') + '> แสดงเวลาที่ใช้ตอบ</label>' +
          '<label class="cr-chk-line"><input type="checkbox" data-cr-prop="showScore"' + (p.showScore ? ' checked' : '') + '> แสดงคะแนน/ผลประเมิน</label>';
      } else if (el.type === 'rsvp_box') {
        specific = '<div class="cr-ig"><label>หัวข้อกล่องตอบรับ</label><input class="form-control form-control-sm" data-cr-prop="heading" value="' + esc(p.heading || '') + '"></div>' +
          '<div class="cr-ig"><label>ตัวเลือกที่ 1</label><input class="form-control form-control-sm" data-cr-prop="option1" value="' + esc(p.option1 || '') + '"></div>' +
          '<div class="cr-ig"><label>ตัวเลือกที่ 2</label><input class="form-control form-control-sm" data-cr-prop="option2" value="' + esc(p.option2 || '') + '"></div>' +
          '<div class="cr-ig"><label>ตัวเลือกที่ 3</label><input class="form-control form-control-sm" data-cr-prop="option3" value="' + esc(p.option3 || '') + '"></div>';
      } else if (el.type === 'kpi_strip') {
        var activeM = Array.isArray(p.metrics) ? p.metrics : ['totalResponses', 'avgRating', 'sd', 'levelText'];
        var allM = [
          ['totalResponses', 'ผู้ตอบทั้งหมด (คน)'],
          ['avgRating', 'ค่าเฉลี่ยรวม (เต็ม 5)'],
          ['sd', 'ส่วนเบี่ยงเบน (S.D.)'],
          ['levelText', 'ระดับผลประเมิน'],
          ['avgScore', 'คะแนนเฉลี่ย (สอบ)'],
          ['passRate', 'อัตราผ่านเกณฑ์ (%)'],
          ['scoreOrStatus', 'สถานะผลลัพธ์'],
        ];
        specific = '<div class="cr-ig"><label>เลือกตัวชี้วัด (สูงสุด 4 รายการ)</label>' +
          allM.map(function (m) {
            var chk = activeM.indexOf(m[0]) >= 0;
            return '<label class="cr-chk-line"><input type="checkbox" data-cr-kpi="' + m[0] + '"' + (chk ? ' checked' : '') + '> ' + esc(m[1]) + '</label>';
          }).join('') + '</div>';
      } else if (el.type === 'answers_detail') {
        specific = '<label class="cr-chk-line"><input type="checkbox" data-cr-prop="showNumbers"' + (p.showNumbers !== false ? ' checked' : '') + '> แสดงเลขข้อ</label>' +
          '<label class="cr-chk-line"><input type="checkbox" data-cr-prop="showExamMeta"' + (p.showExamMeta ? ' checked' : '') + '> แสดงคอลัมน์คะแนนสอบ</label>';
      } else if (el.type === 'analytics_summary') {
        specific = '<label class="cr-chk-line"><input type="checkbox" data-cr-prop="showBars"' + (p.showBars !== false ? ' checked' : '') + '> แสดงกราฟแท่งสัดส่วน</label>' +
          '<label class="cr-chk-line"><input type="checkbox" data-cr-prop="showComments"' + (p.showComments !== false ? ' checked' : '') + '> แสดงข้อเสนอแนะปลายเปิด</label>';
      } else if (el.type === 'signature_block') {
        var cnt = Number(p.count) === 1 ? 1 : 2;
        specific = '<div class="cr-irow2">' +
          '<div class="cr-ig"><label>จำนวนผู้ลงนาม</label><select class="form-select form-select-sm" data-cr-prop="count" data-cr-num="1"><option value="1"' + (cnt === 1 ? ' selected' : '') + '>1 ช่อง</option><option value="2"' + (cnt === 2 ? ' selected' : '') + '>2 ช่อง (คู่)</option></select></div>' +
          '<div class="cr-ig"><label>ตำแหน่ง (กรณี 1 ช่อง)</label><select class="form-select form-select-sm" data-cr-prop="align"><option value="right"' + (p.align !== 'left' ? ' selected' : '') + '>ชิดขวา</option><option value="left"' + (p.align === 'left' ? ' selected' : '') + '>ชิดซ้าย</option></select></div></div>' +
          [1, 2].filter(function (n) { return n <= cnt; }).map(function (n) {
            return '<div class="cr-subbox"><div class="cr-subbox-t">ผู้ลงนามคนที่ ' + n + '</div>' +
              '<div class="cr-ig"><label>คำนำหน้า</label><input class="form-control form-control-sm" data-cr-prop="signer' + n + 'Prefix" value="' + esc(p['signer' + n + 'Prefix'] || 'ลงชื่อ') + '"></div>' +
              '<div class="cr-ig"><label>บทบาท / ตำแหน่งเริ่มต้น</label><input class="form-control form-control-sm" data-cr-prop="signer' + n + 'Role" value="' + esc(p['signer' + n + 'Role'] || '') + '"></div>' +
              '<div class="cr-ig"><label>ชื่อ-สกุล (รองรับ {{resp.name}})</label><input class="form-control form-control-sm" data-cr-prop="signer' + n + 'Name" value="' + esc(p['signer' + n + 'Name'] || '') + '"></div>' +
              '<div class="cr-ig"><label>ตำแหน่งจริง (รองรับ {{resp.position}})</label><input class="form-control form-control-sm" data-cr-prop="signer' + n + 'Position" value="' + esc(p['signer' + n + 'Position'] || '') + '"></div>' +
              '<div class="cr-ig"><label>วันที่ (รองรับ {{now.dateThai}})</label><input class="form-control form-control-sm" data-cr-prop="signer' + n + 'Date" value="' + esc(p['signer' + n + 'Date'] || '') + '"></div>' +
              '</div>';
          }).join('');
      } else if (el.type === 'qr_verify') {
        specific = '<div class="cr-ig"><label>ข้อความอ้างอิง</label><input class="form-control form-control-sm" data-cr-prop="note" value="' + esc(p.note || '') + '"></div>';
      }

      return tabsHtml + '<div class="cr-ibody">' +
        '<div class="cr-el-chip"><span class="cr-el-chip-type">' + esc(el.type) + '</span><span>ในส่วน ' + esc(loc.bandKey) + '</span></div>' +
        '<div class="cr-ig"><label>ชื่อหัวข้อ / Label</label><input class="form-control form-control-sm" data-cr-field="label" data-cr-tok-target="1" value="' + esc(el.label || '') + '"></div>' +
        ((el.type === 'heading' || el.type === 'text' || el.type === 'field')
          ? '<div class="cr-ig"><label>ข้อความ (คลิกฟิลด์ทางซ้ายเพื่อแทรก {{...}})</label><textarea rows="3" class="form-control form-control-sm" data-cr-field="text" data-cr-tok-target="1">' + esc(el.text || '') + '</textarea></div>'
          : '') +
        (specific ? '<div class="cr-isec"><div class="cr-isec-t">คุณสมบัติเฉพาะ</div>' + specific + '</div>' : '') +
        '<div class="cr-isec"><div class="cr-isec-t">การจัดวางและตัวอักษร</div>' +
        '<div class="cr-irow2">' +
          '<div class="cr-ig"><label>ความกว้าง</label><select class="form-select form-select-sm" data-cr-field="width">' + widthOpts + '</select></div>' +
          '<div class="cr-ig"><label>จัดแนว</label><select class="form-select form-select-sm" data-cr-field="align"><option value="left"' + (el.align === 'left' ? ' selected' : '') + '>ซ้าย</option><option value="center"' + (el.align === 'center' ? ' selected' : '') + '>กลาง</option><option value="right"' + (el.align === 'right' ? ' selected' : '') + '>ขวา</option></select></div>' +
        '</div>' +
        '<div class="cr-irow2">' +
          '<div class="cr-ig"><label>ขนาดอักษร (0=ค่าเริ่มต้น)</label><input type="number" min="0" max="42" class="form-control form-control-sm" data-cr-field="fontSize" data-cr-num="1" value="' + esc(el.fontSize || 0) + '"></div>' +
          '<div class="cr-ig"><label>ฟอนต์</label><select class="form-select form-select-sm" data-cr-field="fontFamily"><option value="">ตามหน้ากระดาษ</option>' + fontOpts + '</select></div>' +
        '</div>' +
        '<div class="cr-btn-row">' +
          '<button type="button" class="cr-mini-tgl' + (el.bold ? ' active' : '') + '" data-cr-tgl="bold"><i class="bi bi-type-bold"></i> หนา</button>' +
          '<button type="button" class="cr-mini-tgl' + (el.italic ? ' active' : '') + '" data-cr-tgl="italic"><i class="bi bi-type-italic"></i> เอียง</button>' +
          '<button type="button" class="cr-mini-tgl' + (el.visible !== false ? ' active' : '') + '" data-cr-tgl="visible"><i class="bi ' + (el.visible !== false ? 'bi-eye' : 'bi-eye-slash') + '"></i> แสดง</button>' +
        '</div>' +
        '<div class="cr-irow2">' +
          '<div class="cr-ig"><label>สีตัวอักษร</label><input type="color" class="form-control form-control-color form-control-sm" data-cr-field="color" value="' + esc(el.color || tpl.page.primaryColor || '#0f172a') + '"></div>' +
          '<div class="cr-ig"><label>สีพื้นหลัง</label><input type="color" class="form-control form-control-color form-control-sm" data-cr-field="bgColor" value="' + esc((el.bgColor && el.bgColor !== 'transparent') ? el.bgColor : '#ffffff') + '"></div>' +
        '</div>' +
        '<div class="cr-irow2">' +
          '<div class="cr-ig"><label>ระยะขอบใน (px)</label><input type="number" min="0" max="40" class="form-control form-control-sm" data-cr-field="padding" data-cr-num="1" value="' + esc(el.padding || 0) + '"></div>' +
          '<div class="cr-ig"><label>ระยะล่าง (px)</label><input type="number" min="0" max="60" class="form-control form-control-sm" data-cr-field="marginBottom" data-cr-num="1" value="' + esc(el.marginBottom != null ? el.marginBottom : 8) + '"></div>' +
        '</div>' +
        '<div class="cr-irow2">' +
          '<div class="cr-ig"><label>ความหนาเส้นกรอบ</label><input type="number" min="0" max="4" class="form-control form-control-sm" data-cr-field="borderWidth" data-cr-num="1" value="' + esc(el.borderWidth || 0) + '"></div>' +
          '<div class="cr-ig"><label>สีกรอบ</label><input type="color" class="form-control form-control-color form-control-sm" data-cr-field="borderColor" value="' + esc(el.borderColor || '#cbd5e1') + '"></div>' +
        '</div>' +
        '</div>' +
        '<div class="cr-isec"><div class="cr-isec-t">เงื่อนไขการแสดงผล</div>' +
          '<label class="cr-chk-line"><input type="checkbox" data-cr-prop="onlyWhenIndividual"' + (p.onlyWhenIndividual ? ' checked' : '') + '> แสดงเฉพาะโหมดรายบุคคล</label>' +
          '<label class="cr-chk-line"><input type="checkbox" data-cr-prop="onlyWhenSummary"' + (p.onlyWhenSummary ? ' checked' : '') + '> แสดงเฉพาะโหมดสรุปภาพรวม</label>' +
        '</div>' +
        '<div class="cr-el-footer-acts">' +
          '<button type="button" class="srv-btn-ghost srv-btn-sm" data-cr-act="dup" data-cr-el="' + esc(el.id) + '"><i class="bi bi-copy"></i> ทำซ้ำ</button>' +
          '<button type="button" class="srv-btn-ghost srv-btn-sm text-danger" data-cr-act="del" data-cr-el="' + esc(el.id) + '"><i class="bi bi-trash3"></i> ลบวัตถุ</button>' +
        '</div>' +
        '</div>';
    }

    if (tab === 'band') {
      var bk = ctx.state.reportSelBand || 'details';
      var bMeta = (eng.REPORT_BAND_ORDER || []).find(function (b) { return b.key === bk; }) || { key: bk, label: bk, desc: '' };
      var b = tpl.bands[bk] || { visible: true, minHeight: 28, padding: 4, bgColor: '', borderBottom: false };
      return tabsHtml + '<div class="cr-ibody">' +
        '<div class="cr-ig"><label>เลือกส่วน (Report Band)</label><select class="form-select form-select-sm" data-cr-sel-band-dd="1">' +
        (eng.REPORT_BAND_ORDER || []).map(function (bm) {
          return '<option value="' + bm.key + '"' + (bm.key === bk ? ' selected' : '') + '>' + esc(bm.label) + '</option>';
        }).join('') + '</select></div>' +
        '<div class="small text-muted mb-2">' + esc(bMeta.desc) + '</div>' +
        '<label class="cr-chk-line"><input type="checkbox" data-cr-band-prop="visible"' + (b.visible ? ' checked' : '') + '> แสดงส่วนนี้เมื่อพิมพ์รายงาน</label>' +
        '<label class="cr-chk-line"><input type="checkbox" data-cr-band-prop="borderBottom"' + (b.borderBottom ? ' checked' : '') + '> แสดงเส้นคั่นด้านล่าง</label>' +
        '<div class="cr-irow2 mt-2">' +
          '<div class="cr-ig"><label>ความสูงขั้นต่ำ (px)</label><input type="number" min="0" max="400" class="form-control form-control-sm" data-cr-band-prop="minHeight" data-cr-num="1" value="' + esc(b.minHeight || 0) + '"></div>' +
          '<div class="cr-ig"><label>Padding (px)</label><input type="number" min="0" max="40" class="form-control form-control-sm" data-cr-band-prop="padding" data-cr-num="1" value="' + esc(b.padding != null ? b.padding : 4) + '"></div>' +
        '</div>' +
        '<div class="cr-ig"><label>สีพื้นหลังส่วนนี้</label><input type="color" class="form-control form-control-color form-control-sm" data-cr-band-prop="bgColor" value="' + esc((b.bgColor && b.bgColor !== 'transparent') ? b.bgColor : '#ffffff') + '"></div>' +
        '</div>';
    }

    // Page setup tab
    var pg = tpl.page || {};
    var mm = pg.marginsMm || { top: 15, right: 15, bottom: 15, left: 15 };
    var pFonts = (eng.REPORT_FONT_OPTIONS || []).map(function (f) {
      return '<option value="' + esc(f.id) + '"' + (pg.fontFamily === f.id ? ' selected' : '') + '>' + esc(f.label) + '</option>';
    }).join('');
    return tabsHtml + '<div class="cr-ibody">' +
      '<div class="cr-ig"><label>ชื่อแม่แบบรายงาน</label><input class="form-control form-control-sm" data-cr-tpl="label" value="' + esc(tpl.label || '') + '"></div>' +
      '<div class="cr-ig"><label>โหมดการพิมพ์เริ่มต้น</label><select class="form-select form-select-sm" data-cr-tpl="mode">' +
        '<option value="auto"' + (tpl.mode === 'auto' ? ' selected' : '') + '>อัตโนมัติ (ตามผู้ตอบ)</option>' +
        '<option value="individual"' + (tpl.mode === 'individual' ? ' selected' : '') + '>รายบุคคล (แบบตอบรับ/ใบสอบ)</option>' +
        '<option value="summary"' + (tpl.mode === 'summary' ? ' selected' : '') + '>สรุปภาพรวม (สถิติและกราฟ)</option>' +
      '</select></div>' +
      '<div class="cr-isec"><div class="cr-isec-t">ขนาดกระดาษและการวางหน้า</div>' +
        '<div class="cr-irow2">' +
          '<div class="cr-ig"><label>ขนาดกระดาษ</label><select class="form-select form-select-sm" data-cr-page="size"><option value="A4"' + (pg.size === 'A4' ? ' selected' : '') + '>A4</option><option value="A5"' + (pg.size === 'A5' ? ' selected' : '') + '>A5</option><option value="Letter"' + (pg.size === 'Letter' ? ' selected' : '') + '>Letter</option></select></div>' +
          '<div class="cr-ig"><label>แนวกระดาษ</label><select class="form-select form-select-sm" data-cr-page="orientation"><option value="portrait"' + (pg.orientation !== 'landscape' ? ' selected' : '') + '>แนวตั้ง</option><option value="landscape"' + (pg.orientation === 'landscape' ? ' selected' : '') + '>แนวนอน</option></select></div>' +
        '</div>' +
        '<div class="cr-irow2">' +
          '<div class="cr-ig"><label>ขอบบน (mm)</label><input type="number" min="4" max="35" class="form-control form-control-sm" data-cr-margin="top" value="' + esc(mm.top) + '"></div>' +
          '<div class="cr-ig"><label>ขอบล่าง (mm)</label><input type="number" min="4" max="35" class="form-control form-control-sm" data-cr-margin="bottom" value="' + esc(mm.bottom) + '"></div>' +
        '</div>' +
        '<div class="cr-irow2">' +
          '<div class="cr-ig"><label>ขอบซ้าย (mm)</label><input type="number" min="4" max="35" class="form-control form-control-sm" data-cr-margin="left" value="' + esc(mm.left) + '"></div>' +
          '<div class="cr-ig"><label>ขอบขวา (mm)</label><input type="number" min="4" max="35" class="form-control form-control-sm" data-cr-margin="right" value="' + esc(mm.right) + '"></div>' +
        '</div>' +
      '</div>' +
      '<div class="cr-isec"><div class="cr-isec-t">ตัวอักษรและสีหลัก</div>' +
        '<div class="cr-ig"><label>ฟอนต์หลัก</label><select class="form-select form-select-sm" data-cr-page="fontFamily">' + pFonts + '</select></div>' +
        '<div class="cr-ig"><label>ขนาดตัวอักษรพื้นฐาน (px)</label><input type="number" min="11" max="20" class="form-control form-control-sm" data-cr-page="baseFontSize" data-cr-num="1" value="' + esc(pg.baseFontSize || 14) + '"></div>' +
        '<div class="cr-irow3">' +
          '<div class="cr-ig"><label>สีหลัก</label><input type="color" class="form-control form-control-color form-control-sm" data-cr-page="primaryColor" value="' + esc(pg.primaryColor || '#0f172a') + '"></div>' +
          '<div class="cr-ig"><label>สีเน้น</label><input type="color" class="form-control form-control-color form-control-sm" data-cr-page="accentColor" value="' + esc(pg.accentColor || '#0f172a') + '"></div>' +
          '<div class="cr-ig"><label>สีเส้น</label><input type="color" class="form-control form-control-color form-control-sm" data-cr-page="borderColor" value="' + esc(pg.borderColor || '#cbd5e1') + '"></div>' +
        '</div>' +
      '</div>' +
      '<div class="cr-isec"><div class="cr-isec-t">ลายน้ำและตัวช่วย</div>' +
        '<div class="cr-ig"><label>ข้อความลายน้ำ (เว้นว่าง = ไม่แสดง)</label><input class="form-control form-control-sm" data-cr-page="watermarkText" value="' + esc(pg.watermarkText || '') + '" placeholder="เช่น สำเนาคู่ฉบับ"></div>' +
        '<label class="cr-chk-line"><input type="checkbox" data-cr-page="showPageBorder"' + (pg.showPageBorder ? ' checked' : '') + '> แสดงกรอบรอบหน้ากระดาษ</label>' +
        '<label class="cr-chk-line"><input type="checkbox" data-cr-page="showGrid"' + (pg.showGrid ? ' checked' : '') + '> แสดงเส้นตารางช่วยจัดวาง (เฉพาะตอนออกแบบ)</label>' +
      '</div>' +
      '</div>';
  }

  function renderHtml(ctx) {
    var eng = global.SurveyReportEngine;
    if (!eng) return '<div class="alert alert-warning">ไม่พบไลบรารีออกแบบรายงาน (report-engine.js)</div>';
    ensureDraft(ctx);
    var tpl = getActiveTemplate(ctx);
    var cat = ctx.state.reportCat;
    var leftTab = ctx.state.reportLeftTab || 'toolbox';
    var viewMode = ctx.state.reportViewMode || 'design';
    var zoom = Number(ctx.state.reportZoom || 0.85);
    var sList = (ctx.state.data && ctx.state.data.surveys) || [];
    var sampleSurveyId = ctx.state.reportSampleSurveyId || (sList[0] ? sList[0].id : '');
    var respList = (sampleSurveyId && ctx.state.reportRespCache && ctx.state.reportRespCache[sampleSurveyId]) || [];

    var catTabs = (eng.REPORT_CATEGORIES || []).map(function (c) {
      return '<button type="button" class="cr-cat-btn' + (c.id === cat ? ' active' : '') + '" data-cr-cat="' + c.id + '">' +
        '<i class="bi ' + c.icon + '"></i> ' + esc(c.shortLabel) + '</button>';
    }).join('');

    var leftBody = '';
    if (leftTab === 'toolbox') {
      leftBody = TOOLBOX_GROUPS.map(function (grp) {
        var items = (eng.REPORT_TOOLBOX || []).filter(function (t) { return t.group === grp.key; });
        if (!items.length) return '';
        return '<div class="cr-grp-t">' + esc(grp.label) + '</div><div class="cr-tool-list">' +
          items.map(function (t) {
            return '<button type="button" class="cr-tool-item" draggable="true" data-cr-add-type="' + t.type + '">' +
              '<i class="bi ' + t.icon + '"></i><span>' + esc(t.label) + '</span></button>';
          }).join('') + '</div>';
      }).join('');
    } else if (leftTab === 'fields') {
      var groups = {};
      (eng.REPORT_TOKENS || []).forEach(function (tk) {
        if (!groups[tk.group]) groups[tk.group] = [];
        groups[tk.group].push(tk);
      });
      leftBody = '<div class="small text-muted px-1 mb-2">คลิกฟิลด์เพื่อแทรก <code>{{...}}</code> ลงในวัตถุที่เลือก</div>' +
        Object.keys(groups).map(function (g) {
          return '<div class="cr-grp-t">' + esc(g) + '</div><div class="cr-tok-list">' +
            groups[g].map(function (tk) {
              return '<button type="button" class="cr-tok-btn" data-cr-insert-tok="' + esc(tk.token) + '">' +
                '<span class="cr-tok-lbl">' + esc(tk.label) + '</span><code>' + esc(tk.token) + '</code></button>';
            }).join('') + '</div>';
        }).join('');
    } else {
      leftBody = (eng.REPORT_BAND_ORDER || []).map(function (bm) {
        var b = tpl.bands[bm.key] || { visible: true, items: [] };
        return '<div class="cr-tree-band">' +
          '<div class="cr-tree-bhead' + (ctx.state.reportSelBand === bm.key && !ctx.state.reportSelId ? ' active' : '') + '" data-cr-tree-band="' + bm.key + '">' +
            '<span><i class="bi bi-layers"></i> ' + esc(bm.label.split(' (')[0]) + ' <small>(' + b.items.length + ')</small></span>' +
            '<button type="button" class="cr-band-btn" data-cr-band-toggle="' + bm.key + '"><i class="bi ' + (b.visible ? 'bi-eye' : 'bi-eye-slash') + '"></i></button>' +
          '</div>' +
          (b.items.length ? b.items.map(function (el) {
            return '<button type="button" class="cr-tree-el' + (ctx.state.reportSelId === el.id ? ' active' : '') + '" data-cr-tree-el="' + esc(el.id) + '" data-cr-band="' + bm.key + '">' +
              '<span>' + esc(el.label || el.type) + '</span><span class="cr-tree-type">' + esc(el.type) + '</span></button>';
          }).join('') : '<div class="cr-tree-empty">ว่าง</div>') +
        '</div>';
      }).join('');
    }

    var paperW = getPaperWidthPx(tpl.page.size, tpl.page.orientation);
    var previewCtx = buildPreviewContext(ctx);
    var paperHtml = eng.renderCrystalReportHtml(tpl, previewCtx, {
      isDesignMode: viewMode === 'design',
      selectedId: ctx.state.reportSelId,
      selectedBand: ctx.state.reportSelBand,
      mode: tpl.mode === 'auto' ? (previewCtx.selectedResponse ? 'individual' : 'summary') : tpl.mode,
    });

    var realReportHref = sampleSurveyId
      ? ('/surveys/report/' + encodeURIComponent(sampleSurveyId) + '?template=' + encodeURIComponent(cat) + (tpl.mode && tpl.mode !== 'auto' ? '&mode=' + encodeURIComponent(tpl.mode) : '') + (ctx.state.reportSampleRespId ? '&responseId=' + encodeURIComponent(ctx.state.reportSampleRespId) : ''))
      : '#';

    var h = ctx.state.reportHistory || { undo: [], redo: [] };

    return '<div class="cr-studio">' +
      // Category selector strip
      '<div class="cr-cat-strip">' +
        '<div class="cr-cat-label"><i class="bi bi-layout-text-window-reverse"></i> ประเภทรายงาน</div>' +
        '<div class="cr-cat-pills">' + catTabs + '</div>' +
      '</div>' +

      // Studio toolbar
      '<div class="cr-toolbar">' +
        '<div class="cr-tb-group">' +
          '<button type="button" class="cr-tbtn' + (viewMode === 'design' ? ' active' : '') + '" data-cr-vmode="design"><i class="bi bi-bounding-box"></i> ออกแบบ</button>' +
          '<button type="button" class="cr-tbtn' + (viewMode === 'preview' ? ' active' : '') + '" data-cr-vmode="preview"><i class="bi bi-eye"></i> ตัวอย่างจริง</button>' +
          '<button type="button" class="cr-tbtn' + (viewMode === 'blank' ? ' active' : '') + '" data-cr-vmode="blank"><i class="bi bi-file-earmark"></i> ฟอร์มเปล่า</button>' +
        '</div>' +
        '<div class="cr-tb-group">' +
          '<select class="form-select form-select-sm cr-sel-survey" id="crSampleSurveySel" title="เลือกแบบฟอร์มตัวอย่าง">' +
            (sList.length ? sList.map(function (s) {
              return '<option value="' + esc(s.id) + '"' + (s.id === sampleSurveyId ? ' selected' : '') + '>' + esc(s.title) + '</option>';
            }).join('') : '<option value="">ยังไม่มีแบบฟอร์มจริง</option>') +
          '</select>' +
          '<select class="form-select form-select-sm cr-sel-resp" id="crSampleRespSel" title="เลือกผู้ตอบตัวอย่าง">' +
            '<option value="">' + (respList.length ? 'ผู้ตอบล่าสุดอัตโนมัติ' : 'ไม่มีคำตอบ') + '</option>' +
            respList.slice(0, 50).map(function (r) {
              return '<option value="' + esc(r.id) + '"' + (String(r.id) === String(ctx.state.reportSampleRespId || '') ? ' selected' : '') + '>' + esc(r.respondentName || 'ไม่ระบุชื่อ') + '</option>';
            }).join('') +
          '</select>' +
        '</div>' +
        '<div class="cr-tb-group">' +
          '<button type="button" class="cr-tbtn" id="crUndoBtn" title="ย้อนกลับ"' + (!h.undo.length ? ' disabled' : '') + '><i class="bi bi-arrow-counterclockwise"></i></button>' +
          '<button type="button" class="cr-tbtn" id="crRedoBtn" title="ทำซ้ำ"' + (!h.redo.length ? ' disabled' : '') + '><i class="bi bi-arrow-clockwise"></i></button>' +
          '<select class="form-select form-select-sm" id="crZoomSel" style="width:82px;">' +
            [0.6, 0.75, 0.85, 1, 1.15, 1.25].map(function (z) {
              return '<option value="' + z + '"' + (Math.abs(zoom - z) < 0.01 ? ' selected' : '') + '>' + Math.round(z * 100) + '%</option>';
            }).join('') +
          '</select>' +
        '</div>' +
        '<div class="cr-tb-group cr-tb-right">' +
          '<button type="button" class="srv-btn-ghost srv-btn-sm" id="crResetBtn" title="คืนค่าแม่แบบมาตรฐาน"><i class="bi bi-arrow-repeat"></i> ค่าเริ่มต้น</button>' +
          '<button type="button" class="srv-btn-ghost srv-btn-sm" id="crExportBtn" title="ส่งออก JSON"><i class="bi bi-download"></i> JSON</button>' +
          '<label class="srv-btn-ghost srv-btn-sm mb-0" style="cursor:pointer;" title="นำเข้า JSON"><i class="bi bi-upload"></i> นำเข้า<input type="file" accept="application/json,.json" id="crImportInp" hidden></label>' +
          '<button type="button" class="srv-btn-ghost srv-btn-sm" id="crPrintBtn"><i class="bi bi-printer"></i> พิมพ์</button>' +
          (sampleSurveyId ? '<a class="srv-btn-ghost srv-btn-sm" href="' + realReportHref + '" target="_blank" rel="noopener"><i class="bi bi-box-arrow-up-right"></i> เปิดจริง</a>' : '') +
          '<button type="button" class="srv-btn-primary srv-btn-sm" id="crSaveBtn"><i class="bi bi-save2"></i> บันทึกแม่แบบ</button>' +
        '</div>' +
      '</div>' +

      // Main 3-column workbench
      '<div class="cr-workspace">' +
        '<aside class="cr-left">' +
          '<div class="cr-itabs">' +
            '<button type="button" class="cr-itab' + (leftTab === 'toolbox' ? ' active' : '') + '" data-cr-ltab="toolbox"><i class="bi bi-grid-3x3-gap"></i> วัตถุ</button>' +
            '<button type="button" class="cr-itab' + (leftTab === 'fields' ? ' active' : '') + '" data-cr-ltab="fields"><i class="bi bi-braces"></i> ฟิลด์</button>' +
            '<button type="button" class="cr-itab' + (leftTab === 'tree' ? ' active' : '') + '" data-cr-ltab="tree"><i class="bi bi-diagram-3"></i> โครงสร้าง</button>' +
          '</div>' +
          '<div class="cr-lbody">' + leftBody + '</div>' +
        '</aside>' +

        '<section class="cr-canvas-wrap">' +
          '<div class="cr-paper-stage" style="width:' + Math.round(paperW * zoom) + 'px;">' +
            '<div class="cr-paper-scale" id="crPaperScale" style="width:' + paperW + 'px;transform:scale(' + zoom + ');transform-origin:top left;">' +
              paperHtml +
            '</div>' +
          '</div>' +
        '</section>' +

        '<aside class="cr-right">' +
          renderInspectorHtml(ctx, tpl) +
        '</aside>' +
      '</div>' +
    '</div>';
  }

  function printPreviewPaper(ctx) {
    var eng = global.SurveyReportEngine;
    var tpl = getActiveTemplate(ctx);
    var previewCtx = buildPreviewContext(ctx);
    var html = eng.renderCrystalReportHtml(tpl, previewCtx, {
      isDesignMode: false,
      mode: tpl.mode === 'auto' ? (previewCtx.selectedResponse ? 'individual' : 'summary') : tpl.mode,
    });
    var mm = tpl.page.marginsMm || { top: 15, right: 15, bottom: 15, left: 15 };
    var iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    var doc = iframe.contentWindow.document;
    doc.open();
    doc.write('<!DOCTYPE html><html lang="th"><head><meta charset="utf-8">' +
      '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;600;700&family=Noto+Sans+Thai:wght@400;600;700&family=Noto+Serif+Thai:wght@400;700&family=Inter:wght@400;600;700&display=swap">' +
      '<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css">' +
      '<style>' +
      '@page { size: ' + tpl.page.size + ' ' + tpl.page.orientation + '; margin: ' + mm.top + 'mm ' + mm.right + 'mm ' + mm.bottom + 'mm ' + mm.left + 'mm; }' +
      'body{margin:0;background:#fff;color:#0f172a;-webkit-print-color-adjust:exact;print-color-adjust:exact;}' +
      '.cr-paper-inner{padding:0 !important;border:none !important;position:relative;}' +
      '.cr-table{width:100%;border-collapse:collapse;font-size:0.93em;}' +
      '.cr-table th,.cr-table td{border:1px solid #cbd5e1;padding:6px 8px;vertical-align:top;}' +
      '.cr-table th{background:#f1f5f9;font-weight:700;text-align:left;}' +
      '.cr-sec-title{font-weight:700;font-size:1em;border-left:4px solid #0f172a;padding:3px 8px;background:#f8fafc;margin:4px 0 6px;}' +
      '.cr-rsvp-box{border:1.5px solid #0f172a;padding:12px 14px;border-radius:4px;}' +
      '.cr-rsvp-head{font-weight:700;margin-bottom:8px;}' +
      '.cr-rsvp-opt{display:flex;align-items:center;gap:8px;margin:6px 0;}' +
      '.cr-chk{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border:1.5px solid #0f172a;font-size:12px;font-weight:700;flex-shrink:0;}' +
      '.cr-chk.is-checked{background:#0f172a;color:#fff;}' +
      '.cr-kpi-grid{display:grid;gap:8px;}' +
      '.cr-kpi-cell{border:1px solid #cbd5e1;border-radius:4px;padding:10px;text-align:center;background:#f8fafc;}' +
      '.cr-kpi-val{font-size:1.35em;font-weight:700;font-variant-numeric:tabular-nums;}' +
      '.cr-kpi-lbl{font-size:0.78em;color:#475569;margin-top:2px;}' +
      '.cr-bar-track{height:10px;background:#e2e8f0;border-radius:99px;overflow:hidden;}' +
      '.cr-bar-fill{height:100%;background:#0f172a;}' +
      '.cr-sign-table{width:100%;border-collapse:collapse;margin-top:16px;}' +
      '.cr-sign-cell{text-align:center;padding:12px 8px;vertical-align:bottom;}' +
      '.cr-sign-line{margin-bottom:4px;}' +
      '.cr-sign-role,.cr-sign-date{color:#334155;font-size:0.92em;}' +
      '.cr-qr-box{display:flex;align-items:center;gap:10px;border:1px solid #cbd5e1;padding:8px 10px;border-radius:4px;}' +
      '.cr-qr-badge{font-size:28px;line-height:1;}' +
      '.cr-page-info{display:flex;justify-content:space-between;font-size:0.8em;color:#64748b;}' +
      '.cr-watermark{position:fixed;inset:0;display:grid;grid-template-columns:1fr 1fr;place-items:center;pointer-events:none;opacity:0.08;font-size:38px;font-weight:700;transform:rotate(-25deg);}' +
      '.cr-mono{font-family:monospace;font-size:0.88em;}' +
      '.cr-num{text-align:right;font-variant-numeric:tabular-nums;}' +
      '.cr-tag-ok{color:#166534;font-weight:700;}.cr-tag-err{color:#991b1b;font-weight:700;}.cr-tag-neu{color:#475569;}' +
      '.cr-row-section td{background:#e2e8f0;font-weight:700;}' +
      '.cr-stat-block{margin-bottom:10px;page-break-inside:avoid;}.cr-stat-q{font-weight:700;margin-bottom:4px;}.cr-stat-meta{font-weight:400;font-size:0.85em;color:#64748b;}' +
      '.cr-comments{margin:4px 0 0;padding-left:20px;font-size:0.9em;}' +
      '.cr-band-body{display:flex;flex-wrap:wrap;align-items:flex-start;}' +
      '.cr-muted-box{border:1px dashed #cbd5e1;color:#64748b;padding:8px;font-size:0.85em;text-align:center;}' +
      '</style></head><body>' + html + '</body></html>');
    doc.close();
    setTimeout(function () {
      try {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
      } catch (e) {}
      setTimeout(function () {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }, 350);
  }

  async function ensureSurveyResponsesLoaded(ctx, surveyId) {
    if (!surveyId) return;
    if (ctx.state.reportRespCache && Array.isArray(ctx.state.reportRespCache[surveyId])) return;
    try {
      var res = await fetch('/saraban/api/surveys/' + encodeURIComponent(surveyId) + '/responses', { credentials: 'same-origin' });
      if (!res.ok) return;
      var j = await res.json().catch(function () { return {}; });
      ctx.state.reportRespCache = ctx.state.reportRespCache || {};
      ctx.state.reportRespCache[surveyId] = Array.isArray(j.responses) ? j.responses : [];
      if (ctx.state.reportSampleSurveyId === surveyId && ctx.state.settingsTab === 'report') {
        ctx.rerender();
      }
    } catch (e) {}
  }

  function refreshCanvasOnly(ctx) {
    var eng = global.SurveyReportEngine;
    var scaleEl = document.getElementById('crPaperScale');
    if (!scaleEl || !eng) return;
    var tpl = getActiveTemplate(ctx);
    var previewCtx = buildPreviewContext(ctx);
    scaleEl.innerHTML = eng.renderCrystalReportHtml(tpl, previewCtx, {
      isDesignMode: (ctx.state.reportViewMode || 'design') === 'design',
      selectedId: ctx.state.reportSelId,
      selectedBand: ctx.state.reportSelBand,
      mode: tpl.mode === 'auto' ? (previewCtx.selectedResponse ? 'individual' : 'summary') : tpl.mode,
    });
    bindCanvasInteractions(ctx);
  }

  function bindCanvasInteractions(ctx) {
    var scaleEl = document.getElementById('crPaperScale');
    if (!scaleEl) return;
    var tpl = getActiveTemplate(ctx);

    scaleEl.querySelectorAll('[data-cr-el]').forEach(function (elNode) {
      if (elNode.tagName === 'BUTTON') return;
      elNode.addEventListener('click', function (e) {
        if (e.target.closest('[data-cr-act]')) return;
        e.stopPropagation();
        ctx.state.reportSelId = elNode.getAttribute('data-cr-el');
        ctx.state.reportSelBand = elNode.getAttribute('data-cr-band') || ctx.state.reportSelBand;
        ctx.state.reportRightTab = 'element';
        ctx.rerender();
      });
      elNode.addEventListener('dragstart', function (e) {
        e.stopPropagation();
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', JSON.stringify({ kind: 'move', id: elNode.getAttribute('data-cr-el') }));
      });
      elNode.addEventListener('dragover', function (e) {
        e.preventDefault();
        elNode.classList.add('is-drop-over');
      });
      elNode.addEventListener('dragleave', function () {
        elNode.classList.remove('is-drop-over');
      });
      elNode.addEventListener('drop', function (e) {
        e.preventDefault();
        e.stopPropagation();
        elNode.classList.remove('is-drop-over');
        var payload = null;
        try { payload = JSON.parse(e.dataTransfer.getData('text/plain') || '{}'); } catch (err) {}
        if (!payload) return;
        var targetId = elNode.getAttribute('data-cr-el');
        var targetLoc = findElementLoc(tpl, targetId);
        if (!targetLoc) return;
        pushUndo(ctx);
        if (payload.kind === 'add' && payload.type) {
          var newEl = createNewElement(payload.type);
          tpl.bands[targetLoc.bandKey].items.splice(targetLoc.index, 0, newEl);
          ctx.state.reportSelId = newEl.id;
          ctx.state.reportSelBand = targetLoc.bandKey;
          ctx.state.reportRightTab = 'element';
          ctx.rerender();
        } else if (payload.kind === 'move' && payload.id && payload.id !== targetId) {
          var srcLoc = findElementLoc(tpl, payload.id);
          if (!srcLoc) return;
          var moved = tpl.bands[srcLoc.bandKey].items.splice(srcLoc.index, 1)[0];
          var newTarget = findElementLoc(tpl, targetId);
          var idx = newTarget ? newTarget.index : tpl.bands[targetLoc.bandKey].items.length;
          tpl.bands[targetLoc.bandKey].items.splice(idx, 0, moved);
          ctx.state.reportSelId = moved.id;
          ctx.state.reportSelBand = targetLoc.bandKey;
          ctx.rerender();
        }
      });
    });

    scaleEl.querySelectorAll('[data-cr-select-band]').forEach(function (hd) {
      hd.addEventListener('click', function (e) {
        if (e.target.closest('[data-cr-band-toggle]')) return;
        ctx.state.reportSelBand = hd.getAttribute('data-cr-select-band');
        ctx.state.reportSelId = '';
        ctx.state.reportRightTab = 'band';
        ctx.rerender();
      });
    });

    scaleEl.querySelectorAll('[data-cr-band-toggle]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var bk = btn.getAttribute('data-cr-band-toggle');
        if (!tpl.bands[bk]) return;
        pushUndo(ctx);
        tpl.bands[bk].visible = !tpl.bands[bk].visible;
        ctx.rerender();
      });
    });

    scaleEl.querySelectorAll('[data-cr-band-drop]').forEach(function (sec) {
      sec.addEventListener('dragover', function (e) {
        e.preventDefault();
        sec.classList.add('is-drop-band');
      });
      sec.addEventListener('dragleave', function () {
        sec.classList.remove('is-drop-band');
      });
      sec.addEventListener('drop', function (e) {
        e.preventDefault();
        sec.classList.remove('is-drop-band');
        var payload = null;
        try { payload = JSON.parse(e.dataTransfer.getData('text/plain') || '{}'); } catch (err) {}
        if (!payload) return;
        var bk = sec.getAttribute('data-cr-band-drop');
        if (!tpl.bands[bk]) return;
        pushUndo(ctx);
        if (payload.kind === 'add' && payload.type) {
          var newEl = createNewElement(payload.type);
          tpl.bands[bk].items.push(newEl);
          ctx.state.reportSelId = newEl.id;
          ctx.state.reportSelBand = bk;
          ctx.state.reportRightTab = 'element';
          ctx.rerender();
        } else if (payload.kind === 'move' && payload.id) {
          var srcLoc = findElementLoc(tpl, payload.id);
          if (!srcLoc) return;
          var moved = tpl.bands[srcLoc.bandKey].items.splice(srcLoc.index, 1)[0];
          tpl.bands[bk].items.push(moved);
          ctx.state.reportSelId = moved.id;
          ctx.state.reportSelBand = bk;
          ctx.rerender();
        }
      });
    });

    scaleEl.querySelectorAll('[data-cr-act]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        runElementAction(ctx, btn.getAttribute('data-cr-act'), btn.getAttribute('data-cr-el'));
      });
    });
  }

  function runElementAction(ctx, act, elId) {
    var tpl = getActiveTemplate(ctx);
    var loc = findElementLoc(tpl, elId);
    if (!loc) return;
    pushUndo(ctx);
    var arr = tpl.bands[loc.bandKey].items;
    if (act === 'del') {
      arr.splice(loc.index, 1);
      if (ctx.state.reportSelId === elId) {
        ctx.state.reportSelId = '';
        ctx.state.reportRightTab = 'band';
      }
    } else if (act === 'dup') {
      var copy = clone(loc.item);
      copy.id = uid(copy.type);
      arr.splice(loc.index + 1, 0, copy);
      ctx.state.reportSelId = copy.id;
      ctx.state.reportRightTab = 'element';
    } else if (act === 'up' && loc.index > 0) {
      var tmp = arr[loc.index - 1];
      arr[loc.index - 1] = arr[loc.index];
      arr[loc.index] = tmp;
    } else if (act === 'down' && loc.index < arr.length - 1) {
      var tmp2 = arr[loc.index + 1];
      arr[loc.index + 1] = arr[loc.index];
      arr[loc.index] = tmp2;
    }
    ctx.rerender();
  }

  function bindEvents(ctx) {
    var appEl = document.getElementById('srvApp');
    var eng = global.SurveyReportEngine;
    if (!appEl || !eng) return;
    ensureDraft(ctx);
    var tpl = getActiveTemplate(ctx);

    if (ctx.state.reportSampleSurveyId) {
      ensureSurveyResponsesLoaded(ctx, ctx.state.reportSampleSurveyId);
    }

    // Category tabs
    appEl.querySelectorAll('[data-cr-cat]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var nextCat = btn.getAttribute('data-cr-cat');
        ctx.state.reportCat = nextCat;
        ctx.state.reportSelId = '';
        ctx.state.reportSelBand = 'details';
        ctx.state.reportRightTab = 'page';
        var sList = (ctx.state.data && ctx.state.data.surveys) || [];
        var match = sList.find(function (s) { return s.category === nextCat; });
        if (match) {
          ctx.state.reportSampleSurveyId = match.id;
          ctx.state.reportSampleRespId = '';
        }
        ctx.rerender();
      });
    });

    // View mode
    appEl.querySelectorAll('[data-cr-vmode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        ctx.state.reportViewMode = btn.getAttribute('data-cr-vmode');
        ctx.rerender();
      });
    });

    // Left/right tabs
    appEl.querySelectorAll('[data-cr-ltab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        ctx.state.reportLeftTab = btn.getAttribute('data-cr-ltab');
        ctx.rerender();
      });
    });
    appEl.querySelectorAll('[data-cr-rtab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (btn.disabled) return;
        ctx.state.reportRightTab = btn.getAttribute('data-cr-rtab');
        ctx.rerender();
      });
    });

    // Sample survey / respondent / zoom
    var svSel = document.getElementById('crSampleSurveySel');
    if (svSel) {
      svSel.addEventListener('change', function () {
        ctx.state.reportSampleSurveyId = svSel.value;
        ctx.state.reportSampleRespId = '';
        ensureSurveyResponsesLoaded(ctx, svSel.value);
        ctx.rerender();
      });
    }
    var rsSel = document.getElementById('crSampleRespSel');
    if (rsSel) {
      rsSel.addEventListener('change', function () {
        ctx.state.reportSampleRespId = rsSel.value;
        refreshCanvasOnly(ctx);
      });
    }
    var zSel = document.getElementById('crZoomSel');
    if (zSel) {
      zSel.addEventListener('change', function () {
        ctx.state.reportZoom = Number(zSel.value) || 0.85;
        ctx.rerender();
      });
    }

    // Undo/Redo
    var undoBtn = document.getElementById('crUndoBtn');
    if (undoBtn) {
      undoBtn.addEventListener('click', function () {
        var h = ctx.state.reportHistory;
        if (!h || !h.undo.length) return;
        h.redo.push(JSON.stringify(ctx.state.reportDraft));
        ctx.state.reportDraft = JSON.parse(h.undo.pop());
        ctx.rerender();
      });
    }
    var redoBtn = document.getElementById('crRedoBtn');
    if (redoBtn) {
      redoBtn.addEventListener('click', function () {
        var h = ctx.state.reportHistory;
        if (!h || !h.redo.length) return;
        h.undo.push(JSON.stringify(ctx.state.reportDraft));
        ctx.state.reportDraft = JSON.parse(h.redo.pop());
        ctx.rerender();
      });
    }

    // Reset preset
    var resetBtn = document.getElementById('crResetBtn');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        pushUndo(ctx);
        ctx.state.reportDraft.templatesByCategory[ctx.state.reportCat] = eng.buildPresetTemplate(ctx.state.reportCat);
        ctx.state.reportSelId = '';
        ctx.state.reportRightTab = 'page';
        ctx.toast('คืนค่าแม่แบบมาตรฐานเรียบร้อย (กรุณากดบันทึกเพื่อใช้งานจริง)', 'info');
        ctx.rerender();
      });
    }

    // Export JSON
    var expBtn = document.getElementById('crExportBtn');
    if (expBtn) {
      expBtn.addEventListener('click', function () {
        var blob = new Blob([JSON.stringify(tpl, null, 2)], { type: 'application/json;charset=utf-8' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'edms-report-template-' + ctx.state.reportCat + '.json';
        document.body.appendChild(a);
        a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 300);
      });
    }

    // Import JSON
    var impInp = document.getElementById('crImportInp');
    if (impInp) {
      impInp.addEventListener('change', function () {
        var f = impInp.files && impInp.files[0];
        if (!f) return;
        var reader = new FileReader();
        reader.onload = function () {
          try {
            var parsed = JSON.parse(String(reader.result || '{}'));
            pushUndo(ctx);
            ctx.state.reportDraft.templatesByCategory[ctx.state.reportCat] = eng.sanitizeReportTemplate(parsed, ctx.state.reportCat);
            ctx.state.reportSelId = '';
            ctx.toast('นำเข้าแม่แบบรายงานเรียบร้อย (กรุณากดบันทึก)', 'success');
            ctx.rerender();
          } catch (err) {
            ctx.toast('ไฟล์ JSON ไม่ถูกต้อง', 'danger');
          }
        };
        reader.readAsText(f);
        impInp.value = '';
      });
    }

    // Print Preview
    var printBtn = document.getElementById('crPrintBtn');
    if (printBtn) {
      printBtn.addEventListener('click', function () { printPreviewPaper(ctx); });
    }

    // Save to backend
    var saveBtn = document.getElementById('crSaveBtn');
    if (saveBtn) {
      saveBtn.addEventListener('click', async function () {
        saveBtn.disabled = true;
        try {
          var res = await fetch('/saraban/api/surveys/settings', {
            method: 'PUT',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ reportConfig: ctx.state.reportDraft }),
          });
          var j = await res.json().catch(function () { return {}; });
          if (!res.ok) {
            ctx.toast(j.error || 'บันทึกแม่แบบรายงานไม่สำเร็จ', 'danger');
            return;
          }
          if (j.data) {
            ctx.state.settings = j.data;
            ctx.state.reportDraft = eng.sanitizeReportConfig(j.data.reportConfig || ctx.state.reportDraft);
          }
          ctx.toast('บันทึกแม่แบบรายงานทั้งหมดเรียบร้อยแล้ว', 'success');
        } catch (err) {
          ctx.toast(err.message || 'บันทึกแม่แบบรายงานไม่สำเร็จ', 'danger');
        } finally {
          saveBtn.disabled = false;
        }
      });
    }

    // Toolbox click & drag
    appEl.querySelectorAll('[data-cr-add-type]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var t = btn.getAttribute('data-cr-add-type');
        var bk = ctx.state.reportSelBand || 'details';
        if (!tpl.bands[bk]) bk = 'details';
        pushUndo(ctx);
        var newEl = createNewElement(t);
        tpl.bands[bk].items.push(newEl);
        ctx.state.reportSelId = newEl.id;
        ctx.state.reportSelBand = bk;
        ctx.state.reportRightTab = 'element';
        ctx.rerender();
      });
      btn.addEventListener('dragstart', function (e) {
        e.dataTransfer.effectAllowed = 'copy';
        e.dataTransfer.setData('text/plain', JSON.stringify({ kind: 'add', type: btn.getAttribute('data-cr-add-type') }));
      });
    });

    // Token insert
    appEl.querySelectorAll('[data-cr-insert-tok]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var tok = btn.getAttribute('data-cr-insert-tok');
        var loc = findElementLoc(tpl, ctx.state.reportSelId);
        if (loc && (loc.item.type === 'heading' || loc.item.type === 'text' || loc.item.type === 'field')) {
          pushUndo(ctx);
          loc.item.text = (loc.item.text || '') + (loc.item.text ? ' ' : '') + tok;
          ctx.toast('แทรก ' + tok + ' แล้ว', 'success');
          ctx.rerender();
        } else {
          var bk = ctx.state.reportSelBand || 'details';
          pushUndo(ctx);
          var newEl = createNewElement('field');
          newEl.label = btn.querySelector('.cr-tok-lbl') ? btn.querySelector('.cr-tok-lbl').textContent : 'ข้อมูล';
          newEl.text = tok;
          tpl.bands[bk].items.push(newEl);
          ctx.state.reportSelId = newEl.id;
          ctx.state.reportRightTab = 'element';
          ctx.rerender();
        }
      });
    });

    // Outline tree clicks
    appEl.querySelectorAll('[data-cr-tree-band]').forEach(function (node) {
      node.addEventListener('click', function (e) {
        if (e.target.closest('[data-cr-band-toggle]')) return;
        ctx.state.reportSelBand = node.getAttribute('data-cr-tree-band');
        ctx.state.reportSelId = '';
        ctx.state.reportRightTab = 'band';
        ctx.rerender();
      });
    });
    appEl.querySelectorAll('[data-cr-tree-el]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        ctx.state.reportSelId = btn.getAttribute('data-cr-tree-el');
        ctx.state.reportSelBand = btn.getAttribute('data-cr-band') || ctx.state.reportSelBand;
        ctx.state.reportRightTab = 'element';
        ctx.rerender();
      });
    });
    appEl.querySelectorAll('.cr-left [data-cr-band-toggle]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var bk = btn.getAttribute('data-cr-band-toggle');
        if (!tpl.bands[bk]) return;
        pushUndo(ctx);
        tpl.bands[bk].visible = !tpl.bands[bk].visible;
        ctx.rerender();
      });
    });

    // Inspector: Element actions
    appEl.querySelectorAll('.cr-right [data-cr-act]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        runElementAction(ctx, btn.getAttribute('data-cr-act'), btn.getAttribute('data-cr-el'));
      });
    });

    // Inspector: Element fields
    var activeLoc = findElementLoc(tpl, ctx.state.reportSelId);
    if (activeLoc) {
      var el = activeLoc.item;
      appEl.querySelectorAll('[data-cr-field]').forEach(function (inp) {
        var evt = (inp.tagName === 'SELECT' || inp.type === 'color') ? 'change' : 'input';
        inp.addEventListener(evt, function () {
          var k = inp.getAttribute('data-cr-field');
          el[k] = inp.getAttribute('data-cr-num') ? Number(inp.value || 0) : inp.value;
          refreshCanvasOnly(ctx);
        });
      });
      appEl.querySelectorAll('[data-cr-tgl]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          pushUndo(ctx);
          var k = btn.getAttribute('data-cr-tgl');
          el[k] = k === 'visible' ? (el.visible === false) : !el[k];
          ctx.rerender();
        });
      });
      appEl.querySelectorAll('[data-cr-prop]').forEach(function (inp) {
        var evt = (inp.type === 'checkbox' || inp.tagName === 'SELECT' || inp.type === 'color') ? 'change' : 'input';
        inp.addEventListener(evt, function () {
          var k = inp.getAttribute('data-cr-prop');
          el.props = el.props || {};
          if (inp.type === 'checkbox') el.props[k] = inp.checked;
          else if (inp.getAttribute('data-cr-num')) el.props[k] = Number(inp.value || 0);
          else el.props[k] = inp.value;
          if (k === 'source' || k === 'count') ctx.rerender();
          else refreshCanvasOnly(ctx);
        });
      });
      appEl.querySelectorAll('[data-cr-kpi]').forEach(function (chk) {
        chk.addEventListener('change', function () {
          el.props = el.props || {};
          var list = Array.isArray(el.props.metrics) ? el.props.metrics.slice() : ['totalResponses', 'avgRating', 'sd', 'levelText'];
          var key = chk.getAttribute('data-cr-kpi');
          if (chk.checked && list.indexOf(key) < 0) {
            if (list.length >= 4) list.shift();
            list.push(key);
          } else if (!chk.checked) {
            list = list.filter(function (x) { return x !== key; });
          }
          el.props.metrics = list;
          ctx.rerender();
        });
      });
    }

    // Inspector: Band controls
    var bandDd = appEl.querySelector('[data-cr-sel-band-dd]');
    if (bandDd) {
      bandDd.addEventListener('change', function () {
        ctx.state.reportSelBand = bandDd.value;
        ctx.state.reportSelId = '';
        ctx.rerender();
      });
    }
    var curBand = tpl.bands[ctx.state.reportSelBand || 'details'];
    if (curBand) {
      appEl.querySelectorAll('[data-cr-band-prop]').forEach(function (inp) {
        var evt = (inp.type === 'checkbox' || inp.type === 'color') ? 'change' : 'input';
        inp.addEventListener(evt, function () {
          var k = inp.getAttribute('data-cr-band-prop');
          if (inp.type === 'checkbox') curBand[k] = inp.checked;
          else if (inp.getAttribute('data-cr-num')) curBand[k] = Number(inp.value || 0);
          else curBand[k] = inp.value;
          refreshCanvasOnly(ctx);
        });
      });
    }

    // Inspector: Template & Page controls
    appEl.querySelectorAll('[data-cr-tpl]').forEach(function (inp) {
      var evt = inp.tagName === 'SELECT' ? 'change' : 'input';
      inp.addEventListener(evt, function () {
        var k = inp.getAttribute('data-cr-tpl');
        tpl[k] = inp.value;
        refreshCanvasOnly(ctx);
      });
    });
    appEl.querySelectorAll('[data-cr-page]').forEach(function (inp) {
      var evt = (inp.type === 'checkbox' || inp.tagName === 'SELECT' || inp.type === 'color') ? 'change' : 'input';
      inp.addEventListener(evt, function () {
        var k = inp.getAttribute('data-cr-page');
        if (inp.type === 'checkbox') tpl.page[k] = inp.checked;
        else if (inp.getAttribute('data-cr-num')) tpl.page[k] = Number(inp.value || 14);
        else tpl.page[k] = inp.value;
        if (k === 'size' || k === 'orientation' || k === 'showGrid') ctx.rerender();
        else refreshCanvasOnly(ctx);
      });
    });
    appEl.querySelectorAll('[data-cr-margin]').forEach(function (inp) {
      inp.addEventListener('input', function () {
        var k = inp.getAttribute('data-cr-margin');
        tpl.page.marginsMm = tpl.page.marginsMm || { top: 15, right: 15, bottom: 15, left: 15 };
        tpl.page.marginsMm[k] = Math.max(4, Math.min(35, Number(inp.value || 15)));
        refreshCanvasOnly(ctx);
      });
    });

    bindCanvasInteractions(ctx);
  }

  global.SurveyReportDesigner = {
    renderHtml: renderHtml,
    bindEvents: bindEvents,
  };
})(typeof window !== 'undefined' ? window : globalThis);
