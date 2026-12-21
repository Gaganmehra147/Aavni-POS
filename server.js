import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const compiledServer = path.join(__dirname, 'dist-server', 'index.js');

if (!fs.existsSync(compiledServer)) {
  console.error('Compiled server bundle not found at dist-server/index.js. Run "npm run build" first.');
  process.exit(1);
}

await import(pathToFileURL(compiledServer).href);
