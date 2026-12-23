import { useState } from 'react';
import { Download, FileText, Image, Loader2, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { usePatrimonios } from '../context/PatrimoniosContext';
import { dataEHora } from '../lib/datas';
import { downloadAnexo } from '../services/controlapi';
import type { Anexo } from '../types/anexos.types';
import { getFilenameFromPath, TIPO_ANEXO_LABELS } from '../types/anexos.types';
import { Badge, Button } from './ui';

interface AnexosListProps {
  anexos: Anexo[];
  aoExcluir: (anexo: Anexo) => void;
}

export function AnexosList({ anexos, aoExcluir }: AnexosListProps) {
  const { usuarios } = usePatrimonios();
  const [baixando, setBaixando] = useState<number | null>(null);

  async function baixar(anexo: Anexo) {
    setBaixando(anexo.id);
    try {
      await downloadAnexo(anexo.id, getFilenameFromPath(anexo.caminho_arquivo));
    } catch {
      // O motivo vem dentro de um blob; não há texto para mostrar.
      toast.error('Não foi possível baixar o arquivo.');
    } finally {
      setBaixando(null);
    }
  }

  return (
    <ul className="space-y-2">
      {anexos.map((anexo) => {
        const nome = getFilenameFromPath(anexo.caminho_arquivo);
        const Icone = anexo.tipo === 'foto' ? Image : FileText;
        const quem = usuarios.find((u) => u.id === anexo.enviado_por)?.username;
        return (
          <li
            key={anexo.id}
            className="flex items-start gap-3 rounded-xl border border-borda bg-surface p-3"
          >
            <Icone className="mt-0.5 h-5 w-5 shrink-0 text-conteudo-muted" aria-hidden />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="break-all text-sm font-medium text-conteudo-heading">{nome}</span>
                <Badge>{TIPO_ANEXO_LABELS[anexo.tipo] ?? 'Outros'}</Badge>
              </div>
              {anexo.descricao && (
                <p className="break-words text-sm text-conteudo">{anexo.descricao}</p>
              )}
              <p className="text-xs text-conteudo-muted">
                {dataEHora(anexo.criado_em)}
                {quem && ` · ${quem}`}
              </p>
            </div>
            <div className="flex shrink-0 gap-1">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                aria-label={`Baixar ${nome}`}
                disabled={baixando === anexo.id}
                onClick={() => void baixar(anexo)}
              >
                {baixando === anexo.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <Download className="h-4 w-4" aria-hidden />
                )}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                aria-label={`Excluir ${nome}`}
                onClick={() => aoExcluir(anexo)}
              >
                <Trash2 className="h-4 w-4 text-on-tint-danger" aria-hidden />
              </Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
