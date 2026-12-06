-- Harden account authentication without introducing paid anti-bot services.
-- A correct password/recovery key must still work during a failed-attempt
-- cooldown, so an attacker cannot lock a victim out by submitting bad guesses.
-- Failed guesses remain throttled per account; all credential failures are
-- deliberately indistinguishable to avoid account/lock-state enumeration.

BEGIN;

CREATE OR REPLACE FUNCTION public.atina_account_login(p_nickname text,p_password text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_account private.atina_player_accounts;
  v_failure private.atina_account_auth_failures;
  v_session_token text;
  v_profile jsonb;
  v_now timestamptz := clock_timestamp();
BEGIN
  IF p_password IS NULL OR octet_length(convert_to(p_password,'UTF8')) > 72 THEN
    RETURN jsonb_build_object('ok',false,'message','Pseudónimo ou palavra-passe incorretos.');
  END IF;

  SELECT * INTO v_account
    FROM private.atina_player_accounts
   WHERE nickname_normalized=lower(btrim(coalesce(p_nickname,'')))
   FOR UPDATE;

  IF NOT FOUND THEN
    -- Perform a bcrypt operation for unknown nicknames too, reducing timing
    -- differences between an unknown account and an incorrect password.
    PERFORM extensions.crypt(p_password,extensions.gen_salt('bf',12));
    RETURN jsonb_build_object('ok',false,'message','Pseudónimo ou palavra-passe incorretos.');
  END IF;

  SELECT * INTO v_failure
    FROM private.atina_account_auth_failures
   WHERE account_id=v_account.id
   FOR UPDATE;

  IF v_account.password_hash <> extensions.crypt(p_password,v_account.password_hash) THEN
    -- A cooldown blocks further guesses, but never blocks the legitimate owner
    -- who supplies the correct credential.
    IF coalesce(v_failure.locked_until > v_now,false) THEN
      RETURN jsonb_build_object('ok',false,'message','Pseudónimo ou palavra-passe incorretos.');
    END IF;

    INSERT INTO private.atina_account_auth_failures(account_id,failed_attempts,window_started_at,locked_until,updated_at)
    VALUES(v_account.id,1,v_now,NULL,v_now)
    ON CONFLICT(account_id) DO UPDATE SET
      failed_attempts=CASE
        WHEN private.atina_account_auth_failures.window_started_at<=v_now-interval '15 minutes'
          THEN 1
        ELSE private.atina_account_auth_failures.failed_attempts+1
      END,
      window_started_at=CASE
        WHEN private.atina_account_auth_failures.window_started_at<=v_now-interval '15 minutes'
          THEN v_now
        ELSE private.atina_account_auth_failures.window_started_at
      END,
      locked_until=CASE
        WHEN (CASE
          WHEN private.atina_account_auth_failures.window_started_at<=v_now-interval '15 minutes'
            THEN 1
          ELSE private.atina_account_auth_failures.failed_attempts+1
        END)>=5
          THEN v_now+interval '15 minutes'
        ELSE NULL
      END,
      updated_at=v_now;

    RETURN jsonb_build_object('ok',false,'message','Pseudónimo ou palavra-passe incorretos.');
  END IF;

  DELETE FROM private.atina_account_auth_failures WHERE account_id=v_account.id;
  v_session_token := encode(extensions.gen_random_bytes(32),'hex');
  UPDATE private.atina_player_accounts
     SET session_token_hash=extensions.digest(convert_to(v_session_token,'UTF8'),'sha256'),
         session_expires_at=v_now+interval '30 days',
         updated_at=v_now
   WHERE id=v_account.id;

  SELECT jsonb_build_object(
    'player_id',p.id,
    'nickname',p.nickname,
    'xp',p.total_xp,
    'level',floor(p.total_xp/250.0)::integer+1,
    'total_challenges',p.total_challenges,
    'daily_count',CASE WHEN p.daily_date=current_date THEN p.daily_count ELSE 0 END
  )
    INTO v_profile
    FROM private.atina_players p
   WHERE p.id=v_account.player_id;

  RETURN jsonb_build_object('ok',true,'session_token',v_session_token,'profile',v_profile);
END;
$function$;

CREATE OR REPLACE FUNCTION public.atina_account_recover(p_nickname text,p_recovery_key text,p_new_password text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_account private.atina_player_accounts;
  v_failure private.atina_account_auth_failures;
  v_session_token text;
  v_new_recovery_key text;
  v_now timestamptz := clock_timestamp();
BEGIN
  IF p_new_password IS NULL
     OR char_length(p_new_password)<10
     OR octet_length(convert_to(p_new_password,'UTF8'))>72 THEN
    RETURN jsonb_build_object('ok',false,'message','A nova palavra-passe deve ter pelo menos 10 caracteres e no máximo 72 bytes UTF-8.');
  END IF;

  SELECT * INTO v_account
    FROM private.atina_player_accounts
   WHERE nickname_normalized=lower(btrim(coalesce(p_nickname,'')))
   FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok',false,'message','Pseudónimo ou chave de recuperação inválidos.');
  END IF;

  SELECT * INTO v_failure
    FROM private.atina_account_auth_failures
   WHERE account_id=v_account.id
   FOR UPDATE;

  IF p_recovery_key IS NULL
     OR v_account.recovery_key_hash <> extensions.digest(convert_to(p_recovery_key,'UTF8'),'sha256') THEN
    -- As with login, cooldowns throttle guesses but do not prevent the owner
    -- from recovering the account with the correct single-use recovery key.
    IF coalesce(v_failure.locked_until > v_now,false) THEN
      RETURN jsonb_build_object('ok',false,'message','Pseudónimo ou chave de recuperação inválidos.');
    END IF;

    INSERT INTO private.atina_account_auth_failures(account_id,failed_attempts,window_started_at,locked_until,updated_at)
    VALUES(v_account.id,1,v_now,NULL,v_now)
    ON CONFLICT(account_id) DO UPDATE SET
      failed_attempts=CASE
        WHEN private.atina_account_auth_failures.window_started_at<=v_now-interval '15 minutes'
          THEN 1
        ELSE private.atina_account_auth_failures.failed_attempts+1
      END,
      window_started_at=CASE
        WHEN private.atina_account_auth_failures.window_started_at<=v_now-interval '15 minutes'
          THEN v_now
        ELSE private.atina_account_auth_failures.window_started_at
      END,
      locked_until=CASE
        WHEN (CASE
          WHEN private.atina_account_auth_failures.window_started_at<=v_now-interval '15 minutes'
            THEN 1
          ELSE private.atina_account_auth_failures.failed_attempts+1
        END)>=5
          THEN v_now+interval '15 minutes'
        ELSE NULL
      END,
      updated_at=v_now;

    RETURN jsonb_build_object('ok',false,'message','Pseudónimo ou chave de recuperação inválidos.');
  END IF;

  DELETE FROM private.atina_account_auth_failures WHERE account_id=v_account.id;
  v_session_token:=encode(extensions.gen_random_bytes(32),'hex');
  v_new_recovery_key:=encode(extensions.gen_random_bytes(24),'hex');

  UPDATE private.atina_player_accounts
     SET password_hash=extensions.crypt(p_new_password,extensions.gen_salt('bf',12)),
         recovery_key_hash=extensions.digest(convert_to(v_new_recovery_key,'UTF8'),'sha256'),
         session_token_hash=extensions.digest(convert_to(v_session_token,'UTF8'),'sha256'),
         session_expires_at=v_now+interval '30 days',
         updated_at=v_now
   WHERE id=v_account.id;

  RETURN jsonb_build_object(
    'ok',true,
    'session_token',v_session_token,
    'recovery_key',v_new_recovery_key,
    'recovered',true
  );
END;
$function$;

-- Public leaderboard access is intentional, but never implicit through PUBLIC.
REVOKE ALL ON FUNCTION public.atina_qi_leaderboard(integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.atina_qi_leaderboard(integer) TO anon,authenticated,service_role;

COMMIT;
