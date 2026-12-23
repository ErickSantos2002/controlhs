import { useEffect, useMemo, useState } from 'react';
import { KeyRound, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { Helmet } from 'react-helmet';
import { useSearchParams } from 'react-router-dom';
import { BarraDeFiltros } from '../components/BarraDeFiltros';
import { CadastroModal } from '../components/cadastros/CadastroModal';
import { DetalhesDoCadastro } from '../components/cadastros/DetalhesDoCadastro';
import { ExcluirCadastro } from '../components/cadastros/ExcluirCadastro';
import { SenhaModal } from '../components/cadastros/SenhaModal';
import { UsuarioModal } from '../components/cadastros/UsuarioModal';
import { AcaoDaLinha, EstadoDaLista, FIXA } from '../components/PecasDaLista';
import {
  Badge,
  Button,
  Card,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '../components/ui';
import { usePatrimonios } from '../context/PatrimoniosContext';
import { useTransferencias } from '../context/TransferenciasContext';
import { useAuth } from '../hooks/useAuth';
import { useListaNoEndereco } from '../hooks/useListaNoEndereco';
import { useNomes } from '../hooks/useNomes';
import {
  CAMPOS_C,
  criacaoDo,
  nomeDo,
  ordenarCadastros,
  perfilDo,
  recortarCadastros,
  recortarUsuarios,
  TEXTOS,
  type Aba,
  type CampoC,
} from '../lib/cadastros';
import { diaLocal, type Ordem } from '../lib/filtros';
import { dataPura } from '../lib/datas';
import { plural } from '../lib/utils';
import type { Categoria, Setor, Usuario } from '../types/cadastros.types';

const PADRAO = { aba: 'categorias', busca: '' };
const ORDEM_PADRAO: Ordem<CampoC> = { campo: 'id', direcao: 'asc' };

type Linha = Categoria | Setor | Usuario;
interface Coluna {
  rotulo: string;
  campo?: CampoC;
  classe?: string;
}
const ACOES: Coluna = { rotulo: 'Ações', classe: `text-right ${FIXA}` };
const COLUNAS: Coluna[] = [
  { rotulo: 'ID', campo: 'id' },
  { rotulo: 'Nome', campo: 'nome' },
  { rotulo: 'Descrição' },
  { rotulo: 'Criado em', campo: 'criado' },
];
const COLUNAS_DE_USUARIO: Coluna[] = [
  { rotulo: 'ID', campo: 'id' },
  { rotulo: 'Usuário', campo: 'nome' },
  { rotulo: 'Perfil' },
  { rotulo: 'Setor' },
  { rotulo: 'Criado em', campo: 'criado' },
];

/** Uma janela por vez: as do kit fecham todas juntas com Esc. */
type Janela = { tipo: 'criar' } | { tipo: 'detalhes' | 'editar' | 'excluir' | 'senha'; dado: Linha };

export default function CadastrosBasicos() {
  const { categorias, setores, usuarios, loading, atualizando, error } = usePatrimonios();
  // As de Transferências trazem também os bens e os cadastros; dizem o que usa um setor.
  const { atualizar, refreshData } = useTransferencias();
  const { user } = useAuth();
  const nomes = useNomes();
  const [janela, setJanela] = useState<Janela | null>(null);
  const [, setEndereco] = useSearchParams();
  const fechar = () => setJanela(null);

  useEffect(() => void atualizar(), [atualizar]);

  const admin = user?.role === 'Administrador';
  const abas = useMemo<Aba[]>(
    () => (admin ? ['categorias', 'setores', 'usuarios'] : ['categorias', 'setores']),
    [admin],
  );
  const validos = useMemo(
    () => ({ aba: (v: string) => abas.some((a) => a === v), busca: () => true }),
    [abas],
  );
  const { filtros, ordem, filtrar, ordenarPor } = useListaNoEndereco({
    padrao: PADRAO,
    validos,
    campos: CAMPOS_C,
    ordemPadrao: ORDEM_PADRAO,
  });
  const aba = filtros.aba as Aba;
  const { busca } = filtros;
  const textos = TEXTOS[aba];
  const podeGravar = admin || (aba !== 'usuarios' && user?.role === 'Gerente');

  const visiveis = useMemo<Linha[]>(() => {
    if (aba === 'usuarios') return ordenarCadastros(recortarUsuarios(usuarios, busca), ordem);
    return ordenarCadastros(recortarCadastros(aba === 'setores' ? setores : categorias, busca), ordem);
  }, [aba, busca, ordem, categorias, setores, usuarios]);
  const colunas = [
    ...(aba === 'usuarios' ? COLUNAS_DE_USUARIO : COLUNAS),
    ...(podeGravar ? [ACOES] : []),
  ];

  return (
    <div className="space-y-4 pb-16">
      <Helmet>
        <title>Cadastros | ControlHS</title>
      </Helmet>

      {/* A chave descarta a busca digitada e ainda não aplicada ao trocar de aba. */}
      <BarraDeFiltros
        key={aba}
        titulo="Cadastros"
        descricao={
          admin ? 'Categorias, setores e usuários do sistema.' : 'Categorias e setores do sistema.'
        }
        busca={busca}
        aoBuscar={(texto) => filtrar({ busca: texto })}
        rotuloDaBusca={textos.busca}
        filtros={null}
        ativosEmMais={0}
        podeLimpar={!!busca}
        aoLimpar={() => filtrar({ busca: '' })}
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
            {/* Sem a lista, não dá para saber se o nome já existe. */}
            {podeGravar && !loading && !error && (
              <Button
                icon={<Plus size={16} aria-hidden="true" />}
                onClick={() => setJanela({ tipo: 'criar' })}
              >
                {textos.novo}
              </Button>
            )}
          </>
        }
      />

      <Tabs
        value={aba}
        onChange={(nova) =>
          setEndereco(nova === PADRAO.aba ? {} : { aba: nova }, { replace: true })
        }
      >
        <TabsList>
          {abas.map((a) => (
            <TabsTrigger key={a} value={a}>
              {TEXTOS[a].nome}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value={aba} className="mt-4 rounded-xl">
          <EstadoDaLista
            erro={error}
            carregando={loading}
            aoTentar={() => void refreshData()}
            vazio={visiveis.length > 0 ? null : busca ? textos.semResultado : textos.vazio}
          >
            <Card padding="none" className="overflow-hidden">
              <Table>
                <TableHead>
                  <tr>
                    {colunas.map((c) => (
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
                  {visiveis.map((dado) => (
                    // Sem `clickable`: o teclado entra pelo botão do nome.
                    <TableRow
                      key={dado.id}
                      className="group cursor-pointer hover:bg-surface-elevated"
                      onClick={() => setJanela({ tipo: 'detalhes', dado })}
                    >
                      <TableCell muted className="!px-2 tabular-nums">
                        #{dado.id}
                      </TableCell>
                      <TableCell className="min-w-32 max-w-xs !px-2">
                        <button
                          type="button"
                          className="max-w-full break-words text-left font-medium text-conteudo-heading hover:underline"
                          onClick={(e) => {
                            e.stopPropagation();
                            setJanela({ tipo: 'detalhes', dado });
                          }}
                        >
                          {nomeDo(dado)}
                        </button>
                      </TableCell>
                      {'username' in dado ? (
                        <>
                          <TableCell className="!px-2">
                            <Badge>{perfilDo(dado)}</Badge>
                          </TableCell>
                          <TableCell className="max-w-xs break-words !px-2">
                            {nomes.setor(dado.setor_id)}
                          </TableCell>
                        </>
                      ) : (
                        <TableCell className="min-w-40 max-w-sm !px-2">
                          <p className="line-clamp-2 break-words">{dado.descricao || '—'}</p>
                        </TableCell>
                      )}
                      <TableCell className="!px-2 tabular-nums">
                        {dataPura(diaLocal(criacaoDo(dado)))}
                      </TableCell>
                      {podeGravar && (
                        <TableCell
                          className={`!px-2 ${FIXA} transition-colors group-hover:bg-surface-elevated`}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex justify-end">
                            <AcaoDaLinha
                              rotulo={`Editar ${nomeDo(dado)}`}
                              icone={<Pencil size={16} aria-hidden="true" />}
                              aoClicar={() => setJanela({ tipo: 'editar', dado })}
                            />
                            {'username' in dado ? (
                              <AcaoDaLinha
                                rotulo={`Redefinir senha de ${dado.username}`}
                                icone={<KeyRound size={16} aria-hidden="true" />}
                                aoClicar={() => setJanela({ tipo: 'senha', dado })}
                              />
                            ) : (
                              <AcaoDaLinha
                                rotulo={`Excluir ${dado.nome}`}
                                icone={<Trash2 size={16} aria-hidden="true" />}
                                aoClicar={() => setJanela({ tipo: 'excluir', dado })}
                              />
                            )}
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <p role="status" className="border-t border-borda p-3 text-sm text-conteudo-muted">
                {visiveis.length} {plural(visiveis.length, ...textos.total)}
              </p>
            </Card>
          </EstadoDaLista>
        </TabsContent>
      </Tabs>

      {janela && <JanelaAberta aba={aba} janela={janela} aoFechar={fechar} />}
    </div>
  );
}

function JanelaAberta({
  aba,
  janela,
  aoFechar,
}: {
  aba: Aba;
  janela: Janela;
  aoFechar: () => void;
}) {
  if (janela.tipo === 'detalhes')
    return <DetalhesDoCadastro aba={aba} dado={janela.dado} aoFechar={aoFechar} />;
  const dado = janela.tipo === 'criar' ? null : janela.dado;

  if (aba === 'usuarios') {
    const usuario = dado && 'username' in dado ? dado : null;
    if (janela.tipo === 'senha')
      return usuario && <SenhaModal usuario={usuario} aoFechar={aoFechar} />;
    return <UsuarioModal pedido={usuario ?? 'criar'} aoFechar={aoFechar} />;
  }
  const cadastro = dado && 'nome' in dado ? dado : null;
  if (janela.tipo === 'excluir')
    return cadastro && <ExcluirCadastro tipo={aba} dado={cadastro} aoFechar={aoFechar} />;
  return <CadastroModal tipo={aba} pedido={cadastro ?? 'criar'} aoFechar={aoFechar} />;
}
