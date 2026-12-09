# Measured coverage

| Scope | Statements | Lines | Branches |
|---|---:|---:|---:|
| Backend `app`, including unexecuted modules | 88.78% | Same executable-statement basis | 66.51% |
| Frontend all `src` executable TS/TSX, excluding tests/type declarations | 48.55% | 58.43% | 39.63% |

Backend combined statement/branch score is 84.07%. The requested 85% critical-logic gate is **not fully met**, particularly browser orchestration, audio/recording, rendering branches and optional real-provider paths. Unit coverage does not include Playwright browser execution, so these reports are not a combined cross-process coverage measurement. No denominator or threshold was reduced to manufacture a pass.

The original Vitest baseline reported only loaded modules (59.91% statements / 74.83% lines). Current configuration includes unimported production modules too; percentages therefore have different denominators and must not be compared as a coverage regression. Raw module-level details: [frontend summary](raw/frontend-coverage/coverage-summary.json), [backend branch report](raw/backend-coverage.json). More branch/error-path tests and real provider/hardware fixtures remain necessary.
