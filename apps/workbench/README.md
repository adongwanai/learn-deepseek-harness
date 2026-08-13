# DSH Workbench

Workbench is a course-maintained launcher around the complete official
DeepSeek Harness packages. It is not a reimplementation, does not proxy
credentials, and is pinned to release `0.1.0-rc.5` / source snapshot
`47f9438`.

The locked release is currently available from source even when its npm
package is not visible in the configured registry. Prepare it once, then run:

```bash
npm run workbench:doctor
npm run workbench:prepare
npm run workbench -- --port 3080
npm run workbench:headless -- "summarize this repository"
node apps/workbench/src/cli.mjs sdk
npm run workbench:plugin-smoke
```

Workbench bootstraps Node 24 and the upstream-declared pnpm 11.7.0 without
changing the machine's global Node installation. `prepare` downloads only the
locked commit archive into a sibling staging directory, verifies its release
version and built CLI, installs with its frozen lockfile, records the commit
marker, and then atomically promotes it into the user cache. A failed attempt
cleans staging state, so the command can be retried. Dependency installation uses the npm official registry
so a locally configured mirror cannot silently hide the locked release's
dependencies. The launch boundary uses
argument arrays and `shell: false`; forwarded values
are never interpolated into a shell command. `SIGINT` and `SIGTERM` are
forwarded to the official child. Workbench does not inspect or print provider
environment variables. Output emitted by the official process remains its own.

## Official entry contracts

- Web: `dsh web [...app args]` (the invocation directory is the workspace).
- Headless: `dsh --profile headless "task"` (there is no `headless` CLI alias
  in the locked release).
- TypeScript SDK: import `DeepSeekHarness` or `HarnessClient` from
  `@deepseek-ai/dsh-sdk-client`. The caller must explicitly name the JSON-RPC
  runtime command and its `cordis.yml`; see `src/sdk-example.mjs`.
- Graduation plugin smoke: compile `lessons/s12-official-plugin/code.ts`
  against the locked checkout's real `@deepseek-ai/cordis`, insert it through
  a temporary official profile patch, then verify load and effect cleanup.

The graduation smoke is deliberately keyless. Its temporary profile has no
bundle layers, so it mounts no LLM, Agent, or provider plugin; common model
credential variables are removed from the child environment. It validates the
official profile/patch/Loader/Cordis boundary without making a model request.

The Web profile binds to `127.0.0.1` by default. Binding to `0.0.0.0` exposes
an unauthenticated development server and is not recommended.

Native desktop packaging is deferred from V1.
