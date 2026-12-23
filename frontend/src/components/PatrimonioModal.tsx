import { useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import toast from 'react-hot-toast';
import { usePatrimonios } from '../context/PatrimoniosContext';
import { mensagemDeErro } from '../lib/erros';
import type { Patrimonio, PatrimonioCreate, PatrimonioUpdate } from '../types/patrimonios.types';
import { SeletorDaLista } from './SeletorDaLista';
import { Alert, Button, Input, Modal, ModalFooter, SelectMenu, Textarea } from './ui';

interface JanelaProps {
  /** Nulo cadastra um bem novo. */
  bem: Patrimonio | null;
  aoFechar: () => void;
  aoSalvar: (bem: Patrimonio) => void;
}

/** Os números ficam como texto enquanto se digita: "0" e vazio são diferentes. */
interface Formulario {
  nome: string;
  descricao: string;
  numero_serie: string;
  status: NonNullable<Patrimonio['status']>;
  categoria_id?: number;
  setor_id?: number;
  responsavel_id?: number;
  data_aquisicao: string;
  valor_aquisicao: string;
  valor_atual: string;
}
type Erros = Partial<Record<keyof Formulario, string>>;

const STATUS = [
  { value: 'ativo', label: 'Ativo' },
  { value: 'manutencao', label: 'Em manutenção' },
  { value: 'baixado', label: 'Baixado' },
];

const inicial = (bem: Patrimonio | null): Formulario => ({
  nome: bem?.nome ?? '',
  descricao: bem?.descricao ?? '',
  numero_serie: bem?.numero_serie ?? '',
  status: bem?.status ?? 'ativo',
  categoria_id: bem?.categoria_id ?? undefined,
  setor_id: bem?.setor_id ?? undefined,
  responsavel_id: bem?.responsavel_id ?? undefined,
  data_aquisicao: bem?.data_aquisicao ?? '',
  valor_aquisicao: String(bem?.valor_aquisicao ?? ''),
  valor_atual: String(bem?.valor_atual ?? ''),
});

const paraGravar = (f: Formulario): PatrimonioCreate => ({
  ...f,
  nome: f.nome.trim(),
  valor_aquisicao: Number(f.valor_aquisicao),
  valor_atual: Number(f.valor_atual),
});

/**
 * Só o que mudou nesta janela. O bem pode ter sido transferido ou baixado por
 * outra pessoa com ela aberta: mandar tudo desfaria isso sem ninguém ver.
 */
function mudancas(form: Formulario, original: Formulario): PatrimonioUpdate {
  const antes = paraGravar(original);
  return Object.fromEntries(
    Object.entries(paraGravar(form)).filter(([c, v]) => v !== antes[c as keyof PatrimonioCreate]),
  );
}

/** Hoje no relógio da pessoa, em AAAA-MM-DD. */
const hoje = () => new Date().toLocaleDateString('sv-SE');

function validar(f: Formulario): Erros {
  const e: Erros = {};
  const aquisicao = Number(f.valor_aquisicao);
  const atual = Number(f.valor_atual);

  if (!f.nome.trim()) e.nome = 'Nome é obrigatório';
  else if (f.nome.trim().length < 3) e.nome = 'Nome deve ter no mínimo 3 caracteres';
  if (f.descricao.length > 500) e.descricao = 'Descrição deve ter no máximo 500 caracteres';
  if (!f.categoria_id) e.categoria_id = 'Categoria é obrigatória';
  if (!f.setor_id) e.setor_id = 'Setor é obrigatório';
  if (!f.responsavel_id) e.responsavel_id = 'Responsável é obrigatório';
  if (!f.data_aquisicao) e.data_aquisicao = 'Data de aquisição é obrigatória';
  else if (f.data_aquisicao > hoje())
    e.data_aquisicao = 'Data de aquisição não pode ser futura';
  if (!(aquisicao > 0)) e.valor_aquisicao = 'Valor de aquisição deve ser maior que zero';
  // Zero vale: é o bem totalmente depreciado.
  if (f.valor_atual === '' || !(atual >= 0))
    e.valor_atual = 'Valor atual é obrigatório e deve ser maior ou igual a zero';
  else if (aquisicao > 0 && atual > aquisicao)
    e.valor_atual = 'Valor atual não pode ser maior que o valor de aquisição';
  return e;
}

export function PatrimonioModal({ aberto, ...props }: JanelaProps & { aberto: boolean }) {
  // Montar a cada abertura já começa com o formulário limpo.
  return aberto ? <Janela key={props.bem?.id ?? 'novo'} {...props} /> : null;
}

function Janela({ bem, aoFechar, aoSalvar }: JanelaProps) {
  const { categorias, setores, usuarios, createPatrimonio, updatePatrimonio } = usePatrimonios();
  const [original] = useState(() => inicial(bem));
  const [form, setForm] = useState(original);
  const [erros, setErros] = useState<Erros>({});
  const [erroAoSalvar, setErroAoSalvar] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const pessoas = useMemo(() => usuarios.map((u) => ({ id: u.id, nome: u.username })), [usuarios]);

  const mudar = <C extends keyof Formulario>(campo: C, valor: Formulario[C]) => {
    setForm((f) => ({ ...f, [campo]: valor }));
    setErros((e) => ({ ...e, [campo]: undefined }));
  };
  const texto = (campo: 'nome' | 'descricao' | 'numero_serie' | 'data_aquisicao' | 'valor_aquisicao' | 'valor_atual') => ({
    value: form[campo],
    error: erros[campo],
    className: 'max-sm:text-base',
    onChange: (e: { target: { value: string } }) => mudar(campo, e.target.value),
  });

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    if (salvando) return;

    const novos = validar(form);
    setErros(novos);
    setErroAoSalvar(null);
    if (Object.keys(novos).length > 0) {
      // No celular o campo com erro pode estar fora da tela.
      requestAnimationFrame(() =>
        formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      );
      return;
    }

    const mudou = mudancas(form, original);
    if (bem && Object.keys(mudou).length === 0) {
      aoFechar();
      return;
    }
    setSalvando(true);
    try {
      const salvo = bem ? await updatePatrimonio(bem.id, mudou) : await createPatrimonio(paraGravar(form));
      toast.success(bem ? 'Patrimônio atualizado.' : 'Patrimônio cadastrado.');
      aoSalvar(salvo);
    } catch (err) {
      setErroAoSalvar(
        mensagemDeErro(err, `Não foi possível ${bem ? 'salvar' : 'cadastrar'} o patrimônio.`),
      );
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Modal
      open
      size="xl"
      title={bem ? 'Editar patrimônio' : 'Novo patrimônio'}
      onClose={() => {
        if (!salvando) aoFechar();
      }}
    >
      <form ref={formRef} onSubmit={salvar} noValidate className="space-y-4">
        {erroAoSalvar && <Alert variant="danger">{erroAoSalvar}</Alert>}

        <Input label="Nome *" {...texto('nome')} />
        <Textarea label="Descrição" rows={3} {...texto('descricao')} />

        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Número de série" placeholder="Ex.: SN123456" {...texto('numero_serie')} />
          <SelectMenu
            label="Status"
            options={STATUS}
            value={form.status}
            onChange={(v) => mudar('status', v as Formulario['status'])}
          />
          <SeletorDaLista
            rotulo="Categoria *"
            itens={categorias}
            valor={form.categoria_id}
            erro={erros.categoria_id}
            aoMudar={(id) => mudar('categoria_id', id)}
          />
          <SeletorDaLista
            rotulo="Setor *"
            itens={setores}
            valor={form.setor_id}
            erro={erros.setor_id}
            aoMudar={(id) => mudar('setor_id', id)}
          />
          <SeletorDaLista
            rotulo="Responsável *"
            itens={pessoas}
            valor={form.responsavel_id}
            erro={erros.responsavel_id}
            aoMudar={(id) => mudar('responsavel_id', id)}
          />
          <Input
            label="Data de aquisição *"
            type="date"
            max={hoje()}
            {...texto('data_aquisicao')}
          />
          <Input
            label="Valor de aquisição (R$) *"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            {...texto('valor_aquisicao')}
          />
          <Input
            label="Valor atual (R$) *"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            {...texto('valor_atual')}
          />
        </div>

        <ModalFooter>
          <Button type="button" variant="secondary" disabled={salvando} onClick={aoFechar}>
            Cancelar
          </Button>
          <Button type="submit" loading={salvando}>
            {bem ? 'Salvar' : 'Cadastrar'}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
