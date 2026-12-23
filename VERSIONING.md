# Versions

My Brain has one number, `X.Y.Z`, in `package.json`. The owner follows the app by it: every change that reaches `main` belongs to a version, and every version says in `CHANGELOG.md`, in Portuguese and in his words, what changed for the person who uses the app.

## Which number moves

Ask the questions in this order and stop at the first yes.

| Size | Number | The question | Examples |
| --- | --- | --- | --- |
| **Grande** (major) | `X`, and `Y` and `Z` go back to 0 | Does someone who knew the app have to learn it again, or do something before using it (move data, sign in again, set something up)? | The rebuild of December 2026 (1 → 2). A new way to move through the whole app. An area removed. Data that the owner must bring over himself. |
| **Média** (medium) | `Y`, and `Z` goes back to 0 | Can the person do, see or receive something that was not there before? | A new page or area. A new thing the conversation or WhatsApp can do. A new figure, filter or file kind. The redesign of one area. |
| **Pequena** (minor) | `Z` | Everything else that changes what the person sees or gets. | A fault corrected. Words, spacing, order, speed. A limit made clearer. |

- What the person never sees (tests, a refactor, a report, this file) has no version and no line in the changelog.
- A change to the database follows the same questions: its size is that of what the person gets from it, not that of the SQL.
- In doubt between two sizes, take the smaller one and say why in the report.

## When it moves

- **A phase is one version.** Its first pull request sets the new number in `package.json` and opens the entry at the top of `CHANGELOG.md`; the later pull requests of the same phase add their lines to that entry.
- A correction made after a phase is closed (a ".1" phase, a fault the owner found) is a version of its own, by the same questions.
- The header of the phase's report says the version.

## The changelog

`CHANGELOG.md` is what the page "Novidades" of the app shows, so it is written for the owner and his wife, not for a developer.

- pt-BR. Newest first. One entry per version:

  ```
  ## 2.22.0 · média · 2026-12-23
  Versões à vista e Registros no Hoje
  - Uma frase por coisa que mudou, do ponto de vista de quem usa.
  ```

- The first line is a name of a few words. Then one to four lines, each a whole sentence about what the person can now do or no longer has to put up with. No file, table, function or pull request. No name of a person, place, shop or amount: the repository is public.
- A line says what is true on production. What was built but nobody could check there is not promised.
