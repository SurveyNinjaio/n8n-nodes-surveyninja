import type {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import { simplifyResponse } from '../shared/responses';
import { getWorkspaces, requireSurveyId, searchSurveys } from '../shared/surveys';
import { PAGE_SIZE, surveyNinjaApiRequest } from '../shared/transport';
import { properties } from './description';

export class SurveyNinja implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'SurveyNinja',
		name: 'surveyNinja',
		icon: {
			light: 'file:../../icons/surveyninja.svg',
			dark: 'file:../../icons/surveyninja.dark.svg',
		},
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'List surveys and read responses in SurveyNinja',
		defaults: { name: 'SurveyNinja' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'surveyNinjaApi', required: true }],
		properties,
	};

	methods = {
		listSearch: { searchSurveys },
		loadOptions: { getWorkspaces },
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const output: INodeExecutionData[] = [];

		for (let itemIndex = 0; itemIndex < items.length; itemIndex++) {
			try {
				const rows =
					this.getNodeParameter('resource', itemIndex) === 'survey'
						? await getSurveys.call(this, itemIndex)
						: await getResponses.call(this, itemIndex);

				output.push(...rows.map((json) => ({ json, pairedItem: { item: itemIndex } })));
			} catch (error) {
				if (!this.continueOnFail()) {
					throw new NodeOperationError(this.getNode(), error as Error, { itemIndex });
				}

				output.push({
					json: { error: (error as Error).message },
					pairedItem: { item: itemIndex },
				});
			}
		}

		return [output];
	}
}

async function getSurveys(this: IExecuteFunctions, itemIndex: number): Promise<IDataObject[]> {
	const qs: IDataObject = { ...(this.getNodeParameter('options', itemIndex, {}) as IDataObject) };

	if (!qs.workspace_id) delete qs.workspace_id;
	if (!this.getNodeParameter('returnAll', itemIndex)) {
		qs.limit = this.getNodeParameter('limit', itemIndex);
	}

	const surveys: unknown = await surveyNinjaApiRequest.call(this, 'GET', '/quiz', {
		qs,
		itemIndex,
	});

	return surveys as IDataObject[];
}

async function getResponses(this: IExecuteFunctions, itemIndex: number): Promise<IDataObject[]> {
	const surveyId = requireSurveyId(
		this,
		this.getNodeParameter('survey', itemIndex, '', { extractValue: true }),
		itemIndex,
	);
	const single = this.getNodeParameter('operation', itemIndex) === 'get';
	const qs: IDataObject = {};
	let max = 1;

	if (single) {
		const responseId = String(this.getNodeParameter('responseId', itemIndex)).trim();

		if (!/^\d+$/.test(responseId)) {
			throw new NodeOperationError(this.getNode(), "The 'Response ID' parameter is not an ID", {
				itemIndex,
				description: 'A response ID contains only digits.',
			});
		}

		qs.answer_ids = [responseId];
	} else {
		Object.assign(
			qs,
			this.getNodeParameter('filters', itemIndex, {}),
			this.getNodeParameter('options', itemIndex, {}),
		);
		if (!qs.date) delete qs.date;
		max = this.getNodeParameter('returnAll', itemIndex)
			? Infinity
			: (this.getNodeParameter('limit', itemIndex) as number);
	}

	// A response that arrives while pages are being read shifts the next page by one: keep IDs unique.
	const found = new Map<unknown, IDataObject>();

	for (let offset = 0; found.size < max; offset += PAGE_SIZE) {
		const page = await surveyNinjaApiRequest.call(this, 'GET', `/quiz/${surveyId}/answers`, {
			qs: { ...qs, limit: PAGE_SIZE, offset },
			itemIndex,
		});
		const answers = (page.answers as IDataObject[]) ?? [];

		for (const answer of answers) {
			if (found.size < max) found.set(answer.id, answer);
		}

		if (single || answers.length < PAGE_SIZE) break;
	}

	if (single && found.size === 0) {
		throw new NodeOperationError(this.getNode(), 'The response was not found', {
			itemIndex,
			description:
				"Check the 'Survey' and 'Response ID' parameters: the response may have been deleted or belong to another survey.",
		});
	}

	const responses = [...found.values()];

	return this.getNodeParameter('simple', itemIndex)
		? responses.map((response) => simplifyResponse(response, surveyId))
		: responses;
}
