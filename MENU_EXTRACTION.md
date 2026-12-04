# AI-Powered Menu Extraction Guide

This platform uses advanced vision AI models to automatically extract menu items from photos and PDFs, drastically reducing manual data entry.

## 🎯 Supported Formats

- **Images**: JPEG, PNG, WebP (photos of physical menus, screenshots)
- **Documents**: PDF menus (multi-page supported)
- **Quality**: Works with printed menus, handwritten menus, and digital designs

## 🤖 AI Provider Options

### 1. Groq (RECOMMENDED - FREE & FASTEST) ⚡

**Model**: Llama 3.2 11B Vision  
**Cost**: FREE (30 req/min, 7K req/day)  
**Best for**: Everyone! Fastest extraction available (1-2 seconds)

**Setup**:
```bash
# Get API key at: https://console.groq.com/keys
AI_PROVIDER=groq
GROQ_API_KEY=gsk_your_key_here
```

**Pros**:
- ✅ Completely free with generous limits
- ✅ **FASTEST** response time (1-2 seconds) 🚀
- ✅ Excellent OCR for Indian menus
- ✅ Handles Hindi/Marathi text
- ✅ 10x faster than Gemini
- ✅ Powered by custom LPU™ chips

**Cons**:
- ⚠️ Occasionally experiences high demand (503 errors - fallback to Gemini)

---

### 2. Google Gemini (FREE BACKUP)

**Model**: Gemini 3.8 Flash  
**Cost**: FREE (1500 requests/day, unlimited tokens)  
**Best for**: Backup when Groq is busy

**Setup**:
```bash
# Get API key at: https://aistudio.google.com/apikey
AI_PROVIDER=gemini
GEMINI_API_KEY=AIzaSyC_your_key_here
```

**Pros**:
- ✅ Completely free with unlimited tokens
- ✅ Fast response time (3-5 seconds)
- ✅ Excellent OCR for Indian menus
- ✅ Handles Hindi/Marathi text well
- ✅ Good with handwritten menus

**Cons**:
- ⚠️ Slower than Groq (3x)

---

### 3. Anthropic Claude (BEST QUALITY - PAID)

**Model**: Claude 3.5 Sonnet  
**Cost**: ~$3 per 1M input tokens, ~$15 per 1M output tokens  
**Best for**: High-volume businesses, complex multi-page menus

**Setup**:
```bash
# Get API key at: https://console.anthropic.com/settings/keys
AI_PROVIDER=claude
ANTHROPIC_API_KEY=your_key_here
```

**Pros**:
- ✅ Highest accuracy for complex layouts
- ✅ Best at understanding context (variants, descriptions)
- ✅ Excellent at detecting diet types from ingredients
- ✅ Handles multi-column, fancy designs

**Cons**:
- 💰 Paid API (but worth it for professional use)
- ⚠️ Slightly slower than Groq (3-5x)

---

### 4. OpenAI GPT-4o (RELIABLE - PAID)

**Model**: GPT-4o  
**Cost**: ~$2.50 per 1M input tokens, ~$10 per 1M output tokens  
**Best for**: Existing OpenAI users, balanced quality/cost

**Setup**:
```bash
# Get API key at: https://platform.openai.com/api-keys
AI_PROVIDER=openai
OPENAI_API_KEY=your_key_here
```

**Pros**:
- ✅ Reliable and consistent
- ✅ Good balance of speed and accuracy
- ✅ Works well with standard menu layouts

**Cons**:
- 💰 Paid API
- ⚠️ Not as good as Claude for very complex menus
- ⚠️ May struggle with heavily stylized fonts

---

### 5. Mock Data (TESTING ONLY)

**Setup**:
```bash
AI_PROVIDER=mock
# No API key needed
```

**Use case**: Local development and testing without spending API credits.

---

## 📋 What Gets Extracted

The AI automatically detects and extracts:

### ✅ Core Information
- **Category names**: Starters, Mains, Breads, Desserts, etc.
- **Dish names**: Paneer Tikka, Butter Chicken, Naan, etc.
- **Prices**: ₹250, ₹180, etc.
- **Descriptions**: Ingredients, cooking methods, flavor notes

### ✅ Indian Restaurant Features
- **Diet icons**: 🟢 Veg / 🔴 Non-Veg / 🟡 Egg / 🟤 Vegan
- **Variants**: Half/Full, Small/Medium/Large, Regular/Family Pack
- **Multi-language**: English, Hindi, Marathi dish names

### ✅ Quality Flags
The AI flags uncertain data for manual review:
- "Missing price - needs manual review"
- "Blurry text - verify name"
- "Ambiguous variant pricing"
- "Diet type unclear"

---

## 🚀 Usage Workflow

### In Developer Console (`/dev`)

1. **Go to restaurant page**: `/dev/restaurants/[id]`
2. **Click "Digitization Studio"** tab
3. **Upload menu**: Drag & drop image/PDF or click to select
4. **AI extraction starts automatically** (2-10 seconds depending on provider)
5. **Review extracted data**:
   - Check category names
   - Verify prices
   - Fix any flagged items (highlighted in yellow)
   - Add missing descriptions
6. **Save as drafts** (stored in `menu_uploads` table)
7. **Publish to live menu** when ready

---

## 💡 Tips for Best Results

### 📸 Photo Quality
- ✅ Well-lit, clear photos
- ✅ Straight angle (not tilted)
- ✅ High resolution (at least 1024px wide)
- ✅ All text in focus

### 🎨 Menu Design
- ✅ Clear fonts (avoid overly decorative scripts)
- ✅ Good contrast (dark text on light background)
- ✅ Organized sections with headers
- ✅ Prices aligned or clearly associated with dishes

### 📄 Multi-Page PDFs
- ✅ Upload the full PDF (AI scans all pages)
- ✅ Ensure pages are in correct order
- ✅ Remove blank pages before upload

### ⚠️ What to Manually Review
Even with AI, always double-check:
- **Prices** (most critical for customer trust)
- **Dish names** (especially with special characters)
- **Diet types** (AI guesses from names/icons, may need correction)
- **Descriptions** (AI might miss subtle details)

---

## 🔧 Troubleshooting

### "AI extraction failed"
- Check your API key is valid and has credits
- Verify network connection
- Try a different provider (switch to Gemini if using Claude)

### "Extraction returned empty"
- Image might be too low quality
- Menu text might be too small
- Try re-uploading with higher resolution

### "Many prices are 0"
- Prices were illegible in source image
- Manually enter prices in the review step
- Re-upload a clearer photo

### "Diet types are wrong"
- AI guesses from dish names and icons
- Correct them in the review UI before publishing
- Add clear diet icons (🟢🔴🟡) to your menu for better detection

---

## 📊 Cost Comparison

| Provider | Cost per Menu | Speed | Accuracy | Recommendation |
|----------|---------------|-------|----------|----------------|
| **Gemini** | FREE | ⚡⚡⚡ Fast | ⭐⭐⭐⭐ Great | ✅ Start here |
| **Claude** | ~$0.15-0.30 | ⚡⚡ Medium | ⭐⭐⭐⭐⭐ Excellent | For high volume |
| **OpenAI** | ~$0.10-0.20 | ⚡⚡⚡ Fast | ⭐⭐⭐⭐ Great | Alternative |
| **Mock** | FREE | ⚡⚡⚡ Instant | N/A | Testing only |

*Estimates based on typical 20-30 item menu with 3-4 categories*

---

## 🎓 Advanced: CSV Fallback

If AI extraction doesn't work, you can always fall back to CSV import:

**Format**: `category,name,description,price,diet`

```csv
Starters,Paneer Tikka,Cottage cheese marinated in spices,280,veg
Starters,Chicken Kebab,Minced chicken with herbs,320,non_veg
Mains,Dal Makhani,Black lentils in creamy tomato gravy,240,veg
```

Upload via the same Digitization Studio interface.

---

## 🔐 Privacy & Security

- Menu images are sent to the AI provider's API (Google/Anthropic/OpenAI)
- Images are NOT stored permanently by the AI providers (per their policies)
- Extracted JSON is stored in your Neon database
- Original uploaded files are stored in Neon Object Storage (branch-scoped)

---

## 📞 Support

For extraction issues:
1. Try switching AI providers in `.env.local`
2. Check the browser console for error messages
3. Verify your API key has remaining credits
4. Use CSV import as fallback

---

**Last updated**: 2025-01-04  
**Compatible with**: Next.js 16.5.0, Neon Auth, Gemini 2.0, Claude 3.5, GPT-4o
