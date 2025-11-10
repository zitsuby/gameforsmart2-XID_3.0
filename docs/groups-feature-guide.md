# Groups Feature Guide

## Overview
Sistem Groups di Gameforsmart memungkinkan pengguna untuk bergabung dalam grup belajar dengan aturan **1 user = 1 group**. Setiap user hanya bisa berada dalam satu grup dan hanya bisa membuat satu grup.

## Fitur Utama

### 1. **Aturan 1 User = 1 Group**
- Setiap user hanya bisa berada dalam satu grup pada satu waktu
- User tidak bisa bergabung ke grup lain tanpa keluar dari grup saat ini
- User hanya bisa membuat satu grup

### 2. **Create Group**
- User bisa membuat grup baru dengan nama dan deskripsi
- Grup bisa dibuat sebagai public atau private
- Creator otomatis menjadi admin grup
- Grup mendapat invite code unik untuk mengundang member

### 3. **Join Group**
- User bisa bergabung ke grup menggunakan invite code
- User bisa mencari dan bergabung ke grup public
- Grup memiliki batas maksimal member (default: 50)

### 4. **Group Management**
- Admin bisa mengelola member grup
- Transfer admin otomatis saat admin keluar grup
- Grup otomatis dinonaktifkan jika tidak ada member

### 5. **Group Chat** (Coming Soon)
- Chat real-time antar member grup
- Sistem read receipts
- Message history

## Database Structure

### Tables
1. **groups** - Informasi grup
2. **group_members** - Member grup dengan role
3. **group_messages** - Chat messages
4. **group_message_reads** - Read status tracking

### Key Constraints
- `UNIQUE(user_id)` pada `group_members` memastikan 1 user = 1 group
- Check constraint untuk role: admin, moderator, member
- Foreign key cascades untuk data integrity

## API Endpoints

### Group Management
- `GET /api/groups` - Get user's group info
- `POST /api/groups` - Create new group
- `POST /api/groups/join` - Join group by invite code
- `POST /api/groups/leave` - Leave current group
- `GET /api/groups/search` - Search public groups

### Functions
- `create_group()` - Create group with validations
- `join_group_by_code()` - Join group by invite code
- `leave_group()` - Leave group with admin transfer
- `get_user_groups()` - Get user's group information

## UI Components

### Main Groups Page (`/groups`)
- Dashboard untuk user yang sudah dalam grup
- Welcome screen untuk user yang belum dalam grup
- Create group dialog
- Join group dialog
- Browse public groups

### Design Consistency
- Menggunakan design system yang sama dengan landing page
- Gradient backgrounds dan modern UI components
- Motion animations menggunakan Framer Motion
- Responsive design untuk mobile dan desktop

## User Flow

### New User
1. User mengakses `/groups`
2. Melihat welcome screen dengan opsi Create atau Join
3. Bisa browse public groups atau join dengan invite code

### Group Creator
1. User membuat grup baru
2. Mendapat invite code untuk mengundang member
3. Bisa mengelola grup sebagai admin

### Group Member
1. User bergabung ke grup
2. Melihat group dashboard dengan info grup
3. Bisa chat dengan member lain (coming soon)
4. Bisa keluar dari grup

## Navigation Integration

### Navbar
- Link "Groups" ditambahkan ke main navigation
- Tersedia di desktop dan mobile navigation

### Dashboard
- Link "Groups" ditambahkan ke sidebar navigation
- Icon Users dengan terjemahan i18n

## Internationalization

### English (`en.json`)
```json
"navigation": {
  "groups": "Groups"
}
```

### Indonesian (`id.json`)
```json
"navigation": {
  "groups": "Grup"
}
```

## Installation & Setup

### 1. Run SQL Migration
```sql
-- Run this script in Supabase SQL Editor
-- File: scripts/27-create-groups-system.sql
```

### 2. Enable RLS Policies
The script automatically creates RLS policies for:
- Groups visibility and management
- Member management
- Message access control

### 3. Grant Permissions
All necessary permissions are granted to `service_role` and `authenticated` users.

## Security Features

### Row Level Security (RLS)
- Users can only see groups they're members of
- Group creators can manage their groups
- Members can only access their group's data

### Input Validation
- Group name: max 50 characters
- Description: max 200 characters
- Invite code: 8 characters, unique
- Proper sanitization of user inputs

### Access Control
- Creator becomes admin automatically
- Admin transfer when leaving group
- Proper permission checks in API endpoints

## Future Enhancements

### Phase 2 Features
1. **Group Chat**
   - Real-time messaging
   - File sharing
   - Message reactions

2. **Group Quizzes**
   - Create quizzes for group members
   - Group leaderboards
   - Collaborative quiz creation

3. **Group Study Sessions**
   - Schedule study sessions
   - Group learning progress tracking
   - Study reminders

4. **Advanced Group Management**
   - Moderator roles
   - Member permissions
   - Group categories/tags

## Troubleshooting

### Common Issues

1. **"You can only create one group"**
   - User already has an active group
   - Check `groups` table for existing group

2. **"You are already in a group"**
   - User needs to leave current group first
   - Check `group_members` table

3. **"Invalid invite code"**
   - Code might be expired or invalid
   - Check `groups` table for active groups

4. **Group not showing**
   - Check RLS policies
   - Verify user authentication
   - Check group `is_active` status

### Database Queries for Debugging

```sql
-- Check user's group membership
SELECT * FROM group_members WHERE user_id = 'user-id';

-- Check group details
SELECT * FROM groups WHERE id = 'group-id';

-- Check group member count
SELECT COUNT(*) FROM group_members WHERE group_id = 'group-id';
```

## Contributing

Ketika menambah fitur groups:
1. Update database migration jika perlu
2. Update API documentation
3. Update UI components
4. Test dengan berbagai skenario
5. Update internationalization files

## Support

Untuk pertanyaan atau issues terkait fitur groups, silakan buat issue di repository atau hubungi tim development.









