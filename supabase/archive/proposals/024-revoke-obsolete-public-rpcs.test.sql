BEGIN;
SELECT plan(11);

-- The retired local-card endpoint must not be callable by browser roles,
-- regardless of which historical argument type exists in the database.
SELECT ok(
  coalesce((
    SELECT NOT has_function_privilege('anon', p.oid, 'EXECUTE')
       AND NOT has_function_privilege('authenticated', p.oid, 'EXECUTE')
    FROM pg_proc p
    WHERE p.oid = to_regprocedure('public.atina_v2_local_mime_card(integer[])')
  ), true),
  'integer[] local Mímicas card endpoint is not executable by client roles'
);
SELECT ok(
  coalesce((
    SELECT NOT has_function_privilege('anon', p.oid, 'EXECUTE')
       AND NOT has_function_privilege('authenticated', p.oid, 'EXECUTE')
    FROM pg_proc p
    WHERE p.oid = to_regprocedure('public.atina_v2_local_mime_card(bigint[])')
  ), true),
  'bigint[] local Mímicas card endpoint is not executable by client roles'
);

SELECT ok(NOT has_function_privilege('anon', 'public.atina_notification_friend_event()', 'EXECUTE'), 'anon cannot directly execute friend notification trigger function');
SELECT ok(NOT has_function_privilege('authenticated', 'public.atina_notification_friend_event()', 'EXECUTE'), 'authenticated cannot directly execute friend notification trigger function');
SELECT ok(NOT has_function_privilege('anon', 'public.atina_notification_game_invite_event()', 'EXECUTE'), 'anon cannot directly execute game invite notification trigger function');
SELECT ok(NOT has_function_privilege('authenticated', 'public.atina_notification_game_invite_event()', 'EXECUTE'), 'authenticated cannot directly execute game invite notification trigger function');
SELECT ok(NOT has_function_privilege('anon', 'public.atina_notifications_keep_latest_10()', 'EXECUTE'), 'anon cannot directly execute notification retention trigger function');
SELECT ok(NOT has_function_privilege('authenticated', 'public.atina_notifications_keep_latest_10()', 'EXECUTE'), 'authenticated cannot directly execute notification retention trigger function');

SELECT ok(EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'atina_notification_friend_event_trigger' AND NOT tgisinternal), 'friend notification trigger remains installed');
SELECT ok(EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'atina_notification_game_invite_event_trigger' AND NOT tgisinternal), 'game invite notification trigger remains installed');
SELECT ok(EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'atina_notifications_keep_latest_10_trigger' AND NOT tgisinternal), 'notification retention trigger remains installed');

SELECT * FROM finish();
ROLLBACK;
