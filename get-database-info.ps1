# Get Sample Data from Supabase Tables

$apiKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh1bWhha25ldGF6dnFrb3ZseGRuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTkxOTY0ODUsImV4cCI6MjA3NDc3MjQ4NX0.LU9j-zyUOihFE-MAgXY9-cOBPiVJDGFArH5sLpmOTxw"
$baseUrl = "https://humhaknetazvqkovlxdn.supabase.co/rest/v1"

$headers = @{
    "apikey" = $apiKey
    "Authorization" = "Bearer $apiKey"
}

Write-Host "`n======================================" -ForegroundColor Cyan
Write-Host "  SAMPLE DATA FROM DATABASE TABLES" -ForegroundColor Yellow
Write-Host "======================================`n" -ForegroundColor Cyan

# Get sample profile to see JSONB structure
Write-Host "PROFILE TABLE (with JSONB notifications):" -ForegroundColor Green
Write-Host "==========================================" -ForegroundColor Green
try {
    $profile = Invoke-RestMethod -Uri "$baseUrl/profiles?select=username,notifications&limit=1" -Headers $headers -Method GET
    $profile | ConvertTo-Json -Depth 10
} catch {
    Write-Host "Could not fetch profile data" -ForegroundColor Red
}

Write-Host "`n`nQUIZZES TABLE (with JSONB questions):" -ForegroundColor Green
Write-Host "======================================" -ForegroundColor Green
try {
    $quiz = Invoke-RestMethod -Uri "$baseUrl/quizzes?select=title,questions&limit=1" -Headers $headers -Method GET
    $quiz | ConvertTo-Json -Depth 10
} catch {
    Write-Host "Could not fetch quiz data" -ForegroundColor Red
}

Write-Host "`n`nGROUPS TABLE (with JSONB members & activities):" -ForegroundColor Green
Write-Host "================================================" -ForegroundColor Green
try {
    $group = Invoke-RestMethod -Uri "$baseUrl/groups?select=name,members,activities&limit=1" -Headers $headers -Method GET
    $group | ConvertTo-Json -Depth 10
} catch {
    Write-Host "Could not fetch group data" -ForegroundColor Red
}

Write-Host "`n`nGAME SESSIONS TABLE (with JSONB participants):" -ForegroundColor Green
Write-Host "===============================================" -ForegroundColor Green
try {
    $session = Invoke-RestMethod -Uri "$baseUrl/game_sessions?select=game_pin,participants,status&limit=1" -Headers $headers -Method GET
    $session | ConvertTo-Json -Depth 10
} catch {
    Write-Host "Could not fetch game session data" -ForegroundColor Red
}

Write-Host "`n`nFRIENDSHIPS TABLE:" -ForegroundColor Green
Write-Host "==================" -ForegroundColor Green
try {
    $friendship = Invoke-RestMethod -Uri "$baseUrl/friendships?limit=2" -Headers $headers -Method GET
    $friendship | ConvertTo-Json -Depth 10
} catch {
    Write-Host "Could not fetch friendship data" -ForegroundColor Red
}

Write-Host "`n======================================" -ForegroundColor Cyan
Write-Host "        DATA FETCH COMPLETE" -ForegroundColor Yellow
Write-Host "======================================" -ForegroundColor Cyan
