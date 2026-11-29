<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Keep speech transcription aliases in the shared speech matcher and personal-item factory, with English aliases in `altEn` and Portuguese aliases in `alt`, so every practice path uses the same tolerance without accepting the wrong response language.
- Score short words by plain similarity plus a shared Portuguese-speaker phonetic key (`phoneticKey`) and curated variants; never artificially downgrade short answers, so accented but correct speech is not rejected.
- Lessons always unlock the next topic; hesitant words are scheduled as red for the optional review route instead of a blocking confirmation round.
- Spaced repetition lives in `applyAnswer` (Leitner boxes `SR_INTERVALS`, `due` date) and `reviewIds` (red first, then due); grammar "why" notes are local regex rules in `src/lib/explain.ts` — no external AI, so the app stays offline.
- Voice mirror recordings remain temporary object URLs; only explicitly saved voice capsules persist as Blobs in device-local IndexedDB, never uploaded, to keep offline comparison private. Win screens use Celebrate.
- Use the shared Mentor component for mascot interactions and its local progress notebook; cache its CDN asset pointers with the offline worker so every surface uses the same art and saved notes.
- Mic capture goes through `useVoiceCapture`: SpeechRecognition gets exclusive mic access (never run getUserMedia/MediaRecorder alongside it — on phones it causes instant no-speech); continuous only on desktop, single-sentence on mobile; pt-PT falls back to pt-BR; failures show keyboard/diagnostic exits instead of counting as wrong.
- Session meaning teaching (`sayPt`) uses the localized Portuguese translation and `speechLang` for automatic and replay audio; cancel pending step audio on transitions so English cannot leak into the meaning step.
- Keep first-visit presentation in the shared Shell guide and local `guidesSeen`; permanent practice instructions use shared `lessonInstruction` and cancellable `speakSequence` so Portuguese guidance never overlaps English examples or microphone capture.
- Resolve TTS voices centrally in `speech.ts`, awaiting `voiceschanged` for Portuguese and cancelling pending voice listeners with the speech run; report missing Portuguese voices through the shared Shell alert instead of an unrelated default voice.
- Acquire the shared microphone lease for both recognition and MediaRecorder, releasing after hardware stops, so capsules cannot steal the microphone from an exercise.
- Keep game rewards in the existing device-local progress collection, claiming each run achievement once and merging collectible vocabulary through bookWords; pause timed games while a reward chest is open.
- Render affective reactions through Mentor and shared mentor-reactions rules without replacing official mascot artwork or interrupting step audio.
- Accounts use Cloud email/password auth: phone sign-ups use the derived address from `phoneLogin` (country dial code + number) and every password goes through `authPassword`, so any password works and phone accounts need no SMS; auto-confirm is on because sign-up must enter the app immediately.
- Signed-in pages live under `src/routes/_authenticated/` (index.tsx keeps its own ssr:false gate); gates use `signedInUserId`, which trusts the saved session when offline so the offline app keeps opening.
- Device progress, personal objects and warm-up keys use `local-account.ts` account-ID namespaces; voice capsules use per-account IndexedDB databases, and identity changes invalidate stores and remount the route subtree before rendering, so switching accounts cannot expose previous learner state or audio previews.
- Progress syncs through `cloud-sync.ts` to `user_progress` (one jsonb row per user), merged with `mergeProgress`; explicit sign-out saves successfully before purging account storage and capsules, so unsynced learning is not silently lost.

- Administration uses authenticated server functions plus database-enforced roles in a separate table; never trust client state or signup metadata for privileges, so direct calls cannot bypass authorization.
- Student access flags stay separate from synced learning progress; admins alone write them, so merging device progress cannot grant privileges.
- Record student visits with a server-timestamped, owner-bound RPC on session startup and foreground/reconnect; distinguish actual visits from practice dates and progress-sync writes.
- Speech scoring: `matchKind` "close" (recognisable attempt, by spelling or `phoneticKey` similarity) counts as correct in lessons and dialogs, because learners must not be blocked by accent or transcription slips.
- `listen()` silently retries transient network failures while online and uses on-device recognition (`processLocally`) offline when the engine offers it; only persistent failures reach the learner.
- Lesson hands-free turns open recognition only after a cancellable TTS sequence finishes or fails (a silent device must not stall the lesson); mic failures retain manual controls rather than restarting denied permissions.
- TTS must survive Android quirks: wait briefly after cancel(), re-speak an utterance that never starts, and speak Portuguese by language tag when getVoices() is empty.
- Animate full-body mascot parts from clipped official artwork in ArticulatedMascot; preserve its identity and use native speech events for mouth activity.

- Session and dialogs are hands-free by default: one tap (`unlockHandsFree`) unlocks audio per visit, then speech → `AUTO_MIC_DELAY` → auto capture → spoken feedback → auto advance; silence/miss policy lives in `src/lib/handsfree.ts`, and only a denied mic falls back to manual controls, so the flow never stalls on transient failures.
- Referrals: `profiles.referral_code` plus `referrals` rows written only by the `handle_new_user` trigger from signup metadata `ref`; invitees are read through the `my_referrals()` security-definer RPC so referrers never get broad profile access.
- Daily greeting rules live in `src/lib/greeting.ts` (once per day via `greetedDay`).
- Payment reviews use DB transactions to keep access in sync.
- Partner commissions are created only by the payment-approval trigger (skipping admin referrers) and become available 24h later via `available_at`; balances, withdrawals and admin cash are computed by security-definer RPCs, so clients can never write money rows directly.
- Paid plans expire via `student_access.plan_expires_at` (3 months from approval/admin grant), checked inside `my_plan()`, so no scheduled job is needed.
