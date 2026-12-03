-- ATINA: inventário read-only de funções SECURITY DEFINER no schema public.
-- Executar apenas para auditoria. Não altera schema, dados, grants ou políticas.
-- Os indicadores sobre o corpo são heurísticos e exigem revisão manual.

select
  p.oid::regprocedure::text as function_signature,
  pg_get_userbyid(p.proowner) as function_owner,
  p.proconfig as function_settings,
  (
    p.proconfig is not null
    and exists (
      select 1
      from unnest(p.proconfig) as setting
      where setting like 'search_path=%'
    )
  ) as has_explicit_search_path,
  has_function_privilege('anon', p.oid, 'EXECUTE') as executable_by_anon,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') as executable_by_authenticated,
  has_function_privilege('service_role', p.oid, 'EXECUTE') as executable_by_service_role,
  (
    pg_get_functiondef(p.oid) ~* 'auth[.]uid[[:space:]]*[(]'
  ) as body_mentions_auth_uid,
  (
    pg_get_functiondef(p.oid) ~* '(session_token_hash|token_hash)'
  ) as body_mentions_session_token_hash,
  (
    pg_get_functiondef(p.oid) ~* '(auth[.]jwt|auth[.]uid|session_token_hash|token_hash)'
  ) as body_contains_known_auth_marker
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.prosecdef
order by
  has_explicit_search_path asc,
  executable_by_anon desc,
  function_signature;
