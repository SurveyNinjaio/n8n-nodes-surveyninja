import type { IDataObject } from 'n8n-workflow';

interface AnswerItem {
	type?: string;
	title?: string | null;
	result?: unknown;
}

interface MatrixColumn {
	label?: string;
	choice?: { label?: string | null; checked?: boolean };
}

/** One question's answer as text or number, the way it reads in SurveyNinja. */
export function formatResult(result: unknown): string | number | null {
	if (result === null || result === undefined) return null;
	if (typeof result === 'number' || typeof result === 'string') return result;
	if (typeof result !== 'object') return String(result);

	if (Array.isArray(result)) {
		const parts = result
			.map((item) => formatResult(item))
			.filter((part) => part !== null && part !== '');
		return parts.length ? parts.join(', ') : null;
	}

	const value = result as IDataObject;

	if (Array.isArray(value.rows)) {
		const rows = (value.rows as IDataObject[])
			.map((row) => {
				const chosen = ((row.columns as MatrixColumn[]) ?? [])
					.filter((column) => column.choice?.checked || column.choice?.label)
					.map((column) =>
						column.choice?.label ? `${column.label}: ${column.choice.label}` : column.label,
					);
				return chosen.length ? `${row.label}: ${chosen.join(', ')}` : '';
			})
			.filter(Boolean);
		return rows.length ? rows.join('; ') : null;
	}

	if ('followUpAnswer' in value) {
		return value.followUpAnswer
			? `${value.value} — ${value.followUpAnswer}`
			: formatResult(value.value);
	}

	// Audio and video answers: the text typed instead of a recording, or the transcript.
	if (value.mode === 'text') return formatResult(value.text);
	if (value.mode === 'media') {
		return formatResult((value.transcript as IDataObject | undefined)?.text);
	}

	if (Array.isArray(value.selectedAreas)) return formatResult(value.selectedAreas);

	for (const key of ['label', 'link', 'url', 'value']) {
		if (value[key] !== undefined && value[key] !== null) return formatResult(value[key]);
	}

	return JSON.stringify(value);
}

/** A response with answers keyed by question title. Technical data (IP, country, browser) is left out. */
export function simplifyResponse(response: IDataObject, surveyId: string): IDataObject {
	const responses: IDataObject = {};
	const questions = ((response.answers as AnswerItem[]) ?? []).filter(
		(item) => item.type !== 'userInfo',
	);

	// The same keys as in the trigger: repeated titles are numbered, untitled questions are "#3".
	for (const [index, item] of questions.entries()) {
		const base = (item.title ?? '').trim() || `#${index + 1}`;
		let title = base;
		for (let number = 2; Object.prototype.hasOwnProperty.call(responses, title); number++)
			title = `${base} ${number}`;

		// Ratings come as numbers here and as text in the trigger: always give text.
		const answer = formatResult(item.result);
		responses[title] = typeof answer === 'number' ? String(answer) : answer;
	}

	return {
		id: response.id,
		survey_id: Number(surveyId),
		is_complete: response.is_complete,
		started_at: response.date_start,
		submitted_at: response.date_end,
		duration_seconds: response.active_seconds ?? response.filling_time_seconds ?? null,
		responses,
		extra_params: response.extra_fields ?? {},
	};
}
