import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';

const raiz = new URL('../',import.meta.url);
const ler = nome => readFileSync(new URL(nome,raiz),'utf8');

test('páginas têm IDs únicos e arquivos locais presentes', () => {
    for (const nome of ['index.html','login.html']) {
        const html = ler(nome);
        const ids = Array.from(html.matchAll(/\bid="([^"]+)"/g),m=>m[1]);
        assert.equal(new Set(ids).size,ids.length);
        for(const [,caminho] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
            if (/^(?:[a-z]+:|#)/i.test(caminho)) continue;
            assert.ok(existsSync(new URL(caminho,raiz)),caminho);
        }
    }
});

test('entrada declarada pelo desktop existe', () => {
    const pkg = JSON.parse(ler('package.json'));
    assert.ok(existsSync(new URL(pkg.main,raiz)));
});
