BEGIN;

-- O histórico detalhado contém respostas submetidas e resultados por ronda.
-- Não deve estar acessível através das credenciais públicas do cliente.
-- A função existe na base de dados de produção, mas pode não existir em
-- instalações limpas; nesse caso não há permissões públicas a revogar.
DO $migration$
BEGIN
  IF to_regprocedure('public.atina_points_ranking_match_details(bigint)') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.atina_points_ranking_match_details(bigint) FROM PUBLIC, anon, authenticated';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.atina_points_ranking_match_details(bigint) TO service_role';
  END IF;
END
$migration$;

-- A interface pública continua a poder apresentar créditos de imagens já
-- aprovadas/publicadas, mas nunca metadados de imagens ainda pendentes.
CREATE OR REPLACE FUNCTION public.atina_image_credit(p_challenge_id integer)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT jsonb_build_object(
    'author', a.author,
    'source_url', a.source_url,
    'license', a.license,
    'license_url', a.license_url,
    'attribution', a.attribution
  )
  FROM private.atina_image_assets a
  WHERE a.challenge_id = p_challenge_id
    AND a.status IN ('approved', 'published')
  ORDER BY CASE a.status WHEN 'published' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END,
           a.updated_at DESC
  LIMIT 1;
$function$;

-- Preservar a utilização pública legítima dos créditos, com o filtro de estado
-- aplicado no corpo da função.
REVOKE ALL ON FUNCTION public.atina_image_credit(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.atina_image_credit(integer)
  TO anon, authenticated, service_role;

COMMIT;
