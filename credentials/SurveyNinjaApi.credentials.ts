import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class SurveyNinjaApi implements ICredentialType {
	name = 'surveyNinjaApi';

	displayName = 'SurveyNinja API';

	icon: Icon = {
		light: 'file:../icons/surveyninja.svg',
		dark: 'file:../icons/surveyninja.dark.svg',
	};

	documentationUrl = 'https://github.com/SurveyNinjaio/n8n-nodes-surveyninja#credentials';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description:
				'Create a key in SurveyNinja under <a href="https://app.surveyninja.io/account/api" target="_blank">Settings → API / MCP</a>. The key is shown only once.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://api.surveyninja.io/api/v3/service',
			url: '/user',
			method: 'GET',
			headers: { Accept: 'application/json' },
		},
	};
}
