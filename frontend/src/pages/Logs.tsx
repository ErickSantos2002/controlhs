import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Helmet } from 'react-helmet';
import { BarraDeFiltros } from '../components/BarraDeFiltros';
import { Ficha } from '../components/Ficha';
import { EstadoDaLista } from '../components/PecasDaLista';
import {
  Button,
  Card,
  Modal,
  ModalFooter,
  Pagination,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '../components/ui';
import { useListaNoEndereco } from '../hooks/useListaNoEndereco';
import { LOGS_POR_PAGINA, useLogs } from '../hooks/useLogs';
import { dataEHora } from '../lib/datas';
import type { Ordem } from '../lib/filtros';
import { nomeDaAcao, nomeDaEntidade } from '../lib/logs';
import type { Log } from '../types/logs.types';

const PADRAO = { busca: '' };
const VALIDOS = { busca: () => true };
// A API entrega do mais novo ao mais antigo, e não há outra ordem.
const CAMPOS = ['data'] as const;
const ORDEM: Ordem<'data'> = { campo: 'data', direcao: 'desc' };

const idDe = (log: Log) => (log.entidade_id === null ? '—' : `#${log.entidade_id}`);
const quemDe = (log: Log) => log.usuario ?? 'Sistema';

export default function Logs() {
  const { filtros, pedida, filtrar, irPara, limpar } = useListaNoEndereco({
    padrao: PADRAO,
    validos: VALIDOS,
    campos: CAMPOS,
    ordemPadrao: ORDEM,
  });
  const { busca } = filtros;
  const { logs, total, pagina, carregando, atualizando, erro, atualizar } = useLogs(busca, pedida);
  const [aberto, setAberto] = useState<Log | null>(null);

  return (
    <div className="space-y-4 pb-16">
      <Helmet>
        <title>Log de Auditoria | ControlHS</title>
      </Helmet>

      <BarraDeFiltros
        titulo="Log de Auditoria"
        descricao="O que foi feito no sistema, por quem e quando."
        busca={busca}
        aoBuscar={(texto) => filtrar({ busca: texto })}
        rotuloDaBusca="Buscar por ação, entidade ou usuário"
        filtros={null}
        ativosEmMais={0}
        podeLimpar={!!busca}
        aoLimpar={limpar}
        acoes={
          <Button
            variant="ghost"
            disabled={carregando || atualizando}
            icon={
              <RefreshCw
                size={16}
                aria-hidden="true"
                className={carregando || atualizando ? 'animate-spin' : ''}
              />
            }
            onClick={() => void atualizar()}
          >
            Atualizar
          </Button>
        }
      />

      <EstadoDaLista
        erro={erro}
        carregando={carregando}
        aoTentar={() => void atualizar()}
        vazio={
          total > 0
            ? null
            : busca
              ? 'Nenhum registro para mostrar com essa busca.'
              : 'Nenhum registro no log.'
        }
      >
        <Card padding="none" className="overflow-hidden">
          <Table>
            <TableHead>
              <tr>
                {['Ação', 'Entidade', 'ID', 'Usuário', 'Data'].map((c) => (
                  <TableHeaderCell key={c} className="!px-2 !tracking-normal">
                    {c}
                  </TableHeaderCell>
                ))}
              </tr>
            </TableHead>
            <TableBody>
              {logs.map((log) => (
                // Sem `clickable`: o teclado entra pelo botão da ação.
                <TableRow
                  key={log.id}
                  className="cursor-pointer hover:bg-surface-elevated"
                  onClick={() => setAberto(log)}
                >
                  <TableCell className="min-w-40 max-w-sm !px-2">
                    <button
                      type="button"
                      className="max-w-full break-words text-left font-medium text-conteudo-heading hover:underline"
                      onClick={(e) => {
                        e.stopPropagation();
                        setAberto(log);
                      }}
                    >
                      {nomeDaAcao(log.acao)}
                    </button>
                  </TableCell>
                  <TableCell className="!px-2">{nomeDaEntidade(log.entidade)}</TableCell>
                  <TableCell muted className="!px-2 tabular-nums">
                    {idDe(log)}
                  </TableCell>
                  <TableCell className="max-w-xs break-words !px-2">{quemDe(log)}</TableCell>
                  <TableCell className="whitespace-nowrap !px-2 tabular-nums">
                    {dataEHora(log.criado_em)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination
            className="p-3"
            page={pagina}
            pageSize={LOGS_POR_PAGINA}
            total={total}
            itemLabel="registros"
            onPageChange={irPara}
          />
        </Card>
      </EstadoDaLista>

      {aberto && <Detalhes log={aberto} aoFechar={() => setAberto(null)} />}
    </div>
  );
}

function Detalhes({ log, aoFechar }: { log: Log; aoFechar: () => void }) {
  return (
    <Modal open size="lg" title="Detalhes do registro" onClose={aoFechar}>
      <div className="space-y-4 text-sm text-conteudo">
        <Ficha
          linhas={[
            ['Ação', nomeDaAcao(log.acao)],
            ['Entidade', nomeDaEntidade(log.entidade)],
            ['ID', idDe(log)],
            ['Usuário', quemDe(log)],
            ['Data', dataEHora(log.criado_em)],
          ]}
        />
        <section className="space-y-2">
          <h3 className="font-semibold text-conteudo-heading">O que foi gravado</h3>
          {log.detalhes ? (
            <pre className="whitespace-pre-wrap rounded-xl border border-borda bg-surface-elevated p-4 text-xs [overflow-wrap:anywhere]">
              {JSON.stringify(log.detalhes, null, 2)}
            </pre>
          ) : (
            <p className="text-conteudo-muted">Este registro não guardou detalhes.</p>
          )}
        </section>
      </div>
      <ModalFooter>
        <Button variant="secondary" onClick={aoFechar}>
          Fechar
        </Button>
      </ModalFooter>
    </Modal>
  );
}
