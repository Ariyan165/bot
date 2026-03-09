const config = window.HP_BOT_CONFIG || {};

const UI = {
  toggle: document.getElementById('chat-toggle'),
  widget: document.getElementById('chat-widget'),
  close: document.getElementById('chat-close'),
  messages: document.getElementById('chat-messages'),
  form: document.getElementById('chat-form'),
  input: document.getElementById('chat-input'),
  quickActions: document.getElementById('quick-actions')
};

const state = {
  language: 'en',
  flow: null,
  pendingField: null,
  orderDraft: {},
  complaintDraft: {},
  statusDraft: {},
  lastProductIntent: ''
};

const flowFields = {
  order: ['name', 'phone', 'address', 'product', 'quantity'],
  complaint: ['name', 'phone', 'orderRef', 'message'],
  status: ['phoneOrOrderId']
};

const prompts = {
  en: {
    greet: "Hi! I'm HP_Bot from Hello Pets BD. I can help with products, orders, complaints, and order tracking.",
    order: {
      name: 'Sure! Please share your full name.',
      phone: 'Please provide your phone number (01XXXXXXXXX).',
      address: 'Please share your delivery address.',
      product: 'Which product would you like to order?',
      quantity: 'How many units would you like?'
    },
    complaint: {
      name: 'I am sorry to hear that. Please share your name.',
      phone: 'Please provide your phone number.',
      orderRef: 'Please share your order reference (if available).',
      message: 'Please describe the issue clearly so we can help fast.'
    },
    status: {
      phoneOrOrderId: 'Please share your phone number or order ID to check delivery status.'
    }
  },
  bn: {
    greet: 'আসসালামু আলাইকুম! আমি Hello Pets BD এর HP_Bot। প্রোডাক্ট, অর্ডার, অভিযোগ ও অর্ডার স্ট্যাটাসে সহায়তা করতে পারি।',
    order: {
      name: 'অবশ্যই। আপনার পুরো নামটি বলুন।',
      phone: 'আপনার ফোন নম্বর দিন (01XXXXXXXXX)।',
      address: 'ডেলিভারি ঠিকানাটি দিন।',
      product: 'কোন প্রোডাক্টটি অর্ডার করতে চান?',
      quantity: 'কত পিস নিতে চান?'
    },
    complaint: {
      name: 'সমস্যার জন্য দুঃখিত। আপনার নামটি বলুন।',
      phone: 'আপনার ফোন নম্বর দিন।',
      orderRef: 'অর্ডার রেফারেন্স থাকলে দিন।',
      message: 'সমস্যাটি বিস্তারিত বলুন, দ্রুত সমাধান করবো।'
    },
    status: {
      phoneOrOrderId: 'স্ট্যাটাস চেক করতে আপনার ফোন নম্বর বা অর্ডার আইডি দিন।'
    }
  }
};

function detectLanguage(text) {
  return /[\u0980-\u09FF]/.test(text) ? 'bn' : 'en';
}

function addMessage(role, text, html = '') {
  const bubble = document.createElement('div');
  bubble.className = `message ${role}`;
  bubble.textContent = text;
  if (html) {
    const wrapper = document.createElement('div');
    wrapper.innerHTML = html;
    bubble.append(wrapper);
  }
  UI.messages.appendChild(bubble);
  UI.messages.scrollTop = UI.messages.scrollHeight;
}

function openChat() {
  UI.widget.classList.remove('hidden');
  if (!UI.messages.childElementCount) {
    addMessage('bot', prompts.en.greet);
  }
}

function closeChat() {
  UI.widget.classList.add('hidden');
}

function inferIntent(text) {
  const lower = text.toLowerCase();
  if (/(order|buy|place order|অর্ডার|কিনতে|নিতে চাই)/.test(lower)) return 'order';
  if (/(complaint|wrong product|damaged|late delivery|missing item|অভিযোগ|সমস্যা|ভুল পণ্য)/.test(lower)) return 'complaint';
  if (/(status|tracking|track|delivery status|order status|স্ট্যাটাস|ট্র্যাক)/.test(lower)) return 'status';
  if (/(whatsapp|হোয়াটসঅ্যাপ|whats app)/.test(lower)) return 'whatsapp';
  if (/(address|location|shop|store info|দোকান|ঠিকানা)/.test(lower)) return 'store';
  return 'product';
}

function startFlow(flow) {
  state.flow = flow;
  state.pendingField = flowFields[flow][0];
  addMessage('bot', prompts[state.language][flow][state.pendingField]);
}

function nextFlowField() {
  const fields = flowFields[state.flow];
  const i = fields.indexOf(state.pendingField);
  return i >= fields.length - 1 ? null : fields[i + 1];
}

async function submitFlow() {
  try {
    if (state.flow === 'order') {
      await postToScript({ type: 'order', ...state.orderDraft });
      addMessage('bot', state.language === 'bn' ? 'ধন্যবাদ! আপনার অর্ডার নেওয়া হয়েছে। শীঘ্রই টিম যোগাযোগ করবে।' : 'Thank you! Your order has been placed. Our team will contact you soon.');
    }
    if (state.flow === 'complaint') {
      await postToScript({ type: 'complaint', ...state.complaintDraft });
      addMessage('bot', state.language === 'bn' ? 'দুঃখিত অসুবিধার জন্য। আপনার অভিযোগ রেকর্ড করা হয়েছে।' : 'Sorry for the inconvenience. Your complaint has been recorded.');
    }
    if (state.flow === 'status') {
      addMessage('bot', await fetchOrderStatus(state.statusDraft.phoneOrOrderId));
    }
  } catch {
    addMessage('bot', state.language === 'bn' ? 'দুঃখিত, সার্ভার সমস্যা হচ্ছে। একটু পরে আবার চেষ্টা করুন।' : 'Sorry, we are facing a server issue right now. Please try again shortly.');
  }

  state.flow = null;
  state.pendingField = null;
  state.orderDraft = {};
  state.complaintDraft = {};
  state.statusDraft = {};
}

async function postToScript(payload) {
  const res = await fetch(config.appsScriptEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error('Script API failed');
}

async function fetchOrderStatus(phoneOrOrderId) {
  const url = `${config.appsScriptEndpoint}?type=status&phone=${encodeURIComponent(phoneOrOrderId)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('status fetch failed');
  const data = await res.json().catch(() => ({}));
  return state.language === 'bn'
    ? `আপনার অর্ডার স্ট্যাটাস: ${data.status || 'Processing'}.`
    : `Your order status: ${data.status || 'Processing'}.`;
}

function recommendationFor(term) {
  const t = term.toLowerCase();
  if (/kitten|বাচ্চা বিড়াল/.test(t)) return ['Kitten dry food', 'Kitten wet food', 'Kitten milk replacer'];
  if (/litter|বালি|cat litter/.test(t)) return ['Litter mat', 'Litter scoop', 'Litter deodorizer'];
  return ['Popular cat treats', 'Pet grooming essentials', 'Healthy pet supplements'];
}

async function fetchShopifyProducts(query) {
  if (!config.shopifyDomain || !config.storefrontAccessToken || config.storefrontAccessToken.includes('REPLACE')) return [];

  const res = await fetch(`https://${config.shopifyDomain}/api/2024-10/graphql.json`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Storefront-Access-Token': config.storefrontAccessToken
    },
    body: JSON.stringify({
      query: `query SearchProducts($q: String!) {
        products(first: 4, query: $q) {
          edges { node {
            title handle description productType totalInventory
            featuredImage { url }
            priceRangeV2 { minVariantPrice { amount currencyCode } }
          }}
        }
      }`,
      variables: { q: query }
    })
  });
  if (!res.ok) throw new Error('Shopify fetch failed');
  const edges = (await res.json())?.data?.products?.edges || [];
  return edges.map(({ node: p }) => ({
    name: p.title,
    price: `${Number(p.priceRangeV2.minVariantPrice.amount).toFixed(2)} ${p.priceRangeV2.minVariantPrice.currencyCode}`,
    stock: (p.totalInventory || 0) > 0,
    description: p.description?.slice(0, 90) || '',
    image: p.featuredImage?.url || '',
    link: `https://${config.shopifyDomain}/products/${p.handle}`,
    category: p.productType || 'General'
  }));
}

function renderProducts(products) {
  if (!products.length) return state.language === 'bn' ? 'দুঃখিত, এই কিওয়ার্ডে কোনো লাইভ প্রোডাক্ট পাওয়া যায়নি।' : 'Sorry, I could not find live products for that keyword.';

  const lines = [state.language === 'bn' ? 'যে প্রোডাক্টগুলো পেয়েছি:' : 'Here are matching live products:'];
  products.forEach((p) => {
    lines.push(`\n${p.name} | ${p.price} | ${p.stock ? (state.language === 'bn' ? 'স্টকে আছে' : 'In stock') : (state.language === 'bn' ? 'স্টক শেষ' : 'Out of stock')}`);
    if (!p.stock) lines.push(state.language === 'bn' ? 'বিকল্প প্রোডাক্ট সাজেস্ট করতে পারি।' : 'I can suggest alternative products.');
  });
  return lines.join('\n');
}

function renderProductCards(products) {
  return products.map((p) => `<div class="product-card">
      <img src="${p.image || 'https://placehold.co/54x54'}" alt="${p.name}" />
      <div><strong>${p.name}</strong><br/>
      <small>${p.category} • ${p.price}</small><br/>
      <small>${p.description || ''}</small><br/>
      <a href="${p.link}" target="_blank" rel="noreferrer">View product</a></div>
    </div>`).join('');
}

async function handleProductQuery(userText) {
  const products = await fetchShopifyProducts(userText).catch(() => []);
  addMessage('bot', renderProducts(products), renderProductCards(products));
  addMessage('bot', state.language === 'bn' ? `আপনার জন্য রিলেটেড সাজেশন: ${recommendationFor(userText).join(', ')}.` : `Helpful related suggestions: ${recommendationFor(userText).join(', ')}.`);

  state.lastProductIntent = userText;
  setTimeout(() => {
    if (!state.flow && state.lastProductIntent === userText) {
      addMessage('bot', state.language === 'bn' ? 'অর্ডার প্লেস করতে সাহায্য লাগলে আমি আছি।' : 'If you need help placing the order, I can assist you anytime.');
    }
  }, 12000);
}

function storeInfoText() {
  return `Hello Pets BD\nADC Empire Plaza, Level 3, Shop 312\nDhanmondi 12/A\nWebsite: www.hellopetsbd.com`;
}

async function processUserMessage(text) {
  state.language = detectLanguage(text);

  if (state.flow) {
    const target = state.flow === 'order' ? state.orderDraft : state.flow === 'complaint' ? state.complaintDraft : state.statusDraft;
    target[state.pendingField] = text;
    const next = nextFlowField();
    if (next) {
      state.pendingField = next;
      addMessage('bot', prompts[state.language][state.flow][state.pendingField]);
    } else {
      await submitFlow();
    }
    return;
  }

  const intent = inferIntent(text);
  if (intent === 'whatsapp') {
    addMessage('bot', state.language === 'bn' ? `দ্রুত সহায়তার জন্য WhatsApp-এ যোগাযোগ করুন: ${config.whatsappUrl}` : `You can also contact us directly on WhatsApp for faster assistance: ${config.whatsappUrl}`);
    return;
  }
  if (intent === 'store') {
    addMessage('bot', storeInfoText());
    return;
  }
  if (['order', 'complaint', 'status'].includes(intent)) {
    startFlow(intent);
    return;
  }
  await handleProductQuery(text);
}

UI.toggle.addEventListener('click', openChat);
UI.close.addEventListener('click', closeChat);
UI.form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const userText = UI.input.value.trim();
  if (!userText) return;
  addMessage('user', userText);
  UI.input.value = '';
  await processUserMessage(userText);
});

UI.quickActions.addEventListener('click', (e) => {
  if (!(e.target instanceof HTMLButtonElement)) return;
  const labels = {
    product: 'Kitten food available?',
    order: 'I want to place an order',
    status: 'I need my order status',
    complaint: 'I want to report a complaint'
  };
  const text = labels[e.target.dataset.action];
  if (text) {
    addMessage('user', text);
    processUserMessage(text);
  }
});
