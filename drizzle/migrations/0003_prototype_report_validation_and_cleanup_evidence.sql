CREATE TABLE public.cleanup_evidence (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 report_id uuid NOT NULL REFERENCES public.reports(id),
 user_id uuid NOT NULL REFERENCES public.profiles(id),
 photo_path text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.cleanup_evidence TO authenticated;
GRANT ALL ON public.cleanup_evidence TO service_role;
ALTER TABLE public.cleanup_evidence ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Reporter and staff view cleanup evidence" ON public.cleanup_evidence FOR SELECT TO authenticated USING (public.is_staff(auth.uid()) OR EXISTS (SELECT 1 FROM public.reports r WHERE r.id = report_id AND r.user_id = auth.uid()));

CREATE OR REPLACE FUNCTION public.complete_municipality_cleanup(p_report uuid, p_photo text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.reports;
BEGIN
 IF auth.uid() IS NULL OR NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'Only authorized municipality staff can record cleanup.'; END IF;
 SELECT * INTO r FROM public.reports WHERE id=p_report FOR UPDATE;
 IF r.id IS NULL THEN RAISE EXCEPTION 'Report not found.'; END IF;
 IF r.status NOT IN ('acknowledged','in_progress') THEN RAISE EXCEPTION 'Acknowledge the report before recording cleanup.'; END IF;
 IF p_photo IS NULL OR length(p_photo)>300 OR split_part(p_photo,'/',1)<>auth.uid()::text OR NOT EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id='report-photos' AND name=p_photo AND owner_id=auth.uid()::text) THEN RAISE EXCEPTION 'Upload your cleanup photo first.'; END IF;
 INSERT INTO public.cleanup_evidence(report_id,user_id,photo_path) VALUES(p_report,auth.uid(),p_photo);
 UPDATE public.reports SET status='cleaned' WHERE id=p_report;
END $$;
REVOKE EXECUTE ON FUNCTION public.complete_municipality_cleanup(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.complete_municipality_cleanup(uuid,text) TO authenticated;

DROP POLICY "Owners and staff can view report photos" ON storage.objects;
CREATE POLICY "Owners staff and cleanup recipients view report photos" ON storage.objects FOR SELECT TO authenticated USING (
 bucket_id='report-photos' AND (owner_id=(SELECT auth.uid()::text) OR public.is_staff(auth.uid()) OR EXISTS (SELECT 1 FROM public.cleanup_evidence e JOIN public.reports r ON r.id=e.report_id WHERE e.photo_path=name AND r.user_id=auth.uid()))
);
CREATE POLICY "Users remove their own unattached photos" ON storage.objects FOR DELETE TO authenticated USING (bucket_id='report-photos' AND owner_id=auth.uid()::text AND NOT EXISTS (SELECT 1 FROM public.reports WHERE photo_url=name) AND NOT EXISTS (SELECT 1 FROM public.cleanup_evidence WHERE photo_path=name) AND NOT EXISTS (SELECT 1 FROM public.verifications WHERE after_photo_url=name));

CREATE OR REPLACE FUNCTION public.validate_report_submission() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NOT NULL THEN
  IF new.lat IS NULL OR new.lng IS NULL OR NOT (new.lat BETWEEN -90 AND 90) OR NOT (new.lng BETWEEN -180 AND 180) THEN RAISE EXCEPTION 'Choose a valid report location.'; END IF;
  IF length(coalesce(new.note,''))>300 THEN RAISE EXCEPTION 'Notes must be 300 characters or fewer.'; END IF;
  IF new.photo_url IS NULL OR length(new.photo_url)>300 OR split_part(new.photo_url,'/',1)<>auth.uid()::text OR NOT EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id='report-photos' AND name=new.photo_url AND owner_id=auth.uid()::text) THEN RAISE EXCEPTION 'Upload your report photo first.'; END IF;
  new.ticket_id := 'ECO-' || nextval('public.report_ticket_seq')::text;
 END IF;
 RETURN new;
END $$;
CREATE TRIGGER validate_report_submission BEFORE INSERT ON public.reports FOR EACH ROW EXECUTE FUNCTION public.validate_report_submission();

CREATE OR REPLACE FUNCTION public.validate_verification_photo() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NOT NULL THEN
  IF NOT (new.lat BETWEEN -90 AND 90) OR NOT (new.lng BETWEEN -180 AND 180) THEN RAISE EXCEPTION 'A valid GPS location is required.'; END IF;
  IF new.after_photo_url IS NULL OR split_part(new.after_photo_url,'/',1)<>auth.uid()::text OR NOT EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id='report-photos' AND name=new.after_photo_url AND owner_id=auth.uid()::text) THEN RAISE EXCEPTION 'Upload your after-photo first.'; END IF;
 END IF;
 RETURN new;
END $$;
CREATE TRIGGER validate_verification_photo BEFORE INSERT ON public.verifications FOR EACH ROW EXECUTE FUNCTION public.validate_verification_photo();

REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE(username) ON public.profiles TO authenticated;