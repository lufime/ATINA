-- Correct PL/pgSQL record/SQL alias ambiguity in report pause recovery.
-- Safe additive replacement for databases where the timer-policy migration is already applied.
CREATE OR REPLACE FUNCTION private.atina_v2_room_report_pause_reconcile(p_room_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 v_pause private.atina_v2_room_report_pause_state%rowtype;
 g private.atina_v2_room_game_state%rowtype;
 n timestamptz:=clock_timestamp();
 v_remaining_ms integer;
BEGIN
 IF NOT EXISTS(
  SELECT 1 FROM private.atina_v2_room_report_pause_leases
  WHERE room_id=p_room_id AND expires_at<=n
 ) THEN
  RETURN EXISTS(SELECT 1 FROM private.atina_v2_room_report_pause_state WHERE room_id=p_room_id);
 END IF;
 PERFORM 1 FROM public.atina_v2_rooms WHERE id=p_room_id FOR UPDATE;
 UPDATE private.atina_v2_room_report_pause_state AS pause_state
 SET discarded_ms=least(
  greatest(0,ceil(extract(epoch FROM(n-pause_state.paused_at))*1000)::integer),
  pause_state.discarded_ms+coalesce((
   SELECT sum(greatest(0,ceil(extract(epoch FROM(n-l.opened_at))*1000)::bigint))
   FROM private.atina_v2_room_report_pause_leases l
   WHERE l.room_id=p_room_id AND l.expires_at<=n
  ),0)::integer
 )
 WHERE pause_state.room_id=p_room_id;
 DELETE FROM private.atina_v2_room_report_pause_leases WHERE room_id=p_room_id AND expires_at<=n;
 IF EXISTS(SELECT 1 FROM private.atina_v2_room_report_pause_leases WHERE room_id=p_room_id) THEN
  RETURN true;
 END IF;
 SELECT * INTO v_pause FROM private.atina_v2_room_report_pause_state WHERE room_id=p_room_id FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 v_remaining_ms:=greatest(0,v_pause.remaining_ms-v_pause.discarded_ms);
 SELECT * INTO g FROM private.atina_v2_room_game_state WHERE room_id=p_room_id FOR UPDATE;
 IF FOUND THEN
  IF v_pause.was_prepare THEN
   UPDATE private.atina_v2_room_game_state
   SET created_at=n-make_interval(secs=>greatest(0,10-v_remaining_ms/1000.0)),updated_at=n
   WHERE room_id=p_room_id;
  ELSIF v_pause.was_timed THEN
   UPDATE private.atina_v2_room_game_state
   SET deadline_at=n+make_interval(secs=>v_remaining_ms/1000.0),updated_at=n
   WHERE room_id=p_room_id;
  END IF;
 END IF;
 DELETE FROM private.atina_v2_room_report_pause_state WHERE room_id=p_room_id;
 UPDATE public.atina_v2_rooms
 SET game_state=jsonb_set(game_state,'{deadline}',to_jsonb(coalesce((
   SELECT CASE WHEN deadline_at IS NULL THEN 0 ELSE floor(extract(epoch FROM deadline_at)*1000)::bigint END
   FROM private.atina_v2_room_game_state WHERE room_id=p_room_id
 ),0)),true)||jsonb_build_object('report_paused',false),
 state_version=state_version+1,updated_at=n
 WHERE id=p_room_id;
 RETURN false;
END $$;

CREATE OR REPLACE FUNCTION public.atina_v2_room_report_pause(p_room_id uuid,p_token text,p_action text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 p public.atina_v2_room_players%rowtype;
 r public.atina_v2_rooms%rowtype;
 g private.atina_v2_room_game_state%rowtype;
 v_pause private.atina_v2_room_report_pause_state%rowtype;
 n timestamptz:=clock_timestamp();
 first_lease boolean;
 active_pause boolean;
 v_remaining_ms integer;
 v_lease_opened_at timestamptz;
BEGIN
 IF p_action IS NULL OR p_action NOT IN ('pause','heartbeat','resume','discard') THEN
  RAISE EXCEPTION 'Ação inválida.' USING ERRCODE='22023';
 END IF;
 SELECT * INTO p FROM public.atina_v2_room_players
 WHERE room_id=p_room_id
   AND token_hash=extensions.digest(coalesce(p_token,''),'sha256')
 FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Sessão da sala inválida.' USING ERRCODE='28000'; END IF;
 SELECT * INTO r FROM public.atina_v2_rooms WHERE id=p_room_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Sala não encontrada.'; END IF;
 PERFORM private.atina_v2_room_report_pause_reconcile(p_room_id);
 SELECT * INTO g FROM private.atina_v2_room_game_state WHERE room_id=p_room_id FOR UPDATE;

 IF p_action IN ('pause','heartbeat') THEN
  first_lease:=NOT EXISTS(
   SELECT 1 FROM private.atina_v2_room_report_pause_leases WHERE room_id=p_room_id
  );
  INSERT INTO private.atina_v2_room_report_pause_leases(room_id,player_id,opened_at,expires_at)
  VALUES(p_room_id,p.id,n,n+interval '35 seconds')
  ON CONFLICT(room_id,player_id) DO UPDATE SET expires_at=excluded.expires_at;
  IF first_lease AND FOUND AND g.status='active' THEN
   INSERT INTO private.atina_v2_room_report_pause_state(room_id,paused_at,remaining_ms,was_prepare,was_timed)
   VALUES(p_room_id,n,
    CASE
     WHEN g.deadline_at IS NOT NULL THEN greatest(0,ceil(extract(epoch FROM(g.deadline_at-n))*1000)::integer)
     WHEN g.revealed_clues=0 THEN greatest(0,ceil(extract(epoch FROM(g.created_at+interval '10 seconds'-n))*1000)::integer)
     ELSE 0 END,
    g.deadline_at IS NULL AND g.revealed_clues=0,
    g.deadline_at IS NOT NULL)
   ON CONFLICT(room_id) DO NOTHING;
   UPDATE private.atina_v2_room_game_state SET deadline_at=NULL,updated_at=n WHERE room_id=p_room_id;
   UPDATE public.atina_v2_rooms
   SET game_state=jsonb_set(game_state,'{deadline}',to_jsonb(0::bigint),true)||jsonb_build_object('report_paused',true),
       state_version=state_version+1,updated_at=n
   WHERE id=p_room_id;
  END IF;
 ELSE
  -- A cancelled/closed report consumes the elapsed time for that player's lease.
  IF p_action='discard' THEN
   SELECT opened_at INTO v_lease_opened_at
   FROM private.atina_v2_room_report_pause_leases
   WHERE room_id=p_room_id AND player_id=p.id FOR UPDATE;
   IF FOUND THEN
    UPDATE private.atina_v2_room_report_pause_state AS pause_state
    SET discarded_ms=least(
     greatest(0,ceil(extract(epoch FROM(n-pause_state.paused_at))*1000)::integer),
     pause_state.discarded_ms+greatest(0,ceil(extract(epoch FROM(n-v_lease_opened_at))*1000)::integer)
    )
    WHERE pause_state.room_id=p_room_id;
   END IF;
  END IF;
  DELETE FROM private.atina_v2_room_report_pause_leases
  WHERE room_id=p_room_id AND player_id=p.id;
  IF NOT EXISTS(
   SELECT 1 FROM private.atina_v2_room_report_pause_leases WHERE room_id=p_room_id
  ) THEN
   SELECT * INTO v_pause FROM private.atina_v2_room_report_pause_state WHERE room_id=p_room_id FOR UPDATE;
   IF FOUND THEN
    v_remaining_ms:=greatest(0,v_pause.remaining_ms-v_pause.discarded_ms);
    IF v_pause.was_prepare THEN
     UPDATE private.atina_v2_room_game_state
     SET created_at=n-make_interval(secs=>greatest(0,10-v_remaining_ms/1000.0)),updated_at=n
     WHERE room_id=p_room_id;
    ELSIF v_pause.was_timed THEN
     UPDATE private.atina_v2_room_game_state
     SET deadline_at=n+make_interval(secs=>v_remaining_ms/1000.0),updated_at=n
     WHERE room_id=p_room_id;
    END IF;
    DELETE FROM private.atina_v2_room_report_pause_state WHERE room_id=p_room_id;
    UPDATE public.atina_v2_rooms
    SET game_state=jsonb_set(game_state,'{deadline}',to_jsonb(coalesce((
      SELECT CASE WHEN deadline_at IS NULL THEN 0 ELSE floor(extract(epoch FROM deadline_at)*1000)::bigint END
      FROM private.atina_v2_room_game_state WHERE room_id=p_room_id
    ),0)),true)||jsonb_build_object('report_paused',false),
    state_version=state_version+1,updated_at=n
    WHERE id=p_room_id;
   END IF;
  END IF;
 END IF;
 active_pause:=EXISTS(SELECT 1 FROM private.atina_v2_room_report_pause_state WHERE room_id=p_room_id);
 RETURN jsonb_build_object('report_paused',active_pause);
END $$;
GRANT EXECUTE ON FUNCTION public.atina_v2_room_report_pause(uuid,text,text) TO anon,authenticated;
