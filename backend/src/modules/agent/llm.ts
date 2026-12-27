import { env } from '../../config/env.js';
import { AppError } from '../../shared/errors.js';

export type Message = { role: string; content: string | null; tool_calls?: ToolCall[]; tool_call_id?: string };
export type ToolCall = { id: string; type: 'function'; function: { name: string; arguments: string } };
export type Llm = (messages: Message[], tools: object[], signal?: AbortSignal) => Promise<Message>;
export const usage = { input: 0, output: 0 };

type Provider = { name: string; baseUrl: string; apiKey: string; model: string };

function configuredProviders(): Provider[] {
  const list: Provider[] = [];
  if (env.LLM_BASE_URL && env.LLM_API_KEY && env.LLM_MODEL) {
    list.push({ name: 'primary', baseUrl: env.LLM_BASE_URL, apiKey: env.LLM_API_KEY, model: env.LLM_MODEL });
  }
  if (env.LLM_FALLBACK_BASE_URL && env.LLM_FALLBACK_API_KEY && env.LLM_FALLBACK_MODEL) {
    list.push({ name: 'fallback', baseUrl: env.LLM_FALLBACK_BASE_URL, apiKey: env.LLM_FALLBACK_API_KEY, model: env.LLM_FALLBACK_MODEL });
  }
  return list;
}

function sleepAbortable(ms: number, signal?: AbortSignal): Promise<void> {
  if (!signal) return new Promise(done => setTimeout(done, ms));
  if (signal.aborted) return Promise.reject(signal.reason ?? new Error('Aborted'));
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal.reason ?? new Error('Aborted'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

async function callProvider(
  provider: Provider,
  messages: Message[],
  tools: object[],
  callerSignal?: AbortSignal,
): Promise<Message> {
  for (let attempt = 0; ; attempt++) {
    if (callerSignal?.aborted) throw callerSignal.reason ?? new Error('Aborted');
    const timeoutSignal = AbortSignal.timeout(30_000);
    const signal = callerSignal ? AbortSignal.any([callerSignal, timeoutSignal]) : timeoutSignal;
    const res = await fetch(`${provider.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { authorization: `Bearer ${provider.apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model: provider.model, messages, tools, temperature: 0.2 }),
      signal,
    });
    if (res.ok) {
      const data = (await res.json()) as any;
      usage.input += data.usage?.prompt_tokens ?? 0;
      usage.output += data.usage?.completion_tokens ?? 0;
      return data.choices[0].message;
    }
    const retryable = res.status === 429 || res.status >= 500;
    if (!retryable || attempt === 2) throw new AppError(502, `LLM (${provider.name}) error ${res.status}`);
    await sleepAbortable(1500 * (attempt + 1), callerSignal);
  }
}

/** Any OpenAI-compatible endpoint (Gemini, Groq, OpenRouter) with optional fallback provider. */
export const llm: Llm = async (messages, tools, signal) => {
  const providers = configuredProviders();
  if (!providers.length) throw new AppError(503, 'LLM is not configured');

  let lastError: unknown;
  for (const provider of providers) {
    if (signal?.aborted) throw signal.reason ?? new Error('Aborted');
    try {
      return await callProvider(provider, messages, tools, signal);
    } catch (error) {
      if (signal?.aborted) throw error;
      lastError = error;
    }
  }
  throw lastError instanceof AppError ? lastError : new AppError(502, 'All LLM providers failed');
};
