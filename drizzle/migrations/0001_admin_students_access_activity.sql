CREATE TYPE public.app_role AS ENUM ('admin', 'user');
CREATE TABLE public.user_roles (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 role public.app_role NOT NULL,
 UNIQUE(user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own roles" ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;
REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;
CREATE TABLE public.student_access (
 user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
 full_access boolean NOT NULL DEFAULT false,
 changed_by uuid,
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.student_access TO authenticated;
GRANT ALL ON public.student_access TO service_role;
ALTER TABLE public.student_access ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own or admin access" ON public.student_access FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin insert access" ON public.student_access FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin') AND changed_by = auth.uid());
CREATE POLICY "Admin update access" ON public.student_access FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin') AND changed_by = auth.uid());
CREATE TABLE public.student_activity (
 user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
 last_access_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.student_activity TO authenticated;
GRANT ALL ON public.student_activity TO service_role;
ALTER TABLE public.student_activity ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own or admin activity" ON public.student_activity FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));
INSERT INTO public.student_activity(user_id,last_access_at) SELECT p.id,u.last_sign_in_at FROM public.profiles p JOIN auth.users u ON u.id=p.id WHERE u.last_sign_in_at IS NOT NULL;
CREATE FUNCTION public.record_student_visit() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
 INSERT INTO public.student_activity(user_id,last_access_at) VALUES(auth.uid(),now()) ON CONFLICT(user_id) DO UPDATE SET last_access_at=EXCLUDED.last_access_at;
END;
$$;
REVOKE ALL ON FUNCTION public.record_student_visit() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_student_visit() TO authenticated;
CREATE FUNCTION public.admin_students() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Administrator access required' USING ERRCODE='42501'; END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object(
 'id',p.id,'name',p.name,'country',p.country,
 'contact',CASE WHEN u.email LIKE '%@telefone.nanolingo.app' THEN '+' || split_part(u.email,'@',1) ELSE coalesce(u.email,u.phone,'') END,
 'lastAccessAt',a.last_access_at,'lastPracticeDay',pr.data->>'lastDay',
 'progress',coalesce(pr.data,'{}'::jsonb),'fullAccess',coalesce(sa.full_access,false),'createdAt',p.created_at
 ) ORDER BY p.created_at DESC) FROM public.profiles p JOIN auth.users u ON u.id=p.id LEFT JOIN public.student_activity a ON a.user_id=p.id LEFT JOIN public.student_access sa ON sa.user_id=p.id LEFT JOIN public.user_progress pr ON pr.user_id=p.id),'[]'::jsonb);
END;
$$;
REVOKE ALL ON FUNCTION public.admin_students() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_students() TO authenticated;