import { randomBytes, timingSafeEqual } from 'crypto';
import type {
	IDataObject,
	IHookFunctions,
	INodeType,
	INodeTypeDescription,
	IWebhookFunctions,
	IWebhookResponseData,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import { requireSurveyId, searchSurveys, surveyLocator } from '../shared/surveys';
import { surveyNinjaApiRequest } from '../shared/transport';

const TOKEN_HEADER = 'X-SurveyNinja-Token';

export class SurveyNinjaTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'SurveyNinja Trigger',
		name: 'surveyNinjaTrigger',
		icon: {
			light: 'file:../../icons/surveyninja.svg',
			dark: 'file:../../icons/surveyninja.dark.svg',
		},
		group: ['trigger'],
		version: 1,
		subtitle: 'New response',
		description: 'Starts the workflow when a survey receives a completed response',
		defaults: { name: 'SurveyNinja Trigger' },
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'surveyNinjaApi', required: true }],
		webhooks: [
			{ name: 'default', httpMethod: 'POST', responseMode: 'onReceived', path: 'webhook' },
		],
		properties: [
			{
				displayName:
					'New responses arrive through a webhook. Webhooks are available starting with the Basic plan and during the trial.',
				name: 'planNotice',
				type: 'notice',
				default: '',
			},
			{
				displayName: 'Event',
				name: 'event',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'New Response',
						value: 'newResponse',
						description: 'A respondent completed the survey',
					},
				],
				default: 'newResponse',
			},
			surveyLocator,
		],
	};

	methods = { listSearch: { searchSurveys } };

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const data = this.getWorkflowStaticData('node');
				const surveyId = getSurveyId(this);
				const url = this.getNodeWebhookUrl('default');
				const response = await surveyNinjaApiRequest.call(
					this,
					'GET',
					`/quiz/${surveyId}/webhooks`,
					{ webhook: true },
				);
				const webhook = ((response.items as IDataObject[]) ?? []).find((item) => item.url === url);

				// SurveyNinja switches a webhook off after repeated failed deliveries, and deliveries
				// of a webhook without our token cannot be verified: `create` replaces both.
				return (
					webhook !== undefined &&
					webhook.is_active === true &&
					webhook.format === 'full' &&
					webhook.id === data.webhookId &&
					Boolean(data.token)
				);
			},

			async create(this: IHookFunctions): Promise<boolean> {
				const data = this.getWorkflowStaticData('node');
				const surveyId = getSurveyId(this);
				const token = randomBytes(24).toString('hex');
				const subscribe = async (allowCodes: string[] = []) =>
					await surveyNinjaApiRequest.call(this, 'POST', `/quiz/${surveyId}/webhooks`, {
						webhook: true,
						allowCodes,
						body: {
							title: `n8n: ${this.getWorkflow().name ?? 'workflow'}`.slice(0, 255),
							url: this.getNodeWebhookUrl('default'),
							method: 'post',
							format: 'full',
							is_active: true,
							headers: [{ name: TOKEN_HEADER, value: token }],
						},
					});

				let response = await subscribe(['webhook_exists']);

				if (response.code === 'webhook_exists') {
					await surveyNinjaApiRequest.call(
						this,
						'DELETE',
						`/quiz/${surveyId}/webhooks/${response.webhook_id}`,
					);
					response = await subscribe();
				}

				if (!response.webhook_id) {
					throw new NodeOperationError(this.getNode(), 'SurveyNinja did not confirm the webhook', {
						description: 'Activate the workflow again in a minute.',
					});
				}

				data.webhookId = response.webhook_id;
				data.surveyId = surveyId;
				data.token = token;

				return true;
			},

			async delete(this: IHookFunctions): Promise<boolean> {
				const data = this.getWorkflowStaticData('node');

				if (data.webhookId) {
					try {
						await surveyNinjaApiRequest.call(
							this,
							'DELETE',
							`/quiz/${data.surveyId}/webhooks/${data.webhookId}`,
							{ allowCodes: ['quiz_not_found'] },
						);
					} catch (error) {
						this.logger.warn(
							`SurveyNinja webhook ${data.webhookId} was not removed: ${(error as Error).message}`,
						);
						return false;
					}
				}

				delete data.webhookId;
				delete data.surveyId;
				delete data.token;

				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const { token } = this.getWorkflowStaticData('node');

		if (!isSameToken(token, this.getHeaderData()[TOKEN_HEADER.toLowerCase()])) {
			this.getResponseObject().status(401).json({ message: 'Unknown sender' });
			return { noWebhookResponse: true };
		}

		const body = { ...this.getBodyData() };
		// The number of the delivery log entry is of no use in a workflow.
		delete body.log_id;

		return { workflowData: [this.helpers.returnJsonArray(body)] };
	}
}

function isSameToken(expected: unknown, received: unknown): boolean {
	if (typeof expected !== 'string' || !expected || typeof received !== 'string') return false;

	const left = Buffer.from(expected);
	const right = Buffer.from(received);

	return left.length === right.length && timingSafeEqual(left, right);
}

function getSurveyId(context: IHookFunctions): string {
	return requireSurveyId(
		context,
		context.getNodeParameter('survey', undefined, { extractValue: true }),
	);
}
