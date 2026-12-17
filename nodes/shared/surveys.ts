import type {
	IDataObject,
	IExecuteFunctions,
	IHookFunctions,
	ILoadOptionsFunctions,
	INodeListSearchResult,
	INodeProperties,
	INodePropertyOptions,
} from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import { PAGE_SIZE, surveyNinjaApiRequest } from './transport';

export const surveyLocator: INodeProperties = {
	displayName: 'Survey',
	name: 'survey',
	type: 'resourceLocator',
	default: { mode: 'list', value: '' },
	required: true,
	description: 'The survey to work with',
	modes: [
		{
			displayName: 'From List',
			name: 'list',
			type: 'list',
			placeholder: 'Select a survey...',
			typeOptions: { searchListMethod: 'searchSurveys', searchable: true },
		},
		{
			displayName: 'By ID',
			name: 'id',
			type: 'string',
			placeholder: 'e.g. 18547',
			validation: [
				{
					type: 'regex',
					properties: { regex: '^[0-9]+$', errorMessage: 'A survey ID contains only digits' },
				},
			],
		},
	],
};

/** Checks the selected survey before it becomes a part of the request address. */
export function requireSurveyId(
	context: IExecuteFunctions | IHookFunctions,
	value: unknown,
	itemIndex?: number,
): string {
	const surveyId = String(value ?? '').trim();

	if (!/^\d+$/.test(surveyId)) {
		throw new NodeOperationError(context.getNode(), "The 'Survey' parameter has no survey ID", {
			itemIndex,
			description: 'Select a survey from the list or enter its ID, which contains only digits.',
		});
	}

	return surveyId;
}

async function getWorkspaceList(this: ILoadOptionsFunctions): Promise<IDataObject[]> {
	const workspaces: IDataObject[] = [];

	for (let page = 1; ; page++) {
		const response = await surveyNinjaApiRequest.call(this, 'GET', '/workspaces', {
			qs: { page, per_page: PAGE_SIZE },
		});
		const items = (response.workspaces as IDataObject[]) ?? [];
		workspaces.push(...items);
		if (items.length < PAGE_SIZE) return workspaces;
	}
}

export async function getWorkspaces(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
	return (await getWorkspaceList.call(this)).map((workspace) => ({
		name: String(workspace.name),
		value: workspace.id as number,
	}));
}

/** Surveys of every workspace the key can open, newest first within a workspace. */
export async function searchSurveys(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	const workspaces = await getWorkspaceList.call(this);
	const needle = filter?.trim().toLowerCase();
	const results: INodeListSearchResult['results'] = [];

	for (const workspace of workspaces) {
		const surveys: unknown = await surveyNinjaApiRequest.call(this, 'GET', '/quiz', {
			qs: { workspace_id: workspace.id },
		});

		for (const survey of surveys as IDataObject[]) {
			const name = String(survey.name || `Survey ${survey.id}`);

			if (needle && !name.toLowerCase().includes(needle) && String(survey.id) !== needle) continue;

			results.push({
				name: workspaces.length > 1 ? `${name} (${workspace.name})` : name,
				value: String(survey.id),
				url: survey.url_shared as string,
			});
		}
	}

	return { results };
}
