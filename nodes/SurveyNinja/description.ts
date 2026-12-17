import type { INodeProperties } from 'n8n-workflow';

import { surveyLocator } from '../shared/surveys';

const sortOrder: INodeProperties = {
	displayName: 'Sort Order',
	name: 'order',
	type: 'options',
	options: [
		{ name: 'Ascending', value: 'asc' },
		{ name: 'Descending', value: 'desc' },
	],
	default: 'desc',
};

export const properties: INodeProperties[] = [
	{
		displayName: 'Resource',
		name: 'resource',
		type: 'options',
		noDataExpression: true,
		options: [
			{ name: 'Response', value: 'response' },
			{ name: 'Survey', value: 'survey' },
		],
		default: 'response',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['survey'] } },
		options: [
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many surveys',
				description: 'Retrieve a list of surveys',
			},
		],
		default: 'getAll',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['response'] } },
		options: [
			{
				name: 'Get',
				value: 'get',
				action: 'Get a response',
				description: 'Retrieve one response by its ID',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many responses',
				description: 'Retrieve a list of responses to a survey',
			},
		],
		default: 'getAll',
	},
	{ ...surveyLocator, displayOptions: { show: { resource: ['response'] } } },
	{
		displayName: 'Response ID',
		name: 'responseId',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. 8867771',
		description: "The ID of the response: 'answer_id' in the trigger output or 'ID' in Get Many",
		displayOptions: { show: { resource: ['response'], operation: ['get'] } },
	},
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		description: 'Whether to return all results or only up to a given limit',
		displayOptions: { show: { operation: ['getAll'] } },
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1 },
		default: 50,
		description: 'Max number of results to return',
		displayOptions: { show: { operation: ['getAll'], returnAll: [false] } },
	},
	{
		displayName: 'Simplify',
		name: 'simple',
		type: 'boolean',
		default: true,
		description: 'Whether to return a simplified version of the response instead of the raw data',
		displayOptions: { show: { resource: ['response'] } },
	},
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: { resource: ['response'], operation: ['getAll'] } },
		options: [
			{
				displayName: 'Date',
				name: 'date',
				type: 'string',
				default: '',
				placeholder: 'e.g. 2026-12-31',
				description:
					'Only responses received on this day, as YYYY-MM-DD in the time zone of the survey owner',
			},
			{
				displayName: 'Status',
				name: 'is_complete',
				type: 'options',
				options: [
					{ name: 'Completed', value: 'true' },
					{ name: 'Not Completed', value: 'false' },
				],
				default: 'true',
				description: 'Whether the respondent finished the survey',
			},
		],
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add option',
		default: {},
		displayOptions: { show: { resource: ['response'], operation: ['getAll'] } },
		options: [
			{
				displayName: 'Sort By',
				name: 'sort',
				type: 'options',
				options: [
					{ name: 'Duration', value: 'duration' },
					{ name: 'Score', value: 'score' },
					{ name: 'Started At', value: 'date_start' },
					{ name: 'Submitted At', value: 'date_end' },
				],
				default: 'date_end',
			},
			sortOrder,
		],
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add option',
		default: {},
		displayOptions: { show: { resource: ['survey'], operation: ['getAll'] } },
		options: [
			{
				displayName: 'Sort By',
				name: 'sort',
				type: 'options',
				options: [
					{ name: 'Created At', value: 'created_at' },
					{ name: 'ID', value: 'id' },
					{ name: 'Last Response At', value: 'last_answer_at' },
					{ name: 'Name', value: 'name' },
					{ name: 'Updated At', value: 'updated_at' },
				],
				default: 'id',
			},
			sortOrder,
			{
				displayName: 'Workspace Name or ID',
				name: 'workspace_id',
				type: 'options',
				typeOptions: { loadOptionsMethod: 'getWorkspaces' },
				default: '',
				description:
					'The workspace to list surveys from, your own one by default. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
			},
		],
	},
];
