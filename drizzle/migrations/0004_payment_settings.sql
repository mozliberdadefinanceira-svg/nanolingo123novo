CREATE TABLE public.payment_settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.payment_settings TO authenticated;
GRANT ALL ON public.payment_settings TO service_role;
ALTER TABLE public.payment_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin read payments" ON public.payment_settings FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin insert payments" ON public.payment_settings FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin') AND updated_by = auth.uid());
CREATE POLICY "Admin update payments" ON public.payment_settings FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin') AND updated_by = auth.uid());
CREATE POLICY "Admin read payment images" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'payment-images' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin upload payment images" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'payment-images' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin update payment images" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'payment-images' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin delete payment images" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'payment-images' AND public.has_role(auth.uid(), 'admin'));