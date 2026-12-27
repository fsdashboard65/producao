# Controle Diário de Produção – FS SMT

Projeto em HTML, CSS e JavaScript (ES Modules e classes estáticas), com Firebase Realtime Database e Capacitor.

## Estrutura

- `src/app.js`: inicializa os módulos, conecta callbacks e coordena a atualização da tela.
- `controller/Navegacao.js`: páginas, seleção de datas e confirmação de descarte.
- `controller/Producao.js`: formulário, metas, validação e gravação da produção.
- `controller/Ocorrencias.js`: formulário e gravação de ocorrências.
- `controller/Historico.js`: filtros (radio buttons), tabela do histórico, Pareto e ações de exclusão/exportação.
- `service/Eventos.js`: agrupamento, soma de impactos, ordenação, filtros, distribuição e tendência. Não acessa o DOM nem o Firebase.
- `service/Tabelas.js`: gera HTML das tabelas e barras a partir dos dados recebidos. Recebe ocorrências já agrupadas.
- `service/Graficos.js`: renderiza gráficos e dicas. Recebe dados e callbacks.
- `service/Csv.js`: exporta os registros individuais filtrados, preservando cada indicador.
- `service/rolagem.js`: integração com Lenis.
- `view/Dashboard.js`: exibe indicadores, gráficos e tabelas do resumo.
- `view/Sidebar.js`: menu lateral.
- `view/StatusBanco.js`: exibe o estado da conexão.
- `src/Avisos.js`: toasts e confirmação.
- `model/database.js`: acesso, normalização e sincronização com Firebase.
- `utils/`: constantes e utilitários.

## Android (PowerShell)

O código-fonte web está na raiz. Não edite diretamente a pasta `www`, pois ela é gerada pelo comando de build.

Com Node.js, SDK Android e JDK compatíveis já instalados:

```powershell
npm ci
npm test
npm run build
npx cap sync android
cd android
.\gradlew.bat assembleDebug
```

APK: `android/app/build/outputs/apk/debug/app-debug.apk`.

O projeto Android original já está presente. Foram retirados os caches, dependências instaladas e APKs antigos; o Gradle e o npm recuperam as dependências necessárias. O arquivo de configuração do SDK local depende do computador. As versões de Capacitor do ZIP original foram preservadas; se houver erro de compatibilidade, alinhe CLI, Core e Android à mesma versão compatível antes de compilar.

## Agrupamento

Cada novo envio inclui um occurrenceId compartilhado pelos indicadores. O histórico usa created quando não há occurrenceId. Sem ambos, ainda agrupa por data, turno, causa, início, fim e término no dia seguinte. Não há migração automática. O histórico exibe os impactos na ordem dos indicadores com suas unidades. A exportação CSV mantém os registros individuais e a exclusão de grupos permanece desabilitada.

## Validação antes de publicar

Os testes usam dados simulados. Em ambiente de homologação, verifique se as regras permitem o campo occurrenceId em events e leitura e gravação por transação em production/{dia}. Simule dois operadores editando o mesmo dia. Se os dados mudarem, a gravação será recusada. Copie as edições antes de descartar e recarregar. As regras do Firebase não foram alteradas.

## Indicadores afetados — seleção múltipla

Na tela de registro de ocorrências, marque quantos indicadores precisar.
Cada indicador marcado exibe seu próprio campo de impacto, na unidade cadastrada.
Marcar **Selecionar todos** exibe todos os campos; desmarcar oculta e desabilita os campos.
Os valores são preservados se uma opção for desmarcada e remarcada antes de limpar o formulário,
mas apenas os indicadores selecionados são gravados. O botão Limpar reinicia toda a seleção.

A classe `view/IndicadoresAfetados.js` controla a seleção e os inputs.
O controlador `controller/Ocorrencias.js` gera um registro por indicador e
`Banco.salvarVarios()` faz uma atualização conjunta no Firebase. O impacto aceita vírgula ou ponto decimal. Use 1234 ou 1.234,00 para mil duzentos e trinta e quatro. Um ponto isolado é decimal.

## Firebase Authentication — somente login

O login está desativado. Para reativar, defina `LOGIN_ATIVO = true` em `utils/acesso.js` e execute `npm run build`. As regras do Firebase continuam valendo. O campo opcional `reason` fica no registro de cada indicador abaixo da meta, por dia.

Com o login ativo, a tela `login.html` autentica por e-mail e senha, usando o Firebase Authentication.
Não existe tela de autocadastro. As contas devem ser provisionadas pelo responsável no console.
O dashboard `index.html` verifica a sessão antes de iniciar `App` ou ler o banco.
O botão **Sair da conta** remove a sessão. A persistência é limitada à sessão do navegador/WebView.

### Configuração obrigatória

1. No Firebase Console, confira se Authentication > Método de login > E-mail/Senha está ativo.
2. Em Configurações do projeto > Geral > Seus aplicativos, selecione o aplicativo Web existente.
   Copie o objeto firebaseConfig para `utils/firebaseConfig.js` (apiKey, authDomain, projectId,
   databaseURL e outros campos do seu aplicativo).
   A apiKey não estava no ZIP de origem: o login só ficará operacional quando ela for preenchida.
   Não coloque credenciais privadas ou chaves de conta de serviço no frontend.
3. Em Authentication > Usuários, crie os usuários autorizados. Não crie uma tela de cadastro público.
4. Abra o projeto por um servidor HTTP local ou Capacitor, não por file://.

### Regras do Realtime Database (necessário para proteger os dados)

Esconder o dashboard no cliente não protege o Firebase. Uma conta autenticada, por si só,
não deve necessariamente ganhar acesso aos dados industriais. O arquivo
`firebase-rules.example.json` é um **exemplo a revisar** com uma lista de UIDs autorizados.
Ele não é aplicado automaticamente. Faça backup das regras atuais e incorpore o trecho
de autorização com cuidado, preservando validações e acessos existentes:

- Em Realtime Database > Dados, usando uma conta administrativa no console,
  crie `usuarios_autorizados/<UID>` com valor booleano true para cada usuário autorizado.
- Copie o UID na tela Authentication > Usuários.
- Garanta que nenhuma regra superior permita acesso público ao banco e que clientes
  não possam alterar a lista de UIDs autorizados. Teste as regras no emulador/simulador
  antes de publicar: uma alteração incorreta pode bloquear usuários legítimos.

### APK

```powershell
npm ci
npm test
npm run build
npx cap sync android
cd android
.\gradlew.bat assembleDebug
```

`www/` é gerado com o login incluído. A imagem industrial é ilustrativa e está armazenada localmente.

## Revisão 3

- A data do rascunho de redução é mantida ao consultar outro dia. Limpar usa o dia atual do painel.
- A categoria Outras inclui causas antigas ou ausentes nos gráficos e filtros. Os registros originais permanecem intactos.
- As últimas ocorrências usam o horário de cadastro quando disponível.
- Para usar o atalho de desktop, execute `npm ci` e depois `npm start` na raiz. A pasta node_modules do arquivo original não inclui o Electron. O executável precisa ser instalado antes do primeiro uso.
- A sincronização Android foi verificada com Capacitor. Para novos builds, atualize www e sincronize novamente conforme a seção Android.

## Revisão 4

A produção diária e as reduções usam a mesma conversão decimal. São aceitos 1200,50, 1200.50 e 1.200,50. Um ponto isolado é decimal. Para evitar ambiguidade, digite 1200 para mil e duzentos. Campos em branco não contam como zero. Impactos antigos inválidos aparecem como traço no histórico e não entram no contador de impactos informados. Não há migração de dados.
