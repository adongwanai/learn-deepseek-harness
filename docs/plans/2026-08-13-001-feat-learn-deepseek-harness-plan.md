---
title: "feat: Build Learn DeepSeek Harness"
type: feat
status: active
date: 2026-08-13
---

# feat: Build Learn DeepSeek Harness

## Summary

Create a source-pinned, runnable 12-chapter course that incrementally builds a
Mini DSH, then launches and extends the complete official DeepSeek Harness.
V1 prioritizes executable source learning, evidence, and interview practice.

---

## Requirements

### Course

- R1. Each of the 12 dense chapters has a complete content contract; every
  runnable chapter has code, tests, a trace fixture, a diff from the
  preceding runnable chapter, official source evidence, a lab, and interview
  material.
- R2. The cumulative implementation covers the agent loop, tools, streaming,
  plugins, lifecycle, event interception, sessions, reconstruction,
  persistence, context, compaction, execution policy, safety, goals,
  subagents, workflows, protocols, and product surfaces.
- R3. Technical claims distinguish official facts, paper claims, public author
  explanations, community explanations, and course inference.

### Product

- R4. `mini-dsh` is runnable as a teaching implementation and is explicitly
  labeled as non-official.
- R5. `dsh-workbench` launches the pinned official DeepSeek Harness Web UI and
  exposes its supported automation entry points.
- R6. Native desktop packaging is explicitly deferred from V1 pending learner
  feedback; Workbench covers official Web, headless, and SDK entry points.

### Learning Website

- R7. The site provides Learn, Trace, Code, Diff, Lab, and Interview views,
  search, local progress, interview mode, responsive navigation, and reduced
  motion support.
- R8. The site displays the pinned upstream version and developer-preview
  warning on every technical page.
- R9. Generated images are static assets; no image or model credential reaches
  browser code, repository history, CI, or published output.

### Quality and Publication

- R10. Content contracts, type checks, unit tests, build, link checks,
  accessibility smoke checks, and desktop/mobile screenshots pass before
  publication.
- R11. Independent agents review source accuracy, teaching completeness, code,
  security language, and visual quality.
- R12. The repository and GitHub Pages site are publicly accessible.

---

## Key Technical Decisions

- KTD1. Separate `lessons`, `mini-dsh`, and `workbench`: readers must be able
  to distinguish progressive teaching snapshots, the integrated teaching
  implementation, and the real official runtime.
- KTD2. Pin every official claim to commit `47f9438`: the upstream project is
  a developer preview with expected compatibility breaks.
- KTD3. Use deterministic SVG/HTML for exact architecture diagrams and GPT
  Image 2 only for text-free conceptual artwork.
- KTD4. Use a static Vite/React site: GitHub Pages remains simple, portable,
  and credential-free.
- KTD5. Defer desktop packaging from V1. The first release validates the
  official local Web host and learning workflow before adding another shell.

---

## Implementation Units

### U1. Foundation and machine-checked contracts

- **Goal:** Establish the standalone repository, version lock, course map,
  build, tests, CI, and publication scaffolding.
- **Files:** `package.json`, `content/course.json`, `content/version.json`,
  `scripts/check-content.ts`, `.github/workflows/*.yml`.
- **Test scenarios:** reject duplicate or missing chapter IDs; reject runnable
  chapters missing required artifacts; build under a repository subpath.
- **Verification:** clean install, content check, typecheck, tests, and static
  build all pass.

### U2. Progressive Mini DSH runtime

- **Goal:** Implement every cumulative runtime mechanism and executable lesson.
- **Dependencies:** U1.
- **Files:** `packages/mini-dsh/src/**`, `packages/mini-dsh/tests/**`,
  `lessons/s*/**`.
- **Test scenarios:** happy path, malformed tool input, provider failure,
  cancellation, ordering, replay, recovery, policy denial, compaction,
  subagent settlement, and end-to-end coding task.
- **Verification:** each runnable lesson executes its fixture and the integrated
  CLI completes deterministic mock-provider tasks without network access.

### U3. Official workbench

- **Goal:** Launch the pinned official Web, Headless, and SDK surfaces without
  reimplementing the official runtime.
- **Dependencies:** U1.
- **Files:** `apps/workbench/**`.
- **Test scenarios:** doctor detects prerequisites; child arguments are passed
  without shell interpolation; secrets are absent from logs; shutdown reaches
  the official child process; native shell reports unavailable host clearly.
- **Verification:** doctor and launcher behavior tests pass; official Web UI
  can be started locally when the pinned package is available.

### U4. Evidence-backed course content

- **Goal:** Write chapter content, comparison, whitepaper, claim ledger,
  labs, traces, interview cards, and source atlas.
- **Dependencies:** U1, U2.
- **Files:** `content/chapters/**`, `content/claims.json`, `content/interview.json`,
  `content/traces/**`, `docs/whitepaper/**`.
- **Test scenarios:** every claim has a valid tier and pinned source; every
  interview card has short answer, long answer, rubric, mistakes, follow-ups,
  and evidence.
- **Verification:** content checker reports full contract coverage.

### U5. Interactive learning site and visuals

- **Goal:** Implement the six-view chapter experience, source drawer, trace
  explorer, labs, search, progress, and responsive visual system.
- **Dependencies:** U1, U4.
- **Files:** `apps/web/**`, `diagram/**`, `figures/**`, `prompts/**`.
- **Test scenarios:** navigation, search, progress persistence, keyboard use,
  reduced motion, narrow screens, evidence links, and missing fixture errors.
- **Verification:** desktop and mobile browser checks show no overlap,
  horizontal overflow, broken assets, or inaccessible controls.

### U6. Review and publication

- **Goal:** Run independent accuracy, code, security, content, and visual
  reviews; fix findings; publish repository and Pages.
- **Dependencies:** U2, U3, U4, U5.
- **Files:** `.github/workflows/**`, review reports, release documentation.
- **Test scenarios:** clean CI clone, GitHub Pages subpath, deep links, no
  credential patterns in tracked files or built assets.
- **Verification:** public repository and site resolve, and final review has no
  unresolved high-severity finding.

---

## Scope Boundaries

- The course contains 12 high-density chapters, not a 30-chapter encyclopedia.
- The course recreates core architectural contracts, not all 219 official
  packages or undocumented provider behavior.
- The Mini DSH is educational and must not be marketed as an official fork.
- A native shell and desktop installer are deferred from V1.
- Base-model training and external wearable/cloud integrations are outside
  scope.

---

## Risks and Dependencies

- Upstream APIs can break because DeepSeek Harness is a developer preview;
  version pinning and a doctor command contain this risk.
- A multi-part course can drift between prose and code; generated metadata and
  contract tests make missing artifacts fail CI.
- AI-generated diagrams can be semantically wrong; only conceptual,
  text-free art uses image generation, while technical diagrams stay
  deterministic.
- Credentials pasted into a conversation should be rotated; this repository
  accepts credentials only through local environment or official UI storage.

---

## Sources

- DeepSeek Harness pinned source:
  `https://github.com/deepseek-ai/deepseek-harness/tree/47f943859bef60e4160492346772ded9b24f765a`
- Learn Claude Code benchmark:
  `https://github.com/shareAI-lab/learn-claude-code/tree/eb4307f4e495d2ed22699e1e5682eb55f8076ade`
- Cordis paper: `https://github.com/cordiverse/paper`
- Claude Code overview: `https://code.claude.com/docs/en/overview`
- Pi repository: `https://github.com/earendil-works/pi`
