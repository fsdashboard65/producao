'use strict';
import { Banco } from '../model/database.js';
import { Util } from '../utils/Utils.js';
import {Avisos} from '../src/Avisos.js';
import { Tabelas } from '../service/Tabelas.js';
import { Graficos } from '../service/Graficos.js';
import {
    INDICADORES, CORES_CAUSA, PAGINAS
} from '../utils/indicadores.js';







 class Rolagem {
    static instancia = null;

    static iniciar() {
        const reduzirMovimento = window.matchMedia(
            '(prefers-reduced-motion: reduce)'
        ).matches;

        if (reduzirMovimento || !window.Lenis) {
            return;
        }

        this.instancia = new window.Lenis({
            autoRaf: true,
            lerp: 0.09,
            smoothWheel: true
        });
    }
}




Rolagem.iniciar( )
class Sidebar {
    static abrir() {
        document.getElementById('sidebar').classList.remove('-translate-x-full');
        document.getElementById('sidebarOverlay').classList.remove('hidden');
        document.getElementById('sidebarOpen').setAttribute('aria-expanded', 'true');
    }

    static fechar() {
        document.getElementById('sidebar').classList.add('-translate-x-full');
        document.getElementById('sidebarOverlay').classList.add('hidden');
        document.getElementById('sidebarOpen').setAttribute('aria-expanded', 'false');
    }

    static iniciar() {
        document.getElementById('sidebarOpen').onclick = () => this.abrir();
        document.getElementById('sidebarClose').onclick = () => this.fechar();
        document.getElementById('sidebarOverlay').onclick = () => this.fechar();

        document.querySelectorAll('#mainNav [data-tab]').forEach(botao => {
            botao.addEventListener('click', () => this.fechar());
        });

        document.addEventListener('keydown', evento => {
            if (evento.key === 'Escape') {
                this.fechar();
            }
        });
    }
}

Sidebar.iniciar();

class Producao {
    static alterada = false;

    static selo(porcentagem) {
        if (porcentagem === null) {
            return '<span class="valor-neutro">—</span>';
        }

        const classe = porcentagem >= 100 ? 'bom' : 'ruim';
        return `<span class="selo ${classe}">${Util.numero(porcentagem)}%</span>`;
    }

    static linhaTabela(indicador, indice, registro) {
        const { porcentagem } = Util.valores(indicador, registro);
        const meta = registro.target ?? indicador.meta;
        const realizado = registro.actual ?? '';
        const nome = Util.html(indicador.nome);

        return `
            <tr>
                <td><strong>${nome}</strong></td>
                <td class="direita numero">${Util.numero(indicador.meta)} ${indicador.unidade}</td>
                <td class="direita">
                    <input type="number" data-prod="${indice}" data-k="target"
                        min="0" step="any" value="${Util.html(meta)}"
                        aria-label="Meta de ${nome}">
                </td>
                <td class="direita">
                    <input type="number" data-prod="${indice}" data-k="actual"
                        min="0" step="any" value="${Util.html(realizado)}"
                        aria-label="Realizado de ${nome}">
                </td>
                <td class="direita" id="entryPct_${indice}">${this.selo(porcentagem)}</td>
            </tr>
        `;
    }

    static mostrar() {
        const producaoDoDia = Banco.dados.production[App.dia] || {};
        const linhas = INDICADORES.map((indicador, indice) => {
            const registro = producaoDoDia[indicador.nome] || {};
            return this.linhaTabela(indicador, indice, registro);
        });

        document.getElementById('entriesRemoteNotice').classList.add('escondido');
        document.getElementById('entryRows').innerHTML = linhas.join('');
    }

    static calcularLinha(indice) {
        const campoMeta = document.querySelector(
            `#entryRows [data-prod="${indice}"][data-k="target"]`
        );
        const campoRealizado = document.querySelector(
            `#entryRows [data-prod="${indice}"][data-k="actual"]`
        );

        const meta = Number(campoMeta.value);
        const realizado = Number(campoRealizado.value);
        const dadosValidos = campoMeta.value !== '' && meta > 0 && campoRealizado.value !== '';
        const porcentagem = dadosValidos ? (realizado / meta) * 100 : null;

        document.getElementById(`entryPct_${indice}`).innerHTML = this.selo(porcentagem);
    }

    static preencherBase() {
        let quantidade = 0;
        const campos = document.querySelectorAll('#entryRows [data-k="target"]');

        campos.forEach(campo => {
            if (campo.value !== '') {
                return;
            }

            const indicador = INDICADORES[Number(campo.dataset.prod)];
            campo.value = indicador.meta;
            this.calcularLinha(campo.dataset.prod);
            this.alterada = true;
            quantidade++;
        });

        const mensagem = quantidade
            ? `${quantidade} meta(s) preenchida(s).`
            : 'As metas já estão preenchidas.';

        Avisos.mostrar(mensagem);
    }

    static lerFormulario() {
        const resultado = {};

        for (const indicador of INDICADORES) {
            resultado[indicador.nome] = { target: '', actual: '' };
        }

        for (const campo of document.querySelectorAll('#entryRows input')) {
            const valor = campo.value.trim();
            const numero = Number(valor);

            if (valor !== '' && (!Number.isFinite(numero) || numero < 0)) {
                campo.focus();
                throw new Error('Preencha apenas valores maiores ou iguais a zero.');
            }

            const indicador = INDICADORES[Number(campo.dataset.prod)];
            resultado[indicador.nome][campo.dataset.k] = valor;
        }

        return resultado;
    }

    static async salvar() {
        let resultado;

        try {
            resultado = this.lerFormulario();
        } catch (erro) {
            Avisos.mostrar(erro.message, 'aviso');
            return;
        }

        const botao = document.getElementById('saveResults');
        botao.disabled = true;

        try {
            await Banco.salvar(`production/${Util.chave(App.dia)}`, resultado);

            this.alterada = false;
            document.getElementById('entriesRemoteNotice').classList.add('escondido');
            Avisos.mostrar(`Produção de ${Util.dataBR(App.dia)} salva.`);
            App.atualizar();
        } catch (erro) {
            Avisos.mostrar(erro.message || 'Falha ao salvar.', 'erro');
        } finally {
            botao.disabled = false;
        }
    }
}



class Ocorrencias {
    static montarRegistro() {
        // Mantém os nomes dos campos para não mudar o formato dos dados salvos.
        return {
            id: Util.novoId(),
            date: document.getElementById('eDate').value,
            shift: document.getElementById('eShift').value,
            cause: document.getElementById('eCause').value,
            start: document.getElementById('eStart').value,
            end: document.getElementById('eEnd').value,
            next: document.getElementById('eNext').value,
            product: document.getElementById('eProduct').value,
            impact: document.getElementById('eImpact').value,
            owner: document.getElementById('eOwner').value.trim(),
            note: document.getElementById('eNote').value.trim(),
            created: new Date().toISOString()
        };
    }

    static atualizarDuracao() {
        const inicio = document.getElementById('eStart').value;
        const fim = document.getElementById('eEnd').value;
        const outroDia = document.getElementById('eNext').value;
        const area = document.getElementById('eventDuration');
        const texto = document.getElementById('eventDurationText');

        area.className = 'informacao aviso';

        if (!inicio || !fim) {
            texto.textContent = 'Informe os horários para calcular a duração.';
            return;
        }

        const minutos = Util.minutos(fim) - Util.minutos(inicio)
            + (outroDia === 'yes' ? 1440 : 0);

        if (minutos > 0) {
            texto.textContent = `Duração calculada: ${Util.horas(minutos)}`;
            area.className = 'informacao sucesso';
        } else if (minutos === 0) {
            texto.textContent = 'Os horários são iguais. Informe uma duração maior que zero.';
        } else {
            texto.textContent = 'O término é anterior ao início. Marque que terminou no dia seguinte.';
            area.className = 'informacao erro';
        }
    }

    static validarRegistro(registro) {
        if (!registro.note || Util.duracao(registro) === 0) {
            return 'Informe uma descrição e um intervalo de horário válido.';
        }

        if (registro.next !== 'yes' && Util.minutos(registro.end) < Util.minutos(registro.start)) {
            return 'Confira se o evento terminou no dia seguinte.';
        }

        return '';
    }

    static async salvar(eventoFormulario) {
        eventoFormulario.preventDefault();

        const registro = this.montarRegistro();
        const erroValidacao = this.validarRegistro(registro);

        if (erroValidacao) {
            Avisos.mostrar(erroValidacao, 'aviso');
            return;
        }

        const botao = document.getElementById('submitEventBtn');
        botao.disabled = true;

        try {
            await Banco.salvar(`events/${Util.chave(registro.id)}`, registro);

            document.getElementById('eventForm').reset();
            await App.mudarData(registro.date);
            App.abrir('dashboard');
            Avisos.mostrar('Ocorrência salva com sucesso.');
        } catch (erro) {
            Avisos.mostrar(erro.message || 'Falha ao registrar ocorrência.', 'erro');
        } finally {
            botao.disabled = false;
        }
    }

    static ordenarPorData(a, b) {
        const datas = String(b.date).localeCompare(String(a.date));
        if (datas !== 0) {
            return datas;
        }

        return String(b.start).localeCompare(String(a.start));
    }

    static filtradas() {
        const inicio = document.getElementById('filterFrom').value;
        const fim = document.getElementById('filterTo').value;
        const causa = document.getElementById('filterCause').value;

        const eventos = Banco.dados.events.filter(evento => {
            const passouInicio = !inicio || evento.date >= inicio;
            const passouFim = !fim || evento.date <= fim;
            const passouCausa = !causa || evento.cause === causa;

            return passouInicio && passouFim && passouCausa;
        });

        return eventos.sort(this.ordenarPorData);
    }

    static totaisPorCausa(eventos, porDuracao = false) {
        return Object.keys(CORES_CAUSA).map(nome => {
            const destaCausa = eventos.filter(evento => evento.cause === nome);
            const valor = porDuracao
                ? Util.somarDuracoes(destaCausa)
                : destaCausa.length;

            return { nome, valor };
        });
    }

    static mostrarHistorico() {
        const eventos = this.filtradas();
        const quantidades = this.totaisPorCausa(eventos);
        const duracoes = this.totaisPorCausa(eventos, true);

        quantidades.sort((a, b) => b.valor - a.valor);
        duracoes.sort((a, b) => b.valor - a.valor);

        document.getElementById('totalHistory').textContent = `${eventos.length} ocorrência(s)`;
        document.getElementById('paretoCount').innerHTML = Tabelas.barras(quantidades);
        document.getElementById('paretoTime').innerHTML = Tabelas.barras(duracoes, true);
        document.getElementById('historyEvents').innerHTML = Tabelas.ocorrencias(eventos, true);
    }

    static async excluir(id) {
        const confirmou = await Avisos.confirmar(
            'Excluir ocorrência?',
            'O registro será apagado do Firebase definitivamente.',
            true
        );

        if (!confirmou) {
            return;
        }

        try {
            await Banco.excluir(`events/${Util.chave(id)}`);
            Avisos.mostrar('Ocorrência excluída.');
        } catch (erro) {
            Avisos.mostrar(erro.message || 'Erro ao excluir.', 'erro');
        }
    }

    static limparFiltros() {
        const campos = ['filterFrom', 'filterTo', 'filterCause'];

        campos.forEach(id => {
            document.getElementById(id).value = '';
        });

        this.mostrarHistorico();
    }

    static exportar() {
        const eventos = this.filtradas();

        if (!eventos.length) {
            Avisos.mostrar('Não há registros para exportar.', 'aviso');
            return;
        }

        const cabecalho = [
            'Data', 'Turno', 'Causa', 'Inicio', 'Termino', 'Dia seguinte',
            'Duracao minutos', 'Indicador', 'Impacto estimado',
            'Responsavel', 'Observacoes', 'Criado em'
        ];

        const linhas = eventos.map(evento => [
            evento.date,
            evento.shift,
            evento.cause,
            evento.start,
            evento.end,
            evento.next === 'yes' ? 'Sim' : 'Não',
            Util.duracao(evento),
            evento.product,
            evento.impact,
            evento.owner,
            evento.note,
            evento.created
        ]);

        const todasLinhas = [cabecalho, ...linhas];
        const conteudo = todasLinhas
            .map(linha => linha.map(valor => Util.csv(valor)).join(';'))
            .join('\r\n');

        const arquivo = new Blob(['\ufeff' + conteudo], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(arquivo);
        const link = document.createElement('a');

        link.href = url;
        link.download = `FS_SMT_ocorrencias_${Util.hoje()}.csv`;
        document.body.append(link);
        link.click();
        link.remove();

        setTimeout(() => URL.revokeObjectURL(url), 1000);
        Avisos.mostrar('Arquivo CSV exportado.');
    }
}




class App {
    static dia = Util.hoje();

    static iniciar() {
        this.prepararTela();
        this.configurarNavegacao();
        this.configurarOcorrencias();
        this.configurarProducao();
        this.configurarHistorico();

        this.atualizar();
        Banco.iniciar();
    }

    static prepararTela() {
        document.getElementById('day').value = this.dia;
        document.getElementById('dayMobile').value = this.dia;
        document.getElementById('eDate').value = this.dia;

        const opcoes = INDICADORES.map(indicador => {
            return `<option>${Util.html(indicador.nome)}</option>`;
        });

        document.getElementById('eProduct').innerHTML =
            '<option value="">Selecione</option>' + opcoes.join('');

        const referencias = INDICADORES.map(indicador => `
            <tr>
                <td><strong>${Util.html(indicador.nome)}</strong></td>
                <td class="direita numero">${Util.numero(indicador.meta)} ${indicador.unidade}</td>
            </tr>
        `);

        document.getElementById('referenceRows').innerHTML = referencias.join('');
    }

    static configurarNavegacao() {
        document.querySelectorAll('[data-tab]').forEach(botao => {
            botao.onclick = () => this.abrir(botao.dataset.tab);
        });

        document.querySelectorAll('[data-goto]').forEach(botao => {
            botao.onclick = () => this.abrir(botao.dataset.goto);
        });

        document.getElementById('day').onchange = evento => {
            this.mudarData(evento.target.value);
        };

        document.getElementById('dayMobile').onchange = evento => {
            this.mudarData(evento.target.value);
        };

        document.getElementById('today').onclick = () => {
            this.mudarData(Util.hoje());
        };
    }

    static configurarOcorrencias() {
        const formulario = document.getElementById('eventForm');

        formulario.onsubmit = evento => Ocorrencias.salvar(evento);
        formulario.onreset = () => {
            setTimeout(() => {
                document.getElementById('eDate').value = this.dia;
                Ocorrencias.atualizarDuracao();
            }, 0);
        };

        ['eStart', 'eEnd', 'eNext'].forEach(id => {
            document.getElementById(id).oninput = () => Ocorrencias.atualizarDuracao();
        });
    }

    static configurarProducao() {
        document.getElementById('entryRows').oninput = evento => {
            const campo = evento.target;

            if (!campo.matches('[data-prod]')) {
                return;
            }

            Producao.alterada = true;
            Producao.calcularLinha(campo.dataset.prod);
        };

        document.getElementById('applyReference').onclick = () => Producao.preencherBase();
        document.getElementById('saveResults').onclick = () => Producao.salvar();
        document.getElementById('refreshEntriesBtn').onclick = () => {
            Producao.alterada = false;
            Producao.mostrar();
            Avisos.mostrar('Valores atualizados do Firebase.');
        };
    }

    static configurarHistorico() {
        ['filterFrom', 'filterTo', 'filterCause'].forEach(id => {
            document.getElementById(id).onchange = () => Ocorrencias.mostrarHistorico();
        });

        document.getElementById('clearFilters').onclick = () => Ocorrencias.limparFiltros();
        document.getElementById('exportCsv').onclick = () => Ocorrencias.exportar();
        document.getElementById('historyEvents').onclick = evento => {
            const botao = evento.target.closest('[data-del]');

            if (botao) {
                Ocorrencias.excluir(botao.dataset.del);
            }
        };
    }

    static abrir(pagina) {
        if (!PAGINAS[pagina]) {
            return;
        }

        Object.keys(PAGINAS).forEach(id => {
            document.getElementById(id).classList.toggle('escondido', id !== pagina);
        });

        document.querySelectorAll('[data-tab]').forEach(botao => {
            botao.classList.toggle('ativo', botao.dataset.tab === pagina);
        });

        document.getElementById('pageTitle').textContent = PAGINAS[pagina].titulo;
        document.getElementById('pageSub').textContent = PAGINAS[pagina].subtitulo;

        this.atualizar();
    }

    static async mudarData(novaData) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(novaData || '')) {
            return false;
        }

        // Voltar ao mesmo dia não pode apagar edições não salvas.
        if (novaData === this.dia) {
            this.sincronizarCamposData();
            return true;
        }

        if (Producao.alterada) {
            const confirmou = await Avisos.confirmar(
                'Descartar alterações?',
                'Há valores de produção editados e ainda não salvos.',
                true
            );

            if (!confirmou) {
                this.sincronizarCamposData();
                return false;
            }
        }

        this.dia = novaData;
        Producao.alterada = false;
        this.sincronizarCamposData();
        document.getElementById('eDate').value = this.dia;
        this.atualizar();

        return true;
    }

    static sincronizarCamposData() {
        document.getElementById('day').value = this.dia;
        document.getElementById('dayMobile').value = this.dia;
    }

    static comparar(id, diferenca, formato) {
        const elemento = document.getElementById(id);
        let tipo = 'neutro';
        let texto = '= dia anterior';

        if (diferenca < 0) {
            tipo = 'bom';
            texto = `↓ ${formato(Math.abs(diferenca))}`;
        } else if (diferenca > 0) {
            tipo = 'negativo';
            texto = `↑ ${formato(diferenca)}`;
        }

        elemento.className = `selo ${tipo}`;
        elemento.textContent = texto;
    }

    static atualizarIndicadores(eventos, ontem, valores) {
        const preenchidos = valores.filter(item => item.porcentagem !== null);
        const percentual = (preenchidos.length / INDICADORES.length) * 100;
        const comImpacto = eventos.filter(evento => {
            return evento.impact !== '' && evento.impact !== undefined && evento.impact !== null;
        });

        document.getElementById('tabCountDay').textContent = eventos.length;
        document.getElementById('tabCountHist').textContent = Banco.dados.events.length;
        document.getElementById('mCount').textContent = eventos.length;
        document.getElementById('mDuration').textContent = Util.horas(Util.somarDuracoes(eventos));
        document.getElementById('mLoss').textContent = comImpacto.length;
        document.getElementById('mFilled').textContent = `${preenchidos.length}/${INDICADORES.length}`;
        document.getElementById('mFilledBadge').textContent = `${Math.round(percentual)}%`;
        document.getElementById('mFilledBar').style.width = `${percentual}%`;

        if (preenchidos.length) {
            const soma = preenchidos.reduce((total, item) => total + item.porcentagem, 0);
            const media = soma / preenchidos.length;
            document.getElementById('mAvgAdh').textContent = `Média: ${Util.numero(media)}%`;
        } else {
            document.getElementById('mAvgAdh').textContent = 'Aguardando';
        }

        const diferencaQuantidade = eventos.length - ontem.length;
        const diferencaDuracao = Util.somarDuracoes(eventos) - Util.somarDuracoes(ontem);

        this.comparar('mCountDelta', diferencaQuantidade, quantidade => `${quantidade}x`);
        this.comparar('mDurationDelta', diferencaDuracao, minutos => Util.horas(minutos));
    }

    static atualizarGraficos(eventos, producao) {
        const causas = Ocorrencias.totaisPorCausa(eventos);
        const causaPrincipal = [...causas].sort((a, b) => b.valor - a.valor)[0];

        Graficos.aderencia(producao);
        Graficos.rosca(causas);
        Graficos.tendencia(this.dia);
        document.getElementById('bars').innerHTML = Tabelas.barras(causas);

        let resumo = `<p>Sem reduções registradas em ${Util.dataBR(this.dia)}.</p>`;
        if (eventos.length) {
            resumo = `
                <p><strong>${eventos.length} ocorrência(s)</strong> em ${Util.dataBR(this.dia)}.</p>
                <p>Causa principal: <strong>${Util.html(causaPrincipal.nome)}</strong>
                    (${causaPrincipal.valor}x).</p>
            `;
        }

        document.getElementById('insights').innerHTML = `<div class="resumo-dia">${resumo}</div>`;
    }

    static linhaResumo(item) {
        const { indicador, meta, realizado, porcentagem } = item;
        const desvio = porcentagem === null ? null : realizado - meta;
        let classeDesvio = 'valor-neutro';
        let textoDesvio = '—';

        if (desvio !== null) {
            classeDesvio = desvio >= 0 ? 'valor-positivo' : 'valor-negativo';
            textoDesvio = `${desvio > 0 ? '+' : ''}${Util.numero(desvio)}`;
        }

        return `
            <tr>
                <td><strong>${Util.html(indicador.nome)}</strong></td>
                <td class="direita numero">${Util.numero(meta)} ${indicador.unidade}</td>
                <td class="direita numero">${Util.numero(realizado)}</td>
                <td class="direita numero ${classeDesvio}">${textoDesvio}</td>
                <td class="direita">${Producao.selo(porcentagem)}</td>
            </tr>
        `;
    }

    static atualizarTabelas(eventos, valores) {
        const linhas = valores.map(item => this.linhaResumo(item));
        const recentes = [...Banco.dados.events]
            .sort(Ocorrencias.ordenarPorData)
            .slice(0, 5);

        document.getElementById('summaryRows').innerHTML = linhas.join('');
        document.getElementById('dailyEvents').innerHTML = Tabelas.ocorrencias(eventos);
        document.getElementById('recentEvents').innerHTML = Tabelas.ocorrencias(recentes);
    }

    static atualizarFormulario(remoto) {
        const aviso = document.getElementById('entriesRemoteNotice');

        if (remoto && Producao.alterada) {
            aviso.classList.remove('escondido');
            return;
        }

        if (!Producao.alterada) {
            Producao.mostrar();
        }
    }

    static atualizar(remoto = false) {
        const eventos = Banco.dados.events
            .filter(evento => evento.date === this.dia)
            .sort((a, b) => String(a.start).localeCompare(String(b.start)));

        const diaAnterior = Util.mudarDia(this.dia, -1);
        const ontem = Banco.dados.events.filter(evento => evento.date === diaAnterior);

        const producao = Banco.dados.production[this.dia] || {};
        const valores = INDICADORES.map(indicador => ({
            indicador,
            ...Util.valores(indicador, producao[indicador.nome] || {})
        }));

        document.getElementById('selectedDateLabel').textContent =
            `Data selecionada: ${Util.dataBR(this.dia)}`;

        this.atualizarIndicadores(eventos, ontem, valores);
        this.atualizarGraficos(eventos, producao);
        this.atualizarTabelas(eventos, valores);
        this.atualizarFormulario(remoto);
        Ocorrencias.mostrarHistorico();
    }
}


// Inicialização

App.iniciar();
