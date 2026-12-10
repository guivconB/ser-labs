import { fireEvent, render, screen, within } from '@testing-library/react';
import { DataTable } from './index.js';

const COLUMNS = [
  { key: 'nome', header: 'Nome', sortable: true },
  { key: 'perfil', header: 'Perfil', sortable: true },
  {
    key: 'acoes',
    header: 'Ações',
    render: (row) => (
      <button type="button" onClick={() => row.onAction?.(row)}>
        Ação {row.id}
      </button>
    ),
  },
];

const ROWS = [
  { id: 1, nome: 'Carlos', perfil: 'Docente' },
  { id: 2, nome: 'Ana', perfil: 'Técnico' },
  { id: 3, nome: 'Bruno', perfil: 'Coordenação' },
  { id: 4, nome: 'Diana', perfil: 'Docente' },
];

describe('DataTable', () => {
  it('renderiza cabeçalhos com scope="col" e ordena colunas ao clicar', () => {
    render(<DataTable caption="Lista de usuários" columns={COLUMNS} data={ROWS} />);

    const headers = screen.getAllByRole('columnheader');
    headers.forEach((th) => expect(th).toHaveAttribute('scope', 'col'));

    const sortNome = screen.getByRole('button', { name: 'Nome' });
    fireEvent.click(sortNome);

    const bodyRowsAsc = screen.getAllByRole('row').slice(1);
    expect(within(bodyRowsAsc[0]).getByText('Ana')).toBeInTheDocument();
    expect(headers[0]).toHaveAttribute('aria-sort', 'ascending');

    fireEvent.click(sortNome);
    const bodyRowsDesc = screen.getAllByRole('row').slice(1);
    expect(within(bodyRowsDesc[0]).getByText('Diana')).toBeInTheDocument();
    expect(headers[0]).toHaveAttribute('aria-sort', 'descending');
  });

  it('exibe estado vazio quando não há registros', () => {
    render(
      <DataTable
        columns={COLUMNS}
        data={[]}
        emptyTitle="Sem registros"
        emptyDescription="Tente ajustar os filtros."
      />,
    );

    expect(screen.getByText('Sem registros')).toBeInTheDocument();
    expect(screen.getByText('Tente ajustar os filtros.')).toBeInTheDocument();
  });

  it('suporta paginação local e navegação entre páginas', () => {
    render(<DataTable columns={COLUMNS} data={ROWS} pagination={{ pageSize: 2 }} />);

    expect(screen.getByText('Mostrando 1–2 de 4')).toBeInTheDocument();
    expect(screen.getByText('Carlos')).toBeInTheDocument();
    expect(screen.queryByText('Bruno')).not.toBeInTheDocument();

    const btnPrev = screen.getByRole('button', { name: 'Anterior' });
    const btnNext = screen.getByRole('button', { name: 'Próxima' });
    expect(btnPrev).toBeDisabled();

    btnNext.focus();
    fireEvent.click(btnNext);
    expect(screen.getByText('Mostrando 3–4 de 4')).toBeInTheDocument();
    expect(screen.getByText('Bruno')).toBeInTheDocument();
    expect(btnNext).toBeDisabled();
    // Foco não deve cair no body quando Próxima vira disabled
    expect(btnPrev).toHaveFocus();
  });

  it('dispara onRowClick por clique e por Enter/Espaço, ignorando botões internos', () => {
    const onRowClick = jest.fn();
    const onAction = jest.fn();
    const rows = [{ id: 1, nome: 'Carlos', perfil: 'Docente', onAction }];

    render(<DataTable columns={COLUMNS} data={rows} onRowClick={onRowClick} />);

    // Clique em botão interno não dispara onRowClick
    fireEvent.click(screen.getByRole('button', { name: 'Ação 1' }));
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onRowClick).not.toHaveBeenCalled();

    const dataRow = screen.getAllByRole('row')[1];
    fireEvent.click(dataRow);
    expect(onRowClick).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(dataRow, { key: 'Enter' });
    expect(onRowClick).toHaveBeenCalledTimes(2);

    fireEvent.keyDown(dataRow, { key: ' ' });
    expect(onRowClick).toHaveBeenCalledTimes(3);
  });

  it('exibe estado de carregamento quando loading=true', () => {
    render(<DataTable columns={COLUMNS} data={[]} loading loadingLabel="Buscando auditoria…" />);
    expect(screen.getByRole('status')).toHaveTextContent('Buscando auditoria…');
  });
});
