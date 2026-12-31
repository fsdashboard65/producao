import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resumoEtanol } from '../view/Etanol.js';

const dia = '2028-02-29';
const ler = (actual, target) => resumoEtanol({[dia]: {'Etanol Anidro Total': {actual, target}}}, dia);

test('Etanol distingue dias em branco, zero e meta alcançada', () => {
    assert.equal(ler('').realizado, '—');
    assert.equal(ler(0).taxa, '0,00%');
    assert.equal(ler('2250').estado, 'Meta atingida');
    assert.equal(ler('3421', '2250').taxa, '152,04%');
    assert.equal(ler('3421').saldo, '+1.171,00 m³');
    assert.equal(ler('2000,75').saldo, '-249,25 m³');
    assert.equal(ler('3421', '3343').meta, '3.343,00 m³');
    assert.equal(resumoEtanol({}, dia).meta, '2.250,00 m³');
});
