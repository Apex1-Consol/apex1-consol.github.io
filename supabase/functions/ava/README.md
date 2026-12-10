# ava (Supabase edge function)
<!-- live-version: 11 -->

Ava, the ApexOne assistant. Claude Haiku for ask/page/draft/fill, Sonnet for brief/attention; Gemini only if ANTHROPIC_API_KEY is unset (rollback). Handbook in `handbook.ts`.

Deploys automatically on merge to main (`.github/workflows/deploy-functions.yml`). When a PR changes code here, set the `live-version` marker above to the current live version + 1; the `function-version-gate` status checks this.
