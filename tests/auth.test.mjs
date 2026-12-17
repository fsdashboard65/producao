import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Auth } from '../model/Auth.js';
import { Login } from '../controller/Login.js';
import { AcessoPainel } from '../controller/AcessoPainel.js';
import { FIREBASE_CONFIG } from '../utils/firebaseConfig.js';

const apiKeyOriginal = FIREBASE_CONFIG.apiKey;

function ambiente() {
    const elemento = (extras = {}) => ({
        disabled: false,
        value: '',
        textContent: '',
        hidden: true,
        handlers: {},
        addEventListener(nome, callback) { this.handlers[nome] = callback; },
        setAttribute(nome, valor) { this[nome] = valor; },
        ...extras
    });
    const classes = new Set(['auth-pendente']);
    const elementos = {
        formLogin: elemento(),
        email: elemento({ value: 'operador@example.com', disabled: true }),
        senha: elemento({ value: 'senha-ficticia-de-teste', type: 'password', disabled: true }),
        verSenha: elemento({ disabled: true }),
        entrar: elemento({ disabled: true }),
        estadoLogin: elemento(),
        avisoLogin: elemento(),
        sairConta: elemento(),
        contaEmail: elemento(),
        authGateText: elemento(),
        authGateLink: elemento()
    };

    let destino;
    let recarregou = false;
    let eventoSessao;
    let iniciouFirebase = 0;
    let persistencia;
    let tentativa;
    let saiu = false;
    let erroLogin = null;

    const auth = {
        currentUser: null,
        onAuthStateChanged(callback) {
            eventoSessao = callback;
            return () => {};
        },
        async setPersistence(valor) { persistencia = valor; },
        async signInWithEmailAndPassword(email, senha) {
            tentativa = { email, senha };
            if (erroLogin) throw erroLogin;
            this.currentUser = { uid: 'uid-ficticio', email };
            eventoSessao(this.currentUser);
            return { user: this.currentUser };
        },
        async signOut() {
            saiu = true;
            this.currentUser = null;
            eventoSessao(null);
        }
    };

    const sdkAuth = () => auth;
    sdkAuth.Auth = { Persistence: { SESSION: 'session' } };

    globalThis.firebase = {
        apps: [],
        initializeApp(config) {
            assert.equal(config.apiKey, 'chave-simulada');
            iniciouFirebase++;
            this.apps.push({});
        },
        auth: sdkAuth
    };
    globalThis.document = {
        getElementById(id) {
            assert.ok(elementos[id], `ID não encontrado: ${id}`);
            return elementos[id];
        },
        documentElement: {
            classList: {
                add: nome => classes.add(nome),
                remove: nome => classes.delete(nome)
            }
        }
    };
    globalThis.window = {
        location: {
            replace: valor => { destino = valor; },
            reload: () => { recarregou = true; }
        },
        addEventListener() {}
    };

    FIREBASE_CONFIG.apiKey = 'chave-simulada';
    Auth.instancia = null;
    Login.pronto = false;
    AcessoPainel.inicializado = false;
    AcessoPainel.uid = null;

    return {
        elementos, classes, auth,
        sessão(usuario) { auth.currentUser = usuario; eventoSessao(usuario); },
        erro(erro) { erroLogin = erro; },
        estado() { return { destino, recarregou, iniciouFirebase, persistencia, tentativa, saiu }; },
        fechar() {
            delete globalThis.document;
            delete globalThis.window;
            delete globalThis.firebase;
            Auth.instancia = null;
            FIREBASE_CONFIG.apiKey = apiKeyOriginal;
        }
    };
}

test('configuração pendente mantém o login bloqueado', () => {
    const a = ambiente();
    try {
        FIREBASE_CONFIG.apiKey = '';
        Login.iniciar();
        assert.equal(a.elementos.entrar.disabled, true);
        assert.match(a.elementos.avisoLogin.textContent, /apiKey/);
        assert.equal(a.estado().iniciouFirebase, 0);
    } finally { a.fechar(); }
});

test('login verifica sessão, mostra senha e usa Authentication', async () => {
    const a = ambiente();
    try {
        Login.iniciar();
        assert.equal(a.elementos.entrar.disabled, true);
        a.sessão(null);
        assert.equal(a.elementos.entrar.disabled, false);

        a.elementos.verSenha.handlers.click();
        assert.equal(a.elementos.senha.type, 'text');
        a.elementos.verSenha.handlers.click();
        assert.equal(a.elementos.senha.type, 'password');

        await Login.entrar({ preventDefault() {} });
        assert.equal(a.estado().iniciouFirebase, 1);
        assert.equal(a.estado().persistencia, 'session');
        assert.equal(a.estado().tentativa.email, 'operador@example.com');
        assert.equal(a.estado().destino, './index.html');
    } finally { a.fechar(); }
});

test('credenciais incorretas não liberam o acesso', async () => {
    const a = ambiente();
    try {
        Login.iniciar();
        a.sessão(null);
        a.erro({ code: 'auth/invalid-credential' });
        await Login.entrar({ preventDefault() {} });

        assert.equal(a.estado().destino, undefined);
        assert.equal(a.elementos.avisoLogin.hidden, false);
        assert.equal(a.elementos.avisoLogin.textContent, 'E-mail ou senha incorretos.');
        assert.equal(a.elementos.entrar.disabled, false);
    } finally { a.fechar(); }
});

test('dashboard não inicia antes da autenticação', () => {
    const a = ambiente();
    try {
        let iniciou = 0;
        AcessoPainel.iniciar(() => iniciou++);
        assert.equal(iniciou, 0);
        assert.ok(a.classes.has('auth-pendente'));

        a.sessão(null);
        assert.equal(iniciou, 0);
        assert.equal(a.estado().destino, './login.html');
        assert.ok(a.classes.has('auth-pendente'));
    } finally { a.fechar(); }
});

test('sessão válida inicia o dashboard uma vez e sair redireciona ao login', async () => {
    const a = ambiente();
    try {
        let iniciou = 0;
        AcessoPainel.iniciar(() => iniciou++);

        const usuario = { uid: 'uid-ficticio', email: 'operador@example.com' };
        a.sessão(usuario);
        a.sessão(usuario);

        assert.equal(iniciou, 1);
        assert.ok(!a.classes.has('auth-pendente'));
        assert.equal(a.elementos.contaEmail.textContent, 'operador@example.com');

        await AcessoPainel.sair();
        assert.equal(a.estado().saiu, true);
        assert.equal(a.estado().destino, './login.html');
        assert.ok(a.classes.has('auth-pendente'));
    } finally { a.fechar(); }
});

test('uma sessão existente não pede senha novamente', () => {
    const a = ambiente();
    try {
        Login.iniciar();
        a.sessão({ uid: 'uid-ficticio', email: 'operador@example.com' });
        assert.equal(a.estado().destino, './index.html');
        assert.equal(a.estado().tentativa, undefined);
    } finally { a.fechar(); }
});
