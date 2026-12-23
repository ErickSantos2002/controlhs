import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ArrowLeft, Barcode, Pencil, Trash2 } from 'lucide-react';
import { Helmet } from 'react-helmet';
import toast from 'react-hot-toast';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AnexosSection } from '../components/AnexosSection';
import { Carregando } from '../components/Carregando';
import { PatrimonioModal } from '../components/PatrimonioModal';
import { ExcluirPatrimonio } from '../components/patrimonios/ExcluirPatrimonio';
import { HistoricoDoBem } from '../components/patrimonios/HistoricoDoBem';
import { SeloDeStatus } from '../components/SeloDeStatus';
import { Alert, Button, Card, Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui';
import { useBaixas } from '../context/BaixasContext';
import { usePatrimonios } from '../context/PatrimoniosContext';
import { useTransferencias } from '../context/TransferenciasContext';
import { useAuth } from '../hooks/useAuth';
import { mostrarIdDoBem } from '../lib/conferencia';
import { dataEHora, dataPura } from '../lib/datas';
import { mensagemDeErro } from '../lib/erros';
import { baixarEtiqueta } from '../lib/etiqueta';
import { cuidaDeTodos, depreciacaoDe, emReais } from '../lib/patrimonios';
import { getPatrimonio } from '../services/controlapi';
import type { Patrimonio } from '../types/patrimonios.types';

const ABAS = ['dados', 'anexos', 'historico'];

/** A `key` faz cada bem começar do zero ao trocar de endereço. */
export default function PatrimonioPagina() {
  const { id = '' } = useParams();
  const numero = /^\d+$/.test(id) ? Number(id) : 0;
  return numero ? <Pagina key={numero} id={numero} /> : <NaoEncontrado />;
}

/** O endereço da lista de onde se veio, com os filtros dela. */
function useVoltar(): string {
  const { state } = useLocation();
  return (state as { lista?: string } | null)?.lista ?? '/patrimonios';
}

function NaoEncontrado() {
  const lista = useVoltar();
  return (
    <div className="mx-auto max-w-xl space-y-4 py-8 text-center">
      <h1 className="text-xl font-semibold text-conteudo-heading">Patrimônio não encontrado</h1>
      <p className="text-sm text-conteudo-muted">Ele pode ter sido excluído, ou o link está errado.</p>
      <Button variant="secondary" to={lista}>
        Ver patrimônios
      </Button>
    </div>
  );
}

function Pagina({ id }: { id: number }) {
  const { patrimonios } = usePatrimonios();
  const { atualizar: atualizarTransferencias } = useTransferencias();
  const { atualizar: atualizarBaixas } = useBaixas();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [endereco, setEndereco] = useSearchParams();
  const lista = useVoltar();

  const [confirmado, setConfirmado] = useState<Patrimonio | null>(null);
  const [falha, setFalha] = useState<{ naoExiste: boolean; motivo: string } | null>(null);
  const [editando, setEditando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);

  const carregar = useCallback(async () => {
    setFalha(null);
    try {
      const bem = await getPatrimonio(id);
      // Se a pessoa editou enquanto isto vinha, vale o que ela gravou.
      setConfirmado((atual) => atual ?? bem);
    } catch (err) {
      setFalha({
        naoExiste: (err as { response?: { status?: number } }).response?.status === 404,
        motivo: mensagemDeErro(err, 'Não foi possível carregar o patrimônio.'),
      });
    }
  }, [id]);

  useEffect(() => void carregar(), [carregar]);
  // O histórico sai das listas compartilhadas, que podem estar paradas há tempo.
  useEffect(() => {
    void atualizarTransferencias();
    void atualizarBaixas();
  }, [atualizarTransferencias, atualizarBaixas]);

  // O que a lista já tem aparece na hora, enquanto a API confirma.
  const bem = confirmado ?? patrimonios.find((p) => p.id === id);
  if (falha?.naoExiste) return <NaoEncontrado />;
  if (!bem) {
    if (!falha) return <Carregando />;
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <Alert variant="danger">{falha.motivo}</Alert>
        <div className="flex gap-3">
          <Button onClick={() => void carregar()}>Tentar novamente</Button>
          <Button variant="secondary" to={lista}>
            Ver patrimônios
          </Button>
        </div>
      </div>
    );
  }

  const pedida = endereco.get('aba') ?? '';
  const aba = ABAS.includes(pedida) ? pedida : 'dados';
  // Sem repassar o `state`, trocar de aba esqueceria a lista de onde se veio.
  const trocarAba = (nova: string) =>
    setEndereco(nova === 'dados' ? {} : { aba: nova }, { replace: true, state });

  return (
    <div className="mx-auto max-w-5xl space-y-4 pb-16">
      <Helmet>
        <title>{`${bem.nome} | ControlHS`}</title>
      </Helmet>

      <Button
        to={lista}
        variant="ghost"
        className="-ml-4 min-h-11"
        icon={<ArrowLeft size={16} aria-hidden="true" />}
      >
        Patrimônios
      </Button>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h1 className="break-words text-xl font-semibold text-conteudo-heading">{bem.nome}</h1>
          <div className="flex items-center gap-2 text-sm text-conteudo-muted">
            {mostrarIdDoBem(bem.id)}
            <SeloDeStatus dominio="patrimonio" status={bem.status ?? 'ativo'} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            className="min-h-11"
            icon={<Barcode size={16} aria-hidden="true" />}
            onClick={() => baixarEtiqueta(bem).catch((err: Error) => toast.error(err.message))}
          >
            Etiqueta
          </Button>
          {user?.role === 'Administrador' && (
            <Button
              variant="secondary"
              className="min-h-11"
              icon={<Trash2 size={16} aria-hidden="true" />}
              onClick={() => setExcluindo(true)}
            >
              Excluir
            </Button>
          )}
          {cuidaDeTodos(user?.role) && (
            <Button
              className="min-h-11"
              icon={<Pencil size={16} aria-hidden="true" />}
              onClick={() => setEditando(true)}
            >
              Editar
            </Button>
          )}
        </div>
      </header>

      <Tabs value={aba} onChange={trocarAba} className="space-y-4">
        <TabsList>
          <TabsTrigger value="dados">Dados</TabsTrigger>
          <TabsTrigger value="anexos">Anexos</TabsTrigger>
          <TabsTrigger value="historico">Histórico</TabsTrigger>
        </TabsList>
        <TabsContent value="dados">
          <Dados bem={bem} />
        </TabsContent>
        <TabsContent value="anexos">
          <AnexosSection patrimonioId={bem.id} />
        </TabsContent>
        <TabsContent value="historico">
          <HistoricoDoBem bemId={bem.id} />
        </TabsContent>
      </Tabs>

      <PatrimonioModal
        aberto={editando}
        bem={bem}
        aoFechar={() => setEditando(false)}
        aoSalvar={(salvo) => {
          setConfirmado(salvo);
          setEditando(false);
        }}
      />
      <ExcluirPatrimonio
        bem={excluindo ? bem : null}
        aoFechar={() => setExcluindo(false)}
        aoExcluir={() => navigate(lista, { replace: true })}
      />
    </div>
  );
}

function Dados({ bem }: { bem: Patrimonio }) {
  const { categorias, setores, usuarios } = usePatrimonios();
  const nome = (lista: { id: number; nome: string }[], id?: number | null) =>
    lista.find((i) => i.id === id)?.nome;
  const depreciacao = depreciacaoDe(bem);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Grupo
        titulo="Básico"
        campos={[
          ['Categoria', nome(categorias, bem.categoria_id)],
          ['Número de série', bem.numero_serie],
          ['Descrição', bem.descricao],
        ]}
      />
      <Grupo
        titulo="Financeiro"
        campos={[
          ['Valor de aquisição', emReais(bem.valor_aquisicao)],
          ['Valor atual', emReais(bem.valor_atual)],
          ['Depreciação', emReais(depreciacao)],
          [
            'Percentual depreciado',
            bem.valor_aquisicao
              ? `${((depreciacao / bem.valor_aquisicao) * 100).toFixed(1).replace('.', ',')}%`
              : null,
          ],
        ]}
      />
      <Grupo
        titulo="Localização"
        campos={[
          ['Setor', nome(setores, bem.setor_id)],
          ['Responsável', usuarios.find((u) => u.id === bem.responsavel_id)?.username],
        ]}
      />
      <Grupo
        titulo="Datas"
        campos={[
          ['Aquisição', dataPura(bem.data_aquisicao)],
          ['Cadastro', dataEHora(bem.criado_em)],
          ['Última alteração', dataEHora(bem.atualizado_em)],
        ]}
      />
    </div>
  );
}

function Grupo({ titulo, campos }: { titulo: string; campos: [string, ReactNode][] }) {
  return (
    <Card>
      <h2 className="mb-3 text-sm font-semibold text-conteudo-heading">{titulo}</h2>
      <dl className="space-y-2 text-sm">
        {campos.map(([rotulo, valor]) => (
          <div key={rotulo} className="flex flex-wrap justify-between gap-x-4">
            <dt className="text-conteudo-muted">{rotulo}</dt>
            <dd className="min-w-0 break-words text-conteudo">{valor || '—'}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
