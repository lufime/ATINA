BEGIN;

DO $migration$
BEGIN
  -- Algumas instalações antigas têm esta RPC; instalações limpas podem não
  -- a ter. Se existir, retirar o acesso aos clientes públicos.
  IF to_regprocedure('public.atina_points_ranking_match_details(bigint)') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.atina_points_ranking_match_details(bigint) FROM PUBLIC, anon, authenticated';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.atina_points_ranking_match_details(bigint) TO service_role';
  END IF;

  -- A tabela de ativos de imagem foi criada fora da sequência de migrations
  -- reproduzível em algumas instalações. Só atualizar a RPC quando a tabela
  -- e os seus metadados estiverem presentes.
  IF to_regclass('private.atina_image_assets') IS NOT NULL THEN
    EXECUTE $ddl$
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
      $function$
    $ddl$;

    EXECUTE 'REVOKE ALL ON FUNCTION public.atina_image_credit(integer) FROM PUBLIC';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.atina_image_credit(integer) TO anon, authenticated, service_role';
  END IF;
END
$migration$;

COMMIT;
