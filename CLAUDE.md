@AGENTS.md

# Expense Tracker

Personal expense tracker. Client-side only: there is no backend, database, or auth.
Stack: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, date-fns, lucide-react.

## Commands

- `npm run dev`: start the dev server on port 3000
- `npx tsc --noEmit`: typecheck
- `npx eslint <paths>`: lint the files you changed
- `npm run build`: production build (stop the dev server first)

There is no test framework. Check changes with the typecheck, lint, and by running the app.

## Structure

- `app/page.tsx`: the only route. Screens are tabs held in `useState`, not separate routes.
  To add a screen, extend the `Tab` type and `tabs` array, then render it in `<main>`.
- `components/`: one component per screen or form, with Tailwind classes inline
- `hooks/useExpenses.ts`: owns expense state and its add, update, delete, and seed actions
- `lib/storage.ts`: reads and writes localStorage under the key `expense-tracker-expenses`
- `lib/types.ts`: `Expense`, `Category`, and per-category colors
- `lib/utils.ts`: formatting, filtering, CSV export, and aggregation helpers

Expenses flow from `useExpenses` in `app/page.tsx` to screens as props. Screens don't read
localStorage directly.

## Conventions

- Import with the `@/` alias.
- Check `lib/utils.ts` for an existing helper before writing a new one.
- Match the existing card style: `bg-white rounded-2xl border border-gray-200 shadow-sm`.
- Screens must work at phone width (about 390px) without horizontal page overflow.
- Inside render, compute derived values with `map` or `reduce`. The `react-hooks/immutability`
  lint rule rejects reassigning a local variable inside a JSX callback.

## Gotchas

- `Expense.date` is a `yyyy-MM-dd` string, so compare dates as strings.
- `getTodayString()` returns the UTC date, which can differ from the user's local date.
  For local dates, use `format(new Date(), 'yyyy-MM-dd')` from date-fns.
- Month-based views look sparse early in a month, and sample data is dated relative to today.
  To test them, seed localStorage and fix the browser clock.
- Other features may be in sibling worktrees. Run `git worktree list` first, because a branch
  checked out in another worktree can't be checked out here.
- The working tree often has untracked notes such as `*.work.txt`. Stage files by name, not
  with `git add .`.
