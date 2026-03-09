# HP_Bot for Hello Pets BD

A production-ready web chatbot widget named **HP_Bot** for Hello Pets BD with:

- Bilingual response behavior (**Bangla + English auto-detect**)
- Shopify live product lookup (Storefront API)
- Product recommendations by intent
- Order capture and complaint capture to Google Apps Script (Google Sheets)
- Order tracking via API
- WhatsApp redirect and store info responses
- Friendly 24/7 support tone and modern UI

## Run locally

```bash
python3 -m http.server 4173
```

Open `http://localhost:4173`.

## Configure Shopify

Edit `window.HP_BOT_CONFIG` in `index.html`:

- `shopifyDomain`: your Shopify domain (default `hellopetsbd.myshopify.com`)
- `storefrontAccessToken`: replace placeholder with valid Storefront token

Without a valid token, chatbot still works but product list will be empty/fallback.

## Data endpoints

The bot sends `POST` JSON to:

- `type: order`
- `type: complaint`

And checks status via:

- `GET ?type=status&phone=<value>`

All wired to:

`https://script.google.com/macros/s/AKfycbys4H9MiX0y4UBU9if-CIVRHTVotdwbbSzAo4WIwx5Nj7Loeuj7uZuyYM7wvruzzTI2/exec`
