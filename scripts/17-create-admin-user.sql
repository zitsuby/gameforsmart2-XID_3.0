-- Script to create an admin user (run this after creating your first user account)
-- Replace 'your-user-id-here' with the actual UUID of the user you want to make admin

-- Example: Update a specific user to be admin
UPDATE public.profiles 
SET is_admin = true, role = 'admin' 
WHERE email = 'bawobewe@gmail.com';

-- Or by user ID:
-- UPDATE public.profiles 
-- SET is_admin = true, role = 'admin' 
-- WHERE id = 'your-user-id-here';

-- To check existing users:
SELECT id, username, email, is_admin, role FROM public.profiles;

-- Instructions:
-- 1. First register a normal user account through the app
-- 2. Find the user ID from the query above
-- 3. Run one of the UPDATE commands above with the correct email or ID
-- 4. The user will now have admin access

COMMIT;
