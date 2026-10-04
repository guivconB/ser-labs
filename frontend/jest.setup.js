// Polyfill: o ambiente jsdom do Jest não expõe TextEncoder/TextDecoder, mas o React Router 7 precisa deles.
import { TextDecoder, TextEncoder } from 'node:util';

Object.assign(globalThis, { TextEncoder, TextDecoder });

// Adiciona matchers como toBeInTheDocument(), toHaveTextContent(), etc.
import '@testing-library/jest-dom';
