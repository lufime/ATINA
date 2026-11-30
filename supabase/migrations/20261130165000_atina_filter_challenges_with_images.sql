DROP FUNCTION IF EXISTS public.atina_v2_available_challenge_count(text,text,text,text);
DROP FUNCTION IF EXISTS public.atina_v2_start_local_game(text,text,integer,text,text,integer,text);

CREATE FUNCTION public.atina_v2_available_challenge_count(
  p_geographic_scope text DEFAULT 'Todos',
  p_category text DEFAULT NULL,
  p_difficulty text DEFAULT 'medium',
  p_device_token text DEFAULT NULL,
  p_only_with_images boolean DEFAULT false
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
      (SELECT a.player_id FROM private.atina_player_accounts a
        WHERE a.session_token_hash=extensions.digest(convert_to(p_device_token,'UTF8'),'sha256')
          AND a.session_expires_at>clock_timestamp()),
      (SELECT p.id FROM private.atina_players p
        WHERE p.device_token_hash=extensions.digest(convert_to(p_device_token,'UTF8'),'sha256'))
    ) INTO v_player_id;
    IF v_player_id IS NULL THEN
      RAISE EXCEPTION 'Sessão expirada. Inicia sessão novamente.' USING errcode='28000';
    END IF;
  END IF;
  SELECT count(*)::integer INTO v_count
    FROM private.atina_challenges c
   WHERE c.active
     AND (p_geographic_scope='Todos' OR c.geographic_scope=p_geographic_scope)
     AND (p_category IS NULL OR c.category=p_category)
     AND (p_difficulty='mixed' OR c.difficulty=p_difficulty)
     AND (NOT p_only_with_images OR nullif(btrim(c.solution_image_url),'') IS NOT NULL)
     AND NOT EXISTS (
       SELECT 1 FROM private.atina_difficulty_history h
        WHERE h.player_id=v_player_id AND h.challenge_id=c.challenge_id AND h.outcome='correct'
     );
  RETURN coalesce(v_count,0);
END;
$function$;

CREATE FUNCTION public.atina_v2_start_local_game(
  p_game_mode text,
  p_difficulty text,
  p_challenge_count integer,
  p_geographic_scope text,
  p_category text DEFAULT NULL,
  p_timed_mode_seconds integer DEFAULT 60,
  p_device_token text DEFAULT NULL,
  p_only_with_images boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_token text;
  v_queue integer[];
  v_session private.atina_v2_local_sessions;
  v_player_id uuid;
BEGIN
  IF p_game_mode IS NULL OR p_game_mode NOT IN ('solo','duel','mix','party') THEN
    RAISE EXCEPTION 'Modo inválido.' USING errcode='22023';
  END IF;
  IF p_difficulty IS NULL OR p_difficulty NOT IN ('easy','medium','hard','mixed') THEN
    RAISE EXCEPTION 'Dificuldade inválida.' USING errcode='22023';
  END IF;
  IF p_challenge_count IS NULL OR p_challenge_count NOT BETWEEN 1 AND 1000 THEN
    RAISE EXCEPTION 'Quantidade de desafios inválida.' USING errcode='22023';
  END IF;
  IF p_timed_mode_seconds IS NULL OR p_timed_mode_seconds NOT BETWEEN 0 AND 3600 THEN
    RAISE EXCEPTION 'Duração inválida.' USING errcode='22023';
  END IF;
  IF p_category IS NOT NULL AND length(trim(p_category))=0 THEN
    RAISE EXCEPTION 'Categoria inválida.' USING errcode='22023';
  END IF;
  IF p_geographic_scope IS NULL OR p_geographic_scope NOT IN ('Todos','Portugal','Internacional','Universal') THEN
    RAISE EXCEPTION 'Âmbito geográfico inválido.' USING errcode='22023';
  END IF;
  IF p_device_token IS NOT NULL THEN
    IF p_game_mode NOT IN ('solo','mix') THEN
      RAISE EXCEPTION 'A progressão individual só está disponível em Solo e Mix.' USING errcode='22023';
    END IF;
    IF p_device_token !~ '^[0-9a-f]{64}$' THEN
      RAISE EXCEPTION 'Identificador de sessão inválido.' USING errcode='28000';
    END IF;
    SELECT coalesce(
      (SELECT a.player_id FROM private.atina_player_accounts a
        WHERE a.session_token_hash=extensions.digest(convert_to(p_device_token,'UTF8'),'sha256')
          AND a.session_expires_at>clock_timestamp()),
      (SELECT p.id FROM private.atina_players p
        WHERE p.device_token_hash=extensions.digest(convert_to(p_device_token,'UTF8'),'sha256'))
    ) INTO v_player_id;
    IF v_player_id IS NULL THEN
      RAISE EXCEPTION 'Sessão expirada. Inicia sessão novamente.' USING errcode='28000';
    END IF;
  END IF;
  IF p_game_mode='mix' OR p_difficulty='mixed' THEN
    WITH eligible AS (
      SELECT c.challenge_id,c.category,
             row_number() OVER (PARTITION BY c.category ORDER BY random()) AS category_rank,
             random() AS tie_order
        FROM private.atina_challenges c
       WHERE c.active
         AND (p_geographic_scope='Todos' OR c.geographic_scope=p_geographic_scope)
         AND (p_category IS NULL OR c.category=p_category)
         AND (p_difficulty='mixed' OR c.difficulty=p_difficulty)
         AND (NOT p_only_with_images OR nullif(btrim(c.solution_image_url),'') IS NOT NULL)
         AND NOT EXISTS (
           SELECT 1 FROM private.atina_difficulty_history h
            WHERE h.player_id=v_player_id AND h.challenge_id=c.challenge_id AND h.outcome='correct'
         )
    )
    SELECT array_agg(challenge_id ORDER BY category_rank,tie_order) INTO v_queue
      FROM (
        SELECT challenge_id,category_rank,tie_order FROM eligible
         ORDER BY category_rank,tie_order LIMIT p_challenge_count
      ) chosen;
  ELSE
    SELECT array_agg(selected.challenge_id ORDER BY selected.random_order) INTO v_queue
      FROM (
        SELECT c.challenge_id,random() AS random_order
          FROM private.atina_challenges c
         WHERE c.active
           AND (p_geographic_scope='Todos' OR c.geographic_scope=p_geographic_scope)
           AND c.difficulty=p_difficulty
           AND (p_category IS NULL OR c.category=p_category)
           AND (NOT p_only_with_images OR nullif(btrim(c.solution_image_url),'') IS NOT NULL)
           AND NOT EXISTS (
             SELECT 1 FROM private.atina_difficulty_history h
              WHERE h.player_id=v_player_id AND h.challenge_id=c.challenge_id AND h.outcome='correct'
           )
         ORDER BY random_order LIMIT p_challenge_count
      ) selected;
  END IF;
  IF coalesce(cardinality(v_queue),0)=0 THEN
    RAISE EXCEPTION 'Não existem desafios disponíveis para estes critérios. Experimenta alterar os filtros.';
  END IF;
  v_queue:=v_queue[1:least(p_challenge_count,cardinality(v_queue))];
  IF p_game_mode='party' THEN v_queue:=v_queue[1:least(10,cardinality(v_queue))]; END IF;
  v_token:=encode(extensions.gen_random_bytes(32),'hex');
  INSERT INTO private.atina_v2_local_sessions (
    token_hash,game_mode,difficulty,category,timed_mode_seconds,
    challenge_queue,position,revealed_clues,current_player,scores,streaks,
    round_context,deadline_at,expires_at,special_card
  ) VALUES (
    extensions.digest(convert_to(v_token,'UTF8'),'sha256'),
    p_game_mode,p_difficulty,p_category,p_timed_mode_seconds,
    v_queue,1,0,1,array[0,0],array[0,0],'{}'::jsonb,
    NULL,clock_timestamp()+interval '8 hours',NULL
  ) RETURNING * INTO v_session;
  IF v_player_id IS NOT NULL THEN
    INSERT INTO private.atina_xp_session_owners(session_id,player_id) VALUES(v_session.id,v_player_id);
    INSERT INTO private.atina_challenge_exposures(scope_type,scope_key,challenge_id)
    VALUES('player',v_player_id::text,v_queue[1])
    ON CONFLICT(scope_type,scope_key,challenge_id) DO NOTHING;
  END IF;
  SELECT * INTO v_session FROM private.atina_v2_local_sessions WHERE id=v_session.id;
  RETURN jsonb_build_object('token',v_token,'state',private.atina_v2_local_public_state(v_session));
END;
$function$;

REVOKE ALL ON FUNCTION public.atina_v2_available_challenge_count(text,text,text,text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.atina_v2_available_challenge_count(text,text,text,text,boolean) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.atina_v2_start_local_game(text,text,integer,text,text,integer,text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.atina_v2_start_local_game(text,text,integer,text,text,integer,text,boolean) TO anon, authenticated;