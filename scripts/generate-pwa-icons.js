const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

async function generateIcons() {
  // Create icons directory if it doesn't exist
  const iconsDir = path.join(__dirname, '..', 'public', 'icons');
  if (!fs.existsSync(iconsDir)) {
    fs.mkdirSync(iconsDir, { recursive: true });
  }

  const iconSizes = [32, 72, 96, 128, 144, 152, 192, 384, 512];
  
  console.log('Generating PWA icons...');

  // Check if source logo exists - prioritize favicon.png
  const faviconPngPath = path.join(__dirname, '..', 'public', 'images', 'favicon.png');
  const logoPath = path.join(__dirname, '..', 'public', 'images', 'gameforsmartlogo.png');
  let sourceImage;

  if (fs.existsSync(faviconPngPath)) {
    console.log('Using favicon.png as PWA icon source');
    sourceImage = sharp(faviconPngPath);    
  } else if (fs.existsSync(logoPath)) {
    console.log('Using existing logo: gameforsmartlogo.png');
    sourceImage = sharp(logoPath);
  } else {
    console.log('Creating icons from SVG template...');
    // Create a base SVG for the icon
    const baseSvg = `
      <svg width="512" height="512" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="grad1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style="stop-color:#3b82f6;stop-opacity:1" />
            <stop offset="100%" style="stop-color:#1d4ed8;stop-opacity:1" />
          </linearGradient>
        </defs>
        <rect width="512" height="512" fill="url(#grad1)" rx="80"/>
        <circle cx="256" cy="200" r="60" fill="white" opacity="0.9"/>
        <rect x="196" y="280" width="120" height="20" fill="white" opacity="0.9" rx="10"/>
        <rect x="176" y="320" width="160" height="20" fill="white" opacity="0.7" rx="10"/>
        <text x="256" y="380" font-family="Arial, sans-serif" font-size="32" font-weight="bold" fill="white" text-anchor="middle">GFS</text>
      </svg>
    `;
    
    sourceImage = sharp(Buffer.from(baseSvg));
  }

  // Generate icons for each size
  for (const size of iconSizes) {
    const filename = `icon-${size}x${size}.png`;
    const filepath = path.join(iconsDir, filename);
    
    try {
      await sourceImage
        .clone()
        .resize(size, size, { fit: 'cover' })
        .png({ quality: 90 })
        .toFile(filepath);
      
      console.log(`✓ Generated: ${filename}`);
    } catch (error) {
      console.error(`✗ Failed to generate ${filename}:`, error.message);
    }
  }

  console.log('PWA icons generation completed!');
}

generateIcons().catch(console.error);
