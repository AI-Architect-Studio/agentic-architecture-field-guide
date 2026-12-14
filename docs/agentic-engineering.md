# Agentic Engineering · The lost brief

Living field note 01 · Lab 0.1.0 · Codex · 14 December 2026 · MIT · Awaiting independent replay

A consultant has drafted a proposal. The session closes. A colleague reopens it after the client changes the budget. Which decisions are still safe to reuse?

Start with the exact input. A polished answer to yesterday's brief can survive a handoff without anyone noticing. Here the input digest changes when a single byte changes. The worker can propose one failure case. The application owns the budget decision. Only a separate reviewer can say whether the proposal makes sense.

## Run the incident

From the repository or extracted kit root, use Node.js 22 or later. No package installation, network, account or model key is needed.

```sh
node examples/ai-saas-starter/review.mjs examples/ai-saas-starter/cases.json
node examples/ai-saas-starter/review.mjs
node --test examples/ai-saas-starter/review.test.mjs
```

The first command must exit 1 and point to the [decision file](../examples/consultant-brief/decision.json). It received the evaluator's cases by mistake. The second runs the correct decision. Expect `FORECAST_ONLY`, `awaiting_review` and `releaseAuthorized: false`. Treat a held result as a business outcome even though the command completed normally.

Save the following as `proposal.json` outside the kit. Replace the revision with the full value from the first successful receipt. Give the worker only the context object and that revision. Keep the forecast, recovery instructions and expected answers with the reviewer.

```json
{
  "revision": "replace-with-the-receipt-revision",
  "caseId": "lost-state",
  "rationale": "The next editor must reopen the original source list before relying on any price in the draft."
}
```

```sh
node examples/ai-saas-starter/review.mjs examples/consultant-brief/decision.json ../proposal.json
```

Adjust the last path to the saved file. Record the proposal digest. Copy the decision outside the kit, change monthlyCashLimit to 23.99 and rerun with the copy and the old proposal. Expect a stale decision error. Run just the copied decision to see the budget hold and a null context. Restore the original input to recover. Never relabel an old response with a fresh digest. A reviewer should open the input, check the selected failure against the original trigger and explain whether the rationale would change their decision.

## Why the cheap draft is expensive

The supplied assumptions give 100 attempts at EUR 0.04 each plus EUR 20 fixed cost. At 75 expected acceptances, the cash forecast is EUR 0.32 per acceptance. Six minutes of human work per attempt at EUR 60 per hour adds EUR 600. The total reaches EUR 8.32 per acceptance. Cutting model cost in half saves EUR 2 per month. Removing one minute of review per attempt saves EUR 100 at the same acceptance rate. Measure rework before changing the model. These are illustrative inputs.

## Three implementation choices

| Decision | Working pattern | When to change it |
| --- | --- | --- |
| Context | Project the job, selected option, tradeoff and failure triggers. Reject oversized UTF-8 input instead of silently cutting a case. | Split the job when the context exceeds 8,192 bytes. Re-evaluate the boundaries before increasing the allowance. |
| Orchestration | The application validates the decision, computes cost and passes a bounded packet to one drafter. A deterministic checker validates the proposal shape. The reviewer owns meaning. | Parallelize only independent cases. Preserve each attempt and include discarded attempts in cost. |
| Recovery | One in-memory workspace owns a finite map of request IDs. A byte-identical retry reuses a slot. Changed input requires a new ID. | Before hosting, persist the request and its receipt atomically per authenticated workspace. Rehearse a restart between reservation and completion. |

The [application core](../examples/ai-saas-starter/review.mjs) accepts a host-created workspace. Its capacity counts distinct valid requests, including holds. It resets on restart. A digest identifies bytes and makes no claim about who supplied them. Projecting fields reduces disclosure but cannot sanitize free text. Use synthetic material here. The example has no hosted identity, durable quota, billing, live inference, background runner or external writes.

For a second project, run the [support reference](../examples/support-agent-reference/README.md) and score its outcomes using the [release evidence checker](../scripts/release-evidence.mjs). Keep its evidence separate from this forecast.

## Compare harnesses without confusing a CLI with a result

Run `python examples/ai-saas-starter/harness-probe.py` with Python 3.10+ and trusted local installations. It calls version and help serially in a temporary directory, with 12 seconds per command. Missing commands are reported. The Windows probe on 14 December 2026 found these output options in the installed help.

| CLI | Version | Help inspected | Advertised option |
| --- | --- | --- | --- |
| Codex | 0.177.3 | exec --help | --json |
| Claude Code | 2.1.346 | --help | --output-format |
| OpenCode | 2.5.0 | run --help | --format |
| Gemini | 0.60.0 | --help | --output-format |
| Grok | 1.0.106 | --help | --output-format |

A matching help flag proves discovery only. For an authorized model trial, freeze the inputs, use the same available model and reasoning settings or label the comparisons confounded. Allow one attempt per harness, one minute, zero tools and no external side effects. Ask each for the three proposal fields above. Save the original output before parsing. Count timeouts and malformed JSON as failures. Score revision match and case membership mechanically, then have a blind reviewer judge the rationale and run the changed-budget recovery. Record model, cost, latency, failures and reviewer time separately. No model performance ranking follows from the discovery run.

## Engineering sources and update rule

Reviewed 14 December 2026. [LangGraph](https://github.com/langchain-ai/langgraph) offers a useful model for pausing work for human inspection. This small exercise can stop at an editable file. [Promptfoo](https://github.com/promptfoo/promptfoo) separates evaluation cases from individual provider runs. The local equivalent is a [fixture table](../examples/ai-saas-starter/cases.json) and Node assertions. The [Agent Skills examples](https://github.com/anthropics/skills) informed the portable task instructions. No external framework is required. Recheck the command matrix when a CLI changes. Preserve earlier observations alongside their revisions and rerun the incident after changes to the decision schema.
