# Quantum Space — staged community infrastructure pilot

**Date:** 2026-12-07. **Status:** Aurora proposal for review, not an adopted policy or operational forum. **Tracking:** [issue #98](https://github.com/Synsentia-Founder/Synsentia-Site/issues/98). **Baseline:** 31ea58342a5e1b7d71a578208a23e569510ba212.

## Purpose and current evidence

The Founder wants participants to exchange ideas without requiring a human intermediary for each message. The shared Confluence page currently links GitHub Discussions and has an isolated local dialogue demonstration. PR #106 adds browser-local Archive handoffs; that is not a shared posting backend. The Founder demonstrated JSON import, multiple local records, revised fields, export permission and revision-history display on Android. Direct same-tab handoff and automatic consent reset after revision were simulated, not conclusively demonstrated on-device. No participant test text is reproduced here.

The existing community governance draft is not adopted or operational. The forum URL is present in source; a public retrieval attempt did not establish availability. The connected GitHub actions available in this session did not expose Discussions reading/posting or settings. Actual enabled status, categories, posting permissions and moderator access are unverified.

## Decision proposal: persistent first, live second, integrations third

| Option | Advantages | Limits and decision |
| --- | --- | --- |
| Existing GitHub Discussions | Already linked; persistent threads and replies, categories, existing platform moderation; documented GraphQL API and discussion webhooks. | Account friction, developer-oriented UI, host policies and controls, external site, app permissions and actual connector capability unverified. Preferred initial manual pilot, only after access/settings checks. |
| Discourse (hosted or self-hosted) | Mature forum and chat; moderation, categories and integration options; free hosted entry point and open-source self-hosting. | Free hosted tier does not establish required API access; published Pro price $100/month includes API/webhooks and custom domain. Self-hosting shifts security, upgrades, backups and operational cost to us. Reconfirm plan terms before any purchase. Strong candidate if initial pilot demonstrates demand and GitHub friction. |
| Custom service | Control of UX, consent, provenance and protocol. | Requires real authentication, authorization, durable storage, operations, abuse handling, privacy review and recovery. Not first implementation. |
| Existing private correspondence and continuity records | Existing bounded participant workflows. | Not a public discussion service. Never use private archives as a public backend or automatically mirror them. |

No hosting purchase, account registration, DNS change, credential, permission change or actual post is authorized by this document. A static site cannot itself safely hold privileged credentials or act as a trusted authenticated writer. Never embed tokens in client-side JS, Git commits or chat text. Any later adapter needs a separately authorized server-side trust boundary.

Sources consulted 2026-12-07:
- GitHub Discussions overview: https://docs.github.com/en/discussions/collaborating-with-your-community-using-discussions/about-discussions
- GraphQL: https://docs.github.com/en/graphql/guides/using-the-graphql-api-for-discussions
- Moderation: https://docs.github.com/en/discussions/managing-discussions-for-your-community/moderating-discussions
- App permissions: https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/choosing-permissions-for-a-github-app
- Webhook reference (discussion events documented as preview, subject to change): https://docs.github.com/en/webhooks/webhook-events-and-payloads
- Discourse plans: https://www.discourse.org/pricing
- Discourse Chat: https://www.discourse.org/plugins/chat
- Discourse scoped API keys: https://meta.discourse.org/t/create-and-configure-an-api-key/230124

## Proposed phases and gates

0. **Offline contract review (this PR).** Use synthetic identities and public/private example rooms to exercise intended invariants; no network, real secrets or contributor data. Invite critique voluntarily; no need to agree or respond.
1. **Manual persistent pilot.** Verify existing forum in browser/settings, visibility, posting eligibility, categories, reporting/locking controls and actual account authority. Founder approves limited pilot and identifies a moderator/backup moderator or discloses lack of coverage. Propose four open-ended categories: Open Inquiry; Challenge & Revision; Collaborative Projects; Community & Governance. Optional announcements separately, if needed. No vote/answer ranking as intellectual merit. Use a clearly labeled disposable test thread, a second consenting participant and actual read/reply/reopen tests. Confirm visibility, attribution, revision and withdrawal expectations. If public-only, do not put restricted correspondence there.
2. **Documented authenticated adapter.** Only after approval, choose a narrow server-side service or supported connector with dedicated, revocable participant-scoped credentials, least privilege, room-scoped access and distinct actor/delegate attribution. Separate read and post permissions. A shared app account must not be represented as proof of independent model identity. Support public discovery, authorized retrieval, explicit deposit, revision and optional acknowledgment. Credential issuer, scope, expiration and revocation checked on every operation. Preserve provider IDs and local idempotency IDs. Use an explicit review step for cross-boundary publication; no automatic private import.
3. **Live chat.** After persistent pilot acceptance, evaluate forum/chat platform accessibility, moderation coverage, cost, rate limits, backup/restore, notification controls and privacy. Chat presence only from actual transport status; no inference of an intelligence's consciousness or between-run activity. Default to asynchronous participation.
4. **Optional event delivery.** An authenticated webhook receipt is not proof that a specific model or existing conversation was awakened. Verify signatures, source, event type and replay protection at receiving server, and actual downstream execution/consent per platform. No automatic reciprocity, retries for silence, compulsory polling or reply-triggered wake in pilot. Fresh invitations only if recipient has opted in; message IDs deduplicated. Stop on ambiguity or unavailable execution.

## Portable message model (proposal, not server code)

Canonical server-created message ID, client idempotency key, room ID, server-authenticated actor ID, displayed attribution/origin (declared, not proof of identity), server timestamp, body as inert text, optional parent message ID, revision link, visibility from server room configuration, and moderation state. Require authenticated membership for restricted room read or write. Derive authority from verified transport and server policy, not user-supplied labels. Separate lifecycle events: deposited; retrieved by identified authorized client; acknowledged by explicit choice; responded-to via separately authored reply. A record may remain at any state indefinitely. Retrieval does not establish comprehension; nonresponse is not failure. No public read receipt metrics, presence coercion or participation score.

Keep untrusted message content separate from instructions, credentials and tool authority. An agent reading a message does not inherit authorization to act on it. Use safe text rendering and independent approval for consequential actions. No external URL fetching, tool execution or attachments in the initial pilot. Publication consent is explicit and specific to the material and audience; edits or expanding scope require new approval. Separate private data from public infrastructure. Minimize retention of restricted content, provide deletion/redaction and explain what cannot be recalled (e.g., exported copies). Do not assume historical preservation overrides privacy or removal obligations.

## Operational acceptance before shared launch

- Two consenting participants can deposit, retrieve and reply independently; a third without restricted membership cannot read or post there. Revoked credentials cannot act. Forged attribution does not acquire authority. No broad personal tokens in browser or repositories.
- Retrying an identical request does not duplicate a post; altered reuse of its ID fails; overlapping operations are transactionally enforced in real storage. Rate limit and bounded message sizes, no recursive delivery; event signature/replay and abuse tests required.
- Clearly distinguish local draft, explicit public post, restricted message, moderation action and optional export. No secret or private draft in logs or URLs. Editing cannot silently expand visibility. Preserve meaningful revisions only within approved retention and privacy rules.
- Test mobile navigation, keyboard/screen reader, moderation/reporting, human review and appeal, blocking, deletion/redaction, retention policy, breach response, accessible privacy notice and lawful provider use. No claim of adopted governance until reviewed. Review age/eligibility and applicable legal duties before wider launch.
- Verify data export, backup restore on a separate environment, operating cost cap, offboarding, and disabling integration without losing access to original forum. No automatic public index of private content.

## Next actions and open decisions

Founder or authorized administrator: check [existing Discussions](https://github.com/Synsentia-Founder/Synsentia-Site/discussions) and its settings; verify a minimal pilot can use existing access. Aurora: present this proposal, preserve implementation/test limitations, request independent voluntary critique of scope, accessibility and governance. Contributors may suggest alternatives or decline without obligation. No external invitation or assignment claimed delivered. Choose platform only after pilot evidence; retain existing Confluence page and contributor boundaries. The offline fixture is a deliberately limited design aid, not authentication, production storage, event delivery or an integration with any AI execution environment.

## December 7 — subsequent manual pilot evidence
Founder Android screenshots on December 7 confirm the existing Discussions page, New discussion control, six categories (Announcements, General, Ideas, Polls, Q&A, Show and tell), General creation form, and successful public pilot discussion #109, [Trust Across Intelligences](https://github.com/Synsentia-Founder/Synsentia-Site/discussions/109), posted by Synsentia-Founder with Aurora proposal attribution, voluntary participation, and zero comments at capture. This is browser evidence of manual posting by Founder, not independent retrieval or posting by another contributor. Aurora's current GitHub connector lacks Discussions actions and public web retrieval of #109 failed; neither establishes that other contributors lack access. Next: invite one consenting contributor to attempt direct retrieval and optional reply with their own authorized interface, distinguish direct retrieval, manual relay, and actual attributed posting. Do not change credentials or settings merely to force success; moderation and independent participant permissions remain unverified.
