---
description: Produce a technical analysis document for a feature
argument-hint: [feature-name-or-branch]
allowed-tools: Read, Grep, Glob, Bash(git:*)
---

Document the **$ARGUMENTS** feature in this expense-tracker-ai project.

## Scope

If `$ARGUMENTS` is empty, ask which feature to document (e.g. export, expense form, dashboard, storage). If it looks like a git branch name, analyze that branch's changes relative to the current branch or `main`.

Current branch: !`git branch --show-current`
Changed files: !`git diff --name-only HEAD~10 2>/dev/null || git diff --name-only`

## Process

1. **Locate the feature** — Search the codebase for files, functions, components, hooks, and types related to `$ARGUMENTS`. Read every relevant file in full.
2. **Trace the architecture** — Map data flow, state ownership, UI entry points, and module boundaries. Note where logic lives vs. where it is invoked.
3. **Measure scope** — Count lines added/changed, new vs. modified files, and external dependencies introduced.
4. **Assess quality** — Evaluate complexity, error handling, security, performance, testability, and extensibility with concrete references (file paths and line ranges).

## Output

Generate 2 documentation files.

First file is User Documentation.  Write a markdown file at `docs/user/how-to-$ARGUMENTS.md` (create the `docs/user/` directory if needed).  Use your best judgment on structure.

Second file is Developer Documentation. Write a markdown file at `docs/dev/$ARGUMENTS-implementation.md` (create the `docs/dev/` directory if needed). Use this structure:

```markdown
# [Feature Name]: Technical Analysis

**Project:** expense-tracker-ai
**Branch / scope:** [branch or area analysed]
**Analysis date:** [today's date]

---

## Table of Contents
1. Executive Summary
2. Files Created / Modified
3. Code Architecture Overview
4. Key Components and Responsibilities
5. Libraries and Dependencies
6. Implementation Patterns
7. Code Complexity Assessment
8. Error Handling Approach
9. Security Considerations
10. Performance Implications
11. Extensibility and Maintainability
12. Recommendation (if multiple implementations exist)

---

## Executive Summary

| Metric | Value |
|---|---|
| Lines added/changed | … |
| New files | … |
| Modified files | … |
| External dependencies | … |
| UX pattern | … |
| State persistence | … |

One paragraph summarising what the feature does and its design philosophy.

## Files Created / Modified

| File | Type | Change |
|---|---|---|

## Code Architecture Overview

ASCII or mermaid diagram showing module relationships and call flow.

## Key Components and Responsibilities

For each significant function, component, or hook: what it does, where it lives, and how it connects to the rest of the feature.

## Libraries and Dependencies

List anything beyond the project's existing stack (React, Next.js, Tailwind, lucide-react).

## Implementation Patterns

Describe patterns used (hooks, imperative DOM, pure functions, modal/drawer UX, localStorage, etc.) and whether they match project conventions.

## Code Complexity Assessment

Cyclomatic complexity, lines of feature-specific code, and cognitive load estimate.

## Error Handling Approach

What is handled, what is not, and what happens on edge cases (empty data, missing env, browser restrictions).

## Security Considerations

Relevant risks (CSV injection, XSS, data leakage, object URL handling, etc.) with severity notes.

## Performance Implications

Memory, blocking work, re-render cost, and scalability limits.

## Extensibility and Maintainability

What is easy to extend, what requires refactoring, and where natural extension points exist or are missing.
```

## Quality bar

- Cite specific file paths and line ranges for every claim.
- Use tables and diagrams where they clarify structure.
- Be honest about gaps (missing tests, no error handling, anti-patterns).
- Do not invent files or behavior — only document what exists in the codebase.
- Keep prose precise and technical; avoid filler.

After writing the file, report the output path and a three-sentence summary of findings.
