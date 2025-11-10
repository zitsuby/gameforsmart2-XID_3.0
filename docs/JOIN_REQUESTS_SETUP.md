# Join Requests System Setup Guide

## Overview
The join requests system allows users to request to join private groups, with notifications sent when requests are approved or rejected.

## Database Setup

### Required Tables
Run the SQL script to create the necessary tables:

```bash
# Execute the SQL script in your Supabase dashboard or via CLI
psql -f scripts/create_join_requests_tables.sql
```

Or manually run the SQL from `scripts/create_join_requests_tables.sql` in your Supabase SQL editor.

### Tables Created
1. **`group_join_requests`** - Stores join requests
2. **`notifications`** - Stores user notifications

## Features

### For Users
- **Public Groups**: Join immediately with "Join" button
- **Private Groups**: Request to join with "Request to Join" button
- **Notifications**: Receive notifications when requests are approved/rejected
- **Notification Bell**: See unread notification count in header

### For Group Owners/Admins
- **Pending Tab**: View all pending join requests
- **Approve/Reject**: Process requests with one-click actions
- **Member Management**: Add users directly by username
- **Role Management**: Promote/demote members (owners only)

## Error Handling

The system gracefully handles missing database tables:

- **Console Warnings**: Shows helpful messages instead of errors
- **Fallback Behavior**: Functions continue to work without join request tables
- **User Feedback**: Clear messages when features aren't available

## Troubleshooting

### "Error fetching join requests" Console Message
This is normal if the database tables haven't been created yet. To fix:

1. Run the SQL script: `scripts/create_join_requests_tables.sql`
2. Refresh the page
3. The "Pending" tab should now work properly

### Join Requests Not Working
- Check that the `group_join_requests` table exists
- Verify RLS policies are enabled
- Ensure user has proper permissions

### Notifications Not Showing
- Check that the `notifications` table exists
- Verify the notification bell component is imported
- Check browser console for any errors

## Testing

1. Create a private group
2. Try to join it from another user account
3. Check the "Pending" tab as the group owner
4. Approve/reject the request
5. Check notifications for the requesting user

## SQL Queries for Testing

```sql
-- Check join requests
SELECT * FROM group_join_requests;

-- Check notifications
SELECT * FROM notifications;

-- Check group membership
SELECT * FROM group_members;
```
