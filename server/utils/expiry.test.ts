import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyExpiryStatus,
  evaluatePasswordStrength,
  getCountdownLabel,
  getDaysRemaining,
  isValidImageUrl,
  matchReminderStage,
  neutralizeCsvCell,
} from './expiry';

test('getDaysRemaining calculates exact Asia/Kolkata calendar day differences', () => {
  // 2026-12-13 10:00 IST (04:30 UTC) vs expiry 2026-12-20
  const dec13 = new Date('2026-12-13T04:30:00Z');
  assert.equal(getDaysRemaining('2026-12-20', dec13, 'Asia/Kolkata'), 7);
  assert.equal(getDaysRemaining('2026-12-16', dec13, 'Asia/Kolkata'), 3);
  assert.equal(getDaysRemaining('2026-12-14', dec13, 'Asia/Kolkata'), 1);
  assert.equal(getDaysRemaining('2026-12-13', dec13, 'Asia/Kolkata'), 0);
  assert.equal(getDaysRemaining('2026-12-12', dec13, 'Asia/Kolkata'), -1);
});

test('classifyExpiryStatus and countdown labels align across buckets', () => {
  const now = new Date('2026-12-10T04:30:00Z');
  assert.equal(classifyExpiryStatus('2026-12-25', 'active', now), 'fresh');
  assert.equal(classifyExpiryStatus('2026-12-17', 'active', now), 'expiring_7');
  assert.equal(classifyExpiryStatus('2026-12-13', 'active', now), 'expiring_3');
  assert.equal(classifyExpiryStatus('2026-12-11', 'active', now), 'expiring_1');
  assert.equal(classifyExpiryStatus('2026-12-10', 'active', now), 'expiring_today');
  assert.equal(classifyExpiryStatus('2026-12-09', 'active', now), 'expired');
  assert.equal(classifyExpiryStatus('2026-12-09', 'consumed', now), 'consumed');

  assert.equal(getCountdownLabel('2026-12-15', 'active', now), '5 days left');
  assert.equal(getCountdownLabel('2026-12-11', 'active', now), '1 day left');
  assert.equal(getCountdownLabel('2026-12-10', 'active', now), 'Expires today');
  assert.equal(getCountdownLabel('2026-12-09', 'active', now), 'Expired yesterday');
  assert.equal(getCountdownLabel('2026-12-09', 'consumed', now), 'Consumed');
});

test('matchReminderStage enforces schedule and user preferences', () => {
  assert.equal(matchReminderStage(7), '7_days');
  assert.equal(matchReminderStage(3), '3_days');
  assert.equal(matchReminderStage(1), '1_day');
  assert.equal(matchReminderStage(0), 'expiry_day');
  assert.equal(matchReminderStage(-2), 'expired');
  assert.equal(matchReminderStage(5), null);
  assert.equal(matchReminderStage(7, { remind7Days: false }), null);
  assert.equal(matchReminderStage(-1, { remindAfterExpiry: false }), null);
});

test('isValidImageUrl allows safe paths/protocols and blocks dangerous schemes', () => {
  assert.equal(isValidImageUrl(''), true);
  assert.equal(isValidImageUrl('/src/assets/images/hero.jpg'), true);
  assert.equal(isValidImageUrl('/uploads/fg_123.png'), true);
  assert.equal(isValidImageUrl('https://example.com/apple.jpg'), true);
  assert.equal(isValidImageUrl('javascript:alert(1)'), false);
  assert.equal(isValidImageUrl('data:text/html;base64,PHNjcmlwdD4='), false);
  assert.equal(isValidImageUrl('/uploads/../secret.txt'), false);
});

test('neutralizeCsvCell prefixes spreadsheet formulas and escapes quotes', () => {
  assert.equal(neutralizeCsvCell('=CMD|"/C calc"!A0'), '"\'=CMD|""/C calc""!A0"');
  assert.equal(neutralizeCsvCell('Fresh Apple'), '"Fresh Apple"');
});

test('evaluatePasswordStrength scores complexity properly', () => {
  assert.equal(evaluatePasswordStrength('abc').score, 0);
  assert.equal(evaluatePasswordStrength('FreshGuard1!').score, 4);
});
