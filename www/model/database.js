import { Util } from '../utils/Utils.js';
import { FIREBASE_CONFIG } from '../utils/firebaseConfig.js';
function database() {
    return {
        FIREBASE_CONFIG,

        DB_ROOT: "fs_smt_v1"
    };
}

export class Banco {
    static configuracao = database();

    static dados = {
        events: [],
        production: {}
    };

    static db = null;
    static conectado = false;

    static normalizar(valor) {
        let eventos = [];
        let producao = {};

        if (valor?.events && typeof valor.events === 'object') {
            eventos = Object.entries(valor.events)
                .filter(([, evento]) => evento && typeof evento === 'object')
                .map(([id, evento]) => ({
                    ...evento,
                    id: Util.chave(id)
                }));
        }

        if (valor?.production && typeof valor.production === 'object') {
            producao = valor.production;
        }

        return {
            events: eventos,
            production: producao
        };
    }

    static status(tipo, titulo, detalhe) {
        this.aoStatus?.(tipo, titulo, detalhe);
    }

    static iniciar(aoAtualizar, aoStatus) {
        this.aoAtualizar = aoAtualizar;
        this.aoStatus = aoStatus;

        if (this.db) return;
        if (typeof firebase === 'undefined' || !firebase.database) {
            this.status(
                'erro',
                'Offline',
                'SDK do Firebase indisponível.'
            );
            return;
        }

        try {
            if (!firebase.apps.length) {
                firebase.initializeApp(this.configuracao.FIREBASE_CONFIG);
            }

            this.db = firebase.database();

            this.escutarConexao();
            this.escutarDados();

        } catch (erro) {
            console.error(erro);
            this.status('erro', 'Erro Firebase', erro.message);
        }
    }

    static escutarConexao() {
        this.db.ref('.info/connected').on('value', resposta => {
            this.conectado = Boolean(resposta.val());

            if (this.conectado) this.status('conectado', 'Conectado', 'Firebase conectado.');
            else this.status('desconectado', 'Offline', 'Sem conexão com o Firebase.');
        });
    }

    static escutarDados() {
        const caminho = this.configuracao.DB_ROOT;

        this.db.ref(caminho).on('value', resposta => {
            this.dados = this.normalizar(resposta.val());

            if (this.aoAtualizar) {
                this.aoAtualizar(true);
            }

        }, erro => {
            this.status('erro', 'Sem permissão', erro.message);
            console.error('Erro Firebase:', erro);
        });
    }

    static mudouProducao(base, atual, nomes) {
        return nomes.some(nome => ['target', 'actual', 'reason'].some(
            k => base?.[nome]?.[k] !== atual?.[nome]?.[k]
        ));
    }

    static async salvarProducao(dia, base, resultado) {
        if (!this.db || !this.conectado) throw new Error('Firebase desconectado.');
        const ref = this.db.ref(`${this.configuracao.DB_ROOT}/production/${Util.chave(dia)}`);
        const { committed } = await ref.transaction(atual => {
            // Repete a comparação se o Firebase tentar novamente com dados mais recentes.
            if (this.mudouProducao(base, atual, Object.keys(resultado))) return undefined;
            const proximo = { ...atual };
            for (const [nome, valores] of Object.entries(resultado)) {
                const remoto = atual?.[nome] || {};
                const registro = { ...remoto, ...valores };
                if (!valores.reason) delete registro.reason;
                proximo[nome] = registro;
            }
            return proximo;
        }, undefined, false);
        if (!committed) {
            throw new Error('A produção deste dia mudou. Suas edições não foram salvas. Confira os dados antes de recarregar.');
        }
    }

    // Grava os indicadores afetados em uma única atualização.
    static async salvarVarios(atualizacoes) {
        if (!this.db || !this.conectado) {
            throw new Error('Firebase desconectado.');
        }

        await this.db.ref(this.configuracao.DB_ROOT).update(atualizacoes);
    }

    static async excluir(caminho) {
        if (!this.db || !this.conectado) {
            throw new Error('Firebase desconectado.');
        }

        const referencia = `${this.configuracao.DB_ROOT}/${caminho}`;

        await this.db.ref(referencia).remove();
    }
}
