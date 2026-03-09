# HP_Bot for Hello Pets BD

This project contains a production-ready website chatbot UI and logic for **HP_Bot** that can be embedded into Hello Pets BD.

## Features

- Branded UI shell with modern customer-facing chat experience
- Automatic language response (Bangla/English) based on customer input
- Live product lookup from Shopify (`/products.json`)
- Product response includes name, price, stock, description, image, product link, and category
- Alternative recommendation messaging for out-of-stock items
- Smart cross-sell recommendations (kitten food, litter accessories, etc.)
- Guided order capture flow and JSON POST to Google Apps Script endpoint
- Guided complaint capture flow and JSON POST to the same endpoint
- Order status lookup via Apps Script `type=status&phone=...`
- WhatsApp redirect support
- Store information response block
- Abandoned-cart style gentle re-engagement prompt

## Files

- `index.html` — chatbot UI container
- `styles.css` — branded UI styling
- `app.js` — chatbot intelligence, workflows, API integration

## Run locally

```bash
python3 -m http.server 4173
```

Open: `http://localhost:4173`

## Integration notes

- Shopify endpoint is configured with `SHOPIFY_CONFIG.baseUrl`.
- If your storefront needs auth headers, set `SHOPIFY_CONFIG.storefrontToken`.
- The Apps Script endpoint is already wired in `app.js`.
- You can embed this chat shell into the Hello Pets site as a component or iframe.
