ALTER TABLE public.student_access ADD COLUMN IF NOT EXISTS plan_expires_at timestamptz;
UPDATE public.student_access SET plan_expires_at = updated_at + interval '3 months' WHERE plan IN ('basic','advanced') AND plan_expires_at IS NULL;

CREATE OR REPLACE FUNCTION public.my_plan() RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
 SELECT CASE
 WHEN EXISTS(SELECT 1 FROM public.student_access WHERE user_id=auth.uid() AND plan='advanced' AND (plan_expires_at IS NULL OR plan_expires_at > now())) OR EXISTS(SELECT 1 FROM public.payment_requests WHERE user_id=auth.uid() AND status='pending' AND plan='advanced') THEN 'advanced'
 WHEN EXISTS(SELECT 1 FROM public.student_access WHERE user_id=auth.uid() AND plan='basic' AND (plan_expires_at IS NULL OR plan_expires_at > now())) OR EXISTS(SELECT 1 FROM public.payment_requests WHERE user_id=auth.uid() AND status='pending' AND plan='basic') THEN 'basic'
 ELSE 'free' END
$$;

CREATE OR REPLACE FUNCTION public.my_plan_expiry() RETURNS timestamptz LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
 SELECT plan_expires_at FROM public.student_access WHERE user_id=auth.uid() AND plan IN ('basic','advanced') AND plan_expires_at > now()
$$;
GRANT EXECUTE ON FUNCTION public.my_plan_expiry() TO authenticated;

CREATE OR REPLACE FUNCTION public.money(t text) RETURNS numeric LANGUAGE sql IMMUTABLE AS $$
 SELECT coalesce(nullif(regexp_replace(replace(coalesce(t,''),',','.'),'[^0-9.]','','g'),'')::numeric, 0)
$$;

CREATE TABLE public.partner_commissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL,
  buyer_id uuid NOT NULL,
  payment_request_id uuid NOT NULL UNIQUE,
  plan text NOT NULL,
  currency text NOT NULL CHECK (currency IN ('MZN','BRL')),
  amount numeric(12,2) NOT NULL,
  available_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.partner_commissions TO authenticated;
GRANT ALL ON public.partner_commissions TO service_role;
ALTER TABLE public.partner_commissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own or admin commissions" ON public.partner_commissions FOR SELECT TO authenticated USING (auth.uid() = partner_id OR public.has_role(auth.uid(),'admin'));

CREATE TABLE public.partner_withdrawals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL,
  currency text NOT NULL CHECK (currency IN ('MZN','BRL')),
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  holder text NOT NULL,
  method text NOT NULL CHECK (method IN ('mpesa','emola','pix')),
  account text NOT NULL,
  key_type text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','rejected')),
  rejection_reason text NOT NULL DEFAULT '',
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.partner_withdrawals TO authenticated;
GRANT ALL ON public.partner_withdrawals TO service_role;
ALTER TABLE public.partner_withdrawals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own or admin withdrawals" ON public.partner_withdrawals FOR SELECT TO authenticated USING (auth.uid() = partner_id OR public.has_role(auth.uid(),'admin'));

CREATE TABLE public.partner_payout_details (
  user_id uuid NOT NULL,
  currency text NOT NULL CHECK (currency IN ('MZN','BRL')),
  holder text NOT NULL,
  method text NOT NULL,
  account text NOT NULL,
  key_type text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, currency)
);
GRANT SELECT ON public.partner_payout_details TO authenticated;
GRANT ALL ON public.partner_payout_details TO service_role;
ALTER TABLE public.partner_payout_details ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own payout details" ON public.partner_payout_details FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.admin_cash_withdrawals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  currency text NOT NULL CHECK (currency IN ('MZN','BRL')),
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  note text NOT NULL DEFAULT '',
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.admin_cash_withdrawals TO authenticated;
GRANT ALL ON public.admin_cash_withdrawals TO service_role;
ALTER TABLE public.admin_cash_withdrawals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin reads cash withdrawals" ON public.admin_cash_withdrawals FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));

CREATE OR REPLACE FUNCTION public.validate_payment_request() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE settings jsonb; inviter uuid; cur text; amt numeric;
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
  IF NEW.status='approved' THEN
    INSERT INTO public.student_access(user_id,plan,full_access,changed_by,updated_at,plan_expires_at)
    VALUES(NEW.user_id, NEW.plan, NEW.plan='advanced', auth.uid(), now(), now() + interval '3 months')
    ON CONFLICT(user_id) DO UPDATE SET
      plan = CASE WHEN student_access.plan='advanced' AND student_access.plan_expires_at > now() THEN 'advanced' ELSE EXCLUDED.plan END,
      full_access = CASE WHEN student_access.plan='advanced' AND student_access.plan_expires_at > now() THEN true ELSE EXCLUDED.full_access END,
      plan_expires_at = EXCLUDED.plan_expires_at, changed_by=EXCLUDED.changed_by, updated_at=EXCLUDED.updated_at;
    SELECT r.referrer_id INTO inviter FROM public.referrals r WHERE r.referred_id = NEW.user_id;
    IF inviter IS NOT NULL AND NOT public.has_role(inviter,'admin') THEN
      cur := CASE WHEN NEW.country='BR' THEN 'BRL' ELSE 'MZN' END;
      amt := CASE WHEN cur='BRL' THEN CASE WHEN NEW.plan='advanced' THEN 16.90 ELSE 10.00 END
                  ELSE CASE WHEN NEW.plan='advanced' THEN 165 ELSE 100 END END;
      INSERT INTO public.partner_commissions(partner_id,buyer_id,payment_request_id,plan,currency,amount,available_at)
      VALUES(inviter, NEW.user_id, NEW.id, NEW.plan, cur, amt, now() + interval '24 hours') ON CONFLICT (payment_request_id) DO NOTHING;
    END IF;
  ELSE
    INSERT INTO public.student_access(user_id,plan,full_access,changed_by,updated_at,plan_expires_at)
    VALUES(NEW.user_id,'free',false,auth.uid(),now(),NULL)
    ON CONFLICT(user_id) DO UPDATE SET
      plan = CASE WHEN student_access.plan_expires_at > now() THEN student_access.plan ELSE 'free' END,
      full_access = CASE WHEN student_access.plan_expires_at > now() THEN student_access.full_access ELSE false END,
      changed_by=EXCLUDED.changed_by, updated_at=EXCLUDED.updated_at;
  END IF;
  RETURN NEW;
END; $function$;

CREATE OR REPLACE FUNCTION public.partner_wallet(_uid uuid, _cur text) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT jsonb_build_object(
    'pending', coalesce((SELECT sum(amount) FROM partner_commissions WHERE partner_id=_uid AND currency=_cur AND available_at > now()),0),
    'earned', coalesce((SELECT sum(amount) FROM partner_commissions WHERE partner_id=_uid AND currency=_cur AND available_at <= now()),0),
    'inReview', coalesce((SELECT sum(amount) FROM partner_withdrawals WHERE partner_id=_uid AND currency=_cur AND status='pending'),0),
    'withdrawn', coalesce((SELECT sum(amount) FROM partner_withdrawals WHERE partner_id=_uid AND currency=_cur AND status='paid'),0))
$$;
REVOKE EXECUTE ON FUNCTION public.partner_wallet(uuid,text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.my_partner_overview() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE u uuid := auth.uid(); res jsonb;
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  SELECT jsonb_build_object(
    'code', (SELECT referral_code FROM profiles WHERE id=u),
    'isAdmin', public.has_role(u,'admin'),
    'wallets', jsonb_build_object('MZN', public.partner_wallet(u,'MZN'), 'BRL', public.partner_wallet(u,'BRL')),
    'level1', coalesce((SELECT jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'joinedAt',r.created_at,'country',p.country,
        'plan', CASE WHEN sa.plan IN ('basic','advanced') AND (sa.plan_expires_at IS NULL OR sa.plan_expires_at > now()) THEN sa.plan ELSE 'free' END,
        'commissions', coalesce((SELECT jsonb_agg(jsonb_build_object('amount',c.amount,'currency',c.currency,'plan',c.plan,'availableAt',c.available_at) ORDER BY c.created_at) FROM partner_commissions c WHERE c.partner_id=u AND c.buyer_id=p.id),'[]'::jsonb))
        ORDER BY r.created_at DESC)
      FROM referrals r JOIN profiles p ON p.id=r.referred_id LEFT JOIN student_access sa ON sa.user_id=p.id WHERE r.referrer_id=u),'[]'::jsonb),
    'level2', coalesce((SELECT jsonb_agg(jsonb_build_object('name',p2.name,'joinedAt',r2.created_at,'via',p1.name) ORDER BY r2.created_at DESC)
      FROM referrals r1 JOIN referrals r2 ON r2.referrer_id=r1.referred_id JOIN profiles p2 ON p2.id=r2.referred_id JOIN profiles p1 ON p1.id=r1.referred_id WHERE r1.referrer_id=u),'[]'::jsonb),
    'withdrawals', coalesce((SELECT jsonb_agg(jsonb_build_object('id',w.id,'currency',w.currency,'amount',w.amount,'method',w.method,'status',w.status,'reason',w.rejection_reason,'createdAt',w.created_at) ORDER BY w.created_at DESC) FROM partner_withdrawals w WHERE w.partner_id=u),'[]'::jsonb),
    'payout', coalesce((SELECT jsonb_object_agg(d.currency, jsonb_build_object('holder',d.holder,'method',d.method,'account',d.account,'keyType',d.key_type)) FROM partner_payout_details d WHERE d.user_id=u),'{}'::jsonb)
  ) INTO res;
  RETURN res;
END $$;
GRANT EXECUTE ON FUNCTION public.my_partner_overview() TO authenticated;

CREATE OR REPLACE FUNCTION public.request_partner_withdrawal(_currency text, _holder text, _method text, _account text, _key_type text) RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE u uuid := auth.uid(); w jsonb; avail numeric; minimum numeric;
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  IF public.has_role(u,'admin') THEN RAISE EXCEPTION 'Administrators are not partners' USING ERRCODE='42501'; END IF;
  IF _currency NOT IN ('MZN','BRL') THEN RAISE EXCEPTION 'Invalid currency'; END IF;
  IF (_currency='MZN' AND _method NOT IN ('mpesa','emola')) OR (_currency='BRL' AND (_method <> 'pix' OR _key_type NOT IN ('phone','email','cpf','random'))) THEN RAISE EXCEPTION 'Invalid method'; END IF;
  IF length(btrim(coalesce(_holder,''))) < 3 OR length(_holder) > 120 OR length(btrim(coalesce(_account,''))) < 5 OR length(_account) > 120 THEN RAISE EXCEPTION 'Payout details required'; END IF;
  PERFORM 1 FROM profiles WHERE id=u FOR UPDATE;
  w := public.partner_wallet(u,_currency);
  avail := (w->>'earned')::numeric - (w->>'inReview')::numeric - (w->>'withdrawn')::numeric;
  minimum := CASE WHEN _currency='BRL' THEN 12 ELSE 120 END;
  IF avail < minimum THEN RAISE EXCEPTION 'Insufficient balance' USING ERRCODE='P0001'; END IF;
  INSERT INTO partner_withdrawals(partner_id,currency,amount,holder,method,account,key_type) VALUES(u,_currency,avail,btrim(_holder),_method,btrim(_account),CASE WHEN _method='pix' THEN _key_type ELSE '' END);
  INSERT INTO partner_payout_details(user_id,currency,holder,method,account,key_type,updated_at) VALUES(u,_currency,btrim(_holder),_method,btrim(_account),CASE WHEN _method='pix' THEN _key_type ELSE '' END,now())
  ON CONFLICT(user_id,currency) DO UPDATE SET holder=EXCLUDED.holder,method=EXCLUDED.method,account=EXCLUDED.account,key_type=EXCLUDED.key_type,updated_at=now();
  RETURN avail;
END $$;
GRANT EXECUTE ON FUNCTION public.request_partner_withdrawal(text,text,text,text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.save_partner_payout(_currency text, _holder text, _method text, _account text, _key_type text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  IF (_currency='MZN' AND _method NOT IN ('mpesa','emola')) OR (_currency='BRL' AND (_method <> 'pix' OR _key_type NOT IN ('phone','email','cpf','random'))) OR _currency NOT IN ('MZN','BRL') THEN RAISE EXCEPTION 'Invalid method'; END IF;
  IF length(btrim(coalesce(_holder,''))) < 3 OR length(_holder) > 120 OR length(btrim(coalesce(_account,''))) < 5 OR length(_account) > 120 THEN RAISE EXCEPTION 'Payout details required'; END IF;
  INSERT INTO partner_payout_details(user_id,currency,holder,method,account,key_type,updated_at) VALUES(auth.uid(),_currency,btrim(_holder),_method,btrim(_account),CASE WHEN _method='pix' THEN _key_type ELSE '' END,now())
  ON CONFLICT(user_id,currency) DO UPDATE SET holder=EXCLUDED.holder,method=EXCLUDED.method,account=EXCLUDED.account,key_type=EXCLUDED.key_type,updated_at=now();
END $$;
GRANT EXECUTE ON FUNCTION public.save_partner_payout(text,text,text,text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.review_partner_withdrawal(_id uuid, _pay boolean, _reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE='42501'; END IF;
  IF NOT _pay AND length(btrim(coalesce(_reason,''))) < 3 THEN RAISE EXCEPTION 'Rejection reason required'; END IF;
  UPDATE partner_withdrawals SET status = CASE WHEN _pay THEN 'paid' ELSE 'rejected' END,
    rejection_reason = CASE WHEN _pay THEN '' ELSE left(btrim(_reason),1000) END, reviewed_by=auth.uid(), reviewed_at=now()
  WHERE id=_id AND status='pending';
  IF NOT FOUND THEN RAISE EXCEPTION 'Withdrawal already reviewed'; END IF;
END $$;
GRANT EXECUTE ON FUNCTION public.review_partner_withdrawal(uuid,boolean,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.record_admin_cash_withdrawal(_currency text, _amount numeric, _note text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE='42501'; END IF;
  IF _currency NOT IN ('MZN','BRL') OR _amount IS NULL OR _amount <= 0 THEN RAISE EXCEPTION 'Invalid amount'; END IF;
  INSERT INTO admin_cash_withdrawals(currency,amount,note,created_by) VALUES(_currency,round(_amount,2),left(coalesce(_note,''),300),auth.uid());
END $$;
GRANT EXECUTE ON FUNCTION public.record_admin_cash_withdrawal(text,numeric,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_partner_finance() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE res jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE='42501'; END IF;
  WITH cur(c, country) AS (VALUES ('MZN','MZ'),('BRL','BR')),
  cash AS (
    SELECT c,
      coalesce((SELECT sum(public.money(amount)) FROM payment_requests WHERE status='approved' AND country=cur.country),0) AS revenue,
      coalesce((SELECT sum(amount) FROM partner_commissions WHERE currency=c),0) AS commissions,
      coalesce((SELECT sum(amount) FROM partner_withdrawals WHERE currency=c AND status='paid'),0) AS partner_paid,
      coalesce((SELECT sum(amount) FROM partner_withdrawals WHERE currency=c AND status='pending'),0) AS in_review,
      coalesce((SELECT sum(amount) FROM admin_cash_withdrawals WHERE currency=c),0) AS admin_out
    FROM cur)
  SELECT jsonb_build_object(
    'cash', (SELECT jsonb_object_agg(c, jsonb_build_object('revenue',revenue,'reserve',commissions-partner_paid,'inReview',in_review,'partnerPaid',partner_paid,'adminOut',admin_out,
        'balance', revenue-partner_paid-admin_out, 'free', revenue-(commissions-partner_paid)-partner_paid-admin_out)) FROM cash),
    'withdrawals', coalesce((SELECT jsonb_agg(jsonb_build_object('id',w.id,'name',p.name,'createdAt',w.created_at,'amount',w.amount,'currency',w.currency,'holder',w.holder,'method',w.method,'account',w.account,'keyType',w.key_type,'status',w.status,'reason',w.rejection_reason) ORDER BY (w.status='pending') DESC, w.created_at DESC)
      FROM (SELECT * FROM partner_withdrawals ORDER BY created_at DESC LIMIT 300) w LEFT JOIN profiles p ON p.id=w.partner_id),'[]'::jsonb),
    'adminWithdrawals', coalesce((SELECT jsonb_agg(jsonb_build_object('currency',currency,'amount',amount,'note',note,'createdAt',created_at) ORDER BY created_at DESC) FROM (SELECT * FROM admin_cash_withdrawals ORDER BY created_at DESC LIMIT 50) a),'[]'::jsonb),
    'ranking', coalesce((SELECT jsonb_agg(x ORDER BY (x->>'invited')::int DESC) FROM (
      SELECT jsonb_build_object('name',p.name,'invited',count(DISTINCT r.referred_id),
        'mzn',coalesce((SELECT sum(amount) FROM partner_commissions c WHERE c.partner_id=p.id AND currency='MZN'),0),
        'brl',coalesce((SELECT sum(amount) FROM partner_commissions c WHERE c.partner_id=p.id AND currency='BRL'),0)) x
      FROM referrals r JOIN profiles p ON p.id=r.referrer_id WHERE NOT public.has_role(p.id,'admin') GROUP BY p.id, p.name LIMIT 200) s),'[]'::jsonb)
  ) INTO res;
  RETURN res;
END $$;
GRANT EXECUTE ON FUNCTION public.admin_partner_finance() TO authenticated;