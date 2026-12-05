BEGIN;
SELECT plan(11);

-- Historical deployments may have either local-card signature. Clean migration
-- replays may not contain the retired endpoint at all.
SELECT ok(
  coalesce((
    SELECT NOT has_function_privilege('anon', p.oid, 'EXECUTE')
       AND NOT has_function_privilege('authenticated', p.oid, 'EXECUTE')
    FROM pg_proc p
    WHERE p.oid = to_regprocedure('public.atina_v2_local_mime_card(integer[])')
  ), true),
  'integer[] local Mímicas card endpoint is not executable by client roles when present'
);
SELECT ok(
  coalesce((
    SELECT NOT has_function_privilege('anon', p.oid, 'EXECUTE')
       AND NOT has_function_privilege('authenticated', p.oid, 'EXECUTE')
    FROM pg_proc p
    WHERE p.oid = to_regprocedure('public.atina_v2_local_mime_card(bigint[])')
  ), true),
  'bigint[] local Mímicas card endpoint is not executable by client roles when present'
);

SELECT ok(coalesce((SELECT NOT has_function_privilege('anon', p.oid, 'EXECUTE') FROM pg_proc p WHERE p.oid=to_regprocedure('public.atina_notification_friend_event()')), true), 'anon cannot directly execute friend notification trigger function when present');
SELECT ok(coalesce((SELECT NOT has_function_privilege('authenticated', p.oid, 'EXECUTE') FROM pg_proc p WHERE p.oid=to_regprocedure('public.atina_notification_friend_event()')), true), 'authenticated cannot directly execute friend notification trigger function when present');
SELECT ok(coalesce((SELECT NOT has_function_privilege('anon', p.oid, 'EXECUTE') FROM pg_proc p WHERE p.oid=to_regprocedure('public.atina_notification_game_invite_event()')), true), 'anon cannot directly execute game invite notification trigger function when present');
SELECT ok(coalesce((SELECT NOT has_function_privilege('authenticated', p.oid, 'EXECUTE') FROM pg_proc p WHERE p.oid=to_regprocedure('public.atina_notification_game_invite_event()')), true), 'authenticated cannot directly execute game invite notification trigger function when present');
SELECT ok(coalesce((SELECT NOT has_function_privilege('anon', p.oid, 'EXECUTE') FROM pg_proc p WHERE p.oid=to_regprocedure('public.atina_notifications_keep_latest_10()')), true), 'anon cannot directly execute notification retention trigger function when present');
SELECT ok(coalesce((SELECT NOT has_function_privilege('authenticated', p.oid, 'EXECUTE') FROM pg_proc p WHERE p.oid=to_regprocedure('public.atina_notifications_keep_latest_10()')), true), 'authenticated cannot directly execute notification retention trigger function when present');

-- The notification migration installs these triggers only when the corresponding
-- source table exists. Function presence alone is not sufficient on a clean replay.
SELECT ok(
  to_regprocedure('public.atina_notification_friend_event()') IS NULL
  OR to_regclass('public.atina_friend_requests') IS NULL
  OR EXISTS (
    SELECT 1
    FROM pg_trigger t
    JOIN pg_class c ON c.oid=t.tgrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE t.tgname='atina_notification_friend_event_trigger'
      AND n.nspname='public'
      AND c.relname='atina_friend_requests'
      AND t.tgfoid=to_regprocedure('public.atina_notification_friend_event()')
      AND NOT t.tgisinternal
  ),
  'friend notification trigger remains installed on its source table when present'
);
SELECT ok(
  to_regprocedure('public.atina_notification_game_invite_event()') IS NULL
  OR to_regclass('public.atina_game_invites') IS NULL
  OR EXISTS (
    SELECT 1
    FROM pg_trigger t
    JOIN pg_class c ON c.oid=t.tgrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE t.tgname='atina_notification_game_invite_event_trigger'
      AND n.nspname='public'
      AND c.relname='atina_game_invites'
      AND t.tgfoid=to_regprocedure('public.atina_notification_game_invite_event()')
      AND NOT t.tgisinternal
  ),
  'game invite notification trigger remains installed on its source table when present'
);
SELECT ok(
  to_regprocedure('public.atina_notifications_keep_latest_10()') IS NULL
  OR EXISTS (SELECT 1 FROM pg_trigger WHERE tgfoid=to_regprocedure('public.atina_notifications_keep_latest_10()') AND NOT tgisinternal),
  'notification retention trigger remains installed when its function exists'
);

SELECT * FROM finish();
ROLLBACK;
