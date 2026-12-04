// Makes a smaller copy of every header photo for phones and small tablets:
//   public/images/headers/fuji.webp  →  public/images/headers/fuji-sm.webp  (1024 px wide)
// The site uses the small copy on screens narrower than 50rem, so phones download about a third as much.
// Runs before every `npm run dev` and `npm run build`; only (re)makes copies that are missing or older
// than their photo. The copies are generated, so they are not committed (see .gitignore).
import { readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const dir = 'public/images/headers';
let sharp;
try { sharp = (await import('sharp')).default; }
catch { console.log('! header photos: sharp is not installed, so phones get the full-size photos'); process.exit(0); }

let made = 0;
for (const name of readdirSync(dir)) {
  if (!/\.(webp|jpe?g|png|avif)$/i.test(name) || /-sm\.webp$/i.test(name)) continue;
  const src = join(dir, name);
  const out = join(dir, name.replace(/\.[^.]+$/, '-sm.webp'));
  if (existsSync(out) && statSync(out).mtimeMs >= statSync(src).mtimeMs) continue;
  await sharp(src).resize({ width: 1024, withoutEnlargement: true }).webp({ quality: 70 }).toFile(out);
  made++;
}
console.log(`✓ header photos: ${made ? `${made} phone-size cop${made === 1 ? 'y' : 'ies'} made` : 'phone sizes up to date'}`);
