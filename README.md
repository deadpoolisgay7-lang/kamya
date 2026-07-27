# ✦ Kamya — an "About" gate that unlocks a birthday surprise on 13 August

Two experiences in one site:

1. **The public gate** (`index.html`) — a luxurious dark, romantic "About Kamya" page. Name, age, city, an elegant quote, a profile photo, and **one button** → a premium modal with a live **countdown to 13 August**. It reveals *nothing* about the surprise.
2. **The birthday experience** (`birthday.html` + gallery / letter / countdown / wishes) — the full cinematic pink experience. **Locked** until 13 August.

### 🔓 How the automatic unlock works
- Every visit checks the visitor's **local date**.
- **Before 13 August** → only the gate + countdown show. Any attempt to open a birthday page (`birthday.html`, `gallery.html`, …) instantly redirects back to the gate.
- **On/after 13 August** → the birthday experience unlocks automatically (no edits needed). The gate's button becomes **"Enter the Surprise"** and plays a cinematic **light-burst** transition into `birthday.html`. Once unlocked it stays unlocked (remembered in `localStorage`).
- To preview the unlocked experience yourself without waiting: open the browser console on the gate and run `localStorage.setItem('kamya-unlocked','1')`, reload, click **Enter**. Run `localStorage.removeItem('kamya-unlocked')` to re-lock.

> ⚠️ This is a client-side (static-site) lock — perfect for a surprise, but not military-grade. A determined person could change their clock or read the source. For a real gift audience that's totally fine.

### ✎ Quick edits on the gate
Open `index.html` and change the two marked lines: the **age** (`<b>17</b>`) and **city / country** (`Delhi, India`), and the quote if you like. The profile photo is `kamya-5.jpg`.

## ▶️ How to run
Open **`index.html`** via a local server (VS Code **Live Server**, or `python -m http.server`). Opening the file directly also works, but a server is smoothest for fonts/CDNs.

> Needs internet the first time — GSAP, Lenis, Tailwind and Google Fonts load from CDNs (the gate itself is lighter and uses none of the heavy libs).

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
├── index.html          ← PUBLIC dark "About" gate (loads gate.css / gate.js)
├── birthday.html       ← birthday home  ┐
├── gallery.html        ← photo gallery  │  all locked until 13 Aug
├── letter.html         ← the letter     │  (each redirects to the gate
├── countdown.html      ← countdown page │   if opened while locked)
├── wishes.html         ← wishes wall    ┘
├── css/
│   ├── gate.css        ← dark gate theme
│   └── style.css       ← birthday theme
├── js/
│   ├── gate.js         ← unlock detection · countdown · transition
│   └── script.js       ← birthday experience
├── manifest.json · robots.txt · sitemap.xml · favicon.svg · favicon.ico
├── assets/
│   ├── images/   ← kamya-1.jpg … kamya-7.jpg  ✅
│   ├── icons/    ← favicons (16–512px, apple-touch)
│   ├── og-cover.jpg  ← neutral share image for the gate (no spoilers)
│   ├── og-image.jpg  ← birthday share image
│   └── music/    ← optional song.mp3 (set USE_CUSTOM_TRACK=true in script.js)
└── README.md
```

Made with love. ♡
