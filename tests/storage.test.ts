import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
// The app imports without file extensions; teach Node to resolve them.
register('data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith("."))return n(s+".ts",c);throw e}}');
const { parseState } = await import('../src/utils/storage.ts');

test('damaged records are repaired or dropped, good ones kept', () => {
  const s = parseState(JSON.stringify({
    conversations: [{ id: 'x' }, null, { id: 'y', messages: [null, { id: 'm', role: 'user', content: 'hi', timestamp: 't' }] }],
    activeConversationId: 'gone',
    appointments: [null, { id: 'broken' }],
    savedArticleIds: 'nope',
    settings: null,
    profile: { name: 5 },
  }));
  assert.deepEqual(s.conversations.map((c) => c.messages.length), [0, 1]);
  assert.equal(s.activeConversationId, 'x');
  assert.equal(s.appointments.length, 0);
  assert.equal(s.profile.name, 'Demo User');
  assert.equal(s.settings.demoMode, true);
});

test('unreadable storage falls back to a fresh state', () => {
  for (const raw of ['{', 'null', '42', null]) assert.ok(parseState(raw).appointments.length > 0);
});

test('invalid appointment dates/times and settings types are rejected or defaulted', () => {
  const s = parseState(JSON.stringify({
    appointments: [
      { id: 'bad-date', purpose: 'Check', specialty: 'Gen', provider: 'Dr', date: '2027/01/05', time: '10:00', status: 'upcoming' },
      { id: 'bad-time', purpose: 'Check', specialty: 'Gen', provider: 'Dr', date: '2027-01-05', time: '99:99', status: 'upcoming' },
      { id: 'ok', purpose: 'p'.repeat(600), specialty: 'Gen', provider: 'Dr', date: '2027-01-05', time: '10:00', notes: 'n'.repeat(2500), status: 'upcoming' },
    ],
    settings: { demoMode: 'yes', fontSize: 'huge', reducedMotion: 1, aiConsent: 'true', assistantName: '' },
  }));
  assert.deepEqual(s.appointments.map((a) => a.id), ['ok']);
  assert.equal(s.appointments[0].purpose.length, 500);
  assert.equal(s.appointments[0].notes.length, 2000);
  assert.equal(s.settings.demoMode, true);
  assert.equal(s.settings.fontSize, 'normal');
  assert.equal(s.settings.reducedMotion, false);
  assert.equal(s.settings.aiConsent, false);
  assert.equal(s.settings.assistantName, 'CareConnect Assistant');
});
