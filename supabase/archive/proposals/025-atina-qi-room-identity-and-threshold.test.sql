BEGIN;
SELECT plan(9);

SELECT has_column(
  'public', 'atina_v2_room_players', 'account_player_id',
  'room participants expose the permanent account identity'
);

SELECT has_function(
  'private', 'atina_log_room_performance', ARRAY[]::text[],
  'room performance trigger function exists'
);

SELECT ok(
  position(
    'coalesce(v_player.account_player_id, v_player.id)'
    IN lower(pg_get_functiondef('private.atina_log_room_performance()'::regprocedure))
  ) > 0,
  'registered room players use account id and guests retain room-scoped id'
);

SELECT ok(
  position(
    'on conflict (source, source_id, actor_id, challenge_position)'
    IN lower(pg_get_functiondef('private.atina_log_room_performance()'::regprocedure))
  ) > 0,
  'room performance event upsert remains idempotent'
);

SELECT ok(
  EXISTS (
    SELECT 1
      FROM pg_trigger t
      JOIN pg_class c ON c.oid = t.tgrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public'
       AND c.relname = 'atina_v2_room_answers'
       AND t.tgname = 'atina_log_room_performance'
       AND t.tgfoid = 'private.atina_log_room_performance()'::regprocedure
       AND NOT t.tgisinternal
       AND t.tgenabled = 'O'
  ),
  'room performance trigger remains enabled on room answers'
);

SELECT ok(
  position(
    'having count(*) filter (where e.outcome in (''correct'', ''wrong'')) > 10'
    IN lower(pg_get_functiondef('public.atina_qi_leaderboard(integer)'::regprocedure))
  ) > 0,
  'public QI leaderboard requires at least 11 answered attempts'
);

SELECT ok(
  position(
    'having count(*) filter (where e.outcome in (''correct'',''wrong'')) > 10'
    IN lower(pg_get_functiondef('public.atina_qi_my_score(text)'::regprocedure))
  ) > 0,
  'personal QI score uses the same 11-answer threshold'
);

SELECT ok(
  position(
    'having count(*) filter(where e.outcome in (''correct'',''wrong'')) > 10'
    IN lower(pg_get_functiondef('public.atina_profile_individual_ranks(text)'::regprocedure))
  ) > 0,
  'profile QI rank uses the same 11-answer threshold'
);

SELECT ok(
  position(
    'join private.atina_player_accounts a on a.player_id = e.actor_id'
    IN lower(pg_get_functiondef('public.atina_qi_leaderboard(integer)'::regprocedure))
  ) > 0,
  'public QI ranking remains restricted to registered accounts'
);

SELECT * FROM finish();
ROLLBACK;
