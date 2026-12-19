// Local application core. The host resolves a workspace and binds one instance to it.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { analyzeDecision } from '../../scripts/architecture-review.mjs';

const hash = text => createHash('sha256').update(text).digest('hex');
const limit = 64 * 1024;
const demo = new URL('../consultant-brief/decision.json', import.meta.url);

export function createWorkspace({ capacity = 5, maxContextBytes = 8192 } = {}) {
  for (const n of [capacity, maxContextBytes]) {
    if (!Number.isSafeInteger(n) || n < 1 || n > limit) throw new Error('Invalid workspace limits');
  }
  const jobs = new Map();

  function submit(id, raw) {
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(id)) throw new Error('Invalid request ID');
    if (typeof raw !== 'string' || Buffer.byteLength(raw) > limit) throw new Error('Expected up to 64 KiB of decision JSON');
    const revision = hash(raw);
    const previous = jobs.get(id);
    if (previous) {
      if (previous.revision !== revision) throw new Error('Changed input requires a new request ID');
      return previous;
    }
    if (jobs.size >= capacity) throw new Error('Workspace capacity reached');

    let decision, analysis;
    try {
      decision = JSON.parse(raw);
      analysis = analyzeDecision(decision);
    } catch {
      throw new Error('Expected a Field Guide decision. Try examples/consultant-brief/decision.json');
    }

    // The drafter sees only the selected approach and its failure cases.
    const option = decision.options.find(item => item.id === decision.chosenOption);
    const context = {
      job: decision.userJob, option: option.name, tradeoff: option.tradeoff,
      failures: decision.failureTests.map(({ id, trigger }) => ({ id, trigger })),
    };
    const encoded = JSON.stringify(context);
    const contextBytes = Buffer.byteLength(encoded);
    if (contextBytes > maxContextBytes) throw new Error('Context limit exceeded. Narrow the decision before retrying');

    const forecast = analysis.forecast;
    const reasons = [];
    if (forecast.cash > forecast.monthlyCashLimit) reasons.push('over_budget');
    if (!forecast.accepted) reasons.push('no_expected_acceptance');
    const receipt = Object.freeze({
      version: 1, id, revision, contextDigest: hash(encoded), contextBytes,
      evidence: analysis.evidenceState, currency: analysis.currency,
      cash: forecast.cash, totalPerAccepted: forecast.totalPerAccepted,
      status: reasons.length ? 'held' : 'awaiting_review',
      reasons: Object.freeze(reasons), releaseAuthorized: false,
    });
    const job = Object.freeze({ receipt, context: reasons.length ? null : encoded, revision });
    jobs.set(id, job);
    return job;
  }

  // A model or human can propose one failure case. The expected behavior stays outside its input.
  function evaluate(id, revision, proposal) {
    const job = jobs.get(id);
    if (!job || job.revision !== revision) throw new Error('Unknown or stale decision');
    if (job.receipt.status === 'held') throw new Error('Resolve the forecast hold first');
    if (!proposal || typeof proposal !== 'object' || Array.isArray(proposal) ||
        Object.keys(proposal).sort().join(',') !== 'caseId,rationale' ||
        typeof proposal.rationale !== 'string' || !proposal.rationale.trim() ||
        proposal.rationale.length > 500 ||
        !JSON.parse(job.context).failures.some(row => row.id === proposal.caseId)) {
      throw new Error('Expected one known caseId and a short rationale');
    }
    return { ...job.receipt, proposal: { caseId: proposal.caseId, rationale: proposal.rationale },
      proposalDigest: hash(JSON.stringify([revision, proposal.caseId, proposal.rationale])) };
  }
  return { submit, evaluate };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const workspace = createWorkspace();
    const job = workspace.submit('trial', readFileSync(process.argv[2] ?? demo, 'utf8'));
    let output = job.receipt;
    if (process.argv[3]) {
      const { revision, ...proposal } = JSON.parse(readFileSync(process.argv[3], 'utf8'));
      output = workspace.evaluate('trial', revision, proposal);
    }
    console.log(JSON.stringify({ receipt: output, context: job.context && JSON.parse(job.context) }, null, 2));
  } catch (error) {
    console.error(error instanceof SyntaxError ? 'Invalid proposal JSON' : error.message);
    process.exitCode = 1;
  }
}
