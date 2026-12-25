import { GoogleGenAI } from '@google/genai';

function sanitizeGeneratedSvg(rawSvg) {
  const s = String(rawSvg || '').trim();
  if (!s.includes('<svg')) return '';
  return s
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/data:text\/html/gi, '');
}

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !String(apiKey).trim()) return null;
  return new GoogleGenAI({
    apiKey: String(apiKey).trim(),
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export function getAiStatus(ctx) {
  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY && String(process.env.GEMINI_API_KEY).trim());
  const hubReady = Boolean(ctx?.aiHub?.isReady?.());
  const available = hasGeminiKey || hubReady;
  const imageEndpointConfigured = Boolean(process.env.DESIGN_IMAGE_AI_ENDPOINT && String(process.env.DESIGN_IMAGE_AI_ENDPOINT).trim());

  return {
    available,
    provider: hasGeminiKey ? 'google_genai_interactions' : hubReady ? 'edms_ai_hub' : null,
    model: 'gemini-helium',
    modes: ['layout', 'palette', 'copy', 'infographic', 'svg_background', 'critique', 'magic_resize'],
    features: {
      generativeAi: {
        configured: available,
        reason: available ? 'พร้อมใช้งานผ่าน @google/genai (gemini-helium)' : 'ยังไม่ได้ตั้งค่า GEMINI_API_KEY บนเซิร์ฟเวอร์',
      },
      smartResize: {
        configured: true,
        mode: available ? 'ai_assisted_and_proportional' : 'deterministic_proportional',
        reason: 'ปรับสัดส่วนและจัดวางองค์ประกอบใหม่ตามขนาดปลายทางโดยอัตโนมัติ',
      },
      backgroundRemoval: {
        configured: true,
        mode: 'sharp_corner_chroma',
        reason: 'ประมวลผลตัดพื้นหลังสีพื้นผ่าน Sharp Image Engine บนเซิร์ฟเวอร์',
      },
      rasterImageGen: {
        configured: imageEndpointConfigured,
        reason: imageEndpointConfigured
          ? 'เชื่อมต่อ API สร้างภาพภายนอกแล้ว'
          : 'ยังไม่ได้ตั้งค่า API สร้างภาพ Raster (ใช้คลัง SVG/Shape/ภาพสต็อก หรือสร้างพื้นหลังเวกเตอร์แทนได้)',
      },
    },
  };
}

/**
 * Deterministic proportional Smart / Magic Resize engine that preserves aspect integrity,
 * typography readability, and clean padding without ever fabricating fake AI claims.
 */
export function deterministicMagicResize({ pages = [], fromWidth, fromHeight, toWidth, toHeight }) {
  const sw = Math.max(50, Number(fromWidth) || 1080);
  const sh = Math.max(50, Number(fromHeight) || 1080);
  const tw = Math.max(50, Math.min(8000, Number(toWidth) || 1080));
  const th = Math.max(50, Math.min(8000, Number(toHeight) || 1080));

  const sx = tw / sw;
  const sy = th / sh;
  const uniformScale = Math.min(sx, sy);

  const nextPages = (Array.isArray(pages) ? pages : []).map((page) => {
    const srcObjs = Array.isArray(page?.objects) ? page.objects : [];
    const mapped = srcObjs.map((raw) => {
      const obj = structuredClone(raw);
      const isText = obj.type === 'Textbox' || obj.type === 'IText' || obj.type === 'Text' || obj.type === 'textbox' || obj.type === 'i-text';
      const origLeft = Number(obj.left ?? 0);
      const origTop = Number(obj.top ?? 0);
      const origW = Number(obj.width ?? 0) * Number(obj.scaleX ?? 1);
      const origH = Number(obj.height ?? 0) * Number(obj.scaleY ?? 1);

      const relCx = (origLeft + origW / 2) / sw;
      const relCy = (origTop + origH / 2) / sh;

      // Full-bleed edge background shapes stretch to target canvas
      const isFullBleed = origW >= sw * 0.9 && origH >= sh * 0.9 && !isText;
      if (isFullBleed && obj.type === 'Rect') {
        obj.left = Math.round(origLeft * sx);
        obj.top = Math.round(origTop * sy);
        obj.width = Math.round(origW * sx);
        obj.height = Math.round(origH * sy);
        obj.scaleX = 1;
        obj.scaleY = 1;
        return obj;
      }

      // Edge bars (full width header/footer strips) stretch horizontally
      const isHorizontalBar = origW >= sw * 0.85 && origH <= sh * 0.35 && !isText && obj.type === 'Rect';
      if (isHorizontalBar) {
        obj.left = Math.round(origLeft * sx);
        obj.top = Math.round(relCy * th - (origH * uniformScale) / 2);
        obj.width = Math.round(origW * sx);
        obj.height = Math.max(2, Math.round(origH * uniformScale));
        obj.scaleX = 1;
        obj.scaleY = 1;
        return obj;
      }

      if (isText) {
        const nextWidth = Math.max(120, Math.min(tw * 0.88, Math.round((Number(obj.width || 300)) * sx)));
        obj.width = nextWidth;
        obj.fontSize = Math.max(12, Math.min(180, Math.round(Number(obj.fontSize || 24) * Math.max(0.55, Math.min(1.85, uniformScale)))));
        obj.scaleX = 1;
        obj.scaleY = 1;
        const estW = nextWidth;
        obj.left = Math.max(16, Math.min(tw - estW - 16, Math.round(relCx * tw - estW / 2)));
        obj.top = Math.max(12, Math.min(th - 40, Math.round(relCy * th - (origH * uniformScale) / 2)));
        return obj;
      }

      obj.scaleX = Number(obj.scaleX ?? 1) * uniformScale;
      obj.scaleY = Number(obj.scaleY ?? 1) * uniformScale;
      const newW = Number(obj.width ?? (obj.radius ? obj.radius * 2 : 100)) * obj.scaleX;
      const newH = Number(obj.height ?? (obj.radius ? obj.radius * 2 : 100)) * obj.scaleY;
      obj.left = Math.round(relCx * tw - newW / 2);
      obj.top = Math.round(relCy * th - newH / 2);
      return obj;
    });

    return {
      ...page,
      objects: mapped,
    };
  });

  return {
    engine: 'deterministic_proportional',
    width: tw,
    height: th,
    pages: nextPages,
    summary: `ปรับสัดส่วนและตำแหน่งองค์ประกอบจาก ${sw}×${sh} px เป็น ${tw}×${th} px อัตโนมัติ`,
  };
}

export async function runAiSuggestion(ctx, payload) {
  const ai = getGeminiClient();
  if (!ai) {
    const err = new Error('ยังไม่ได้ตั้งค่า GEMINI_API_KEY บนเซิร์ฟเวอร์ กรุณาตั้งค่าใน Environment / Secrets ก่อนใช้งาน AI');
    err.statusCode = 503;
    err.code = 'GEMINI_KEY_MISSING';
    throw err;
  }

  const mode = String(payload.mode || 'layout').toLowerCase();
  const prompt = String(payload.prompt || '').trim().slice(0, 1500);
  const canvasWidth = Math.max(200, Math.min(4000, Number(payload.width || 1080)));
  const canvasHeight = Math.max(200, Math.min(4000, Number(payload.height || 1080)));
  const currentText = String(payload.currentText || '').slice(0, 1200);
  const canvasSummary = Array.isArray(payload.objectsSummary) ? payload.objectsSummary.slice(0, 40) : [];

  if (mode === 'palette') {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Suggest 4 harmonious graphic design color palettes (each with 5 hex colors: bg, surface, text, muted, accent) for: "${prompt}". Reply in Thai for palette names and rationale.`,
      system_instruction: 'You are a senior graphic designer specializing in Thai and English visual systems. Return strictly valid JSON matching the schema.',
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            palettes: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  description: { type: 'string' },
                  colors: {
                    type: 'object',
                    properties: {
                      bg: { type: 'string' },
                      surface: { type: 'string' },
                      text: { type: 'string' },
                      muted: { type: 'string' },
                      accent: { type: 'string' },
                    },
                    required: ['bg', 'surface', 'text', 'muted', 'accent'],
                  },
                },
                required: ['name', 'description', 'colors'],
              },
            },
          },
          required: ['palettes'],
        },
      },
    });
    return { mode, result: JSON.parse(interaction.output_text || '{"palettes":[]}') };
  }

  if (mode === 'copy') {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Write concise, high-impact Thai graphic design copywriting options for: "${prompt}". Current text context: "${currentText}". Provide 3 headline options, 2 subheadings, and 1 short body paragraph.`,
      system_instruction: 'You are a Thai editorial copywriter for posters, infographics, and official communications. Keep text punchy and natural.',
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            headlines: { type: 'array', items: { type: 'string' } },
            subheadings: { type: 'array', items: { type: 'string' } },
            body: { type: 'string' },
            cta: { type: 'string' },
          },
          required: ['headlines', 'subheadings', 'body', 'cta'],
        },
      },
    });
    return { mode, result: JSON.parse(interaction.output_text || '{}') };
  }

  if (mode === 'infographic') {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Create a structured Thai infographic dataset and KPI summary for topic/data: "${prompt}". Include 3 KPI cards, 4-6 chart items (label & numeric value), and a recommended chartType ("bar" | "donut" | "line").`,
      system_instruction: 'You are an infographic designer and data visualizer. Extract or synthesize structured visual metrics in Thai with high-contrast hex colors. Return strictly JSON.',
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            subtitle: { type: 'string' },
            background: { type: 'string' },
            accentColor: { type: 'string' },
            kpis: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  label: { type: 'string' },
                  value: { type: 'string' },
                  delta: { type: 'string' },
                },
                required: ['label', 'value'],
              },
            },
            chart: {
              type: 'object',
              properties: {
                chartType: { type: 'string' },
                title: { type: 'string' },
                labels: { type: 'array', items: { type: 'string' } },
                values: { type: 'array', items: { type: 'number' } },
                colors: { type: 'array', items: { type: 'string' } },
              },
              required: ['chartType', 'title', 'labels', 'values'],
            },
            takeaways: { type: 'array', items: { type: 'string' } },
          },
          required: ['title', 'kpis', 'chart', 'takeaways'],
        },
      },
    });
    return { mode, result: JSON.parse(interaction.output_text || '{}') };
  }

  if (mode === 'svg_background') {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Generate a clean, minimal, editable vector SVG artwork (${canvasWidth}x${canvasHeight} viewBox="0 0 ${canvasWidth} ${canvasHeight}") suitable as a decorative graphic or subtle background for: "${prompt}". Use only pure SVG geometric primitives (<rect>, <circle>, <path>, <polygon>, <line>, <defs><linearGradient>). NO <script>, NO text, NO foreignObject, NO external images.`,
      system_instruction: 'Return JSON with title, description in Thai, and a valid standalone <svg ...> string.',
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            description: { type: 'string' },
            svg: { type: 'string' },
          },
          required: ['title', 'svg'],
        },
      },
    });
    const parsed = JSON.parse(interaction.output_text || '{}');
    parsed.svg = sanitizeGeneratedSvg(parsed.svg);
    return { mode, result: parsed };
  }

  if (mode === 'critique') {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Inspect this ${canvasWidth}x${canvasHeight} canvas design and provide a senior graphic designer critique in Thai. User goal: "${prompt || 'ตรวจสอบภาพรวมเลย์เอาต์'}". Current canvas objects JSON summary: ${JSON.stringify(canvasSummary).slice(0, 4000)}. Give 4-6 actionable improvements covering visual hierarchy, contrast, typography sizing, and alignment.`,
      system_instruction: 'You are an expert graphic design director auditing real canvas objects. Be specific to actual object names, sizes, colors, and positions. Return JSON.',
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            overallAssessment: { type: 'string' },
            strengths: { type: 'array', items: { type: 'string' } },
            recommendations: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  area: { type: 'string' },
                  issue: { type: 'string' },
                  action: { type: 'string' },
                },
                required: ['area', 'issue', 'action'],
              },
            },
          },
          required: ['overallAssessment', 'strengths', 'recommendations'],
        },
      },
    });
    return { mode, result: JSON.parse(interaction.output_text || '{}') };
  }

  // Default: 'layout'
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: `Design a complete visual composition for a ${canvasWidth}x${canvasHeight}px canvas based on: "${prompt}".
Include a cohesive background hex color and 5 to 9 editable elements (rect, circle, line, text) with accurate pixel positions (left, top, width, height) that fit cleanly inside ${canvasWidth}x${canvasHeight} without overlapping text.
Use crisp Thai typography (fontFamily: "Anuphan" or "Sarabun" or "Noto Serif Thai") and strong visual hierarchy.`,
    system_instruction: 'You are a professional graphic designer creating structured canvas layouts. Every element must fit within the canvas bounds with generous margins. Return valid JSON only.',
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          background: { type: 'string' },
          rationale: { type: 'string' },
          elements: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                kind: { type: 'string', description: 'One of: rect, circle, line, text' },
                name: { type: 'string' },
                left: { type: 'number' },
                top: { type: 'number' },
                width: { type: 'number' },
                height: { type: 'number' },
                radius: { type: 'number' },
                fill: { type: 'string' },
                stroke: { type: 'string' },
                strokeWidth: { type: 'number' },
                rx: { type: 'number' },
                text: { type: 'string' },
                fontFamily: { type: 'string' },
                fontSize: { type: 'number' },
                fontWeight: { type: 'string' },
                textAlign: { type: 'string' },
              },
              required: ['kind', 'left', 'top', 'fill'],
            },
          },
        },
        required: ['title', 'background', 'rationale', 'elements'],
      },
    },
  });
  return { mode: 'layout', result: JSON.parse(interaction.output_text || '{}') };
}
