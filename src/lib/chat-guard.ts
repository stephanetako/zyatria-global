/**
 * Garde-fous communs aux endpoints de chat (chat.ts, chat-sales.ts).
 *
 * - limitation par IP (fenêtre glissante d'une minute)
 * - validation stricte des messages entrants
 * - fetch avec délai maximal
 *
 * Limite connue : sur Cloudflare, la mémoire d'un module est propre à chaque
 * isolate. Le compteur est donc approximatif à l'échelle mondiale (mais exact
 * par point de présence). Pour une limite globale stricte, il faudrait un KV
 * ou un Durable Object.
 */

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfter?: number;
  reason?: string;
}

const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 10;
const MAX_MESSAGES = 20;
const MAX_CHARS_PER_MESSAGE = 4_000;
const MAX_TOTAL_CHARS = 24_000;

const buckets = new Map<string, number[]>();

/** Identifiant client : Cloudflare, puis proxy, puis repli. */
export function clientIp(request: Request): string {
  const h = request.headers;
  const direct = h.get('cf-connecting-ip') || h.get('x-real-ip');
  if (direct) return direct.trim();
  const forwarded = h.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return 'inconnu';
}

/** Fenêtre glissante d'une minute, par IP. */
export function checkRateLimit(ip: string): RateLimitResult {
  const now = Date.now();
  const recent = (buckets.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);

  if (recent.length >= MAX_PER_WINDOW) {
    const retryAfter = Math.max(1, Math.ceil((WINDOW_MS - (now - recent[0])) / 1000));
    buckets.set(ip, recent);
    return { allowed: false, retryAfter, reason: `${MAX_PER_WINDOW} requetes/minute depassees` };
  }

  recent.push(now);
  buckets.set(ip, recent);
  // Nettoyage opportuniste pour éviter une croissance illimitée.
  if (buckets.size > 5_000) {
    for (const [key, times] of buckets) {
      if (times.every((t) => now - t >= WINDOW_MS)) buckets.delete(key);
    }
  }
  return { allowed: true };
}

/** Valide la forme et la taille de l'historique envoyé par le widget. */
export function validateMessages(
  input: unknown
): { messages: ChatMessage[] } | { error: string } {
  if (!Array.isArray(input) || input.length === 0) {
    return { error: 'messages requis (tableau non vide)' };
  }
  if (input.length > MAX_MESSAGES) {
    return { error: `trop de messages (${input.length}, maximum ${MAX_MESSAGES})` };
  }

  const out: ChatMessage[] = [];
  let total = 0;

  for (const raw of input) {
    if (!raw || typeof raw !== 'object') return { error: 'message invalide' };
    const role = (raw as { role?: unknown }).role;
    const content = (raw as { content?: unknown }).content;
    if (role !== 'user' && role !== 'assistant') {
      return { error: 'role invalide (user ou assistant attendu)' };
    }
    if (typeof content !== 'string' || content.trim().length === 0) {
      return { error: 'contenu vide' };
    }
    if (content.length > MAX_CHARS_PER_MESSAGE) {
      return { error: `message trop long (${content.length}, maximum ${MAX_CHARS_PER_MESSAGE})` };
    }
    total += content.length;
    if (total > MAX_TOTAL_CHARS) {
      return { error: `conversation trop longue (${total} caracteres, maximum ${MAX_TOTAL_CHARS})` };
    }
    out.push({ role, content });
  }

  return { messages: out };
}

/** fetch borné dans le temps : évite une requête pendue jusqu'au timeout de la plateforme. */
export async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/** Réponse JSON homogène. */
export function json(body: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...extraHeaders },
  });
}

/** Forme minimale d'une reponse de l'API de chat Mistral. */
export interface MistralChatResponse {
  choices?: Array<{ message?: { content?: unknown } }>;
}
