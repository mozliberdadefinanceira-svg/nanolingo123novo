ALTER TABLE public.payment_requests ADD COLUMN rejection_reason text NOT NULL DEFAULT '';

CREATE UNIQUE INDEX payment_one_pending_per_student ON public.payment_requests(user_id) WHERE status = 'pending';
CREATE UNIQUE INDEX payment_unique_approved_reference ON public.payment_requests(country, method, lower(btrim(reference))) WHERE status = 'approved' AND btrim(reference) <> '';
CREATE UNIQUE INDEX payment_unique_approved_proof ON public.payment_requests(proof_path) WHERE status = 'approved' AND proof_path <> '';

CREATE OR REPLACE FUNCTION public.validate_payment_request()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE settings jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.user_id <> auth.uid() OR NEW.status <> 'pending' OR NEW.reviewed_by IS NOT NULL OR NEW.reviewed_at IS NOT NULL OR NEW.rejection_reason <> '' THEN
      RAISE EXCEPTION 'Invalid payment request' USING ERRCODE='42501';
    END IF;
    PERFORM 1 FROM public.profiles WHERE id = NEW.user_id FOR UPDATE;
    IF NEW.plan NOT IN ('basic','advanced') OR NEW.country NOT IN ('MZ','BR') OR
       (NEW.country = 'BR' AND NEW.method <> 'pix') OR
       (NEW.country = 'MZ' AND NEW.method NOT IN ('mpesa','emola','bank')) OR
       (btrim(NEW.reference) = '' AND NEW.proof_path = '') THEN RAISE EXCEPTION 'Payment details required'; END IF;
    IF length(NEW.reference) > 200 OR length(NEW.proof_path) > 300 THEN RAISE EXCEPTION 'Payment details too long'; END IF;
    IF NEW.proof_path <> '' AND NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='payment-proofs' AND name=NEW.proof_path AND split_part(name,'/',1)=auth.uid()::text) THEN RAISE EXCEPTION 'Receipt file not found'; END IF;
    SELECT data INTO settings FROM public.payment_settings WHERE id=1;
    NEW.amount := coalesce(settings->CASE WHEN NEW.country='BR' THEN 'br' ELSE 'mz' END->>NEW.plan,'');
    RETURN NEW;
  END IF;
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE='42501'; END IF;
  IF OLD.status <> 'pending' OR NEW.status NOT IN ('approved','rejected') THEN RAISE EXCEPTION 'Payment already reviewed'; END IF;
  IF (NEW.user_id,NEW.plan,NEW.country,NEW.method,NEW.reference,NEW.proof_path,NEW.amount,NEW.created_at) IS DISTINCT FROM (OLD.user_id,OLD.plan,OLD.country,OLD.method,OLD.reference,OLD.proof_path,OLD.amount,OLD.created_at) THEN RAISE EXCEPTION 'Payment details cannot be changed'; END IF;
  IF NEW.status='rejected' AND (length(btrim(NEW.rejection_reason)) < 3 OR length(NEW.rejection_reason)>1000) THEN RAISE EXCEPTION 'Rejection reason required'; END IF;
  NEW.rejection_reason := CASE WHEN NEW.status='rejected' THEN btrim(NEW.rejection_reason) ELSE '' END;
  NEW.reviewed_by := auth.uid(); NEW.reviewed_at := now();
  PERFORM 1 FROM public.profiles WHERE id=NEW.user_id FOR UPDATE;
  INSERT INTO public.student_access(user_id,plan,full_access,changed_by,updated_at)
  VALUES(NEW.user_id, CASE WHEN NEW.status='rejected' THEN 'free' ELSE NEW.plan END, NEW.status='approved' AND NEW.plan='advanced', auth.uid(), now())
  ON CONFLICT(user_id) DO UPDATE SET
    plan=CASE WHEN NEW.status='approved' AND student_access.plan='advanced' THEN 'advanced' ELSE EXCLUDED.plan END,
    full_access=CASE WHEN NEW.status='approved' AND student_access.plan='advanced' THEN true ELSE EXCLUDED.full_access END,
    changed_by=EXCLUDED.changed_by, updated_at=EXCLUDED.updated_at;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.validate_payment_request() FROM PUBLIC;
CREATE TRIGGER validate_payment_request BEFORE INSERT OR UPDATE ON public.payment_requests FOR EACH ROW EXECUTE FUNCTION public.validate_payment_request();

CREATE OR REPLACE FUNCTION public.my_plan()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT CASE
 WHEN EXISTS(SELECT 1 FROM public.student_access WHERE user_id=auth.uid() AND plan='advanced') OR EXISTS(SELECT 1 FROM public.payment_requests WHERE user_id=auth.uid() AND status='pending' AND plan='advanced') THEN 'advanced'
 WHEN EXISTS(SELECT 1 FROM public.student_access WHERE user_id=auth.uid() AND plan='basic') OR EXISTS(SELECT 1 FROM public.payment_requests WHERE user_id=auth.uid() AND status='pending' AND plan='basic') THEN 'basic'
 ELSE 'free' END
$$;
REVOKE ALL ON FUNCTION public.my_plan() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_plan() TO authenticated, service_role;
