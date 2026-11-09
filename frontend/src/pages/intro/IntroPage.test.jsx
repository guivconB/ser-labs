import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { IntroPage } from './IntroPage.jsx';

function renderIntro() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<IntroPage />} />
        <Route path="/login" element={<h1>Tela de login</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('IntroPage', () => {
  it('mostra o título e o subtítulo', () => {
    renderIntro();
    expect(screen.getByRole('heading', { name: 'SERLABS' })).toBeInTheDocument();
    expect(screen.getByText('Sistema de Agendamento de Laboratórios')).toBeInTheDocument();
  });

  it('Entrar e Técnico levam para o login', () => {
    renderIntro();
    expect(screen.getByRole('link', { name: 'Entrar' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'Técnico' })).toHaveAttribute('href', '/login');
  });

  it('clicar em Entrar abre o login', () => {
    renderIntro();
    fireEvent.click(screen.getByRole('link', { name: 'Entrar' }));
    expect(screen.getByRole('heading', { name: 'Tela de login' })).toBeInTheDocument();
  });

  it('as imagens decorativas não aparecem para leitores de tela', () => {
    renderIntro();
    // alt="" tira a imagem da árvore de acessibilidade
    expect(screen.queryAllByRole('img')).toHaveLength(0);
  });
});
