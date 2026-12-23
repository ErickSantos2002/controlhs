/**
 * Dados inventados para `npm run dev:simulado`. Nenhum nome, bem ou setor é
 * real. O formato segue `backend/app/schemas/` (inclusive o ID do patrimônio,
 * que a API devolve como texto de quatro dígitos).
 */

const dia = (n: number) => new Date(Date.UTC(2026, 0, 1 + n, 12)).toISOString();
const carimbo = (n: number) => ({ criado_em: dia(n), atualizado_em: dia(n) });

export const setores = ['Administrativo', 'Laboratório', 'Comercial', 'Oficina'].map(
  (nome, i) => ({ id: i + 1, nome, descricao: `Setor ${nome}` as string | null, ...carimbo(i) }),
);

export const categorias = ['Informática', 'Móveis', 'Instrumentos', 'Veículos'].map(
  (nome, i) => ({ id: i + 1, nome, descricao: null as string | null, ...carimbo(i) }),
);

export const usuarios = [
  ['admin', 'Administrador'],
  ['gerente', 'Gerente'],
  ['gestor', 'Gestor'],
  ['usuario', 'Usuário'],
].map(([username, perfil], i) => ({
  id: i + 1,
  username,
  created_at: dia(i),
  role: { id: i + 1, name: perfil },
  setor_id: (i + 1) as number | null,
}));

/** E-mail por usuário: numa rota só do administrador, fora da listagem. */
export const emails = new Map([[1, 'admin@exemplo.com']]);

const MODELOS = [
  'Notebook 14 polegadas',
  'Mesa de trabalho em L',
  'Detector multigás portátil',
  'Furgão de atendimento',
  'Monitor 24 polegadas com ajuste de altura e entrada USB-C',
];

const STATUS = ['ativo', 'ativo', 'ativo', 'manutencao', 'baixado'];

export const patrimonios = Array.from({ length: 40 }, (_, i) => {
  const valor = 900 + i * 437.5;
  return {
    id: String(i + 1).padStart(4, '0'),
    nome: `${MODELOS[i % 5]} ${i + 1}`,
    descricao: i % 3 ? null : 'Item de exemplo',
    numero_serie: i % 4 ? `SN-${1000 + i}` : null,
    categoria_id: (i % 4) + 1,
    setor_id: (i % 4) + 1,
    responsavel_id: (i % 4) + 1,
    data_aquisicao: `${2018 + (i % 9)}-0${(i % 9) + 1}-15`,
    valor_aquisicao: valor,
    valor_atual: i % 7 ? Math.round(valor * 60) / 100 : 0,
    status: STATUS[i % 5],
    ...carimbo(i),
  };
});

// Uma de cada situação, em rodízio: pendente, aprovada, concluída, rejeitada.
export const transferencias = Array.from({ length: 12 }, (_, i) => {
  const fase = i % 4;
  const aprovada = fase === 1 || fase === 2;
  return {
    id: i + 1,
    patrimonio_id: i + 1,
    setor_origem_id: (i % 4) + 1,
    setor_destino_id: ((i + 1) % 4) + 1,
    responsavel_origem_id: (i % 4) + 1,
    responsavel_destino_id: ((i + 1) % 4) + 1,
    motivo: 'Mudança de local de uso',
    solicitante_id: (i % 4) + 1,
    efetivada: fase === 2,
    motivo_rejeicao: fase === 3 ? 'O bem continua em uso no setor atual' : null,
    observacoes: null,
    aprovado_por: aprovada ? 1 : null,
    data_aprovacao: aprovada ? dia(60 + i) : null,
    data_efetivacao: fase === 2 ? dia(62 + i) : null,
    data_transferencia: dia(58 + i),
    ...carimbo(58 + i),
  };
});

export const baixas = Array.from({ length: 6 }, (_, i) => {
  const fase = i % 3;
  return {
    id: i + 1,
    patrimonio_id: 20 + i,
    tipo: ['descarte', 'perda', 'venda', 'doacao'][i % 4],
    motivo: 'Equipamento sem conserto',
    data_baixa: dia(80 + i),
    aprovado_por: fase === 1 ? 1 : null,
    data_aprovacao: fase === 1 ? dia(82 + i) : null,
    observacoes: null,
    rejeitado_por: fase === 2 ? 1 : null,
    data_rejeicao: fase === 2 ? dia(82 + i) : null,
    motivo_rejeicao: fase === 2 ? 'Ainda há peça de reposição' : null,
    ...carimbo(80 + i),
  };
});

export const inventarios = ['em_andamento', 'concluido', 'cancelado'].map(
  (status, i) => ({
    id: i + 1,
    titulo: `Inventário ${setores[i].nome}`,
    descricao: null as string | null,
    tipo: 'por_setor',
    filtro_setor_id: (i + 1) as number | null,
    filtro_categoria_id: null as number | null,
    status,
    responsavel_id: 2,
    data_inicio: dia(100 + i),
    data_fim: status === 'em_andamento' ? null : dia(105 + i),
    ...carimbo(100 + i),
  }),
);

const SITUACOES = ['pendente', 'encontrado', 'nao_encontrado', 'divergencia', 'conferido'];

export const itensDeInventario = inventarios.flatMap((inv) =>
  patrimonios
    .filter((p) => p.setor_id === inv.filtro_setor_id)
    .map((p, i) => ({
      id: inv.id * 100 + i,
      inventario_id: inv.id,
      patrimonio_id: Number(p.id),
      situacao: SITUACOES[i % 5],
      observacoes: SITUACOES[i % 5] === 'divergencia' ? 'Está em outra sala' : null,
      conferido_por: i % 5 ? 2 : null,
      data_conferencia: i % 5 ? dia(101) : null,
      ...carimbo(100),
      patrimonio: {
        id: Number(p.id),
        nome: p.nome,
        numero_serie: p.numero_serie,
        descricao: p.descricao,
      },
    })),
);

interface AnexoSimulado {
  id: number;
  patrimonio_id: number | null;
  baixa_id: number | null;
  tipo: string;
  caminho_arquivo: string;
  descricao: string | null;
  enviado_por: number;
}

export const anexos: AnexoSimulado[] = [1, 2, 3].map((id) => ({
  id,
  patrimonio_id: id,
  baixa_id: null,
  tipo: 'nota_fiscal',
  caminho_arquivo: `uploads/anexos/exemplo-${id}.pdf`,
  descricao: 'Nota fiscal de exemplo',
  enviado_por: 1,
  ...carimbo(id),
}));

export const logs = Array.from({ length: 30 }, (_, i) => ({
  id: i + 1,
  ...[
    { acao: 'Criação de Patrimônio', entidade: 'patrimonios' },
    { acao: 'Aprovação de Baixa', entidade: 'baixas' },
    { acao: 'alteracao_de_email', entidade: 'users' },
    { acao: 'Conferência de Item de Inventário', entidade: 'itens_inventario' },
  ][i % 4],
  entidade_id: i + 1,
  usuario_id: (i % 4) + 1,
  usuario: usuarios[i % 4].username,
  detalhes: i % 7 ? { exemplo: true, observacoes: 'Texto de exemplo' } : null,
  criado_em: dia(i),
}));
