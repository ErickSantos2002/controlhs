import { useCallback, useEffect, useMemo, useState } from 'react';
import { useInventario } from '../context/InventarioContext';
import { useNomes } from '../hooks/useNomes';
import { contarItens, mostrarIdDoBem } from '../lib/conferencia';
import { dataEHora } from '../lib/datas';
import { mensagemDeErro } from '../lib/erros';
import { escopoDe } from '../lib/inventarios';
import { getInventario } from '../services/controlapi';
import type { Inventario, InventarioComItens } from '../types/inventarios.types';
import { Carregando } from './Carregando';
import { Ficha } from './Ficha';
import { Numeros } from './PecasDaLista';
import { SeloDeStatus } from './SeloDeStatus';
import {
  Alert,
  Button,
  Modal,
  ModalFooter,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from './ui';

interface InventarioDetalhesProps {
  /** Nulo deixa a janela fechada. */
  inventario: Inventario | null;
  aoFechar: () => void;
  /** Sem a função, o botão de conferir não aparece. */
  aoConferir?: () => void;
  aoBaixar?: (inventario: InventarioComItens) => Promise<void>;
}

const COLUNAS = ['ID', 'Patrimônio', 'Nº de série', 'Situação', 'Observações'];

export default function InventarioDetalhes(props: InventarioDetalhesProps) {
  return props.inventario && <Janela {...props} daLista={props.inventario} />;
}

function Janela({
  daLista,
  aoFechar,
  aoConferir,
  aoBaixar,
}: InventarioDetalhesProps & { daLista: Inventario }) {
  const nomes = useNomes();
  const { atualizar } = useInventario();
  const { id, status } = daLista;
  const [completo, setCompleto] = useState<InventarioComItens | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [baixando, setBaixando] = useState(false);

  const carregar = useCallback(() => {
    let valendo = true;
    setErro(null);
    getInventario(id)
      .then((dados: InventarioComItens) => {
        if (!valendo) return;
        setCompleto(dados);
        if (dados.status !== status) void atualizar();
      })
      .catch((err: unknown) => {
        if (!valendo) return;
        setErro(mensagemDeErro(err, 'Não foi possível carregar o inventário.'));
        // Outra pessoa pode ter excluído: a lista atrás está velha.
        void atualizar();
      });
    return () => {
      valendo = false;
    };
  }, [id, status, atualizar]);
  useEffect(() => carregar(), [carregar]);

  // O que acabou de vir da API vale mais que a linha da lista.
  const inv = completo ?? daLista;
  const itens = useMemo(
    () => [...(completo?.itens ?? [])].sort((a, b) => a.patrimonio_id - b.patrimonio_id),
    [completo],
  );
  const numeros = contarItens(itens);

  return (
    <Modal open size="xl" title={`Inventário #${id}`} onClose={aoFechar}>
      <div className="space-y-5 text-sm text-conteudo">
        <SeloDeStatus dominio="inventario" status={inv.status} />
        <Ficha
          linhas={[
            ['Título', inv.titulo],
            ['Descrição', inv.descricao],
            ['Tipo', escopoDe(inv, nomes)],
            ['Responsável', nomes.pessoa(inv.responsavel_id)],
            ['Início', dataEHora(inv.data_inicio)],
            ['Fim', inv.data_fim && dataEHora(inv.data_fim)],
          ]}
        />

        {erro ? (
          <Alert variant="danger">
            <p>{erro}</p>
            <Button size="sm" variant="secondary" className="mt-3" onClick={() => carregar()}>
              Tentar novamente
            </Button>
          </Alert>
        ) : !completo ? (
          <Carregando />
        ) : (
          <>
            <Numeros
              rotulo="Números do inventário"
              itens={[
                ['Total', String(numeros.total_itens)],
                ['Encontrados', String(numeros.encontrados)],
                ['Não encontrados', String(numeros.nao_encontrados)],
                ['Divergências', String(numeros.divergencias)],
                ['Conferidos', String(numeros.conferidos)],
                ['Pendentes', String(numeros.pendentes)],
              ]}
            />
            {itens.length === 0 ? (
              <p className="text-conteudo-muted">Este inventário não tem itens.</p>
            ) : (
              // Rola sozinha: com centenas de itens, os botões ficariam longe.
              // `tabIndex` deixa rolar pelo teclado.
              <div
                role="region"
                aria-label="Itens do inventário"
                tabIndex={0}
                className="max-h-96 overflow-y-auto rounded-xl border border-borda focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action"
              >
                <Table>
                  <TableHead>
                    <tr>
                      {COLUNAS.map((c) => (
                        <TableHeaderCell key={c} className="!px-3 !tracking-normal">
                          {c}
                        </TableHeaderCell>
                      ))}
                    </tr>
                  </TableHead>
                  <TableBody>
                    {itens.map((i) => (
                      <TableRow key={i.id}>
                        <TableCell muted className="!px-3 tabular-nums">
                          {mostrarIdDoBem(i.patrimonio_id)}
                        </TableCell>
                        <TableCell className="min-w-36 break-words !px-3">
                          {i.patrimonio?.nome || '—'}
                        </TableCell>
                        <TableCell className="!px-3">{i.patrimonio?.numero_serie || '—'}</TableCell>
                        <TableCell className="!px-3">
                          <SeloDeStatus dominio="itemInventario" status={i.situacao} />
                        </TableCell>
                        <TableCell className="min-w-36 max-w-64 whitespace-pre-line break-words !px-3">
                          {i.observacoes || '—'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </>
        )}

        <ModalFooter className="flex-wrap">
          <Button type="button" variant="secondary" onClick={aoFechar}>
            Fechar
          </Button>
          {aoConferir && inv.status === 'em_andamento' && (
            <Button type="button" onClick={aoConferir}>
              Conferir
            </Button>
          )}
          {aoBaixar && completo?.status === 'concluido' && (
            <Button
              type="button"
              loading={baixando}
              onClick={async () => {
                setBaixando(true);
                await aoBaixar(completo);
                setBaixando(false);
              }}
            >
              Baixar PDF
            </Button>
          )}
        </ModalFooter>
      </div>
    </Modal>
  );
}
