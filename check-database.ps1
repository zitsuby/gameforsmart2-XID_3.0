# PowerShell Script untuk Check Database Supabase
# GameForSmart2 Database Structure Viewer

$supabaseUrl = "https://humhaknetazvqkovlxdn.supabase.co"
# Test with new API key from user
$apiKey = "sb_publishable_mpYVtAV3dsMTi_B27GxLwQ_lC-36R2m"

$headers = @{
    "apikey" = $apiKey
    "Authorization" = "Bearer $apiKey"
    "Content-Type" = "application/json"
}

Write-Host "================================" -ForegroundColor Cyan
Write-Host "Supabase Database Structure Check" -ForegroundColor Cyan
Write-Host "Project: GameForSmart2" -ForegroundColor Yellow
Write-Host "================================`n" -ForegroundColor Cyan

# Function to get table data
function Get-TableInfo {
    param($tableName)
    
    try {
        $uri = "$supabaseUrl/rest/v1/$tableName"
        $params = @{
            Uri = "$uri`?select=*&limit=1"
            Headers = $headers
            Method = "GET"
        }
        
        $response = Invoke-RestMethod @params
        
        if ($response) {
            Write-Host "✅ Table: $tableName" -ForegroundColor Green
            
            # Get first row to see columns
            if ($response.Count -gt 0) {
                $columns = $response[0].PSObject.Properties.Name
                Write-Host "   Columns: $($columns -join ', ')" -ForegroundColor Gray
            } else {
                # Try HEAD request to check if table exists
                try {
                    $headParams = @{
                        Uri = "$uri`?limit=1"
                        Headers = $headers
                        Method = "HEAD"
                    }
                    Invoke-WebRequest @headParams | Out-Null
                    Write-Host "   Table exists but is empty" -ForegroundColor Yellow
                } catch {
                    Write-Host "   Could not fetch column info" -ForegroundColor Yellow
                }
            }
        }
    } catch {
        if ($_.Exception.Response.StatusCode -eq 404) {
            Write-Host "❌ Table: $tableName (Not Found)" -ForegroundColor Red
        } else {
            Write-Host "⚠️  Table: $tableName (Error: $($_.Exception.Message))" -ForegroundColor Yellow
        }
    }
    Write-Host ""
}

# List of tables to check (based on your migrations)
$tables = @(
    "profiles",
    "quizzes", 
    "questions",
    "answers",
    "game_sessions",
    "game_participants",
    "game_responses",
    "learn_sessions",
    "learn_responses",
    "groups",
    "group_members",
    "group_invitations",
    "friendships",
    "reports",
    "user_notifications"
)

Write-Host "Checking tables..." -ForegroundColor Cyan
Write-Host "==================`n" -ForegroundColor Cyan

foreach ($table in $tables) {
    Get-TableInfo -tableName $table
}

# Try to get row counts for existing tables
Write-Host "`n================================" -ForegroundColor Cyan
Write-Host "Table Row Counts" -ForegroundColor Cyan
Write-Host "================================`n" -ForegroundColor Cyan

# List of tables that actually exist based on previous check
$existingTables = @("profiles", "quizzes", "game_sessions", "learn_sessions", "groups", "friendships", "reports")

foreach ($table in $existingTables) {
    try {
        $uri = "$supabaseUrl/rest/v1/$table"
        $params = @{
            Uri = "$uri`?select=*&limit=0"
            Headers = @{
                "apikey" = $apiKey
                "Authorization" = "Bearer $apiKey"
                "Prefer" = "count=exact"
            }
            Method = "HEAD"
        }
        
        $response = Invoke-WebRequest @params
        $contentRange = $response.Headers["Content-Range"]
        
        if ($contentRange) {
            $count = $contentRange -replace '.*/', ''
            Write-Host "$table`: $count rows" -ForegroundColor Green
        }
    } catch {
        Write-Host "$table`: Unable to get count" -ForegroundColor Yellow
    }
}

Write-Host "`n================================" -ForegroundColor Cyan
Write-Host "Check Complete!" -ForegroundColor Green
Write-Host "================================" -ForegroundColor Cyan
Write-Host "`nNote: Some tables might not be accessible due to RLS policies" -ForegroundColor Yellow
Write-Host "For full access, use Supabase Dashboard: " -ForegroundColor Yellow
Write-Host "https://supabase.com/dashboard/project/humhaknetazvqkovlxdn/editor" -ForegroundColor Cyan
