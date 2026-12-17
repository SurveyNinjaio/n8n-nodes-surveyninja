const { test } = require('node:test');
const assert = require('node:assert/strict');

const { describeFailure } = require('../dist/nodes/shared/errors');
const { formatResult, simplifyResponse } = require('../dist/nodes/shared/responses');

test('a plan without webhooks is explained with a link to the plans', () => {
	const failure = describeFailure(
		403,
		{ code: 'blocked_by_tariff', blocked_by_tariff: true },
		true,
	);

	assert.equal(failure.message, 'Webhooks are available starting with the Basic plan');
	assert.match(failure.description, /Basic plan/);
	assert.match(failure.description, /https:\/\/surveyninja\.io\/pricing\?utm_source=n8n/);
});

test('access, limit and validation refusals are told apart', () => {
	assert.match(describeFailure(403, { blocked_by_access: true }).message, /no access/);
	assert.match(describeFailure(401, {}).message, /API key/);
	assert.match(describeFailure(422, { code: 'webhooks_limit', limit: 20 }).message, /20 webhooks/);
	assert.equal(describeFailure(422, { errors: { date: ['Bad date'] } }).description, 'Bad date');
	assert.match(describeFailure(400, { code: 'quiz_not_found' }).message, /not found/);
});

test('answers are turned into text', () => {
	assert.equal(formatResult(5), 5);
	assert.equal(formatResult(null), null);
	assert.equal(formatResult([]), null);
	assert.equal(formatResult([{ label: 'A', score: 1 }, { label: 'B' }]), 'A, B');
	assert.equal(formatResult([{ url: 'https://x/y.pdf', name: 'y.pdf' }]), 'https://x/y.pdf');
	assert.equal(formatResult({ value: 3, followUpAnswer: 'Slow' }), '3 — Slow');
	assert.equal(formatResult({ value: 9, followUpAnswer: null }), 9);
	assert.equal(
		formatResult([
			{
				rows: [
					{
						label: 'Speed',
						columns: [
							{ label: 'Yes', choice: { checked: true, label: null } },
							{ label: 'No', choice: { checked: false, label: null } },
						],
					},
				],
			},
		]),
		'Speed: Yes',
	);
});

test('answers stored as objects are turned into text too', () => {
	assert.equal(formatResult({ value: 3 }), 3);
	assert.equal(formatResult({ mode: 'text', text: 'Typed', answer_id: 1 }), 'Typed');
	assert.equal(
		formatResult({ mode: 'media', transcript: { status: 'ready', text: 'Said' } }),
		'Said',
	);
	assert.equal(formatResult({ mode: 'media', transcript: { status: 'queued' } }), null);
	assert.equal(
		formatResult({ value: ['a1'], selectedAreas: [{ id: 'a1', label: 'Header', x: 1 }] }),
		'Header',
	);
});

test('a numbered title does not overwrite a question with the same title', () => {
	const { responses } = simplifyResponse(
		{
			answers: [
				{ type: 'input', title: 'Name', result: 'a' },
				{ type: 'input', title: 'Name 2', result: 'b' },
				{ type: 'input', title: 'Name', result: 'c' },
				{ type: 'input', title: null, result: 'd' },
			],
		},
		'7',
	);

	assert.deepEqual(responses, { Name: 'a', 'Name 2': 'b', 'Name 3': 'c', '#4': 'd' });
});

test('a simplified response has no IP, country or browser and keeps repeated titles', () => {
	const simple = simplifyResponse(
		{
			id: 1,
			is_complete: true,
			answers: [
				{ type: 'input', title: 'Name', result: 'Ann' },
				{ type: 'input', title: 'Name', result: 'Bob' },
				{ type: 'userInfo', title: 'Info', result: { ip: '1.2.3.4', country: 'US' } },
			],
		},
		'7',
	);

	assert.deepEqual(simple.responses, { Name: 'Ann', 'Name 2': 'Bob' });
	assert.equal(simple.survey_id, 7);
	assert.ok(!JSON.stringify(simple).includes('1.2.3.4'));
});

test('a rating comes as text, as in the trigger, and an empty one stays null', () => {
	const { responses } = simplifyResponse(
		{
			id: 1,
			answers: [
				{ type: 'rating', title: 'Rate us', result: 4 },
				{ type: 'rating', title: 'Zero', result: { value: 0 } },
				{ type: 'rating', title: 'Skipped', result: null },
			],
		},
		'7',
	);

	assert.deepEqual(responses, { 'Rate us': '4', Zero: '0', Skipped: null });
});
