import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import toast from 'react-hot-toast';
import { mensagemDeErro } from '../lib/erros';
import { uploadAnexo } from '../services/controlapi';
import type { Anexo } from '../types/anexos.types';
import {
  ALLOWED_FILE_EXTENSIONS,
  MAX_FILE_SIZE_MB,
  TIPO_ANEXO_LABELS,
} from '../types/anexos.types';
import { Alert, Button, FileUpload, SelectMenu, Textarea } from './ui';

interface AnexoUploadProps {
  patrimonioId?: number;
  baixaId?: number;
  aoCancelar: () => void;
  aoEnviar: (anexo: Anexo) => void;
}

const EXTENSOES = ALLOWED_FILE_EXTENSIONS.map((e) => `.${e}`);
const TIPOS = Object.entries(TIPO_ANEXO_LABELS).map(([value, label]) => ({ value, label }));

export function AnexoUpload({ patrimonioId, baixaId, aoCancelar, aoEnviar }: AnexoUploadProps) {
  const [arquivos, setArquivos] = useState<File[]>([]);
  const [tipo, setTipo] = useState('outros');
  const [descricao, setDescricao] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [arquivo] = arquivos;
  const areaRef = useRef<HTMLDivElement>(null);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (!arquivo || enviando) return;

    const dados = new FormData();
    dados.append('file', arquivo);
    dados.append('tipo', tipo);
    if (descricao.trim()) dados.append('descricao', descricao.trim());
    if (baixaId) dados.append('baixa_id', String(baixaId));
    else if (patrimonioId) dados.append('patrimonio_id', String(patrimonioId));

    setEnviando(true);
    setErro(null);
    try {
      const novo: Anexo = await uploadAnexo(dados);
      toast.success('Anexo enviado.');
      aoEnviar(novo);
    } catch (err) {
      setErro(mensagemDeErro(err, 'Não foi possível enviar o arquivo. Tente novamente.'));
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="space-y-4 rounded-xl border border-borda bg-surface p-4">
      {erro && <Alert variant="danger">{erro}</Alert>}
      <div ref={areaRef} className="space-y-1.5">
        {/* Com um arquivo escolhido o kit ignoraria o segundo: remova para trocar. */}
        <FileUpload
          files={arquivos}
          onChange={setArquivos}
          accept={EXTENSOES}
          maxFiles={1}
          maxSizeMb={MAX_FILE_SIZE_MB}
          disabled={enviando || arquivos.length > 0}
        />
        <p className="text-xs text-conteudo-muted">
          Aceita {ALLOWED_FILE_EXTENSIONS.join(', ').toUpperCase()}.
        </p>
        {/* A área do kit só responde ao mouse; este botão atende o teclado. */}
        {!arquivo && (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={enviando}
            onClick={() =>
              areaRef.current?.querySelector<HTMLInputElement>('input[type="file"]')?.click()
            }
          >
            Escolher arquivo
          </Button>
        )}
      </div>
      <SelectMenu label="Tipo" options={TIPOS} value={tipo} onChange={setTipo} />
      <Textarea
        label="Descrição"
        rows={2}
        className="max-sm:text-base"
        value={descricao}
        onChange={(e) => setDescricao(e.target.value)}
      />
      <div className="flex justify-end gap-3">
        <Button type="button" variant="secondary" disabled={enviando} onClick={aoCancelar}>
          Cancelar
        </Button>
        <Button type="submit" loading={enviando} disabled={!arquivo}>
          Enviar
        </Button>
      </div>
    </form>
  );
}
