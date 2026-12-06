-- Per-client abuse controls for anonymous ATINA error-report submissions.
-- Raw IP addresses and pseudonyms are never stored: callers supply server-keyed HMAC-SHA256 digests.
CREATE TABLE IF NOT EXISTS private.atina_error_report_client_rate_limits (
  subject_type text NOT NULL CHECK (subject_type IN ('ip', 'nickname')),
  subject_hash text NOT NULL CHECK (subject_hash ~ '^[0-9a-f]{64}$'),
  window_start timestamptz NOT NULL,
  request_count integer NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  PRIMARY KEY (subject_type, subject_hash, window_start)
);

CREATE INDEX IF NOT EXISTS atina_error_report_client_rate_limits_window_idx
  ON private.atina_error_report_client_rate_limits(window_start);

ALTER TABLE private.atina_error_report_client_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.atina_error_report_client_rate_limits FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE private.atina_error_report_client_rate_limits TO service_role;

CREATE OR REPLACE FUNCTION public.atina_error_report_consume_client_limit(
  p_ip_hash text,
  p_nickname_hash text,
  p_ip_limit integer DEFAULT 10,
  p_nickname_limit integer DEFAULT 3
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_now timestamptz := clock_timestamp();
  v_window_start timestamptz;
  v_ip_count integer;
  v_nickname_count integer;
BEGIN
  IF p_ip_hash IS NULL OR p_ip_hash !~ '^[0-9a-f]{64}$'
     OR (p_nickname_hash IS NOT NULL AND p_nickname_hash !~ '^[0-9a-f]{64}
    RETURN false;
  END IF;

  -- Fixed ten-minute windows keep the table bounded and make concurrent increments atomic.
  v_window_start := to_timestamp(floor(extract(epoch FROM v_now) / 600) * 600);

  INSERT INTO private.atina_error_report_client_rate_limits AS limits
    (subject_type, subject_hash, window_start, request_count)
  VALUES ('ip', p_ip_hash, v_window_start, 1)
  ON CONFLICT (subject_type, subject_hash, window_start)
  DO UPDATE SET request_count = limits.request_count + 1
  RETURNING request_count INTO v_ip_count;

  IF p_nickname_hash IS NOT NULL THEN
    INSERT INTO private.atina_error_report_client_rate_limits AS limits
      (subject_type, subject_hash, window_start, request_count)
    VALUES ('nickname', p_nickname_hash, v_window_start, 1)
    ON CONFLICT (subject_type, subject_hash, window_start)
    DO UPDATE SET request_count = limits.request_count + 1
    RETURNING request_count INTO v_nickname_count;
  END IF;

  DELETE FROM private.atina_error_report_client_rate_limits
  WHERE window_start < v_window_start - interval '1 day';

  RETURN v_ip_count <= p_ip_limit AND (p_nickname_hash IS NULL OR v_nickname_count <= p_nickname_limit);
END;
$$;

REVOKE ALL ON FUNCTION public.atina_error_report_consume_client_limit(text, text, integer, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.atina_error_report_consume_client_limit(text, text, integer, integer)
  TO service_role;
)
     OR p_ip_limit IS NULL OR p_ip_limit < 1 OR p_ip_limit > 100
     OR p_nickname_limit IS NULL OR p_nickname_limit < 1 OR p_nickname_limit > 50 THEN
    RETURN false;
  END IF;

  -- Fixed ten-minute windows keep the table bounded and make concurrent increments atomic.
  v_window_start := to_timestamp(floor(extract(epoch FROM v_now) / 600) * 600);

  INSERT INTO private.atina_error_report_client_rate_limits AS limits
    (subject_type, subject_hash, window_start, request_count)
  VALUES ('ip', p_ip_hash, v_window_start, 1)
  ON CONFLICT (subject_type, subject_hash, window_start)
  DO UPDATE SET request_count = limits.request_count + 1
  RETURNING request_count INTO v_ip_count;

  INSERT INTO private.atina_error_report_client_rate_limits AS limits
    (subject_type, subject_hash, window_start, request_count)
  VALUES ('nickname', p_nickname_hash, v_window_start, 1)
  ON CONFLICT (subject_type, subject_hash, window_start)
  DO UPDATE SET request_count = limits.request_count + 1
  RETURNING request_count INTO v_nickname_count;

  DELETE FROM private.atina_error_report_client_rate_limits
  WHERE window_start < v_window_start - interval '1 day';

  RETURN v_ip_count <= p_ip_limit AND v_nickname_count <= p_nickname_limit;
END;
$$;

REVOKE ALL ON FUNCTION public.atina_error_report_consume_client_limit(text, text, integer, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.atina_error_report_consume_client_limit(text, text, integer, integer)
  TO service_role;
