import {
  ArrowLeftRight,
  ClipboardCheck,
  FolderCog,
  LayoutDashboard,
  Package,
  PackageX,
  ScrollText,
  type LucideIcon,
} from 'lucide-react';

export interface ItemDoMenu {
  rotulo: string;
  para: string;
  icone: LucideIcon;
}

export interface GrupoDoMenu {
  rotulo: string;
  itens: ItemDoMenu[];
}

/**
 * O menu do sistema, no computador e no celular. Esconder o Log é conveniência:
 * quem protege é a API (e a rota, em `router.tsx`).
 */
export function gruposDoMenu(perfil: string | undefined): GrupoDoMenu[] {
  return [
    {
      rotulo: 'Principal',
      itens: [
        { rotulo: 'Dashboard', para: '/dashboard', icone: LayoutDashboard },
        { rotulo: 'Patrimônios', para: '/patrimonios', icone: Package },
      ],
    },
    {
      rotulo: 'Movimentação',
      itens: [
        { rotulo: 'Transferências', para: '/transferencias', icone: ArrowLeftRight },
        { rotulo: 'Baixas', para: '/baixas', icone: PackageX },
        { rotulo: 'Inventário', para: '/inventarios', icone: ClipboardCheck },
      ],
    },
    {
      rotulo: 'Administração',
      itens: [
        { rotulo: 'Cadastros', para: '/cadastros', icone: FolderCog },
        ...(perfil === 'Administrador'
          ? [{ rotulo: 'Log de Auditoria', para: '/logs', icone: ScrollText }]
          : []),
      ],
    },
  ];
}
