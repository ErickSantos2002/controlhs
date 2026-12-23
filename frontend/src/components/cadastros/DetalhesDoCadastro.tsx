import { useEmailDoUsuario } from '../../hooks/useEmailDoUsuario';
import { useNomes } from '../../hooks/useNomes';
import { criacaoDo, nomeDo, perfilDo, TEXTOS, type Aba } from '../../lib/cadastros';
import { dataEHora } from '../../lib/datas';
import type { Categoria, Setor, Usuario } from '../../types/cadastros.types';
import { Ficha } from '../Ficha';
import { Button, Modal, ModalFooter } from '../ui';

interface DetalhesProps {
  aba: Aba;
  dado: Categoria | Setor | Usuario;
  aoFechar: () => void;
}

const EMAIL = { carregando: 'Carregando…', falhou: 'Não foi possível carregar', pronto: 'Não tem' };

export function DetalhesDoCadastro({ aba, dado, aoFechar }: DetalhesProps) {
  const nomes = useNomes();
  const pessoa = 'username' in dado ? dado : null;
  const lido = useEmailDoUsuario(pessoa?.id);
  return (
    <Modal open title={TEXTOS[aba].detalhe} onClose={aoFechar}>
      <div className="text-sm text-conteudo">
        <Ficha
          linhas={[
            ['Nome', nomeDo(dado)],
            ...('username' in dado
              ? ([
                  ['E-mail', lido.email || EMAIL[lido.estado]],
                  ['Perfil', perfilDo(dado)],
                  ['Setor', nomes.setor(dado.setor_id)],
                ] as [string, string][])
              : ([['Descrição', dado.descricao || '—']] as [string, string][])),
            ['ID', `#${dado.id}`],
            ['Criado em', dataEHora(criacaoDo(dado))],
            ...('username' in dado
              ? []
              : ([['Atualizado em', dataEHora(dado.atualizado_em)]] as [string, string][])),
          ]}
        />
      </div>
      <ModalFooter>
        <Button variant="secondary" onClick={aoFechar}>
          Fechar
        </Button>
      </ModalFooter>
    </Modal>
  );
}
