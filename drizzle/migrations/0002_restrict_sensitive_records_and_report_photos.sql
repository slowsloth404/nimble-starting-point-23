DROP POLICY "Wards are public" ON public.wards;
REVOKE SELECT ON TABLE public.wards FROM anon, authenticated;
GRANT SELECT (id, name, center_lat, center_lng, radius_m) ON TABLE public.wards TO anon, authenticated;
CREATE POLICY "Public ward map locations"
ON public.wards FOR SELECT
TO anon, authenticated
USING (
  center_lat BETWEEN -90 AND 90
  AND center_lng BETWEEN -180 AND 180
  AND radius_m > 0
);

DROP POLICY "Signed-in users can see the municipality log" ON public.municipality_notifications;
CREATE POLICY "Staff can see the municipality log"
ON public.municipality_notifications FOR SELECT
TO authenticated
USING (public.is_staff(auth.uid()));

DROP POLICY "Verifications are public" ON public.verifications;
REVOKE SELECT ON TABLE public.verifications FROM anon;
CREATE POLICY "Submitters and staff can read verifications"
ON public.verifications FOR SELECT
TO authenticated
USING (
  user_id = auth.uid()
  OR public.is_staff(auth.uid())
);

DROP POLICY "Anyone can view report photos" ON storage.objects;
CREATE POLICY "Owners and staff can view report photos"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'report-photos'::text
  AND (
    owner_id = (SELECT auth.uid()::text)
    OR public.is_staff(auth.uid())
  )
);