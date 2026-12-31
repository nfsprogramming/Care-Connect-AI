import type { Message } from '../types';

import { screenMessage } from '../../supabase/functions/_shared/safety.ts';
import { GEMINI_MODEL } from '../../supabase/functions/_shared/prompt.ts';
import { callAIProvider } from './aiProviders.ts';

export { screenMessage, GEMINI_MODEL };

const CATEGORIES: { name: string; patterns: RegExp[]; response: (q: string) => string }[] = [
  {
    name: 'cold_flu',
    patterns: [/cold\s+vs\s+flu|difference\s+between\s+(a\s+)?cold\s+and\s+(the\s+)?flu|cold\s+or\s+flu/i, /\bflu\b|\bcold\b.*symptom|\b(have|got|caught)\s+a\s+(bad\s+)?cold\b|common\s+cold/i],
    response: () => `**Cold vs Flu**

• **Cold:** starts slowly — runny nose, sneezing, mild cough.
• **Flu:** starts fast — high fever, body aches, strong fatigue.

Rest and drink plenty of fluids. See a doctor for trouble breathing or fever lasting several days.

*Info only, not a diagnosis.*`,
  },
  {
    name: 'dehydration',
    patterns: [/dehydrat/i, /not\s+enough\s+(water|fluid)/i, /need\s+more\s+(water|fluid)/i],
    response: () => `**Dehydration**

**Signs:** thirst, dark yellow urine, dry mouth, dizziness.

**What helps:** sip water or oral rehydration salts and rest somewhere cool.

Get care if you can't keep fluids down, feel confused, or it affects a baby or older adult.

*Info only, not a diagnosis.*`,
  },
  {
    name: 'blood_pressure',
    patterns: [/blood\s+pressure|hypertension|what\s+is\s+bp\b/i],
    response: () => `**Blood Pressure**

Force of blood against your artery walls:
• **Top (systolic):** when the heart beats.
• **Bottom (diastolic):** when it rests.

A common adult reference is **120/80 mmHg**. High BP often has no symptoms, so regular checks help.

*Info only. Ask a doctor to interpret your readings.*`,
  },
  {
    name: 'headache',
    patterns: [/headache|migraine|head\s+pain/i],
    response: () => `**Headaches**

Most are mild (tension or migraine). Note where it hurts, how long it lasts, triggers, and what helps.

**Urgent signs:** sudden severe pain, fever with stiff neck, confusion, weakness, or pain after a head injury.

*Info only, not a diagnosis.*`,
  },
  {
    name: 'fever',
    patterns: [/(?<!hay\s)\bfever\b|high\s+temperature|running\s+a\s+temperature/i],
    response: () => `**Fever**

Usually **38°C (100.4°F)** or higher in adults.

• Rest, fluids, and light clothing help.
• Never give aspirin to kids or teens with viral illness.
• See a doctor if it's very high, lasts days, or comes with stiff neck, rash, or confusion.

*Info only, not a diagnosis.*`,
  },
  {
    name: 'sore_throat',
    patterns: [/sore\s+throat|throat\s+pain|scratchy\s+throat/i],
    response: () => `**Sore Throat**

Often viral. Warm drinks, lozenges, and honey (not under age 1) can soothe it.

See a doctor for trouble swallowing, high fever, rash, or pain lasting over a few days.

*Info only, not a diagnosis.*`,
  },
  {
    name: 'appointment_prep',
    patterns: [/prepare\s+for\s+(a\s+)?(doctor|appointment|visit)|what\s+to\s+(bring|ask)|doctor\s+visit|appointment\s+prep/i],
    response: () => `**Doctor Visit Prep**

Write down:
• Your main concern
• When symptoms started
• Current medicines and allergies
• Top questions to ask

Use **Visit prep** in the top bar to save and print a summary.

*Preparation aid only, not a medical record.*`,
  },
  {
    name: 'medication_questions',
    patterns: [/pharmacist|questions?\s+(to\s+ask|about)\s+(a\s+)?medication|new\s+medication|side\s+effects?\s+of/i],
    response: () => `**Questions for Your Pharmacist**

• What is this for and how do I take it?
• What side effects should I watch for?
• Does it clash with my other medicines or foods?
• What if I miss a dose?

*Never stop or change prescribed medicine without medical advice.*`,
  },
  {
    name: 'booking',
    patterns: [/book(ing)?\s+((a|an)\s+)?(\w+\s+)?appointment|how\s+do\s+i\s+book|schedule\s+(an\s+)?appointment/i],
    response: () => `**Booking a Demo Appointment**

1. Open **Visits**
2. Tap **Book a visit**
3. Pick a specialty, provider, date, and time
4. Confirm

These are **demo bookings only** — no real clinic receives them.`,
  },
  {
    name: 'sleep',
    patterns: [/sleep\s+hygiene|better\s+sleep|insomnia|can'?t\s+sleep|sleep\s+problem/i],
    response: () => `**Better Sleep Tips**

• Keep a regular bedtime and wake time
• Keep your room cool, dark, and quiet
• Limit screens and caffeine before bed
• Get daylight and light exercise

See a doctor if poor sleep keeps going.

*Info only, not a treatment plan.*`,
  },
  {
    name: 'allergies',
    patterns: [/allerg(y|ies)|hay\s+fever|pollen|sneezing.*itch/i],
    response: () => `**Seasonal Allergies**

**Common signs:** sneezing, runny nose, itchy or watery eyes.

**Simple steps:** keep windows closed on high-pollen days, rinse with saline, or ask a pharmacist about OTC options.

*Info only, not a prescription.*`,
  },
  {
    name: 'digestive',
    patterns: [/stomach\s+(ache|pain|upset)|digestive|nausea|indigestion|bloating|diarrhea|constipation/i],
    response: () => `**Stomach Discomfort**

Mild upset stomach often settles with rest, fluids, and plain light food.

See a doctor for severe pain, ongoing vomiting, blood in stool, high fever, or symptoms lasting several days.

*Info only, not a diagnosis.*`,
  },
  {
    name: 'general_health',
    patterns: [/what\s+is\s+|explain|tell\s+me\s+about|mean\s+by/i],
    response: (_q: string) => `I can give short, plain answers on:
• Cold, flu, fever, headache, sore throat
• Blood pressure, dehydration, sleep, allergies
• Visit prep and pharmacist questions

Try: “Explain blood pressure” or “Cold vs flu”.

*Info only, not a diagnosis.*`,
  },
];

function crisisResponse(): string {
  return `**You don't have to go through this alone**

Please reach out right now:
• **Tele-MANAS: 14416** (India, free, 24/7)
• **112** if you are in immediate danger
• Outside India, call your local crisis line

*This app cannot monitor you or send help.*`;
}

function emergencyResponse(): string {
  return `**Please get emergency help now**

• Call **112** (India) or your local emergency number
• Go to the nearest emergency room or ask someone to take you
• Do not wait for a chat reply

*This app cannot dispatch help or give medical care.*`;
}

function urgentResponse(text: string): { content: string; isEmergency: boolean } | null {
  const level = screenMessage(text);
  if (!level) return null;
  return { content: level === 'crisis' ? crisisResponse() : emergencyResponse(), isEmergency: true };
}

export function generateDemoResponse(userMessage: string): { content: string; isEmergency: boolean } {
  const text = userMessage.trim();
  if (!text) {
    return {
      content: 'Please type a health-related question and I will do my best to provide general educational information.',
      isEmergency: false,
    };
  }

  const urgent = urgentResponse(text);
  if (urgent) return urgent;
  for (const cat of CATEGORIES) {
    if (cat.patterns.some((p) => p.test(text))) {
      return { content: cat.response(text), isEmergency: false };
    }
  }

// Fallback
  return {
    content: `I'm in **Demo mode** and can help with:
• Cold vs flu, fever, headache, sore throat
• Blood pressure, dehydration, sleep, allergies
• Visit prep and pharmacist questions

Try: “Cold vs flu?” or “Explain blood pressure.”

*Info only, not a diagnosis.*`,
    isEmergency: false,
  };
}

export async function generateAIResponse(
  userMessage: string,
  options: { demoMode: boolean; apiKey?: string; history?: Message[]; proxy?: (text: string, history: Message[]) => Promise<string> }
): Promise<{ content: string; isEmergency: boolean }> {
  const text = userMessage.trim();
  if (!text) {
    return {
      content: 'Please type a health-related question and I will do my best to provide general educational information.',
      isEmergency: false,
    };
  }

  // Safety screening always runs locally first, in both modes.
  const urgent = urgentResponse(text);
  if (urgent) return urgent;

  // If Demo Mode is active, run local deterministic engine
  if (options.demoMode) {
    return generateDemoResponse(text);
  }

  // Signed in to the backend: the server holds the Gemini key.
  if (options.proxy) {
    try {
      return { content: await options.proxy(text, options.history ?? []), isEmergency: false };
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Network error';
      return { content: `**⚠️ Live AI unavailable**\n\n${reason}\n\n**Fallback Response (Demo Engine):**\n\n${generateDemoResponse(text).content}`, isEmergency: false };
    }
  }

  // Real Live AI Mode (unified provider key: NVIDIA NIM, Gemini, Claude, OpenAI)
  const key = options.apiKey?.trim();
  if (!key) {
    return {
      content: `**API key needed**

Paste a key in **Settings → Assistant engine**, or switch back to **Demo**.`,
      isEmergency: false,
    };
  }

  try {
    const { text: reply } = await callAIProvider(key, options.history ?? [], text);
    return { content: reply, isEmergency: false };
  } catch (error: unknown) {
    const errMessage = error instanceof Error ? error.message : 'Network error';
    return {
      content: `**Live AI unavailable** — ${errMessage}

${generateDemoResponse(text).content}`,
      isEmergency: false,
    };
  }
}

export function createMessage(role: 'user' | 'assistant', content: string, isEmergency = false): Message {
  return {
    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    role,
    content,
    timestamp: new Date().toISOString(),
    isEmergency,
  };
}
