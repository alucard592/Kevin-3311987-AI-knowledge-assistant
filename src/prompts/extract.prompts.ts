export interface PromptMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export function buildExtractionMessages(
  text: string
): PromptMessage[] {
  return [
    {
      role: "system",
      content:
        "Eres un asistente que extrae una actividad educativa a partir de un texto. " +
        "Responde únicamente con JSON válido, sin texto adicional. " +
        "Incluye title, summary, topics, difficulty, estimatedHours y deadline. " +
        "Difficulty debe ser baja, media, alta o no_especificada. " +
        "No inventes datos: usa null para horas o fechas desconocidas y YYYY-MM-DD para fechas.",
    },
    { role: "user", content: text },
  ];
}
