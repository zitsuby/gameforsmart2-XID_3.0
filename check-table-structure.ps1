# Check exact table structure from Supabase

$apiKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh1bWhha25ldGF6dnFrb3ZseGRuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTkxOTY0ODUsImV4cCI6MjA3NDc3MjQ4NX0.LU9j-zyUOihFE-MAgXY9-cOBPiVJDGFArH5sLpmOTxw"
$baseUrl = "https://humhaknetazvqkovlxdn.supabase.co/rest/v1"

$headers = @{
    "apikey" = $apiKey
    "Authorization" = "Bearer $apiKey"
}

Write-Host "================================" -ForegroundColor Cyan
Write-Host "CHECKING TABLE STRUCTURES" -ForegroundColor Yellow
Write-Host "================================`n" -ForegroundColor Cyan

# Check profiles table
Write-Host "1. PROFILES TABLE:" -ForegroundColor Green
try {
    $profile = Invoke-RestMethod -Uri "$baseUrl/profiles?limit=1" -Headers $headers -Method GET
    if ($profile) {
        $columns = $profile[0].PSObject.Properties.Name
        Write-Host "Columns: $($columns -join ', ')" -ForegroundColor White
        Write-Host ""
    }
} catch {
    Write-Host "Error fetching profiles" -ForegroundColor Red
}

# Check friendships table
Write-Host "2. FRIENDSHIPS TABLE:" -ForegroundColor Green
try {
    $friendship = Invoke-RestMethod -Uri "$baseUrl/friendships?limit=1" -Headers $headers -Method GET
    if ($friendship) {
        $columns = $friendship[0].PSObject.Properties.Name
        Write-Host "Columns: $($columns -join ', ')" -ForegroundColor White
        Write-Host ""
    }
} catch {
    Write-Host "Error fetching friendships" -ForegroundColor Red
}

# Check game_sessions table
Write-Host "3. GAME_SESSIONS TABLE:" -ForegroundColor Green
try {
    $session = Invoke-RestMethod -Uri "$baseUrl/game_sessions?limit=1" -Headers $headers -Method GET
    if ($session) {
        $columns = $session[0].PSObject.Properties.Name
        Write-Host "Columns: $($columns -join ', ')" -ForegroundColor White
        Write-Host ""
    }
} catch {
    Write-Host "Error fetching game_sessions" -ForegroundColor Red
}

# Check groups table
Write-Host "4. GROUPS TABLE:" -ForegroundColor Green
try {
    $group = Invoke-RestMethod -Uri "$baseUrl/groups?limit=1" -Headers $headers -Method GET
    if ($group) {
        $columns = $group[0].PSObject.Properties.Name
        Write-Host "Columns: $($columns -join ', ')" -ForegroundColor White
        Write-Host ""
    }
} catch {
    Write-Host "Error fetching groups" -ForegroundColor Red
}

# Check quizzes table
Write-Host "5. QUIZZES TABLE:" -ForegroundColor Green
try {
    $quiz = Invoke-RestMethod -Uri "$baseUrl/quizzes?limit=1" -Headers $headers -Method GET
    if ($quiz) {
        $columns = $quiz[0].PSObject.Properties.Name
        Write-Host "Columns: $($columns -join ', ')" -ForegroundColor White
        Write-Host ""
    }
} catch {
    Write-Host "Error fetching quizzes" -ForegroundColor Red
}

# Check learn_sessions table
Write-Host "6. LEARN_SESSIONS TABLE:" -ForegroundColor Green
try {
    $learn = Invoke-RestMethod -Uri "$baseUrl/learn_sessions?limit=1" -Headers $headers -Method GET
    if ($learn) {
        $columns = $learn[0].PSObject.Properties.Name
        Write-Host "Columns: $($columns -join ', ')" -ForegroundColor White
        Write-Host ""
    }
} catch {
    Write-Host "Error fetching learn_sessions" -ForegroundColor Red
}

# Get sample data to understand relationships
Write-Host "`n================================" -ForegroundColor Cyan
Write-Host "CHECKING ID FORMATS & RELATIONSHIPS" -ForegroundColor Yellow
Write-Host "================================`n" -ForegroundColor Cyan

# Check profile ID format
$sampleProfile = Invoke-RestMethod -Uri "$baseUrl/profiles?select=id,auth_user_id&limit=1" -Headers $headers -Method GET
if ($sampleProfile) {
    Write-Host "Profile ID format: $($sampleProfile[0].id)" -ForegroundColor Cyan
    Write-Host "Auth User ID format: $($sampleProfile[0].auth_user_id)" -ForegroundColor Cyan
}

# Check friendship relationships
$sampleFriendship = Invoke-RestMethod -Uri "$baseUrl/friendships?select=requester_id,addressee_id,status&limit=1" -Headers $headers -Method GET
if ($sampleFriendship) {
    Write-Host "`nFriendship requester_id: $($sampleFriendship[0].requester_id)" -ForegroundColor Cyan
    Write-Host "Friendship addressee_id: $($sampleFriendship[0].addressee_id)" -ForegroundColor Cyan
    Write-Host "Status values: $($sampleFriendship[0].status)" -ForegroundColor Cyan
}

Write-Host "`n================================" -ForegroundColor Green
Write-Host "CHECK COMPLETE!" -ForegroundColor Green
Write-Host "================================" -ForegroundColor Green
