import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { FileUpload } from './FileUpload.jsx';

describe('FileUpload', () => {
  let originalCreateObjectURL;
  let originalRevokeObjectURL;

  beforeAll(() => {
    originalCreateObjectURL = globalThis.URL.createObjectURL;
    originalRevokeObjectURL = globalThis.URL.revokeObjectURL;
  });

  beforeEach(() => {
    globalThis.URL.createObjectURL = jest.fn((file) => `blob:mock-url-${file?.name || 'file'}`);
    globalThis.URL.revokeObjectURL = jest.fn();
  });

  afterAll(() => {
    globalThis.URL.createObjectURL = originalCreateObjectURL;
    globalThis.URL.revokeObjectURL = originalRevokeObjectURL;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('1. renderiza estado vazio com label, hint e botão de escolher arquivo', () => {
    render(
      <FileUpload label="PAP (Procedimento de Aula Prática)" hint="JPG, PNG ou PDF até 5 MB" />,
    );

    expect(screen.getByText('PAP (Procedimento de Aula Prática)')).toBeInTheDocument();
    expect(screen.getByText('JPG, PNG ou PDF até 5 MB')).toBeInTheDocument();
    expect(screen.getByText(/Arraste o arquivo aqui ou/i)).toBeInTheDocument();

    const chooseButton = screen.getByRole('button', {
      name: /escolher arquivo/i,
    });
    expect(chooseButton).toBeInTheDocument();

    const input = screen.getByLabelText(/PAP \(Procedimento de Aula Prática\)/i);
    expect(input).toBeInTheDocument();
    expect(input).toHaveAttribute('type', 'file');
  });

  it('2. seleção de arquivo válido via input dispara onChange com o objeto File', () => {
    const handleChange = jest.fn();
    render(<FileUpload label="PAP (Procedimento de Aula Prática)" onChange={handleChange} />);

    const file = new File(['conteúdo'], 'documento.pdf', {
      type: 'application/pdf',
    });
    const input = screen.getByLabelText(/PAP/i);

    fireEvent.change(input, { target: { files: [file] } });

    expect(handleChange).toHaveBeenCalledTimes(1);
    expect(handleChange).toHaveBeenCalledWith(file);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('3. seleção de arquivo com tipo inválido (ex.: text/plain) exibe erro e NÃO dispara onChange', () => {
    const handleChange = jest.fn();
    render(<FileUpload label="PAP (Procedimento de Aula Prática)" onChange={handleChange} />);

    const file = new File(['texto plano'], 'anotacoes.txt', {
      type: 'text/plain',
    });
    const input = screen.getByLabelText(/PAP/i);

    fireEvent.change(input, { target: { files: [file] } });

    expect(handleChange).not.toHaveBeenCalled();
    const alert = screen.getByRole('alert');
    expect(alert).toBeInTheDocument();
    expect(alert).toHaveTextContent('Tipo de arquivo não aceito. Envie JPG, PNG ou PDF.');
  });

  it('4. seleção de arquivo acima de maxSizeBytes exibe erro "O arquivo passa de X MB" e NÃO dispara onChange', () => {
    const handleChange = jest.fn();
    render(
      <FileUpload
        label="PAP (Procedimento de Aula Prática)"
        maxSizeBytes={5 * 1024 * 1024}
        onChange={handleChange}
      />,
    );

    const largeFile = new File(['x'.repeat(100)], 'livro-pesado.pdf', {
      type: 'application/pdf',
    });
    Object.defineProperty(largeFile, 'size', {
      value: 6 * 1024 * 1024,
    });

    const input = screen.getByLabelText(/PAP/i);
    fireEvent.change(input, { target: { files: [largeFile] } });

    expect(handleChange).not.toHaveBeenCalled();
    const alert = screen.getByRole('alert');
    expect(alert).toBeInTheDocument();
    expect(alert).toHaveTextContent('O arquivo passa de 5 MB.');
  });

  it('5. drop de arquivo válido na dropzone dispara onChange', () => {
    const handleChange = jest.fn();
    const { container } = render(
      <FileUpload label="PAP (Procedimento de Aula Prática)" onChange={handleChange} />,
    );

    const file = new File(['dados da imagem'], 'foto.png', {
      type: 'image/png',
    });
    const dropzone = container.querySelector('.ui-file-upload__dropzone');

    fireEvent.drop(dropzone, {
      dataTransfer: { files: [file] },
    });

    expect(handleChange).toHaveBeenCalledTimes(1);
    expect(handleChange).toHaveBeenCalledWith(file);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('6. drop de múltiplos arquivos seleciona o primeiro válido', () => {
    const handleChange = jest.fn();
    const { container } = render(
      <FileUpload label="PAP (Procedimento de Aula Prática)" onChange={handleChange} />,
    );

    const invalidFile = new File(['conteúdo'], 'relatorio.csv', {
      type: 'text/csv',
    });
    const validFile1 = new File(['pdf1'], 'procedimento.pdf', {
      type: 'application/pdf',
    });
    const validFile2 = new File(['png2'], 'laboratorio.png', {
      type: 'image/png',
    });

    const dropzone = container.querySelector('.ui-file-upload__dropzone');

    fireEvent.drop(dropzone, {
      dataTransfer: { files: [invalidFile, validFile1, validFile2] },
    });

    expect(handleChange).toHaveBeenCalledTimes(1);
    expect(handleChange).toHaveBeenCalledWith(validFile1);
  });

  it('7. arquivo selecionado exibe miniatura (para imagem) ou ícone (para PDF), nome e tamanho formatado', () => {
    const imageFile = new File(['bytes'], 'preview.png', {
      type: 'image/png',
    });
    Object.defineProperty(imageFile, 'size', {
      value: Math.round(1.2 * 1024 * 1024),
    });

    const { rerender } = render(
      <FileUpload label="PAP (Procedimento de Aula Prática)" value={imageFile} />,
    );

    // Miniatura de imagem
    const img = screen.getByRole('img', { name: 'preview.png' });
    expect(img).toBeInTheDocument();
    expect(img).toHaveAttribute('src', 'blob:mock-url-preview.png');
    expect(screen.getByText('preview.png')).toBeInTheDocument();
    expect(screen.getByText('1,2 MB')).toBeInTheDocument();

    // Arquivo PDF
    const pdfFile = new File(['bytes pdf'], 'roteiro.pdf', {
      type: 'application/pdf',
    });
    Object.defineProperty(pdfFile, 'size', {
      value: 450 * 1024,
    });

    rerender(<FileUpload label="PAP (Procedimento de Aula Prática)" value={pdfFile} />);

    expect(screen.getByTestId('file-icon-doc')).toBeInTheDocument();
    expect(screen.getByText('roteiro.pdf')).toBeInTheDocument();
    expect(screen.getByText('450 KB')).toBeInTheDocument();
  });

  it('8. clicar em "Remover" dispara onChange(null) e retorna o foco para o botão de escolher', () => {
    const handleChange = jest.fn();
    const file = new File(['conteúdo'], 'procedimento.pdf', {
      type: 'application/pdf',
    });

    function ControlledComponent() {
      const [currentFile, setCurrentFile] = useState(file);
      return (
        <FileUpload
          label="PAP (Procedimento de Aula Prática)"
          value={currentFile}
          onChange={(newFile) => {
            handleChange(newFile);
            setCurrentFile(newFile);
          }}
        />
      );
    }

    render(<ControlledComponent />);

    const removeButton = screen.getByRole('button', { name: /remover/i });
    fireEvent.click(removeButton);

    expect(handleChange).toHaveBeenCalledTimes(1);
    expect(handleChange).toHaveBeenCalledWith(null);

    const chooseButton = screen.getByRole('button', {
      name: /escolher arquivo/i,
    });
    expect(chooseButton).toHaveFocus();
  });

  it('9. revoga a URL criada (URL.revokeObjectURL) ao desmontar ou trocar de arquivo', () => {
    const file1 = new File(['1'], 'doc1.pdf', { type: 'application/pdf' });
    const file2 = new File(['2'], 'doc2.pdf', { type: 'application/pdf' });

    const { rerender, unmount } = render(
      <FileUpload label="PAP (Procedimento de Aula Prática)" value={file1} />,
    );

    expect(globalThis.URL.createObjectURL).toHaveBeenCalledWith(file1);

    // Troca de arquivo
    rerender(<FileUpload label="PAP (Procedimento de Aula Prática)" value={file2} />);

    expect(globalThis.URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-url-doc1.pdf');
    expect(globalThis.URL.createObjectURL).toHaveBeenCalledWith(file2);

    // Desmontagem
    unmount();
    expect(globalThis.URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-url-doc2.pdf');
  });

  it('10. prop disabled desabilita o botão e impede seleção', () => {
    const handleChange = jest.fn();
    const { container } = render(
      <FileUpload label="PAP (Procedimento de Aula Prática)" disabled onChange={handleChange} />,
    );

    const chooseButton = screen.getByRole('button', {
      name: /escolher arquivo/i,
    });
    expect(chooseButton).toBeDisabled();

    const input = screen.getByLabelText(/PAP/i);
    expect(input).toBeDisabled();

    const file = new File(['conteudo'], 'teste.pdf', {
      type: 'application/pdf',
    });
    fireEvent.change(input, { target: { files: [file] } });
    expect(handleChange).not.toHaveBeenCalled();

    const dropzone = container.querySelector('.ui-file-upload__dropzone');
    fireEvent.drop(dropzone, {
      dataTransfer: { files: [file] },
    });
    expect(handleChange).not.toHaveBeenCalled();
  });

  it('11. prop error externa é renderizada com role="alert" e ligada por aria-describedby', () => {
    render(
      <FileUpload
        label="PAP (Procedimento de Aula Prática)"
        error="Erro de validação do servidor"
      />,
    );

    const alert = screen.getByRole('alert');
    expect(alert).toBeInTheDocument();
    expect(alert).toHaveTextContent('Erro de validação do servidor');

    const chooseButton = screen.getByRole('button', {
      name: /escolher arquivo/i,
    });
    expect(chooseButton).toHaveAttribute('aria-describedby', expect.stringContaining(alert.id));
    expect(chooseButton).toHaveAttribute('aria-invalid', 'true');

    const input = screen.getByLabelText(/PAP/i);
    expect(input).toHaveAttribute('aria-describedby', expect.stringContaining(alert.id));
    expect(input).toHaveAttribute('aria-invalid', 'true');
  });

  it('12. renderiza indicador visual e semântico quando required for true', () => {
    render(<FileUpload label="PAP (Procedimento de Aula Prática)" required />);

    const input = screen.getByLabelText(/PAP \(Procedimento de Aula Prática\)/i);
    expect(input).toBeRequired();
    expect(screen.getByText('*')).toBeInTheDocument();
  });

  it('13. ativa e desativa destaque visual ao arrastar arquivos por cima (isDragging)', () => {
    const { container } = render(<FileUpload label="PAP (Procedimento de Aula Prática)" />);

    const dropzone = container.querySelector('.ui-file-upload__dropzone');
    expect(dropzone).not.toHaveClass('ui-file-upload__dropzone--dragging');

    fireEvent.dragEnter(dropzone, {
      dataTransfer: { items: [{ kind: 'file' }] },
    });
    expect(dropzone).toHaveClass('ui-file-upload__dropzone--dragging');

    fireEvent.dragLeave(dropzone);
    expect(dropzone).not.toHaveClass('ui-file-upload__dropzone--dragging');
  });

  it('14. botão "Ver" abre o arquivo em nova aba com window.open', () => {
    const openSpy = jest.spyOn(window, 'open').mockImplementation(() => null);
    const file = new File(['conteúdo'], 'documento.pdf', {
      type: 'application/pdf',
    });

    render(<FileUpload label="PAP (Procedimento de Aula Prática)" value={file} />);

    const viewButton = screen.getByRole('button', { name: /^ver$/i });
    fireEvent.click(viewButton);

    expect(openSpy).toHaveBeenCalledWith('blob:mock-url-documento.pdf', '_blank');
  });
});
