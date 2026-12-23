import { useEffect, useMemo, useState } from 'react';
import { Barcode, Download, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { Helmet } from 'react-helmet';
import toast from 'react-hot-toast';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { BarraDeFiltros } from '../components/BarraDeFiltros';
import { Carregando } from '../components/Carregando';
import { PatrimonioModal } from '../components/PatrimonioModal';
import { ExcluirPatrimonio } from '../components/patrimonios/ExcluirPatrimonio';
import { SeletorDaLista } from '../components/SeletorDaLista';
import { SeloDeStatus, STATUS } from '../components/SeloDeStatus';
import {
  Alert,
  Button,
  Card,
  Input,
  Pagination,
  SelectMenu,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '../components/ui';
import { usePatrimonios } from '../context/PatrimoniosContext';
import { useAuth } from '../hooks/useAuth';
import { codigoDoBem, mostrarIdDoBem } from '../lib/conferencia';
import { dataPura } from '../lib/datas';
import { baixarEtiqueta } from '../lib/etiqueta';
import {
  CAMPOS_DE_ORDEM,
  cuidaDeTodos,
  depreciacaoDe,
  emReais,
  escreverFiltros,
  filtrosPadrao,
  lerFiltros,
  ordenarBens,
  recortarBens,
  totalizar,
  type CampoDeOrdem,
  type FiltroEspecial,
  type FiltrosDeBens,
} from '../lib/patrimonios';
import type { Patrimonio } from '../types/patrimonios.types';

const POR_PAGINA = 10;

const OPCOES_DE_STATUS = [
  { value: 'todos', label: 'Todos os status' },
  ...Object.entries(STATUS.patrimonio).map(([value, { rotulo }]) => ({ value, label: rotulo })),
];

const PERSONALIZADOS: { value: FiltroEspecial; label: string }[] = [
  { value: 'nenhum', label: 'Nenhum' },
  { value: 'antigos', label: 'Bens acima de 5 anos' },
  { value: 'depreciados', label: 'Totalmente depreciados' },
  { value: 'em_alta', label: 'Com alto valor residual' },
];

// Dez colunas não cabem com o respiro do kit (`px-4`), e o `cn` dele não troca
// classe repetida: daí o `!`. Ações ficam presas à direita quando a tabela rola.
const FIXA = 'sticky right-0 bg-surface';

const COLUNAS: { rotulo: string; campo?: CampoDeOrdem; classe?: string }[] = [
  { rotulo: 'ID', campo: 'id' },
  { rotulo: 'Nome', campo: 'nome' },
  { rotulo: 'Categoria' },
  { rotulo: 'Responsável' },
  { rotulo: 'Setor' },
  { rotulo: 'Aquisição', campo: 'data_aquisicao' },
  { rotulo: 'Valor atual', campo: 'valor_atual', classe: 'text-right' },
  { rotulo: 'Depreciação', classe: 'text-right' },
  { rotulo: 'Status' },
  { rotulo: 'Ações', classe: `text-right ${FIXA}` },
];

/** `nome` ou `-nome` no endereço. Sem nada, pelo ID. */
function lerOrdem(texto: string | null): { campo: CampoDeOrdem; direcao: 'asc' | 'desc' } {
  const campo = CAMPOS_DE_ORDEM.find((c) => c === texto?.replace(/^-/, ''));
  if (!campo) return { campo: 'id', direcao: 'asc' };
  return { campo, direcao: texto?.startsWith('-') ? 'desc' : 'asc' };
}

export default function Patrimonios() {
  const {
    patrimonios,
    categorias,
    setores,
    usuarios,
    loading,
    atualizando,
    error,
    atualizar,
    refreshData,
  } = usePatrimonios();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [endereco, setEndereco] = useSearchParams();

  const [janela, setJanela] = useState<{ bem: Patrimonio | null } | null>(null);
  const [aExcluir, setAExcluir] = useState<Patrimonio | null>(null);

  // O dado é compartilhado: ao entrar, busca de novo por trás.
  useEffect(() => void atualizar(), [atualizar]);

  const role = user?.role ?? '';
  const veTodos = cuidaDeTodos(role);
  const podeCriar = ['Administrador', 'Gestor'].includes(role);
  const podeExcluir = role === 'Administrador';

  // Filtro, ordem e página moram no endereço: voltar do bem devolve a lista
  // como estava, e dá para mandar o link.
  const id = user?.id ?? 0;
  const pessoa = useMemo(
    () => ({ id, role, setorId: localStorage.getItem('setor_id') ?? '' }),
    [id, role],
  );
  const filtros = useMemo(() => lerFiltros(endereco, pessoa), [endereco, pessoa]);
  const { campo, direcao } = lerOrdem(endereco.get('ordem'));

  const visiveis = useMemo(
    () => ordenarBens(recortarBens(patrimonios, filtros), campo, direcao),
    [patrimonios, filtros, campo, direcao],
  );
  const totais = useMemo(() => totalizar(visiveis), [visiveis]);
  const nomes = useMemo(
    () => ({
      categoria: new Map(categorias.map((c) => [c.id, c.nome])),
      setor: new Map(setores.map((s) => [s.id, s.nome])),
      pessoa: new Map(usuarios.map((u) => [u.id, u.username])),
    }),
    [categorias, setores, usuarios],
  );
  const pessoas = useMemo(() => usuarios.map((u) => ({ id: u.id, nome: u.username })), [usuarios]);

  const paginas = Math.max(1, Math.ceil(visiveis.length / POR_PAGINA));
  const pedida = Math.trunc(Number(endereco.get('pagina'))) || 1;
  const pagina = Math.min(Math.max(1, pedida), paginas);
  const daPagina = visiveis.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);

  /** Mudar filtro ou ordem volta à primeira página. */
  const ir = (novos: FiltrosDeBens, ordem = endereco.get('ordem'), novaPagina = 1) => {
    const novo = escreverFiltros(novos, pessoa);
    if (ordem && ordem !== 'id') novo.set('ordem', ordem);
    if (novaPagina > 1) novo.set('pagina', String(novaPagina));
    setEndereco(novo, { replace: true });
  };
  const filtrar = (mudanca: Partial<FiltrosDeBens>) => ir({ ...filtros, ...mudanca });

  const padrao = filtrosPadrao(pessoa);
  const diferentes = (Object.keys(padrao) as (keyof FiltrosDeBens)[]).filter(
    (c) => filtros[c] !== padrao[c],
  );
  const ativosEmMais = diferentes.filter((c) =>
    ['responsavel', 'de', 'ate', 'especial'].includes(c),
  ).length;

  /** Filtro por ID: `'todos'` é o seletor vazio. */
  const porId = (nome: 'categoria' | 'setor' | 'responsavel') => ({
    valor: filtros[nome] === 'todos' ? undefined : Number(filtros[nome]),
    aoMudar: (escolhido?: number) => filtrar({ [nome]: escolhido ? String(escolhido) : 'todos' }),
  });

  const abrirBem = (bem: Patrimonio) =>
    navigate(`/patrimonios/${bem.id}`, { state: { lista: pathname + search } });

  function exportar() {
    const dados = visiveis.map((b) => ({
      ID: codigoDoBem(b.id),
      Nome: b.nome,
      'Número de Série': b.numero_serie || '-',
      Categoria: nomes.categoria.get(b.categoria_id ?? 0) || '-',
      Setor: nomes.setor.get(b.setor_id ?? 0) || '-',
      Responsável: nomes.pessoa.get(b.responsavel_id ?? 0) || '-',
      'Data Aquisição': b.data_aquisicao ? dataPura(b.data_aquisicao) : '-',
      'Valor Aquisição': emReais(b.valor_aquisicao),
      'Valor Atual': emReais(b.valor_atual),
      Depreciação: emReais(depreciacaoDe(b)),
      Status: STATUS.patrimonio[b.status ?? 'ativo'].rotulo,
    }));
    const pasta = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(pasta, XLSX.utils.json_to_sheet(dados), 'Patrimônios');
    XLSX.writeFile(pasta, `patrimonios_${new Date().toLocaleDateString('sv-SE')}.xlsx`);
  }

  return (
    <div className="space-y-4 pb-16">
      <Helmet>
        <title>Patrimônios | ControlHS</title>
      </Helmet>

      <BarraDeFiltros
        titulo="Patrimônios"
        descricao="Todos os bens da empresa, com valor, setor e responsável."
        busca={filtros.busca}
        aoBuscar={(busca) => filtrar({ busca })}
        rotuloDaBusca="Buscar por ID, nome, descrição ou série"
        podeLimpar={diferentes.length > 0}
        aoLimpar={() => ir(padrao)}
        ativosEmMais={ativosEmMais}
        filtros={
          <>
            <div>
              <SeletorDaLista
                rotulo="Categoria"
                variante="filter"
                vazio="Todas as categorias"
                itens={categorias}
                {...porId('categoria')}
              />
            </div>
            <div>
              <SeletorDaLista
                rotulo="Setor"
                variante="filter"
                vazio="Todos os setores"
                itens={setores}
                {...porId('setor')}
              />
            </div>
            <div>
              <SelectMenu
                aria-label="Status"
                options={OPCOES_DE_STATUS}
                value={filtros.status}
                onChange={(status) => filtrar({ status })}
              />
            </div>
          </>
        }
        maisFiltros={
          <>
            <SeletorDaLista
              rotulo="Responsável"
              vazio="Todos os responsáveis"
              itens={pessoas}
              desabilitado={!veTodos}
              {...porId('responsavel')}
            />
            <Input
              label="Adquirido de"
              type="date"
              className="max-sm:text-base"
              value={filtros.de}
              onChange={(e) => filtrar({ de: e.target.value })}
            />
            <Input
              label="Adquirido até"
              type="date"
              className="max-sm:text-base"
              value={filtros.ate}
              onChange={(e) => filtrar({ ate: e.target.value })}
            />
            <SelectMenu
              label="Personalizado"
              options={PERSONALIZADOS}
              value={filtros.especial}
              onChange={(v) => filtrar({ especial: v as FiltroEspecial })}
            />
          </>
        }
        acoes={
          <>
            <Button
              variant="ghost"
              disabled={loading || atualizando}
              icon={
                <RefreshCw
                  size={16}
                  aria-hidden="true"
                  className={loading || atualizando ? 'animate-spin' : ''}
                />
              }
              onClick={() => void refreshData()}
            >
              Atualizar
            </Button>
            <Button
              variant="secondary"
              disabled={visiveis.length === 0}
              icon={<Download size={16} aria-hidden="true" />}
              onClick={exportar}
            >
              Exportar
            </Button>
            {podeCriar && (
              <Button
                icon={<Plus size={16} aria-hidden="true" />}
                onClick={() => setJanela({ bem: null })}
              >
                Novo patrimônio
              </Button>
            )}
          </>
        }
      />

      {error ? (
        <Alert variant="danger">
          <p>{error}</p>
          <Button
            size="sm"
            variant="secondary"
            className="mt-3"
            onClick={() => void refreshData()}
          >
            Tentar novamente
          </Button>
        </Alert>
      ) : loading ? (
        <div className="py-16">
          <Carregando />
        </div>
      ) : (
        <>
          <dl
            aria-label="Totais"
            className="flex flex-wrap gap-x-8 gap-y-2 rounded-xl border border-borda bg-surface px-4 py-3 text-sm"
          >
            {[
              ['Bens', totais.total.toLocaleString('pt-BR')],
              ['Valor atual', emReais(totais.valor)],
              ['Depreciação', emReais(totais.depreciacao)],
            ].map(([rotulo, valor]) => (
              <div key={rotulo} className="flex gap-2">
                <dt className="text-conteudo-muted">{rotulo}</dt>
                <dd className="font-semibold tabular-nums text-conteudo-heading">{valor}</dd>
              </div>
            ))}
          </dl>

          {visiveis.length === 0 ? (
            <p className="rounded-xl border border-dashed border-borda-control p-10 text-center text-sm text-conteudo-muted">
              {diferentes.length > 0
                ? 'Nenhum patrimônio para mostrar com esses filtros.'
                : 'Nenhum patrimônio para mostrar.'}
            </p>
          ) : (
            <Card padding="none" className="overflow-hidden">
              <Table>
                <TableHead>
                  <tr>
                    {COLUNAS.map((c) => (
                      <TableHeaderCell
                        key={c.rotulo}
                        className={`!px-2 !tracking-normal ${c.classe ?? ''}`}
                        sortable={!!c.campo}
                        sorted={c.campo === campo ? direcao : null}
                        onSort={() =>
                          ir(filtros, c.campo === campo && direcao === 'asc' ? `-${campo}` : c.campo)
                        }
                      >
                        {c.rotulo}
                      </TableHeaderCell>
                    ))}
                  </tr>
                </TableHead>
                <TableBody>
                  {daPagina.map((bem) => (
                    // Sem `clickable`: o teclado entra pelo link do nome.
                    <TableRow
                      key={bem.id}
                      className="group cursor-pointer hover:bg-surface-elevated"
                      onClick={() => abrirBem(bem)}
                    >
                      <TableCell muted className="!px-2 tabular-nums">
                        {mostrarIdDoBem(bem.id)}
                      </TableCell>
                      <TableCell className="min-w-36 !px-2">
                        <Link
                          to={`/patrimonios/${bem.id}`}
                          state={{ lista: pathname + search }}
                          onClick={(e) => e.stopPropagation()}
                          className="break-words font-medium text-conteudo-heading hover:underline"
                        >
                          {bem.nome}
                        </Link>
                        {bem.numero_serie && (
                          <span className="block break-all text-xs text-conteudo-muted">
                            {bem.numero_serie}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="!px-2">
                        {nomes.categoria.get(bem.categoria_id ?? 0) ?? '—'}
                      </TableCell>
                      <TableCell className="!px-2">
                        {nomes.pessoa.get(bem.responsavel_id ?? 0) ?? '—'}
                      </TableCell>
                      <TableCell className="!px-2">
                        {nomes.setor.get(bem.setor_id ?? 0) ?? '—'}
                      </TableCell>
                      <TableCell className="whitespace-nowrap !px-2 tabular-nums">
                        {dataPura(bem.data_aquisicao)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap !px-2 text-right tabular-nums">
                        {emReais(bem.valor_atual)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap !px-2 text-right tabular-nums">
                        {emReais(depreciacaoDe(bem))}
                      </TableCell>
                      <TableCell className="!px-2">
                        <SeloDeStatus dominio="patrimonio" status={bem.status ?? 'ativo'} />
                      </TableCell>
                      <TableCell
                        className={`!px-2 ${FIXA} transition-colors group-hover:bg-surface-elevated`}
                        onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-end">
                          <Acao
                            rotulo={`Etiqueta de ${bem.nome}`}
                            icone={<Barcode size={16} aria-hidden="true" />}
                            aoClicar={() =>
                              baixarEtiqueta(bem).catch((err: Error) => toast.error(err.message))
                            }
                          />
                          {veTodos && (
                            <Acao
                              rotulo={`Editar ${bem.nome}`}
                              icone={<Pencil size={16} aria-hidden="true" />}
                              aoClicar={() => setJanela({ bem })}
                            />
                          )}
                          {podeExcluir && (
                            <Acao
                              rotulo={`Excluir ${bem.nome}`}
                              icone={
                                <Trash2
                                  size={16}
                                  aria-hidden="true"
                                  className="text-on-tint-danger"
                                />
                              }
                              aoClicar={() => setAExcluir(bem)}
                            />
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Pagination
                className="p-3"
                page={pagina}
                pageSize={POR_PAGINA}
                total={visiveis.length}
                itemLabel="bens"
                onPageChange={(nova) => ir(filtros, undefined, nova)}
              />
            </Card>
          )}
        </>
      )}

      <PatrimonioModal
        aberto={janela !== null}
        bem={janela?.bem ?? null}
        aoFechar={() => setJanela(null)}
        aoSalvar={() => setJanela(null)}
      />
      <ExcluirPatrimonio
        bem={aExcluir}
        aoFechar={() => setAExcluir(null)}
        aoExcluir={() => setAExcluir(null)}
      />
    </div>
  );
}

function Acao({
  rotulo,
  icone,
  aoClicar,
}: {
  rotulo: string;
  icone: React.ReactNode;
  aoClicar: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={rotulo}
      title={rotulo}
      onClick={aoClicar}
      className="flex h-9 w-9 items-center justify-center rounded-lg text-conteudo-muted transition-colors hover:bg-surface sm:h-8 sm:w-8 hover:text-conteudo-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action"
    >
      {icone}
    </button>
  );
}
