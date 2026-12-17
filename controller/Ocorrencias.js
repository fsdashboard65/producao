import { Banco } from '../model/database.js';
import { Util } from '../utils/Utils.js';
import { Avisos } from '../src/Avisos.js';
import { IndicadoresAfetados } from '../view/IndicadoresAfetados.js';

export class Ocorrencias {
    static montarRegistros() {
        const registro = {
            date: document.getElementById('eDate').value,
            shift: document.getElementById('eShift').value,
            cause: document.getElementById('eCause').value,
            start: document.getElementById('eStart').value,
            end: document.getElementById('eEnd').value,
            next: document.getElementById('eNext').value,
            owner: document.getElementById('eOwner').value.trim(),
            note: document.getElementById('eNote').value.trim(),
            created: new Date().toISOString()
        };

        return IndicadoresAfetados.selecionados().map(({ nome, impacto }) => ({
            ...registro,
            id: Util.novoId(),
            product: nome,
            impact: impacto
        }));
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
        } else if (minutos === 0) {
            texto.textContent = 'Os horários são iguais. Informe uma duração maior que zero.';
        } else {
            texto.textContent = 'O término é anterior ao início. Marque que terminou no dia seguinte.';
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

    static async salvar(eventoFormulario, aoSalvar) {
        eventoFormulario.preventDefault();

        const registros = this.montarRegistros();

        if (!registros.length) {
            Avisos.mostrar('Selecione pelo menos um indicador.', 'aviso');
            return;
        }

        const impactosValidos = registros.every(registro =>
            registro.impact !== '' &&
            Number.isFinite(Number(registro.impact)) &&
            Number(registro.impact) >= 0
        );

        if (!impactosValidos) {
            Avisos.mostrar('Informe um impacto válido para cada indicador selecionado.', 'aviso');
            return;
        }

        const erroValidacao = this.validarRegistro(registros[0]);

        if (erroValidacao) {
            Avisos.mostrar(erroValidacao, 'aviso');
            return;
        }

        const botao = document.getElementById('submitEventBtn');
        botao.disabled = true;

        try {
            const atualizacoes = Object.fromEntries(registros.map(registro => [
                `events/${Util.chave(registro.id)}`,
                registro
            ]));

            await Banco.salvarVarios(atualizacoes);

            document.getElementById('eventForm').reset();
            await aoSalvar(registros[0]);
            Avisos.mostrar('Ocorrência salva com sucesso.');
        } catch (erro) {
            Avisos.mostrar(erro.message || 'Falha ao registrar ocorrência.', 'erro');
        } finally {
            botao.disabled = false;
        }
    }

    static iniciar(obterDia, aoSalvar) {
        const formulario = document.getElementById('eventForm');

        formulario.onsubmit = evento => this.salvar(evento, aoSalvar);
        formulario.onreset = () => {
            setTimeout(() => {
                document.getElementById('eDate').value = obterDia();
                this.atualizarDuracao();
                IndicadoresAfetados.atualizar();
            }, 0);
        };

        ['eStart', 'eEnd', 'eNext'].forEach(id => {
            document.getElementById(id).oninput = () => this.atualizarDuracao();
        });
    }
}
