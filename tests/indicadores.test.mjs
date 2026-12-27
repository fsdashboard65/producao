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
        handlers: {}, dataset: {}, value: '', checked: false, hidden: false,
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
    assert.equal(Eventos.agruparOcorrencias(registros)[0].impact, null);
    assert.deepEqual(Eventos.agruparOcorrencias(registros)[0].impactos.map(i => i.valor), [1,2,3,4,5,6,7]);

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
    assert.match(avisos.at(-1), /Impacto inválido para Moagem/);
});

test('Redução com quatro indicadores, vírgula, ponto, milhar e zero', async t => {
    const { elementos, campos } = ambiente();
    elementos.eDate.value = '2026-12-25';
    elementos.eCause.value = 'Falta de vapor';
    const indices = [0, 1, 4, 5];
    const entradas = [' 1.120,50 ', '38,75', '12.5', '0'];
    indices.forEach((indice, i) => {
        campos[indice].checked = true;
        elementos['impacto_' + indice].value = entradas[i];
    });
    elementos.impacto_2.value = 'ignorar';
    IndicadoresAfetados.atualizar();
    const salvar = t.mock.method(Banco, 'salvarVarios', async () => {});
    const atualizar = t.mock.fn();
    await Ocorrencias.salvar({ preventDefault() {} }, atualizar);
    assert.equal(salvar.mock.callCount(), 1);
    const registros = Object.values(salvar.mock.calls[0].arguments[0]);
    assert.deepEqual(registros.map(r => r.product), indices.map(i => campos[i].value));
    assert.deepEqual(registros.map(r => r.impact), ['1120.50', '38.75', '12.5', '0']);
    assert.equal(atualizar.mock.calls[0].arguments[0].date, '2026-12-25');
    const dia = Eventos.doDia(Eventos.agruparOcorrencias(registros), '2026-12-25');
    assert.equal(dia.length, 1);
    assert.equal(dia[0].note, elementos.eNote.value);
    assert.equal(Eventos.totaisPorCausa(dia).find(c => c.nome === 'Falta de vapor').valor, 1);
});

test('Erro identifica o indicador e impede gravação parcial', async t => {
    const { elementos, campos } = ambiente();
    campos[0].checked = campos[4].checked = true;
    IndicadoresAfetados.atualizar();
    elementos.impacto_0.value = '25,10';
    const salvar = t.mock.method(Banco, 'salvarVarios', async () => {});
    const aviso = t.mock.method(Avisos, 'mostrar', () => {});
    for (const valor of ['', '  ', '-1', '12,3,4', '1.2,3', '1e4', 'abc', '9'.repeat(400)]) {
        elementos.impacto_4.value = valor;
        await Ocorrencias.salvar({ preventDefault() {} }, () => {});
        assert.match(aviso.mock.calls.at(-1).arguments[0], /Ouro/);
        assert.equal(elementos.impacto_0.value, '25,10');
    }
    assert.equal(salvar.mock.callCount(), 0);
});

test('não duplica envio e distingue falha do painel após confirmação', async t => {
    const { campos, elementos } = ambiente();
    campos[0].checked = true;
    elementos.impacto_0.value = '8,5';
    const gravar = t.mock.method(Banco, 'salvarVarios', async () => {});
    const aviso = t.mock.method(Avisos, 'mostrar', () => {});
    const enviar = () => Ocorrencias.salvar({ preventDefault() {} }, async () => { throw Error('Painel'); });
    await Promise.all([enviar(), enviar()]);
    assert.equal(gravar.mock.callCount(), 1);
    assert.match(aviso.mock.calls.at(-1).arguments[0], /salva.*Não envie novamente/);
    assert.equal(elementos.submitEventBtn.disabled, false);
});

test('valida responsável e mantém formulário em falha de gravação', async t => {
    const { campos, elementos } = ambiente();
    campos[0].checked = true;
    elementos.impacto_0.value = '8,5';
    elementos.eOwner.value = '  ';
    const gravar = t.mock.method(Banco, 'salvarVarios', async () => { throw Error('Offline'); });
    const aviso = t.mock.method(Avisos, 'mostrar', () => {});
    const enviar = () => Ocorrencias.salvar({ preventDefault() {} }, () => {});
    await enviar();
    assert.equal(gravar.mock.callCount(), 0);
    elementos.eOwner.value = 'Teste';
    await enviar();
    assert.equal(gravar.mock.callCount(), 1);
    assert.equal(aviso.mock.calls.at(-1).arguments[0], 'Offline');
    assert.equal(elementos.impacto_0.value, '8,5');
    assert.equal(elementos.submitEventBtn.disabled, false);
});

test('virada de dia dá orientação específica e calcula 30 minutos', async () => {
    const { Util } = await import('../utils/Utils.js');
    const evento = {owner:'Teste', note:'Troca', start:'23:40', end:'00:10', next:'no'};
    assert.match(Ocorrencias.validarRegistro(evento), /dia seguinte/);
    evento.next = 'yes';
    assert.equal(Ocorrencias.validarRegistro(evento), '');
    assert.equal(Util.duracao(evento), 30);
});

test('formulário bloqueia edições durante o envio e volta após falha', async t => {
    const {elementos, campos} = ambiente();
    campos[0].checked = true;
    elementos.impacto_0.value = '1';
    t.mock.method(Avisos, 'mostrar', () => {});
    let falhar;
    t.mock.method(Banco, 'salvarVarios', () => new Promise((_, reject) => { falhar = reject; }));
    const envio = Ocorrencias.salvar({preventDefault() {}}, () => {});
    assert.equal(elementos.eventForm.inert, true);
    falhar(new Error('Offline'));
    await envio;
    assert.equal(elementos.eventForm.inert, false);
    assert.equal(elementos.impacto_0.value, '1');
});

test('mudar dia do painel preserva data do rascunho e limpar volta ao dia selecionado', async () => {
    const { Navegacao } = await import('../controller/Navegacao.js');
    const { elementos } = ambiente();
    elementos.day = {}; elementos.dayMobile = {};
    Navegacao.dia = '2026-12-17';
    Navegacao.aoAtualizar = () => {};
    Ocorrencias.iniciar(() => Navegacao.dia, () => {});
    elementos.eventForm.oninput();
    await Navegacao.mudarData('2026-12-18');
    assert.equal(elementos.eDate.value, '2026-12-17');
    elementos.eventForm.reset();
    await new Promise(resolve => setTimeout(resolve, 5));
    assert.equal(elementos.eDate.value, '2026-12-18');
});
