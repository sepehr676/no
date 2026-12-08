import fs from 'fs';
import { createRequire } from 'module';
import path from 'path';
import type { Archiver } from 'archiver';

const require = createRequire(import.meta.url);
const { ZipArchive } = require('archiver') as {
  ZipArchive: new (options?: { zlib?: { level?: number } }) => Archiver;
};

const rootDir = process.cwd();
const outZip = path.resolve(rootDir, 'noire-ecommerce-deliverable.zip');

const includeFiles = [
  '.env.example',
  '.gitignore',
  'README.md',
  'drizzle.config.ts',
  'index.html',
  'metadata.json',
  'package.json',
  'server.ts',
  'tsconfig.json',
  'vite.config.ts',
];

const includeDirs = ['src', 'drizzle', 'docs', 'scripts'];

async function buildDeliverableZip() {
  if (fs.existsSync(outZip)) {
    fs.unlinkSync(outZip);
  }

  const output = fs.createWriteStream(outZip);
  const archive = new ZipArchive({ zlib: { level: 9 } });

  await new Promise<void>((resolve, reject) => {
    output.on('close', () => resolve());
    archive.on('error', (err: Error) => reject(err));
    archive.pipe(output);

    for (const file of includeFiles) {
      const fullPath = path.join(rootDir, file);
      if (fs.existsSync(fullPath)) {
        archive.file(fullPath, { name: file });
      }
    }

    for (const dir of includeDirs) {
      const fullDir = path.join(rootDir, dir);
      if (fs.existsSync(fullDir)) {
        archive.directory(fullDir, dir);
      }
    }

    archive.finalize();
  });

  const stats = fs.statSync(outZip);
  console.log(`ZIP deliverable created: ${outZip} (${Math.round(stats.size / 1024)} KB)`);
}

buildDeliverableZip().catch((err) => {
  console.error('ZIP packaging failed:', err);
  process.exit(1);
});
