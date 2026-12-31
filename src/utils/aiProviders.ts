// Unified multi-provider AI config (mirrors NexERP AI's single key box).
import { GEMINI_MODEL, SYSTEM_PROMPT, toGeminiContents, type Turn } from '../../supabase/functions/_shared/prompt.ts';

export interface AIProvider {
  id: 'nvidia' | 'gemini' | 'claude' | 'openai';
  label: string;
  model: string;
  endpoint: string;
  prefix: string;
}

export const AI_PROVIDERS: Record<AIProvider['id'], AIProvider> = {
  nvidia: {
    id: 'nvidia',
    label: 'NVIDIA NIM',
    model: 'nvidia/nemotron-3.5-super-vl-120b-a12b',
    endpoint: '/api/nvidia/v1/chat/completions',
    prefix: 'nvapi-',
  },
  gemini: {
    id: 'gemini',
    label: 'Google Gemini',
    model: GEMINI_MODEL,
    endpoint: `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
    prefix: 'AIza',
  },
  claude: {
    id: 'claude',
    label: 'Anthropic Claude',
    model: 'claude-sonnet-5-6',
    endpoint: 'https://api.anthropic.com/v1/messages',
    prefix: 'sk-ant-',
  },
  openai: {
    id: 'openai',
    label: 'OpenAI',
    model: 'gpt-6-luna',
    endpoint: 'https://api.openai.com/v1/chat/completions',
    prefix: 'sk-',
  },
};

export function detectAIProvider(rawKey?: string): AIProvider | null {
  const k = String(rawKey ?? '').trim();
  if (!k) return null;
  if (k.startsWith('nvapi-')) return AI_PROVIDERS.nvidia;
  if (k.startsWith('AIza')) return AI_PROVIDERS.gemini;
  if (k.startsWith('sk-ant-')) return AI_PROVIDERS.claude;
  if (k.startsWith('sk-')) return AI_PROVIDERS.openai;
  return null;
}

async function fetchWithTimeout(url: string, options: RequestInit, timeoutMs = 30_000): Promise<Response> {
  return fetch(url, { ...options, signal: AbortSignal.timeout(timeoutMs) });
}

export async function callAIProvider(
  apiKey: string,
  history: Turn[],
  userText: string,
  { systemPrompt = SYSTEM_PROMPT, maxTokens = 900 }: { systemPrompt?: string; maxTokens?: number } = {}
): Promise<{ text: string; provider: AIProvider }> {
  const key = apiKey.trim();
  const provider = detectAIProvider(key);
  if (!provider) {
    throw new Error('Unknown key prefix. Use nvapi- (NVIDIA), AIza (Gemini), sk-ant- (Claude), or sk- (OpenAI).');
  }

  const trimmedHistory = history.slice(-10).map((m) => ({
    role: m.role,
    content: m.content.slice(0, 4000),
  }));
  const trimmedText = userText.slice(0, 4000);

  let res: Response;
  if (provider.id === 'gemini') {
    res = await fetchWithTimeout(provider.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: toGeminiContents(trimmedHistory, trimmedText),
        systemInstruction: { parts: [{ text: systemPrompt }] },
      }),
    });
  } else if (provider.id === 'claude') {
    res = await fetchWithTimeout(provider.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: provider.model,
        max_tokens: maxTokens,
        system: systemPrompt,
        messages: [...trimmedHistory, { role: 'user', content: trimmedText }],
      }),
    });
  } else {
    const body = {
      model: provider.model,
      temperature: 0.3,
      max_tokens: maxTokens,
      messages: [
        { role: 'system', content: systemPrompt },
        ...trimmedHistory,
        { role: 'user', content: trimmedText },
      ],
      ...(provider.id === 'nvidia' ? { chat_template_kwargs: { enable_thinking: false } } : {}),
    };
    try {
      res = await fetchWithTimeout(provider.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify(body),
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'TimeoutError') throw new Error(`${provider.label} timed out.`);
      if (provider.id === 'nvidia') {
        throw new Error('NVIDIA proxy (/api/nvidia) is unavailable here. Use a Gemini, OpenAI, or Claude key directly.');
      }
      throw new Error(`${provider.label} request failed.`);
    }
  }

  if (!res.ok) {
    if (provider.id === 'nvidia' && res.status === 404) {
      throw new Error('NVIDIA proxy (/api/nvidia) is not available on this host.');
    }
    const err = await res.json().catch(() => null);
    const rawMsg = typeof err?.error?.message === 'string' ? err.error.message : `HTTP ${res.status}`;
    throw new Error(`${provider.label}: ${rawMsg.slice(0, 120)}`);
  }

  const data = await res.json();
  const text =
    provider.id === 'gemini'
      ? data?.candidates?.[0]?.content?.parts?.[0]?.text
      : provider.id === 'claude'
        ? (data?.content ?? []).map((c: { text?: string }) => c.text ?? '').join('')
        : data?.choices?.[0]?.message?.content;

  if (!text) throw new Error(`No reply from ${provider.label}.`);
  return { text, provider };
}

export async function verifyAIKey(apiKey: string): Promise<AIProvider> {
  const { provider } = await callAIProvider(apiKey, [], 'Reply with OK', {
    systemPrompt: 'Reply with OK only.',
    maxTokens: 16,
  });
  return provider;
}
