import type { StructuredGenerator } from './openRouter-structured.js';

// Respuesta simulada: no llama a un modelo ni interpreta el texto.
export function createMockStructuredGenerator(): StructuredGenerator {
  return {
    async generate() {
      return {
        model: 'mock/extraction',
        usage: null,
        content: JSON.stringify({
          title: 'Actividad de demostración (mock)',
          summary: 'Respuesta simulada para comprobar el contrato de extracción.',
          topics: [],
          difficulty: 'no_especificada',
          estimatedHours: null,
          deadline: null,
        }),
      };
    },
  };
}
