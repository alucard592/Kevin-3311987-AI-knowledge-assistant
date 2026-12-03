# AI Knowledge Assistant

API REST modular por capas para consultas de conocimiento y extracción estructurada.

## Ejecución local

Requisitos: Node.js 20 o superior y npm.

```bash
npm ci
npm run build
npm start
```

Por defecto utiliza `mock` en `http://127.0.0.1:3000`, sin claves ni llamadas a IA externa. Para personalizar la configuración, copia `.env.example` a `.env`.

## Pruebas rápidas

- `GET /health`
- `POST /api/v1/ask` con `{"question":"¿Qué es una API REST?"}`
- `POST /api/v1/extract` con `{"text":"Desarrollar una API REST con Express.","mode":"structured"}`

En modo mock ambos módulos devuelven respuestas simuladas, no inferencias reales.
Para inferencia real configura `AI_EXECUTION_MODE=openrouter`, una clave y un ID de modelo gratuito terminado en `:free` que cumpla la validación del catálogo. El modo `local` está disponible para consultas `/ask` mediante Ollama; la extracción local aún no está implementada.

## Verificación

```bash
npm run typecheck
npm test
```

Contratos de API: `docs/openapi.json` y `docs/module2.openapi.json`.
