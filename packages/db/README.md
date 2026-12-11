# `@chore/db`

This package holds the shared Drizzle ORM schema for the Postgres (Neon)
database. Apps and packages import tables from here instead of defining their
own, so there's a single source of truth for the database shape.

## Usage

Add it as a workspace dependency:

```json
"dependencies": {
  "@chore/db": "workspace:*"
}
```

Then import the tables you need, or the whole schema for a Drizzle client:

```ts
import { drizzle } from 'drizzle-orm/neon-http';
import * as schema from '@chore/db';
import { user } from '@chore/db';

const db = drizzle(process.env.DATABASE_URL!, { schema });
```

### Exports

| Import path        | File                     | Contents                          |
| ------------------ | ------------------------ | --------------------------------- |
| `@chore/db`        | `schema/schema.ts`       | Every table and relation          |
| `@chore/db/schema` | `schema/schema.ts`       | Same as above                     |
| `@chore/db/auth`   | `schema/auth-schema.ts`  | Only the Neon Auth tables         |
| `@chore/db/rls`    | `src/authenticated-db.ts`| `createAuthenticatedDb()` (RLS), member/parent helpers, invite tokens, `advanceRotation()`/`getRotationTurns()` |
| `@chore/db/recurrence` | `src/recurrence.ts`  | `chorePeriodStart()`, `choreDueDate()` and other period math for recurring chores |
| `@chore/db/rewards` | `src/rewards.ts`       | Reward rules: `rewardStatuses()`, `milestoneProgress()`, `claimDenial()` |
| `@chore/db/rotation` | `src/rotation.ts`      | Turn-order math for rotation chores (`nextEligibleMember()`, `rotationTurns()`, `validateRotation()`) |
| `@chore/db/streaks` | `src/streaks.ts`        | Streak math (`personalStreak()`, `familyStreak()`, `resolveDueChores()`) |

The exports point straight at the `.ts` source; there's no build step. This
works for anything that compiles TypeScript itself (Vite/SvelteKit, `tsx`,
Node 24's type stripping). If a consumer ever needs compiled JS, add a `build`
script that emits to `dist/` and point `exports` there.

## Schema layout

- **`schema/auth-schema.ts`**: tables in the `neon_auth` Postgres schema
  (`user`, `session`, `verification`, etc). **Neon Auth owns these tables.**
  They're defined here only so we can query, join, and reference them with
  types; don't change them to alter the database. They must match the live
  schema exactly: ids are `uuid` and column names are camelCase.
- **`schema/index.ts`**: re-exports the tables *we* own, in the `public`
  schema (`households`, `household_members`, `household_member_pins`,
  `household_invites`, `chores`, `chore_stages`, `chore_instances`,
  `chore_stage_progress`, `chore_rotations`, `chore_rotation_members`). Each
  table lives in its own `*.table.ts` file; the enums are in
  `household-role.ts`, `chore-type.ts`, `chore-frequency.ts`, and
  `rotation-scope.ts`. drizzle-kit reads only this file, so it never tries to
  create the `neon_auth` tables; FKs into them are still generated.
- **`schema/rls.ts`**: the `authenticated_backend` role and SQL helpers the
  RLS policies use.
- **`schema/schema.ts`**: the entry point for consumers. It re-exports both
  `auth-schema.ts` and `index.ts`.

### Adding a table

1. Create `schema/<name>.table.ts` and export the table (and any relations)
   as **named exports**. drizzle-kit only picks up named exports, so a
   default-exported object won't be seen.
2. Re-export it from `schema/index.ts`:
   ```ts
   export * from './<name>.table.ts';
   ```
3. Generate and apply a migration (see below).

Relative imports use the `.ts` extension (`./foo.ts`, not `./foo.js`) so they
resolve under Vite, Node, and drizzle-kit alike.

## Migrations (drizzle-kit)

drizzle-kit reads `DATABASE_URL` from `packages/db/.env`, so create that file
first (it isn't committed). Run commands from this directory:

```sh
pnpm exec drizzle-kit generate   # write SQL migration files from schema changes
pnpm exec drizzle-kit migrate    # apply pending migrations
pnpm exec drizzle-kit push       # sync the schema directly (handy on a dev branch)
pnpm exec drizzle-kit studio     # browse the data
```

`drizzle.config.ts` sets `schemaFilter: ['public']`, so drizzle-kit only
manages the `public` schema and leaves Neon's `neon_auth` tables alone.

## Members and roles

A household member (`household_members`) has its own `id`. Everything that
refers to a member (`chores.assigned_member_id`, and later rotations,
completions, and the ledger) uses that id, never the auth user id.

- **Signed-in members** have a `user_id` (their Neon Auth user), at most one
  row per household. They join by creating the household (owner) or by
  accepting an invite.
- **Managed kids** have `user_id` NULL: a parent created the profile and acts
  for them. Because history hangs off the member id, a managed kid could later
  get a login by setting `user_id` on their existing row (not built yet).

Each member has a `display_name` (separate from the auth user's name), an
optional `avatar_color` and `avatar_initial`, and an optional `birth_year`.

`role` (`household_role`) is one ladder: `owner` > `parent` > `kid`. Owners
and parents are both "parents"; the owner additionally manages the other
parents and the household itself. It's an enum rather than an `is_parent`
flag so that impossible combinations (an owner who's a kid) can't exist and
every check reads one column. See `schema/household-role.ts`.

**Invites** (`household_invites`): a parent inserts a row with the invitee's
email, a role (`kid`, or `parent` if they're an owner), and the SHA-256 of a
random token from `createInviteToken()`; the raw token goes in the link. The
invitee signs up or in, then calls `acceptHouseholdInvite(tx, token)`
(`app.accept_household_invite`), which checks the token, expiry, and that
their verified email matches, then creates their member row. The invite is
the parent's approval; there's no separate approval step.

### Merging a household on invite accept (SB-76)

A user is in one household at a time, so an invite to someone who already
has one is refused (`already-in-household`). That's a dead end for an owner
(two parents each set up a household, then one invites the other), so an
owner can instead move their household into the inviter's:
`mergeHouseholdViaInvite(tx, token, householdId)`
(`app.merge_household_via_invite`, custom migration `0023`). `householdId` is
the household they saw on the confirm screen and agreed to give up.

- **Checks.** The invite is checked exactly as for a plain accept (the shared
  `app.claim_open_invite`: signed in, open, not expired, verified email
  matches). Then the caller must be an owner of `householdId` (`not-owner`,
  which is also what a household that doesn't exist gets), it can't be the
  invite's household (`same-household`), and it must be their only
  membership. The 12-kid cap applies to the combined household
  (`household-full`). Each refusal has a stable HINT, as in `0020`.
- **Members move** as new rows in the target: the caller with the invite's
  role, other owners and parents as `parent`, kids (managed or with a login) as
  kids. Nobody moves in above the invite's role, so with a kid invite everyone
  joins as a kid: the invite is the target's only approval. Display name,
  avatar, birth year and weekly goal come along, and so do PINs (with their
  lockout state) for members who are parents in the target. A user who's
  already in the target is skipped.
- **Points**: each moved member with a non-zero balance gets one `adjustment`
  row in the target ("Carried over from {old household}", `created_by` the
  caller). A negative balance carries over too.
- **Everything else is deleted** with the old household: chores, stages,
  rotations, instances, completions, rewards, claims, skips, reminders,
  invites and ledger history, so streaks start fresh. Completions and reward
  claims are deleted explicitly before the household (their FKs to chores,
  instances and rewards are NO ACTION / RESTRICT), so the delete doesn't
  depend on cascade order. Device profiles acting as an old kid fall back to
  the parent's view (the FK sets `active_member_id` NULL).
- **Atomic and serialized.** It's one statement: a failure anywhere leaves both
  households as they were. It takes the invite row, the caller's accept lock
  (shared with `accept_household_invite`) and both household rows in id order,
  so concurrent merges wait instead of deadlocking, and nothing can be added to
  the old household while it runs.

Bringing chores and rewards across, and telling the inviter, are follow-ups.

**Leaving.** Anyone may delete their own membership (the delete policy). The
web app does it on the server for a non-owner who wants to accept an invite
instead, and refuses to remove a household's only owner.

### Removing a member (SB-84)

A parent removes someone from the household with
`removeHouseholdMember(tx, memberId, { movePointsTo, actingAs })`
(`app.remove_household_member`, migration `0026`); the web app's Members
screen calls it ("Remove from household").

- **Who.** Owners and parents, in their own view: `actingAs` (the profile open
  on the device, as for the favour helpers) must be NULL or their own member
  (`kid-profile`). Parents remove kids, managed or with a login; only owners
  remove parents and owners (`not-owner`). Nobody removes themselves (`self`)
  or the last owner (`last-owner`; ownership has to move first, which isn't
  built). A kid gets `not-parent`; a member outside the caller's household,
  or one already removed, gets `member-not-found`. Each refusal has a stable
  HINT, as in `0020`.
- **Soft remove.** The row stays, with `removed_at` set and `user_id` cleared.
  History keeps pointing at it: completions, "Done by", stage progress, skips
  and the points ledger render as before, because nothing is deleted or
  re-pointed. A hard delete was rejected because several FKs into
  `household_members` deliberately don't cascade (completions since `0019`,
  the ledger, favours' doer and decider) and history must not be lost.
- **The login is detached.** With `user_id` NULL the user is in no household:
  every RLS helper stops matching them in the same transaction, and they land
  in setup on their next sign-in, like a new user. They can be invited back
  (to a new member row). `household_members_removed_detached_check` makes a
  removed row with a login impossible, and the managed-is-kid check allows a
  removed parent to keep their role for history.
- **Filtered everywhere.** The `app.*` helpers ignore removed rows, so nothing
  new can be assigned to a removed member (`is_member_id_in`) and nobody can
  act as a removed managed kid (`can_act_as_member`). The update policy refuses
  removed rows, and only the function sets `removed_at` (no column grant). The
  12-kid cap (`accept_household_invite`, `merge_household_via_invite`, the web
  app's add-kid and invite checks) doesn't count removed kids, and a merge
  doesn't bring them along. `householdStreaks()` leaves them out. Member reads
  that list people (member lists, pickers, rotations, stats) must filter on
  `removed_at is null`; reads that only turn an id into a name keep them, so a
  past "Done by Mia" still says Mia.
- **Open work.** They leave every rotation (their `chore_rotation_members`
  rows are deleted; if they held the turn, the 0009 hand-off passes it on,
  and the commit-time check treats them like someone who left, so a loop left
  with one eligible member is allowed). Their personal chores are unassigned,
  and their chore instances from today (household-local) on with no open
  completion go to the rotation's current turn, or to nobody for a personal
  chore. Past instances keep them. Pending favours where they're the owner or
  the doer are declined (by the caller, as `decide_favour` declines), their
  undismissed reminders are dismissed, open invites they sent are revoked,
  their PIN is deleted, and device profiles acting as them (or belonging to
  their login) fall back to the parent's view.
- **Points ("Move their points to…").** For a duplicate profile (a kid who
  came in with an SB-76 merge and already had a profile), `movePointsTo` names
  another current kid in the household. The removed kid's whole balance moves
  as a pair of `adjustment` rows, both `created_by` the caller: a debit on them
  ("Moved from Mia to Leo (duplicate profile)") and a credit on the other kid
  ("Moved from Mia (duplicate profile)"). Nothing is written for a zero
  balance. Without it the balance stays on the removed member's ledger. Both
  rows are `adjustment_kind = 'transfer'` (since `0027`), so the web app's
  bonus-points list leaves them out. Neither counts toward weekly goals or
  streaks (adjustments never do).
- **Locks.** The member's household is checked without locks first, so a
  caller can't lock a household they aren't a parent in. Then the household
  row (FOR UPDATE), the member row, and the instances it changes in id order
  before their completions, in the same order as completing and deciding.

Restoring a removed member, merging two profiles' completion history, and
transferring ownership are follow-ups.

**Setup** (`households.setup_completed_at`, SB-56): NULL while the creator is in the
web app's first-run setup flow (`/setup`); set when they finish. Households that
existed when column `0016` landed were backfilled as finished, and a partial
unique index allows one unfinished household per creator, so a double submit can't
create a second one. Invited members never go through setup: the web app only
sends the household's creator (and only while it is unfinished). The web app's
setup writes use the owner connection like its other modules, with the household
resolved on the server.

**PINs** (`household_member_pins`): one hashed PIN per parent membership for
the managed-kid profile lock (SB-51). Only the parent themselves can read or
write their row. Store a password hash (argon2id/scrypt), never the PIN. The row
also holds the attempt counters for the lockout (`failed_attempts`,
`last_failed_at`, `locked_at`).

**Device profiles** (`device_profiles`): which managed kid a device is acting as,
per device and signed-in parent (SB-51). Kept on the server so the client never
sends a member id; `active_member_id` NULL means the parent's own view. See the
Kid profiles section of `apps/web/README.md`.

**Landing screen** (SB-57): `device_profiles.landing_route` (the `landing_route` enum:
`today`, `overview`) is where signing in opens on that device. `user_preferences`
holds a per-user fallback (`default_landing_route`), copied from the first device
that sets one and never overwritten afterwards. NULL on both means Today. It is an
enum, never a path, so a stored value can't become an open redirect. The web app
resolves it on the server (`getLandingPath()`), and kid profiles, non-parents and
users who still need setup ignore it.

## Chores

A chore (`chores`) is a definition: what to do, for how many points, and how
often. It has no per-day state; that lives on its instances (see
**Recurrence** below).

- `type` (`chore_type`): `personal` (always `assigned_member_id`) or
  `rotation` (members take turns; see **Rotations** below).
- `points`: the reward. The creator offers 5/10/15/20 as presets, but any
  integer `>= 0` is stored. Defaults to 10.
- `frequency` (`chore_frequency`): `daily`, `weekly`, `weekends`,
  `custom_weekdays`, `every_n_weeks`, or `monthly`.
- `weekdays`: required for `custom_weekdays`, as a bitmask (Monday = 1,
  Tuesday = 2, through Sunday = 64; Mon/Wed/Fri = 21).
- `interval_weeks` and `anchor_date`: required for `every_n_weeks`. The
  interval is 1–52 weeks; Monday of the anchor's week starts the first window.
  Dates before that week have no occurrence. The creator defaults the anchor
  to today in the household's time zone and lets parents choose another week.
- `day_of_month`: optional for `monthly`, from 1–31. Short months clamp the due
  date to their last day. NULL means any day. Each parameter must be NULL for
  frequencies it does not apply to.
- `due_time` (optional, `time`, household-local, e.g. `20:00` for "by 8:00
  PM") and `due_label` (optional free text, e.g. "after dinner"). The UI shows
  the label if there is one, otherwise the time.
- `due_weekday` (optional, `smallint`, SB-71): the day of the week a `weekly`
  chore is due, ISO numbering (1 = Monday ... 7 = Sunday). NULL means any day
  that week. Check constraints allow 1–7 and only on `weekly` chores, so
  changing a chore to `daily` or `weekends` has to clear it (the web app does).
  It works with `due_time` ("Thursday by 7:00 PM"). The period is still the
  ISO week (see **Recurrence**), so instances, rotation turns and streaks
  ignore it; `choreDueDate()` gives the day itself.
- `description` is the **Parent Note** in the UI. It keeps its column name.
- `due_at` and `completed_at` are legacy one-off fields from before
  recurrence. Nothing uses them; SB-26 should drop them.

**Stages** (`chore_stages`): an ordered list of steps (`position` from 1,
unique per chore, `title`, optional `hint`, and `points` on top of the
chore's). Both personal and rotation chores can have them; "Stage 2 of 3" is
the stage's rank by `position` among the chore's stages.

**Stage progress** (`chore_stage_progress`): one row per stage done in an
instance, recording who did it and when. Unchecking a stage deletes its row.

`chore_stages`, `chore_instances`, and `chore_stage_progress` carry
`household_id` (and `chore_id`) alongside their parent ids, tied together by
composite foreign keys, for example `(chore_id, household_id)` references
`chores (id, household_id)`. That keeps every policy a plain
`app.is_household_member(household_id)` check like `chores`, and stops a stage
from one chore being checked off on another chore's instance.

### Archiving and deleting (SB-61)

- **Archive** is how a chore is removed: `chores.archived_at` is set and the
  chore is hidden from Today, kid chore detail, Overview, Rotations, skips and
  reminders (the web reads filter on `archived_at is null`). Nothing else is
  touched, so completions, ledger rows and a rotation's `chore_rotations` row
  stay, and **restore** (back to null) resumes the loop from the next period.
- **Delete** is only for a chore with no `chore_completions` rows. The
  `DELETE` has a `where not exists (...)` for the common case, and the database
  enforces the rest: `chore_completions_instance_fk` and
  `chore_completions_chore_fk` are NO ACTION (migration `0019`), so a completion
  that commits while the `DELETE` runs makes it fail with `23503`, which the web
  app reports as "archive it instead". Deleting a household still works (its own
  cascade removes the completions first), and a never-completed chore still
  cascades to its instances, stage progress, skips and reminders.
- Streaks keep an archived chore for days before `archived_at` (and the archive
  day itself if it was done), then stop counting it, so archiving never shrinks
  history or adds "missed" days. Restoring counts it again from then on; days
  it was archived are not excused, so they show as missed once restored.

### Recurrence

**Decision: one `chore_instances` row per chore per period, created lazily.
Nothing is ever reset in place; the next period simply has no row yet.**

A period is a day for `daily` and `weekends` chores (Saturdays and Sundays
only), an ISO week starting Monday for `weekly`, and a selected day for
`custom_weekdays`. `every_n_weeks` uses an anchored N-week window; `monthly`
uses the calendar month. Each window allows one completion. It's identified by
`period_start`, its first local date, from `chorePeriodStart(frequency, date, params)`
in `src/recurrence.ts`. `(chore_id, period_start)` is unique. The app creates
the row the first time anyone opens or works on the chore in that period:

```ts
import { chorePeriodStart, localDate } from '@chore/db/recurrence';

const periodStart = chorePeriodStart(chore.frequency, localDate(timeZone), chore);
if (periodStart) {
	await tx
		.insert(choreInstances)
		.values({ householdId, choreId: chore.id, periodStart, assignedMemberId })
		.onConflictDoNothing();
}
```

A weekly chore with a `due_weekday` still has one period for the whole week.
`choreDueDate(frequency, periodStart, dueWeekday)` gives the date it's due in
that period (`periodStart + dueWeekday - 1`), or null without one, and
`dueDayState(today, dueDate)` says whether that's `upcoming`, `today` or
`overdue`. An overdue weekly chore can still be completed until the week ends.

We considered computing everything from completions instead (no instance
table; "done this period" means "a completion exists with a timestamp in this
period"). We chose instance rows because:

- **Stage progress needs a parent.** "Stage 2 of 3" is state about one period.
  With instances it's rows keyed by `(instance_id, stage_id)`, and the reset
  is free: a new period is a new instance with no progress. Without them,
  every stage query would have to re-derive the period from timestamps.
- **Rotations need a snapshot (SB-25).** Whose turn it was is stored on the
  instance (`assigned_member_id`) when the period starts. Editing the
  rotation later doesn't rewrite who was responsible last week, and advancing
  the turn is "the next instance gets the next member".
- **Completions and the ledger have something to point at (SB-26).** A
  completion references an instance, so "done this period" is a key lookup,
  and a unique constraint can stop the same period from paying out twice.
- **Time zones are settled once.** `period_start` is a local `date`, not an
  instant, so a chore done at 11:30 PM doesn't land in tomorrow because the
  server is in UTC. The caller picks the zone (`localDate(timeZone)`);
  the household's zone is `households.timezone` (SB-28).

Rows are lazy rather than pre-generated by a scheduled job, so there's no
cron and no rows for chores nobody looked at. The cost is that **a missed
period has no row**. Streaks (SB-28) walk back period by period
(`previousPeriodStart()`) from today and stop at the first period with no
completed instance, missing rows included. Periods before the chore's
`created_at` don't count.

Downstream notes:

- **SB-25 (rotations):** when creating a rotation chore's instance, set
  `assigned_member_id` to the rotation's current turn
  (`chore_rotations.current_member_id`). Any member can create an instance
  today (the first person to open the chore); if kids shouldn't be able to
  choose the assignee, move creation into a `SECURITY DEFINER` function that
  copies it.
- **SB-26 (completions, points ledger):** reference `chore_instances.id` and
  award `chores.points` plus `chore_stages.points` from the progress rows.
  Copy the point values into the ledger at award time, since parents can edit
  a chore's points later.
- **SB-28 (streaks):** a streak is consecutive periods whose instance is
  complete, per `chorePeriodStart`/`previousPeriodStart`. `weekends` chores
  skip weekdays rather than breaking on them.

### Rotations

A rotation chore (`type = 'rotation'`) has one `chore_rotations` row and a
`chore_rotation_members` row per member in its loop (SB-25).

- **Members** (`chore_rotation_members`): `position` (turn order from 1,
  unique per chore, gaps fine; the unique constraint is deferred so a reorder
  can swap positions in one transaction), `eligible`, and `exclusion_reason`
  (required when excluded, e.g. "Too young for hot-water handling"; NULL when
  eligible). Excluded members stay listed, and the turn skips them. Composite
  FKs tie each row to its rotation and to a member of the same household;
  leaving the household removes the member from every rotation.
- **Scope** (`rotation_scope`): `whole_household` or `eligible_subset`, plus
  an optional `scope_label` ("Kids only"). The scope describes the loop for
  the UI; the database doesn't add new household members to a
  `whole_household` loop by itself.
- **Turn**: `current_member_id` is the Active Turn. `last_completed_member_id`
  / `last_completed_at` are Done Last; `turn_started_at` is when the current
  turn began.

**Advancing.** `advanceRotation(tx, choreId, { fromMemberId, outcome })`
(`app.advance_chore_rotation`) moves the turn to the next eligible member by
position and wraps to the first one at the end ("Loop Reset"; the result's
`wrapped` is true). It locks the rotation row and runs in the caller's
transaction, so SB-26 can record the completion and its points in the same
`withAuth` callback and both commit or neither does. It refuses with
`StaleRotationTurnError` if the turn already moved past `fromMemberId` (a
double submit), so a turn can't be advanced twice.

- `outcome: 'completed'` (default): a parent, or someone who can act as the
  member whose turn it is (themselves, or a managed kid they parent). That
  member becomes Done Last.
- `outcome: 'skipped'`: parents only. The turn moves on without changing Done
  Last, and no points should be awarded. This is the primitive for the
  Overview "Skip" (SB-29).

Kids can't update `chore_rotations` directly; the function is how a kid's
completion moves the turn.

**Rules** (custom migration `0009`):

- A rotation needs **at least 2 eligible members**, and the current turn must
  be one of them. This is checked at commit (deferred constraint triggers),
  so create the rotation row and its members in one transaction, in either
  order. `validateRotation()` in `src/rotation.ts` runs the same checks for a
  form.
- **Excluding (or removing) the member whose turn it is hands the turn to the
  next eligible member immediately.** (Decision for the ticket's open
  question; a skip, not a completion, so Done Last doesn't change.)
- A member **leaving the household** is never blocked by these rules, even if
  it leaves fewer than 2 eligible members. `getRotationTurns()` reports
  `eligibleCount` / `isValid` so the UI can ask a parent to fix the loop. With
  one eligible member, advancing keeps the turn on them; with none, the turn
  is NULL and `advanceRotation` throws `NoEligibleRotationMemberError`.

**Reading.** `getRotationTurns(tx, choreId)` returns the scope, every member
in order (with display name and avatar), and from `rotationTurns()`:
`doneLast`, `activeTurn`, `nextUp` (and `nextUpIsLoopReset`) for the
shared-chore screen, and `handoffChain` for the Overview: the Active Turn and
then one full loop of hand-offs, with `loopReset` marking where it wraps.

### Completions and points

Finishing a chore in a period writes a `chore_completions` row and, if the
chore is worth points, a `points_ledger` row (SB-26). Stages are still tracked
by `chore_stage_progress`; the completion appears when the chore as a whole is
done.

- **Completions** (`chore_completions`): one row per finished instance, with
  whose chore it was (`member_id`: the instance's assignee, even when a parent
  tapped the button for a managed kid), who did it when that was someone else
  (`done_by_member_id`, see **Doing a chore for someone else** below) and the
  points copied from `chores.points`. `approval_status` is `approved` for
  everything except a kid's favour, which is `pending` until its owner or a
  parent decides (see **Favours need approval** below). At most one *open*
  completion exists per instance (a partial unique index over rows that
  aren't reopened or declined), which is what makes completing twice a no-op.
- **Ledger** (`points_ledger`): append-only. Every point change is a row with
  a `delta` and a `reason`: `completion` (+), `reversal` (-, a parent reopened
  it), `reward_claim` (-, written with its `reward_claims` row) or `adjustment` (a parent's
  correction, with a note). A balance is the sum of the member's deltas
  (`memberPointsBalance()`); there is no stored counter. Nothing updates or
  deletes ledger rows, and `completion`/`reversal` rows are unique per
  completion.
- **Bonus points** (SB-78): a parent gifts a kid points for something that
  isn't a chore by appending one positive `adjustment` row, `note` the reason
  (1-140 characters in the app; the table allows 200) and `created_by` the
  parent. The web app's `giftPoints` (apps/web `src/lib/server/gifts.ts`)
  checks that the actor is an owner or parent, the kid is in their household
  and the amount is a whole number from 1 to 500, because it connects as the
  table owner and skips RLS; the `points_ledger_insert` policy says the same
  for anyone writing as the app role. A gift adds to the balance, so it can be
  spent on rewards, but it does **not** count toward the weekly goal or
  streaks: `weeklyPointsProgress` and the web app's weekly and household
  totals only sum `completion` and `reversal` rows, and streaks are computed
  from completions, never from the ledger. Gift rows carry
  `adjustment_kind = 'gift'` (see below).
- **Adjustment kinds** (`points_ledger.adjustment_kind`, enum
  `points_adjustment_kind`, SB-83): what an `adjustment` row is. `gift` is a
  parent's bonus points (always positive, a check constraint); `carry_over` is
  a balance moved in by a household merge (SB-76, note "Carried over from …");
  `transfer` is a balance moved when a member is removed (SB-84, note "Moved
  from …"). NULL is a plain correction, and every non-adjustment row (a check
  constraint). Code that means "gifts" filters on `adjustment_kind = 'gift'`,
  never on the note. Through RLS a parent may insert only NULL or `gift`; the
  moved-balance kinds come from the household functions. Migration `0027`
  backfilled existing rows from their note prefixes (any other positive
  adjustment became a `gift`).
- **"You got bonus points!"** (SB-83): a kid sees a one-time moment for gifts
  they haven't dismissed yet: their `gift` rows newer than
  `household_members.gifts_seen_at` (NULL: none seen). Several unseen gifts
  share one moment. Dismissing it calls `markGiftsSeen(tx, memberId,
  giftIds)` (`app.mark_gifts_seen`), which moves `gifts_seen_at` forward to the
  newest of the gifts the moment showed, never back, so a gift that arrived
  while it was open stays unseen. It only works for a kid, by someone who can
  act as them (`app.can_act_as_member`): the kid's own login, or a parent on a
  managed kid's profile (the shared device). A parent can't mark a kid with
  their own login, another parent, themselves, or another household's kid.
  The column has no UPDATE grant, so the function is the only way to change it. We chose one timestamp on the member
  over a `seen_at` on each ledger row because the ledger is append-only (no
  UPDATE grant or policy) and "seen up to here" is all the moment needs. The
  trade-off: a gift whose transaction started before an already-seen gift's
  but committed after it would count as seen; gifts are single-statement
  inserts, so in practice they don't overlap.
- **Weekly goal**: `household_members.weekly_goal_points` (default 200), set
  per member by a parent. `weeklyPointsProgress(tx, memberId, weekStart)`
  returns earned / goal / remaining / percent for the progress bar, counting
  only chore points (completions net of reversals). Pass the start of the
  household-local week as an instant.

**Writing.** Neither table has insert policies for the app role (parents can
insert `adjustment` ledger rows). Use the helpers, which call `SECURITY
DEFINER` functions (custom migration `0011`) that check who may act, lock the
chore instance, and write the completion, the ledger row and the rotation
hand-off in the caller's transaction:

- `completeChoreStage(tx, instanceId, stageId)` checks a stage off. Stages
  unlock in order (`StageLockedError`), repeating one is a no-op, and the last
  stage completes the chore in the same call.
- `completeChore(tx, instanceId)` completes a chore without stages ("Mark
  Done"), or a staged one whose stages are all done
  (`ChoreStagesIncompleteError` otherwise). A repeat call returns the existing
  completion with `alreadyCompleted: true` and awards nothing. For a rotation
  chore it also advances the turn (`nextMemberId`).
- `reopenCompletion(tx, completionId)` is parent-only. It marks the completion
  reopened, writes a reversing ledger row (the original stays), and unchecks
  the last stage of a staged chore so it's back to "Complete Chore". The
  instance can then be completed again with a new completion. It returns
  false if it was already reopened. A rotation's turn is **not** moved back:
  others may have had their turn since.

Who may complete: a parent, or someone who can act as the instance's assignee
(themselves, or a managed kid they parent). Chores with no assignee can't be
completed (`ChoreNotAssignedError`).

#### Doing a chore for someone else (SB-74)

Siblings do each other's chores as favours: if Mia takes out Leo's trash, Mia
gets the points, but it was still Leo's chore. `completeChore(tx, instanceId,
{ doneBy })` and `completeChoreStage(tx, instanceId, stageId, { doneBy })`
(`app.complete_chore_instance` / `app.complete_chore_stage` with the optional
`done_by` argument, custom migration `0022`) record who did it. Leaving
`doneBy` out, or passing the assignee, is the old behaviour.

- **Who may say who did it.** Anyone can say they did it themselves
  (`can_act_as_member(done_by)`: their own member, or a managed kid they
  parent, e.g. a parent on Mia's profile), and a parent can record any
  household member. The doer must be in the chore's household
  (`ChoreDoerNotInHouseholdError`, SQLSTATE `CP004`). Being the assignee isn't
  enough to name someone else, so a kid can't hand their points to a sibling.
- **Points go to the doer**, once the favour is approved (SB-79, below; a
  parent recording the doer is approved straight away). The completion's
  `completion` ledger row is the doer's (`creditedMemberId` in the result),
  and a reopen reverses whoever that row credited, so the points come back
  from Mia, not Leo. The ledger checks are unchanged (still `completion`,
  positive).
- **The chore stays the assignee's.** `member_id` is still Leo, and
  `done_by_member_id` is Mia (NULL when the assignee did it; naming the
  assignee stores NULL too). Index `(done_by_member_id, completed_at)` serves
  "chores I did for others".
- **Stages** done as a favour are recorded for the doer
  (`chore_stage_progress.completed_by_member_id`). Points are awarded per
  completion, not per stage, so the chore's points go to whoever checks the
  last stage.
- **Rotation:** the turn advances as usual and Leo is Done Last: the favour
  used up his turn, so the loop doesn't hand his work to Mia twice. The
  completion functions advance the turn themselves after their own check
  (`app.advance_chore_rotation_turn`, internal), because Mia can't act as the
  turn-holder.
- **Streaks:** the period counts as done for Leo, so his streak and the family
  streak don't break. Mia gets the points but no streak credit (it wasn't her
  chore). `resolveDueChores()` reports her as `doneByMemberId` on that day.

#### Favours need approval (SB-79)

Without a check, a kid could grab a sibling's points or use up their rotation
turn. So a favour by someone who isn't a parent waits for the owner of the
chore: when Mia does Leo's chore it's recorded as "Mia says she did it", and
nobody gets points until Leo (or a parent) says it's done. Custom migration
`0024` adds the state and the functions.

- **When it's pending.** `app.complete_chore_instance` / `complete_chore_stage`
  write the completion as `pending` when the doer isn't the assignee and the
  caller isn't acting as a parent. No ledger row, no rotation hand-off;
  `points` in the result is 0 and `approvalStatus` is `pending`. Stage
  progress is still recorded for Mia. Self-completions and a parent recording
  the doer are `approved` straight away, exactly as before.
- **Acting as a profile (`actingAs`).** On the shared device a parent's
  session acts as a managed kid, and the database only sees the parent's JWT.
  So the completion and favour helpers take `actingAs`: the member whose
  profile is open. While it's set (and isn't the user's own member), the
  caller counts as that kid, not as a parent (internal
  `app.favour_actor`): Mia on the tablet gets a pending favour and can't
  approve it herself. The web app passes it whenever a kid profile is active.
  It must be a member the user can act as (42501 otherwise), and on a profile
  only that member or the assignee can be named as the doer.
- **A pending favour blocks the instance.** It's open, so nobody else can
  complete it: a repeat call (including Leo completing it himself) returns it
  with `alreadyCompleted: true` and `approvalStatus: 'pending'`. Leo approves
  or declines it instead. Completing it himself doesn't silently decline
  Mia's favour: that would let him take the points and skip the "ask a
  parent" route.
- **Deciding** (`decideFavour(tx, completionId, approve, { actingAs })`,
  `app.decide_favour`):
  - The assignee decides a pending favour (their login, or a parent on their
    managed-kid profile), unless the doer has asked a parent
    (`FavourEscalatedError`, CP006).
  - Any parent in their own view decides a pending favour, or overrides the
    assignee's decline. A parent's decision is final: once a parent decided,
    deciding again (parent or assignee) changes nothing.
  - The doer never decides their own favour, and nobody else can (42501).
    Nobody outside the household can see it (P0002).
  - **Approve** writes the doer's `completion` ledger row (the points copied
    when it was done) and advances a rotation turn if it's still the
    assignee's (if a parent skipped them meanwhile, the turn stays put).
    Stages a decline cleared are checked again for the doer.
  - **Decline** marks it `declined` and unchecks the stages the doer checked
    (the assignee's own checks stay), so the chore is open again for Leo.
  - Deciding the same way twice does nothing (`changed: false`).
  - Approving a declined favour after the chore was completed again fails
    with `FavourSupersededError` (CP007).
- **Asking a parent** (`escalateFavour(tx, completionId, { actingAs })`,
  `app.escalate_favour`): only the doer. On a pending favour it sets
  `escalated_at`; on one the assignee declined it goes back to `pending`
  with `escalated_at` set (CP007 if the chore was completed again since). From
  then on only a parent decides it. A parent's decline can't be escalated
  (`FavourDecidedByParentError`, CP008). Asking twice changes nothing.
- **Columns.** `decided_by_member_id` / `decided_at` record the latest
  decision: the assignee (also when a parent tapped it on the assignee's
  profile) or the parent. A decline by the assignee is the only one the doer
  can escalate (`decided_by_member_id = member_id` and no `escalated_at`).
  For a favour that was declined and then escalated, they still name the
  assignee until a parent decides.
- **Races.** Both functions lock the chore instance, then the completion
  (the same order as completing), so an assignee and a parent deciding at
  once take turns, and the second sees the first's decision. Either order
  ends with the parent's decision. The unique index still guards a second
  open completion.
- **Reopening** only applies to approved completions (`NotAFavourError`,
  CP005, for a pending or declined favour: decline it instead).
- **Streaks** count only approved completions. Approving later still counts
  for the period the chore was done in, since streaks go by `completed_at`.
- **Edge cases.** If the doer leaves the household while their favour is
  pending, approving it marks the chore done but credits nobody. A parent who
  is also the assignee decides as a parent, but their decline counts as the
  assignee's, so the doer can still ask another parent.

### Skips and reminders

The Overview's parent-only **Skip** and **Remind** actions (SB-29) each leave
a log row, so the Overview can show "reminders or skips".

- `chore_skips`: one row per skip, unique per (chore, period, member) so a
  double tap or a second parent adds nothing. A rotation skip moves the turn
  on with `advanceRotation(..., { outcome: 'skipped' })` (no completion, no
  points, Done Last unchanged) and records whose turn it was; it's refused
  once stages are under way. A personal chore is marked skipped for
  `period_start`, drops off the Overview for that period, and `householdStreaks`
  counts that period as skipped instead of missed. Keyed by `period_start`, not
  an instance, because instances are created lazily.
- `chore_reminders`: one row per nudge (chore, assignee, `created_by`,
  `created_at`). MVP delivery is in-app only: the assignee's Today screen
  shows undismissed rows as a banner. There's no push or email; that would be
  a separate ticket. The web app sends at most one per assignee and chore every
  10 minutes.

Both are readable by household members and insertable by parents. A reminder
can only have `dismissed_at` changed, by its assignee or a parent (a column
grant plus the update policy). The web app writes them as the table owner
after its own parent check.

### Rewards

Parents keep a catalog of `rewards` (SB-27); kids spend points on them (the Rewards
Shop screen is SB-43).

- **Kinds**: `personal` rewards cost `cost_points` of the member's own points.
  `family_milestone` rewards unlock for everyone once the household has earned
  `cost_points` this week (completions net of reversals). Milestones are never
  claimed and never repeatable (a check constraint).
- **Status** (`rewardStatuses()`): `earned` (balance >= cost, or the milestone is
  reached), `claimed` (a non-repeatable reward the member already claimed),
  `next_up` (the closest unreached milestone), otherwise `locked`.
- **Claiming** is `insertRewardClaim()` (`@chore/db/claim-reward`, wrapped by
  the web app's `claimReward()`): one SQL statement checks the balance and the
  claim limit, then inserts the `reward_claims` row and a negative
  `reward_claim` ledger row (noted with the reward's title) together. Those
  checks run against the statement's snapshot, so what holds under concurrency
  is in the database: `reward_claims.single_use` (copied from
  `NOT rewards.repeatable`) has a partial unique index, so a non-repeatable
  reward is claimed once per member even when taps race; and a trigger on
  `points_ledger` locks the member's row, re-sums the balance and raises
  `RW001` if a claim would take it below zero (`claimFailure()` maps both
  errors). The claim copies `reward_title` and `cost_points` so edits don't
  rewrite history.
- **Removing a reward** archives it (`rewards.archived_at`): it leaves the
  catalog and can't be claimed or edited, but its claims stay as the record of
  what was redeemed. `reward_claims` references rewards with RESTRICT, so a
  reward with claims can't be hard-deleted.
- **Household week**: points count by the week of the *completion*, so a
  reversal of an old completion doesn't lower this week's total.
- **RLS**: members read `rewards` and `reward_claims`; parents write `rewards`.
  `reward_claims` is select-only for the RLS role (writes use the owner role).

### Streaks

Streaks (SB-28) are computed on read from `chore_completions`; nothing is
stored. `householdStreaks(tx, householdId)` loads the rows and returns the
family streak, each member's streak, and the per-day due chores behind them
(`due`, for day-by-day views such as the Streak tab's week); the math is pure
and lives in `src/streaks.ts`.

- **A member's day qualifies** when they completed every chore due to them
  that day. A streak is consecutive qualifying days ending today. Today not
  being done yet doesn't break it; an earlier miss does.
- **Neutral days.** A day with nothing due, or only skipped chores, or a
  miss covered by a parent's exception, neither extends nor breaks a streak.
- **Family streak:** consecutive days where every member qualified. Members
  who were excused or had nothing due that day are ignored, and at least one
  member must have qualified. The result also counts the exceptions used
  inside the streak ("5 Days · 1 exception").
- **What is due.** Daily chores each day, `weekends` chores on Saturdays and
  Sundays, selected weekdays on those days, and `weekly` chores on Sunday.
  N-week windows and monthly chores count on their final day, regardless of
  an earlier display due date. Intervening days do not count as misses. A due period with no
  `chore_instances` row is missed (attributed to `chores.assigned_member_id`;
  a rotation chore with no row has no known turn-holder and is left out).
  Periods that ended before the chore was created don't count.
- **Favours.** A chore someone else did for its assignee (SB-74) counts as
  done for the assignee; the doer gets the points but no streak credit. Only
  once it's approved (SB-79): a pending or declined favour doesn't count.
- **On time.** A period is done only if an open completion's local date falls
  inside it, so finishing yesterday's chore today doesn't rescue yesterday.
  Reopened completions don't count.
- **Time zone.** Days are local dates in `households.timezone` (an IANA name,
  default `UTC`; check with `isValidTimeZone()` before saving). A completion at
  11:30 PM Chicago time belongs to that day, not the next UTC day.
- **Skips and exceptions aren't stored yet.** `householdStreaks()` takes
  `skippedInstanceIds` and `exceptions` options; the Overview Skip (SB-29) or
  a parent-exceptions feature should persist them and pass them in.
- Walks back at most `lookbackDays` (default 365) days, so a longer streak
  reads as that many. If it ever gets slow, persist it then.

## Row-level security

Every domain table has RLS enabled, with policies for the `authenticated_backend`
role. Access follows household membership and role:

| Table                   | Read                  | Write                                                                                   |
| ----------------------- | --------------------- | --------------------------------------------------------------------------------------- |
| `households`            | members (and creator) | anyone can create one (and becomes owner); owners update/delete                         |
| `household_members`     | members (removed rows too, for history) | owners add/change/remove anyone; parents add managed kids and change/remove kids and edit their own profile; anyone can leave; removed rows can't be changed; removing (SB-84) goes through `app.remove_household_member`; `gifts_seen_at` only through `app.mark_gifts_seen` (SB-83) |
| `household_member_pins` | the parent themselves | the parent themselves                                                                   |
| `household_invites`     | parents               | parents invite kids, owners invite parents; delete to revoke; accept via `app.accept_household_invite` (or `app.merge_household_via_invite`) |
| `chores`                | members               | parents; `assigned_member_id` must be a member of the same household                    |
| `chore_stages`          | members               | parents                                                                                 |
| `chore_instances`       | members               | any member can start a period (insert); parents update/delete                           |
| `chore_stage_progress`  | members               | members check off stages as themselves; parents for anyone in the household; uncheck (delete) the same way |
| `chore_rotations`       | members               | parents; the turn moves through `app.advance_chore_rotation` (members for their own turn, parents for anyone) |
| `chore_rotation_members`| members               | parents                                                                                 |
| `chore_completions`     | members               | nobody directly; written by `app.complete_chore_instance` / `complete_chore_stage` / `reopen_chore_completion` (a doer other than the assignee: themselves, or anyone in the household for a parent), and `app.decide_favour` / `escalate_favour` for a kid's favour (the assignee or a parent decides, never the doer; only the doer asks a parent) |
| `points_ledger`         | members               | append-only; parents insert `adjustment` rows (kind NULL or `gift`), completions and reversals come from the functions above |
| `rewards`               | members               | parents                                                                                 |
| `reward_claims`         | members               | nobody directly; written by `insertRewardClaim()` with its ledger row                    |

Column grants stop the app from changing a member row's `id`,
`household_id`, `user_id`, or `joined_at`; `weekly_goal_points` can be changed
(by parents, through the member update policy).

Use these in routes and server code (inside `withAuth`) to check roles up
front; RLS enforces the same rules either way:

```ts
import { isHouseholdParent, requireHouseholdParent, currentMemberId, canActAsMember } from '@chore/db/rls';

await db.withAuth(token, async (tx) => {
	await requireHouseholdParent(tx, householdId); // throws NotHouseholdParentError
	// ...parent-only mutation
});
```

| SQL helper (`app.*`)          | TS helper                | True when / returns (removed members never count, SB-84)             |
| ----------------------------- | ------------------------ | -------------------------------------------------------------------- |
| `is_household_member(h)`      |                          | the user is a member of `h`                                          |
| `is_household_parent(h)`      | `isHouseholdParent`      | the user is an owner or parent in `h`                                |
| `is_household_owner(h)`       |                          | the user is an owner of `h`                                          |
| `current_member_id(h)`        | `currentMemberId`        | the user's member row id in `h`, or NULL                             |
| `can_act_as_member(m)`        | `canActAsMember`         | `m` is the user's own row, or a managed kid in a household they parent |
| `is_member_id_in(h, m)`       |                          | member `m` belongs to `h`                                            |

Postgres identifies the user from the verified Neon Auth JWT. Roles and
functions that drizzle-kit can't manage are in hand-written migrations:
`0000_rls_prereqs.sql` creates the role and the `app.*` helper functions
(`app.current_user_id()` reads `sub` from `request.jwt.claims`).
`0002_rls_grants_and_triggers.sql` adds grants and the trigger that makes a
household's creator its owner. `0003_member_rls_helpers.sql` adds the
member/parent helpers, and `0005_rls_grants_invites_triggers.sql` adds the
column grants and `app.accept_household_invite`. `0004` is generated by
drizzle-kit but hand-ordered so existing data migrates (`member` becomes
`kid`; `chores.assigned_to` user ids become `assigned_member_id` member ids).
`0006_chore_types_points_frequency_stages.sql` (SB-24) is generated, with the
`chores (id, household_id)` unique constraint moved before the composite FKs
that need it and explicit grants added at the end. Existing chores become
personal, daily, 10-point chores.
`0008_chore_rotations.sql` (SB-25) is generated, with the new
`household_members (id, household_id)` unique constraint moved before the FK
that needs it, the position unique and the current-turn FK made
`DEFERRABLE INITIALLY DEFERRED`, and grants at the end.
`0009_chore_rotation_turns.sql` is hand-written: `app.advance_chore_rotation`,
the hand-off triggers, and the commit-time rotation check.
`0022_chore_completions_done_by.sql` (SB-74) is generated for the
`done_by_member_id` column, then hand-written: it replaces the 0011 completion
functions (drop and create, since they gain a `done_by` argument) and moves
the turn move out of `app.advance_chore_rotation` into an internal function.
`0023_household_merge_via_invite.sql` (SB-76) is hand-written (`drizzle-kit
generate --custom`, so the snapshot is unchanged): `app.merge_household_via_invite`,
and the invite checks moved out of `app.accept_household_invite` into the
internal `app.claim_open_invite`, which both call (accept's behaviour is
unchanged).
`0024_chore_completions_favour_approval.sql` (SB-79) is generated for the
`approval_status` enum and columns, the rebuilt open-completion index (a
declined favour doesn't count as open) and the reopen check, then
hand-written: the completion functions take `acting_as` and write a kid's
favour as `pending` (drop and create again, since their arguments change),
plus `app.decide_favour`, `app.escalate_favour` and the internal
`app.favour_actor`, and `app.reopen_chore_completion` refuses anything not
approved.
`0026_remove_household_member.sql` (SB-84) is generated for `removed_at`, the
relaxed managed-is-kid check, the removed-detached check and the update
policy, then hand-written: the `app.*` member helpers, `check_chore_rotation`,
`accept_household_invite` and `merge_household_via_invite` again with removed
members filtered out, and `app.remove_household_member`. (It's numbered 0026
because SB-83 was taking 0025 in parallel; SB-83 then moved to `0027` to run
after it, so there is no `0025`.)
`0027_gift_seen_and_adjustment_kind.sql` (SB-83) is generated for
`household_members.gifts_seen_at`, the `points_adjustment_kind` enum and
column, its check and the narrowed `points_ledger_insert` policy, then
hand-written: the backfill from note prefixes, `app.merge_household_via_invite`
and `app.remove_household_member` again (as in `0026`, except that their
moved-balance rows are `carry_over` and `transfer`) and `app.mark_gifts_seen`.
`0029_household_calendar_tokens.sql` (SB-101) is generated for
`household_calendar_tokens`, with grants added at the end. It's numbered 0029
because drizzle-kit names a migration after the journal's entry count, and
with no `0025` that proposes `0028`, which `0028_stage_points` already has (and
it would overwrite `0028_snapshot.json`). After `generate`, check the new
file's number and move its snapshot to match.

### Calendar feed token (SB-101)

`household_calendar_tokens` holds one secret per household, behind the
calendar subscription link `/calendar/<token>.ics`. Calendar apps fetch the
feed with no login, so the token is the credential. It's a separate table,
not a column on `households`, because every member can read their household
row, and kids shouldn't see the link: RLS lets only parents read or change it.
It's stored as the token itself (not a hash) so a parent can copy the link
again later. `createCalendarToken()` / `isCalendarToken()` are in
`src/calendar-token.ts`. The feed route runs on the owner connection, so RLS
doesn't apply to it; regenerating replaces `token`, which stops the old link.

Each member also gets their own link (SB-105), `/calendar/<member id>/<member
token>.ics`, with only the chores they have. The member token isn't stored:
`memberCalendarToken()` signs the member id with the household token (HMAC), so
it can't be turned back into the household link, and regenerating the
household token stops every member's link too. Removed members' links stop
working.

**Two connection strings** (see `.env.example`):

- `DATABASE_URL` uses `neondb_owner`, which has `BYPASSRLS`. Use it only for
  migrations and admin work.
- `DATABASE_AUTHENTICATED_URL` uses `authenticated_backend`, so RLS applies. Use
  it for everything a user does. The role is created without a password; on a
  new branch, set one with the owner connection
  (`ALTER ROLE authenticated_backend WITH PASSWORD '...'`) and put it in `.env`.
  Never commit it.

Query as a user with `withAuth`. It verifies the JWT against Neon Auth's JWKS,
then runs your callback in a transaction with the claims set:

```ts
import { createAuthenticatedDb } from '@chore/db/rls';
import { chores } from '@chore/db';

const db = createAuthenticatedDb({
	connectionString: process.env.DATABASE_AUTHENTICATED_URL!,
	authUrl: process.env.NEON_AUTH_URL!,
});

// token: from authClient.token() or the set-auth-jwt header
const mine = await db.withAuth(token, (tx) => tx.select().from(chores));
```

With no claims set, `app.current_user_id()` is NULL, so every policy denies
access.

### Smoke test

```sh
pnpm run test:rls
```

This runs against the branch in `.env`, so use a dev branch. It signs up four
throwaway users through Neon Auth and marks them verified. It then gets real
JWTs and checks that each policy allows or denies correctly: an owner, a
parent and a kid who join by invite, a managed kid, PINs, and that every
parent-only mutation fails when the kid runs it. For chores it covers stages
(parents only), starting a period's instance (once per period), checking off
stages as yourself or for a managed kid, the next period starting empty, and
that a non-member sees none of it. For rotations it covers setting one up in
a transaction, rejecting fewer than 2 eligible members and exclusions
without a reason, a kid completing their own turn (but not someone else's,
and not skipping), refusing a stale double advance, skipping an excluded
member, wrapping (Loop Reset), a parent's skip leaving Done Last alone, and
excluding the member whose turn it is. For favours (SB-74) it covers a kid
doing a sibling's chore, rotation turn and stages (points to the kid, the
chore and turn still the sibling's), a parent recording the doer, reopening
taking the points back from the doer, a kid naming someone else, and a member
of another household refused as the doer. For favour approval (SB-79) it
covers a kid's favour staying pending (no points, no rotation hand-off) until
the assignee approves on their profile, a favour recorded on a kid's profile
being pending even with a parent signed in, the doer, a sibling and another
household refused as deciders, the pending favour blocking the assignee
completing it, reopening refused while pending, decline then "ask a parent"
then a parent's approval (and the assignee unable to overturn it), a
parent's decline being final, and the assignee and a parent deciding at
once. For merging a household on invite
accept (SB-76) it covers a non-owner, the wrong email, someone else's
household id, the invite's own household, the combined kid limit, a merge
rolled back with its transaction, and a successful merge (roles, the
carried-over balance and its ledger row, the old household gone). For
removing a member (SB-84) it covers a non-member, a kid, a parent on a kid
profile, self-removal, a parent removing a parent or the owner and bad points
recipients all being refused; a parent removing a duplicate managed profile
and moving its points (the ledger pair, the rotation turn handed on, today's
instances reassigned or unassigned and yesterday's kept, the pending favour
declined, the reminder dismissed, the device profile cleared, the row still
readable but no longer assignable, editable or removable); a kid with a login
losing access at once; and an owner removing a parent who can then be invited
back. For the bonus points moment (SB-83) it covers gifts being unseen until the kid
dismisses them, carry-over and transfer rows never counting as gifts, the adjustment kind
checks and insert policy, a parent marking a managed kid's gifts seen but not
those of a kid with a login, their own or another household's kid, nobody
setting `gifts_seen_at` directly, another member's
gift ids being ignored, and the marker only moving forward. It also checks the FKs and
the one-row-per-user constraint. It deletes everything it created when it
finishes.

## Frequency changes

Changing a chore's frequency or repeat parameters takes effect after its current
occurrence window ends, using the household's local date. On a day when it does
not occur, the change starts at the next scheduled occurrence. The edit form
shows the requested schedule; Today and completion actions keep using the
schedule in effect for that period.

`chores.frequency_history` stores closed schedule eras (exclusive `until` dates,
frequency, repeat parameters, and due weekday). The ordinary columns hold the
latest requested schedule, which follows the final era. Editing again before a
pending change takes effect replaces that pending schedule without moving its
boundary. History is retained for streaks and calendar feeds.

A first weekly, multiweek, or monthly window can start partway through its
natural window. Its instance key is clamped to the effective date and its end
remains the natural window's end. For example, daily → weekly edited Wednesday
keeps Wednesday's daily instance, then uses Thursday–Sunday followed by normal
Monday–Sunday weeks. Due dates earlier than that first start move to the start.

Migration `0031` adds the history column and makes member removal use historical
period ends. The PR Neon workflow runs `scripts/frequency-change-smoke.ts` after
migrations to check SQL and TypeScript agree, without writing household data.

## Unit tests

```sh
pnpm run test:unit
```

## Type checking

```sh
pnpm exec tsc -p .
```

`skipLibCheck` is on in `tsconfig.json` because TypeScript 7 reports errors
inside drizzle-orm's own type definitions. You can remove it once drizzle's
typings are compatible.
