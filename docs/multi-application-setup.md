# Multi-Application Setup Guide

This guide explains how to configure and deploy multiple applications using the same database infrastructure.

## Overview

The system now supports multiple applications sharing the same database:

- **GameForSmart** (gameforsmart.com) - Main quiz platform
- **Space Quiz** (space-quiz) - Space-themed quiz adventures
- **Quiz Rush** (quiz-rush) - Fast-paced competitive quizzing

Each application has its own isolated data while sharing the same database schema.

## Database Changes

### New Column: `application`

A new `application` column has been added to the `game_sessions` table:

```sql
ALTER TABLE game_sessions
ADD COLUMN application VARCHAR(100) DEFAULT 'gameforsmart.com' NOT NULL;
```

This column identifies which application created each game session.

### Automatic Application Detection

The system automatically sets the application based on:

1. Environment variable `NEXT_PUBLIC_APP_ID`
2. Domain name detection
3. Default fallback to `gameforsmart.com`

## Configuration

### Environment Variables

Add to your `.env.local` file:

```bash
# Application Configuration
NEXT_PUBLIC_APP_ID=gameforsmart.com
NEXT_PUBLIC_APP_NAME=GameForSmart
NEXT_PUBLIC_APP_DOMAIN=gameforsmart.com
```

### Available Applications

| Application ID     | Display Name | Domain           | Description                     |
| ------------------ | ------------ | ---------------- | ------------------------------- |
| `gameforsmart.com` | GameForSmart | gameforsmart.com | Interactive quiz platform       |
| `space-quiz`       | Space Quiz   | spacequiz.com    | Space-themed quizzes            |
| `quiz-rush`        | Quiz Rush    | quizrush.com     | Fast-paced competitive quizzing |

## Usage in Code

### Automatic Application Context

The system automatically adds the `application` field to new game sessions:

```typescript
import { useApplicationData } from "@/hooks/use-application";

function CreateSession() {
  const { withApplication } = useApplicationData();

  const sessionData = withApplication({
    quiz_id: quiz.id,
    host_id: profileId,
    game_pin: gamePin,
    status: "waiting",
  });
  // sessionData now includes: { ..., application: "gameforsmart.com" }
}
```

### Manual Application Management

```typescript
import { useApplication } from "@/hooks/use-application";

function AppManager() {
  const { currentApp, config, switchApplication } = useApplication();

  // Get current application info
  console.log(config.displayName); // "GameForSmart"
  console.log(config.theme.primaryColor); // "#7C3AED"

  // Switch application context
  await switchApplication("space-quiz");
}
```

### Filtering by Application

```typescript
import { useApplicationFilters } from "@/hooks/use-application";

function GameList() {
  const filters = useApplicationFilters();

  // Query only sessions from current application
  const { data } = await supabase
    .from("game_sessions")
    .select("*")
    .eq("application", filters.application);
}
```

## Database Functions

### Set Application Context

```sql
-- Set application context for current session
SELECT set_application_context('space-quiz');

-- Get current application context
SELECT get_application_context(); -- Returns current app or default
```

### Automatic Application Assignment

A trigger automatically sets the application field for new sessions:

```sql
-- This happens automatically when inserting
INSERT INTO game_sessions (quiz_id, host_id, game_pin)
VALUES ('quiz-123', 'user-456', '123456');
-- application field is automatically set based on context
```

## Deployment Strategies

### Single Deployment (Recommended)

Deploy one instance that serves all applications based on domain:

```bash
# Production deployment
NEXT_PUBLIC_APP_ID=auto  # Auto-detect from domain
```

### Separate Deployments

Deploy separate instances for each application:

```bash
# GameForSmart deployment
NEXT_PUBLIC_APP_ID=gameforsmart.com

# Space Quiz deployment
NEXT_PUBLIC_APP_ID=space-quiz

# Quiz Rush deployment
NEXT_PUBLIC_APP_ID=quiz-rush
```

## Migration

### Running the Migration

```bash
# Apply the migration to add application column
psql -d your_database -f "xid migration/13_add_application_column_to_game_sessions.sql"
```

### Existing Data

All existing game sessions will be automatically assigned to `gameforsmart.com`.

## Security Considerations

### Row Level Security (RLS)

The RLS policies have been updated to support application filtering:

```sql
-- Users can only see sessions from their application context
CREATE POLICY "application_isolation" ON game_sessions
FOR SELECT USING (
  application = get_application_context()
  AND (
    host_id = get_current_profile_id()
    OR is_participant(id, get_current_profile_id())
  )
);
```

### Cross-Application Access

By default, applications are isolated. To enable cross-application access:

```typescript
// Temporarily switch context
await switchApplication("space-quiz");
// Perform cross-app operations
await switchApplication("gameforsmart.com"); // Switch back
```

## Monitoring and Analytics

### Application-Specific Queries

```sql
-- Sessions by application
SELECT application, COUNT(*) as session_count
FROM game_sessions
GROUP BY application;

-- Active sessions by application
SELECT application, COUNT(*) as active_sessions
FROM game_sessions
WHERE status = 'active'
GROUP BY application;

-- Performance by application
SELECT
  application,
  AVG(EXTRACT(EPOCH FROM (ended_at - started_at))/60) as avg_duration_minutes,
  COUNT(*) as total_sessions
FROM game_sessions
WHERE ended_at IS NOT NULL
GROUP BY application;
```

### Dashboard Filtering

Add application filters to admin dashboards:

```typescript
// Admin dashboard with application selector
function AdminDashboard() {
  const [selectedApp, setSelectedApp] = useState("all");

  const filters = selectedApp === "all" ? {} : { application: selectedApp };

  // Use filters in queries...
}
```

## Troubleshooting

### Application Not Detected

1. Check environment variables
2. Verify domain configuration
3. Check browser console for application context logs

### Sessions Not Isolated

1. Verify RLS policies are enabled
2. Check application context is set correctly
3. Ensure migration was applied successfully

### Performance Issues

1. Add indexes for application-specific queries:

   ```sql
   CREATE INDEX idx_game_sessions_app_status
   ON game_sessions(application, status);
   ```

2. Consider partitioning by application for large datasets

## Future Enhancements

### Planned Features

1. **Application-specific themes** - Dynamic UI theming
2. **Cross-application tournaments** - Multi-app competitions
3. **Application analytics** - Detailed per-app metrics
4. **White-label customization** - Custom branding per application

### Adding New Applications

1. Add configuration to `APPLICATIONS` in `lib/application-config.ts`
2. Update environment variables
3. Deploy with new application ID
4. Test isolation and functionality

## Support

For issues related to multi-application setup:

1. Check application logs for context errors
2. Verify database migration status
3. Test with single application first
4. Contact development team with specific error messages

