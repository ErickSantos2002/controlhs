import { Badge, type BadgeProps } from './ui';

interface Aparencia {
  rotulo: string;
  variante: NonNullable<BadgeProps['variant']>;
}

/** Rótulo e cor de cada situação do sistema. O único lugar que decide isso. */
export const STATUS = {
  inventario: {
    em_andamento: { rotulo: 'Em andamento', variante: 'info' },
    concluido: { rotulo: 'Concluído', variante: 'success' },
    cancelado: { rotulo: 'Cancelado', variante: 'muted' },
  },
  itemInventario: {
    pendente: { rotulo: 'Pendente', variante: 'muted' },
    encontrado: { rotulo: 'Encontrado', variante: 'success' },
    nao_encontrado: { rotulo: 'Não encontrado', variante: 'danger' },
    divergencia: { rotulo: 'Divergência', variante: 'warning' },
    conferido: { rotulo: 'Conferido', variante: 'info' },
  },
  patrimonio: {
    ativo: { rotulo: 'Ativo', variante: 'success' },
    manutencao: { rotulo: 'Em manutenção', variante: 'warning' },
    baixado: { rotulo: 'Baixado', variante: 'muted' },
  },
  transferencia: {
    pendente: { rotulo: 'Pendente', variante: 'warning' },
    aprovada: { rotulo: 'Aprovada', variante: 'info' },
    concluida: { rotulo: 'Concluída', variante: 'success' },
    rejeitada: { rotulo: 'Rejeitada', variante: 'danger' },
  },
  baixa: {
    pendente: { rotulo: 'Pendente', variante: 'warning' },
    aprovada: { rotulo: 'Aprovada', variante: 'success' },
    rejeitada: { rotulo: 'Rejeitada', variante: 'danger' },
  },
} as const satisfies Record<string, Record<string, Aparencia>>;

interface SeloDeStatusProps {
  dominio: keyof typeof STATUS;
  status: string;
}

export function SeloDeStatus({ dominio, status }: SeloDeStatusProps) {
  const conhecidos: Record<string, Aparencia> = STATUS[dominio];
  const { rotulo, variante } = conhecidos[status] ?? { rotulo: status, variante: 'muted' };
  return (
    <Badge variant={variante} className="whitespace-nowrap">
      {rotulo}
    </Badge>
  );
}
