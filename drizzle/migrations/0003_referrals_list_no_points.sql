ALTER TABLE public.referrals ALTER COLUMN points SET DEFAULT 0;
UPDATE public.referrals SET points = 0 WHERE points <> 0;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE inviter uuid;
BEGIN
  INSERT INTO public.profiles (id, name, country, contact_method)
  VALUES (
    NEW.id,
    left(coalesce(NEW.raw_user_meta_data->>'name', ''), 80),
    left(coalesce(NEW.raw_user_meta_data->>'country', 'MZ'), 4),
    CASE WHEN NEW.raw_user_meta_data->>'contact_method' = 'phone' THEN 'phone' ELSE 'email' END
  ) ON CONFLICT (id) DO NOTHING;
  IF coalesce(NEW.raw_user_meta_data->>'ref', '') <> '' THEN
    SELECT id INTO inviter FROM public.profiles
      WHERE referral_code = upper(left(NEW.raw_user_meta_data->>'ref', 16)) AND id <> NEW.id;
    IF inviter IS NOT NULL THEN
      INSERT INTO public.referrals (referred_id, referrer_id, points) VALUES (NEW.id, inviter, 0)
      ON CONFLICT (referred_id) DO NOTHING;
    END IF;
  END IF;
  RETURN NEW;
END; $$;

CREATE OR REPLACE FUNCTION public.my_referrals()
RETURNS TABLE (name text, contact text, contact_method text, joined_at timestamptz, active boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.name, u.email::text, p.contact_method, r.created_at,
         EXISTS (SELECT 1 FROM public.user_progress up WHERE up.user_id = r.referred_id)
  FROM public.referrals r
  JOIN public.profiles p ON p.id = r.referred_id
  LEFT JOIN auth.users u ON u.id = r.referred_id
  WHERE r.referrer_id = auth.uid()
  ORDER BY r.created_at DESC
$$;
REVOKE ALL ON FUNCTION public.my_referrals() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.my_referrals() TO authenticated;