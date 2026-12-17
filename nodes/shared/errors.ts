import type { IDataObject } from 'n8n-workflow';

export const PRICING_URL = 'https://surveyninja.io/pricing?utm_source=n8n';

export interface Failure {
	message: string;
	description: string;
}

/** Turns an API refusal into what happened and what to do about it. */
export function describeFailure(
	statusCode: number,
	body: IDataObject = {},
	webhook = false,
): Failure {
	const code = typeof body.code === 'string' ? body.code : '';

	if (statusCode === 401) {
		return {
			message: 'SurveyNinja did not accept the API key',
			description:
				'Create a new key in SurveyNinja under Settings → API / MCP and update the credential.',
		};
	}

	if (body.blocked_by_tariff === true || code === 'blocked_by_tariff') {
		return webhook
			? {
					message: 'Webhooks are available starting with the Basic plan',
					// n8n shows only the description when a workflow cannot be activated.
					description: `New responses reach n8n through a webhook. Webhooks are available starting with the Basic plan and during the trial. Upgrade the plan: ${PRICING_URL}`,
				}
			: {
					message: 'The plan of this account does not include this feature',
					description: `Compare the plans: ${PRICING_URL}`,
				};
	}

	if (statusCode === 403) {
		return {
			message: 'The API key has no access to this survey or action',
			description:
				"Ask the workspace owner for access, or check the 'Survey' parameter. The trigger also needs the integrations permission.",
		};
	}

	if (code === 'quiz_not_found' || statusCode === 404) {
		return {
			message: 'The survey was not found',
			description: "Check the 'Survey' parameter: the survey may have been deleted.",
		};
	}

	if (code === 'webhooks_limit') {
		return {
			message: `The survey already has ${body.limit ?? 20} webhooks, which is the maximum`,
			description:
				'Delete a webhook you no longer need in the integrations of the survey, then activate the workflow again.',
		};
	}

	if (statusCode === 422) {
		const errors = Object.values((body.errors as IDataObject) ?? {}).flat();

		return {
			message: 'SurveyNinja did not accept the request parameters',
			description: String(errors[0] ?? body.message ?? 'Check the values of the node parameters.'),
		};
	}

	if (statusCode === 429) {
		return {
			message: 'Too many requests to SurveyNinja',
			description: `Wait ${body.retry_after ?? 60} seconds and run the workflow again.`,
		};
	}

	if (statusCode >= 500) {
		return {
			message: 'SurveyNinja is temporarily unavailable',
			description: 'Try again in a few minutes.',
		};
	}

	return {
		message: 'SurveyNinja could not complete the request',
		description: String(body.message ?? code),
	};
}
