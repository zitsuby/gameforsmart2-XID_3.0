-- Cleanup old join requests that have been approved/rejected
-- Hanya simpan yang status = 'pending', hapus yang approved/rejected

-- For specific group (ganti ID sesuai kebutuhan):
UPDATE groups 
SET join_requests = (
  SELECT COALESCE(
    jsonb_agg(elem)
    FILTER (WHERE elem->>'status' = 'pending'),
    '[]'::jsonb
  )
  FROM jsonb_array_elements(join_requests) AS elem
)
WHERE id = '01mdsvkq001000000613';

-- Atau untuk semua groups:
-- UPDATE groups 
-- SET join_requests = (
--   SELECT COALESCE(
--     jsonb_agg(elem)
--     FILTER (WHERE elem->>'status' = 'pending'),
--     '[]'::jsonb
--   )
--   FROM jsonb_array_elements(join_requests) AS elem
-- );

-- Verify hasil:
SELECT id, name, join_requests FROM groups WHERE id = '01mdsvkq001000000613';

