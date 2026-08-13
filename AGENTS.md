# Learn DeepSeek Harness

## Long-running task continuity

- Treat `HANDOFF.md` as the durable recovery state for this repository.
- Update it after major milestones, before context compaction, and before ending an incomplete long-running task.
- Keep it factual and concise: current branch/status, completed work, validated commands, open risks, and the next concrete step.
- Never put API keys, tokens, credentials, or other secrets in the handoff file.
- Do not rely on conversation history as the only record of project state.
