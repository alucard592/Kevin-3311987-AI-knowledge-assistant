import request from 'supertest';
import { describe, it, expect, vi } from 'vitest';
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

describe('API principal en modo openrouter (transporte simulado)', () => {
  it.each(['structured', 'json_mode'])('bloquea cargos por solicitud en %s', async (mode) => {
    const model = 'test/model:free';
    const fakeFetch = vi.fn(async (url: string | URL) => {
      if (!String(url).endsWith('/models')) {
        throw new Error('No debe solicitar una generación');
      }

      return new Response(JSON.stringify({
        data: [{
          id: model,
          pricing: { prompt: '0', completion: '0', request: '0.01' },
          architecture: { input_modalities: ['text'], output_modalities: ['text'] },
          supported_parameters: ['structured_outputs', 'response_format'],
        }],
      }), { status: 200 });
    });

    vi.stubGlobal('fetch', fakeFetch);
    try {
      const openRouterApp = createApp(loadConfig({
        AI_EXECUTION_MODE: 'openrouter',
        OPENROUTER_API_KEY: 'test-api-key',
        OPENROUTER_MODEL: model,
      }));

      const response = await request(openRouterApp).post('/api/v1/extract')
        .send({ text: 'Desarrollar una API REST con Express.', mode });

      expect(response.status).toBe(422);
      expect(response.body.error.code).toBe('MODEL_NOT_FREE');
      expect(fakeFetch).toHaveBeenCalledOnce();
      expect(String(fakeFetch.mock.calls[0][0])).toMatch(/\/models$/);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('Precios JSON numéricos sin pérdida de precisión', () => {
  const model = 'test/model:free';
  const fields = ['prompt', 'completion', 'request'] as const;
  const modes = ['structured', 'json_mode'] as const;

  describe.each(modes)('modo %s', (mode) => {
    it.each(fields.flatMap(field =>
      ['1e-999', '-1e-999', '9.99e-9999', '0.0001e-999'].map(raw => ({ field, raw }))
    ))('rechaza $field = $raw antes de generar', async ({ field, raw }) => {
      const pricing = { prompt: '0', completion: '0', request: '0', [field]: '__RAW_PRICE__' };
      // Inyectar el literal en el JSON original, sin redondearlo con JSON.stringify.
      const catalog = JSON.stringify({
        data: [{
          id: model,
          pricing,
          architecture: { input_modalities: ['text'], output_modalities: ['text'] },
          supported_parameters: ['structured_outputs', 'response_format'],
        }],
      }).replace('"__RAW_PRICE__"', raw);

      const fakeFetch = vi.fn(async (url: string | URL) => {
        if (!String(url).endsWith('/models')) {
          throw new Error('No debe solicitar una generación');
        }
        return new Response(catalog, { status: 200 });
      });

      vi.stubGlobal('fetch', fakeFetch);
      try {
        const app = createApp(loadConfig({
          AI_EXECUTION_MODE: 'openrouter',
          OPENROUTER_API_KEY: 'test-api-key',
          OPENROUTER_MODEL: model,
        }));
        const response = await request(app).post('/api/v1/extract')
          .send({ text: 'Desarrollar una API REST con Express.', mode });

        expect(response.status).toBe(422);
        expect(response.body.error.code).toBe('MODEL_NOT_FREE');
        expect(fakeFetch).toHaveBeenCalledOnce();
        expect(String(fakeFetch.mock.calls[0][0])).toMatch(/\/models$/);
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it.each(['0', '-0', '0.000', '0e-999'])('acepta el cero numérico exacto %s', async (raw) => {
      const catalog = JSON.stringify({
        data: [{
          id: model,
          pricing: { prompt: '__ZERO__', completion: '__ZERO__', request: '__ZERO__' },
          architecture: { input_modalities: ['text'], output_modalities: ['text'] },
          supported_parameters: ['structured_outputs', 'response_format'],
        }],
      }).replaceAll('"__ZERO__"', raw);

      const fakeFetch = vi.fn(async (url: string | URL) => {
        if (String(url).endsWith('/models')) {
          return new Response(catalog, { status: 200 });
        }
        return new Response(JSON.stringify({
          choices: [{ message: { content: JSON.stringify({
            title: 'Actividad de prueba',
            summary: 'Implementar una API REST con Express.',
            topics: ['Express'],
            difficulty: 'media',
            estimatedHours: 3,
            deadline: null,
          }) } }],
        }), { status: 200 });
      });

      vi.stubGlobal('fetch', fakeFetch);
      try {
        const app = createApp(loadConfig({
          AI_EXECUTION_MODE: 'openrouter',
          OPENROUTER_API_KEY: 'test-api-key',
          OPENROUTER_MODEL: model,
        }));
        const response = await request(app).post('/api/v1/extract')
          .send({ text: 'Desarrollar una API REST con Express.', mode });

        expect(response.status).toBe(200);
        expect(response.body.mode).toBe(mode);
        expect(fakeFetch).toHaveBeenCalledTimes(2);
      } finally {
        vi.unstubAllGlobals();
      }
    });
  });
});

describe('Política de gratuidad de /ask (transporte simulado)', () => {
  const model = 'test/model:free';
  const fields = ['prompt', 'completion', 'request'] as const;

  it.each(fields.flatMap(field =>
    ['1e-999', '-1e-999', '0.01', '', '0x0', 'NaN'].map(price => ({ field, price }))
  ))('rechaza $field = $price antes de generar', async ({ field, price }) => {
    const fakeFetch = vi.fn(async (url: string | URL) => {
      if (!String(url).endsWith('/models')) {
        throw new Error('No debe solicitar una generación');
      }
      return new Response(JSON.stringify({
        data: [{
          id: model,
          pricing: { prompt: '0', completion: '0', request: '0', [field]: price },
          architecture: { input_modalities: ['text'], output_modalities: ['text'] },
        }],
      }), { status: 200 });
    });

    vi.stubGlobal('fetch', fakeFetch);
    try {
      const app = createApp(loadConfig({
        AI_EXECUTION_MODE: 'openrouter',
        OPENROUTER_API_KEY: 'test-api-key',
        OPENROUTER_MODEL: model,
      }));
      const response = await request(app).post('/api/v1/ask')
        .send({ question: '¿Qué es una API REST?' });

      expect(response.status).toBe(503);
      expect(response.body.error.code).toBe('FREE_MODEL_UNAVAILABLE');
      expect(fakeFetch).toHaveBeenCalledOnce();
      expect(String(fakeFetch.mock.calls[0][0])).toMatch(/\/models$/);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it.each(['0', '0.000', '0e-999'])('acepta cero exacto en cadena %s', async (price) => {
    const fakeFetch = vi.fn(async (url: string | URL) => {
      if (String(url).endsWith('/models')) {
        return new Response(JSON.stringify({
          data: [{
            id: model,
            pricing: { prompt: price, completion: price, request: price },
            architecture: { input_modalities: ['text'], output_modalities: ['text'] },
          }],
        }), { status: 200 });
      }
      return new Response(JSON.stringify({
        model,
        choices: [{ message: { content: 'Respuesta simulada.' } }],
      }), { status: 200 });
    });

    vi.stubGlobal('fetch', fakeFetch);
    try {
      const app = createApp(loadConfig({
        AI_EXECUTION_MODE: 'openrouter',
        OPENROUTER_API_KEY: 'test-api-key',
        OPENROUTER_MODEL: model,
      }));
      const response = await request(app).post('/api/v1/ask')
        .send({ question: '¿Qué es una API REST?' });

      expect(response.status).toBe(200);
      expect(response.body.data.answer).toBe('Respuesta simulada.');
      expect(fakeFetch).toHaveBeenCalledTimes(2);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
