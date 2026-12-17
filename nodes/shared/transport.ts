import type {
	IDataObject,
	IExecuteFunctions,
	IHookFunctions,
	IHttpRequestMethods,
	ILoadOptionsFunctions,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';

import { describeFailure } from './errors';

export const BASE_URL = 'https://api.surveyninja.io/api/v3/service';

export const PAGE_SIZE = 100;

export type ApiContext = IExecuteFunctions | IHookFunctions | ILoadOptionsFunctions;

export interface RequestOptions {
	qs?: IDataObject;
	body?: IDataObject;
	itemIndex?: number;
	/** The request sets up a webhook: a plan refusal then means webhooks, not the API. */
	webhook?: boolean;
	/** Error codes the caller handles itself: the response body is returned as is. */
	allowCodes?: string[];
}

export async function surveyNinjaApiRequest(
	this: ApiContext,
	method: IHttpRequestMethods,
	path: string,
	options: RequestOptions = {},
): Promise<IDataObject> {
	const response = (await this.helpers.httpRequestWithAuthentication.call(this, 'surveyNinjaApi', {
		method,
		url: `${BASE_URL}${path}`,
		qs: options.qs,
		body: options.body,
		json: true,
		headers: { Accept: 'application/json' },
		arrayFormat: 'brackets',
		returnFullResponse: true,
		ignoreHttpStatusErrors: true,
	})) as { statusCode: number; body: unknown };

	const { statusCode, body } = response;

	if (statusCode >= 200 && statusCode < 300) {
		return body as IDataObject;
	}

	const details = (body !== null && typeof body === 'object' ? body : {}) as IDataObject;

	if (options.allowCodes?.includes(String(details.code))) {
		return body as IDataObject;
	}

	const { message, description } = describeFailure(statusCode, details, options.webhook);

	throw new NodeApiError(this.getNode(), details as JsonObject, {
		message,
		description,
		httpCode: String(statusCode),
		itemIndex: options.itemIndex,
	});
}
