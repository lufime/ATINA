-- Keep QI identity consistent across local and room performance events.
-- Registered room participants use their permanent ATINA player id; guests retain
-- their room-scoped identity and remain outside the registered-account QI ranking.
-- Historical events are intentionally not rewritten: deleted room memberships
-- cannot be mapped to accounts safely after the fact.

CREATE OR REPLACE FUNCTION private.atina_log_room_performance()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_player public.atina_v2_room_players;
  v_actor_id uuid;
BEGIN
  SELECT * INTO v_player
    FROM public.atina_v2_room_players
   WHERE id = NEW.player_id
     AND room_id = NEW.room_id;

  IF NOT FOUND THEN
    RETURN NEW;
  END IF;

  -- Registered players have a stable account_player_id. Guests have none and
  -- keep the room participant id as their isolated performance identity.
  v_actor_id := coalesce(v_player.account_player_id, v_player.id);

  INSERT INTO private.atina_performance_events
    (actor_id, nickname, source, source_id, challenge_position,
     challenge_id, difficulty, outcome, response_ms, created_at)
  VALUES
    (v_actor_id, v_player.nickname, 'room', NEW.room_id,
     NEW.challenge_index + 1, NEW.challenge_id, NEW.difficulty,
     CASE WHEN NEW.is_correct THEN 'correct' ELSE 'wrong' END,
     NEW.response_ms, NEW.created_at)
  ON CONFLICT (source, source_id, actor_id, challenge_position) DO UPDATE
    SET outcome = EXCLUDED.outcome,
        difficulty = EXCLUDED.difficulty,
        response_ms = coalesce(
          EXCLUDED.response_ms,
          private.atina_performance_events.response_ms
        );

  RETURN NEW;
END;
$function$;

-- Public leaderboard eligibility must match the personal score and profile-rank
-- RPCs: at least 11 answered attempts (correct or wrong), not merely one event.
CREATE OR REPLACE FUNCTION public.atina_qi_leaderboard(p_limit integer DEFAULT 15)
RETURNS TABLE(
  nickname text,
  qi_score integer,
  challenges integer,
  accuracy numeric,
  difficulty_score numeric,
  speed_score numeric,
  consistency_score numeric
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
WITH per_player AS (
  SELECT
    e.actor_id,
    coalesce(max(a.nickname), max(p.nickname), max(e.nickname), 'Jogador') AS player_name,
    count(*)::integer AS attempts,
    avg(CASE WHEN e.outcome = 'correct' THEN 1.0 ELSE 0.0 END) AS accuracy_rate,
    avg(CASE lower(coalesce(e.difficulty, ''))
      WHEN 'easy' THEN 1.0 WHEN 'facil' THEN 1.0 WHEN 'fácil' THEN 1.0
      WHEN 'medium' THEN 2.0 WHEN 'medio' THEN 2.0 WHEN 'médio' THEN 2.0
      WHEN 'hard' THEN 3.0 WHEN 'dificil' THEN 3.0 WHEN 'difícil' THEN 3.0
      ELSE NULL END) / 3.0 AS difficulty_rate,
    avg(e.response_ms)::numeric AS avg_response_ms,
    stddev_pop(CASE WHEN e.outcome = 'correct' THEN 1.0 ELSE 0.0 END) AS outcome_deviation
  FROM private.atina_performance_events e
  JOIN private.atina_player_accounts a ON a.player_id = e.actor_id
  LEFT JOIN private.atina_players p ON p.id = e.actor_id
  WHERE e.outcome IN ('correct', 'wrong', 'timeout', 'pass')
  GROUP BY e.actor_id
  HAVING count(*) FILTER (WHERE e.outcome IN ('correct', 'wrong')) > 10
),
ranked AS (
  SELECT pp.*,
    CASE WHEN pp.avg_response_ms IS NULL THEN 0::numeric
      ELSE 1.0 - percent_rank() OVER (ORDER BY pp.avg_response_ms ASC NULLS LAST)
    END AS speed_rate
  FROM per_player pp
),
components AS (
  SELECT r.*,
    greatest(0.0, least(1.0, coalesce(r.accuracy_rate, 0))) AS accuracy_part,
    greatest(0.0, least(1.0, coalesce(r.difficulty_rate, 0))) AS difficulty_part,
    greatest(0.0, least(1.0, coalesce(r.speed_rate, 0))) AS speed_part,
    greatest(0.0, least(1.0, 1.0 - 2.0 * coalesce(r.outcome_deviation, 0))) AS consistency_part
  FROM ranked r
)
SELECT
  c.player_name,
  round(200.0 * (
    0.40 * c.accuracy_part +
    0.25 * c.difficulty_part +
    0.15 * c.speed_part +
    0.20 * c.consistency_part
  ))::integer,
  c.attempts,
  round((c.accuracy_part * 100)::numeric, 1),
  round((c.difficulty_part * 100)::numeric, 1),
  round((c.speed_part * 100)::numeric, 1),
  round((c.consistency_part * 100)::numeric, 1)
FROM components c
ORDER BY 2 DESC, 3 DESC, 1 ASC
LIMIT least(greatest(coalesce(p_limit, 15), 1), 100);
$function$;
