import { Util } from '../utils/Utils.js';
function database() {
    return {
        FIREBASE_CONFIG: {
            databaseURL: "https://fs-so-ae467-default-rtdb.firebaseio.com",
            projectId: "fs-so-ae467"
        },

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
                    id: Util.chave(evento.id || id)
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
        const indicador = document.getElementById('syncBadge');
        const texto = document.getElementById('syncText');
        const informacao = document.getElementById('dbStatusBox');

        let classe = 'aviso';

        if (tipo === 'conectado') {
            classe = 'sucesso';
        }

        if (tipo === 'erro') {
            classe = 'erro';
        }

        if (indicador) {
            indicador.className = `status-banco ${tipo}`;
        }

        if (texto) {
            texto.textContent = titulo;
        }

        if (informacao) {
            informacao.textContent = detalhe;
            informacao.className = `informacao ${classe}`;
        }
    }

    static iniciar() {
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

            if (this.conectado) {
                this.status(
                    'conectado',
                    'Conectado',
                    'Conectado ao Firebase em tempo real.'
                );
                return;
            }

            this.status(
                'desconectado',
                'Reconectando',
                'Sem conexão com o Firebase.'
            );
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

    static async salvar(caminho, valor) {
        if (!this.db || !this.conectado) {
            throw new Error('Firebase desconectado.');
        }

        const referencia = `${this.configuracao.DB_ROOT}/${caminho}`;

        await this.db.ref(referencia).set(valor);
    }

    static async excluir(caminho) {
        if (!this.db || !this.conectado) {
            throw new Error('Firebase desconectado.');
        }

        const referencia = `${this.configuracao.DB_ROOT}/${caminho}`;

        await this.db.ref(referencia).remove();
    }
}

Banco.iniciar();
