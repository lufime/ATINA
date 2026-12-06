# Reports backend validation checklist (offline)

This validation is fully offline/local: no GitHub Secrets, JWTs, Supabase credentials, remote test project, or network calls are required.

## Offline checks
- Static validation of admin endpoint origin/method/status/UUID validation.
- Submission endpoint nickname/category/description validation and layered rate-limit handling.
- HTTP integration checks for trusted client IP selection, per-IP/per-nickname throttling, and fail-closed behavior when the trusted IP header is absent.
- Migration RLS and service-role grants review.
- Privacy check: client IP and nickname are HMAC-SHA256 digests in the private rate-limit table; raw values are not persisted.
- Existing global cap remains in place as a final shared safeguard.

## Rate-limit policy
- 10 submissions per client IP per fixed 10-minute window.
- 3 submissions per normalized pseudonym per fixed 10-minute window; generic shared labels such as `Visitante` and `Guest` are exempt from the nickname bucket so unrelated guests do not share one quota.
- 50 submissions globally per minute (existing control).
- The IP is read from `CF-Connecting-IP`; the handler deliberately does not trust caller-supplied `X-Forwarded-For`.
- HMAC uses the server-only Supabase service key. Raw IP addresses and pseudonyms are not added to rate-limit storage or logs.
- Requests without a valid trusted client IP fail closed with HTTP 503 rather than silently bypassing the client limit.

## Deployment order (requires separate explicit production approval)
1. Review and apply migration `20261206143000_atina_error_report_client_rate_limits.sql` to the production project.
2. Deploy `atina-error-reports-submit` only after the RPC exists; otherwise valid submissions will fail closed with HTTP 503.
3. Verify a normal report, per-IP limit, per-pseudonym limit, global limit, and private-table access.
4. Keep the existing public no-login submission flow; no client-side authentication change is required.

## Boundaries
- These checks validate source structure and local HTTP behavior, not deployed production behavior or live database integration.
- No migration is applied and no Edge Function is deployed by this PR.
- Supabase `atina-development` is production and remains untouched.
- No Render use.

## Next steps before activation
1. Review migration, RLS, grants, indexes and security-definer function.
2. Obtain explicit approval before applying the production migration or deploying the Edge Function.
3. Perform any future runtime/integration testing only after separately approved.
