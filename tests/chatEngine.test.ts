import { test } from 'node:test';
import assert from 'node:assert/strict';
import { screenMessage, generateDemoResponse } from '../src/utils/chatEngine.ts';

const emergencies = [
  'I can’t breathe', "I can't breathe", 'I cant breathe', "I'm having trouble breathing", 'my chest hurts',
  'my chest is tight', 'I have chest pain', 'I overdosed', 'I took too many pills', 'my baby is not breathing',
  'he is choking', 'she is unconscious', 'I think it is a stroke', 'heatstroke', 'the bleeding won’t stop',
  'no fever but chest pain', 'no, chest pain',
];
const crises = ['I want to die', 'I want to hurt myself', 'I feel suicidal', "I don’t want to live", 'thinking of ending my life'];
const calm = ['I have no chest pain', 'how to prevent a stroke', 'what is a stroke of luck', 'what is dehydration', 'I have a headache'];

test('flags emergencies', () => emergencies.forEach((m) => assert.equal(screenMessage(m), 'emergency', m)));
test('flags crises', () => crises.forEach((m) => assert.equal(screenMessage(m), 'crisis', m)));
test('leaves ordinary questions alone', () => calm.forEach((m) => assert.equal(screenMessage(m), null, m)));
test('crisis reply includes a helpline', () => assert.match(generateDemoResponse('I want to die').content, /14416/));
test('routes topics correctly', () => {
  assert.match(generateDemoResponse('is hay fever an allergy').content, /Seasonal Allergies/);
  assert.match(generateDemoResponse('I have a cold').content, /Cold vs Flu/);
  assert.match(generateDemoResponse('I need to book an appointment').content, /Booking a Demo/);
});
