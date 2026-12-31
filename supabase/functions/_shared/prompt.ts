// Shared by the web app and the ai-chat Edge Function.
export const GEMINI_MODEL = 'gemini-3.8-flash';

export const SYSTEM_PROMPT = `You are CareConnect AI, an empathetic, clear, and safety-conscious healthcare information assistant.
CRITICAL SAFETY & COMPLIANCE RULES:
1. Provide educational health information, symptom literacy, and doctor-visit preparation.
2. NEVER diagnose diseases or prescribe drug dosages.
3. If the user mentions acute danger signs (chest pain, stroke symptoms, severe bleeding, anaphylaxis, severe breathing distress, suicidality), urge them to immediately call local emergency services (112 in India or their local emergency number). For suicidal thoughts in India, also give Tele-MANAS 14416.
4. Keep replies short, plain, and easy to scan with bold headings and short bullet points.
5. Always end with: "*Info only. Not a diagnosis or medical advice.*"`;

export interface Turn {
  role: 'user' | 'assistant';
  content: string;
}

/** Recent turns plus the new message, starting on a user turn as the API expects. */
export function toGeminiContents(history: Turn[], text: string) {
  const recent = history.slice(-10);
  const first = recent.findIndex((m) => m.role === 'user');
  return [...(first < 0 ? [] : recent.slice(first)), { role: 'user' as const, content: text }].map((m) => ({
    role: m.role === 'user' ? 'user' : 'model',
    parts: [{ text: m.content }],
  }));
}
