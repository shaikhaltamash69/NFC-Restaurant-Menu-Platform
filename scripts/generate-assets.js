/**
 * Generate marketing assets from icon.svg
 * Requires: sharp (npm install --save-dev sharp)
 * Run: node scripts/generate-assets.js
 */

const sharp = require('sharp');
const fs = require('fs').promises;
const path = require('path');

const PUBLIC_DIR = path.join(__dirname, '..', 'public');

async function generateAssets() {
  console.log('🎨 Generating assets from icon.svg...\n');

  // Read the icon SVG
  const iconPath = path.join(PUBLIC_DIR, 'icon.svg');
  const iconBuffer = await fs.readFile(iconPath);

  // 1. Generate favicon.ico (32x32)
  console.log('📄 Generating favicon.ico (32x32)...');
  await sharp(iconBuffer)
    .resize(32, 32)
    .toFile(path.join(PUBLIC_DIR, 'favicon.ico'));

  // 2. Generate apple-touch-icon.png (180x180)
  console.log('🍎 Generating apple-touch-icon.png (180x180)...');
  await sharp(iconBuffer)
    .resize(180, 180)
    .toFile(path.join(PUBLIC_DIR, 'apple-touch-icon.png'));

  // 3. Generate og-image.png (1200x630) with navy background and branding
  console.log('🖼️  Generating og-image.png (1200x630)...');
  
  // Create navy background with TapMenu branding
  const ogImageSvg = `
    <svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
      <!-- Navy gradient background -->
      <defs>
        <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style="stop-color:#0a1a33;stop-opacity:1" />
          <stop offset="100%" style="stop-color:#0a2347;stop-opacity:1" />
        </linearGradient>
        <!-- Radial glow effects -->
        <radialGradient id="glow1">
          <stop offset="0%" style="stop-color:#3b82f6;stop-opacity:0.1" />
          <stop offset="100%" style="stop-color:#3b82f6;stop-opacity:0" />
        </radialGradient>
        <radialGradient id="glow2">
          <stop offset="0%" style="stop-color:#f59e0b;stop-opacity:0.08" />
          <stop offset="100%" style="stop-color:#f59e0b;stop-opacity:0" />
        </radialGradient>
      </defs>
      
      <rect width="1200" height="630" fill="url(#bg)" />
      <circle cx="300" cy="300" r="300" fill="url(#glow1)" />
      <circle cx="900" cy="400" r="250" fill="url(#glow2)" />
      
      <!-- NFC Wave Icon (centered top) -->
      <g transform="translate(520, 120)">
        <path d="M 80 20 Q 60 20, 50 30 L 30 50 Q 20 60, 20 80 M 80 50 Q 65 50, 57.5 57.5 L 42.5 72.5 Q 35 80, 35 95 M 80 80 Q 72.5 80, 67.5 85 L 55 97.5 Q 50 102.5, 50 110" stroke="#3b82f6" stroke-width="4" fill="none" stroke-linecap="round"/>
        <path d="M 80 80 L 95 95 M 85 95 L 95 85" stroke="#f59e0b" stroke-width="5" stroke-linecap="round"/>
      </g>
      
      <!-- TapMenu text -->
      <text x="600" y="310" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="80" font-weight="bold" fill="white" text-anchor="middle">
        TapMenu
      </text>
      
      <!-- Tagline -->
      <text x="600" y="380" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="40" fill="#93c5fd" text-anchor="middle">
        Your menu, one tap away.
      </text>
      
      <!-- by Vyapaar -->
      <text x="600" y="450" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="28" fill="#9ca3af" text-anchor="middle">
        by Vyapaar
      </text>
      
      <!-- Trust badges -->
      <g transform="translate(300, 520)">
        <rect x="0" y="0" width="200" height="50" rx="25" fill="rgba(255,255,255,0.1)" />
        <text x="100" y="32" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="18" fill="white" text-anchor="middle" font-weight="500">
          🚫 No app needed
        </text>
      </g>
      
      <g transform="translate(520, 520)">
        <rect x="0" y="0" width="160" height="50" rx="25" fill="rgba(255,255,255,0.1)" />
        <text x="80" y="32" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="18" fill="white" text-anchor="middle" font-weight="500">
          ✏️ Update live
        </text>
      </g>
    </svg>
  `;

  await sharp(Buffer.from(ogImageSvg))
    .png()
    .toFile(path.join(PUBLIC_DIR, 'og-image.png'));

  console.log('\n✅ All assets generated successfully!\n');
  console.log('Generated files:');
  console.log('  - public/favicon.ico (32x32)');
  console.log('  - public/apple-touch-icon.png (180x180)');
  console.log('  - public/og-image.png (1200x630)');
}

generateAssets().catch((error) => {
  console.error('❌ Error generating assets:', error);
  process.exit(1);
});
