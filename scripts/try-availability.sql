-- TEMPORARY (Part 2.2): sample rows for `npm run try:availability`.
-- Paste the INSERT part into the Neon SQL Editor and click Run.
-- Dates are relative to today in Edmonton, so it works on any day.
-- Remove everything again with the DELETE part at the bottom.

-- ===== INSERT =====
INSERT INTO staff (id, name, sort_order) VALUES
  ('00000000-0000-4000-8000-00000000000a', 'Alex', 1),
  ('00000000-0000-4000-8000-00000000000b', 'Sam', 2);

INSERT INTO services (id, name, duration_min, price_cents, buffer_min, sort_order) VALUES
  ('00000000-0000-4000-8000-0000000000a1', 'Haircut', 30, 3500, 0, 1),
  ('00000000-0000-4000-8000-0000000000a2', 'Colour', 90, 12000, 15, 2);

-- Alex and Sam both do Haircut; only Sam does Colour.
INSERT INTO staff_services (staff_id, service_id) VALUES
  ('00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-0000000000a1'),
  ('00000000-0000-4000-8000-00000000000b', '00000000-0000-4000-8000-0000000000a1'),
  ('00000000-0000-4000-8000-00000000000b', '00000000-0000-4000-8000-0000000000a2');

-- Alex: Mon–Sat 10:00–13:00 and 14:00–18:00 (lunch 13–14). Sam: Tue–Sat 10:00–18:00.
INSERT INTO weekly_hours (staff_id, weekday, start_time, end_time)
SELECT '00000000-0000-4000-8000-00000000000a'::uuid, d, '10:00', '13:00' FROM generate_series(1, 6) d
UNION ALL
SELECT '00000000-0000-4000-8000-00000000000a'::uuid, d, '14:00', '18:00' FROM generate_series(1, 6) d
UNION ALL
SELECT '00000000-0000-4000-8000-00000000000b'::uuid, d, '10:00', '18:00' FROM generate_series(2, 6) d;

-- Sam is off 12:00–14:00 three days from today.
INSERT INTO time_off (staff_id, start_at, end_at, note) VALUES (
  '00000000-0000-4000-8000-00000000000b',
  (((now() AT TIME ZONE 'America/Edmonton')::date + 3) + time '12:00') AT TIME ZONE 'America/Edmonton',
  (((now() AT TIME ZONE 'America/Edmonton')::date + 3) + time '14:00') AT TIME ZONE 'America/Edmonton',
  'Dentist');

-- Two days from today: Alex has a booked Haircut at 11:00, and a CANCELLED one at 15:00
-- (the cancelled one must not block anything).
INSERT INTO appointments (token, staff_id, service_id, staff_name, service_name, price_cents,
  start_at, end_at, block_end_at, customer_name, customer_phone, status, source)
SELECT 'try-' || v.n, '00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-0000000000a1',
  'Alex', 'Haircut', 3500, v.s, v.s + interval '30 minutes', v.s + interval '30 minutes',
  'Test Customer', '+14035550100', v.status, 'admin'
FROM (VALUES
  (1, (((now() AT TIME ZONE 'America/Edmonton')::date + 2) + time '11:00') AT TIME ZONE 'America/Edmonton', 'booked'),
  (2, (((now() AT TIME ZONE 'America/Edmonton')::date + 2) + time '15:00') AT TIME ZONE 'America/Edmonton', 'cancelled')
) AS v(n, s, status);

-- ===== DELETE (run this to remove the sample rows) =====
-- DELETE FROM appointments WHERE token LIKE 'try-%';
-- DELETE FROM staff WHERE id IN ('00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-00000000000b');
-- DELETE FROM services WHERE id IN ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000a2');
