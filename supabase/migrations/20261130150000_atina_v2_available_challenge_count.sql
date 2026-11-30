CREATE OR REPLACE FUNCTION public.atina_v2_available_challenge_count(
  p_geographic_scope text DEFAULT 'Todos',
  p_category text DEFAULT NULL,
  p_difficulty text DEFAULT 'medium',
  p_device_token text DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_player_id uuid;
  v_count integer;
BEGIN
  IF p_geographic_scope IS NULL OR p_geographic_scope NOT IN ('Todos','Portugal','Internacional','Universal') THEN
    RAISE EXCEPTION 'Âmbito geográfico inválido.' USING errcode='22023';
  END IF;
  IF p_difficulty IS NULL OR p_difficulty NOT IN ('easy','medium','hard','mixed') THEN
    RAISE EXCEPTION 'Dificuldade inválida.' USING errcode='22023';
  END IF;
  IF p_category IS NOT NULL AND length(trim(p_category))=0 THEN
    RAISE EXCEPTION 'Categoria inválida.' USING errcode='22023';
  END IF;

  IF p_device_token IS NOT NULL THEN
    IF p_device_token !~ '^[0-9a-f]{64}$' THEN
      RAISE EXCEPTION 'Identificador de sessão inválido.' USING errcode='28000';
    END IF;
    SELECT coalesce(
      (SELECT a.player_id
         FROM private.atina_player_accounts a
        WHERE a.session_token_hash=extensions.digest(convert_to(p_device_token,'UTF8'),'sha256')
          AND a.session_expires_at>clock_timestamp()),
      (SELECT p.id
         FROM private.atina_players p
        WHERE p.device_token_hash=extensions.digest(convert_to(p_device_token,'UTF8'),'sha256'))
    ) INTO v_player_id;
    IF v_player_id IS NULL THEN
      RAISE EXCEPTION 'Sessão expirada. Inicia sessão novamente.' USING errcode='28000';
    END IF;
  END IF;

  SELECT count(*)::integer
    INTO v_count
    FROM private.atina_challenges c
   WHERE c.active
     AND (p_geographic_scope='Todos' OR c.geographic_scope=p_geographic_scope)
     AND (p_category IS NULL OR c.category=p_category)
     AND (p_difficulty='mixed' OR c.difficulty=p_difficulty)
     AND NOT EXISTS (
       SELECT 1
         FROM private.atina_difficulty_history h
        WHERE h.player_id=v_player_id
          AND h.challenge_id=c.challenge_id
          AND h.outcome='correct'
     );

  RETURN coalesce(v_count,0);
END;
$function$;

REVOKE ALL ON FUNCTION public.atina_v2_available_challenge_count(text,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.atina_v2_available_challenge_count(text,text,text,text) TO anon, authenticated;