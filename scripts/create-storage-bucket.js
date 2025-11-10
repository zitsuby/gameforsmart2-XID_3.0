// Script untuk membuat storage bucket secara manual
const { createClient } = require('@supabase/supabase-js');

// Ambil kredensial dari environment variables
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Error: NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_KEY harus diatur');
  console.error('Atau gunakan NEXT_PUBLIC_SUPABASE_ANON_KEY jika tidak ada service key');
  process.exit(1);
}

// Buat klien Supabase dengan service key
const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function createBucket() {
  try {
    console.log('🔍 Memeriksa bucket yang ada...');
    const { data: buckets, error: listError } = await supabase.storage.listBuckets();
    
    if (listError) {
      console.error('❌ Error memeriksa bucket:', listError);
      console.error('💡 Pastikan kredensial Supabase sudah benar');
      return;
    }
    
    console.log('📦 Bucket yang ada:', buckets?.map(b => b.name) || []);
    
    const bucketExists = buckets?.some(bucket => bucket.name === 'quiz_images');
    
    if (bucketExists) {
      console.log('✅ Bucket "quiz_images" sudah ada');
    } else {
      console.log('🚀 Membuat bucket "quiz_images"...');
      const { data, error } = await supabase.storage.createBucket('quiz_images', {
        public: true,
        fileSizeLimit: 5 * 1024 * 1024, // 5MB
        allowedMimeTypes: ['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp']
      });
      
      if (error) {
        console.error('❌ Error membuat bucket:', error);
        console.error('💡 Mungkin perlu menggunakan SUPABASE_SERVICE_KEY alih-alih ANON_KEY');
        return;
      }
      
      console.log('✅ Bucket "quiz_images" berhasil dibuat');
    }

    // Test upload untuk memastikan bucket berfungsi
    console.log('🧪 Testing bucket access...');
    const testFile = new Blob(['test'], { type: 'text/plain' });
    const { data: testData, error: testError } = await supabase.storage
      .from('quiz_images')
      .upload('test.txt', testFile);
    
    if (testError) {
      console.error('❌ Error testing bucket:', testError);
      console.error('💡 Bucket mungkin perlu policy tambahan. Jalankan script SQL setup-storage.sql');
    } else {
      console.log('✅ Bucket dapat diakses');
      // Cleanup test file
      await supabase.storage.from('quiz_images').remove(['test.txt']);
    }

    console.log('\n📋 Langkah selanjutnya:');
    console.log('1. Jalankan script SQL: scripts/setup-storage.sql di Supabase SQL Editor');
    console.log('2. Atau setup policies secara manual di Supabase Dashboard > Storage > Policies');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error('💡 Pastikan environment variables sudah diatur dengan benar');
  }
}

createBucket(); 