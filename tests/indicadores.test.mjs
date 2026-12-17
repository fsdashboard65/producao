import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IndicadoresAfetados } from '../view/IndicadoresAfetados.js';
import { Ocorrencias } from '../controller/Ocorrencias.js';
import { Banco } from '../model/database.js';
import { Avisos } from '../src/Avisos.js';
import { INDICADORES } from '../utils/indicadores.js';
import { Eventos } from '../service/Eventos.js';

function ambiente() {
    const elemento = (extra = {}) => ({
        handlers: {}, value: '', checked: false, hidden: false,
        disabled: false, required: false,
        addEventListener(nome, callback) { this.handlers[nome] = callback; },
        ...extra
    });

    const campos = INDICADORES.map((indicador, indice) => elemento({
        value: indicador.nome,
        dataset: { indicador: String(indice) },
        matches: seletor => seletor === '[name="eProduct"]',
        closest: () => ({ classList: { toggle() {} } })
    }));

    const elementos = {
        eProduct: elemento(),
        eProductTodos: elemento(),
        eProductContador: elemento(),
        submitEventBtn: elemento(),
        eDate: elemento({ value: '2026-12-17' }),
        eShift: elemento({ value: 'Turno 1' }),
        eCause: elemento({ value: 'Mecânica' }),
        eStart: elemento({ value: '08:00' }),
        eEnd: elemento({ value: '09:30' }),
        eNext: elemento({ value: 'no' }),
        eOwner: elemento({ value: 'Operador teste' }),
        eNote: elemento({ value: 'Ocorrência teste' }),
        eventForm: elemento({
            reset() {
                campos.forEach(campo => {
                    campo.checked = false;
                    elementos[`impacto_${campo.dataset.indicador}`].value = '';
                });
                this.onreset?.();
            }
        }),
        eventDuration: elemento(),
        eventDurationText: elemento()
    };

    campos.forEach((campo, indice) => {
        elementos[`impactoArea_${indice}`] = elemento();
        elementos[`impacto_${indice}`] = elemento();
    });

    globalThis.document = {
        getElementById(id) {
            assert.ok(elementos[id], `ID inexistente: ${id}`);
            return elementos[id];
        },
        querySelectorAll() { return campos; }
    };

    IndicadoresAfetados.iniciar();
    return { elementos, campos };
}

test('marcar Ouro abre somente seu input; desmarcar oculta e desabilita', () => {
    const { elementos, campos } = ambiente();
    const ouro = campos.find(campo => campo.value === 'Ouro');
    const indice = ouro.dataset.indicador;

    assert.ok(campos.every((_, i) => elementos[`impactoArea_${i}`].hidden));
    ouro.checked = true;
    elementos.eProduct.handlers.change({ target: ouro });
    assert.equal(elementos[`impactoArea_${indice}`].hidden, false);
    assert.equal(elementos[`impacto_${indice}`].disabled, false);
    assert.equal(elementos[`impacto_${indice}`].required, true);
    assert.equal(elementos.eProductTodos.indeterminate, true);
    assert.equal(campos.filter((_, i) => !elementos[`impactoArea_${i}`].hidden).length, 1);

    elementos[`impacto_${indice}`].value = '208';
    ouro.checked = false;
    elementos.eProduct.handlers.change({ target: ouro });
    assert.equal(elementos[`impactoArea_${indice}`].hidden, true);
    assert.equal(elementos[`impacto_${indice}`].disabled, true);
    assert.deepEqual(IndicadoresAfetados.selecionados(), []);

    ouro.checked = true;
    elementos.eProduct.handlers.change({ target: ouro });
    assert.deepEqual(IndicadoresAfetados.selecionados(), [{ nome: 'Ouro', impacto: '208' }]);
});

test('Selecionar todos abre todos os inputs e desmarcar todos fecha', () => {
    const { elementos, campos } = ambiente();
    elementos.eProductTodos.checked = true;
    elementos.eProductTodos.handlers.change();

    assert.ok(campos.every(campo => campo.checked));
    assert.ok(campos.every((_, i) =>
        !elementos[`impactoArea_${i}`].hidden &&
        !elementos[`impacto_${i}`].disabled &&
        elementos[`impacto_${i}`].required
    ));
    assert.equal(IndicadoresAfetados.selecionados().length, 7);
    assert.equal(elementos.eProductTodos.indeterminate, false);

    elementos.eProductTodos.checked = false;
    elementos.eProductTodos.handlers.change();

    assert.ok(campos.every(campo => !campo.checked));
    assert.ok(campos.every((_, i) => elementos[`impactoArea_${i}`].hidden));
});

test('Salva cada impacto separadamente em um único lote simulado', async () => {
    const { elementos, campos } = ambiente();
    elementos.eProductTodos.checked = true;
    elementos.eProductTodos.handlers.change();
    campos.forEach((_, i) => { elementos[`impacto_${i}`].value = String(i + 1); });

    const registros = Ocorrencias.montarRegistros();
    assert.equal(registros.length, 7);
    assert.equal(new Set(registros.map(registro => registro.id)).size, 7);
    assert.equal(Eventos.agruparOcorrencias(registros).length, 1);
    assert.equal(Eventos.agruparOcorrencias(registros)[0].impact, 28);

    let gravados;
    let callback = false;
    let avisos = [];
    Banco.conectado = true;
    Banco.db = {
        ref(path) {
            assert.equal(path, Banco.configuracao.DB_ROOT);
            return { async update(dados) { gravados = dados; } };
        }
    };
    Avisos.mostrar = mensagem => avisos.push(mensagem);
    Ocorrencias.iniciar(() => '2026-12-17', () => { callback = true; });

    await elementos.eventForm.onsubmit({ preventDefault() {} });
    await new Promise(resolve => setTimeout(resolve, 5));

    assert.equal(Object.keys(gravados).length, 7);
    assert.ok(callback);
    assert.equal(elementos.submitEventBtn.disabled, false);
    assert.equal(IndicadoresAfetados.selecionados().length, 0);
    assert.ok(campos.every((_, i) => elementos[`impactoArea_${i}`].hidden));
    assert.ok(avisos.includes('Ocorrência salva com sucesso.'));
});

test('Rejeita registros sem seleção ou impacto válido', async () => {
    const { elementos, campos } = ambiente();
    const avisos = [];
    Avisos.mostrar = mensagem => avisos.push(mensagem);
    let gravou = false;
    Banco.salvarVarios = async () => { gravou = true; };
    const enviar = () => Ocorrencias.salvar({ preventDefault() {} }, () => {});
    await enviar();

    campos[0].checked = true;
    IndicadoresAfetados.atualizar();
    elementos.impacto_0.value = '-1';
    await enviar();

    assert.equal(gravou, false);
    assert.ok(avisos.includes('Selecione pelo menos um indicador.'));
    assert.ok(avisos.includes('Informe um impacto válido para cada indicador selecionado.'));
});
