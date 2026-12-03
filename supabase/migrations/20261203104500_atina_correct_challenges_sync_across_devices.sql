BEGIN;

-- Histórico persistente de desafios acertados em salas online, por conta.
CREATE TABLE IF NOT EXISTS private.atina_room_correct_challenges (
  player_id uuid NOT NULL REFERENCES private.atina_players(id) ON DELETE CASCADE,
  challenge_id integer NOT NULL REFERENCES private.atina_challenges(challenge_id) ON DELETE CASCADE,
  first_correct_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (player_id, challenge_id)
);

ALTER TABLE private.atina_room_correct_challenges ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.atina_room_correct_challenges FROM PUBLIC, anon, authenticated;

COMMENT ON TABLE private.atina_room_correct_challenges IS
  'Desafios acertados em salas online, sincronizados por conta de jogador.';

-- As respostas corretas das salas já são confirmadas pelo servidor. Este trigger
-- associa cada resposta correta à conta do respetivo participante.
CREATE OR REPLACE FUNCTION private.atina_record_room_correct_challenge()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_player_id uuid;
  v_challenge_id integer;
BEGIN
  SELECT rp.account_player_id,
         gs.challenge_queue[NEW.challenge_index + 1]
    INTO v_player_id, v_challenge_id
    FROM public.atina_v2_room_players rp
    JOIN private.atina_v2_room_game_state gs
      ON gs.room_id = rp.room_id
   WHERE rp.id = NEW.player_id
     AND rp.room_id = NEW.room_id
     AND NEW.challenge_index >= 0
     AND NEW.challenge_index < cardinality(gs.challenge_queue);

  IF v_player_id IS NOT NULL AND v_challenge_id IS NOT NULL THEN
    INSERT INTO private.atina_room_correct_challenges(player_id, challenge_id)
    VALUES (v_player_id, v_challenge_id)
    ON CONFLICT (player_id, challenge_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.atina_record_room_correct_challenge() FROM PUBLIC, anon, authenticated;

-- Recuperar também os acertos de salas que já estejam registados.
INSERT INTO private.atina_room_correct_challenges(player_id, challenge_id, first_correct_at)
SELECT rp.account_player_id,
       gs.challenge_queue[a.challenge_index + 1],
       min(a.created_at)
  FROM public.atina_v2_room_answers a
  JOIN public.atina_v2_room_players rp
    ON rp.id = a.player_id
   AND rp.room_id = a.room_id
  JOIN private.atina_v2_room_game_state gs
    ON gs.room_id = a.room_id
 WHERE a.is_correct
   AND rp.account_player_id IS NOT NULL
   AND a.challenge_index >= 0
   AND a.challenge_index < cardinality(gs.challenge_queue)
 GROUP BY rp.account_player_id, gs.challenge_queue[a.challenge_index + 1]
ON CONFLICT (player_id, challenge_id) DO NOTHING;

DROP TRIGGER IF EXISTS atina_record_room_correct_challenge
  ON public.atina_v2_room_answers;

CREATE TRIGGER atina_record_room_correct_challenge
AFTER INSERT ON public.atina_v2_room_answers
FOR EACH ROW
WHEN (NEW.is_correct IS TRUE)
EXECUTE FUNCTION private.atina_record_room_correct_challenge();

-- A contagem apresentada antes do início respeita os acertos feitos em salas.
CREATE OR REPLACE FUNCTION public.atina_v2_available_challenge_count(
  p_geographic_scope text DEFAULT 'Todos'::text,
  p_category text DEFAULT NULL::text,
  p_difficulty text DEFAULT 'medium'::text,
  p_device_token text DEFAULT NULL::text,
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
     AND (NOT p_only_with_images OR nullif(btrim(c.solution_image_url),'') IS NOT NULL)
     AND NOT EXISTS (
       SELECT 1
         FROM private.atina_difficulty_history h
        WHERE h.player_id=v_player_id
          AND h.challenge_id=c.challenge_id
          AND h.outcome='correct'
     )
     AND NOT EXISTS (
       SELECT 1
         FROM private.atina_room_correct_challenges rc
        WHERE rc.player_id=v_player_id
          AND rc.challenge_id=c.challenge_id
     );

  RETURN coalesce(v_count,0);
END;
$function$;

-- A seleção real também exclui acertos anteriores em salas, em todos os dispositivos.
CREATE OR REPLACE FUNCTION public.atina_v2_start_local_game(
  p_game_mode text,
  p_difficulty text,
  p_challenge_count integer,
  p_geographic_scope text,
  p_category text DEFAULT NULL::text,
  p_timed_mode_seconds integer DEFAULT 60,
  p_device_token text DEFAULT NULL::text,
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
           SELECT 1
             FROM private.atina_difficulty_history h
            WHERE h.player_id=v_player_id
              AND h.challenge_id=c.challenge_id
              AND h.outcome='correct'
         )
         AND NOT EXISTS (
           SELECT 1
             FROM private.atina_room_correct_challenges rc
            WHERE rc.player_id=v_player_id
              AND rc.challenge_id=c.challenge_id
         )
    )
    SELECT array_agg(challenge_id ORDER BY category_rank,tie_order)
      INTO v_queue
      FROM (
        SELECT challenge_id,category_rank,tie_order
          FROM eligible
         ORDER BY category_rank,tie_order
         LIMIT p_challenge_count
      ) chosen;
  ELSE
    SELECT array_agg(selected.challenge_id ORDER BY selected.random_order)
      INTO v_queue
      FROM (
        SELECT c.challenge_id,random() AS random_order
          FROM private.atina_challenges c
         WHERE c.active
           AND (p_geographic_scope='Todos' OR c.geographic_scope=p_geographic_scope)
           AND c.difficulty=p_difficulty
           AND (p_category IS NULL OR c.category=p_category)
           AND (NOT p_only_with_images OR nullif(btrim(c.solution_image_url),'') IS NOT NULL)
           AND NOT EXISTS (
             SELECT 1
               FROM private.atina_difficulty_history h
              WHERE h.player_id=v_player_id
                AND h.challenge_id=c.challenge_id
                AND h.outcome='correct'
           )
           AND NOT EXISTS (
             SELECT 1
               FROM private.atina_room_correct_challenges rc
              WHERE rc.player_id=v_player_id
                AND rc.challenge_id=c.challenge_id
           )
         ORDER BY random_order
         LIMIT p_challenge_count
      ) selected;
  END IF;

  IF coalesce(cardinality(v_queue),0)=0 THEN
    RAISE EXCEPTION 'Não existem desafios disponíveis para estes critérios. Experimenta alterar os filtros.';
  END IF;

  v_queue:=v_queue[1:least(p_challenge_count,cardinality(v_queue))];
  IF p_game_mode='party' THEN
    v_queue:=v_queue[1:least(10,cardinality(v_queue))];
  END IF;

  v_token:=encode(extensions.gen_random_bytes(32),'hex');
  INSERT INTO private.atina_v2_local_sessions (
    token_hash,game_mode,difficulty,category,timed_mode_seconds,
    challenge_queue,position,revealed_clues,current_player,scores,streaks,
    round_context,deadline_at,expires_at,special_card
  ) VALUES (
    extensions.digest(convert_to(v_token,'UTF8'),'sha256'),
    p_game_mode,p_difficulty,p_category,p_timed_mode_seconds,
    v_queue,1,0,1,array[0,0],array[0,0],'{}'::jsonb,
    NULL,
    clock_timestamp()+interval '8 hours',NULL
  ) RETURNING * INTO v_session;

  IF v_player_id IS NOT NULL THEN
    INSERT INTO private.atina_xp_session_owners(session_id,player_id)
    VALUES(v_session.id,v_player_id);

    INSERT INTO private.atina_challenge_exposures(scope_type,scope_key,challenge_id)
    VALUES('player',v_player_id::text,v_queue[1])
    ON CONFLICT(scope_type,scope_key,challenge_id) DO NOTHING;
  END IF;

  SELECT * INTO v_session
    FROM private.atina_v2_local_sessions
   WHERE id=v_session.id;
  RETURN jsonb_build_object('token',v_token,'state',private.atina_v2_local_public_state(v_session));
END;
$function$;

-- O progresso apresentado no perfil agrega os acertos individuais e os acertos em salas.
CREATE OR REPLACE FUNCTION public.atina_challenge_catalog_progress(p_session_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_player_id uuid;
  v_total integer;
  v_correct integer;
  v_correct_ids jsonb;
  v_categories jsonb;
  v_difficulties jsonb;
BEGIN
  IF p_session_token IS NULL OR p_session_token !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Sessão inválida.' USING errcode='28000';
  END IF;

  SELECT a.player_id INTO v_player_id
    FROM private.atina_player_accounts a
   WHERE a.session_token_hash=extensions.digest(convert_to(p_session_token,'UTF8'),'sha256')
     AND a.session_expires_at>clock_timestamp();

  IF v_player_id IS NULL THEN
    RAISE EXCEPTION 'Sessão expirada. Inicia sessão novamente.' USING errcode='28000';
  END IF;

  SELECT count(*)::integer,
         count(*) FILTER (WHERE
           EXISTS (
             SELECT 1 FROM private.atina_difficulty_history h
              WHERE h.player_id=v_player_id
                AND h.challenge_id=c.challenge_id
                AND h.outcome='correct'
           )
           OR EXISTS (
             SELECT 1 FROM private.atina_room_correct_challenges rc
              WHERE rc.player_id=v_player_id
                AND rc.challenge_id=c.challenge_id
           )
         )::integer
    INTO v_total,v_correct
    FROM private.atina_challenges c
   WHERE c.active;

  SELECT coalesce(jsonb_agg(x.challenge_id ORDER BY x.challenge_id),'[]'::jsonb)
    INTO v_correct_ids
    FROM (
      SELECT h.challenge_id
        FROM private.atina_difficulty_history h
        JOIN private.atina_challenges c
          ON c.challenge_id=h.challenge_id AND c.active
       WHERE h.player_id=v_player_id AND h.outcome='correct'
      UNION
      SELECT rc.challenge_id
        FROM private.atina_room_correct_challenges rc
        JOIN private.atina_challenges c
          ON c.challenge_id=rc.challenge_id AND c.active
       WHERE rc.player_id=v_player_id
    ) x;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'category',g.category,'total',g.total,'seen',g.correct
         ) ORDER BY g.category),'[]'::jsonb)
    INTO v_categories
    FROM (
      SELECT c.category,count(*)::integer AS total,
             count(*) FILTER (WHERE
               EXISTS (
                 SELECT 1 FROM private.atina_difficulty_history h
                  WHERE h.player_id=v_player_id
                    AND h.challenge_id=c.challenge_id
                    AND h.outcome='correct'
               )
               OR EXISTS (
                 SELECT 1 FROM private.atina_room_correct_challenges rc
                  WHERE rc.player_id=v_player_id
                    AND rc.challenge_id=c.challenge_id
               )
             )::integer AS correct
        FROM private.atina_challenges c
       WHERE c.active
       GROUP BY c.category
    ) g;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'difficulty',g.difficulty,'total',g.total,'seen',g.correct
         ) ORDER BY g.difficulty),'[]'::jsonb)
    INTO v_difficulties
    FROM (
      SELECT c.difficulty,count(*)::integer AS total,
             count(*) FILTER (WHERE
               EXISTS (
                 SELECT 1 FROM private.atina_difficulty_history h
                  WHERE h.player_id=v_player_id
                    AND h.challenge_id=c.challenge_id
                    AND h.outcome='correct'
               )
               OR EXISTS (
                 SELECT 1 FROM private.atina_room_correct_challenges rc
                  WHERE rc.player_id=v_player_id
                    AND rc.challenge_id=c.challenge_id
               )
             )::integer AS correct
        FROM private.atina_challenges c
       WHERE c.active
       GROUP BY c.difficulty
    ) g;

  RETURN jsonb_build_object(
    'total',coalesce(v_total,0),
    'correct',coalesce(v_correct,0),
    'correct_challenge_ids',coalesce(v_correct_ids,'[]'::jsonb),
    'seen',coalesce(v_correct,0),
    'remaining',greatest(coalesce(v_total,0)-coalesce(v_correct,0),0),
    'categories',coalesce(v_categories,'[]'::jsonb),
    'difficulties',coalesce(v_difficulties,'[]'::jsonb)
  );
END;
$function$;

COMMIT;
