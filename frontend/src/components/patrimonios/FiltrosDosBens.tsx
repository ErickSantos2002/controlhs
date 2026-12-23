import { useMemo } from 'react';
import { usePatrimonios } from '../../context/PatrimoniosContext';
import type { FiltroEspecial, FiltrosDeBens } from '../../lib/patrimonios';
import { SeletorDaLista } from '../SeletorDaLista';
import { STATUS } from '../SeloDeStatus';
import { Input, SelectMenu } from '../ui';

/** Os filtros de bens, iguais em Patrimônios e no Dashboard. */
interface Props {
  filtros: FiltrosDeBens;
  filtrar: (mudanca: Partial<FiltrosDeBens>) => void;
}

const OPCOES_DE_STATUS = [
  { value: 'todos', label: 'Todos os status' },
  ...Object.entries(STATUS.patrimonio).map(([value, { rotulo }]) => ({ value, label: rotulo })),
];

const PERSONALIZADOS: { value: FiltroEspecial; label: string }[] = [
  { value: 'nenhum', label: 'Nenhum' },
  { value: 'antigos', label: 'Bens acima de 5 anos' },
  { value: 'depreciados', label: 'Totalmente depreciados' },
  { value: 'em_alta', label: 'Com alto valor residual' },
];

const EM_MAIS: (keyof FiltrosDeBens)[] = ['responsavel', 'de', 'ate', 'especial'];

/** Quantos dos escondidos em "Mais filtros" estão ativos. */
export const ativosEmMais = (diferentes: (keyof FiltrosDeBens)[]) =>
  diferentes.filter((c) => EM_MAIS.includes(c)).length;

/** Filtro por ID: `'todos'` é o seletor vazio. */
const porId = ({ filtros, filtrar }: Props, nome: 'categoria' | 'setor' | 'responsavel') => ({
  valor: filtros[nome] === 'todos' ? undefined : Number(filtros[nome]),
  aoMudar: (escolhido?: number) => filtrar({ [nome]: escolhido ? String(escolhido) : 'todos' }),
});

export function FiltrosAVista(props: Props) {
  const { categorias, setores } = usePatrimonios();
  return (
    <>
      <div>
        <SeletorDaLista
          rotulo="Categoria"
          variante="filter"
          vazio="Todas as categorias"
          itens={categorias}
          {...porId(props, 'categoria')}
        />
      </div>
      <div>
        <SeletorDaLista
          rotulo="Setor"
          variante="filter"
          vazio="Todos os setores"
          itens={setores}
          {...porId(props, 'setor')}
        />
      </div>
      <div>
        <SelectMenu
          aria-label="Status"
          options={OPCOES_DE_STATUS}
          value={props.filtros.status}
          onChange={(status) => props.filtrar({ status })}
        />
      </div>
    </>
  );
}

export function MaisFiltros({
  travarResponsavel = false,
  ...props
}: Props & { travarResponsavel?: boolean }) {
  const { filtros, filtrar } = props;
  const { usuarios } = usePatrimonios();
  const pessoas = useMemo(() => usuarios.map((u) => ({ id: u.id, nome: u.username })), [usuarios]);
  return (
    <>
      <SeletorDaLista
        rotulo="Responsável"
        vazio="Todos os responsáveis"
        itens={pessoas}
        desabilitado={travarResponsavel}
        {...porId(props, 'responsavel')}
      />
      <Input
        label="Adquirido de"
        type="date"
        className="max-sm:text-base"
        value={filtros.de}
        onChange={(e) => filtrar({ de: e.target.value })}
      />
      <Input
        label="Adquirido até"
        type="date"
        className="max-sm:text-base"
        value={filtros.ate}
        onChange={(e) => filtrar({ ate: e.target.value })}
      />
      <SelectMenu
        label="Personalizado"
        options={PERSONALIZADOS}
        value={filtros.especial}
        onChange={(v) => filtrar({ especial: v as FiltroEspecial })}
      />
    </>
  );
}
