import sharp from 'sharp';
import fs from 'fs';
import path from 'path';

const SOURCE_IMAGE = path.join(
  process.cwd(),
  'public/assets/aistudio/AFA69206-E84A-4CA8-9CE7-88E1EDF83668_d9fa418d.png'
);

const ANY_ICONS = [
  { out: 'icons/icon-72x72.png', size: 72 },
  { out: 'icons/icon-96x96.png', size: 96 },
  { out: 'icons/icon-128x128.png', size: 128 },
  { out: 'icons/icon-144x144.png', size: 144 },
  { out: 'icons/icon-152x152.png', size: 152 },
  { out: 'icons/icon-180x180.png', size: 180 },
  { out: 'icons/icon-192x192.png', size: 192 },
  { out: 'icons/icon-512x512.png', size: 512 },
  { out: 'images/icon-72x72.png', size: 72 },
  { out: 'images/icon-96x96.png', size: 96 },
  { out: 'images/icon-128x128.png', size: 128 },
  { out: 'images/icon-144x144.png', size: 144 },
  { out: 'images/icon-152x152.png', size: 152 },
  { out: 'images/icon-192x192.png', size: 192 },
  { out: 'images/icon-384x384.png', size: 384 },
  { out: 'images/icon-512x512.png', size: 512 },
  { out: 'pwa-192x192.png', size: 192 },
  { out: 'pwa-512x512.png', size: 512 },
];

const MASKABLE_ICONS = [
  { out: 'icons/icon-512x512-maskable.png', size: 512, innerRatio: 0.78 },
  { out: 'images/icon-maskable-192x192.png', size: 192, innerRatio: 0.78 },
  { out: 'images/icon-maskable-512x512.png', size: 512, innerRatio: 0.78 },
  { out: 'pwa-maskable-512x512.png', size: 512, innerRatio: 0.78 },
];

const APPLE_TOUCH_ICONS = [
  { out: 'apple-touch-icon.png', size: 180 },
  { out: 'apple-touch-icon-precomposed.png', size: 180 },
  { out: 'images/apple-touch-icon-120x120.png', size: 120 },
  { out: 'images/apple-touch-icon-152x152.png', size: 152 },
  { out: 'images/apple-touch-icon-167x167.png', size: 167 },
  { out: 'images/apple-touch-icon-180x180.png', size: 180 },
];

async function createSeamlessBackdrop(trimmedMaster, size) {
  return sharp(trimmedMaster)
    .resize(size, size, { fit: 'cover' })
    .flatten({ background: '#fccb0a' })
    .blur(Math.max(8, Math.round(size * 0.06)))
    .png()
    .toBuffer();
}

/**
 * Builds a valid multi-resolution ICO file containing embedded PNG frames.
 */
function buildMultiSizeIco(pngBuffers) {
  const count = pngBuffers.length;
  const headerSize = 6;
  const dirEntrySize = 16;
  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: 1 = icon
  header.writeUInt16LE(count, 4);

  const dirEntries = [];
  let offset = headerSize + dirEntrySize * count;

  for (const { size, buffer } of pngBuffers) {
    const entry = Buffer.alloc(dirEntrySize);
    entry.writeUInt8(size >= 256 ? 0 : size, 0); // width
    entry.writeUInt8(size >= 256 ? 0 : size, 1); // height
    entry.writeUInt8(0, 2); // color palette
    entry.writeUInt8(0, 3); // reserved
    entry.writeUInt16LE(1, 4); // color planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(buffer.length, 8); // image size
    entry.writeUInt32LE(offset, 12); // offset
    dirEntries.push(entry);
    offset += buffer.length;
  }

  return Buffer.concat([header, ...dirEntries, ...pngBuffers.map((p) => p.buffer)]);
}

function ensureDir(filePath) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

async function run() {
  if (!fs.existsSync(SOURCE_IMAGE)) {
    throw new Error(`Source image not found: ${SOURCE_IMAGE}`);
  }

  const publicDir = path.join(process.cwd(), 'public');

  // Trim tiny transparent outer margin so the squircle emblem fills cleanly
  const trimmedMaster = await sharp(SOURCE_IMAGE)
    .trim({ threshold: 15 })
    .ensureAlpha()
    .png()
    .toBuffer();

  // 1. Standard transparent-corner icons (purpose: "any")
  for (const { out, size } of ANY_ICONS) {
    const dest = path.join(publicDir, out);
    ensureDir(dest);
    await sharp(trimmedMaster)
      .resize(size, size, {
        fit: 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .png({ compressionLevel: 9 })
      .toFile(dest);
    console.log(`Generated (any): ${out} (${size}x${size})`);
  }

  // 2. Maskable icons (full-bleed opaque seamless backdrop + 11% safe-zone padding)
  for (const { out, size, innerRatio } of MASKABLE_ICONS) {
    const dest = path.join(publicDir, out);
    ensureDir(dest);
    const innerSize = Math.round(size * innerRatio);
    const emblem = await sharp(trimmedMaster)
      .resize(innerSize, innerSize, {
        fit: 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .png()
      .toBuffer();
    const backdrop = await createSeamlessBackdrop(trimmedMaster, size);

    await sharp(backdrop)
      .composite([{ input: emblem, gravity: 'centre' }])
      .flatten({ background: '#fccb0a' })
      .removeAlpha()
      .png({ compressionLevel: 9 })
      .toFile(dest);
    console.log(`Generated (maskable): ${out} (${size}x${size})`);
  }

  // 3. Apple Touch Icons (opaque seamless backdrop so iOS Safari never adds black corners)
  for (const { out, size } of APPLE_TOUCH_ICONS) {
    const dest = path.join(publicDir, out);
    ensureDir(dest);
    const innerSize = Math.round(size * 0.94);
    const emblem = await sharp(trimmedMaster)
      .resize(innerSize, innerSize, {
        fit: 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .png()
      .toBuffer();
    const backdrop = await createSeamlessBackdrop(trimmedMaster, size);

    await sharp(backdrop)
      .composite([{ input: emblem, gravity: 'centre' }])
      .flatten({ background: '#fccb0a' })
      .removeAlpha()
      .png({ compressionLevel: 9 })
      .toFile(dest);
    console.log(`Generated (apple-touch-icon): ${out} (${size}x${size})`);
  }

  // 4. Multi-resolution favicon.ico (16x16, 32x32, 48x48)
  const icoSizes = [16, 32, 48];
  const icoFrames = [];
  for (const size of icoSizes) {
    const buffer = await sharp(trimmedMaster)
      .resize(size, size, {
        fit: 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .png({ compressionLevel: 9 })
      .toBuffer();
    icoFrames.push({ size, buffer });
  }
  const icoBuffer = buildMultiSizeIco(icoFrames);
  fs.writeFileSync(path.join(publicDir, 'favicon.ico'), icoBuffer);
  ensureDir(path.join(publicDir, 'images/favicon.ico'));
  fs.writeFileSync(path.join(publicDir, 'images/favicon.ico'), icoBuffer);
  console.log(`Generated: favicon.ico & images/favicon.ico (16/32/48 multi-size ICO)`);

  // 5. Embedded SVG favicon/icon (public/icon.svg & public/vite.svg)
  const svgPng = await sharp(trimmedMaster)
    .resize(256, 256, {
      fit: 'contain',
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png({ compressionLevel: 9 })
    .toBuffer();
  const base64 = svgPng.toString('base64');
  const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
  <image href="data:image/png;base64,${base64}" x="0" y="0" width="256" height="256"/>
</svg>\n`;
  fs.writeFileSync(path.join(publicDir, 'icon.svg'), svgMarkup, 'utf8');
  fs.writeFileSync(path.join(publicDir, 'vite.svg'), svgMarkup, 'utf8');
  console.log('Generated: public/icon.svg & public/vite.svg');

  console.log('All EDMS Core favicon & PWA icons generated successfully!');
}

run().catch((err) => {
  console.error('Error generating icons:', err);
  process.exit(1);
});
