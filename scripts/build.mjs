import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// www é gerada a partir dos arquivos web da raiz.
const raiz = fileURLToPath(new URL('../', import.meta.url));
const destino = resolve(raiz, 'www');

const arquivos = [
    'index.html', 'login.html', 'css', 'image', 'model', 'service',
    'src', 'utils', 'controller', 'view'
];

for (const arquivo of arquivos) {
    if (arquivo === 'image') continue;
    if (!existsSync(resolve(raiz, arquivo))) {
        throw new Error(`Arquivo ou pasta não encontrado: ${arquivo}`);
    }
}

rmSync(destino, { recursive: true, force: true });
mkdirSync(destino, { recursive: true });

for (const arquivo of arquivos) {
    const origem = resolve(raiz, arquivo);
    if (existsSync(origem)) {
        cpSync(origem, resolve(destino, arquivo), { recursive: true });
    }
}

console.log('Arquivos web atualizados em www/.');
