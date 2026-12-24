import net from 'node:net';
import { GoogleGenAI } from '@google/genai';
import { store } from '../db/store.ts';
import { decryptApiKey, encryptApiKey } from './apiManagementService.ts';
import type { AiHubConfig, AiProviderConfig, AiProviderId } from '../types.ts';

export interface AiProviderMeta {
  id: AiProviderId;
  name: string;
  shortName: string;
  vendor: string;
  description: string;
  envVar: string;
  protocol: 'gemini' | 'openai' | 'anthropic';
  defaultBaseUrl: string;
  defaultModel: string;
  recommendedModels: string[];
  icon: string;
  accentColor: string;
  keyPlaceholder: string;
  docsUrl: string;
  requiresBaseUrl?: boolean;
}

export const AI_PROVIDER_IDS: AiProviderId[] = [
  'gemini',
  'openai',
  'anthropic',
  'deepseek',
  'groq',
  'openrouter',
  'custom',
];

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const RETIRED_GEMINI_MODELS = new Set([
  'gemini-2.5-flash',
  'gemini-2.5-pro',
  'gemini-2.0-flash',
  'gemini-2.0-pro',
  'gemini-2.0-flash-thinking',
  'gemini-1.5-flash',
  'gemini-1.5-pro',
  'gemini-pro',
]);

export function normalizeGeminiModel(rawModel?: string): string {
  const clean = String(rawModel || '').trim().replace(/^models\//i, '');
  if (!clean) return DEFAULT_GEMINI_MODEL;
  if (RETIRED_GEMINI_MODELS.has(clean.toLowerCase())) {
    return DEFAULT_GEMINI_MODEL;
  }
  return clean;
}

export const AI_PROVIDERS: Record<AiProviderId, AiProviderMeta> = {
  gemini: {
    id: 'gemini',
    name: 'Google Gemini',
    shortName: 'Gemini',
    vendor: 'Google AI',
    description: 'โมเดลหลักจาก Google รองรับภาษาไทยแม่นยำ สร้างเลย์เอาต์ ข้อความ และ JSON Schema',
    envVar: 'GEMINI_API_KEY',
    protocol: 'gemini',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com',
    defaultModel: DEFAULT_GEMINI_MODEL,
    recommendedModels: ['gemini-3.5-flash-lite', 'gemini-helium', 'gemini-4-hydrogen'],
    icon: 'bi-stars',
    accentColor: '#2563eb',
    keyPlaceholder: 'AIzaSy...',
    docsUrl: 'https://aistudio.google.com/apikey',
  },
  openai: {
    id: 'openai',
    name: 'OpenAI (ChatGPT)',
    shortName: 'OpenAI',
    vendor: 'OpenAI',
    description: 'GPT-4o / GPT-4o mini / GPT-4.1 สำหรับงานเขียน วิเคราะห์เอกสาร และออกแบบ',
    envVar: 'OPENAI_API_KEY',
    protocol: 'openai',
    defaultBaseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    recommendedModels: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'gpt-4.1'],
    icon: 'bi-cpu-fill',
    accentColor: '#10a37f',
    keyPlaceholder: 'sk-proj-...',
    docsUrl: 'https://platform.openai.com/api-keys',
  },
  anthropic: {
    id: 'anthropic',
    name: 'Anthropic Claude',
    shortName: 'Claude',
    vendor: 'Anthropic',
    description: 'Claude 3.5 / 3.7 Sonnet & Haiku โดดเด่นด้านการเรียบเรียงภาษาทางการและสรุปเอกสาร',
    envVar: 'ANTHROPIC_API_KEY',
    protocol: 'anthropic',
    defaultBaseUrl: 'https://api.anthropic.com/v1',
    defaultModel: 'claude-3-5-sonnet-20241022',
    recommendedModels: ['claude-3-5-sonnet-20241022', 'claude-3-5-haiku-20241022', 'claude-3-7-sonnet-20250219'],
    icon: 'bi-chat-square-quote-fill',
    accentColor: '#d97757',
    keyPlaceholder: 'sk-ant-api03-...',
    docsUrl: 'https://console.anthropic.com/settings/keys',
  },
  deepseek: {
    id: 'deepseek',
    name: 'DeepSeek',
    shortName: 'DeepSeek',
    vendor: 'DeepSeek AI',
    description: 'โมเดลราคาประหยัดประสิทธิภาพสูง รองรับภาษาไทยและการคิดเชิงตรรกะ',
    envVar: 'DEEPSEEK_API_KEY',
    protocol: 'openai',
    defaultBaseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    recommendedModels: ['deepseek-chat', 'deepseek-reasoner'],
    icon: 'bi-lightning-charge-fill',
    accentColor: '#4f46e5',
    keyPlaceholder: 'sk-...',
    docsUrl: 'https://platform.deepseek.com/api_keys',
  },
  groq: {
    id: 'groq',
    name: 'Groq Cloud',
    shortName: 'Groq',
    vendor: 'Groq',
    description: 'ความเร็วตอบสนองสูงพิเศษ (Ultra-low latency) สำหรับ Llama / Mixtral / Qwen',
    envVar: 'GROQ_API_KEY',
    protocol: 'openai',
    defaultBaseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'llama-3.3-70b-versatile',
    recommendedModels: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'qwen-qwq-32b'],
    icon: 'bi-speedometer2',
    accentColor: '#f55036',
    keyPlaceholder: 'gsk_...',
    docsUrl: 'https://console.groq.com/keys',
  },
  openrouter: {
    id: 'openrouter',
    name: 'OpenRouter',
    shortName: 'OpenRouter',
    vendor: 'OpenRouter Hub',
    description: 'เกตเวย์รวมหลายร้อยโมเดลในคีย์เดียว สลับ Gemini, GPT, Claude, Llama ได้ทันที',
    envVar: 'OPENROUTER_API_KEY',
    protocol: 'openai',
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'openai/gpt-4o-mini',
    recommendedModels: [
      'openai/gpt-4o-mini',
      'anthropic/claude-3.5-sonnet',
      'deepseek/deepseek-chat',
      'meta-llama/llama-3.3-70b-instruct',
    ],
    icon: 'bi-diagram-3-fill',
    accentColor: '#6366f1',
    keyPlaceholder: 'sk-or-v1-...',
    docsUrl: 'https://openrouter.ai/keys',
  },
  custom: {
    id: 'custom',
    name: 'Custom OpenAI-Compatible',
    shortName: 'Custom AI',
    vendor: 'Custom / Self-Hosted',
    description: 'เชื่อมต่อผู้ให้บริการอื่นที่รองรับมาตรฐาน OpenAI API เช่น LiteLLM, vLLM, Typhoon หรือ Azure Proxy',
    envVar: 'CUSTOM_AI_API_KEY',
    protocol: 'openai',
    defaultBaseUrl: '',
    defaultModel: '',
    recommendedModels: [],
    icon: 'bi-plug-fill',
    accentColor: '#64748b',
    keyPlaceholder: 'API Key (ถ้าจำเป็น)',
    docsUrl: '',
    requiresBaseUrl: true,
  },
};

export interface AiProviderPublicState {
  id: AiProviderId;
  name: string;
  shortName: string;
  vendor: string;
  description: string;
  envVar: string;
  protocol: 'gemini' | 'openai' | 'anthropic';
  icon: string;
  accentColor: string;
  keyPlaceholder: string;
  docsUrl: string;
  requiresBaseUrl: boolean;
  enabled: boolean;
  isDefault: boolean;
  hasKey: boolean;
  maskedKey: string;
  source: 'db' | 'env' | 'empty';
  model: string;
  defaultModel: string;
  recommendedModels: string[];
  baseUrl: string;
  defaultBaseUrl: string;
  ready: boolean;
  updatedAt: string;
}

export interface AiHubPublicState {
  enabled: boolean;
  defaultProvider: AiProviderId;
  fallbackEnabled: boolean;
  activeCount: number;
  readyCount: number;
  totalCount: number;
  activeReadyProvider: AiProviderId | null;
  activeReadyProviderName: string;
  activeReadyModel: string;
  updatedAt: string;
  providers: AiProviderPublicState[];
}

export function isValidAiProviderId(val: unknown): val is AiProviderId {
  return typeof val === 'string' && AI_PROVIDER_IDS.includes(val as AiProviderId);
}

function maskApiKey(raw: string): string {
  const clean = String(raw || '').trim();
  if (!clean) return '';
  if (clean.length <= 8) return '•'.repeat(clean.length);
  return `${clean.slice(0, 4)}••••${clean.slice(-4)}`;
}

function isPrivateOrBlockedHost(hostname: string): boolean {
  const h = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!h) return true;
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal')) return true;
  if (h === '0.0.0.0' || h === '::1' || h === '::') return true;
  if (h === 'metadata.google.internal' || h === '169.254.169.254') return true;

  const ipVersion = net.isIP(h);
  if (ipVersion === 4) {
    const parts = h.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 10) return true;
    if (a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 0 || a >= 224) return true;
  } else if (ipVersion === 6) {
    if (h.startsWith('fc') || h.startsWith('fd') || h.startsWith('fe80') || h.startsWith('::ffff:127.')) {
      return true;
    }
  }
  return false;
}

export function validateAiBaseUrl(rawUrl: string): { ok: boolean; url: string; error?: string } {
  const trimmed = String(rawUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) return { ok: true, url: '' };
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, url: '', error: 'รูปแบบ Base URL ไม่ถูกต้อง (ต้องขึ้นต้นด้วย https:// หรือ http://)' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, url: '', error: 'Base URL รองรับเฉพาะโปรโตคอล http:// หรือ https:// เท่านั้น' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, url: '', error: 'ไม่อนุญาตให้ฝัง username/password ใน Base URL' };
  }
  if (isPrivateOrBlockedHost(parsed.hostname)) {
    return {
      ok: false,
      url: '',
      error: 'ไม่อนุญาตให้เชื่อมต่อ localhost หรือ IP ภายใน/metadata ผ่าน Base URL เพื่อความปลอดภัย',
    };
  }
  return { ok: true, url: parsed.toString().replace(/\/+$/, '') };
}

function getEnvApiKey(providerId: AiProviderId): string {
  const meta = AI_PROVIDERS[providerId];
  return String(process.env[meta.envVar] || '').trim();
}

export function getAiHubConfigRaw(): AiHubConfig {
  const sys = store.getSystemSettings();
  const raw = sys.ai_hub_config;
  const providers: Partial<Record<AiProviderId, AiProviderConfig>> = {};

  for (const id of AI_PROVIDER_IDS) {
    const existing = raw?.providers?.[id];
    const hasEnv = Boolean(getEnvApiKey(id));
    const rawModel = typeof existing?.model === 'string' ? existing.model.trim() : '';
    providers[id] = {
      enabled:
        typeof existing?.enabled === 'boolean'
          ? existing.enabled
          : id === 'gemini'
            ? true
            : hasEnv,
      api_key_enc: typeof existing?.api_key_enc === 'string' ? existing.api_key_enc : '',
      model: id === 'gemini' && rawModel ? normalizeGeminiModel(rawModel) : rawModel,
      base_url: typeof existing?.base_url === 'string' ? existing.base_url.trim() : '',
      updated_at: typeof existing?.updated_at === 'string' ? existing.updated_at : '',
    };
  }

  const defaultProvider: AiProviderId = isValidAiProviderId(raw?.default_provider)
    ? raw.default_provider
    : 'gemini';

  return {
    enabled: typeof raw?.enabled === 'boolean' ? raw.enabled : true,
    default_provider: defaultProvider,
    fallback_enabled: typeof raw?.fallback_enabled === 'boolean' ? raw.fallback_enabled : true,
    providers,
    updated_at: typeof raw?.updated_at === 'string' ? raw.updated_at : '',
  };
}

export interface ResolvedAiCredentials {
  providerId: AiProviderId;
  meta: AiProviderMeta;
  enabled: boolean;
  apiKey: string;
  source: 'db' | 'env' | 'empty';
  model: string;
  baseUrl: string;
  ready: boolean;
}

export function resolveProviderCredentials(
  providerId: AiProviderId,
  overrides?: { apiKey?: string; model?: string; baseUrl?: string; ignoreEnabled?: boolean }
): ResolvedAiCredentials {
  const meta = AI_PROVIDERS[providerId];
  const cfg = getAiHubConfigRaw();
  const pCfg = cfg.providers[providerId] || { enabled: false };

  let apiKey = '';
  let source: 'db' | 'env' | 'empty' = 'empty';

  const overrideKey = String(overrides?.apiKey || '').trim();
  if (overrideKey) {
    apiKey = overrideKey;
    source = 'db';
  } else {
    const dbKey = decryptApiKey(pCfg.api_key_enc || '') || '';
    if (dbKey) {
      apiKey = dbKey;
      source = 'db';
    } else {
      const envKey = getEnvApiKey(providerId);
      if (envKey) {
        apiKey = envKey;
        source = 'env';
      }
    }
  }

  const rawModel =
    String(overrides?.model || '').trim() ||
    String(pCfg.model || '').trim() ||
    meta.defaultModel;
  const model = providerId === 'gemini' ? normalizeGeminiModel(rawModel) : rawModel;

  const rawBaseUrl =
    String(overrides?.baseUrl || '').trim() ||
    String(pCfg.base_url || '').trim() ||
    meta.defaultBaseUrl;
  const validatedUrl = validateAiBaseUrl(rawBaseUrl);
  const baseUrl = validatedUrl.ok ? validatedUrl.url : '';

  const enabled = Boolean(pCfg.enabled);
  const urlOk = meta.requiresBaseUrl ? Boolean(baseUrl) : Boolean(baseUrl || meta.protocol === 'gemini');
  const keyOk = Boolean(apiKey);
  const ready = (overrides?.ignoreEnabled ? true : cfg.enabled && enabled) && keyOk && urlOk;

  return {
    providerId,
    meta,
    enabled,
    apiKey,
    source,
    model,
    baseUrl,
    ready,
  };
}

export function getCandidateProviders(preferredProvider?: AiProviderId): ResolvedAiCredentials[] {
  const cfg = getAiHubConfigRaw();
  if (!cfg.enabled) return [];

  const order: AiProviderId[] = [];
  if (preferredProvider && isValidAiProviderId(preferredProvider)) {
    order.push(preferredProvider);
  }
  if (!order.includes(cfg.default_provider)) {
    order.push(cfg.default_provider);
  }
  if (cfg.fallback_enabled) {
    for (const id of AI_PROVIDER_IDS) {
      if (!order.includes(id)) order.push(id);
    }
  }

  const candidates: ResolvedAiCredentials[] = [];
  for (const id of order) {
    const creds = resolveProviderCredentials(id);
    if (creds.ready) {
      candidates.push(creds);
    }
  }
  return candidates;
}

export function isAiHubReady(): boolean {
  return getCandidateProviders().length > 0;
}

export function getAiHubPublicState(): AiHubPublicState {
  const cfg = getAiHubConfigRaw();
  const providers: AiProviderPublicState[] = AI_PROVIDER_IDS.map((id) => {
    const meta = AI_PROVIDERS[id];
    const pCfg = cfg.providers[id] || { enabled: false };
    const resolved = resolveProviderCredentials(id);
    const hasKey = Boolean(resolved.apiKey);
    return {
      id,
      name: meta.name,
      shortName: meta.shortName,
      vendor: meta.vendor,
      description: meta.description,
      envVar: meta.envVar,
      protocol: meta.protocol,
      icon: meta.icon,
      accentColor: meta.accentColor,
      keyPlaceholder: meta.keyPlaceholder,
      docsUrl: meta.docsUrl,
      requiresBaseUrl: Boolean(meta.requiresBaseUrl),
      enabled: Boolean(pCfg.enabled),
      isDefault: cfg.default_provider === id,
      hasKey,
      maskedKey: hasKey ? maskApiKey(resolved.apiKey) : '',
      source: resolved.source,
      model: resolved.model,
      defaultModel: meta.defaultModel,
      recommendedModels: meta.recommendedModels,
      baseUrl: String(pCfg.base_url || '').trim(),
      defaultBaseUrl: meta.defaultBaseUrl,
      ready: Boolean(resolved.ready),
      updatedAt: String(pCfg.updated_at || ''),
    };
  });

  const activeCount = providers.filter((p) => p.enabled).length;
  const readyCount = providers.filter((p) => p.ready).length;
  const candidates = getCandidateProviders();
  const primary = candidates[0] || null;

  return {
    enabled: cfg.enabled,
    defaultProvider: cfg.default_provider,
    fallbackEnabled: cfg.fallback_enabled,
    activeCount,
    readyCount,
    totalCount: providers.length,
    activeReadyProvider: primary ? primary.providerId : null,
    activeReadyProviderName: primary ? primary.meta.name : '',
    activeReadyModel: primary ? primary.model : '',
    updatedAt: String(cfg.updated_at || ''),
    providers,
  };
}

export interface AiHubSaveInput {
  enabled?: boolean;
  default_provider?: string;
  fallback_enabled?: boolean;
  providers?: Partial<
    Record<
      AiProviderId,
      {
        enabled?: boolean;
        api_key?: string;
        clear_api_key?: boolean;
        model?: string;
        base_url?: string;
      }
    >
  >;
}

export async function saveAiHubConfig(input: AiHubSaveInput): Promise<{
  ok: boolean;
  error?: string;
  mysqlSaved?: boolean;
  state?: AiHubPublicState;
  changedProviders: AiProviderId[];
}> {
  const current = getAiHubConfigRaw();
  const nowIso = new Date().toISOString();
  const nextProviders: Partial<Record<AiProviderId, AiProviderConfig>> = {};
  const changedProviders: AiProviderId[] = [];

  for (const id of AI_PROVIDER_IDS) {
    const prev = current.providers[id] || { enabled: false };
    const patch = input.providers?.[id];
    if (!patch) {
      nextProviders[id] = { ...prev };
      continue;
    }

    const nextEnabled =
      typeof patch.enabled === 'boolean' ? patch.enabled : Boolean(prev.enabled);
    const rawPatchModel =
      typeof patch.model === 'string'
        ? patch.model.trim().slice(0, 120)
        : String(prev.model || '');
    const nextModel =
      id === 'gemini' && rawPatchModel
        ? normalizeGeminiModel(rawPatchModel)
        : rawPatchModel;

    let nextBaseUrl = String(prev.base_url || '');
    if (typeof patch.base_url === 'string') {
      const check = validateAiBaseUrl(patch.base_url);
      if (!check.ok) {
        return {
          ok: false,
          error: `${AI_PROVIDERS[id].name}: ${check.error}`,
          changedProviders: [],
        };
      }
      nextBaseUrl = check.url;
    }

    let nextKeyEnc = String(prev.api_key_enc || '');
    let keyChanged = false;
    if (patch.clear_api_key) {
      nextKeyEnc = '';
      keyChanged = true;
    } else if (typeof patch.api_key === 'string' && patch.api_key.trim()) {
      const cleanedKey = patch.api_key.trim().replace(/[\r\n]+/g, '');
      if (cleanedKey.length < 6) {
        return {
          ok: false,
          error: `${AI_PROVIDERS[id].name}: API Key สั้นเกินไป`,
          changedProviders: [],
        };
      }
      nextKeyEnc = encryptApiKey(cleanedKey);
      keyChanged = true;
    }

    const isChanged =
      nextEnabled !== Boolean(prev.enabled) ||
      nextModel !== String(prev.model || '') ||
      nextBaseUrl !== String(prev.base_url || '') ||
      keyChanged;

    if (isChanged) {
      changedProviders.push(id);
    }

    nextProviders[id] = {
      enabled: nextEnabled,
      api_key_enc: nextKeyEnc,
      model: nextModel,
      base_url: nextBaseUrl,
      updated_at: isChanged ? nowIso : prev.updated_at || '',
    };
  }

  const nextDefault: AiProviderId = isValidAiProviderId(input.default_provider)
    ? input.default_provider
    : current.default_provider;

  const nextConfig: AiHubConfig = {
    enabled: typeof input.enabled === 'boolean' ? input.enabled : current.enabled,
    default_provider: nextDefault,
    fallback_enabled:
      typeof input.fallback_enabled === 'boolean'
        ? input.fallback_enabled
        : current.fallback_enabled,
    providers: nextProviders,
    updated_at: nowIso,
  };

  const saveRes = await store.saveSystemSettingsImmediate({
    ai_hub_config: nextConfig,
  });

  return {
    ok: true,
    mysqlSaved: saveRes.mysqlSaved,
    state: getAiHubPublicState(),
    changedProviders,
  };
}

export async function toggleAiProvider(
  target: 'master' | AiProviderId,
  enabled: boolean
): Promise<{ ok: boolean; mysqlSaved?: boolean; state: AiHubPublicState }> {
  const current = getAiHubConfigRaw();
  const nowIso = new Date().toISOString();

  if (target === 'master') {
    const nextConfig: AiHubConfig = {
      ...current,
      enabled: Boolean(enabled),
      updated_at: nowIso,
    };
    const saveRes = await store.saveSystemSettingsImmediate({ ai_hub_config: nextConfig });
    return { ok: true, mysqlSaved: saveRes.mysqlSaved, state: getAiHubPublicState() };
  }

  const prev = current.providers[target] || { enabled: false };
  const nextConfig: AiHubConfig = {
    ...current,
    providers: {
      ...current.providers,
      [target]: {
        ...prev,
        enabled: Boolean(enabled),
        updated_at: nowIso,
      },
    },
    updated_at: nowIso,
  };
  const saveRes = await store.saveSystemSettingsImmediate({ ai_hub_config: nextConfig });
  return { ok: true, mysqlSaved: saveRes.mysqlSaved, state: getAiHubPublicState() };
}

function extractJsonText(rawText: string): string {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) return '{}';
  // Strip ```json ... ``` markdown fences if model wrapped response
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenceMatch && fenceMatch[1]) {
    return fenceMatch[1].trim();
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

async function callGemini(
  creds: ResolvedAiCredentials,
  systemInstruction: string,
  prompt: string,
  expectJson: boolean
): Promise<string> {
  const ai = new GoogleGenAI({
    apiKey: creds.apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
  const model = normalizeGeminiModel(creds.model);
  const interaction = await ai.interactions.create({
    model,
    input: prompt,
    ...(systemInstruction ? { system_instruction: systemInstruction } : {}),
    ...(expectJson
      ? {
          response_format: {
            type: 'text',
            mime_type: 'application/json',
          },
        }
      : {}),
    store: false,
  });
  const directText = String(interaction.output_text || '').trim();
  if (directText) return directText;
  if (Array.isArray(interaction.steps)) {
    const stepText = interaction.steps
      .filter((s) => s && s.type === 'model_output' && Array.isArray((s as { content?: unknown }).content))
      .flatMap((s) => (s as { content: Array<{ type?: string; text?: string }> }).content)
      .filter((c) => c && c.type === 'text' && typeof c.text === 'string')
      .map((c) => c.text as string)
      .join('')
      .trim();
    if (stepText) return stepText;
  }
  return '';
}

async function callOpenAiCompatible(
  creds: ResolvedAiCredentials,
  systemInstruction: string,
  prompt: string,
  expectJson: boolean,
  maxTokens = 1800
): Promise<string> {
  if (!creds.baseUrl) {
    throw new Error(`ยังไม่ได้กำหนด Base URL สำหรับ ${creds.meta.name}`);
  }
  const url = `${creds.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const messages: Array<{ role: string; content: string }> = [];
  if (systemInstruction) {
    messages.push({ role: 'system', content: systemInstruction });
  }
  messages.push({ role: 'user', content: prompt });

  const body: Record<string, unknown> = {
    model: creds.model,
    messages,
    temperature: 0.7,
    max_tokens: maxTokens,
  };
  if (expectJson && creds.providerId !== 'custom') {
    body.response_format = { type: 'json_object' };
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${creds.apiKey}`,
  };
  if (creds.providerId === 'openrouter') {
    headers['HTTP-Referer'] = String(process.env.SITE_URL || process.env.PUBLIC_URL || 'https://edms.local');
    headers['X-Title'] = 'EDMS Core AI Hub';
  }

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25000),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const errObj = data?.error as Record<string, unknown> | undefined;
    const msg =
      typeof errObj?.message === 'string'
        ? errObj.message
        : typeof data?.message === 'string'
          ? data.message
          : `HTTP ${res.status}`;
    throw new Error(`${creds.meta.name}: ${msg}`);
  }
  const choices = Array.isArray(data?.choices) ? data.choices : [];
  const first = choices[0] as Record<string, unknown> | undefined;
  const msgObj = first?.message as Record<string, unknown> | undefined;
  return String(msgObj?.content || '').trim();
}

async function callAnthropic(
  creds: ResolvedAiCredentials,
  systemInstruction: string,
  prompt: string,
  maxTokens = 1800
): Promise<string> {
  const baseUrl = (creds.baseUrl || 'https://api.anthropic.com/v1').replace(/\/+$/, '');
  const res = await fetch(`${baseUrl}/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': creds.apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: creds.model || 'claude-3-5-sonnet-20241022',
      max_tokens: maxTokens,
      system: systemInstruction || undefined,
      messages: [{ role: 'user', content: prompt }],
    }),
    signal: AbortSignal.timeout(25000),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const errObj = data?.error as Record<string, unknown> | undefined;
    const msg =
      typeof errObj?.message === 'string' ? errObj.message : `HTTP ${res.status}`;
    throw new Error(`${creds.meta.name}: ${msg}`);
  }
  const content = Array.isArray(data?.content) ? data.content : [];
  const textBlock = content.find(
    (b) => b && typeof b === 'object' && (b as Record<string, unknown>).type === 'text'
  ) as Record<string, unknown> | undefined;
  return String(textBlock?.text || '').trim();
}

export async function generateTextWithAiHub(options: {
  prompt: string;
  systemInstruction?: string;
  providerId?: AiProviderId;
  expectJson?: boolean;
  maxTokens?: number;
}): Promise<{ text: string; provider: AiProviderId; providerName: string; model: string }> {
  const candidates = getCandidateProviders(options.providerId);
  if (candidates.length === 0) {
    const err = new Error(
      'ยังไม่มีผู้ให้บริการ AI ที่เปิดใช้งานและตั้งค่า API Key กรุณาไปที่ ตั้งค่าระบบ > AI Connected'
    ) as Error & { code?: string };
    err.code = 'AI_HUB_NOT_CONFIGURED';
    throw err;
  }

  let lastError: unknown = null;
  for (const creds of candidates) {
    try {
      let text = '';
      if (creds.meta.protocol === 'gemini') {
        text = await callGemini(
          creds,
          options.systemInstruction || '',
          options.prompt,
          Boolean(options.expectJson)
        );
      } else if (creds.meta.protocol === 'anthropic') {
        text = await callAnthropic(
          creds,
          options.systemInstruction || '',
          options.prompt,
          options.maxTokens
        );
      } else {
        text = await callOpenAiCompatible(
          creds,
          options.systemInstruction || '',
          options.prompt,
          Boolean(options.expectJson),
          options.maxTokens
        );
      }
      if (!text) {
        throw new Error(`${creds.meta.name} ส่งผลลัพธ์ว่างกลับมา`);
      }
      return {
        text,
        provider: creds.providerId,
        providerName: creds.meta.name,
        model: creds.model,
      };
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('ไม่สามารถเชื่อมต่อผู้ให้บริการ AI ได้ในขณะนี้');
}

export async function generateStructuredJson<T = Record<string, unknown>>(options: {
  prompt: string;
  systemInstruction?: string;
  schemaHint?: string;
  providerId?: AiProviderId;
  maxTokens?: number;
}): Promise<{ data: T; provider: AiProviderId; providerName: string; model: string }> {
  const sysParts = [
    options.systemInstruction || 'You are a helpful AI assistant.',
    'Return ONLY valid JSON with no markdown fences, no commentary, and no trailing text.',
  ];
  if (options.schemaHint) {
    sysParts.push(`Expected JSON structure:\n${options.schemaHint}`);
  }
  const result = await generateTextWithAiHub({
    prompt: options.prompt,
    systemInstruction: sysParts.join('\n\n'),
    providerId: options.providerId,
    expectJson: true,
    maxTokens: options.maxTokens,
  });
  const jsonText = extractJsonText(result.text);
  let parsed: T;
  try {
    parsed = JSON.parse(jsonText) as T;
  } catch {
    throw new Error(`ผลลัพธ์จาก ${result.providerName} (${result.model}) ไม่ใช่รูปแบบ JSON ที่ถูกต้อง`);
  }
  return {
    data: parsed,
    provider: result.provider,
    providerName: result.providerName,
    model: result.model,
  };
}

export async function testAiProviderConnection(
  providerId: AiProviderId,
  overrides?: { apiKey?: string; model?: string; baseUrl?: string }
): Promise<{ ok: boolean; provider: AiProviderId; model: string; latencyMs: number; message: string }> {
  const meta = AI_PROVIDERS[providerId];
  if (overrides?.baseUrl) {
    const check = validateAiBaseUrl(overrides.baseUrl);
    if (!check.ok) {
      return {
        ok: false,
        provider: providerId,
        model: String(overrides.model || meta.defaultModel),
        latencyMs: 0,
        message: check.error || 'Base URL ไม่ถูกต้อง',
      };
    }
  }

  const creds = resolveProviderCredentials(providerId, {
    apiKey: overrides?.apiKey,
    model: overrides?.model,
    baseUrl: overrides?.baseUrl,
    ignoreEnabled: true,
  });

  if (!creds.apiKey) {
    return {
      ok: false,
      provider: providerId,
      model: creds.model,
      latencyMs: 0,
      message: `ไม่พบ API Key สำหรับ ${meta.name} กรุณากรอก Key หรือตั้งค่า ${meta.envVar}`,
    };
  }
  if (meta.requiresBaseUrl && !creds.baseUrl) {
    return {
      ok: false,
      provider: providerId,
      model: creds.model,
      latencyMs: 0,
      message: `กรุณาระบุ Base URL สำหรับ ${meta.name}`,
    };
  }

  const startedAt = Date.now();
  try {
    let reply = '';
    if (meta.protocol === 'gemini') {
      reply = await callGemini(creds, 'Reply briefly.', 'Respond with the word OK only.', false);
    } else if (meta.protocol === 'anthropic') {
      reply = await callAnthropic(creds, 'Reply briefly.', 'Respond with the word OK only.', 20);
    } else {
      reply = await callOpenAiCompatible(creds, 'Reply briefly.', 'Respond with the word OK only.', false, 20);
    }
    const latencyMs = Date.now() - startedAt;
    return {
      ok: true,
      provider: providerId,
      model: creds.model,
      latencyMs,
      message: `เชื่อมต่อ ${meta.name} (${creds.model}) สำเร็จใน ${latencyMs} ms${reply ? ` · "${reply.slice(0, 24)}"` : ''}`,
    };
  } catch (err) {
    const latencyMs = Date.now() - startedAt;
    return {
      ok: false,
      provider: providerId,
      model: creds.model,
      latencyMs,
      message: err instanceof Error ? err.message : `ไม่สามารถเชื่อมต่อ ${meta.name} ได้`,
    };
  }
}
