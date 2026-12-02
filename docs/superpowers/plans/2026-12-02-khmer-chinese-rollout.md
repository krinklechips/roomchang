# Khmer and Chinese Rollout Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to finish this prepared release in the current session. Review the whole change before publishing.

**Goal:** Publish the approved Khmer and Chinese wording, keep the case cards, enable Khmer selection and indexing, and preserve English content and templates.

**Architecture:** Keep the current production Supabase source and production templates. Overlay the published Khmer/Chinese snapshot only for existing records in those locales. Use the existing locale-release list for navigation, layout robots metadata and sitemap language alternates.

**Tech Stack:** Existing Next.js, next-intl, Supabase, Vitest and Vercel GitHub integration.

**Spec:** User instruction on 2026-12-02: “Keep the case cards and proceed with the Khmer and Chinese rollout. Enable Khmer in the language switcher, fix its indexing, and leave English unchanged.”

## Global Constraints

- Keep the case cards.
- Enable Khmer in the language switcher and fix its indexing.
- Leave English wording, templates and content source unchanged. Khmer becoming selectable in the shared menu is intentional.
- Keep production's existing global content-source setting.
- Read only published CMS content; preserve drafts, media, ordering, prices and publication citation/DOI links.
- Keep untranslated warranty terms canonical to English; exclude the untranslated Khmer/Chinese duplicates from indexing and language alternates.
- Resume the already prepared worktree; preserve all existing changes in the requested scope.

## Review Focus

- English requests receive no translated overlay and retain existing main content.
- Translated clinical categories retain their stable original category identity and all eleven cases.
- Public Khmer routes lack the locale-wide noindex; previews and intentional page exclusions remain excluded.
- Khmer uses km hreflang and html language with /kh URLs; existing English and Chinese URLs remain valid.
- Publications, videos and enquiry flows retain existing records, links and behavior.

## Task 1: Finish and validate the prepared candidate

**Files:** Existing changes to messages/km.json, messages/zh.json, src/i18n/routing.ts, src/lib/i18n-content.ts, src/lib/published-kh-cn-copy.json, src/lib/data.ts, src/lib/clinical-categories.ts, src/components/sections/clinical-results-grid.tsx and the clinical category page; related language-release, switcher and sitemap tests.

**Interfaces:** Existing translated-field helpers remain unchanged for callers. Clinical cases carry their original categoryKey before translated labels are overlaid.

- [x] Review existing changes and confirm production base 08d449200e840610e82473c2689ca889dbf6e9a2 still matches remote main.
- [x] Run npm test. Expected: all production-branch tests pass (126 passed on initial verification).
- [x] Build with the existing public Supabase configuration. Expected: build succeeds.
- [x] Compare all existing English routes with production; check Khmer robots/hreflang, language switching, category cards, publications and responsive layouts. Expected: unchanged English main content and working released locales. Final local check: 297 routes passed, all 99 English routes unchanged, 98 Khmer routes indexable with the English-only warranty excluded.
- [x] Obtain an independent read-only review and address required findings.
- [x] Commit the scoped release.

## Task 2: Publish and verify

**Interfaces:** The Vercel GitHub integration builds branch previews and publishes main to the roomchang production project.

- [ ] Push the release branch and wait for the production project's preview deployment.
- [ ] Check the preview is the reviewed commit and validate its public behavior.
- [ ] Publish via the existing GitHub integration without changing Vercel environment settings.
- [ ] Wait for a successful production deployment, then verify the live site and record the release/rollback references.

## Release evidence

- Current production main: 08d449200e840610e82473c2689ca889dbf6e9a2.
- Successful GitHub production deployment: 7657565985, Vercel ELW6v38wQ3MMqEV1N9ed7AskZnPd.
- Rollback reference: https://roomchang-cjlck3hbm-it-3588s-projects.vercel.app.
- Bundled published text snapshot: SHA-256 6ed6778587dae3d432ed385913a03b9dc3dfcccf9071a816a2c38ae3cee9041d.
- Direct Vercel token currently sees roomchang-sandbox but does not see the live roomchang project in it-3588s-projects; use the established GitHub integration.
- Fresh production-branch verification: 146 tests pass; changed TypeScript files pass ESLint; production build passes.
- Fresh anonymous published-CMS comparison on 2026-12-02 matches the original snapshot checksum, message catalogue and reviewed videos exactly.
- Independent review findings fixed with tests observed failing first: four branch slug aliases, the career description consumer field, and English-only warranty metadata/sitemap/HTTP alternates. The career mapping is part of preserving the published release copy when legacy translations are unavailable.
- Execution evidence lives in the dated Roomchang rollout report outside the source tree; no CMS or database writes are part of this release.
