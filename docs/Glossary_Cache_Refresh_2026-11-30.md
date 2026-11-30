# Glossary cache refresh — 2026-11-30

## Purpose and source
Phil reported screenshots of synsentia.org showing the updated glossary search placeholder but the old six-card count after the Collaborative Intelligence Continuity release.

## Implementation
Change only the glossary script URL to include a version query parameter. This encourages browsers and intermediary caches to fetch the updated eight-entry JavaScript file. No behavior, data or dependencies changed.

## Tests and limitations
Git source inspection confirmed the glossary JavaScript contains eight entries. Screenshots confirmed the browser displayed six. Live URL could not be fetched by the available web retrieval tool. Browser testing and CDN verification remain outstanding; a URL query parameter is a cache mitigation, not a guarantee.

## Design rationale
Minimal static-site cache invalidation; avoid forcing users to clear browser data.

## Backup and restoration
Revert the one-line HTML change if necessary. Git history preserves the previous version. No independent email backup created.

## Publication approval
User requested immediate site update for the original proposal and supplied screenshots to diagnose its incomplete display; this patch repairs that publication.
