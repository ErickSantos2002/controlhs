import { useRef, useState, type FormEvent } from 'react';

/**
 * O envio de um formulário de janela: confere os campos, põe o foco no primeiro
 * errado e não deixa o segundo clique gravar de novo.
 */
export function useGravacao<E extends object>() {
  const formRef = useRef<HTMLFormElement>(null);
  const [erros, setErros] = useState<Partial<E>>({});
  const [recusa, setRecusa] = useState<string | null>(null);
  const [gravando, setGravando] = useState(false);
  /** Vale já no segundo clique, antes de o botão ser desenhado desabilitado. */
  const emCurso = useRef(false);

  const mostrar = (novos: Partial<E>) => {
    setErros(novos);
    requestAnimationFrame(() =>
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
    );
  };

  /** `aoFalhar` devolve o campo culpado ou o texto da recusa. */
  const enviar =
    (validar: () => Partial<E>, gravar: () => Promise<void>, aoFalhar: (err: unknown) => Partial<E> | string) =>
    async (evento: FormEvent) => {
      evento.preventDefault();
      if (emCurso.current) return;
      setRecusa(null);
      const novos = validar();
      if (Object.keys(novos).length > 0) return mostrar(novos);
      setErros({});
      emCurso.current = true;
      setGravando(true);
      try {
        await gravar();
      } catch (err) {
        const culpa = aoFalhar(err);
        if (typeof culpa === 'string') setRecusa(culpa);
        else mostrar(culpa);
      } finally {
        emCurso.current = false;
        setGravando(false);
      }
    };

  const limpar = (campo: keyof E) => setErros((x) => ({ ...x, [campo]: undefined }));
  return { formRef, erros, recusa, gravando, enviar, limpar };
}
