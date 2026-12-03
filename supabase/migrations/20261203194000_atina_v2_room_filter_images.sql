-- Acrescenta ao Modo Sala o mesmo filtro opcional de imagens do Solo.
-- A fila é filtrada no servidor antes de ser partilhada com todos os jogadores.
-- Bring multiplayer challenge selection in line with Solo while preserving room/team state.
CREATE FUNCTION public.atina_v2_start_room_challenges(
 p_room_id uuid,
 p_token text,
 p_difficulty text,
 p_duration_seconds integer,
 p_category text,
 p_geographic_scope text,
 p_challenge_count integer,
 p_only_with_images boolean
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
 v_host public.atina_v2_room_players%rowtype;
 v_room public.atina_v2_rooms%rowtype;
 v_queue integer[];
 v_teams text[];
 v_now timestamptz;
 v_prepare_until timestamptz;
 v_deadline timestamptz;
 v_challenge private.atina_challenges%rowtype;
 v_state jsonb;
BEGIN
 IF p_difficulty IS NULL OR p_difficulty NOT IN ('easy','medium','hard','mixed') THEN RAISE EXCEPTION 'Dificuldade inválida.'; END IF;
 IF p_duration_seconds IS NULL OR p_duration_seconds NOT BETWEEN 0 AND 3600 THEN RAISE EXCEPTION 'Duração inválida.'; END IF;
 IF p_category IS NOT NULL AND char_length(btrim(p_category)) NOT BETWEEN 1 AND 80 THEN RAISE EXCEPTION 'Categoria inválida.'; END IF;
 IF p_geographic_scope IS NULL OR p_geographic_scope NOT IN ('Todos','Portugal','Internacional','Universal') THEN RAISE EXCEPTION 'Âmbito geográfico inválido.'; END IF;
 IF p_challenge_count IS NULL OR p_challenge_count NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'Quantidade de desafios inválida.'; END IF;
 SELECT * INTO v_host FROM public.atina_v2_room_players
 WHERE room_id=p_room_id AND token_hash=extensions.digest(coalesce(p_token,''),'sha256') FOR UPDATE;
 IF NOT FOUND OR NOT v_host.is_host THEN RAISE EXCEPTION 'Só o anfitrião pode iniciar os desafios.'; END IF;

 IF EXISTS (
   SELECT 1 FROM public.atina_v2_room_players
   WHERE room_id=p_room_id AND team_label IS NULL
 ) THEN
   RAISE EXCEPTION 'Atribui todos os jogadores a uma equipa antes de iniciar os desafios.';
 END IF;

 SELECT * INTO v_room FROM public.atina_v2_rooms WHERE id=p_room_id FOR UPDATE;
 IF NOT FOUND OR v_room.status<>'playing' OR v_room.game_state->>'mode'<>'pending' THEN RAISE EXCEPTION 'A sala não está preparada para iniciar os desafios.'; END IF;
 SELECT array_agg(team_label ORDER BY first_seen) INTO v_teams
 FROM (
   SELECT team_label,min(created_at) first_seen
   FROM public.atina_v2_room_players
   WHERE room_id=p_room_id AND team_label IS NOT NULL
   GROUP BY team_label
 ) t;

 SELECT coalesce(array_agg(selected.challenge_id ORDER BY selected.random_order), ARRAY[]::integer[]) INTO v_queue
 FROM (
   SELECT c.challenge_id,random() AS random_order
   FROM private.atina_challenges c
   WHERE c.active
     AND (p_difficulty='mixed' OR c.difficulty=p_difficulty)
     AND (p_category IS NULL OR c.category=p_category)
     AND (p_geographic_scope='Todos' OR c.geographic_scope=p_geographic_scope)
     AND (NOT coalesce(p_only_with_images,false) OR (c.image_url IS NOT NULL AND btrim(c.image_url) <> ''))
     AND NOT EXISTS (
       SELECT 1
       FROM private.atina_room_challenge_scopes(p_room_id) s
       JOIN private.atina_challenge_exposures e
         ON e.scope_type=s.scope_type AND e.scope_key=s.scope_key
       WHERE e.challenge_id=c.challenge_id
     )
   ORDER BY random_order
   LIMIT p_challenge_count
 ) selected;
 IF coalesce(cardinality(v_queue),0)=0 THEN RAISE EXCEPTION 'Não existem desafios disponíveis para estes critérios nesta sala. Experimenta outra categoria, âmbito ou dificuldade.'; END IF;
 IF cardinality(v_queue)<p_challenge_count THEN
   RAISE EXCEPTION 'Só existem % desafios disponíveis para esta seleção. Reduz a quantidade ou altera os filtros.',cardinality(v_queue);
 END IF;
 v_now:=clock_timestamp();
 v_prepare_until:=v_now+interval '10 seconds';
 v_deadline:=CASE WHEN p_duration_seconds=0 THEN NULL ELSE v_prepare_until+make_interval(secs=>p_duration_seconds) END;
 INSERT INTO private.atina_v2_room_game_state(
  room_id,challenge_queue,position,difficulty,category,timed_mode_seconds,revealed_clues,deadline_at,
  round_locked,status,created_at,updated_at,team_order,active_team_index,team_turn_advanced
 ) VALUES (
  p_room_id,v_queue,1,p_difficulty,p_category,p_duration_seconds,0,v_deadline,
  false,'active',v_now,v_now,coalesce(v_teams,'{}'),1,false
 );
 PERFORM private.atina_record_room_challenge_exposure(p_room_id,v_queue[1]);
 SELECT * INTO v_challenge FROM private.atina_challenges WHERE challenge_id=v_queue[1] AND active;
 v_state:=jsonb_build_object(
  'mode','challenges','protocol_version',1,'challenge_id',v_challenge.challenge_id,
  'category',v_challenge.category,'emoji',v_challenge.emoji,'clues','[]'::jsonb,
  'total_clues',jsonb_array_length(v_challenge.clues),
  'image_url',v_challenge.image_url,'pos',0,'queue_length',cardinality(v_queue),'revealed',0,
  'timedMode',p_duration_seconds,'deadline',CASE WHEN v_deadline IS NULL THEN 0 ELSE floor(extract(epoch FROM v_deadline)*1000)::bigint END,
  'prepare_until',floor(extract(epoch FROM v_prepare_until)*1000)::bigint,
  'locked',false,'revision',v_room.state_version+1,'team_order',to_jsonb(coalesce(v_teams,'{}'::text[])),
  'active_team',CASE WHEN cardinality(coalesce(v_teams,'{}'::text[]))>0 THEN v_teams[1] ELSE NULL END
 );
 UPDATE public.atina_v2_rooms
 SET game_state=v_state,state_version=state_version+1,updated_at=v_now
 WHERE id=p_room_id;
 RETURN jsonb_build_object('status','started','queue_length',cardinality(v_queue),'state',v_state);
END;
$function$;

REVOKE ALL ON FUNCTION public.atina_v2_start_room_challenges(uuid,text,text,integer,text,text,integer,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.atina_v2_start_room_challenges(uuid,text,text,integer,text,text,integer,boolean) TO anon,authenticated;
