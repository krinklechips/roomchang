# Roomchang Sonar duplication repair

The user requests a passing Roomchang Sonar quality gate while preserving every piece of content. Baseline is main `32292ce7f988fd4125c8add3fb91b1b13f6dc230`: new-code duplication 4.335% (1,368 / 31,557 lines), threshold 3%; the other four gate conditions pass. All 1,056 baseline tests pass.

Extract the genuinely repeated legal-page rendering into one server component and the identical desktop/mobile navigation definitions into one shared configuration. Retain each page's metadata, translation namespace, English-content behavior, section/paragraph/list order, links, class names and markup. Preserve navigation labels, URLs, order, keyboard behavior, accessibility and locale handling. Static editorial datasets also contribute to CPD, but they remain untouched; no content relocation or scanner exclusion is needed for this approach.

Alternatives considered: broad static-data relocation would unnecessarily touch editorial content; suppressing duplication or weakening the quality gate would not fix repeated implementation. The selected approach shares real implementation/configuration and keeps the existing metric threshold.

Scope excludes CMS/database mutations, publishing, translations, media, migrations, webhook implementation (another chat owns it), and Render disk changes. Coverage is assessed separately: the current automatic Sonar analysis imports no coverage, and the configured gate has no coverage requirement. Report measured coverage honestly; no claim or artificial global target of 100%.

Acceptance: regression tests prove unchanged legal rendering and navigation behavior across en/kh/cn; unchanged editorial/static assets; full tests/build/type/lint checks pass; actual Sonar analysis of the final commit passes with new-code duplication <=3%. Preserve concurrent webhook work when integrating.
