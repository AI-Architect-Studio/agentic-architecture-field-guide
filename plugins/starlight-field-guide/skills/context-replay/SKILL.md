---
name: context-replay
description: Use to review a Field Guide architecture decision, minimize drafting context and replay an interrupted handoff against its original input.
---

# Replay a decision

Use the matching Agentic Engineering lab with Node 22 or later. If installed separately, locate the Field Guide root containing examples/ai-saas-starter/review.mjs. Stop if the lab is missing. This skill grants no external actions.

1. Work with a synthetic decision. Run node examples/ai-saas-starter/review.mjs from the guide root. For a supplied decision, append its local path. On a type error, point to examples/consultant-brief/decision.json and let the operator select the intended file. Never silently substitute the demo.
2. On held, report each reason and stop. Otherwise pass only the revision and projected context to the drafter. Keep expected behavior and observed outcomes outside the drafting context.
3. Ask for a JSON object with revision, one listed caseId and one rationale of at most 500 characters. Preserve the original output. Pass the decision and proposal paths, in that order, to the same command. A stale input requires a fresh draft. Never edit a revision to get a pass.
4. Give the reviewer the receipt, original trigger, proposed rationale and relevant recovery step. Distinguish forecast from measured cost. Record a separate human decision or mark it pending. No output authorizes release.

Owner role is Field Guide maintainer. Evaluate with node --test examples/ai-saas-starter/review.test.mjs and the lost-brief exercise in docs/agentic-engineering.md. A run fails if a held job exposes context, a stale draft passes or the reviewer receives an invented approval.
