import { Banco } from '../model/database.js';
import { Util } from '../utils/Utils.js';
import { Avisos } from '../src/Avisos.js';
import { IndicadoresAfetados } from '../view/IndicadoresAfetados.js';

export class Ocorrencias {
    static montarRegistros() {
        const registro = {
            occurrenceId: Util.novoId(),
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
            impact: Util.normalizarDecimal(impacto)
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
        if (!registro.owner) return 'Informe o responsável pela ocorrência.';
        if (!registro.start || !registro.end) return 'Informe o início e o término da ocorrência.';
        if (!registro.note) return 'Informe uma descrição da ocorrência.';

        if (registro.next !== 'yes' && Util.minutos(registro.end) < Util.minutos(registro.start)) {
            return 'Confira se o evento terminou no dia seguinte.';
        }

        return Util.duracao(registro) > 0 ? '' : 'Informe uma duração maior que zero.';
    }

    static async salvar(eventoFormulario, aoSalvar) {
        eventoFormulario.preventDefault();

        const botao = document.getElementById('submitEventBtn');
        if (botao.disabled) return;
        const registros = this.montarRegistros();

        if (!registros.length) {
            Avisos.mostrar('Selecione pelo menos um indicador.', 'aviso');
            return;
        }

        const invalido = registros.find(registro => registro.impact === null);
        if (invalido) {
            Avisos.mostrar(
                `Impacto inválido para ${invalido.product}. Informe zero ou um valor positivo, como 10,50.`,
                'aviso'
            );
            const campo = IndicadoresAfetados.campos().find(item => item.value === invalido.product);
            if (campo) document.getElementById(`impacto_${campo.dataset.indicador}`)?.focus?.();
            return;
        }

        const erroValidacao = this.validarRegistro(registros[0]);

        if (erroValidacao) {
            Avisos.mostrar(erroValidacao, 'aviso');
            return;
        }

        const formulario = document.getElementById('eventForm');
        formulario.inert = true;
        botao.disabled = true;
        let gravada = false;

        try {
            const atualizacoes = Object.fromEntries(registros.map(registro => [
                `events/${Util.chave(registro.id)}`,
                registro
            ]));

            await Banco.salvarVarios(atualizacoes);
            gravada = true;

            formulario.reset();
            await aoSalvar(registros[0]);
            Avisos.mostrar('Ocorrência salva com sucesso.');
        } catch (erro) {
            if (gravada) {
                Avisos.mostrar('Ocorrência salva. Recarregue o painel para visualizar. Não envie novamente.', 'aviso');
            } else {
                Avisos.mostrar(erro.message || 'Falha ao registrar ocorrência.', 'erro');
            }
        } finally {
            formulario.inert = false;
            botao.disabled = false;
        }
    }

    static iniciar(obterDia, aoSalvar) {
        const formulario = document.getElementById('eventForm');

        formulario.oninput = formulario.onchange = () => { formulario.dataset.rascunho = 'sim'; };
        formulario.onsubmit = evento => this.salvar(evento, aoSalvar);
        formulario.onreset = () => {
            delete formulario.dataset.rascunho;
            setTimeout(() => {
                if (formulario.dataset.rascunho) return;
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
