import request from 'supertest';
import { describe, it, expect } from 'vitest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/env.js';

const config = loadConfig({ AI_EXECUTION_MODE: 'mock' });
const app = createApp(config);

describe('API principal en modo mock', () => {
  it('responde a health', async () => {
    const response = await request(app).get('/health');
    expect(response.status).toBe(200);
    expect(response.body.mode).toBe('mock');
  });

  it('responde a ask', async () => {
    const response = await request(app).post('/api/v1/ask')
      .send({ question: '¿Qué es una API REST?' });
    expect(response.status).toBe(200);
    expect(response.body.data.mode).toBe('mock');
  });

  it('rechaza una pregunta inválida sin bloquearse', async () => {
    const response = await request(app).post('/api/v1/ask').send({ question: '' });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('maneja un fallo asíncrono del generador', async () => {
    const failingApp = createApp(config, async () => { throw new Error('test'); });
    const response = await request(failingApp).post('/api/v1/ask')
      .send({ question: 'Pregunta válida' });
    expect(response.status).toBe(500);
  });

  it.each(['structured', 'json_mode'])('registra extract (%s)', async (mode) => {
    const response = await request(app).post('/api/v1/extract')
      .send({ text: 'Desarrollar una API REST con Express.', mode });
    expect(response.status).toBe(200);
    expect(response.body.model).toBe('mock/extraction');
    expect(response.body.mode).toBe(mode);
    expect(response.body.usage).toBeNull();
  });

  it('rechaza una extracción inválida', async () => {
    const response = await request(app).post('/api/v1/extract').send({ text: 'Hola' });
    expect(response.status).toBe(400);
  });
});
