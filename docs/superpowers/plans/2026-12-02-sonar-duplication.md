# Roomchang Sonar Duplication Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Independent legal/navigation tasks may run in parallel with separate ownership and review.

**Goal:** Pass the Roomchang Sonar quality gate without changing content.

**Architecture:** Shared server legal-page renderer; shared client-safe navigation definitions; existing wrappers and interactions preserved.

**Tech Stack:** Next.js, TypeScript, next-intl, React, Vitest, SonarCloud automatic analysis.

**Spec:** `docs/superpowers/specs/2026-12-02-sonar-duplication-design.md`, derived from the user's explicit repair request and preservation constraint.

## Global Constraints
- Preserve all wording, URLs, ordering, metadata, markup/classes and localization behavior.
- No CMS/database writes, publication actions, migration execution or media/translation/static-content edits.
- Do not relax Sonar thresholds, add CPD exclusions, pad the denominator or hide uncovered code.
- Respect other chats' webhook work and existing worktree changes.

## Review Focus
- Legal pages have intentional English content in all URL locales; retain this behavior.
- Some legal paragraphs contain links/lists and need exact markup preservation.
- Desktop keyboard/focus/submenu interactions and mobile accordion links remain unchanged.
- Translation keys and menu ordering are identical across desktop/mobile and URL locales.
- Sonar success must apply to the actual final commit, not just an earlier PR or local approximation.

## Task 1: Shared legal renderer
- [ ] Pin baseline server-rendered legal page output for five routes across three locales; establish a regression that detects changed wording/order/links/markup.
- [ ] Extract shared layout/section rendering with small route configuration, keeping metadata and all translation keys/behavior unchanged.
- [ ] Run focused legal regression tests; record evidence and owned-file commit.

## Task 2: Shared navigation definitions
- [ ] Pin complete menu labels/URLs/order across all locales and relevant desktop/mobile behavior; test the shared-definition contract before implementation.
- [ ] Move the identical definitions to one client-safe module and import both consumers; preserve all interaction code.
- [ ] Run focused navigation tests; record evidence and owned-file commit.

## Task 3: Coverage assessment and final verification
- [ ] Determine actual coverage tooling/reporting limitations and measure locally if possible without changing application behavior; report the real percentage and scope.
- [ ] Compare every editorial/static-content file and before/after rendered output; run full tests, build, types and targeted lint.
- [ ] Obtain independent standards and spec reviews, fix confirmed findings, create PR and verify actual Sonar gate.
- [ ] Integrate without overwriting concurrent changes; verify main Sonar, production health and sanitized report. No CMS content mutations.
