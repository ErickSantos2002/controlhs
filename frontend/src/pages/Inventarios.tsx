import { useEffect, useMemo, useRef, useState } from 'react';
import { ClipboardCheck, FileDown, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { Helmet } from 'react-helmet';
import toast from 'react-hot-toast';
import { useLocation, useNavigate } from 'react-router-dom';
import { BarraDeFiltros } from '../components/BarraDeFiltros';
import { ConfirmDialog } from '../components/ConfirmDialog';
import InventarioDetalhes from '../components/InventarioDetalhes';
import InventarioModal from '../components/InventarioModal';
import { AcaoDaLinha, EstadoDaLista, FIXA, Numeros } from '../components/PecasDaLista';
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
import { useInventario } from '../context/InventarioContext';
import { usePatrimonios } from '../context/PatrimoniosContext';
import { useAuth } from '../hooks/useAuth';
import { useListaNoEndereco } from '../hooks/useListaNoEndereco';
import { useNomes } from '../hooks/useNomes';
import { dataEHora } from '../lib/datas';
import { mensagemDeErro } from '../lib/erros';
import type { Ordem } from '../lib/filtros';
import {
  CAMPOS_I,
  contarInventarios,
  escopoDe,
  FILTROS_PADRAO_I,
  ordenarInventarios,
  recortarInventarios,
  TIPOS_DE_INVENTARIO,
  VALIDOS_I,
  type CampoI,
} from '../lib/inventarios';
import { baixarRelatorio } from '../lib/relatorioDeInventario';
import { getInventario } from '../services/controlapi';
import type { Inventario, InventarioComItens } from '../types/inventarios.types';

const POR_PAGINA = 10;
const ORDEM_PADRAO: Ordem<CampoI> = { campo: 'inicio', direcao: 'desc' };

const OPCOES_DE_STATUS = [
  { value: 'todos', label: 'Todos os status' },
  ...Object.entries(STATUS.inventario).map(([value, { rotulo }]) => ({ value, label: rotulo })),
];
const OPCOES_DE_TIPO = [
  { value: 'todos', label: 'Todos os tipos' },
  ...Object.entries(TIPOS_DE_INVENTARIO).map(([value, label]) => ({ value, label })),
];

const COLUNAS: { rotulo: string; campo?: CampoI; classe?: string }[] = [
  { rotulo: 'ID' },
  { rotulo: 'Título' },
  { rotulo: 'Tipo' },
  { rotulo: 'Status' },
  { rotulo: 'Responsável' },
  { rotulo: 'Início', campo: 'inicio' },
  { rotulo: 'Ações', classe: `text-right ${FIXA}` },
];

/** Uma janela por vez: as do kit fecham todas juntas com Esc. */
type Janela = { tipo: 'criar' } | { tipo: 'detalhes' | 'editar' | 'excluir'; dado: Inventario };

export default function Inventarios() {
  const { inventarios, loading, atualizando, error, atualizar, refreshData } = useInventario();
  const { usuarios } = usePatrimonios();
  const { user } = useAuth();
  const nomes = useNomes();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [janela, setJanela] = useState<Janela | null>(null);
  const fechar = () => setJanela(null);
  const dadoDe = (tipo: Janela['tipo']) =>
    janela && janela.tipo !== 'criar' && janela.tipo === tipo ? janela.dado : null;

  // A conferência muda a sessão por fora deste contexto: ao entrar, busca de novo.
  useEffect(() => void atualizar(), [atualizar]);

  const podeExcluir = user?.role === 'Administrador';
  const podeEditar = podeExcluir || user?.role === 'Gerente';
  const { filtros, ordem, pedida, diferentes, filtrar, ordenarPor, irPara, limpar } =
    useListaNoEndereco({
      padrao: FILTROS_PADRAO_I,
      validos: VALIDOS_I,
      campos: CAMPOS_I,
      ordemPadrao: ORDEM_PADRAO,
    });

  const visiveis = useMemo(
    () => ordenarInventarios(recortarInventarios(inventarios, filtros), ordem),
    [inventarios, filtros, ordem],
  );
  const numeros = useMemo(() => contarInventarios(visiveis), [visiveis]);
  const pessoas = useMemo(() => usuarios.map((u) => ({ id: u.id, nome: u.username })), [usuarios]);

  const paginas = Math.max(1, Math.ceil(visiveis.length / POR_PAGINA));
  const pagina = Math.min(Math.max(1, pedida), paginas);
  const daPagina = visiveis.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);

  const conferir = (inv: Inventario) =>
    navigate(`/inventarios/${inv.id}/conferencia`, { state: { lista: pathname + search } });

  /** Um PDF por vez: clicar de novo enquanto gera não baixa dois. */
  const gerando = useRef(false);
  async function baixar(inv: Inventario | InventarioComItens) {
    if (gerando.current) return;
    gerando.current = true;
    try {
      const completo: InventarioComItens = 'itens' in inv ? inv : await getInventario(inv.id);
      await baixarRelatorio(completo, nomes);
    } catch (err) {
      toast.error(mensagemDeErro(err, 'Não foi possível gerar o PDF. Tente novamente.'));
      void atualizar();
    } finally {
      gerando.current = false;
    }
  }

  return (
    <div className="space-y-4 pb-16">
      <Helmet>
        <title>Inventários | ControlHS</title>
      </Helmet>

      <BarraDeFiltros
        titulo="Inventários"
        descricao="Sessões de conferência dos bens."
        busca={filtros.busca}
        aoBuscar={(busca) => filtrar({ busca })}
        rotuloDaBusca="Buscar por título ou descrição"
        podeLimpar={diferentes.length > 0}
        aoLimpar={limpar}
        ativosEmMais={diferentes.filter((c) => ['responsavel', 'de', 'ate'].includes(c)).length}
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
              <SelectMenu
                aria-label="Tipo"
                options={OPCOES_DE_TIPO}
                value={filtros.tipo}
                onChange={(tipo) => filtrar({ tipo })}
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
              valor={filtros.responsavel === 'todos' ? undefined : Number(filtros.responsavel)}
              aoMudar={(id) => filtrar({ responsavel: id ? String(id) : 'todos' })}
            />
            <Input
              label="Iniciado de"
              type="date"
              className="max-sm:text-base"
              value={filtros.de}
              onChange={(e) => filtrar({ de: e.target.value })}
            />
            <Input
              label="Iniciado até"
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
            {podeEditar && (
              <Button
                icon={<Plus size={16} aria-hidden="true" />}
                onClick={() => setJanela({ tipo: 'criar' })}
              >
                Novo inventário
              </Button>
            )}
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
              ? 'Nenhum inventário para mostrar com esses filtros.'
              : 'Nenhum inventário para mostrar.'
        }
        numeros={
          <Numeros
            rotulo="Números"
            itens={[
              ['Total', String(numeros.total)],
              ['Em andamento', String(numeros.emAndamento)],
              ['Concluídos', String(numeros.concluidos)],
              ['Cancelados', String(numeros.cancelados)],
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
              {daPagina.map((inv) => (
                // Sem `clickable`: o teclado entra pelo botão do título.
                <TableRow
                  key={inv.id}
                  className="group cursor-pointer hover:bg-surface-elevated"
                  onClick={() => setJanela({ tipo: 'detalhes', dado: inv })}
                >
                  <TableCell muted className="!px-2 tabular-nums">
                    #{inv.id}
                  </TableCell>
                  <TableCell className="min-w-48 max-w-sm !px-2">
                    <button
                      type="button"
                      className="max-w-full break-words text-left font-medium text-conteudo-heading hover:underline"
                      onClick={(e) => {
                        e.stopPropagation();
                        setJanela({ tipo: 'detalhes', dado: inv });
                      }}
                    >
                      {inv.titulo}
                    </button>
                    {inv.descricao && (
                      <p className="line-clamp-2 break-words text-xs text-conteudo-muted">
                        {inv.descricao}
                      </p>
                    )}
                  </TableCell>
                  <TableCell className="!px-2">{escopoDe(inv, nomes)}</TableCell>
                  <TableCell className="!px-2">
                    <SeloDeStatus dominio="inventario" status={inv.status} />
                  </TableCell>
                  <TableCell className="!px-2">{nomes.pessoa(inv.responsavel_id)}</TableCell>
                  <TableCell className="!px-2 tabular-nums">{dataEHora(inv.data_inicio)}</TableCell>
                  <TableCell
                    className={`!px-2 ${FIXA} transition-colors group-hover:bg-surface-elevated`}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex justify-end">
                      {inv.status === 'em_andamento' && podeEditar && (
                        <>
                          <AcaoDaLinha
                            rotulo={`Conferir ${inv.titulo}`}
                            icone={<ClipboardCheck size={16} aria-hidden="true" />}
                            aoClicar={() => conferir(inv)}
                          />
                          <AcaoDaLinha
                            rotulo={`Editar ${inv.titulo}`}
                            icone={<Pencil size={16} aria-hidden="true" />}
                            aoClicar={() => setJanela({ tipo: 'editar', dado: inv })}
                          />
                        </>
                      )}
                      {inv.status === 'concluido' && (
                        <AcaoDaLinha
                          rotulo={`Baixar PDF de ${inv.titulo}`}
                          icone={<FileDown size={16} aria-hidden="true" />}
                          aoClicar={() => void baixar(inv)}
                        />
                      )}
                      {podeExcluir && (
                        <AcaoDaLinha
                          rotulo={`Excluir ${inv.titulo}`}
                          icone={<Trash2 size={16} aria-hidden="true" />}
                          aoClicar={() => setJanela({ tipo: 'excluir', dado: inv })}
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
            itemLabel="inventários"
            onPageChange={irPara}
          />
        </Card>
      </EstadoDaLista>

      <InventarioModal
        pedido={janela?.tipo === 'criar' ? 'criar' : dadoDe('editar')}
        aoFechar={fechar}
      />
      <InventarioDetalhes
        inventario={dadoDe('detalhes')}
        aoFechar={fechar}
        aoConferir={
          podeEditar
            ? () => {
                const dado = dadoDe('detalhes');
                if (dado) conferir(dado);
              }
            : undefined
        }
        aoBaixar={baixar}
      />
      <Excluir inventario={dadoDe('excluir')} aoFechar={fechar} />
    </div>
  );
}

function Excluir({
  inventario,
  aoFechar,
}: {
  inventario: Inventario | null;
  aoFechar: () => void;
}) {
  const { deleteInventario, atualizar } = useInventario();
  const [excluindo, setExcluindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  useEffect(() => setErro(null), [inventario?.id]);
  if (!inventario) return null;

  async function excluir(id: number) {
    setExcluindo(true);
    setErro(null);
    try {
      await deleteInventario(id);
      toast.success('Inventário excluído.');
      aoFechar();
    } catch (err) {
      setErro(mensagemDeErro(err, 'Não foi possível excluir o inventário.'));
      // Outra pessoa pode ter excluído antes.
      void atualizar();
    } finally {
      setExcluindo(false);
    }
  }

  return (
    <ConfirmDialog
      aberto
      titulo="Excluir inventário"
      rotuloConfirmar="Excluir inventário"
      perigo
      ocupado={excluindo}
      aoConfirmar={() => void excluir(inventario.id)}
      aoFechar={aoFechar}
    >
      {erro && <Alert variant="danger">{erro}</Alert>}
      <p className="break-words">
        Excluir "{inventario.titulo}"? Os itens e tudo o que foi conferido são apagados junto. Não dá
        para desfazer.
      </p>
    </ConfirmDialog>
  );
}
