# OpenRouter API Setup Guide

This guide will help you set up OpenRouter API integration for the GameForSmart quiz generator.

## Overview

OpenRouter provides access to various AI models including X.AI's Grok models through a unified API. We've added support for the free Grok-4 Fast model.

## Setup Steps

### 1. Get OpenRouter API Key

1. Visit [OpenRouter.ai](https://openrouter.ai/)
2. Sign up for an account or log in
3. Go to the [API Keys section](https://openrouter.ai/keys)
4. Create a new API key
5. Copy the API key (it starts with `sk-or-v1-...`)

### 2. Add Environment Variable

Add the following environment variable to your `.env.local` file:

```bash
OPENROUTER_API_KEY=your_openrouter_api_key_here
```

### 3. Supported Models

Currently supported OpenRouter models:

- **x-ai/grok-4-fast:free**
  - Provider: X.AI via OpenRouter
  - Cost: Free tier
  - Max tokens: 32,000
  - Best for: Small to medium-sized quiz generation
  - Recommended for: Cost-effective quiz generation

## Model Selection Priority

The system will automatically select the optimal model based on estimated token usage:

1. **Small/Medium quizzes (≤ 25,000 tokens)**: x-ai/grok-4-fast:free (Free)
2. **Large quizzes (> 25,000 tokens)**: Falls back to Gemini models

## Error Troubleshooting

### Common Issues

1. **"API key OpenRouter tidak ditemukan"**
   - Make sure `OPENROUTER_API_KEY` is set in your environment variables
   - Restart your development server after adding the variable

2. **"API key OpenRouter tidak valid atau telah kedaluwarsa"**
   - Check that your API key is correct and hasn't expired
   - Generate a new API key from the OpenRouter dashboard

3. **"Kuota API OpenRouter telah habis"**
   - You've exceeded the free tier limits
   - Consider upgrading your OpenRouter plan or wait for quota reset

## Benefits of OpenRouter Integration

- **Free Tier**: X.AI Grok-4 Fast model is available for free
- **High Token Limit**: 32,000 tokens for larger quiz generation
- **Fast Response**: Optimized for quick quiz generation
- **Reliability**: Alternative provider reduces dependency on single AI service

## Usage in Quiz Generation

When creating quizzes, you can now select the OpenRouter models from the AI model dropdown. The system will show:

- Model categories (Google Gemini vs OpenRouter)
- Free tier indicators
- Recommended models

The free Grok model is particularly good for:
- Educational content generation
- Multiple choice questions
- Fast response times
- Cost-effective usage

## Rate Limits

The free tier includes:
- Generous daily request limits
- Fair usage policies
- Automatic quota management

For production usage with high volume, consider upgrading to a paid plan.
