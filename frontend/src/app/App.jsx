import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { ForgotPasswordPage } from '@/pages/forgot-password';
import { LoginPage } from '@/pages/login';
import { RegisterPage } from '@/pages/register';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={
            <div style={{ padding: '2rem' }}>
              <h1>SERLabs - Frontend</h1>
              <p>O setup base com React Router DOM está funcionando perfeitamente!</p>
              <p>Em breve, adicionaremos aqui as páginas de Login e Calendário.</p>
            </div>
          }
        />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/esqueci-senha" element={<ForgotPasswordPage />} />
        <Route path="/registrar" element={<RegisterPage />} />
        <Route
          path="*"
          element={
            <div style={{ padding: '2rem' }}>
              <h1>404 - Página não encontrada</h1>
            </div>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
