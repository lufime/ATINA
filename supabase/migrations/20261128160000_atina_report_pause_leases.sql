-- Authoritative report pauses for local sessions and V2 rooms.
ALTER TABLE private.atina_v2_local_sessions
  ADD COLUMN IF NOT EXISTS challenge_started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  ADD COLUMN IF NOT EXISTS report_paused_at timestamptz,
  ADD COLUMN IF NOT EXISTS report_remaining_ms integer,
  ADD COLUMN IF NOT EXISTS report_was_prepare boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS private.atina_v2_room_report_pause_state(
 room_id uuid PRIMARY KEY REFERENCES public.atina_v2_rooms(id) ON DELETE CASCADE,
 paused_at timestamptz NOT NULL, remaining_ms integer NOT NULL DEFAULT 0,
 was_prepare boolean NOT NULL DEFAULT false, was_timed boolean NOT NULL DEFAULT false
);
CREATE TABLE IF NOT EXISTS private.atina_v2_room_report_pause_leases(
 room_id uuid NOT NULL REFERENCES public.atina_v2_rooms(id) ON DELETE CASCADE,
 player_id uuid NOT NULL REFERENCES public.atina_v2_room_players(id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL, PRIMARY KEY(room_id,player_id)
);
REVOKE ALL ON private.atina_v2_room_report_pause_state,private.atina_v2_room_report_pause_leases FROM PUBLIC,anon,authenticated;

-- Track the start of each preparation window on the authoritative session.
CREATE OR REPLACE FUNCTION private.atina_v2_local_challenge_started_at()
RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NEW.position IS DISTINCT FROM OLD.position THEN
  NEW.challenge_started_at := clock_timestamp();
 END IF;
 RETURN NEW;
END
$$;
DROP TRIGGER IF EXISTS atina_v2_local_challenge_started_at ON private.atina_v2_local_sessions;
CREATE TRIGGER atina_v2_local_challenge_started_at
BEFORE UPDATE OF position ON private.atina_v2_local_sessions
FOR EACH ROW EXECUTE FUNCTION private.atina_v2_local_challenge_started_at();

-- A trigger guard means every existing gameplay RPC is covered, including less common
-- actions (proposal voting, reveal, pass and next round), without trusting the browser.
CREATE OR REPLACE FUNCTION private.atina_v2_local_report_pause_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF OLD.report_paused_at IS NOT NULL AND (
   (to_jsonb(NEW)-ARRAY['deadline_at','challenge_started_at','report_paused_at','report_remaining_ms','report_was_prepare','updated_at'])
    IS DISTINCT FROM
   (to_jsonb(OLD)-ARRAY['deadline_at','challenge_started_at','report_paused_at','report_remaining_ms','report_was_prepare','updated_at'])
   OR (NEW.challenge_started_at IS DISTINCT FROM OLD.challenge_started_at AND NEW.report_paused_at IS NOT NULL)
 ) THEN
   RAISE EXCEPTION 'A partida está pausada enquanto o reporte está aberto.' USING ERRCODE='55000';
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS atina_v2_local_report_pause_guard ON private.atina_v2_local_sessions;
CREATE TRIGGER atina_v2_local_report_pause_guard BEFORE UPDATE ON private.atina_v2_local_sessions
FOR EACH ROW EXECUTE FUNCTION private.atina_v2_local_report_pause_guard();

CREATE OR REPLACE FUNCTION public.atina_v2_local_report_pause(p_session_id uuid,p_token text,p_action text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v private.atina_v2_local_sessions%rowtype; n timestamptz:=clock_timestamp();
BEGIN
 IF p_action IS NULL OR p_action NOT IN ('pause','resume') THEN RAISE EXCEPTION 'Ação inválida.' USING ERRCODE='22023'; END IF;
 SELECT * INTO v FROM private.atina_v2_local_sessions WHERE id=p_session_id
  AND token_hash=extensions.digest(convert_to(coalesce(p_token,''),'UTF8'),'sha256') FOR UPDATE;
 IF NOT FOUND OR v.expires_at<=n THEN RAISE EXCEPTION 'Sessão inválida ou expirada.' USING ERRCODE='28000'; END IF;
 IF p_action='pause' AND v.report_paused_at IS NULL THEN
  UPDATE private.atina_v2_local_sessions SET report_paused_at=n,
   report_remaining_ms=CASE WHEN deadline_at IS NOT NULL THEN greatest(0,ceil(extract(epoch FROM(deadline_at-n))*1000)::integer)
    WHEN revealed_clues=0 AND challenge_started_at IS NOT NULL THEN greatest(0,ceil(extract(epoch FROM(challenge_started_at+interval '10 seconds'-n))*1000)::integer)
    ELSE NULL END,
   report_was_prepare=(deadline_at IS NULL AND revealed_clues=0 AND challenge_started_at IS NOT NULL),
   deadline_at=NULL,updated_at=n WHERE id=v.id RETURNING * INTO v;
 ELSIF p_action='resume' AND v.report_paused_at IS NOT NULL THEN
  UPDATE private.atina_v2_local_sessions SET
   deadline_at=CASE WHEN report_remaining_ms IS NULL OR report_was_prepare THEN NULL ELSE n+make_interval(secs=>report_remaining_ms/1000.0) END,
   challenge_started_at=CASE WHEN report_was_prepare THEN n-make_interval(secs=>greatest(0,10-report_remaining_ms/1000.0)) ELSE challenge_started_at END,
   report_paused_at=NULL,report_remaining_ms=NULL,report_was_prepare=false,updated_at=n WHERE id=v.id RETURNING * INTO v;
 END IF;
 RETURN private.atina_v2_local_public_state(v)||jsonb_build_object('report_paused',v.report_paused_at IS NOT NULL);
END $$;
GRANT EXECUTE ON FUNCTION public.atina_v2_local_report_pause(uuid,text,text) TO anon,authenticated;

CREATE OR REPLACE FUNCTION private.atina_v2_room_report_pause_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM private.atina_v2_room_report_pause_state WHERE room_id=OLD.room_id)
 AND (to_jsonb(NEW)-ARRAY['deadline_at','created_at','updated_at'])
     IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['deadline_at','created_at','updated_at']) THEN
  RAISE EXCEPTION 'A sala está pausada enquanto existe um reporte aberto.' USING ERRCODE='55000';
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS atina_v2_room_report_pause_guard ON private.atina_v2_room_game_state;
CREATE TRIGGER atina_v2_room_report_pause_guard BEFORE UPDATE ON private.atina_v2_room_game_state
FOR EACH ROW EXECUTE FUNCTION private.atina_v2_room_report_pause_guard();

CREATE OR REPLACE FUNCTION private.atina_v2_room_json_report_pause_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.game_state IS DISTINCT FROM OLD.game_state
 AND EXISTS(SELECT 1 FROM private.atina_v2_room_report_pause_state WHERE room_id=OLD.id)
 AND (NEW.game_state-ARRAY['deadline','report_paused','revision','pause']) IS DISTINCT FROM (OLD.game_state-ARRAY['deadline','report_paused','revision','pause']) THEN
  RAISE EXCEPTION 'A sala está pausada enquanto existe um reporte aberto.' USING ERRCODE='55000';
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS atina_v2_room_json_report_pause_guard ON public.atina_v2_rooms;
CREATE TRIGGER atina_v2_room_json_report_pause_guard BEFORE UPDATE OF game_state ON public.atina_v2_rooms
FOR EACH ROW EXECUTE FUNCTION private.atina_v2_room_json_report_pause_guard();

-- Reconcile abandoned report modals. A lease is renewed every 10 seconds and expires after 35.
CREATE OR REPLACE FUNCTION private.atina_v2_room_report_pause_reconcile(p_room_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE s private.atina_v2_room_report_pause_state%rowtype; g private.atina_v2_room_game_state%rowtype; n timestamptz:=clock_timestamp();
BEGIN
 IF NOT EXISTS(SELECT 1 FROM private.atina_v2_room_report_pause_leases WHERE room_id=p_room_id AND expires_at<=n)
 THEN RETURN EXISTS(SELECT 1 FROM private.atina_v2_room_report_pause_state WHERE room_id=p_room_id); END IF;
 PERFORM 1 FROM public.atina_v2_rooms WHERE id=p_room_id FOR UPDATE;
 DELETE FROM private.atina_v2_room_report_pause_leases WHERE room_id=p_room_id AND expires_at<=n;
 IF EXISTS(SELECT 1 FROM private.atina_v2_room_report_pause_leases WHERE room_id=p_room_id) THEN RETURN true; END IF;
 SELECT * INTO s FROM private.atina_v2_room_report_pause_state WHERE room_id=p_room_id FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 SELECT * INTO g FROM private.atina_v2_room_game_state WHERE room_id=p_room_id FOR UPDATE;
 IF FOUND THEN
  IF s.was_prepare THEN
   UPDATE private.atina_v2_room_game_state SET created_at=n-make_interval(secs=>greatest(0,10-s.remaining_ms/1000.0)),updated_at=n WHERE room_id=p_room_id;
  ELSIF s.was_timed THEN
   UPDATE private.atina_v2_room_game_state SET deadline_at=n+make_interval(secs=>s.remaining_ms/1000.0),updated_at=n WHERE room_id=p_room_id;
  END IF;
 END IF;
 DELETE FROM private.atina_v2_room_report_pause_state WHERE room_id=p_room_id;
 UPDATE public.atina_v2_rooms SET game_state=jsonb_set(game_state,'{deadline}',to_jsonb(coalesce((SELECT CASE WHEN deadline_at IS NULL THEN 0 ELSE floor(extract(epoch FROM deadline_at)*1000)::bigint END FROM private.atina_v2_room_game_state WHERE room_id=p_room_id),0)),true)||jsonb_build_object('report_paused',false),state_version=state_version+1,updated_at=n WHERE id=p_room_id;
 RETURN false;
END $$;

CREATE OR REPLACE FUNCTION public.atina_v2_room_report_pause(p_room_id uuid,p_token text,p_action text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE p public.atina_v2_room_players%rowtype; r public.atina_v2_rooms%rowtype;
 g private.atina_v2_room_game_state%rowtype; s private.atina_v2_room_report_pause_state%rowtype;
 n timestamptz:=clock_timestamp(); first_lease boolean; active_pause boolean;
BEGIN
 IF p_action IS NULL OR p_action NOT IN ('pause','heartbeat','resume') THEN RAISE EXCEPTION 'Ação inválida.' USING ERRCODE='22023'; END IF;
 SELECT * INTO p FROM public.atina_v2_room_players WHERE room_id=p_room_id
  AND token_hash=extensions.digest(coalesce(p_token,''),'sha256') FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Sessão da sala inválida.' USING ERRCODE='28000'; END IF;
 SELECT * INTO r FROM public.atina_v2_rooms WHERE id=p_room_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Sala não encontrada.'; END IF;
 PERFORM private.atina_v2_room_report_pause_reconcile(p_room_id);
 SELECT * INTO g FROM private.atina_v2_room_game_state WHERE room_id=p_room_id FOR UPDATE;
 IF p_action IN ('pause','heartbeat') THEN
  first_lease:=NOT EXISTS(SELECT 1 FROM private.atina_v2_room_report_pause_leases WHERE room_id=p_room_id);
  INSERT INTO private.atina_v2_room_report_pause_leases(room_id,player_id,expires_at)
   VALUES(p_room_id,p.id,n+interval '35 seconds')
   ON CONFLICT(room_id,player_id) DO UPDATE SET expires_at=excluded.expires_at;
  IF first_lease AND FOUND AND g.status='active' THEN
   INSERT INTO private.atina_v2_room_report_pause_state(room_id,paused_at,remaining_ms,was_prepare,was_timed)
   VALUES(p_room_id,n,
    CASE WHEN g.deadline_at IS NOT NULL THEN greatest(0,ceil(extract(epoch FROM(g.deadline_at-n))*1000)::integer)
         WHEN g.revealed_clues=0 THEN greatest(0,ceil(extract(epoch FROM(g.created_at+interval '10 seconds'-n))*1000)::integer)
         ELSE 0 END,g.deadline_at IS NULL AND g.revealed_clues=0,g.deadline_at IS NOT NULL)
   ON CONFLICT(room_id) DO NOTHING;
   UPDATE private.atina_v2_room_game_state SET deadline_at=NULL,updated_at=n WHERE room_id=p_room_id;
   UPDATE public.atina_v2_rooms SET game_state=jsonb_set(game_state,'{deadline}',to_jsonb(0::bigint),true)||jsonb_build_object('report_paused',true),state_version=state_version+1,updated_at=n WHERE id=p_room_id;
  END IF;
 ELSE
  DELETE FROM private.atina_v2_room_report_pause_leases WHERE room_id=p_room_id AND player_id=p.id;
  IF NOT EXISTS(SELECT 1 FROM private.atina_v2_room_report_pause_leases WHERE room_id=p_room_id) THEN
   SELECT * INTO s FROM private.atina_v2_room_report_pause_state WHERE room_id=p_room_id FOR UPDATE;
   IF FOUND THEN
    IF s.was_prepare THEN
     UPDATE private.atina_v2_room_game_state SET created_at=n-make_interval(secs=>greatest(0,10-s.remaining_ms/1000.0)),updated_at=n WHERE room_id=p_room_id;
    ELSIF s.was_timed THEN
     UPDATE private.atina_v2_room_game_state SET deadline_at=n+make_interval(secs=>s.remaining_ms/1000.0),updated_at=n WHERE room_id=p_room_id;
    END IF;
    DELETE FROM private.atina_v2_room_report_pause_state WHERE room_id=p_room_id;
    UPDATE public.atina_v2_rooms SET game_state=jsonb_set(game_state,'{deadline}',to_jsonb(coalesce((SELECT CASE WHEN deadline_at IS NULL THEN 0 ELSE floor(extract(epoch FROM deadline_at)*1000)::bigint END FROM private.atina_v2_room_game_state WHERE room_id=p_room_id),0)),true)||jsonb_build_object('report_paused',false),state_version=state_version+1,updated_at=n WHERE id=p_room_id;
   END IF;
  END IF;
 END IF;
 active_pause:=EXISTS(SELECT 1 FROM private.atina_v2_room_report_pause_state WHERE room_id=p_room_id);
 RETURN jsonb_build_object('report_paused',active_pause);
END $$;
GRANT EXECUTE ON FUNCTION public.atina_v2_room_report_pause(uuid,text,text) TO anon,authenticated;

-- Patch the existing poll functions without duplicating their full implementations.
DO $patch$
DECLARE d text;
BEGIN
 SELECT pg_get_functiondef('public.atina_v2_room_state(uuid,text)'::regprocedure) INTO d;
 d:=replace(d,
  'IF NOT FOUND THEN RAISE EXCEPTION ''Sessão da sala inválida.''; END IF;',
  'IF NOT FOUND THEN RAISE EXCEPTION ''Sessão da sala inválida.''; END IF; PERFORM private.atina_v2_room_report_pause_reconcile(p_room_id);');
 d:=replace(d,
  'AND v_game.deadline_at IS NOT NULL AND v_game.deadline_at<=clock_timestamp() THEN',
  'AND v_game.deadline_at IS NOT NULL AND v_game.deadline_at<=clock_timestamp() AND NOT EXISTS(SELECT 1 FROM private.atina_v2_room_report_pause_state s WHERE s.room_id=p_room_id) THEN');
 d:=replace(d,
  '''game_state'',v_room.game_state,''team_proposal'',v_team_proposal,',
  '''game_state'',v_room.game_state,''report_paused'',EXISTS(SELECT 1 FROM private.atina_v2_room_report_pause_state s WHERE s.room_id=p_room_id),''team_proposal'',v_team_proposal,');
 IF d NOT LIKE '%report_paused%' THEN RAISE EXCEPTION 'Não foi possível integrar a pausa em atina_v2_room_state.'; END IF;
 EXECUTE d;
 SELECT pg_get_functiondef('private.atina_v2_local_public_state(private.atina_v2_local_sessions)'::regprocedure) INTO d;
 -- SQL functions must dereference composite arguments as (p_session).field.
 -- Normalize every field before re-creating the SQL-language function.
 d:=replace(d,'p_session.','(p_session).');
 d:=replace(d,'''session_id'', (p_session).id,','''session_id'', (p_session).id, ''challenge_started_at'', (p_session).challenge_started_at,');
 IF d NOT LIKE '%challenge_started_at%' THEN RAISE EXCEPTION 'Não foi possível expor o início da ronda ao cliente.'; END IF;
 EXECUTE d;
 SELECT pg_get_functiondef('public.atina_v2_local_game_state(uuid,text)'::regprocedure) INTO d;
 d:=replace(d,
  'and v_session.deadline_at is not null and v_session.deadline_at <= clock_timestamp() then',
  'and v_session.deadline_at is not null and v_session.deadline_at <= clock_timestamp() and v_session.report_paused_at is null then');
 d:=replace(d,
  'return private.atina_v2_local_public_state(v_session);',
  'return private.atina_v2_local_public_state(v_session)||jsonb_build_object(''report_paused'',v_session.report_paused_at is not null);');
 IF d NOT LIKE '%report_paused%' THEN RAISE EXCEPTION 'Não foi possível integrar a pausa em atina_v2_local_game_state.'; END IF;
 EXECUTE d;
END $patch$;

 -- Explicit guards cover RPC branches that can return or write votes/answers
 -- without updating the game-state row (for example wrong answers and pending votes).
 DO $actions$
 DECLARE fn text; d text; needle text; replacement text;
 BEGIN
  FOREACH fn IN ARRAY ARRAY[
   'public.atina_v2_reveal_room_clue(uuid,text)',
   'public.atina_v2_pass_room_challenge(uuid,text)',
   'public.atina_v2_submit_room_answer(uuid,text,text)',
   'public.atina_v2_next_room_challenge(uuid,text)',
   'public.atina_v2_submit_team_proposal(uuid,text,integer,text,boolean,integer)',
   'public.atina_v2_vote_team_proposal(uuid,text,uuid,boolean)'
  ] LOOP
   SELECT pg_get_functiondef(fn::regprocedure) INTO d;
   needle := 'select * into v_room from public.atina_v2_rooms where id=p_room_id for update;';
   replacement := needle || E'\n if exists(select 1 from private.atina_v2_room_report_pause_state where room_id=p_room_id) then raise exception ''A sala está pausada enquanto existe um reporte aberto.'' using errcode=''55000''; end if;';
   IF position(needle in d)=0 THEN
    needle := 'SELECT * INTO v_room FROM public.atina_v2_rooms WHERE id=p_room_id FOR UPDATE;';
    replacement := needle || E'\n IF EXISTS(SELECT 1 FROM private.atina_v2_room_report_pause_state WHERE room_id=p_room_id) THEN RAISE EXCEPTION ''A sala está pausada enquanto existe um reporte aberto.'' USING ERRCODE=''55000''; END IF;';
   END IF;
   IF position(needle in d)=0 THEN RAISE EXCEPTION 'Não foi possível proteger a RPC % contra pausa de reporte.',fn; END IF;
   d:=replace(d,needle,replacement);
   EXECUTE d;
  END LOOP;
 END; $actions$;
