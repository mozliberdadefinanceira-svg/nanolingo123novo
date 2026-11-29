ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS referral_code text;
UPDATE public.profiles SET referral_code = upper(substr(md5(id::text || random()::text), 1, 8)) WHERE referral_code IS NULL;
ALTER TABLE public.profiles ALTER COLUMN referral_code SET DEFAULT upper(substr(md5(gen_random_uuid()::text), 1, 8));
CREATE UNIQUE INDEX IF NOT EXISTS profiles_referral_code_key ON public.profiles (referral_code);

CREATE TABLE public.referrals (
  referred_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  referrer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  points integer NOT NULL DEFAULT 50,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX referrals_referrer_idx ON public.referrals (referrer_id);
GRANT SELECT ON public.referrals TO authenticated;
GRANT ALL ON public.referrals TO service_role;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own referrals" ON public.referrals FOR SELECT TO authenticated
  USING (auth.uid() = referrer_id OR auth.uid() = referred_id OR public.has_role(auth.uid(), 'admin'));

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
      INSERT INTO public.referrals (referred_id, referrer_id, points) VALUES (NEW.id, inviter, 50)
      ON CONFLICT (referred_id) DO NOTHING;
    END IF;
  END IF;
  RETURN NEW;
END; $$;