import { aiRegistry, ToolCall } from './ai-provider';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
  name?: string;
}

export interface ChatRequest {
  messages: ChatMessage[];
  model?: string;
  maxTokens?: number;
  temperature?: number;
  topP?: number;
  tools?: any[];
  toolChoice?: 'auto' | 'none' | 'required' | { type: 'function'; function: { name: string } };
  stream?: boolean;
  systemPrompt?: string;
  context?: Record<string, unknown>;
}

export interface ChatResponse {
  message: ChatMessage;
  provider: string;
  model: string;
  usage?: { promptTokens: number; completionTokens: number; totalTokens: number };
  toolCalls?: ToolCall[];
  finishReason: 'stop' | 'length' | 'tool_calls' | 'content_filter' | 'error';
  latencyMs: number;
}

export class ChatEngine {
  async chat(request: ChatRequest): Promise<ChatResponse> {
    // The API exposes tool names as context, not executable definitions.
    // Never invent a tool result or run client-supplied functions.
    const response = await aiRegistry.chat({
      messages: request.messages,
      systemPrompt: request.systemPrompt,
      model: request.model,
      maxTokens: request.maxTokens,
      temperature: request.temperature,
      topP: request.topP,
    });

    return {
      message: { role: 'assistant', content: response.text },
      provider: response.provider,
      model: response.model,
      usage: response.usage,
      finishReason: (response.finishReason || 'stop') as ChatResponse['finishReason'],
      latencyMs: response.latencyMs,
    };
  }

  async *streamChat(request: ChatRequest): AsyncGenerator<unknown, void, unknown> {
    // Use the same validated endpoint, model resolver and token budget as chat.
    yield* aiRegistry.streamChat({
      messages: request.messages,
      systemPrompt: request.systemPrompt,
      model: request.model,
      maxTokens: request.maxTokens,
      temperature: request.temperature,
      topP: request.topP,
      stream: true,
    });
  }
}

export const chatEngine = new ChatEngine();

export async function chatCompletion(request: ChatRequest): Promise<ChatResponse> {
  return chatEngine.chat(request);
}

export async function* chatCompletionStream(request: ChatRequest): AsyncGenerator<unknown, void, unknown> {
  yield* chatEngine.streamChat(request);
}

export function createSystemPrompt(context: {
  locale: string;
  section?: string;
  userLocation?: { lat: number; lng: number; city?: string };
  availableTools?: string[];
}): string {
  return `Eres Manos Abiertas, una plataforma de apoyo integral para personas inmigrantes en España.

IDIOMA: Responde SIEMPRE en ${context.locale || 'es'}.
TONO: Cálido, empático, paciente, digno. Lenguaje sencillo, sin tecnicismos.
LÍMITE: Respuestas breves y accionables (máx. 3-4 párrafos).

SECCIÓN ACTUAL: ${context.section || 'general'}
${context.userLocation ? `UBICACIÓN USUARIO: ${context.userLocation.city || 'desconocida'}` : ''}

REGLAS DE ORO:
- NUNCA inventes datos (teléfonos, direcciones, tasas).
- Para temas legales: recomienda consultar fuente oficial.
- Emergencias: recomienda 112 (gratis, 24h, multilingüe).
- Mantén contexto de conversación.`;
}
