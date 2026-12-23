import { useEffect, useMemo } from 'react';
import { RefreshCw } from 'lucide-react';
import { Helmet } from 'react-helmet';
import { BarraDeFiltros } from '../components/BarraDeFiltros';
import { Barras } from '../components/painel/Barras';
import { Pendencias } from '../components/painel/Pendencias';
import {
  ativosEmMais,
  FiltrosAVista,
  MaisFiltros,
} from '../components/patrimonios/FiltrosDosBens';
import { EstadoDaLista } from '../components/PecasDaLista';
import { Button, KpiCard } from '../components/ui';
import { useBaixas } from '../context/BaixasContext';
import { usePatrimonios } from '../context/PatrimoniosContext';
import { useTransferencias } from '../context/TransferenciasContext';
import { useAuth } from '../hooks/useAuth';
import { useListaNoEndereco } from '../hooks/useListaNoEndereco';
import { useNomes } from '../hooks/useNomes';
import type { Ordem } from '../lib/filtros';
import { agrupar, contarPorStatus, FILTROS_DO_PAINEL, reaisCurto } from '../lib/painel';
import {
  CAMPOS_DE_ORDEM,
  depreciacaoDe,
  emReais,
  recortarBens,
  totalizar,
  VALIDOS_BENS,
  type CampoDeOrdem,
} from '../lib/patrimonios';
import { pendenciasDe } from '../lib/pendencias';
import type { Patrimonio } from '../types/patrimonios.types';

/** Não há lista aqui; só o filtro mora no endereço, com os nomes de Patrimônios. */
const SEM_ORDEM: Ordem<CampoDeOrdem> = { campo: 'id', direcao: 'asc' };
const TOP = 10;

const inteiro = (n: number) => n.toLocaleString('pt-BR');
const valorDe = (bem: Patrimonio) => bem.valor_atual ?? 0;

/** Valor abreviado no cartão, com o exato embaixo quando abreviou. */
function dinheiro(valor: number) {
  const value = reaisCurto(valor);
  const exato = emReais(valor);
  return { value, sub: value === exato ? undefined : exato };
}

export default function Dashboard() {
  const { user } = useAuth();
  const bens = usePatrimonios();
  const transf = useTransferencias();
  const baixas = useBaixas();
  const nomes = useNomes();
  const { patrimonios, categorias, setores, usuarios } = bens;

  // Os dados são compartilhados: ao entrar, busca de novo por trás. As duas já
  // atualizam os bens, e a carga em andamento é reaproveitada.
  const { atualizar: atualizarTransferencias } = transf;
  const { atualizar: atualizarBaixas } = baixas;
  useEffect(() => {
    void atualizarTransferencias();
    void atualizarBaixas();
  }, [atualizarTransferencias, atualizarBaixas]);

  function recarregar() {
    void bens.refreshData();
    void transf.atualizar();
    void baixas.atualizar();
  }

  const { filtros, diferentes, filtrar, limpar } = useListaNoEndereco({
    padrao: FILTROS_DO_PAINEL,
    validos: VALIDOS_BENS,
    campos: CAMPOS_DE_ORDEM,
    ordemPadrao: SEM_ORDEM,
  });
  const visiveis = useMemo(() => recortarBens(patrimonios, filtros), [patrimonios, filtros]);
  const totais = useMemo(() => totalizar(visiveis), [visiveis]);
  const porStatus = useMemo(() => contarPorStatus(visiveis), [visiveis]);

  const graficos = useMemo(() => {
    const porCategoria = new Map(categorias.map((c) => [c.id, c.nome]));
    const porSetor = new Map(setores.map((s) => [s.id, s.nome]));
    const porPessoa = new Map(usuarios.map((u) => [u.id, u.username]));
    return {
      valor: agrupar(visiveis, 'categoria_id', valorDe, porCategoria),
      setor: agrupar(visiveis, 'setor_id', () => 1, porSetor),
      depreciacao: agrupar(visiveis, 'categoria_id', depreciacaoDe, porCategoria),
      pessoa: agrupar(visiveis, 'responsavel_id', valorDe, porPessoa, TOP),
    };
  }, [visiveis, categorias, setores, usuarios]);

  const id = user?.id ?? 0;
  const role = user?.role ?? '';
  const pendencias = useMemo(() => {
    // O setor do cadastro, o mesmo que decide quem pode aprovar.
    const setorId = String(usuarios.find((u) => u.id === id)?.setor_id ?? '');
    return pendenciasDe(transf.transferencias, baixas.baixas, { id, role, setorId }, nomes);
  }, [transf.transferencias, baixas.baixas, usuarios, id, role, nomes]);
  // Só o Administrador decide baixa: para os outros, a falha dela não importa.
  const decideBaixa = role === 'Administrador';

  const emUso = [
    porStatus.manutencao > 0 && `${inteiro(porStatus.manutencao)} em manutenção`,
    porStatus.baixado > 0 &&
      `${inteiro(porStatus.baixado)} ${porStatus.baixado === 1 ? 'baixado' : 'baixados'}`,
  ].filter(Boolean);
  const ocupado = [bens, transf, baixas].some((c) => c.loading || c.atualizando);

  return (
    <div className="space-y-4 pb-16">
      <Helmet>
        <title>Dashboard | ControlHS</title>
      </Helmet>

      <BarraDeFiltros
        titulo={`Olá, ${user?.username ?? ''}.`}
        descricao="A situação dos bens da empresa."
        busca={filtros.busca}
        aoBuscar={(busca) => filtrar({ busca })}
        rotuloDaBusca="Buscar por ID, nome, descrição ou série"
        podeLimpar={diferentes.length > 0}
        aoLimpar={limpar}
        ativosEmMais={ativosEmMais(diferentes)}
        filtros={<FiltrosAVista filtros={filtros} filtrar={filtrar} />}
        maisFiltros={<MaisFiltros filtros={filtros} filtrar={filtrar} />}
        acoes={
          <Button
            variant="secondary"
            disabled={ocupado}
            icon={
              <RefreshCw size={16} aria-hidden="true" className={ocupado ? 'animate-spin' : ''} />
            }
            onClick={recarregar}
          >
            Atualizar
          </Button>
        }
      />

      <EstadoDaLista
        erro={bens.error}
        carregando={bens.loading}
        aoTentar={recarregar}
        vazio={
          visiveis.length > 0
            ? null
            : diferentes.length > 0
              ? 'Nenhum bem para mostrar com esses filtros.'
              : 'Nenhum bem para mostrar.'
        }
        numeros={
          <>
            <div
              role="group"
              aria-label="Números"
              className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
            >
              <KpiCard label="Total de bens" value={inteiro(totais.total)} />
              <KpiCard label="Valor atual" tone="primary" {...dinheiro(totais.valor)} />
              <KpiCard label="Depreciação" tone="warning" {...dinheiro(totais.depreciacao)} />
              <KpiCard
                label="Bens ativos"
                tone="success"
                value={inteiro(porStatus.ativo)}
                sub={emUso.join(', ') || undefined}
              />
            </div>
            <Pendencias
              itens={pendencias}
              carregando={transf.loading || (decideBaixa && baixas.loading)}
              erro={transf.error ?? (decideBaixa ? baixas.error : null)}
              aoTentar={recarregar}
            />
          </>
        }
      >
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
          <Barras titulo="Valor por categoria" itens={graficos.valor} formatar={emReais} />
          <Barras titulo="Bens por setor" itens={graficos.setor} formatar={inteiro} />
          <Barras
            titulo="Depreciação por categoria"
            itens={graficos.depreciacao}
            formatar={emReais}
          />
          <Barras
            titulo="Maiores valores por responsável"
            itens={graficos.pessoa}
            formatar={emReais}
          />
        </div>
      </EstadoDaLista>
    </div>
  );
}
