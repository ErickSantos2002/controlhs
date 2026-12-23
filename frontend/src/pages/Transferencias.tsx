import { useEffect, useMemo, useState } from 'react';
import { ArrowRightLeft, Check, Download, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { Helmet } from 'react-helmet';
import toast from 'react-hot-toast';
import { BarraDeFiltros } from '../components/BarraDeFiltros';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DecisaoModal, type Decisao } from '../components/DecisaoModal';
import { AcaoDaLinha, EstadoDaLista, FIXA, Numeros } from '../components/PecasDaLista';
import { SeletorDaLista } from '../components/SeletorDaLista';
import { SeloDeStatus, STATUS } from '../components/SeloDeStatus';
import TransferenciaDetalhes from '../components/TransferenciaDetalhes';
import TransferenciaModal from '../components/TransferenciaModal';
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
import { useTransferencias } from '../context/TransferenciasContext';
import { useAuth } from '../hooks/useAuth';
import { useListaNoEndereco } from '../hooks/useListaNoEndereco';
import { useNomes } from '../hooks/useNomes';
import { mensagemDeErro } from '../lib/erros';
import { baixarExcel } from '../lib/excel';
import type { Ordem } from '../lib/filtros';
import { bensParaEscolher, cuidaDeTodos, travadosPara } from '../lib/patrimonios';
import {
  CAMPOS_T,
  contarTransferencias,
  deParaTexto,
  filtrosPadraoT,
  linhasDoExcelT,
  ordenarTransferencias,
  recortarTransferencias,
  VALIDOS_T,
  type CampoT,
} from '../lib/transferencias';
import { calcularStatusTransferencia, type Transferencia } from '../types/transferencias.types';

const POR_PAGINA = 10;
const ORDEM_PADRAO: Ordem<CampoT> = { campo: 'id', direcao: 'desc' };

const OPCOES_DE_STATUS = [
  { value: 'todos', label: 'Todos os status' },
  ...Object.entries(STATUS.transferencia).map(([value, { rotulo }]) => ({ value, label: rotulo })),
];

const COLUNAS: { rotulo: string; campo?: CampoT; classe?: string }[] = [
  { rotulo: 'ID', campo: 'id' },
  { rotulo: 'Patrimônio', campo: 'patrimonio' },
  { rotulo: 'Setor' },
  { rotulo: 'Responsável' },
  { rotulo: 'Data', campo: 'data' },
  { rotulo: 'Status', campo: 'status' },
  { rotulo: 'Aprovador' },
  { rotulo: 'Ações', classe: `text-right ${FIXA}` },
];

/** Uma janela por vez: as do kit fecham todas juntas com Esc. */
type Janela =
  | { tipo: 'criar' }
  | { tipo: 'detalhes' | 'efetivar' | 'excluir'; dado: Transferencia }
  | { tipo: 'decidir'; dado: Transferencia; decisao: Decisao };

export default function Transferencias() {
  const {
    transferencias,
    loading,
    atualizando,
    error,
    atualizar,
    refreshData,
    podeAprovar,
    podeEfetivar,
  } = useTransferencias();
  const { patrimonios, setores, usuarios } = usePatrimonios();
  const { user } = useAuth();
  const nomes = useNomes();
  const [janela, setJanela] = useState<Janela | null>(null);
  const fechar = () => setJanela(null);

  // O dado é compartilhado: ao entrar, busca de novo por trás.
  useEffect(() => void atualizar(), [atualizar]);

  const role = user?.role ?? '';
  const id = user?.id ?? 0;
  const podeExcluir = role === 'Administrador';
  const padrao = useMemo(
    () => filtrosPadraoT({ id, role, setorId: localStorage.getItem('setor_id') ?? '' }),
    [id, role],
  );
  const travados = useMemo(() => travadosPara(role), [role]);
  const { filtros, ordem, pedida, diferentes, filtrar, ordenarPor, irPara, limpar } =
    useListaNoEndereco({
      padrao,
      validos: VALIDOS_T,
      travados,
      campos: CAMPOS_T,
      ordemPadrao: ORDEM_PADRAO,
    });

  const visiveis = useMemo(
    () =>
      ordenarTransferencias(recortarTransferencias(transferencias, filtros, nomes), ordem, nomes),
    [transferencias, filtros, ordem, nomes],
  );
  // De todas, com ou sem filtro: é o que espera decisão na empresa.
  const numeros = useMemo(() => contarTransferencias(transferencias), [transferencias]);
  const pessoas = useMemo(() => usuarios.map((u) => ({ id: u.id, nome: u.username })), [usuarios]);
  const bens = useMemo(() => bensParaEscolher(patrimonios, true), [patrimonios]);

  const paginas = Math.max(1, Math.ceil(visiveis.length / POR_PAGINA));
  const pagina = Math.min(Math.max(1, pedida), paginas);
  const daPagina = visiveis.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);

  /** Filtro por ID: `'todos'` é o seletor vazio. */
  const porId = (nome: 'setor' | 'responsavel' | 'patrimonio') => ({
    valor: filtros[nome] === 'todos' ? undefined : Number(filtros[nome]),
    aoMudar: (escolhido?: number) => filtrar({ [nome]: escolhido ? String(escolhido) : 'todos' }),
  });

  return (
    <div className="space-y-4 pb-16">
      <Helmet>
        <title>Transferências | ControlHS</title>
      </Helmet>

      <BarraDeFiltros
        titulo="Transferências"
        descricao="Pedidos de mudança de setor ou de responsável de um bem."
        busca={filtros.busca}
        aoBuscar={(busca) => filtrar({ busca })}
        rotuloDaBusca="Buscar por bem, setor ou motivo"
        podeLimpar={diferentes.length > 0}
        aoLimpar={limpar}
        ativosEmMais={
          diferentes.filter((c) => ['responsavel', 'patrimonio', 'de', 'ate'].includes(c)).length
        }
        filtros={
          <>
            <div>
              <SelectMenu
                aria-label="Status"
                options={OPCOES_DE_STATUS}
                value={filtros.status}
                onChange={(status) => filtrar({ status })}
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
          </>
        }
        maisFiltros={
          <>
            <SeletorDaLista
              rotulo="Responsável"
              vazio="Todos os responsáveis"
              itens={pessoas}
              desabilitado={!cuidaDeTodos(role)}
              {...porId('responsavel')}
            />
            <SeletorDaLista
              rotulo="Patrimônio"
              vazio="Todos os patrimônios"
              itens={bens}
              {...porId('patrimonio')}
            />
            <Input
              label="Pedida de"
              type="date"
              className="max-sm:text-base"
              value={filtros.de}
              onChange={(e) => filtrar({ de: e.target.value })}
            />
            <Input
              label="Pedida até"
              type="date"
              className="max-sm:text-base"
              value={filtros.ate}
              onChange={(e) => filtrar({ ate: e.target.value })}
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
              onClick={() =>
                baixarExcel(linhasDoExcelT(visiveis, nomes), 'Transferencias', 'transferencias')
              }
            >
              Exportar
            </Button>
            <Button
              icon={<Plus size={16} aria-hidden="true" />}
              onClick={() => setJanela({ tipo: 'criar' })}
            >
              Nova transferência
            </Button>
          </>
        }
      />

      <EstadoDaLista
        erro={error}
        carregando={loading}
        aoTentar={() => void refreshData()}
        vazio={
          visiveis.length > 0
            ? null
            : diferentes.length > 0
              ? 'Nenhuma transferência para mostrar com esses filtros.'
              : 'Nenhuma transferência para mostrar.'
        }
        numeros={
          <Numeros
            rotulo="Números"
            itens={[
              ['Total', String(numeros.total)],
              ['Pendentes', String(numeros.pendentes)],
              ['Aprovadas no mês', String(numeros.aprovadasNoMes)],
              ['Rejeitadas no mês', String(numeros.rejeitadasNoMes)],
            ]}
          />
        }
      >
        <Card padding="none" className="overflow-hidden">
          <Table>
            <TableHead>
              <tr>
                {COLUNAS.map((c) => (
                  <TableHeaderCell
                    key={c.rotulo}
                    className={`!px-2 !tracking-normal ${c.classe ?? ''}`}
                    sortable={!!c.campo}
                    sorted={c.campo === ordem.campo ? ordem.direcao : null}
                    onSort={() => c.campo && ordenarPor(c.campo)}
                  >
                    {c.rotulo}
                  </TableHeaderCell>
                ))}
              </tr>
            </TableHead>
            <TableBody>
              {daPagina.map((t) => {
                const status = calcularStatusTransferencia(t);
                const decide = status === 'pendente' && podeAprovar(t);
                return (
                  // Sem `clickable`: o teclado entra pelo botão do nome.
                  <TableRow
                    key={t.id}
                    className="group cursor-pointer hover:bg-surface-elevated"
                    onClick={() => setJanela({ tipo: 'detalhes', dado: t })}
                  >
                    <TableCell muted className="!px-2 tabular-nums">
                      #{t.id}
                    </TableCell>
                    <TableCell className="min-w-36 !px-2">
                      <button
                        type="button"
                        className="break-words text-left font-medium text-conteudo-heading hover:underline"
                        onClick={(e) => {
                          e.stopPropagation();
                          setJanela({ tipo: 'detalhes', dado: t });
                        }}
                      >
                        {nomes.bem(t.patrimonio_id)}
                      </button>
                    </TableCell>
                    <TableCell className="min-w-36 !px-2">
                      {deParaTexto(t.setor_origem_id, t.setor_destino_id, nomes.setor)}
                    </TableCell>
                    <TableCell className="min-w-36 !px-2">
                      {deParaTexto(
                        t.responsavel_origem_id,
                        t.responsavel_destino_id,
                        nomes.pessoa,
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap !px-2 tabular-nums">
                      {t.data_transferencia
                        ? new Date(t.data_transferencia).toLocaleDateString('pt-BR')
                        : '—'}
                    </TableCell>
                    <TableCell className="!px-2">
                      <SeloDeStatus dominio="transferencia" status={status} />
                    </TableCell>
                    <TableCell className="!px-2">{nomes.pessoa(t.aprovado_por)}</TableCell>
                    <TableCell
                      className={`!px-2 ${FIXA} transition-colors group-hover:bg-surface-elevated`}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex justify-end">
                        {decide && (
                          <>
                            <AcaoDaLinha
                              rotulo={`Aprovar transferência #${t.id}`}
                              icone={<Check size={16} aria-hidden="true" />}
                              aoClicar={() =>
                                setJanela({ tipo: 'decidir', dado: t, decisao: 'aprovar' })
                              }
                            />
                            <AcaoDaLinha
                              rotulo={`Rejeitar transferência #${t.id}`}
                              icone={<X size={16} aria-hidden="true" />}
                              aoClicar={() =>
                                setJanela({ tipo: 'decidir', dado: t, decisao: 'rejeitar' })
                              }
                            />
                          </>
                        )}
                        {podeEfetivar(t) && (
                          <AcaoDaLinha
                            rotulo={`Efetivar transferência #${t.id}`}
                            icone={<ArrowRightLeft size={16} aria-hidden="true" />}
                            aoClicar={() => setJanela({ tipo: 'efetivar', dado: t })}
                          />
                        )}
                        {podeExcluir && status !== 'concluida' && (
                          <AcaoDaLinha
                            rotulo={`Excluir transferência #${t.id}`}
                            icone={
                              <Trash2 size={16} aria-hidden="true" className="text-on-tint-danger" />
                            }
                            aoClicar={() => setJanela({ tipo: 'excluir', dado: t })}
                          />
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <Pagination
            className="p-3"
            page={pagina}
            pageSize={POR_PAGINA}
            total={visiveis.length}
            itemLabel="transferências"
            onPageChange={irPara}
          />
        </Card>
      </EstadoDaLista>

      <TransferenciaModal aberto={janela?.tipo === 'criar'} aoFechar={fechar} />
      <TransferenciaDetalhes
        transferencia={janela?.tipo === 'detalhes' ? janela.dado : null}
        aoFechar={fechar}
        aoDecidir={(decisao) =>
          janela?.tipo === 'detalhes' && setJanela({ tipo: 'decidir', dado: janela.dado, decisao })
        }
        aoEfetivar={() =>
          janela?.tipo === 'detalhes' && setJanela({ tipo: 'efetivar', dado: janela.dado })
        }
      />
      <DecisaoModal
        pedido={
          janela?.tipo === 'decidir' ? { tipo: 'transferencia', dado: janela.dado } : null
        }
        decisao={janela?.tipo === 'decidir' ? janela.decisao : 'aprovar'}
        aoFechar={fechar}
      />
      {(janela?.tipo === 'efetivar' || janela?.tipo === 'excluir') && (
        <Pergunta acao={janela.tipo} t={janela.dado} aoFechar={fechar} />
      )}
    </div>
  );
}

/** Efetivar ou excluir: pergunta, grava e mostra a falha na própria janela. */
function Pergunta({
  acao,
  t,
  aoFechar,
}: {
  acao: 'efetivar' | 'excluir';
  t: Transferencia;
  aoFechar: () => void;
}) {
  const { efetivarTransferencia, deleteTransferencia, atualizar } = useTransferencias();
  const nomes = useNomes();
  const [falha, setFalha] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const efetivando = acao === 'efetivar';

  async function confirmar() {
    if (ocupado) return;
    setOcupado(true);
    setFalha(null);
    try {
      await (efetivando ? efetivarTransferencia : deleteTransferencia)(t.id);
      toast.success(efetivando ? 'Transferência efetivada.' : 'Transferência excluída.');
      aoFechar();
    } catch (err) {
      setFalha(mensagemDeErro(err, `Não foi possível ${acao} a transferência.`));
      // Outra pessoa pode ter mexido antes: a lista mostra como ficou.
      void atualizar();
    } finally {
      setOcupado(false);
    }
  }

  return (
    <ConfirmDialog
      aberto
      titulo={`${efetivando ? 'Efetivar' : 'Excluir'} transferência #${t.id}`}
      rotuloConfirmar={efetivando ? 'Efetivar' : 'Excluir transferência'}
      perigo={!efetivando}
      ocupado={ocupado}
      aoConfirmar={() => void confirmar()}
      aoFechar={aoFechar}
    >
      {falha && <Alert variant="danger">{falha}</Alert>}
      {efetivando ? (
        <>
          <p>O bem passa para o novo setor e responsável.</p>
          <ul className="space-y-1 break-words text-conteudo-muted">
            <li>Patrimônio: {nomes.bem(t.patrimonio_id)}</li>
            <li>Setor: {deParaTexto(t.setor_origem_id, t.setor_destino_id, nomes.setor)}</li>
            <li>
              Responsável:{' '}
              {deParaTexto(t.responsavel_origem_id, t.responsavel_destino_id, nomes.pessoa)}
            </li>
          </ul>
        </>
      ) : (
        <p className="break-words">
          Excluir a transferência #{t.id} de "{nomes.bem(t.patrimonio_id)}"? Não dá para desfazer.
        </p>
      )}
    </ConfirmDialog>
  );
}
