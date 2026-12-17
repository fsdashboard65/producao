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

Agrupa pela data, turno, causa, início e fim normalizados; os impactos são somados, indicadores e outras informações são reunidos. Contadores, duração, rosca, tendência e histórico usam ocorrências agrupadas, enquanto a exportação CSV mantém os registros individuais. O botão Excluir fica desabilitado para um grupo com vários IDs.

A soma de indicadores com unidades físicas diferentes não representa uma quantidade física única. Dois eventos independentes com os mesmos campos podem ser agrupados; um identificador comum de ocorrência seria uma melhoria futura. A configuração Firebase e os recursos externos originais foram preservados. Os testes usam dados simulados e não escrevem no banco real.

## Indicadores afetados — seleção múltipla

Na tela de registro de ocorrências, marque quantos indicadores precisar.
Cada indicador marcado exibe seu próprio campo de impacto, na unidade cadastrada.
Marcar **Selecionar todos** exibe todos os campos; desmarcar oculta e desabilita os campos.
Os valores são preservados se uma opção for desmarcada e remarcada antes de limpar o formulário,
mas apenas os indicadores selecionados são gravados. O botão Limpar reinicia toda a seleção.

A classe `view/IndicadoresAfetados.js` controla a seleção e os inputs.
O controlador `controller/Ocorrencias.js` gera um registro por indicador e
`Banco.salvarVarios()` faz uma atualização conjunta no Firebase. O formato original de
cada registro foi preservado e as regras do Firebase não foram alteradas.
