import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Eventos } from '../service/Eventos.js';
import { Tabelas } from '../service/Tabelas.js';
import { Util } from '../utils/Utils.js';
import { Banco } from '../model/database.js';

const data = '2026-12-11';
const base = {
    date: data, shift: 'Turno 1', cause: 'Falta de vapor',
    start: '00:00', end: '22:40', next: 'no',
    owner: 'Teste', note: 'Parada'
};
const registros = [
    { ...base, id: 'a', product: 'Etanol Anidro Total', impact: '88,0' },
    { ...base, id: 'b', product: 'Moagem', impact: '824,3' },
    { ...base, id: 'c', product: 'Ouro', impact: 208 },
    { ...base, id: 'd', product: 'Essencial', impact: '48,0', note: 'Outra nota' }
];

test('agrupa quatro indicadores sem modificar os registros originais', () => {
    const original = structuredClone(registros);
    const grupos = Eventos.agruparOcorrencias(registros);
    assert.equal(grupos.length, 1);
    assert.equal(grupos[0].impact, null);
    assert.deepEqual(grupos[0].impactos.map(i => i.valor), [88,824.3,208,48]);
    assert.equal(grupos[0].ids.length, 4);
    assert.equal(grupos[0].product, 'Etanol Anidro Total, Moagem, Ouro, Essencial');
    assert.equal(grupos[0].note, 'Parada | Outra nota');
    assert.equal(Util.somarDuracoes(grupos), 1360);
    assert.deepEqual(registros, original);
});

test('normaliza textos e distingue datas e horários diferentes', () => {
    const eventos = [
        { ...base, id: 'a', cause: 'ELÉTRICA', impact: '1.234,5' },
        { ...base, id: 'b', cause: ' eletrica  ', impact: 1 },
        { ...base, id: 'c', cause: 'Elétrica', end: '21:00', impact: 10 },
        { ...base, id: 'd', cause: 'Elétrica', date: '2026-12-12', impact: 0 }
    ];
    const grupos = Eventos.agruparOcorrencias(eventos);
    assert.equal(grupos.length, 3);
    assert.equal(grupos[0].impact, 1235.5);
    assert.equal(Eventos.filtrar(eventos, data, data, 'Elétrica').length, 3);
    assert.equal(Eventos.totaisPorCausa(grupos).find(item => item.nome === 'Elétrica').valor, 3);
});

test('renderiza uma única linha com impactos separados por unidade, sem alterar o DOM', () => {
    const html = Tabelas.ocorrencias(Eventos.agruparOcorrencias(registros), true);
    assert.equal((html.match(/<tr>/g) || []).length, 2); // cabeçalho + ocorrência
    assert.match(html, /88 m³<br>824,3 t<br>208 t<br>48 t/);
    assert.match(html, /22h40/);
    assert.match(html, /disabled/);
    assert.doesNotMatch(html, /data-del=/);
    assert.match(Tabelas.ocorrencias([]), /Nenhuma redução/);
    assert.match(Tabelas.ocorrencias(Eventos.agruparOcorrencias([registros[0]]), true), /data-del="a"/);
});

test('tendência usa ocorrências agrupadas e não duplica a duração', () => {
    const dados = Eventos.tendencia(Eventos.agruparOcorrencias(registros), data);
    assert.equal(dados.length, 7);
    assert.deepEqual(dados.at(-1), { dia: data, quantidade: 1, tempo: 1360 });
    assert.equal(dados[0].quantidade, 0);
});

test('inicialização, filtro, atualização remota, gráfico e navegação com DOM e Firebase simulados', async () => {
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    const criar = () => ({
        value: '', checked: false, textContent: '', innerHTML: '', style: {},
        dataset: {}, classList: { add() {}, remove() {}, toggle() {} },
        addEventListener() {}, setAttribute() {}, querySelectorAll() { return []; }
    });
    const elementos = new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(m => [m[1], criar()]));
    const painel = Object.fromEntries([...html.matchAll(/data-etanol="([^"]+)"/g)]
        .map(([, etanol]) => [etanol, {...criar(), dataset: {etanol}}]));
    let selecionado = false;
    const radios = [...html.matchAll(/name="filterCause" value="([^"]*)"/g)].map(m => ({
        ...criar(), value: m[1], checked: m[1] === ''
    }));
    const coluna = { ...criar(), dataset: { day: data } };
    elementos.get('trendChart').querySelectorAll = seletor => seletor === '[data-day]' ? [coluna] : [];
    globalThis.document = {
        getElementById(id) {
            assert.ok(elementos.has(id), `ID ausente no HTML: ${id}`);
            return elementos.get(id);
        },
        querySelectorAll(seletor) {
            if (seletor === '[data-etanol]') return Object.values(painel);
            return seletor === '[name="filterCause"]' ? radios : [];
        },
        querySelector(seletor) {
            if (seletor === '#entryRows [data-prod="1"][data-k="actual"]') {
                return { scrollIntoView() {}, focus() {}, select() { selecionado = true; } };
            }
            if (seletor === '[name="filterCause"]:checked') return radios.find(radio => radio.checked);
            if (seletor === '[name="filterCause"][value=""]') return radios[0];
            throw new Error(`Seletor inesperado: ${seletor}`);
        },
        addEventListener() {}
    };
    globalThis.window = { matchMedia: () => ({ matches: false }) };
    const assinaturas = new Map();
    const db = {
        ref(caminho) {
            return {
                on(evento, callback) {
                    assert.equal(evento, 'value');
                    assert.ok(!assinaturas.has(caminho), 'não deve haver ouvintes duplicados');
                    assinaturas.set(caminho, callback);
                }
            };
        }
    };
    globalThis.firebase = { apps: [{}], database: () => db };

    try {
        const { App } = await import('../src/app.js');
        App.iniciar();
        const { Navegacao } = await import('../controller/Navegacao.js');
        const { Historico } = await import('../controller/Historico.js');
        assert.match(elementos.get('productionReferences').textContent, /Etanol 2\.250 m³/);
        assert.match(elementos.get('productionReferences').textContent, /Pelet\. 18 t/);
        assert.equal(assinaturas.size, 2);
        assert.equal(typeof Banco.aoAtualizar, 'function');
        assinaturas.get('.info/connected')({ val: () => true });
        assert.equal(elementos.get('syncText').textContent, 'Conectado');
        assinaturas.get(Banco.configuracao.DB_ROOT)({
            val: () => ({ events: Object.fromEntries(registros.map(r => [r.id, r])), production: {
                [data]: {'Etanol Anidro Total': {target: '2250', actual: '3421'}}
            } })
        });

        await Navegacao.mudarData(data);
        assert.equal(painel.realizado.textContent, '3.421,00 m³');
        assert.equal(painel.taxa.textContent, '152,04%');
        assert.equal(elementos.get('etanolDias').innerHTML.match(/<tr>/g).length, 7);
        assert.equal(elementos.get('mCount').textContent, 1);
        assert.equal(elementos.get('mDuration').textContent, '22h40');
        assert.match(elementos.get('donutChart').innerHTML, />1<\/text>/);
        assert.match(elementos.get('dailyEvents').innerHTML, /88 m³<br>824,3 t<br>208 t<br>48 t/);
        assert.equal(elementos.get('totalHistory').textContent, '1 ocorrência(s)');

        radios.forEach(radio => { radio.checked = radio.value === 'Elétrica'; });
        radios.find(radio => radio.checked).onchange();
        assert.equal(elementos.get('totalHistory').textContent, '0 ocorrência(s)');
        assert.equal(elementos.get('mCount').textContent, 1); // histórico não sobrescreve KPI

        Historico.limparFiltros();
        assert.equal(elementos.get('totalHistory').textContent, '1 ocorrência(s)');
        await Navegacao.mudarData('2026-12-12');
        assert.equal(elementos.get('mCount').textContent, 0);
        assert.equal(painel.estado.textContent, 'Sem lançamento');
        elementos.get('editarEtanol').onclick();
        assert.ok(selecionado);
        Navegacao.abrir('dashboard');
        await coluna.onclick();
        assert.equal(Navegacao.dia, data);
        assert.equal(elementos.get('mCount').textContent, 1);

        App.atualizar();
        assert.equal(assinaturas.size, 2);
    } finally {
        delete globalThis.document;
        delete globalThis.window;
        delete globalThis.firebase;
    }
});

test('duas reduções simultâneas ficam separadas, inclusive no histórico legado com created', () => {
    for (const chave of ['occurrenceId', 'created']) {
        const itens = registros.map((r,i) => ({ ...r, [chave]: i < 2 ? 'a' : 'b' }));
        const grupos = Eventos.agruparOcorrencias(itens);
        assert.equal(grupos.length, 2);
        assert.equal(grupos[1].impact, 256);
        assert.deepEqual(grupos.map(g => g.ids), [['a','b'],['c','d']]);
    }
    assert.equal(Eventos.agruparOcorrencias([base, {...base,next:'yes'}]).length, 2);
});

test('transação recusa sobrescrever outro operador mesmo se o Firebase repetir a tentativa', async () => {
    const antes = { Ouro: { actual: '200', target: '625', reason:'Teste', extra:1 }, legado: { x:1 } };
    const novo = { Ouro: { actual:'625', target:'625' } };
    const remoto = { Ouro: { ...antes.Ouro, actual:'300' } };
    const original = Banco.db;
    const conexao = Banco.conectado;
    let conflito = true;
    Banco.conectado = true;
    Banco.db = { ref(path) {
        assert.equal(path, Banco.configuracao.DB_ROOT + '/production/' + data);
        return { async transaction(atualizar) {
            const proposta = atualizar(antes);
            assert.deepEqual(proposta, { Ouro: {...novo.Ouro, extra:1}, legado:{x:1} });
            if (conflito) assert.equal(atualizar(remoto), undefined);
            return { committed: !conflito };
        }};
    }};
    try {
        await assert.rejects(Banco.salvarProducao(data, antes, novo), /mudou/);
        conflito = false;
        await Banco.salvarProducao(data, antes, novo);
        assert.equal(antes.Ouro.reason, 'Teste');
    } finally {
        Banco.db = original;
        Banco.conectado = conexao;
    }
});

test('exclusão individual usa a chave real do Firebase', () => {
    assert.equal(Banco.normalizar({events:{a:{id:'b'}}}).events[0].id,'a');
});

test('causas antigas e vazias entram no gráfico, na duração e no filtro Outras', () => {
    const itens = [{...base,cause:'Causa antiga',start:'08:00',end:'09:00'},
        {...base,cause:'',start:'23:50',end:'00:15',next:'yes'}, {...base,cause:'ELETRICA'}];
    const total = Eventos.totaisPorCausa(itens);
    assert.equal(total.reduce((n,c) => n+c.valor,0), 3);
    assert.equal(total.find(c=>c.nome==='Outras').valor,2);
    assert.equal(Eventos.totaisPorCausa(itens,true).find(c=>c.nome==='Outras').valor,85);
    assert.equal(Eventos.filtrar(itens,data,data,'Outras').length,2);
});

test('últimas cadastradas ordena pela gravação, mesmo para lançamentos retroativos', async () => {
    const {Dashboard} = await import('../view/Dashboard.js');
    const elementos = {summaryRows:{},dailyEvents:{},recentEvents:{}};
    globalThis.document = {getElementById:id=>elementos[id]};
    try {
        const itens = [{...base, note:'Original',created:'2026-12-11T21:00:00Z'},
            {...base, date:'2026-12-10',note:'Retroativo',created:'2026-12-12T21:00:00Z'}];
        Dashboard.atualizarTabelas([],[],itens);
        assert.match(elementos.recentEvents.innerHTML,/Retroativo.*Original/s);
    } finally {delete globalThis.document;}
});
