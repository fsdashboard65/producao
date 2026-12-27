import { Util } from '../utils/Utils.js';
import { INDICADORES } from '../utils/indicadores.js';

export class IndicadoresAfetados {
    static iniciar() {
        const area = document.getElementById('eProduct');
        const todos = document.getElementById('eProductTodos');

        area.innerHTML = INDICADORES.map((indicador, indice) => `
            <div class="selecao-item">
                <label class="selecao-check">
                    <input type="checkbox" name="eProduct" data-indicador="${indice}"
                        value="${Util.html(indicador.nome)}">
                    <span>${Util.html(indicador.nome)}</span>
                </label>

                <label class="selecao-impacto" id="impactoArea_${indice}" hidden>
                    Impacto estimado (${Util.html(indicador.unidade)}) *
                    <input type="text" id="impacto_${indice}" inputmode="decimal"
                        placeholder="Ex.: 120,50" disabled>
                </label>
            </div>
        `).join('');

        area.addEventListener('change', evento => {
            if (evento.target.matches('[name="eProduct"]')) {
                this.atualizar();
            }
        });

        todos.addEventListener('change', () => {
            this.campos().forEach(campo => {
                campo.checked = todos.checked;
            });

            this.atualizar();
        });

        this.atualizar();
    }

    static campos() {
        return [...document.querySelectorAll('#eProduct [name="eProduct"]')];
    }

    static atualizar() {
        const campos = this.campos();
        const marcados = campos.filter(campo => campo.checked);
        const todos = document.getElementById('eProductTodos');

        todos.checked = campos.length > 0 && marcados.length === campos.length;
        todos.indeterminate = marcados.length > 0 && marcados.length < campos.length;

        document.getElementById('eProductContador').textContent =
            `${marcados.length} de ${campos.length} selecionado(s)`;

        for (const campo of campos) {
            const indice = campo.dataset.indicador;
            const impacto = document.getElementById(`impacto_${indice}`);
            const area = document.getElementById(`impactoArea_${indice}`);

            area.hidden = !campo.checked;
            impacto.disabled = !campo.checked;
            impacto.required = campo.checked;
            campo.closest('.selecao-item').classList.toggle('selecionado', campo.checked);
        }
    }

    static selecionados() {
        return this.campos()
            .filter(campo => campo.checked)
            .map(campo => ({
                nome: campo.value,
                impacto: document.getElementById(`impacto_${campo.dataset.indicador}`).value
            }));
    }
}
