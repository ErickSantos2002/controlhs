import { useCallback, useEffect, useState } from 'react';
import { Paperclip } from 'lucide-react';
import toast from 'react-hot-toast';
import { mensagemDeErro } from '../lib/erros';
import { deleteAnexo, listAnexos } from '../services/controlapi';
import type { Anexo } from '../types/anexos.types';
import { getFilenameFromPath } from '../types/anexos.types';
import { AnexosList } from './AnexosList';
import { AnexoUpload } from './AnexoUpload';
import { ConfirmDialog } from './ConfirmDialog';
import { Alert, Button, Spinner } from './ui';

/** Um dos dois: a API recusa anexo de bem e de baixa ao mesmo tempo. */
interface AnexosSectionProps {
  patrimonioId?: number;
  baixaId?: number;
  /** Avisa quando a pergunta de excluir abre e fecha, para a janela de baixo ignorar o Esc. */
  aoAbrirJanela?: (aberta: boolean) => void;
}

/** Anexos de um bem ou de uma baixa. Trocar de dono recomeça do zero. */
export function AnexosSection(props: AnexosSectionProps) {
  return <Secao key={`${props.patrimonioId}/${props.baixaId}`} {...props} />;
}

function Secao({ patrimonioId, baixaId, aoAbrirJanela }: AnexosSectionProps) {
  const [anexos, setAnexos] = useState<Anexo[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [aExcluir, setAExcluir] = useState<Anexo | null>(null);
  const [excluindo, setExcluindo] = useState(false);

  const carregar = useCallback(async () => {
    setErro(null);
    try {
      setAnexos(
        await listAnexos(baixaId ? { baixa_id: baixaId } : { patrimonio_id: patrimonioId }),
      );
    } catch (err) {
      setErro(mensagemDeErro(err, 'Não foi possível carregar os anexos.'));
    }
  }, [patrimonioId, baixaId]);

  useEffect(() => void carregar(), [carregar]);

  const perguntando = aExcluir !== null;
  useEffect(() => aoAbrirJanela?.(perguntando), [perguntando, aoAbrirJanela]);

  async function excluir(anexo: Anexo) {
    setExcluindo(true);
    try {
      await deleteAnexo(anexo.id);
      setAnexos((lista) => lista && lista.filter((a) => a.id !== anexo.id));
      setAExcluir(null);
      toast.success('Anexo excluído.');
    } catch (err) {
      toast.error(mensagemDeErro(err, 'Não foi possível excluir o anexo.'));
    } finally {
      setExcluindo(false);
    }
  }

  if (erro)
    return (
      <Alert variant="danger">
        <p>{erro}</p>
        <Button size="sm" variant="secondary" className="mt-3" onClick={() => void carregar()}>
          Tentar novamente
        </Button>
      </Alert>
    );
  if (!anexos)
    return (
      <div className="flex justify-center p-8">
        <Spinner />
      </div>
    );

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-base font-semibold text-conteudo-heading">
          <Paperclip className="h-4 w-4 text-conteudo-muted" aria-hidden />
          {anexos.length === 0
            ? 'Anexos'
            : `${anexos.length} ${anexos.length === 1 ? 'anexo' : 'anexos'}`}
        </h3>
        {!enviando && (
          <Button type="button" size="sm" variant="secondary" onClick={() => setEnviando(true)}>
            Adicionar anexo
          </Button>
        )}
      </div>

      {enviando && (
        <AnexoUpload
          patrimonioId={patrimonioId}
          baixaId={baixaId}
          aoCancelar={() => setEnviando(false)}
          aoEnviar={(novo) => {
            setAnexos((lista) => [novo, ...(lista ?? [])]);
            setEnviando(false);
          }}
        />
      )}

      {anexos.length > 0 ? (
        <AnexosList anexos={anexos} aoExcluir={setAExcluir} />
      ) : (
        !enviando && (
          <p className="rounded-xl border border-dashed border-borda-control p-8 text-center text-sm text-conteudo-muted">
            Nenhum anexo. Adicione a nota fiscal, o manual ou fotos.
          </p>
        )
      )}

      <ConfirmDialog
        aberto={perguntando}
        titulo="Excluir anexo"
        rotuloConfirmar="Excluir anexo"
        perigo
        ocupado={excluindo}
        aoConfirmar={() => aExcluir && void excluir(aExcluir)}
        aoFechar={() => setAExcluir(null)}
      >
        <p className="break-words">
          Excluir "{aExcluir && getFilenameFromPath(aExcluir.caminho_arquivo)}"? O arquivo é apagado
          do servidor. Não dá para desfazer.
        </p>
      </ConfirmDialog>
    </section>
  );
}
