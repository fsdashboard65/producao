import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Producao } from '../controller/Producao.js';
import { Dashboard } from '../view/Dashboard.js';
import { INDICADORES } from '../utils/indicadores.js';
import { Util } from '../utils/Utils.js';

const indicador = INDICADORES[6];
test('motivo somente abaixo da meta, inclusive zero', () => {
    for (const [actual, esperado] of [['',false], ['0',true], ['17.4',true], ['17.5',false], ['18',false]]) {
        assert.equal(Producao.abaixo(indicador, {actual}), esperado);
    }
    assert.equal(Producao.abaixo(indicador, {actual:'18',target:'20'}),true);
});

test('grava por indicador, reabre, escapa o texto e remove ao atingir a meta', () => {
    const campo = { dataset: { prod:'6', k:'actual' }, value:'0' };
    globalThis.document = {
        querySelectorAll: () => [{dataset:{prod:'6',k:'target'}, value:'17.5'}, campo],
        getElementById: id => { assert.equal(id,'reason_6'); return {value:' Parada <teste> '}; }
    };
    try {
        const registro = Producao.lerFormulario().Peletizado;
        assert.equal(registro.reason, 'Parada <teste>');
        assert.match(Producao.linhaTabela(indicador,6,registro), /Parada &lt;teste&gt;/);
        const resumo = Dashboard.linhaResumo({indicador,...Util.valores(indicador,registro),reason:registro.reason},6);
        assert.match(resumo,/Parada &lt;teste&gt;/);
        assert.match(resumo,/data-motivo="6"/);
        campo.value='17.5';
        assert.equal(Producao.lerFormulario().Peletizado.reason,undefined);
    } finally { delete globalThis.document; }
});
