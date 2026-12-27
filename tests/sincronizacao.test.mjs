import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Producao} from '../controller/Producao.js';
import {Banco} from '../model/database.js';
import {Avisos} from '../src/Avisos.js';

const dia = '2026-12-25';
test('aviso de conflito depende da produção do dia e desaparece quando revertida', () => {
    const base = {Ouro:{actual:'50',target:'100',reason:'Manutenção'}};
    let oculto;
    globalThis.document = {getElementById: () => ({classList:{toggle(_,valor){oculto=valor;}}})};
    Banco.dados = {events:[{date:dia}], production:{[dia]:structuredClone(base),'2026-12-24':{Ouro:{actual:'33'}}}};
    Producao.base = base;
    Producao.alterada = true;
    Producao.atualizarFormulario(dia);
    assert.equal(oculto,true);
    Banco.dados.production[dia].Ouro.reason = 'Outra';
    Producao.atualizarFormulario(dia);
    assert.equal(oculto,false);
    Banco.dados.production[dia] = structuredClone(base);
    Producao.atualizarFormulario(dia);
    assert.equal(oculto,true);
    delete globalThis.document;
});

test('não perde edição posterior ao clique em salvar', async t => {
    const botao = {disabled:false};
    globalThis.document = {getElementById: () => botao};
    Producao.alterada = true;
    const enviado = {Ouro:{actual:'101',target:'100'}};
    t.mock.method(Producao,'lerFormulario',()=>enviado);
    t.mock.method(Avisos,'mostrar',()=>{});
    let concluir;
    t.mock.method(Banco,'salvarProducao',()=>new Promise(resolve=>{concluir=resolve;}));
    const salvando = Producao.salvar(dia,()=>{});
    assert.equal(botao.disabled,true);
    Producao.revisao++;
    concluir();
    await salvando;
    assert.equal(Producao.alterada,true);
    assert.deepEqual(Producao.base,enviado);
    assert.equal(botao.disabled,false);
    delete globalThis.document;
});
