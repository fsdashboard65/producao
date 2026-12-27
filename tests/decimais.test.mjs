import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Util} from '../utils/Utils.js';
import {Producao} from '../controller/Producao.js';
import {Eventos} from '../service/Eventos.js';
import {Tabelas} from '../service/Tabelas.js';
import {INDICADORES} from '../utils/indicadores.js';

test('dados antigos com vírgula calculam a aderência e o motivo', () => {
    const dados = {target:'100,00',actual:'92,50'};
    assert.deepEqual(Util.valores(INDICADORES[0],dados),{meta:100,realizado:92.5,porcentagem:92.5});
    assert.equal(Producao.abaixo(INDICADORES[0],dados),true);
    assert.match(Producao.linhaTabela(INDICADORES[0],0,dados),/92,5%/);
});

test('meta e realizado são consistentes durante a digitação, ao salvar e ao reabrir', () => {
    const target = {dataset:{prod:'0',k:'target'},value:'1.200,00'};
    const actual = {dataset:{prod:'0',k:'actual'},value:'900,50',focus(){this.foco=true;}};
    const elementos = {motivo_0:{},entryPct_0:{},reason_0:{value:'Teste'}};
    globalThis.document = {querySelector:q=>q.includes('target')?target:actual,
        querySelectorAll:()=>[target,actual],getElementById:id=>elementos[id]};
    try {
        Producao.calcularLinha(0);
        assert.equal(elementos.motivo_0.hidden,false);
        assert.match(elementos.entryPct_0.innerHTML,/75,0%/);
        const salvo = Producao.lerFormulario().Moagem;
        assert.deepEqual(salvo,{target:'1200.00',actual:'900.50',reason:'Teste'});
        assert.match(Producao.linhaTabela(INDICADORES[0],0,salvo),/75,0%/);
        actual.value='1.2,3';
        assert.throws(()=>Producao.lerFormulario(), /Moagem/);
        assert.equal(actual.foco,true);
        actual.value='0';
        assert.equal(Producao.lerFormulario().Moagem.actual,'0');
        actual.value='';
        assert.equal(Producao.lerFormulario().Moagem.actual,'');
    } finally {delete globalThis.document;}
});

test('histórico diferencia impacto ausente ou inválido de zero real', () => {
    for(const impact of ['','  ',null,undefined,'erro','10,5,5','-2','1.2,3','0','0,00',0]){
        const [g] = Eventos.agruparOcorrencias([{product:'Moagem',impact}]);
        const zero = ['0','0,00',0].includes(impact);
        assert.equal(g.possuiImpacto,zero);
        assert.equal(g.impactos[0].valor,zero?0:null);
        assert.equal(Tabelas.linhaOcorrencia(g).includes('>0 t<'),zero);
    }
});

test('valores vazios não ativam motivo e meta zero não gera percentual infinito',()=>{
    for(const [target,actual] of [['','100'],['0','10'],['100','  '],['100','abc']]){
        assert.equal(Util.valores(INDICADORES[0],{target,actual}).porcentagem,null);
    }
});
