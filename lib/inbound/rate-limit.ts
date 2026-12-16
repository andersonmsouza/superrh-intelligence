/**
 * Limite simples por endereço IP (5 envios por hora). Fica na memória de cada
 * instância do servidor: segura abusos casuais; o limite diário do Gmail
 * (cerca de 500 mensagens) continua valendo.
 */
const recent = new Map<string, number[]>();
const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_WINDOW = 5;

export function allowSubmission(ip: string, now = Date.now()): boolean {
  const times = (recent.get(ip) ?? []).filter((time) => now - time < WINDOW_MS);
  if (times.length >= MAX_PER_WINDOW) {
    recent.set(ip, times);
    return false;
  }
  times.push(now);
  recent.set(ip, times);
  if (recent.size > 5000) {
    for (const [key, list] of recent) if (!list.some((time) => now - time < WINDOW_MS)) recent.delete(key);
  }
  return true;
}
