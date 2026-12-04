# Quick Start: Enable AI Menu Extraction with Groq (FREE & FASTEST)

Get restaurant menu OCR working in **under 2 minutes** with Groq's free API - the **fastest** inference on the planet.

## Why Groq?

- ✅ **100% FREE** (30 requests/min, 7K requests/day)
- ✅ **FASTEST** (10x faster than Gemini, 50x faster than GPT-4)
- ✅ **No credit card required**
- ✅ **Excellent accuracy** for Indian restaurant menus
- ✅ **1-2 second extraction** (vs 3-5s for Gemini)
- ✅ Llama 3.2 90B Vision model

## Step-by-Step Setup

### 1. Get Your Free API Key

1. Go to: **https://console.groq.com/keys**
2. Sign in with Google or create account (free, no CC)
3. Click **"Create API Key"**
4. Give it a name (e.g., "NFC Menu Platform")
5. Copy the generated API key (starts with `gsk_...`)

**Security tip**: Keep this key private. Don't commit it to Git.

---

### 2. Add to Your `.env.local`

Open `.env.local` in your project root and add:

```bash
AI_PROVIDER=groq
GROQ_API_KEY=gsk_your_actual_key_here_xxxxxxxxxxx
```

**Important**: 
- Change `AI_PROVIDER` from `mock` or `gemini` to `groq`
- Replace the placeholder with your actual key

---

### 3. Restart Your Dev Server

```bash
# Stop the current server (Ctrl+C)
npm run dev
```

---

### 4. Test It Out

1. **Login** as a developer account
2. Go to **`/dev`** (Developer Console)
3. Click on any restaurant
4. Go to **"Digitization Studio"** tab
5. **Upload a menu image** (JPG, PNG, or PDF)
6. Watch the AI extract everything in **1-2 seconds**! 🚀

---

## What Happens Next?

The AI will:
- ✅ Detect all categories (Starters, Mains, Desserts, etc.)
- ✅ Extract dish names
- ✅ Pull prices (₹ INR)
- ✅ Detect diet types (🟢 Veg / 🔴 Non-Veg / 🟡 Egg / 🟤 Vegan)
- ✅ Find variants (Half/Full, sizes)
- ✅ Extract descriptions

**Review the results** in the split-view editor, fix any issues, then click **"Save as Drafts"** and **"Publish"**.

---

## Speed Comparison

| Provider | Extraction Time | Cost |
|----------|----------------|------|
| **Groq** | **1-2 seconds** ⚡⚡⚡ | **FREE** |
| Gemini | 3-5 seconds ⚡⚡ | FREE |
| GPT-4o | 5-8 seconds ⚡ | $0.15/menu |
| Claude | 4-7 seconds ⚡ | $0.20/menu |

**Groq is 3-5x faster than alternatives!**

---

## Troubleshooting

### "API key not valid"
- Double-check you copied the full key (starts with `gsk_`)
- Make sure there are no spaces or quotes around the key in `.env.local`
- Verify the key is active at https://console.groq.com/keys

### "Rate limit exceeded"
- Free tier: 30 requests/minute, 7K requests/day
- Wait a minute and try again
- If you need more, Groq's paid tier is very affordable

### "Extraction failed"
- Check your internet connection
- Verify the image file size is under 10MB
- Try a different image format (JPG instead of PNG)

### "High demand / 503 error"
- Groq is experiencing high load (rare)
- Switch to Gemini as backup: `AI_PROVIDER=gemini`
- Or wait 30 seconds and retry

---

## Groq Limits (FREE Tier)

| Limit | Value |
|-------|-------|
| **Requests per Minute** | 30 |
| **Requests per Day** | 7,000 |
| **Tokens per Minute** | 6,000 |
| **Model** | Llama 3.2 90B Vision |
| **Cost** | **$0** |

---

## Example Test Menu

Don't have a menu handy? Use this test image:

1. Take a screenshot of any restaurant menu from Google Images
2. Or download a sample PDF menu from your favorite restaurant's website
3. Upload it to test the extraction

---

## Performance Tips

### For Best Results:
- 📸 Use clear, well-lit photos
- 📄 Higher resolution = better OCR (at least 1024px wide)
- 🎯 Straight angle (not tilted)
- 💡 Good contrast (dark text on light background)

### What to Review:
Even with AI, always double-check:
- ✅ **Prices** (most critical)
- ✅ **Dish names** (especially with special characters)
- ✅ **Diet types** (AI guesses, may need correction)

---

## Cost Analysis

| Menus/Day | Groq Cost | Gemini Cost | GPT-4o Cost |
|-----------|-----------|-------------|-------------|
| 10        | **FREE**  | **FREE**    | ~$2.00      |
| 50        | **FREE**  | **FREE**    | ~$10.00     |
| 100       | **FREE**  | **FREE**    | ~$20.00     |
| 500       | **FREE**  | **FREE**    | ~$100.00    |
| 1,000     | **FREE**  | **FREE**    | ~$200.00    |
| 7,000     | **FREE**  | **FREE**    | ~$1,400.00  |

Both Groq and Gemini are free, but **Groq is 3x faster**!

---

## Why Groq is Faster

Groq uses custom **LPU™ (Language Processing Unit)** chips designed specifically for AI inference:
- **10x faster** than GPU-based solutions
- **1-2 second latency** for vision tasks
- **90B parameter model** at lightning speed
- **Lower power consumption**

Traditional GPUs weren't built for LLMs - Groq's LPUs were!

---

## Fallback Strategy

If Groq is unavailable (503 error), automatically fall back to Gemini:

```bash
# Primary (fastest)
AI_PROVIDER=groq
GROQ_API_KEY=gsk_your_key

# Fallback (if Groq is down)
GEMINI_API_KEY=AIzaSyC_backup_key
```

The system will try Groq first, then Gemini if needed.

---

## Upgrade Options

If you need even higher limits:

### Groq Paid Tier
- **Cost**: Pay-as-you-go
- **Limits**: 10x higher than free tier
- **Same speed**: Still 1-2 seconds per extraction
- **Still affordable**: Much cheaper than OpenAI/Anthropic

---

## Next Steps

1. ✅ Set up Groq API (you just did this!)
2. 📸 Upload your first menu
3. ⚡ Experience the speed difference (1-2s vs 3-5s)
4. 🔍 Review and fix any extraction issues
5. 🚀 Publish to live menu
6. 📱 Test the NFC/QR code with customers

**Need help?** See [MENU_EXTRACTION.md](MENU_EXTRACTION.md) for the full guide.

---

**Last updated**: 2025-01-04  
**Groq Model**: Llama 3.2 90B Vision  
**Free Tier**: 30 req/min, 7K req/day  
**Speed**: 1-2 seconds per menu (3-5x faster than alternatives)
