// Test script untuk memastikan API endpoint bekerja
// Run dengan: node scripts/test-api-endpoint.js

const baseUrl = 'http://localhost:3000'; // Ganti dengan URL development Anda

async function testAPI() {
    try {
        console.log('🧪 Testing API endpoint...');
        
        // Test GET request dulu
        console.log('📡 Testing GET /api/groups/invite...');
        const getResponse = await fetch(`${baseUrl}/api/groups/invite`, {
            method: 'GET'
        });
        
        console.log('GET Response Status:', getResponse.status);
        console.log('GET Response OK:', getResponse.ok);
        
        if (getResponse.ok) {
            const getResult = await getResponse.json();
            console.log('✅ GET Response:', getResult);
        } else {
            console.log('❌ GET failed:', getResponse.statusText);
        }
        
    } catch (error) {
        console.error('💥 Test error:', error);
    }
}

// Jalankan test
testAPI();

