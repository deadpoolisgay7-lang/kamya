# 🎀 Happy Birthday, Kamya — a premium interactive experience

A cinematic, romantic, glassmorphic birthday website. Pink · lavender · rose-gold.
Built with **HTML · Tailwind (CDN) · GSAP · Lenis · Canvas · Web Audio**. No build step, no backend.

## ▶️ How to run
Just open **`index.html`** in a browser. (For best results use VS Code **Live Server** or any local server, so the fonts/CDN + music load cleanly.)

> Needs an internet connection the first time — GSAP, Lenis, Tailwind and Google Fonts load from CDNs.

---

## 📸 Add Kamya's photos (the only step you need to do)

Drop your **7 photos** into `assets/images/` with these exact names. The site already knows where each one goes — this order is the layout I designed around, so keeping it gives the best result:

| File name | Where it appears | Photo I picked for it |
|-----------|------------------|-----------------------|
| `kamya-5.jpg` | **Hero portrait** (big framed photo) | Braid + blue sky, hand on chin — the dreamiest shot |
| `kamya-1.jpg` | Gallery — "main character energy" | Blue floral kurta + black cap in the car |
| `kamya-2.jpg` | Gallery — "golden afternoon" | Mint tee, pink bows, sitting on the grass |
| `kamya-3.jpg` | Gallery — "flower child" | Mint tee holding the red hibiscus |
| `kamya-4.jpg` | Gallery — "soft & sweet" | Plumeria flower pout selfie |
| `kamya-6.jpg` | Gallery — "a rose for a rose" | Looking up with the red rose |
| `kamya-7.jpg` | Gallery — "certified cutie" | Yellow top, glasses + star clips |

**Tips**
- Keep them as `.jpg`. If yours are `.png`, either rename to `.jpg` or change the extensions in `index.html`.
- Photos are shown with `object-fit: cover` / natural aspect ratios — **never stretched**, and faces are framed from the top so they're never cropped off.
- Until you add them, each slot shows a soft *"♡ add photo"* gradient card (never a broken image).

---

## 🎵 Music
- Click the **music** button (top-right). It starts only after you click (browser autoplay rules).
- By default it plays a soft, self-generated ambient piano-pad (royalty-free, works offline) with a live visualizer.
- Prefer your own song? Drop an MP3 at **`assets/music/song.mp3`** and it'll use that automatically.

---

## ✨ Hidden magic (easter eggs)
- Type **`kamya`** anywhere → a rain of hearts + confetti.
- **Double-click** the name "Kamya" on the welcome screen → a floating secret wish.
- Move your mouse — the photos lean toward you, and a soft glow follows the cursor.
- The **finale**: tap each candle to blow it out → then "Light up the sky" for fireworks. 🎆

---

## 🔊 Sound
- **Music** button (top-right) plays a soft synthesized ambient pad + live visualizer.
- **Subtle SFX** play on real interactions (candles, hearts, fireworks, the finale) — procedural, royalty-free, and automatically silenced when the OS "reduce motion" setting is on.

## ♿ Accessibility & performance
- Full **keyboard navigation**: Tab through the gallery/candles/hearts, Enter/Space to activate, arrow keys + Esc in the lightbox (which traps focus and restores it on close).
- Visible **focus rings** for keyboard users, a **skip-to-content** link, and ARIA labels/roles throughout.
- Honours `prefers-reduced-motion` and `prefers-reduced-transparency`.
- **LCP**: the hero image is preloaded with `fetchpriority="high"`. **CLS**: every image has intrinsic `width`/`height`, so nothing shifts as photos load. Below-the-fold photos lazy-load.

## 🚀 Deployment (it's ready)
Static site — drop the whole folder on Netlify, Vercel, GitHub Pages, Cloudflare Pages, etc. Included:
`manifest.json` (installable PWA), `favicon.svg` + `favicon.ico` + PNG icons, a branded `assets/og-image.jpg` (Open Graph / Twitter card), `robots.txt`, `sitemap.xml`.

> **One edit before deploy:** replace `https://your-domain.example` with your real URL in `index.html` (`<link rel="canonical">` + `og:`), `robots.txt`, and `sitemap.xml`.

## 🗂 Structure
```
kamya/
├── index.html
├── css/style.css
├── js/script.js
├── manifest.json · robots.txt · sitemap.xml · favicon.svg · favicon.ico
├── assets/
│   ├── images/   ← kamya-1.jpg … kamya-7.jpg  ✅ added
│   ├── icons/    ← favicons (16–512px, apple-touch)
│   ├── og-image.jpg
│   └── music/    ← optional song.mp3 (set USE_CUSTOM_TRACK=true in script.js)
└── README.md
```

Made with love. ♡
