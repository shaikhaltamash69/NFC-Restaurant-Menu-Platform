# Quick Start: Enable AI Menu Extraction with Google Gemini (FREE)

Get restaurant menu OCR working in **under 2 minutes** with Google's free Gemini API.

## Why Gemini?

- ✅ **100% FREE** (1,500 requests/day, 1M tokens/min)
- ✅ **No credit card required**
- ✅ **Excellent accuracy** for Indian restaurant menus
- ✅ **Fast** (2-5 second extraction)
- ✅ Handles Hindi/Marathi text

## Step-by-Step Setup

### 1. Get Your Free API Key

1. Go to: **https://aistudio.google.com/apikey**
2. Click **"Get API key"** or **"Create API key"**
3. Select your Google Cloud project (or create a new one)
4. Copy the generated API key (starts with `AIza...`)

**Security tip**: Keep this key private. Don't commit it to Git.

---

### 2. Add to Your `.env.local`

Open `.env.local` in your project root and add:

```bash
AI_PROVIDER=gemini
GEMINI_API_KEY=AIzaSyC_your_actual_key_here_xxxxxxxxxxx
```

**Important**: 
- Change `AI_PROVIDER` from `mock` to `gemini`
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
6. Watch the AI extract everything automatically! 🎉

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

## Troubleshooting

### "API key not valid"
- Double-check you copied the full key (starts with `AIza`)
- Make sure there are no spaces or quotes around the key in `.env.local`
- Verify the key is enabled at https://console.cloud.google.com/apis/credentials

### "Rate limit exceeded"
- Free tier: 1,500 requests/day
- If you hit the limit, wait until the next day or upgrade to paid
- Each menu extraction = 1 request

### "Extraction failed"
- Check your internet connection
- Verify the image file size is under 10MB
- Try a different image format (JPG instead of PNG)

### "No dishes extracted"
- Image might be too low quality (upload higher resolution)
- Text might be too small or blurry
- Try using the CSV import fallback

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

| Menus/Day | Gemini Cost | Alternative (GPT-4o) Cost |
|-----------|-------------|---------------------------|
| 10        | **FREE**    | ~$2.00                    |
| 50        | **FREE**    | ~$10.00                   |
| 100       | **FREE**    | ~$20.00                   |
| 500       | **FREE**    | ~$100.00                  |
| 1,500     | **FREE**    | ~$300.00                  |

Gemini saves you serious money for high-volume onboarding.

---

## Upgrade Options

If you need even better accuracy or higher limits:

### Claude 3.5 Sonnet (Best Quality)
```bash
AI_PROVIDER=claude
ANTHROPIC_API_KEY=sk-ant-your_key_here
```
- **Best for**: Complex multi-page menus, fancy designs
- **Cost**: ~$0.15-0.30 per menu

### OpenAI GPT-4o (Reliable Alternative)
```bash
AI_PROVIDER=openai
OPENAI_API_KEY=sk-proj-your_key_here
```
- **Best for**: Existing OpenAI users
- **Cost**: ~$0.10-0.20 per menu

---

## Next Steps

1. ✅ Set up Gemini API (you just did this!)
2. 📸 Upload your first menu
3. 🔍 Review and fix any extraction issues
4. 🚀 Publish to live menu
5. 📱 Test the NFC/QR code with customers

**Need help?** See [MENU_EXTRACTION.md](MENU_EXTRACTION.md) for the full guide.

---

**Last updated**: 2025-01-04  
**Gemini Model**: 3.8 Flash (FREE tier)  
**Free Tier**: 1,500 requests/day, unlimited tokens
