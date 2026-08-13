# Mini DSH Source Evidence Index

The complete Chinese source whitepaper is
[`deepseek-harness-whitepaper.zh-CN.md`](deepseek-harness-whitepaper.zh-CN.md).
This file is the compact audit policy and contract index used by course tooling;
it is not intended to replace the narrative whitepaper.

## Scope

This whitepaper explains the evidence boundary for the 12-chapter Mini DSH
course. It does not claim that Mini DSH reimplements all official packages or
that a teaching contract is API-compatible with future DeepSeek Harness
releases.

The official baseline is DeepSeek Harness `0.1.0-rc.5`, commit
`47f943859bef60e4160492346772ded9b24f765a`. The comparison benchmark is
`shareAI-lab/learn-claude-code` at commit
`eb4307f4e495d2ed22699e1e5682eb55f8076ade`. Cordis design claims refer to
the paper _A Programming Paradigm for Spatiotemporal Composability_.

## Evidence tiers

| Tier | Meaning                                 | Allowed use                                             |
| ---- | --------------------------------------- | ------------------------------------------------------- |
| A    | File at a locked official source commit | State behavior or architecture at that snapshot         |
| B    | Current official documentation          | Describe a current surface with a retrieval date        |
| C    | Official paper or preprint              | Explain a design claim, not prove current code behavior |
| D    | Author or community explanation         | Supply context while labeling the speaker and date      |
| E    | Course inference                        | Teach a mental model with an explicit boundary          |

Every technical chapter stores its official sources under
`officialEvidence.evidence`, and every interview card carries its own evidence
array. `npm run content:check` rejects missing evidence, incomplete interview
cards, missing lesson artifacts, non-contiguous chapter IDs, or a chapter count
other than 12.

## Contract map

| Course mechanism                        | Mini DSH implementation                         | Locked official evidence surface                                                                               |
| --------------------------------------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Agent loop and stop reasons             | `packages/mini-dsh/src/agent.ts`                | `packages/core/agent-loop/README.md`                                                                           |
| Tool registry and adapter boundary      | `tools.ts`, `fake-adapter.ts`                   | `packages/core/tools/README.md`; `packages/llm/llm-deepseek/README.md`                                         |
| Plugin lifecycle and reversible effects | `context.ts`                                    | `docs/cordis-primer.md`; `docs/cordis-tutorial/02-lifecycle-and-effects.md`                                    |
| Turn, step, event interception          | `agent.ts`, `context.ts`                        | `docs/architecture.md#turn-flow`; `docs/cordis-api/events.md`                                                  |
| Append-only session and reconstruction  | `session.ts`                                    | `packages/core/session/README.md`                                                                              |
| Steering, resume, and fork              | `inbox.ts`, `session.ts`                        | `docs/subsystems/core.md`; `packages/core/session/README.md`                                                   |
| Context compaction                      | `compaction.ts`                                 | `packages/compaction/compaction/README.md`; basic/pruner package READMEs                                       |
| Tool policy, concurrency, cancellation  | `tools.ts`, `agent.ts`                          | `packages/core/tools/README.md`; `docs/tool-execution-pipeline.md`                                             |
| Permission and sandbox                  | `policy.ts`                                     | user-approval, sandbox, sandbox-policy, and sandbox-local package READMEs                                      |
| Goal, jobs, subagents, workflows        | `control.ts`, `subagents.ts`, `workflow.ts`     | the four independently owned package-family READMEs                                                            |
| Web, headless, SDK, official plugin     | `apps/workbench`, `lessons/s12-official-plugin` | `apps/cli/README.md`; `packages/bundle/headless/README.md`; `packages/sdk/client/README.md`; Cordis plugin API |

## Engineering conclusions

1. Cordis is valuable to the course because it gives extensions explicit
   ownership and reversible lifecycles. The transferable lesson is the
   Scope/Effect contract, not a promise to clone every official plugin.
2. Append-only session events separate durable facts from model context.
   Reconstruction, resume, fork, and compaction are different projections or
   branch operations; none implies rollback of external side effects.
3. Permission and sandbox answer different questions. Permission authorizes an
   action; sandbox constrains what an authorized executor can reach. A promised
   sandbox must fail closed when unavailable.
4. Web, headless, and SDK are surfaces over runtime semantics. Workbench runs
   the pinned official package rather than reproducing those semantics in the
   course site.

## Interview system

Each chapter asks one mechanism-level question and includes a short answer,
expanded answer, strong/partial/weak rubric, common mistakes, follow-ups, and
evidence. The web interview view stores the learner's draft and self-score
locally. A strong answer should name ownership, event order, failure boundary,
and the evidence tier; naming components alone is insufficient.

## Deferred work

The 30-chapter expansion, a native desktop shell, a clone of the official
package graph, and a full coding-agent product are intentionally outside V1.
They should be reconsidered only after real completion and retention data from
the 12-chapter course.
