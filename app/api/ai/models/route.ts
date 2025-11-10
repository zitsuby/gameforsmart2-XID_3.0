import { NextResponse } from "next/server";

// Daftar model AI yang tersedia
const availableModels = {
  // Gemini models hidden from UI - only used as fallback
  gemini: {}, // Empty for UI, but backend still has access
  
  openrouter: {
    "z-ai/glm-4.5-air:free": {
      maxTokens: 8000,
      description: "GLM-4.5 Air gratis dari Zhipu AI melalui OpenRouter - cepat, akurat, dan gratis",
      recommended: true,
      provider: "openrouter",
      cost: "free",
      contextLength: 128000
    },
    "deepseek/deepseek-chat": {
      maxTokens: 64000,
      description: "DeepSeek Chat - Model powerful untuk percakapan dan reasoning dengan context window besar",
      recommended: true,
      provider: "openrouter",
      cost: "paid",
      contextLength: 64000
    }
  }
};

// Gemini models - kept for backend fallback only (not shown in UI)
const geminiModelsInternal = {
  "auto": {
    maxTokens: 0,
    description: "Otomatis memilih model terbaik berdasarkan kebutuhan token",
    recommended: true,
    provider: "gemini"
  },
  "gemini-2.0-flash": {
    maxTokens: 8000,
    description: "Model cepat dengan performa baik untuk tugas umum",
    recommended: true,
    provider: "gemini"
  },
  "gemini-2.5-pro": {
    maxTokens: 16000,
    description: "Model premium dengan kapasitas token tinggi dan akurasi terbaik",
    recommended: false,
    provider: "gemini"
  },
  "gemini-2.5-flash": {
    maxTokens: 12000,
    description: "Model cepat versi terbaru dengan kapasitas token lebih tinggi",
    recommended: true,
    provider: "gemini"
  },
  "gemini-2.5-flash-lite": {
    maxTokens: 6000,
    description: "Model ringan untuk tugas sederhana dengan limit token rendah",
    recommended: false,
    provider: "gemini"
  }
};

export async function GET() {
  try {
    return NextResponse.json({
      models: availableModels, // Only OpenRouter models (Gemini hidden)
        default: "z-ai/glm-4.5-air:free",
      recommendations: {
        "small_quiz": "z-ai/glm-4.5-air:free", // <= 10 pertanyaan
        "medium_quiz": "deepseek/deepseek-chat", // 11-25 pertanyaan  
        "large_quiz": "deepseek/deepseek-chat", // 26-50 pertanyaan
        "huge_quiz": "deepseek/deepseek-chat"   // > 50 pertanyaan
      },
      info: "Gemini models tersedia sebagai automatic fallback jika OpenRouter models tidak tersedia"
    });
  } catch (error) {
    console.error("Error getting models:", error);
    return NextResponse.json(
      { error: "Gagal mengambil daftar model" },
      { status: 500 }
    );
  }
}
