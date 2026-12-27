import React from 'react';
import { beforeEach, afterEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from './App';
import api from './services/api';

vi.mock('./services/api', () => ({
  default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() },
}));

beforeEach(() => {
  window.history.replaceState({}, '', '/');
  localStorage.clear();
  vi.resetAllMocks();
});
afterEach(cleanup);

describe('migrated dashboard routes', () => {
  test('navigates from login to registration', async () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Faça seu logon' })).toBeTruthy();
    fireEvent.click(screen.getByRole('link', { name: 'Não tenho cadastro' }));
    expect(await screen.findByRole('heading', { name: 'Cadastro' })).toBeTruthy();
  });

  test('logs in, loads the profile and opens the new incident form', async () => {
    api.post.mockResolvedValue({ data: { name: 'Test NGO' } });
    api.get.mockResolvedValue({ data: [] });
    render(<App />);
    fireEvent.change(screen.getByPlaceholderText('Sua ID'), { target: { value: 'test-id' } });
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByText('Bem vindo, Test NGO')).toBeTruthy();
    expect(api.post).toHaveBeenCalledWith('sessions', { id: 'test-id' });
    expect(localStorage.getItem('ongId')).toBe('test-id');
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('profile', { headers: { Authorization: 'test-id' } }));
    fireEvent.click(screen.getByRole('link', { name: 'Cadastrar novo caso' }));
    expect(await screen.findByRole('heading', { name: 'Cadastro novo caso' })).toBeTruthy();
  });
});
