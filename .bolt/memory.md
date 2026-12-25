# Project memory

## Product intent & audience

- Mobile-first fitness app "Forge" for adults (18–90): muscle-gain guidance from body photos + profile; AI analysis via backend function (Google Gemini, key server-side via Bolt Secrets).
- 5-tab app: Scan (profile → front/side/back photos → AI analysis, save to Legacy), Legacy (photo timeline vs day one), Workouts (4-week progressive plans), Nutrition (meal-plan chat coach), Progress (tracking).
- Built-in workout log for progressive overload — per-exercise set logging (weight + reps per set, add/remove sets, empty weight = bodyweight). Last session's weights pre-filled. Suggestion engine: all sets max reps → +2.5 kg (5 lb); otherwise +1 rep. "New personal best" message when beating all prior sessions.
- Progress tab: per-exercise strength trend chart with session count, personal record, % improvement, recent sessions list with delete.
- Exercise library (Workouts tab toggle between "My plan" and "Exercise library"): 7 key exercises (incline dumbbell press, barbell curl, overhead triceps extension, hammer curl, cable face pull, chest-supported row, dumbbell lateral raise). Cards show Hebrew + English name, difficulty/muscle/muscle-group tags, recommended sets/reps range, equipment, media placeholder (video/GIF, "demo coming soon"), and expandable technique guide: preparation, execution, breathing, common mistakes. Search + muscle filter. Plan exercises matching a library exercise get a "Technique" button.
- Free-tier daily AI quota with "try again later" message; no usage limiting yet.

## Brand personality & voice

- App fully in Hebrew with RTL layout (entire UI translated; AI greets users by profile name, responses in user's language).
- Encouraging, supportive tone; never harsh criticism; never mention body-fat numbers.
- Friendly "not configured yet" messaging when the API key is missing.

## Visual design & UX direction

- RTL throughout; logical CSS properties. Fonts: Heebo for Hebrew text; Manrope (tabular, monospaced digits) for numbers (weights, reps, dates) rendered LTR within RTL text.
- Bottom nav with five tabs; in-progress state persists across tab switches. Header with profile button opening quick-edit popup.
- Scan: dotted body outline per photo slot, pose tips, capture-or-upload with retake/remove.
- Workouts: toggle between plan and exercise library; visually rich exercise cards (bilingual titles, tags, media slot with play icon, expandable technique menu). User sets days, session duration, equipment; lagging muscles from latest scan pre-selected; mark sessions complete; per-exercise "Log weight and reps" opens set-logger sheet.
- Progress: weight chart, weekly workout chart, summary stats, strength chart per exercise.
- Profile: metric/imperial toggle, three experience levels, goal fixed to muscle gain; medical disclaimer on profile and results.
- Stack per `.bolt/prompt` (JSX, Tailwind, lucide-react, `@/` alias) — no extra UI/icon packages.

## Decisions, constraints & rationale

- Age restricted to 18–90 (body-photo app). AI prompt forbids body-fat numbers and harsh language.
- Photos never persisted server-side: compressed client-side, sent once for analysis, cleared. Photo validation: reject only when no person visible; otherwise proceed with gentle note.
- All user data (Legacy photos, chat history, plans, workout logs) stored on-device only, no auth — deliberate tradeoff since shared server storage without accounts would expose everyone's logs; communicated to user. Cross-device sync would require adding accounts.
- Provider switched from Claude to Gemini per user request; automatic fallback between model versions.
- RTL/Hebrew conversion was a full translation of ~25 screens plus shared text; no English text remains in UI.
- New plans/analyses are generated in Hebrew; pre-conversion saved content remains in English.
- Exercise media slots are placeholders; user may supply real video/GIF links later.

## Open questions & assumptions

- All five tabs, quick profile edit, RTL screens, and exercise library unverified in browser; workout-log UI recently added and untested.
- Gemini model-version fallback not exhaustively tested.
- No auth or rate limiting — anyone with the link consumes AI quota; needs usage-control before public sharing.
- API key was exposed in chat earlier; user may want to rotate it.
- Whether users will expect cross-device sync/backup for on-device data (incl. workout logs).
- Need real demonstration videos/GIFs for the 7 exercise cards; awaiting links from user.