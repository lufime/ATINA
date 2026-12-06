BEGIN;
SELECT plan(9);

SELECT has_function(
  'public','atina_account_login',ARRAY['text','text'],
  'account login RPC exists'
);
SELECT has_function(
  'public','atina_account_recover',ARRAY['text','text','text'],
  'account recovery RPC exists'
);

SELECT ok(
  position('coalesce(v_failure.locked_until > v_now,false)' IN lower(pg_get_functiondef('public.atina_account_login(text,text)'::regprocedure))) > 0
  AND position('v_account.password_hash <> extensions.crypt' IN lower(pg_get_functiondef('public.atina_account_login(text,text)'::regprocedure)))
      < position('coalesce(v_failure.locked_until > v_now,false)' IN lower(pg_get_functiondef('public.atina_account_login(text,text)'::regprocedure))),
  'login checks the credential before applying the failed-attempt cooldown'
);
SELECT ok(
  position('coalesce(v_failure.locked_until > v_now,false)' IN lower(pg_get_functiondef('public.atina_account_recover(text,text,text)'::regprocedure))) > 0
  AND position('v_account.recovery_key_hash <>' IN lower(pg_get_functiondef('public.atina_account_recover(text,text,text)'::regprocedure)))
      < position('coalesce(v_failure.locked_until > v_now,false)' IN lower(pg_get_functiondef('public.atina_account_recover(text,text,text)'::regprocedure))),
  'recovery checks the recovery key before applying the failed-attempt cooldown'
);
SELECT ok(
  position('aguarda 15 minutos' IN lower(pg_get_functiondef('public.atina_account_login(text,text)'::regprocedure))) = 0
  AND position('aguarda 15 minutos' IN lower(pg_get_functiondef('public.atina_account_recover(text,text,text)'::regprocedure))) = 0,
  'login and recovery do not disclose the locked-account state'
);
SELECT ok(
  has_function_privilege('anon','public.atina_qi_leaderboard(integer)','EXECUTE'),
  'anon can execute the public QI leaderboard'
);
SELECT ok(
  has_function_privilege('authenticated','public.atina_qi_leaderboard(integer)','EXECUTE'),
  'authenticated can execute the public QI leaderboard'
);
SELECT ok(
  has_function_privilege('service_role','public.atina_qi_leaderboard(integer)','EXECUTE'),
  'service_role can execute the public QI leaderboard'
);
SELECT ok(
  NOT EXISTS (
    SELECT 1
      FROM pg_proc p
      CROSS JOIN LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
     WHERE p.oid='public.atina_qi_leaderboard(integer)'::regprocedure
       AND acl.grantee=0
       AND acl.privilege_type='EXECUTE'
  ),
  'PUBLIC does not receive implicit EXECUTE on the QI leaderboard'
);

SELECT * FROM finish();
ROLLBACK;
