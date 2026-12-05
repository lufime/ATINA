-- Remove direct client execution from an obsolete Mímicas card endpoint and
-- from trigger-only notification functions. Triggers continue to invoke their
-- functions; clients do not need EXECUTE privileges for trigger execution.
BEGIN;

DO $migration$
BEGIN
  -- Support both signatures found across historical deployments.
  IF to_regprocedure('public.atina_v2_local_mime_card(integer[])') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.atina_v2_local_mime_card(integer[]) FROM PUBLIC, anon, authenticated';
  END IF;

  IF to_regprocedure('public.atina_v2_local_mime_card(bigint[])') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.atina_v2_local_mime_card(bigint[]) FROM PUBLIC, anon, authenticated';
  END IF;
END
$migration$;

REVOKE ALL ON FUNCTION public.atina_notification_friend_event() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.atina_notification_game_invite_event() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.atina_notifications_keep_latest_10() FROM PUBLIC, anon, authenticated;

COMMIT;
