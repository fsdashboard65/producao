'use strict';





const INDICADORES = [
    { nome: 'Moagem', curto: 'Moagem', meta: 7784, unidade: 't' },
    { nome: 'Etanol Anidro Total', curto: 'Etanol', meta: 3343, unidade: 'm³' },
    { nome: 'Óleo de Milho', curto: 'Óleo', meta: 155.7, unidade: 't' },
    { nome: 'WDG', curto: 'WDG', meta: 1507, unidade: 't' },
    { nome: 'Ouro', curto: 'Ouro', meta: 625, unidade: 't' },
    { nome: 'Essencial', curto: 'Essencial', meta: 775, unidade: 't' },
    { nome: 'Peletizado', curto: 'Pelet.', meta: 17.5, unidade: 't' }
];

const CORES_CAUSA = {
    'Elétrica': '#f59e0b',
    'Mecânica': '#0284c7',
    'Operacional': '#7c3aed',
    'Falta de vapor': '#e11d48'
};

const PAGINAS = {
    dashboard: {
        titulo: 'Visão geral da operação',
        subtitulo: 'Aderência ao Forecast, ocorrências e tendência semanal'
    },
    register: {
        titulo: 'Registrar redução de produção',
        subtitulo: 'Ocorrências de cada turno'
    },
    results: {
        titulo: 'Produção x plano diário',
        subtitulo: 'Meta oficial e realizado de cada indicador'
    },
    history: {
        titulo: 'Histórico de ocorrências',
        subtitulo: 'Filtros, causas e exportação CSV'
    },
    settings: {
        titulo: 'Referências e Firebase',
        subtitulo: 'Metas diárias e estado da conexão'
    }
};


// Funções de apoio

class Util {
    static html(valor) {
        const caracteres = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        };

        return String(valor ?? '').replace(/[&<>"']/g, letra => caracteres[letra]);
    }

    static numero(valor, casas = 1) {
        if (valor === '' || valor === null || valor === undefined) {
            return '—';
        }

        const numero = Number(valor);
        if (!Number.isFinite(numero)) {
            return '—';
        }

        return numero.toLocaleString('pt-BR', {
            minimumFractionDigits: casas,
            maximumFractionDigits: casas
        });
    }

    static hoje() {
        const agora = new Date();
        const ano = agora.getFullYear();
        const mes = String(agora.getMonth() + 1).padStart(2, '0');
        const dia = String(agora.getDate()).padStart(2, '0');

        return `${ano}-${mes}-${dia}`;
    }

    static mudarDia(data, quantidade) {
        const [ano, mes, dia] = data.split('-').map(Number);
        const novaData = new Date(ano, mes - 1, dia + quantidade);

        const novoAno = novaData.getFullYear();
        const novoMes = String(novaData.getMonth() + 1).padStart(2, '0');
        const novoDia = String(novaData.getDate()).padStart(2, '0');

        return `${novoAno}-${novoMes}-${novoDia}`;
    }

    static dataBR(data) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(data || '')) {
            return '—';
        }

        return data.split('-').reverse().join('/');
    }

    static minutos(hora) {
        if (!/^\d{2}:\d{2}$/.test(hora || '')) {
            return 0;
        }

        const [horas, minutos] = hora.split(':').map(Number);
        return horas * 60 + minutos;
    }

    static duracao(evento) {
        const inicio = this.minutos(evento.start);
        const fim = this.minutos(evento.end);
        const diaSeguinte = evento.next === 'yes' ? 24 * 60 : 0;

        return Math.max(0, fim - inicio + diaSeguinte);
    }

    static somarDuracoes(eventos) {
        return eventos.reduce((total, evento) => total + this.duracao(evento), 0);
    }

    static horas(minutos) {
        const horas = Math.floor(minutos / 60);
        const resto = String(minutos % 60).padStart(2, '0');

        return `${horas}h${resto}`;
    }

    static chave(valor) {
        // O Firebase não permite estes caracteres no nome das chaves.
        return String(valor ?? '').replace(/[.#$\[\]/]/g, '_');
    }

    static novoId() {
        return `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    }

    static valores(indicador, registro = {}) {
        // Os campos target e actual já existem no Firebase.
        let meta = indicador.meta;
        let realizado = null;

        if (registro.target !== undefined) {
            meta = registro.target === '' || registro.target === null
                ? null
                : Number(registro.target);
        }

        if (registro.actual !== '' && registro.actual !== null && registro.actual !== undefined) {
            realizado = Number(registro.actual);
        }

        const metaValida = Number.isFinite(meta) && meta > 0;
        const realizadoValido = realizado !== null && Number.isFinite(realizado);
        const porcentagem = metaValida && realizadoValido
            ? (realizado / meta) * 100
            : null;

        return { meta, realizado, porcentagem };
    }

    static csv(valor) {
        let texto = String(valor ?? '');

        // Impede que o Excel interprete o campo como fórmula.
        if (/^\s*[=+\-@]/.test(texto)) {
            texto = "'" + texto;
        }

        return '"' + texto.replace(/"/g, '""') + '"';
    }
}


// Avisos e confirmações

class Avisos {
    static mostrar(mensagem, tipo = 'ok') {
        const aviso = document.createElement('div');
        aviso.className = `toast ${tipo}`;

        const texto = document.createElement('p');
        texto.textContent = mensagem;

        const fechar = document.createElement('button');
        fechar.type = 'button';
        fechar.textContent = '×';
        fechar.setAttribute('aria-label', 'Fechar aviso');
        fechar.onclick = () => aviso.remove();

        aviso.append(texto, fechar);
        document.getElementById('toastContainer').append(aviso);

        setTimeout(() => aviso.remove(), 4500);
    }

    static confirmar(titulo, mensagem, perigo = false) {
        return new Promise(resolve => {
            const fundo = document.getElementById('modalBackdrop');
            const confirmar = document.getElementById('modalConfirm');
            const cancelar = document.getElementById('modalCancel');

            document.getElementById('modalTitle').textContent = titulo;
            document.getElementById('modalMsg').textContent = mensagem;

            confirmar.className = perigo ? 'btn btn-perigo' : 'btn btn-primario';
            confirmar.textContent = perigo ? 'Sim, confirmar' : 'Confirmar';

            fundo.classList.remove('escondido');
            confirmar.focus();

            const fechar = resposta => {
                fundo.classList.add('escondido');
                confirmar.onclick = null;
                cancelar.onclick = null;
                fundo.onclick = null;
                document.removeEventListener('keydown', verificarTecla);
                resolve(resposta);
            };

            const verificarTecla = evento => {
                if (evento.key === 'Escape') {
                    fechar(false);
                }
            };

            confirmar.onclick = () => fechar(true);
            cancelar.onclick = () => fechar(false);
            fundo.onclick = evento => {
                if (evento.target === fundo) {
                    fechar(false);
                }
            };

            document.addEventListener('keydown', verificarTecla);
        });
    }
}




// Tabelas

class Tabelas {
    static vazio(mensagem) {
        return `<div class="vazio">${Util.html(mensagem)}</div>`;
    }

    static barras(lista, mostrarTempo = false) {
        const total = lista.reduce((soma, item) => soma + item.valor, 0);

        if (total === 0) {
            return this.vazio('Sem ocorrências para este período.');
        }

        const maior = Math.max(...lista.map(item => item.valor));
        const linhas = lista.map(item => {
            const percentual = Math.round((item.valor / total) * 100);
            const largura = (item.valor / maior) * 100;
            const cor = CORES_CAUSA[item.nome] || '#059669';
            const valor = mostrarTempo ? Util.horas(item.valor) : item.valor;

            return `
                <div class="linha-barra">
                    <div class="linha-barra-topo">
                        <span>${Util.html(item.nome)}</span>
                        <span>${valor} <small>(${percentual}%)</small></span>
                    </div>
                    <div class="barra-fundo">
                        <span style="width:${largura}%;background:${cor}"></span>
                    </div>
                </div>
            `;
        });

        return `<div class="barras">${linhas.join('')}</div>`;
    }

    static linhaOcorrencia(evento, permitirExcluir = false) {
        const cor = CORES_CAUSA[evento.cause] || '#475569';
        const diaSeguinte = evento.next === 'yes' ? ' (+1d)' : '';
        const responsavel = evento.owner
            ? `<br><small>Registro: ${Util.html(evento.owner)}</small>`
            : '';
        const botaoExcluir = permitirExcluir
            ? `<td><button class="btn btn-perigo" type="button" data-del="${Util.html(evento.id)}">Excluir</button></td>`
            : '';

        return `
            <tr>
                <td class="numero">${Util.dataBR(evento.date)}</td>
                <td>${Util.html(evento.shift)}</td>
                <td><span class="nome-causa" style="color:${cor}">${Util.html(evento.cause)}</span></td>
                <td class="numero">${Util.html(evento.start)}–${Util.html(evento.end)}${diaSeguinte}</td>
                <td class="numero"><strong>${Util.horas(Util.duracao(evento))}</strong></td>
                <td>${Util.html(evento.product)}</td>
                <td class="direita numero">${Util.numero(evento.impact)}</td>
                <td>${Util.html(evento.note)}${responsavel}</td>
                ${botaoExcluir}
            </tr>
        `;
    }

    static ocorrencias(eventos, permitirExcluir = false) {
        if (!eventos.length) {
            return this.vazio('Nenhuma redução registrada.');
        }

        const colunaAcao = permitirExcluir ? '<th>Ação</th>' : '';
        const linhas = eventos.map(evento => this.linhaOcorrencia(evento, permitirExcluir));

        return `
            <div class="tabela-area">
                <table>
                    <thead>
                        <tr>
                            <th>Data</th>
                            <th>Turno</th>
                            <th>Causa</th>
                            <th>Horário</th>
                            <th>Duração</th>
                            <th>Indicador</th>
                            <th class="direita">Impacto</th>
                            <th>Observações</th>
                            ${colunaAcao}
                        </tr>
                    </thead>
                    <tbody>${linhas.join('')}</tbody>
                </table>
            </div>
        `;
    }
}


// Gráficos SVG, sem biblioteca

class Graficos {
    static dicas(area) {
        const dica = document.getElementById('chartTooltip');

        area.querySelectorAll('[data-tip]').forEach(item => {
            item.addEventListener('mousemove', evento => {
                dica.textContent = item.dataset.tip;
                dica.style.left = `${evento.clientX}px`;
                dica.style.top = `${evento.clientY}px`;
                dica.classList.remove('escondido');
            });

            item.addEventListener('mouseleave', () => {
                dica.classList.add('escondido');
            });
        });
    }

    static aderencia(producao) {
        const area = document.getElementById('adherenceChart');
        const dados = INDICADORES.map(indicador => ({
            ...indicador,
            ...Util.valores(indicador, producao[indicador.nome] || {})
        }));

        const largura = 630;
        const altura = 200;
        const esquerda = 40;
        const topo = 20;
        const base = 170;
        const alturaUtil = base - topo;
        const passo = (largura - esquerda - 10) / dados.length;
        const maximo = Math.max(115, ...dados.map(item => item.porcentagem || 0));
        const posicaoY = percentual => base - Math.max(0, percentual) / maximo * alturaUtil;

        const referencias = [0, 50, 100].map(marco => {
            const y = posicaoY(marco);
            const cor = marco === 100 ? '#059669' : '#e2e8f0';
            const tracejado = marco === 100 ? 'stroke-dasharray="4 4"' : '';

            return `
                <line x1="${esquerda}" x2="${largura - 8}"
                    y1="${y}" y2="${y}" stroke="${cor}" ${tracejado}/>
                <text x="${esquerda - 7}" y="${y + 4}"
                    text-anchor="end" font-size="11" fill="#64748b">${marco}%</text>
            `;
        });

        const colunas = dados.map((item, indice) => {
            const centro = esquerda + passo * (indice + 0.5);
            const alturaBarra = item.porcentagem === null
                ? 4
                : Math.max(4, base - posicaoY(item.porcentagem));

            let cor = '#cbd5e1';
            if (item.porcentagem !== null) {
                cor = item.porcentagem >= 100 ? '#059669' : '#f59e0b';
            }

            const valor = item.porcentagem === null
                ? '—'
                : `${Util.numero(item.porcentagem, 0)}%`;
            const dica = [
                item.nome,
                `Meta: ${Util.numero(item.meta)} ${item.unidade}`,
                `Realizado: ${Util.numero(item.realizado)} ${item.unidade}`,
                `Aderência: ${Util.numero(item.porcentagem)}%`
            ].join('\n');

            return `
                <g data-tip="${Util.html(dica)}">
                    <rect x="${centro - 18}" y="${base - alturaBarra}"
                        width="36" height="${alturaBarra}" rx="5" fill="${cor}"/>
                    <text x="${centro}" y="${base - alturaBarra - 7}"
                        text-anchor="middle" font-size="10.5" fill="#334155">${valor}</text>
                    <text x="${centro}" y="190"
                        text-anchor="middle" font-size="10.5" fill="#64748b">${Util.html(item.curto)}</text>
                </g>
            `;
        });

        area.innerHTML = `
            <svg viewBox="0 0 ${largura} ${altura}"
                role="img" aria-label="Aderência dos indicadores em porcentagem">
                ${referencias.join('')}
                ${colunas.join('')}
            </svg>
        `;

        this.dicas(area);
    }

    static rosca(contagens) {
        const area = document.getElementById('donutChart');
        const total = contagens.reduce((soma, item) => soma + item.valor, 0);

        document.getElementById('donutSub').textContent = total
            ? `${total} ocorrência(s) na data`
            : 'Sem registros na data';

        if (total === 0) {
            area.innerHTML = Tabelas.vazio('Nenhuma ocorrência nesta data.');
            return;
        }

        const raio = 56;
        const perimetro = 2 * Math.PI * raio;
        let posicao = 0;
        let circulos = '';

        for (const item of contagens) {
            if (item.valor === 0) {
                continue;
            }

            const tamanho = (item.valor / total) * perimetro;
            const cor = CORES_CAUSA[item.nome];

            circulos += `
                <circle r="${raio}" cx="85" cy="85" fill="none"
                    stroke="${cor}" stroke-width="20"
                    stroke-dasharray="${tamanho} ${perimetro - tamanho}"
                    stroke-dashoffset="${-posicao}"
                    transform="rotate(-90 85 85)"/>
            `;

            posicao += tamanho;
        }

        const legenda = contagens.map(item => {
            const cor = CORES_CAUSA[item.nome];
            const percentual = Math.round((item.valor / total) * 100);

            return `
                <div class="linha-legenda">
                    <span>
                        <i class="quadrado" style="background:${cor}"></i>
                        ${Util.html(item.nome)}
                    </span>
                    <strong>${item.valor} (${percentual}%)</strong>
                </div>
            `;
        });

        area.innerHTML = `
            <div class="grafico-rosca">
                <svg viewBox="0 0 170 170" role="img"
                    aria-label="Distribuição das ocorrências por causa">
                    <circle cx="85" cy="85" r="${raio}"
                        fill="none" stroke="#f1f5f9" stroke-width="20"/>
                    ${circulos}
                    <text x="85" y="82" text-anchor="middle"
                        font-size="26" font-weight="700" fill="#172235">${total}</text>
                    <text x="85" y="101" text-anchor="middle"
                        font-size="11" fill="#64748b">Eventos</text>
                </svg>
                <div class="lista-legenda">${legenda.join('')}</div>
            </div>
        `;
    }

    static tendencia(data) {
        const area = document.getElementById('trendChart');
        const dias = [];

        for (let i = -6; i <= 0; i++) {
            dias.push(Util.mudarDia(data, i));
        }

        const dados = dias.map(dia => {
            const eventos = Banco.dados.events.filter(evento => evento.date === dia);

            return {
                dia,
                quantidade: eventos.length,
                tempo: Util.somarDuracoes(eventos)
            };
        });

        const maior = Math.max(3, ...dados.map(item => item.quantidade));
        const base = 160;
        const passo = 63;

        const colunas = dados.map((item, indice) => {
            const x = 28 + passo * indice;
            const altura = item.quantidade
                ? Math.max(8, item.quantidade / maior * 130)
                : 4;

            let cor = '#cbd5e1';
            if (item.dia === data) {
                cor = '#047857';
            } else if (item.quantidade > 0) {
                cor = '#34d399';
            }

            const dica = [
                Util.dataBR(item.dia),
                `Ocorrências: ${item.quantidade}`,
                `Duração: ${Util.horas(item.tempo)}`
            ].join('\n');
            const diaMes = `${item.dia.slice(8)}/${item.dia.slice(5, 7)}`;

            return `
                <g class="clicavel" data-day="${item.dia}" data-tip="${Util.html(dica)}">
                    <rect x="${x}" y="${base - altura}" width="32"
                        height="${altura}" rx="5" fill="${cor}"/>
                    <text x="${x + 16}" y="${base - altura - 7}"
                        text-anchor="middle" font-size="11" fill="#334155">${item.quantidade || ''}</text>
                    <text x="${x + 16}" y="185"
                        text-anchor="middle" font-size="11" fill="#64748b">${diaMes}</text>
                </g>
            `;
        });

        area.innerHTML = `
            <svg viewBox="0 0 490 193" role="img"
                aria-label="Ocorrências dos últimos sete dias">
                ${colunas.join('')}
            </svg>
        `;

        this.dicas(area);

        area.querySelectorAll('[data-day]').forEach(coluna => {
            coluna.onclick = () => {
                document.getElementById('chartTooltip').classList.add('escondido');
                App.mudarData(coluna.dataset.day);
            };
        });
    }
}


// Produção diária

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


// Ocorrências e histórico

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


// Controle do painel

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
