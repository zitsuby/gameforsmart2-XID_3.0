/**
 * Script untuk menjalankan migration database groups
 * Jalankan dengan: node scripts/run-groups-migration.js
 */

const fs = require('fs');
const path = require('path');

// Konfigurasi database - sesuaikan dengan setup Supabase Anda
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    console.error('❌ Error: Environment variables tidak ditemukan');
    console.log('Pastikan NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY sudah di-set');
    process.exit(1);
}

async function runMigration() {
    try {
        console.log('🚀 Memulai migration database groups...');
        
        // Baca file SQL migration
        const migrationPath = path.join(__dirname, '44-fix-groups-structure-complete.sql');
        
        if (!fs.existsSync(migrationPath)) {
            console.error('❌ File migration tidak ditemukan:', migrationPath);
            process.exit(1);
        }
        
        const migrationSQL = fs.readFileSync(migrationPath, 'utf8');
        
        console.log('📖 File migration berhasil dibaca');
        console.log('📊 Menjalankan SQL commands...');
        
        // Gunakan fetch untuk menjalankan SQL via Supabase REST API
        const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/exec_sql`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
                'apikey': SUPABASE_SERVICE_ROLE_KEY
            },
            body: JSON.stringify({
                sql: migrationSQL
            })
        });
        
        if (!response.ok) {
            console.error('❌ Error menjalankan migration:');
            console.error('Status:', response.status);
            console.error('Status Text:', response.statusText);
            
            const errorText = await response.text();
            console.error('Response:', errorText);
            process.exit(1);
        }
        
        const result = await response.text();
        console.log('✅ Migration berhasil dijalankan!');
        console.log('📄 Response:', result);
        
    } catch (error) {
        console.error('❌ Error saat menjalankan migration:', error.message);
        console.error(error);
        process.exit(1);
    }
}

// Info untuk manual execution
console.log('='.repeat(60));
console.log('🔧 GROUPS DATABASE MIGRATION SCRIPT');
console.log('='.repeat(60));
console.log('');
console.log('📋 Script ini akan menjalankan migration untuk groups system');
console.log('');
console.log('⚠️  ALTERNATIF MANUAL:');
console.log('   Jika script otomatis tidak berfungsi, Anda dapat:');
console.log('   1. Buka Supabase Dashboard');
console.log('   2. Pilih project Anda');
console.log('   3. Buka SQL Editor');
console.log('   4. Copy-paste isi file: scripts/44-fix-groups-structure-complete.sql');
console.log('   5. Jalankan query tersebut');
console.log('');
console.log('📁 File migration: scripts/44-fix-groups-structure-complete.sql');
console.log('');

// Jalankan migration
if (require.main === module) {
    runMigration();
}

module.exports = { runMigration };
