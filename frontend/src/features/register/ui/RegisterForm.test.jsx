import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { registerUser } from '../api/registerUser.js';
import { RegisterForm } from './RegisterForm.jsx';

jest.mock('../api/registerUser.js');

function setup() {
  const props = {
    loginPath: '/login',
    onBackFromFirstStep: jest.fn(),
    onRegistered: jest.fn(),
  };

  render(
    <MemoryRouter>
      <RegisterForm {...props} />
    </MemoryRouter>,
  );

  return props;
}

function fill(label, value) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function clickButton(name) {
  fireEvent.click(screen.getByRole('button', { name }));
}

function completeStepOne() {
  fill('Nome', 'Maria Souza');
  fill('Cargo', 'DOCENTE');
  clickButton('Confirmar');
}

function completeStepTwo() {
  fill('Email', 'maria@faculdade.edu.br');
  fill('Senha', 'senha-forte-123');
  fill('Confirmar senha', 'senha-forte-123');
  clickButton('Confirmar');
}

describe('RegisterForm', () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('começa na etapa de nome e cargo', () => {
    setup();

    expect(screen.getByRole('heading', { name: 'Registrar' })).toBeInTheDocument();
    expect(screen.getByLabelText('Nome')).toBeInTheDocument();
    expect(screen.getByLabelText('Cargo')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Já possui uma conta?' })).toHaveAttribute(
      'href',
      '/login',
    );
  });

  it('não avança com nome e cargo vazios e mostra os erros', () => {
    setup();

    clickButton('Confirmar');

    expect(screen.getByText('Informe seu nome completo.')).toBeInTheDocument();
    expect(screen.getByText('Selecione seu cargo.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Email')).not.toBeInTheDocument();
  });

  it('limpa o erro do campo quando a pessoa volta a digitar', () => {
    setup();

    clickButton('Confirmar');
    fill('Nome', 'Maria');

    expect(screen.queryByText('Informe seu nome completo.')).not.toBeInTheDocument();
  });

  it('bloqueia a etapa 2 com senhas diferentes', () => {
    setup();
    completeStepOne();

    fill('Email', 'maria@faculdade.edu.br');
    fill('Senha', 'senha-forte-123');
    fill('Confirmar senha', 'outra-senha-123');
    clickButton('Confirmar');

    expect(screen.getByText('As senhas não coincidem.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Código da Instituição')).not.toBeInTheDocument();
  });

  it('rejeita e-mail inválido e senha curta', () => {
    setup();
    completeStepOne();

    fill('Email', 'maria@');
    fill('Senha', '123');
    fill('Confirmar senha', '123');
    clickButton('Confirmar');

    expect(screen.getByText('Informe um e-mail válido.')).toBeInTheDocument();
    expect(screen.getByText('A senha precisa ter ao menos 8 caracteres.')).toBeInTheDocument();
  });

  it('volta para a etapa anterior mantendo o que foi digitado', () => {
    setup();
    completeStepOne();

    clickButton('Voltar');

    expect(screen.getByLabelText('Nome')).toHaveValue('Maria Souza');
    expect(screen.getByLabelText('Cargo')).toHaveValue('DOCENTE');
  });

  it('chama onBackFromFirstStep ao voltar na primeira etapa', () => {
    const { onBackFromFirstStep } = setup();

    clickButton('Voltar');

    expect(onBackFromFirstStep).toHaveBeenCalledTimes(1);
  });

  it('percorre as 3 etapas e envia o cadastro', async () => {
    registerUser.mockResolvedValue({});
    const { onRegistered } = setup();

    completeStepOne();
    completeStepTwo();
    fill('Código da Instituição', 'LAB-2026');
    clickButton('Registrar');

    await waitFor(() => expect(onRegistered).toHaveBeenCalledTimes(1));
    expect(registerUser).toHaveBeenCalledWith({
      nome: 'Maria Souza',
      cargo: 'DOCENTE',
      email: 'maria@faculdade.edu.br',
      senha: 'senha-forte-123',
      confirmarSenha: 'senha-forte-123',
      codigoInstituicao: 'LAB-2026',
    });
  });

  it('exige o código da instituição antes de enviar', () => {
    setup();
    completeStepOne();
    completeStepTwo();

    clickButton('Registrar');

    expect(screen.getByText('Informe o código da instituição.')).toBeInTheDocument();
    expect(registerUser).not.toHaveBeenCalled();
  });

  it('mostra o erro devolvido pela API e não sai da tela', async () => {
    registerUser.mockRejectedValue(new Error('Código da instituição inválido.'));
    const { onRegistered } = setup();

    completeStepOne();
    completeStepTwo();
    fill('Código da Instituição', 'ERRADO');
    clickButton('Registrar');

    expect(await screen.findByText('Código da instituição inválido.')).toBeInTheDocument();
    expect(onRegistered).not.toHaveBeenCalled();
  });
});
