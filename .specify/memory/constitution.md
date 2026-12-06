<!--
Sync Impact Report
Version change: (unratified template) → 1.0.0
Modified principles: n/a (initial ratification)
Added sections:
  - Core Principles: I. Test-First Development (NON-NEGOTIABLE)
  - Core Principles: II. Guarded Architectural Changes
  - Governance
Removed sections:
  - [SECTION_2_NAME]/[SECTION_2_CONTENT] and [SECTION_3_NAME]/[SECTION_3_CONTENT] template
    slots omitted: no additional-constraints or workflow content was supplied, and the
    two required principles fully cover the governance intent given. Revisit if future
    amendments introduce constraints (e.g. tech stack, deployment) that warrant a
    dedicated section.
Templates requiring follow-up: none — this command does not modify dependent templates;
  speckit-plan, speckit-tasks, and speckit-implement read this constitution at runtime.
Follow-up TODOs: none.
-->

# demo-order-system Constitution

## Core Principles

### I. Test-First Development (NON-NEGOTIABLE)
Tests MUST be written before implementation. When a feature is broken down into tasks,
the task list MUST sequence test tasks (unit, integration, or contract tests as
applicable) ahead of the implementation tasks they verify. Implementation work on a
task MUST NOT begin until its corresponding tests exist and are known to fail for the
right reason (missing behavior, not a broken test).

Rationale: This project exists to illustrate test automation concepts and testing
strategy; a tests-first workflow is the practice being demonstrated, not an optional
process preference.

### II. Guarded Architectural Changes
Two classes of change MUST NOT proceed without the user's explicit approval obtained
*before* any implementation work begins:
1. Adding a new microservice to the monorepo (a new top-level service alongside
   `order-engine`, `payment-service`, and `stock-service`, including its own
   `docker-compose.yml` entry).
2. Changing the order state machine — any addition, removal, or redefinition of states
   or transitions documented in `state-machine.md`.

For either case, the assistant MUST stop and ask the user for confirmation, describing
the proposed change, before writing specs, plans, tasks, or code that assumes it.

Rationale: The order state machine is a shared contract consumed by `order-engine`,
`payment-service`, and `stock-service` alike; and introducing a new microservice
changes the system's topology and operational footprint. Both are high-blast-radius
decisions that belong to the user, not to unilateral agent judgment.

## Governance

This constitution supersedes other informal practices for this project. Amendments are
made by editing this file and MUST:
- State the change being made and the rationale behind it.
- Update the version number according to semantic versioning:
  - MAJOR: backward-incompatible removal or redefinition of a principle.
  - MINOR: a new principle or materially expanded guidance is added.
  - PATCH: wording, clarification, or other non-semantic refinement.
- Update `Last Amended` to the date of the change.

Specs, plans, and task breakdowns produced for this project (via the speckit workflow
or otherwise) MUST be consistent with these principles. Any deviation MUST be called
out explicitly to the user, with the reason, rather than silently worked around.

**Version**: 1.0.0 | **Ratified**: 2026-12-06 | **Last Amended**: 2026-12-06
