-- Sample join requests for testing
-- Note: Replace the UUIDs with actual user and group IDs from your database

-- Sample join request (replace with actual UUIDs)
INSERT INTO group_join_requests (user_id, group_id, status) VALUES 
('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'pending');

-- Sample notifications (replace with actual user IDs)
INSERT INTO notifications (user_id, type, title, message) VALUES 
('00000000-0000-0000-0000-000000000001', 'join_approved', 'Join Request Approved', 'Your request to join "Sample Group" has been approved!'),
('00000000-0000-0000-0000-000000000002', 'join_rejected', 'Join Request Rejected', 'Your request to join "Private Group" has been rejected.');

-- Query to check join requests
SELECT 
    gjr.*,
    p.username,
    p.fullname,
    g.name as group_name
FROM group_join_requests gjr
JOIN profiles p ON gjr.user_id = p.id
JOIN groups g ON gjr.group_id = g.id
WHERE gjr.status = 'pending'
ORDER BY gjr.created_at DESC;

-- Query to check notifications
SELECT 
    n.*,
    p.username
FROM notifications n
JOIN profiles p ON n.user_id = p.id
ORDER BY n.created_at DESC;
