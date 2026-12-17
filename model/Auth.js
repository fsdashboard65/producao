import { FIREBASE_CONFIG } from '../utils/firebaseConfig.js';

export class Auth {

    static instancia = null;

    static iniciar() {
        if (this.instancia) return this.instancia;

        if (!String(FIREBASE_CONFIG.apiKey ?? '').trim()) {
            const erro = new Error('Configure a apiKey do Firebase em utils/firebaseConfig.js.');
            erro.code = 'auth/configuracao-pendente';
            throw erro;
        }

        if (typeof firebase === 'undefined' || typeof firebase.auth !== 'function') {
            const erro = new Error('Não foi possível carregar o Firebase Authentication.');
            erro.code = 'auth/sdk-indisponivel';
            throw erro;
        }

        if (!firebase.apps.length) {
            firebase.initializeApp(FIREBASE_CONFIG);
        }

        this.instancia = firebase.auth();
        this.instancia.languageCode = 'pt-BR';

        return this.instancia;
    }

    static observar(aoAlterar, aoErro) {
        return this.iniciar().onAuthStateChanged(aoAlterar, aoErro);
    }

    static async entrar(email, senha) {
        const auth = this.iniciar();

        // Mantém o login nesta sessão do navegador/WebView, sem gravar senhas.
        await auth.setPersistence(firebase.auth.Auth.Persistence.SESSION);

        return auth.signInWithEmailAndPassword(email.trim(), senha);
    }

    static async sair() {
        return this.iniciar().signOut();
    }

    static mensagemErro(erro) {
        const mensagens = {
            'auth/configuracao-pendente': 'Configuração pendente. Preencha a apiKey em utils/firebaseConfig.js.',
            'auth/sdk-indisponivel': 'O serviço de autenticação não carregou. Verifique a conexão.',
            'auth/invalid-credential': 'E-mail ou senha incorretos.',
            'auth/invalid-login-credentials': 'E-mail ou senha incorretos.',
            'auth/wrong-password': 'E-mail ou senha incorretos.',
            'auth/user-not-found': 'E-mail ou senha incorretos.',
            'auth/invalid-email': 'Informe um endereço de e-mail válido.',
            'auth/user-disabled': 'Sua conta está desativada. Procure o responsável pelo sistema.',
            'auth/too-many-requests': 'Muitas tentativas. Aguarde e tente novamente.',
            'auth/network-request-failed': 'Sem conexão com o servidor. Tente novamente.',
            'auth/operation-not-allowed': 'O login por e-mail e senha não está habilitado no Firebase.',
            'auth/invalid-api-key': 'A chave de configuração do Firebase é inválida.',
            'auth/configuration-not-found': 'Verifique a configuração do aplicativo Firebase.',
            'auth/unsupported-persistence-type': 'Este ambiente não suporta a sessão de autenticação.',
            'auth/web-storage-unsupported': 'O navegador não permite armazenar a sessão.'
        };

        return Object.hasOwn(mensagens, erro?.code)
            ? mensagens[erro.code]
            : 'Não foi possível concluir a autenticação. Tente novamente.';
    }
}
