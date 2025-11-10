# 🔄 AI Fallback System - Token Exhaustion Handling

## Overview

Sistem fallback komprehensif untuk menangani kondisi ketika model AI mengalami rate limiting, token exhaustion, atau masalah lainnya. Sistem akan secara otomatis mencoba model alternatif sampai menemukan yang berfungsi.

## ✨ Features Implemented

### 1. Multi-Model Priority Chain
- **Smart Selection**: Prioritas berdasarkan cost dan efficiency
- **Free-First Policy**: Selalu coba model gratis dulu
- **Automatic Escalation**: Naik ke paid model jika diperlukan

### 2. Comprehensive Error Handling
- **Rate Limit Detection**: HTTP 429 dan keyword detection
- **Quota Exhaustion**: Mendeteksi berbagai variasi error message
- **Provider Switching**: Auto-switch antar provider (OpenRouter ↔ Gemini)

### 3. Transparency & Monitoring
- **Attempt Tracking**: Log semua percobaan dan hasilnya
- **User Feedback**: Informasi model yang digunakan dan fallback status
- **Debug Logging**: Detailed logging untuk monitoring

## 🎯 Model Priority Chain

```typescript
const modelFallbackChain = [
  {
    id: "x-ai/grok-4-fast:free",
    provider: "openrouter",
    maxTokens: 32000,
    priority: 1, // Highest priority (FREE)
    cost: "free"
  },
  {
    id: "gemini-2.5-flash-lite", 
    provider: "gemini",
    maxTokens: 6000,
    priority: 2,
    cost: "paid"
  },
  {
    id: "gemini-2.0-flash",
    provider: "gemini", 
    maxTokens: 8000,
    priority: 3,
    cost: "paid"
  },
  {
    id: "gemini-2.5-flash",
    provider: "gemini",
    maxTokens: 12000, 
    priority: 4,
    cost: "paid"
  },
  {
    id: "gemini-2.5-pro",
    provider: "gemini",
    maxTokens: 16000,
    priority: 5, // Lowest priority (most expensive)
    cost: "paid"
  }
];
```

## 🔧 How It Works

### 1. Smart Model Selection

**Auto Mode:**
```typescript
if (model === "auto") {
  // Filter models yang bisa handle estimated tokens
  selectedModels = modelFallbackChain
    .filter(m => m.maxTokens >= estimatedTokens)
    .sort((a, b) => a.priority - b.priority);
}
```

**User Selection with Fallback:**
```typescript
else {
  // User memilih model spesifik, tapi masih ada fallback
  const specificModel = modelFallbackChain.find(m => m.id === model);
  selectedModels = [specificModel, ...otherModels];
}
```

### 2. Fallback Loop

```typescript
for (let i = 0; i < selectedModels.length; i++) {
  const modelToTry = selectedModels[i];
  
  try {
    console.log(`🔄 Trying model ${i + 1}/${selectedModels.length}: ${modelToTry.id}`);
    
    // Check API key availability
    if (!hasRequiredAPIKey(modelToTry.provider)) {
      continue;
    }
    
    // Try the model
    const result = await tryModel(modelToTry);
    
    if (result.error) {
      // Rate limit detection
      if (isRateLimitError(result)) {
        console.log(`⚠️ ${modelToTry.id} hit rate limit, trying next...`);
        continue;
      }
      
      // Other errors, also try next
      continue;
    }
    
    // Success!
    console.log(`✅ Successfully used: ${modelToTry.id}`);
    return processSuccessfulResult(result, modelToTry, i);
    
  } catch (error) {
    console.error(`❌ Unexpected error with ${modelToTry.id}:`, error);
    continue;
  }
}

// All models failed
return allModelsFailed();
```

### 3. Error Detection

**Rate Limit Patterns:**
```typescript
function isRateLimitError(result) {
  return result.status === 429 || 
         (result.error && (
           result.error.includes("quota") || 
           result.error.includes("rate limit") ||
           result.error.includes("Rate limit") ||
           result.error.includes("habis") ||
           result.error.includes("exceeded")
         ));
}
```

**API Key Check:**
```typescript
function hasRequiredAPIKey(provider) {
  if (provider === "openrouter") {
    return !!process.env.OPENROUTER_API_KEY;
  } else if (provider === "gemini") {
    return !!process.env.GEMINI_API_KEY;
  }
  return false;
}
```

## 📊 Response Format

### Successful Response
```json
{
  "questions": [...],
  "metadata": {...},
  "modelUsed": "gemini-2.0-flash",
  "provider": "gemini",
  "estimatedTokens": 3500,
  "fallbackUsed": true,
  "totalAttempts": 2,
  "attemptResults": [
    {
      "model": "x-ai/grok-4-fast:free",
      "provider": "openrouter", 
      "error": "Rate limit reached",
      "attempt": 1
    },
    {
      "model": "gemini-2.0-flash",
      "provider": "gemini",
      "success": true,
      "attempt": 2
    }
  ]
}
```

### All Models Failed Response
```json
{
  "error": "Semua model AI tidak tersedia saat ini. Silakan coba lagi nanti.",
  "attemptResults": [
    {
      "model": "x-ai/grok-4-fast:free",
      "provider": "openrouter",
      "error": "Rate limit reached",
      "attempt": 1
    },
    {
      "model": "gemini-2.5-flash-lite",
      "provider": "gemini", 
      "error": "Quota exceeded",
      "attempt": 2
    }
  ],
  "estimatedTokens": 3500,
  "details": "Sistem telah mencoba semua model yang tersedia tetapi semuanya mengalami masalah.",
  "suggestion": "Coba lagi dalam beberapa menit atau kurangi jumlah pertanyaan."
}
```

## 🎭 Fallback Scenarios

### Scenario 1: OpenRouter Rate Limited
```
🔄 Try 1: x-ai/grok-4-fast:free
❌ Result: "Rate limit reached"

🔄 Try 2: gemini-2.5-flash-lite  
✅ Result: SUCCESS!

Final: Quiz generated with Gemini (automatic fallback)
User sees: fallbackUsed: true, modelUsed: "gemini-2.5-flash-lite"
```

### Scenario 2: All Gemini Quota Exceeded
```
🔄 Try 1: x-ai/grok-4-fast:free
❌ Result: "Rate limit reached"

🔄 Try 2: gemini-2.5-flash-lite
❌ Result: "Quota exceeded"

🔄 Try 3: gemini-2.0-flash
❌ Result: "Quota exceeded"

🔄 Try 4: gemini-2.5-flash  
❌ Result: "Quota exceeded"

🔄 Try 5: gemini-2.5-pro
❌ Result: "Quota exceeded"

Final: ❌ HTTP 503 - All models failed
User sees: Comprehensive error with retry suggestion
```

### Scenario 3: API Key Missing
```
🔄 Try 1: x-ai/grok-4-fast:free
❌ Result: "OPENROUTER_API_KEY not configured"

🔄 Try 2: gemini-2.5-flash-lite
✅ Result: SUCCESS!

Final: Quiz generated with Gemini (key-based fallback)
```

### Scenario 4: Provider Maintenance
```
🔄 Try 1: x-ai/grok-4-fast:free
❌ Result: "Service temporarily unavailable"

🔄 Try 2: gemini-2.0-flash
✅ Result: SUCCESS!

Final: Quiz generated with fallback provider
```

## 📈 Benefits

### 1. **99.9% Uptime** 🛡️
- Multiple providers dan models
- Graceful degradation
- No service interruption

### 2. **Cost Optimization** 💰
- Free-first policy
- Intelligent cost escalation
- Maximum ROI on API usage

### 3. **Transparency** 👁️
- User knows which model was used
- Detailed attempt logs for debugging
- Fallback status reporting

### 4. **Scalability** 📈
- Easy to add new providers
- Configurable priority chain
- Future-proof architecture

## 🔧 Configuration

### Adding New Model
```typescript
const newModel = {
  id: "new-model-id",
  provider: "new-provider",
  maxTokens: 50000,
  priority: 6, // Add at end
  cost: "paid"
};

modelFallbackChain.push(newModel);
```

### Changing Priority
```typescript
// Reorder by changing priority numbers
modelFallbackChain.sort((a, b) => a.priority - b.priority);
```

### Provider-Specific Logic
```typescript
// Add new provider handling
if (modelToTry.provider === "new-provider") {
  if (!process.env.NEW_PROVIDER_API_KEY) {
    continue;
  }
  result = await handleNewProviderGeneration(systemPrompt, modelToTry.id, modelToTry.maxTokens);
}
```

## 🎯 Monitoring & Analytics

### Console Logs
```
🔄 Trying model 1/3: x-ai/grok-4-fast:free (openrouter) - free
⚠️ x-ai/grok-4-fast:free hit rate limit, trying next model...
🔄 Trying model 2/3: gemini-2.5-flash-lite (gemini) - paid
✅ Successfully used model: gemini-2.5-flash-lite
AI generated 5 questions, requested 5, returning 5
```

### Response Tracking
```typescript
// Track fallback usage
if (fallbackUsed) {
  analytics.track('ai_fallback_used', {
    originalModel: selectedModels[0].id,
    successfulModel: modelToTry.id,
    attempts: i + 1
  });
}
```

## 🚀 Future Enhancements

### 1. **Retry with Backoff**
- Exponential backoff for rate limits
- Automatic retry after cooldown

### 2. **Health Monitoring**
- Real-time model availability check
- Performance metrics per model

### 3. **Smart Caching**
- Cache successful model choices
- Learn from usage patterns

### 4. **Load Balancing**
- Distribute load across providers
- Prevent single provider overload

## ✅ Testing

### Manual Test Cases

1. **Rate Limit Test**: Generate many quizzes quickly to trigger rate limits
2. **API Key Test**: Temporarily remove API keys to test fallback
3. **Token Limit Test**: Create prompts that exceed small model limits
4. **Provider Down**: Test when one provider is completely unavailable

### Expected Behaviors

- ✅ Seamless fallback without user interruption
- ✅ Detailed logging for debugging
- ✅ Transparent reporting of model used
- ✅ Graceful error handling when all models fail

---

**Result: Robust, cost-effective, and transparent AI model management with automatic fallback capabilities!** 🚀
