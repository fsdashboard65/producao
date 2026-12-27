export const INDICADORES = [
    { nome: 'Moagem', curto: 'Moagem', meta: 7784, unidade: 't' },
    { nome: 'Etanol Anidro Total', curto: 'Etanol', meta: 2250, unidade: 'm³' },
    { nome: 'Óleo de Milho', curto: 'Óleo', meta: 155.7, unidade: 't' },
    { nome: 'WDG', curto: 'WDG', meta: 1507, unidade: 't' },
    { nome: 'Ouro', curto: 'Ouro', meta: 625, unidade: 't' },
    { nome: 'Essencial', curto: 'Essencial', meta: 775, unidade: 't' },
    { nome: 'Peletizado', curto: 'Pelet.', meta: 18, unidade: 't' }
];


export 
const CORES_CAUSA = {
    'Elétrica': '#f59e0b',
    'Mecânica': '#0284c7',
    'Operacional': '#7c3aed',
    'Falta de vapor': '#e11d48',
    'Outras': '#64748b'
};



export const PAGINAS = {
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
        titulo: 'Metas diárias',
        subtitulo: 'Metas diárias e estado da conexão'
    }
};

