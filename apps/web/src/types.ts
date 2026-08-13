export type ViewId = 'learn' | 'trace' | 'code' | 'diff' | 'lab' | 'interview'

export interface CourseChapter {
  id: string
  slug: string
  title: string
  artifact: 'concept' | 'comparison' | 'runnable' | 'capstone'
  lesson?: string
}

export interface CoursePart {
  id: string
  title: string
  chapters: CourseChapter[]
}

export interface CourseData {
  title: string
  promise: string
  chapterContract: string[]
  parts: CoursePart[]
}

export interface VersionData {
  courseVersion: string
  verifiedAt: string
  deepseekHarness: { version: string; commit: string; repository: string; status: string }
  benchmark: { repository: string; commit: string }
  cordisPaper: { title: string; repository: string; status: string }
}

export type EvidenceTier = 'A' | 'B' | 'C' | 'D' | 'E'

export interface EvidenceSource {
  tier?: EvidenceTier
  label: string
  url: string
  note?: string
  commit?: string
  path?: string
  verifiedAt?: string
}

export interface Claim {
  id: string
  statement: string
  kind?: string
  currentOrInference?: string
  boundary?: string
  evidence?: EvidenceSource[]
}

export interface TraceItem {
  actor: string
  title: string
  detail: string
  payload?: string
}

export interface TraceComparisonRow {
  stage: string
  deepseekHarness: string
  claudeCode: string
  pi: string
  certainty?: string
}

export interface CodeSample {
  filename: string
  language?: string
  source: string
  purpose?: string
  run?: string[]
  expected?: string[]
  boundary?: string
}

export interface LessonSources {
  implementation: CodeSample
  tests: CodeSample
}

export interface LabContent {
  goal: string
  tasks: string[]
  verify?: string[]
  stretch?: string
}

export interface InterviewQuestion {
  id?: string
  level?: string
  question: string
  shortAnswer?: string
  longAnswer?: string | string[]
  followUps?: string[]
  followups?: string[]
  rubric?: { strong?: string; partial?: string; weak?: string }
  commonMistakes?: string[]
  evidence?: EvidenceSource[]
}

export interface ChapterMeta {
  id?: string
  slug?: string
  title?: string
  summary?: string
  learningOutcomes?: string[]
  readingRule?: string
}

// The source fixtures intentionally evolve with the course. Views normalize both
// the early flat contract and the evidence-rich structured chapter contract.
export interface ChapterContent {
  slug?: string
  status?: 'draft' | 'reviewed' | 'verified'
  summary?: string
  meta?: ChapterMeta
  mentalModel?: string | Record<string, unknown>
  problem?: string | Record<string, unknown>
  mechanism?: string[] | Record<string, unknown>
  learn?: Array<{ title: string; body: string }>
  trace?: TraceItem[] | Record<string, unknown>
  code?: CodeSample[]
  runnableCode?: Record<string, unknown>
  diff?: string
  sourceDiff?: Record<string, unknown>
  lab?: LabContent | Record<string, unknown>
  interview?: InterviewQuestion[] | Record<string, unknown>
  officialEvidence?: EvidenceSource[] | { versionWarning?: string; evidence?: EvidenceSource[] }
  courseResources?: Array<{ label: string; url: string; note?: string }>
  claims?: Claim[]
  tradeoffs?: Record<string, unknown>
  misconceptions?: { items?: Array<{ wrong?: string; correction?: string }> }
}

export interface InterviewBank {
  questions: InterviewQuestion[]
}

export interface SearchMatch {
  chapter: FlatChapter
  view: ViewId
  snippet?: string
}

export interface FlatChapter extends CourseChapter {
  partId: string
  partTitle: string
  index: number
}
