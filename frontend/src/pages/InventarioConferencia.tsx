import {
  useCallback,
  useDeferredValue,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { ArrowLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import { Helmet } from 'react-helmet';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Carregando } from '../components/Carregando';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ItemDaConferencia } from '../components/inventarios/ItemDaConferencia';
import { SeloDeStatus, STATUS } from '../components/SeloDeStatus';
import { Alert, Button, Input, SelectMenu, Textarea } from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { useConferencia } from '../hooks/useConferencia';
import { lerIdDoBem, mostrarIdDoBem, recortarItens, type Recorte } from '../lib/conferencia';
import { plural } from '../lib/utils';
import type { ItemInventario, ItemInventarioUpdate, SituacaoItem } from '../types/inventarios.types';

const SITUACOES = [
  { value: 'todos', label: 'Todas as situações' },
  ...Object.entries(STATUS.itemInventario).map(([value, { rotulo }]) => ({ value, label: rotulo })),
];

const NENHUM: ReadonlySet<number> = new Set();

const nomeDoBem = (item: ItemInventario) =>
  `${mostrarIdDoBem(item.patrimonio_id)} ${item.patrimonio?.nome ?? ''}`.trim();

/** O que não gravou, para o aviso: "Divergência", "observação" ou os dois. */
const oQueFalhou = ({ situacao, observacoes }: ItemInventarioUpdate) =>
  [
    situacao && STATUS.itemInventario[situacao].rotulo,
    observacoes !== undefined && 'observação',
  ]
    .filter(Boolean)
    .join(' e ');

const mudou = (item: ItemInventario, rascunho: string | undefined) =>
  rascunho !== undefined && rascunho.trim() !== (item.observacoes ?? '');

/** A `key` faz cada sessão começar do zero ao trocar de endereço. */
export default function InventarioConferencia() {
  const { id } = useParams();
  return <Conferencia key={id} id={Number(id)} />;
}

function Conferencia({ id }: { id: number }) {
  const navigate = useNavigate();
  // A lista de onde se veio, com os filtros; aberta pelo link, a lista inteira.
  const { state } = useLocation();
  const lista = (state as { lista?: string } | null)?.lista ?? '/inventarios';
  const { user } = useAuth();
  const conferencia = useConferencia(id);
  const { inventario, numeros, gravando, falhas, marcar, salvarObservacao, esquecerObservacao } =
    conferencia;

  const [busca, setBusca] = useState('');
  const [situacao, setSituacao] = useState<Recorte['situacao']>('todos');
  const [bemLido, setBemLido] = useState<number | null>(null);
  const [foraDaSessao, setForaDaSessao] = useState<number | null>(null);
  const [fixados, setFixados] = useState(NENHUM);
  const [rascunhos, setRascunhos] = useState<Record<number, string>>({});
  /** Bens deixados para trás, no "Próximo", com observação por salvar. */
  const [deixados, setDeixados] = useState(NENHUM);
  const [janela, setJanela] = useState<'finalizar' | 'cancelar' | null>(null);
  const [observacaoFinal, setObservacaoFinal] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const campo = useRef<HTMLInputElement>(null);

  const itens = useMemo(() => inventario?.itens ?? [], [inventario]);
  // Com centenas de itens, a lista espera um instante para a digitação não travar.
  const buscaDaLista = useDeferredValue(busca);
  const visiveis = useMemo(
    () => recortarItens(itens, { busca: buscaDaLista, situacao, bemLido, fixados }),
    [itens, buscaDaLista, situacao, bemLido, fixados],
  );

  // O valor de agora, para quem termina depois de uma espera.
  const atual = useRef({ bemLido, rascunhos, falhas });
  useLayoutEffect(() => {
    atual.current = { bemLido, rascunhos, falhas };
  });

  const buscar = useCallback((texto: string) => {
    setBusca(texto);
    setBemLido(null);
    setForaDaSessao(null);
    setFixados(NENHUM);
  }, []);

  const filtrar = (nova: Recorte['situacao']) => {
    setSituacao(nova);
    setBemLido(null);
    setFixados(NENHUM);
  };

  /** Fim de um bem no fluxo do leitor: pronto para a próxima etiqueta. */
  const avancar = useCallback(() => {
    buscar('');
    campo.current?.focus();
  }, [buscar]);

  /** Enter no campo. É assim que o leitor de código de barras termina. */
  const lerEtiqueta = (e: FormEvent) => {
    e.preventDefault();
    const lido = lerIdDoBem(campo.current?.value ?? '');
    if (lido === null) return;
    const existe = itens.some((i) => i.patrimonio_id === lido);
    setBemLido(existe ? lido : null);
    setForaDaSessao(existe ? null : lido);
    // Selecionado, o texto é trocado pela próxima leitura em vez de emendar nela.
    campo.current?.select();
  };

  const aoRascunhar = useCallback(
    (itemId: number, texto: string | undefined) => {
      setRascunhos(({ [itemId]: _anterior, ...outros }) =>
        texto === undefined ? outros : { ...outros, [itemId]: texto },
      );
      if (texto === undefined) esquecerObservacao(itemId);
    },
    [esquecerObservacao],
  );

  const aoMarcar = useCallback(
    (item: ItemInventario, nova: SituacaoItem) => {
      void marcar(item.id, nova);
      setFixados((s) => new Set(s).add(item.id));
      if (nova === 'divergencia') {
        setRascunhos((r) => ({ [item.id]: item.observacoes ?? '', ...r }));
      } else if (
        atual.current.bemLido === item.patrimonio_id &&
        // Escreveu e não salvou: avançar esconderia o texto.
        !mudou(item, atual.current.rascunhos[item.id])
      ) {
        avancar();
      }
    },
    [marcar, avancar],
  );

  const aoSalvarObservacao = useCallback(
    async (item: ItemInventario, texto: string) => {
      if (!(await salvarObservacao(item.id, texto))) return;
      // Se a pessoa continuou escrevendo durante a gravação, o texto novo fica.
      setRascunhos((r) => {
        if (r[item.id] !== texto) return r;
        const { [item.id]: _salvo, ...outros } = r;
        return outros;
      });
      // Só avança se ainda está neste bem (pode já ter lido outro) e se a
      // situação dele gravou.
      const { bemLido: lido, falhas: pendentes } = atual.current;
      if (lido === item.patrimonio_id && !pendentes.get(item.id)?.situacao) avancar();
    },
    [salvarObservacao, avancar],
  );

  if (conferencia.carregando) return <Carregando />;
  if (!inventario)
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <Alert variant="danger">{conferencia.erro}</Alert>
        <Button to={lista} variant="secondary">
          Voltar para Inventários
        </Button>
      </div>
    );

  const aberta = inventario.status === 'em_andamento';
  const podeEditar =
    aberta && ['administrador', 'gerente'].includes(user?.role?.toLowerCase() ?? '');
  const respondidos = numeros.total_itens - numeros.pendentes;
  const naoGravados = itens.filter((i) => falhas.has(i.id));
  const naoSalvos = itens.filter((i) => mudou(i, rascunhos[i.id]));
  // Na tela, a caixa aberta já mostra o texto; o aviso é para o que ficou longe.
  const esquecidos = naoSalvos.filter((i) => deixados.has(i.id) || !visiveis.includes(i));
  const lido = itens.find((i) => i.patrimonio_id === bemLido);
  const esperaProximo =
    podeEditar && lido && (lido.situacao === 'divergencia' || rascunhos[lido.id] !== undefined);

  const proximo = () => {
    if (lido) {
      if (mudou(lido, rascunhos[lido.id])) setDeixados((s) => new Set(s).add(lido.id));
      else aoRascunhar(lido.id, undefined);
    }
    avancar();
  };

  const encerrar = async () => {
    setOcupado(true);
    const finalizando = janela === 'finalizar';
    const deuCerto = finalizando
      ? await conferencia.finalizar(observacaoFinal)
      : await conferencia.cancelar();
    setOcupado(false);
    if (!deuCerto) return;
    toast.success(finalizando ? 'Inventário finalizado.' : 'Inventário cancelado.');
    navigate(lista);
  };

  return (
    // O respiro de baixo deixa o último item sair de trás do botão da Central.
    <div className="mx-auto max-w-5xl space-y-4 pb-16">
      <Helmet>
        <title>{`${inventario.titulo} | ControlHS`}</title>
      </Helmet>

      <Button
        to={lista}
        variant="ghost"
        className="-ml-4 min-h-11"
        icon={<ArrowLeft size={16} aria-hidden="true" />}
      >
        Voltar para Inventários
      </Button>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="min-w-0 break-words text-xl font-semibold text-conteudo-heading">
              {inventario.titulo}
            </h1>
            {!aberta && <SeloDeStatus dominio="inventario" status={inventario.status} />}
          </div>
          {inventario.descricao && (
            <p className="mt-1 break-words text-sm text-conteudo-muted">{inventario.descricao}</p>
          )}
        </div>
        {podeEditar && (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              className="min-h-11"
              disabled={gravando.size > 0}
              onClick={() => setJanela('cancelar')}
            >
              Cancelar inventário
            </Button>
            <Button
              className="min-h-11"
              disabled={gravando.size > 0}
              onClick={() => {
                setJanela('finalizar');
                void conferencia.atualizar();
              }}
            >
              Finalizar
            </Button>
          </div>
        )}
      </header>

      <section
        aria-label="Andamento"
        className="space-y-3 rounded-xl border border-borda bg-surface p-4"
      >
        <p className="text-sm font-medium text-conteudo-heading">
          {numeros.total_itens} {plural(numeros.total_itens, 'item', 'itens')} · {respondidos} com
          resposta
        </p>
        <div
          role="progressbar"
          aria-label="Itens com resposta"
          aria-valuemin={0}
          aria-valuemax={numeros.total_itens}
          aria-valuenow={respondidos}
          className="h-2 overflow-hidden rounded-full bg-surface-elevated"
        >
          <div
            className="h-full rounded-full bg-action transition-[width]"
            style={{ width: `${(respondidos / (numeros.total_itens || 1)) * 100}%` }}
          />
        </div>
        <dl className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {[
            ['Encontrados', numeros.encontrados],
            ['Não encontrados', numeros.nao_encontrados],
            ['Divergências', numeros.divergencias],
            ['Conferidos', numeros.conferidos],
            ['Pendentes', numeros.pendentes],
          ].map(([rotulo, valor]) => (
            <div key={rotulo} className="flex gap-1.5">
              <dt className="text-conteudo-muted">{rotulo}</dt>
              <dd className="font-semibold text-conteudo-heading">{valor}</dd>
            </div>
          ))}
        </dl>
      </section>

      {naoGravados.length > 0 && (
        <div data-falhas>
          <Alert variant="danger" title="Não gravou. Tente de novo em:">
            <ul>
              {naoGravados.map((i) => (
                <li key={i.id} className="break-words">
                  {nomeDoBem(i)}: {oQueFalhou(falhas.get(i.id)!)}
                </li>
              ))}
            </ul>
          </Alert>
        </div>
      )}

      {esquecidos.length > 0 && (
        <div data-nao-salvos>
          <Alert variant="warning" title="Observação escrita e não salva em:">
            <ul>
              {esquecidos.map((i) => (
                <li key={i.id} className="break-words">
                  {nomeDoBem(i)}
                </li>
              ))}
            </ul>
          </Alert>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <form role="search" className="flex-1" onSubmit={lerEtiqueta}>
          <Input
            ref={campo}
            type="search"
            label="Ler etiqueta ou buscar"
            placeholder="ID, nome ou série"
            enterKeyHint="search"
            autoComplete="off"
            // 16px no celular: abaixo disso o iPhone dá zoom ao focar o campo.
            className="min-h-11 max-sm:text-base"
            value={busca}
            onChange={(e) => buscar(e.target.value)}
          />
        </form>
        <div className="sm:w-56">
          <SelectMenu
            label="Situação"
            className="min-h-11"
            value={situacao}
            options={SITUACOES}
            onChange={(v) => filtrar(v as Recorte['situacao'])}
          />
        </div>
      </div>

      {foraDaSessao !== null && (
        <Alert variant="warning">O bem {foraDaSessao} não está neste inventário.</Alert>
      )}

      <section aria-label="Itens do inventário" className="space-y-3">
        <h2 className="text-base font-semibold text-conteudo-heading">Itens ({visiveis.length})</h2>
        <ul className="space-y-3">
          {visiveis.map((item) => (
            <ItemDaConferencia
              key={item.id}
              item={item}
              podeEditar={podeEditar}
              gravando={gravando.has(item.id)}
              rascunho={rascunhos[item.id]}
              aoMarcar={aoMarcar}
              aoRascunhar={aoRascunhar}
              aoSalvarObservacao={aoSalvarObservacao}
            />
          ))}
        </ul>
        {esperaProximo && (
          <Button variant="secondary" fullWidth className="min-h-11" onClick={proximo}>
            Próximo
          </Button>
        )}
        {itens.length === 0 ? (
          <p className="py-8 text-center text-sm text-conteudo-muted">
            Este inventário não tem itens.
          </p>
        ) : (
          visiveis.length === 0 &&
          foraDaSessao === null && (
            <div className="space-y-3 py-8 text-center text-sm text-conteudo-muted">
              <p>Nenhum item com esta busca ou situação.</p>
              <Button
                variant="secondary"
                onClick={() => {
                  setSituacao('todos');
                  avancar();
                }}
              >
                Limpar
              </Button>
            </div>
          )
        )}
      </section>

      <ConfirmDialog
        aberto={janela === 'finalizar'}
        titulo="Finalizar inventário?"
        rotuloConfirmar="Finalizar inventário"
        rotuloCancelar="Voltar"
        ocupado={ocupado}
        aoConfirmar={encerrar}
        aoFechar={() => setJanela(null)}
      >
        <p>Depois de finalizado, os itens não podem mais ser alterados.</p>
        {numeros.pendentes > 0 && (
          <Alert variant="warning" live={false}>
            {numeros.pendentes}{' '}
            {plural(
              numeros.pendentes,
              'item ainda está pendente.',
              'itens ainda estão pendentes.',
            )}
          </Alert>
        )}
        {naoSalvos.length > 0 && (
          <Alert variant="warning" live={false} title="Observação escrita e não salva em:">
            <ul>
              {naoSalvos.map((i) => (
                <li key={i.id} className="break-words">
                  {nomeDoBem(i)}
                </li>
              ))}
            </ul>
          </Alert>
        )}
        <Textarea
          label="Observação final (opcional)"
          rows={3}
          value={observacaoFinal}
          onChange={(e) => setObservacaoFinal(e.target.value)}
        />
      </ConfirmDialog>

      <ConfirmDialog
        aberto={janela === 'cancelar'}
        titulo="Cancelar inventário?"
        rotuloConfirmar="Cancelar inventário"
        rotuloCancelar="Voltar"
        perigo
        ocupado={ocupado}
        aoConfirmar={encerrar}
        aoFechar={() => setJanela(null)}
      >
        <p>A conferência é encerrada e não pode ser reaberta.</p>
      </ConfirmDialog>
    </div>
  );
}
