# Project guidance

This project is a genealogy application. The backend currently uses Python 3.14,
FastAPI, and uv. Keep changes focused on the requested task and follow the
conventions below when implementing backend features.

## Proposed directory structure

Use a feature-based modular monolith: keep code for each business feature
together, with shared infrastructure in small dedicated packages.

The layout below is a target, not a description of files that already exist.
Create modules as they become necessary; do not generate empty placeholders.

```text
grunskii-tree/
├── AGENTS.md
├── README.md
└── backend/
    ├── README.md
    ├── pyproject.toml
    ├── uv.lock
    ├── .python-version
    ├── .env.example             # Document settings without real secrets
    ├── migrations/              # Database migrations once persistence is added
    ├── src/
    │   ├── api/                 # FastAPI app, shared HTTP router and schemas
    │   │   └── main.py          # App creation and lifecycle
    │   ├── core/                # Environment settings and logging, when needed
    │   ├── db/                  # Database infrastructure, when needed
    │   └── feature/
    │       ├── __init__.py
    │       ├── trees/           # Tree metadata, ownership, and membership
    │       ├── people/          # Person profiles and genealogical facts
    │       └── relationships/   # Parent-child and partner relationships
    └── tests/
        ├── conftest.py          # Shared fixtures and test app setup
        ├── unit/               # Business rules without external services
        ├── integration/        # Persistence and cross-feature behavior
        └── api/                # HTTP validation, responses, and permissions
```

Each feature package can grow into the following structure:

```text
people/
├── __init__.py
├── router.py       # HTTP endpoints and dependency injection
├── schemas.py      # Pydantic request and response models
├── service.py      # Business rules and use cases
├── repository.py   # Database queries
├── models.py       # Persistence models
└── exceptions.py   # Feature-specific errors, when needed
```

Add features such as accounts, historical events, sources, or media only when
their requirements are defined. Avoid a generic utils package or speculative
repository interfaces.

## Boundaries and conventions

- Keep routers thin: validate HTTP input, call services, and map results/errors
  to HTTP responses. Put genealogy rules in services, not route handlers.
- Keep database queries in repositories. Services own transaction boundaries
  when a use case performs multiple writes; repositories must not independently
  commit parts of the same operation.
- Keep request/response schemas separate from persistence models. Explicitly
  select public fields rather than exposing database objects wholesale.
- Services should not depend on FastAPI request objects or HTTP exceptions.
  Translate business errors at the API boundary.
- Use explicit imports and typed public functions. Feature collaboration should
  go through service functions rather than another feature's router. Avoid
  circular imports and add shared abstractions only for demonstrated needs.
- Keep configuration in environment variables. Never commit credentials,
  local environment files, or real family data in fixtures or logs.
- Choose the database, ORM, and migration tooling when implementing persistence;
  they are not established dependencies yet. Version schema changes with migrations.

## Genealogy modeling rules

- Give trees, people, and relationships stable identifiers; names are not unique.
- Initially scope people and relationships to a tree. Validate that relationship
  endpoints belong to that tree. Treat cross-tree identity matching as a separate
  future feature rather than merging people automatically.
- Represent relationships explicitly. Distinguish parent-child links from
  partner links, and preserve relationship types such as biological or adoptive.
  Do not assume every person has two known parents or one partner.
- Reject self-links, duplicate equivalent links, and cycles in ancestry links.
  Normalize partner-link ordering so reversed endpoints do not create duplicates.
- Support unknown and partial dates without inventing a day or month. Decide
  date precision and uncertainty semantics before implementing date storage.
- Enforce tree access for reads and writes once authentication is introduced,
  including nested person and relationship lookups. Keep living-person details
  private by default.

## Implementation constraints

- Do not generate or regenerate `openapi.json`; the user manages this file manually.
- Do not modify `README.md` unless the user specifically asks for it.
- Run backend commands from `backend/` and manage dependencies with uv.
- The app entry point is `api.main:app`; all backend code lives directly in
  `backend/src/`. Feature packages live in
  `src/feature/` and are imported as `feature.*`.
- When asked to update `backend/README.md`, document only verified setup and
  run commands. Do not claim that proposed commands or tooling already work.

## Test-driven development

Use TDD for new behavior and bug fixes. Follow the `tdd` skill when available;
the workflow below also applies when the skill is unavailable.

1. Inspect existing code, tests, and test configuration before choosing commands
   or adding tooling.
2. Write a focused test for one observable behavior before changing production
   code. For a bug fix, first write a regression test that reproduces the bug.
3. Run the test and confirm it fails for the intended missing or incorrect
   behavior. Unrelated setup or dependency errors do not count as a red test.
4. Implement the minimum code needed to make the test pass, then run it again.
5. Refactor while preserving behavior and rerun the relevant tests.
6. Repeat for the next behavior and run the relevant regression suite before
   finishing.

- Test observable behavior rather than private implementation details. Do not
  weaken assertions merely to make tests pass. Mock only necessary external
  boundaries.
- For behavior-preserving refactoring, establish passing coverage first and add
  characterization tests where coverage is missing.
- Add focused tests for new business behavior, particularly ancestry cycles,
  duplicate relationships, partial dates, and tree access boundaries. Keep
  database tests isolated from development and production data.
- Documentation-only and formatting-only changes do not require new tests.
- If tests cannot run, report the blocker and do not claim a verified red–green
  cycle. In the final response, summarize the behavior covered, the observed
  failure before implementation, and the passing checks.
- Run the checks relevant to a change and report results honestly. Inspect the
  current project configuration rather than assuming a test runner, formatter,
  or linter is available.
