# Progressive Lessons

The V1 course contains 12 high-density chapters. Every runnable lesson is a
small, cumulative implementation. Read the local
`README.md`, run its test, and compare `code.ts` with the preceding runnable
lesson. The integrated, maintainable implementation lives in
`packages/mini-dsh/`; lesson files intentionally keep mechanisms visible even
when that duplicates a few lines.

Lessons use deterministic fake model responses by default. Network credentials
are never required to learn or test the core harness mechanics.

Some early mechanism snapshots remain as supporting source material. The
public chapter sequence is defined only by `content/course.json`; supporting
snapshots do not inflate the chapter count.
