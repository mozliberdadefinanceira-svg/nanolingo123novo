ALTER TABLE public.student_access ADD COLUMN plan text NOT NULL DEFAULT 'free';
UPDATE public.student_access SET plan = 'advanced' WHERE full_access;
ALTER TABLE public.student_access ADD CONSTRAINT student_access_plan_check CHECK (plan IN ('free','basic','advanced'));

CREATE TABLE public.payment_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  plan text NOT NULL CHECK (plan IN ('basic','advanced')),
  country text NOT NULL CHECK (country IN ('MZ','BR')),
  method text NOT NULL CHECK (method IN ('mpesa','emola','bank','pix')),
  reference text NOT NULL DEFAULT '',
  proof_path text NOT NULL DEFAULT '',
  amount text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT payment_requests_reference_len CHECK (char_length(reference) <= 200),
  CONSTRAINT payment_requests_proof_or_ref CHECK (char_length(reference) > 0 OR char_length(proof_path) > 0)
);
GRANT SELECT, INSERT, UPDATE ON public.payment_requests TO authenticated;
GRANT ALL ON public.payment_requests TO service_role;
ALTER TABLE public.payment_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own or admin read requests" ON public.payment_requests FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Student creates pending request" ON public.payment_requests FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND status = 'pending' AND reviewed_by IS NULL AND reviewed_at IS NULL);
CREATE POLICY "Admin reviews requests" ON public.payment_requests FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') AND reviewed_by = auth.uid());
CREATE INDEX payment_requests_user_idx ON public.payment_requests (user_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.my_plan() RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT plan FROM public.student_access WHERE user_id = auth.uid()), 'free')
$$;
REVOKE ALL ON FUNCTION public.my_plan() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.my_plan() TO authenticated;

CREATE OR REPLACE FUNCTION public.student_payment_info() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT data FROM public.payment_settings WHERE id = 1), '{}'::jsonb)
$$;
REVOKE ALL ON FUNCTION public.student_payment_info() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.student_payment_info() TO authenticated;

CREATE POLICY "Students read payment images" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'payment-images');
CREATE POLICY "Students upload own proofs" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'payment-proofs' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Own or admin read proofs" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'payment-proofs' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.has_role(auth.uid(), 'admin')));