// Shared by the web app and the ai-chat Edge Function. Keep it dependency-free.
// Safety screening. It deliberately errs towards alerting: a false alarm is far
// cheaper than a missed emergency. It is a keyword screen, not clinical triage.
const CRISIS_PATTERNS = [
  /suicid/,
  /\b(kill|hurt|harm|cut)(ing)? (myself|my self)\b/,
  /\bself[- ]?harm/,
  /\b(end(ing)?|take|taking) my (own )?life\b/,
  /\b(want|wanna|going) (to )?die\b/,
  /\b(don'?t|do not) (want|wish) to (live|be alive|wake up)\b/,
  /\bbetter off (dead|without me)\b/,
];

const EMERGENCY_PATTERNS = [
  /\b(can'?t|cannot|can not|unable to|hard to|struggling to|trouble|difficulty) (\w+ )?breath(e|ing)\b/,
  /\b(not|isn'?t|stopped) breathing\b/,
  /\b(shortness of breath|short of breath|severe breathing|gasping)\b/,
  /\bchok(ing|ed)\b/,
  /\bchest (pain|pressure|tightness)\b/,
  /\b(pain|pressure|tightness) in (my |the |his |her )?chest\b/,
  /\bchest (\w+ )?(hurts?|hurting|is tight|feels tight)\b/,
  /\bheart attack\b/,
  /(?<!heat)\bstroke\b(?! of )/,
  /\b(face (is )?droop(ing|y)?|arm weakness|slurred speech|slurring|sudden numbness)\b/,
  /\b(unconscious|unresponsive|passed out|loss of consciousness|not waking up|won'?t wake)\b/,
  /\b(seizure|convulsion|convulsing)/,
  /\b(anaphylaxis|anaphylactic)\b/,
  /\bsevere (allergic )?reaction\b/,
  /\b(throat|tongue|lips?) (is |are )?(swelling|swollen|closing)\b/,
  /\bswollen (throat|tongue|lips)\b/,
  /\b(uncontrolled|severe|heavy) bleeding\b/,
  /\bbleeding (heavily|a lot|badly)\b/,
  /\bbleeding (won'?t|will not|doesn'?t) stop\b/,
  /\b(thunderclap|worst) headache\b/,
  /\bsudden (and )?severe headache\b/,
  /\boverdos(ed|ing)\b/,
  /\b(took|taken|swallowed) (an overdose|too many|a whole (bottle|strip))/,
  /\b(poisoned|swallowed (poison|bleach|pesticide))\b/,
  /\bheat ?stroke\b/,
];

/** Lower-cases and unifies the curly apostrophes that phone keyboards insert. */
function normalise(text: string): string {
  return text.toLowerCase().replace(/[\u2018\u2019\u02BC\u2032`]/g, "'").replace(/\s+/g, ' ');
}

// Only skip a match when it is plainly negated or about prevention, e.g.
// "I have no chest pain" or "how to prevent a stroke".
const NOT_HAPPENING = /\b(no|without|not having|don'?t have|do not have|prevent|preventing|risk of)( any| a| an)? $/;

function matchesAny(text: string, patterns: RegExp[]): boolean {
  return patterns.some((p) =>
    [...text.matchAll(new RegExp(p, 'g'))].some((m) => !NOT_HAPPENING.test(text.slice(0, m.index)))
  );
}

export function screenMessage(message: string): 'crisis' | 'emergency' | null {
  const text = normalise(message);
  if (CRISIS_PATTERNS.some((p) => p.test(text))) return 'crisis';
  return matchesAny(text, EMERGENCY_PATTERNS) ? 'emergency' : null;
}

