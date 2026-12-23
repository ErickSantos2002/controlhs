import { useEffect, useMemo, useState } from 'react';
import { Check, Download, Plus, RefreshCw, X } from 'lucide-react';
import { Helmet } from 'react-helmet';
import BaixaDetalhes from '../components/BaixaDetalhes';
import BaixaModal from '../components/BaixaModal';
import { BarraDeFiltros } from '../components/BarraDeFiltros';
import { DecisaoModal, type Decisao } from '../components/DecisaoModal';
import { AcaoDaLinha, EstadoDaLista, FIXA, Numeros } from '../components/PecasDaLista';
import { SeletorDaLista } from '../components/SeletorDaLista';
import { SeloDeStatus, STATUS } from '../components/SeloDeStatus';
import {
  Button,
  Card,
  Pagination,
  SelectMenu,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '../components/ui';
import { useBaixas } from '../context/BaixasContext';
import { usePatrimonios } from '../context/PatrimoniosContext';
import { useAuth } from '../hooks/useAuth';
import { useListaNoEndereco } from '../hooks/useListaNoEndereco';
import { useNomes } from '../hooks/useNomes';
import {
  CAMPOS_B,
  contarBaixas,
  FILTROS_PADRAO_B,
  linhasDoExcelB,
  ordenarBaixas,
  quemDecidiu,
  recortarBaixas,
  rotuloDoTipo,
  VALIDOS_B,
  type CampoB,
} from '../lib/baixas';
import { baixarExcel } from '../lib/excel';
import type { Ordem } from '../lib/filtros';
import { bensParaEscolher } from '../lib/patrimonios';
import { calcularStatusBaixa, TIPO_BAIXA_LABELS, type Baixa } from '../types/baixas.types';

const POR_PAGINA = 10;
const ORDEM_PADRAO: Ordem<CampoB> = { campo: 'id', direcao: 'desc' };

const OPCOES_DE_STATUS = [
  { value: 'todos', label: 'Todos os status' },
  ...Object.entries(STATUS.baixa).map(([value, { rotulo }]) => ({ value, label: rotulo })),
];
const OPCOES_DE_TIPO = [
  { value: 'todos', label: 'Todos os tipos' },
  ...Object.entries(TIPO_BAIXA_LABELS).map(([value, label]) => ({ value, label })),
];

const COLUNAS: { rotulo: string; campo?: CampoB; classe?: string }[] = [
  { rotulo: 'ID', campo: 'id' },
  { rotulo: 'Patrimônio' },
  { rotulo: 'Tipo' },
  { rotulo: 'Status' },
  { rotulo: 'Decidida por' },
  { rotulo: 'Ações', classe: `text-right ${FIXA}` },
];

/** Uma janela por vez: as do kit fecham todas juntas com Esc. */
type Janela =
  | { tipo: 'criar' }
  | { tipo: 'detalhes'; dado: Baixa }
  | { tipo: 'decidir'; dado: Baixa; decisao: Decisao };

export default function Baixas() {
  const { baixas, loading, atualizando, error, atualizar, refreshData, podeAprovar } = useBaixas();
  const { patrimonios } = usePatrimonios();
  const { user } = useAuth();
  const nomes = useNomes();
  const [janela, setJanela] = useState<Janela | null>(null);
  const fechar = () => setJanela(null);

  // O dado é compartilhado: ao entrar, busca de novo por trás.
  useEffect(() => void atualizar(), [atualizar]);

  const podeCriar = ['Administrador', 'Gerente'].includes(user?.role ?? '');
  const { filtros, ordem, pedida, diferentes, filtrar, ordenarPor, irPara, limpar } =
    useListaNoEndereco({
      padrao: FILTROS_PADRAO_B,
      validos: VALIDOS_B,
      campos: CAMPOS_B,
      ordemPadrao: ORDEM_PADRAO,
    });

  const visiveis = useMemo(
    () => ordenarBaixas(recortarBaixas(baixas, filtros, nomes), ordem),
    [baixas, filtros, ordem, nomes],
  );
  // De todas, com ou sem filtro: é o que espera decisão na empresa.
  const numeros = useMemo(() => contarBaixas(baixas), [baixas]);
  const bens = useMemo(() => bensParaEscolher(patrimonios, true), [patrimonios]);

  const paginas = Math.max(1, Math.ceil(visiveis.length / POR_PAGINA));
  const pagina = Math.min(Math.max(1, pedida), paginas);
  const daPagina = visiveis.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);

  return (
    <div className="space-y-4 pb-16">
      <Helmet>
        <title>Baixas | ControlHS</title>
      </Helmet>

      <BarraDeFiltros
        titulo="Baixas"
        descricao="Descartes, perdas, vendas e doações de bens."
        busca={filtros.busca}
        aoBuscar={(busca) => filtrar({ busca })}
        rotuloDaBusca="Buscar por bem, série ou motivo"
        podeLimpar={diferentes.length > 0}
        aoLimpar={limpar}
        ativosEmMais={diferentes.filter((c) => c === 'patrimonio').length}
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
          <SeletorDaLista
            rotulo="Patrimônio"
            vazio="Todos os patrimônios"
            itens={bens}
            valor={filtros.patrimonio === 'todos' ? undefined : Number(filtros.patrimonio)}
            aoMudar={(id) => filtrar({ patrimonio: id ? String(id) : 'todos' })}
          />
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
              onClick={() => baixarExcel(linhasDoExcelB(visiveis, nomes), 'Baixas', 'baixas')}
            >
              Exportar
            </Button>
            {podeCriar && (
              <Button
                icon={<Plus size={16} aria-hidden="true" />}
                onClick={() => setJanela({ tipo: 'criar' })}
              >
                Nova baixa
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
              ? 'Nenhuma baixa para mostrar com esses filtros.'
              : 'Nenhuma baixa para mostrar.'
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
              {daPagina.map((b) => {
                const status = calcularStatusBaixa(b);
                return (
                  // Sem `clickable`: o teclado entra pelo botão do nome.
                  <TableRow
                    key={b.id}
                    className="group cursor-pointer hover:bg-surface-elevated"
                    onClick={() => setJanela({ tipo: 'detalhes', dado: b })}
                  >
                    <TableCell muted className="!px-2 tabular-nums">
                      #{b.id}
                    </TableCell>
                    <TableCell className="min-w-36 !px-2">
                      <button
                        type="button"
                        className="break-words text-left font-medium text-conteudo-heading hover:underline"
                        onClick={(e) => {
                          e.stopPropagation();
                          setJanela({ tipo: 'detalhes', dado: b });
                        }}
                      >
                        {nomes.bem(b.patrimonio_id)}
                      </button>
                    </TableCell>
                    <TableCell className="!px-2">{rotuloDoTipo(b.tipo)}</TableCell>
                    <TableCell className="!px-2">
                      <SeloDeStatus dominio="baixa" status={status} />
                    </TableCell>
                    <TableCell className="!px-2">{nomes.pessoa(quemDecidiu(b))}</TableCell>
                    <TableCell
                      className={`!px-2 ${FIXA} transition-colors group-hover:bg-surface-elevated`}
                      onClick={(e) => e.stopPropagation()}
                    >
                      {status === 'pendente' && podeAprovar(b) && (
                        <div className="flex justify-end">
                          <AcaoDaLinha
                            rotulo={`Aprovar baixa #${b.id}`}
                            icone={<Check size={16} aria-hidden="true" />}
                            aoClicar={() =>
                              setJanela({ tipo: 'decidir', dado: b, decisao: 'aprovar' })
                            }
                          />
                          <AcaoDaLinha
                            rotulo={`Rejeitar baixa #${b.id}`}
                            icone={<X size={16} aria-hidden="true" />}
                            aoClicar={() =>
                              setJanela({ tipo: 'decidir', dado: b, decisao: 'rejeitar' })
                            }
                          />
                        </div>
                      )}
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
            itemLabel="baixas"
            onPageChange={irPara}
          />
        </Card>
      </EstadoDaLista>

      <BaixaModal aberto={janela?.tipo === 'criar'} aoFechar={fechar} />
      <BaixaDetalhes
        baixa={janela?.tipo === 'detalhes' ? janela.dado : null}
        aoFechar={fechar}
        aoDecidir={(decisao) =>
          janela?.tipo === 'detalhes' && setJanela({ tipo: 'decidir', dado: janela.dado, decisao })
        }
      />
      <DecisaoModal
        pedido={janela?.tipo === 'decidir' ? { tipo: 'baixa', dado: janela.dado } : null}
        decisao={janela?.tipo === 'decidir' ? janela.decisao : 'aprovar'}
        aoFechar={fechar}
      />
    </div>
  );
}
