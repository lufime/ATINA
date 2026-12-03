BEGIN;
SELECT plan(10);

INSERT INTO private.atina_site_presence (session_id, last_seen_at, nickname, account_player_id)
VALUES
  ('a1000000-0000-4000-8000-000000000001', statement_timestamp(), 'Nome repetido', 'b1000000-0000-4000-8000-000000000001'),
  ('a1000000-0000-4000-8000-000000000002', statement_timestamp(), 'Nome repetido', 'b1000000-0000-4000-8000-000000000001'),
  ('a1000000-0000-4000-8000-000000000003', statement_timestamp(), 'Nome repetido', 'b1000000-0000-4000-8000-000000000002'),
  ('a1000000-0000-4000-8000-000000000004', statement_timestamp(), 'Nome repetido', NULL);

CREATE TEMP TABLE atina_online_test_snapshot AS
SELECT public.atina_online_player_stats() AS stats;

SELECT is(
  (SELECT count(*)::integer FROM atina_online_test_snapshot,
          jsonb_array_elements(stats->'players') AS entry(player)
   WHERE player->>'nickname' = 'Nome repetido'),
  3,
  'Two sessions for one account count as one participant; another account and one guest count separately'
);

SELECT is(
  (SELECT jsonb_array_length(stats->'players') FROM atina_online_test_snapshot),
  (SELECT (stats->'counts'->>'total')::integer FROM atina_online_test_snapshot),
  'The public directory length matches the published total'
);

SELECT is(
  (SELECT count(DISTINCT player->>'id')::integer FROM atina_online_test_snapshot,
          jsonb_array_elements(stats->'players') AS entry(player)
   WHERE player->>'nickname' = 'Nome repetido'),
  3,
  'Participant identity keys are unique even when nicknames are identical'
);

SELECT is(
  (SELECT count(DISTINCT player->>'nickname')::integer FROM atina_online_test_snapshot,
          jsonb_array_elements(stats->'players') AS entry(player)
   WHERE player->>'nickname' = 'Nome repetido'),
  1,
  'Identical nicknames do not merge different participant identities'
);

SELECT ok(
  NOT (SELECT stats ? 'humans' OR stats->'counts' ? 'humans' FROM atina_online_test_snapshot),
  'The public snapshot exposes only the neutral participant directory'
);

SELECT ok(
  (SELECT (stats->'counts'->>'total')::integer >= 3 FROM atina_online_test_snapshot)
  AND (SELECT jsonb_array_length(stats->'players') =
              (stats->'counts'->>'total')::integer FROM atina_online_test_snapshot),
  'The global directory includes every online participant'
);

SELECT is(
  public.atina_online_player_count(),
  (SELECT (stats->'counts'->>'total')::integer FROM atina_online_test_snapshot),
  'The legacy integer counter uses the same source of truth'
);

SELECT is(
  jsonb_array_length(public.atina_v2_online_players()),
  (SELECT (stats->'counts'->>'total')::integer FROM atina_online_test_snapshot),
  'The legacy directory returns the global unique total'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM atina_online_test_snapshot,
         jsonb_array_elements(stats->'players') AS entry(player)
    WHERE player->>'id' LIKE 'account:%' OR player->>'id' LIKE 'guest:%'
  ),
  'Public participant identifiers do not expose account or browser session IDs'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM atina_online_test_snapshot,
         jsonb_array_elements(stats->'players') AS entry(player)
    WHERE player ? 'type'
       OR coalesce(player->>'id','') = ''
       OR coalesce(player->>'nickname','') = ''
       OR player->>'online' <> 'true'
  ),
  'Public participant entries contain only neutral display fields'
);

SELECT * FROM finish();
ROLLBACK;
