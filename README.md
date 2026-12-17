# n8n-nodes-surveyninja

This is an n8n community node for [SurveyNinja](https://surveyninja.io/?utm_source=n8n), an online survey, form and quiz builder. Start a workflow when someone completes a survey, list your surveys and read their responses.

[n8n](https://n8n.io/) is a workflow automation platform.

[Installation](#installation) · [Credentials](#credentials) · [Operations](#operations) · [Example workflow](#example-workflow) · [Plans](#plans) · [Resources](#resources)

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n community nodes documentation. The package name is `n8n-nodes-surveyninja`.

## Credentials

The node signs in with a SurveyNinja API key:

1. Sign in to SurveyNinja. [Create a free account](https://app.surveyninja.io/#signup) if you don't have one.
2. Open **Settings → [API / MCP](https://app.surveyninja.io/account/api)**.
3. Click **Create API key** and copy the key. It is shown only once.
4. In n8n, create a **SurveyNinja API** credential and paste the key.

The key acts on your behalf with your permissions. Delete it on the same page to cut access off.

## Operations

### SurveyNinja Trigger

**New Response** starts the workflow when a respondent completes the selected survey. The node adds a webhook to the survey when the workflow is activated and removes it when the workflow is deactivated. Questions you add to the survey later arrive without any changes in n8n.

```json
{
	"survey_id": 18547,
	"survey_name": "Customer feedback",
	"survey_link": "https://example.com/abc12xyz",
	"answer_id": 8867771,
	"is_complete": true,
	"submitted_at": "2026-12-17T10:00:00Z",
	"responses": {
		"Your name": "Ann",
		"How did we do?": "5"
	},
	"all_responses": "### Your name\nAnn\n\n\n### How did we do?\n5",
	"extra_params": { "utm_source": "newsletter" },
	"promo_code": null,
	"order_number": null
}
```

`extra_params` holds the hidden variables set up in the survey, with names in lower case. The IP address, country and browser of the respondent are not sent.

### SurveyNinja

| Resource | Operation | What it does                                                |
| -------- | --------- | ----------------------------------------------------------- |
| Survey   | Get Many  | Lists the surveys of a workspace                            |
| Response | Get       | Reads one response by its ID                                |
| Response | Get Many  | Reads the responses to a survey, filtered by status or date |

With **Simplify** on, answers come as text under the question titles. Turn it off to get the raw data of the API, including scores and the technical data of the respondent. In this node, dates are in the time zone of the survey owner, without an offset (the trigger sends UTC), and `extra_params` holds every parameter the survey link was opened with.

Pair comparisons, click tests, highlighted areas, 3D matrices, semantic differentials and allocation sliders have no text form here and come as JSON with internal IDs; the trigger sends them as text. An audio or video answer comes as its transcript, or empty until the transcript is ready.

## Example workflow

Send every new response to Slack:

1. Add **SurveyNinja Trigger**, choose the credential and the survey.
2. Add **Slack → Send a message** and use `{{ $json.all_responses }}` as the text.
3. Activate the workflow and complete the survey.

## Plans

Listing surveys and reading responses work on every SurveyNinja plan, Free included. The trigger uses webhooks, which are available starting with the Basic plan and during the trial: [compare the plans](https://surveyninja.io/pricing?utm_source=n8n).

n8n must be reachable from the internet to receive responses. If you run it on your own computer, set up a tunnel and the `WEBHOOK_URL` variable.

## Resources

- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
- [SurveyNinja](https://surveyninja.io/?utm_source=n8n)

## License

[MIT](LICENSE.md)
