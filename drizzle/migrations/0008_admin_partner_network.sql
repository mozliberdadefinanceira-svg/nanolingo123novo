CREATE OR REPLACE FUNCTION public.admin_partner_network()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Not allowed'; END IF;
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'country', p.country, 'invited', inv.list) ORDER BY jsonb_array_length(inv.list) DESC)
    FROM public.profiles p
    JOIN LATERAL (
      SELECT jsonb_agg(jsonb_build_object(
        'name', c.name, 'country', c.country, 'joinedAt', r.created_at,
        'plan', COALESCE(CASE WHEN sa.plan IN ('basic','advanced') AND (sa.plan_expires_at IS NULL OR sa.plan_expires_at > now()) THEN sa.plan END, 'free'),
        'sub', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', c2.name, 'joinedAt', r2.created_at) ORDER BY r2.created_at DESC)
                FROM public.referrals r2 JOIN public.profiles c2 ON c2.id = r2.referred_id WHERE r2.referrer_id = c.id), '[]'::jsonb)
      ) ORDER BY r.created_at DESC) AS list
      FROM public.referrals r JOIN public.profiles c ON c.id = r.referred_id
      LEFT JOIN public.student_access sa ON sa.user_id = c.id
      WHERE r.referrer_id = p.id
    ) inv ON inv.list IS NOT NULL
  ), '[]'::jsonb);
END $$;
REVOKE ALL ON FUNCTION public.admin_partner_network() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_partner_network() TO authenticated;