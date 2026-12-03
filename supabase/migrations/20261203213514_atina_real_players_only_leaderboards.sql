-- Keep public leaderboards restricted to real player accounts.
-- Historical simulation records remain untouched; only ranking projections change.

create or replace function public.atina_progress_leaderboard(p_limit integer default 50)
returns table(nickname text, xp integer, level integer, challenges integer)
language sql
stable
security definer
set search_path = ''
as $function$
  with real_players as (
    select p.nickname, p.total_xp as xp,
           private.atina_level_for_xp(p.total_xp) as level,
           p.total_challenges as challenges, p.created_at
      from private.atina_players p
    union all
    select p.nickname, p.xp,
           private.atina_level_for_xp(p.xp) as level,
           p.total_challenges as challenges, p.created_at
      from private.atina_v2_players p
  )
  select rp.nickname, rp.xp, rp.level, rp.challenges
    from real_players rp
   order by rp.xp desc, rp.challenges desc, rp.created_at asc
   limit least(greatest(coalesce(p_limit, 50), 1), 100);
$function$;

create or replace function public.atina_points_leaderboard(p_limit integer default 50)
returns table(nickname text, points integer, challenges integer)
language sql
stable
security definer
set search_path = ''
as $function$
  select p.nickname, p.total_points, p.total_challenges
    from private.atina_players p
   where p.total_points > 0
   order by p.total_points desc, p.total_challenges desc, p.created_at asc
   limit least(greatest(coalesce(p_limit, 50), 1), 100);
$function$;

create or replace function public.atina_qi_leaderboard(p_limit integer default 15)
returns table(
  nickname text,
  qi_score integer,
  challenges integer,
  accuracy numeric,
  difficulty_score numeric,
  speed_score numeric,
  consistency_score numeric
)
language sql
stable
security definer
set search_path = ''
as $function$
with per_player as (
  select
    e.actor_id,
    coalesce(max(a.nickname), max(p.nickname), max(e.nickname), 'Jogador') as player_name,
    count(*)::integer as attempts,
    avg(case when e.outcome = 'correct' then 1.0 else 0.0 end) as accuracy_rate,
    avg(case lower(coalesce(e.difficulty, ''))
      when 'easy' then 1.0 when 'facil' then 1.0 when 'fácil' then 1.0
      when 'medium' then 2.0 when 'medio' then 2.0 when 'médio' then 2.0
      when 'hard' then 3.0 when 'dificil' then 3.0 when 'difícil' then 3.0
      else null end) / 3.0 as difficulty_rate,
    avg(e.response_ms)::numeric as avg_response_ms,
    stddev_pop(case when e.outcome = 'correct' then 1.0 else 0.0 end) as outcome_deviation
  from private.atina_performance_events e
  join private.atina_player_accounts a on a.player_id = e.actor_id
  left join private.atina_players p on p.id = e.actor_id
  where e.outcome in ('correct', 'wrong', 'timeout', 'pass')
  group by e.actor_id
  having count(*) >= 1
),
ranked as (
  select pp.*,
    case when pp.avg_response_ms is null then 0::numeric
      else 1.0 - percent_rank() over (order by pp.avg_response_ms asc nulls last)
    end as speed_rate
  from per_player pp
),
components as (
  select r.*,
    greatest(0.0, least(1.0, coalesce(r.accuracy_rate, 0))) as accuracy_part,
    greatest(0.0, least(1.0, coalesce(r.difficulty_rate, 0))) as difficulty_part,
    greatest(0.0, least(1.0, coalesce(r.speed_rate, 0))) as speed_part,
    greatest(0.0, least(1.0, 1.0 - 2.0 * coalesce(r.outcome_deviation, 0))) as consistency_part
  from ranked r
)
select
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
from components c
order by 2 desc, 3 desc, 1 asc
limit least(greatest(coalesce(p_limit, 15), 1), 100);
$function$;
