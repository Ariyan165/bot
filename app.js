const BOT_NAME = "HP_Bot";
const APPS_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbys4H9MiX0y4UBU9if-CIVRHTVotdwbbSzAo4WIwx5Nj7Loeuj7uZuyYM7wvruzzTI2/exec";

const SHOPIFY_CONFIG = {
  baseUrl: "https://www.hellopetsbd.com",
  storefrontToken: "",
};

const el = {
  messages: document.getElementById("chatMessages"),
  form: document.getElementById("chatForm"),
  input: document.getElementById("userInput"),
  clear: document.getElementById("clearChat"),
};

const state = {
  language: "en",
  mode: null,
  draft: {},
  recentInterest: null,
};

const requiredOrder = ["name", "phone", "address", "product", "quantity"];
const requiredComplaint = ["name", "phone", "orderRef", "message"];

function detectLanguage(text) {
  return /[\u0980-\u09FF]/.test(text) ? "bn" : "en";
}

function t(en, bn) {
  return state.language === "bn" ? bn : en;
}

function addMessage(text, role = "bot") {
  const msg = document.createElement("div");
  msg.className = `message ${role}`;
  msg.textContent = text;
  el.messages.appendChild(msg);
  el.messages.scrollTop = el.messages.scrollHeight;
}

function normalize(s) {
  return s.toLowerCase().trim();
}

function looksLikeProductQuery(input) {
  const text = normalize(input);
  return [
    "food",
    "litter",
    "treat",
    "price",
    "available",
    "kitten",
    "cat",
    "dog",
    "product",
    "ache",
    "kothay",
    "দাম",
    "আছে",
    "কিটেন",
    "বিড়াল",
    "লিটার",
  ].some((k) => text.includes(k));
}

function looksLikeOrderIntent(input) {
  const text = normalize(input);
  return ["order", "buy", "place order", " কিনতে", "অর্ডার", "purchase"].some((k) => text.includes(k));
}

function looksLikeComplaintIntent(input) {
  const text = normalize(input);
  return ["wrong product", "damaged", "late delivery", "missing", "complaint", "অভিযোগ", "ভুল", "ড্যামেজ", "দেড়ি"].some(
    (k) => text.includes(k)
  );
}

function looksLikeTrackingIntent(input) {
  const text = normalize(input);
  return ["status", "track", "delivery", "order id", "স্ট্যাটাস", "ট্র্যাক", "ডেলিভারি"].some((k) => text.includes(k));
}

function wantsWhatsapp(input) {
  const text = normalize(input);
  return ["whatsapp", "agent", "human", "call", "হোয়াটসঅ্যাপ", "যোগাযোগ"].some((k) => text.includes(k));
}

function wantsStoreInfo(input) {
  const text = normalize(input);
  return ["address", "shop", "location", "store", "ঠিকানা", "লোকেশন"].some((k) => text.includes(k));
}

async function fetchProducts(query) {
  const encoded = encodeURIComponent(query);
  const endpoint = `${SHOPIFY_CONFIG.baseUrl}/products.json?limit=20&title=${encoded}`;
  const headers = SHOPIFY_CONFIG.storefrontToken
    ? { "X-Shopify-Storefront-Access-Token": SHOPIFY_CONFIG.storefrontToken }
    : {};

  const res = await fetch(endpoint, { headers });
  if (!res.ok) {
    throw new Error(`Failed to fetch Shopify products (${res.status})`);
  }
  const data = await res.json();
  return (data.products || []).map((p) => {
    const firstVariant = p.variants?.[0] || {};
    return {
      title: p.title,
      price: firstVariant.price || "N/A",
      available: Boolean(firstVariant.available),
      description: (p.body_html || "").replace(/<[^>]+>/g, "").slice(0, 130),
      image: p.images?.[0]?.src || "",
      link: `${SHOPIFY_CONFIG.baseUrl}/products/${p.handle}`,
      category: p.product_type || "General",
    };
  });
}

function formatProductResponse(products) {
  if (!products.length) {
    return t(
      "I could not find an exact product match right now. Please share the exact product name and I will check again.",
      "এই মুহূর্তে নির্দিষ্ট পণ্য খুঁজে পাইনি। পণ্যের সঠিক নাম দিলে আবার চেক করে দিচ্ছি।"
    );
  }

  const top = products.slice(0, 3);
  const lines = top.map((p, idx) => {
    const stock = p.available ? t("In stock", "স্টকে আছে") : t("Out of stock", "স্টক শেষ");
    return `${idx + 1}. ${p.title}\n${t("Price", "দাম")}: ৳${p.price} | ${stock}\n${t("Category", "ক্যাটাগরি")}: ${p.category}\n${t(
      "Details",
      "বিস্তারিত"
    )}: ${p.description || t("No description available", "কোনো বিবরণ নেই")}\n${t("Link", "লিংক")}: ${p.link}`;
  });

  const unavailable = top.every((p) => !p.available);
  const suggestion = unavailable
    ? t(
        "These are currently out of stock. I can suggest close alternatives if you want.",
        "এগুলো এখন স্টক আউট। চাইলে আমি কাছাকাছি বিকল্প সাজেস্ট করতে পারি।"
      )
    : "";

  return `${lines.join("\n\n")}\n${suggestion}`.trim();
}

function relatedRecommendations(input) {
  const text = normalize(input);
  if (text.includes("kitten")) {
    return t(
      "You may also like: kitten dry food, kitten wet food, and kitten milk replacer.",
      "এগুলিও নিতে পারেন: kitten dry food, kitten wet food, kitten milk replacer।"
    );
  }
  if (text.includes("litter") || text.includes("লিটার")) {
    return t(
      "Helpful add-ons: litter mat, litter scoop, and litter deodorizer.",
      "কাজের সাথে নিতে পারেন: litter mat, litter scoop, litter deodorizer।"
    );
  }
  return t(
    "If you want, I can recommend related products based on your pet type and age.",
    "চাইলে আপনার পোষা প্রাণীর ধরন ও বয়স অনুযায়ী সম্পর্কিত পণ্য সাজেস্ট করতে পারি।"
  );
}

async function postToSheet(payload) {
  const res = await fetch(APPS_SCRIPT_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error("Failed to send data to Google Apps Script");
  }
  return res.json().catch(() => ({}));
}

async function getOrderStatus(phoneOrId) {
  const url = `${APPS_SCRIPT_URL}?type=status&phone=${encodeURIComponent(phoneOrId)}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error("Status API unavailable");
  }
  return res.json().catch(() => ({}));
}

function nextMissing(fields, required) {
  return required.find((k) => !fields[k]);
}

function questionFor(field) {
  const map = {
    name: t("Please share your full name.", "আপনার পূর্ণ নামটি দিন।"),
    phone: t("Please share your phone number.", "আপনার ফোন নম্বর দিন।"),
    address: t("Please share your delivery address.", "ডেলিভারির ঠিকানাটি দিন।"),
    product: t("Which product do you want to order?", "কোন পণ্যটি অর্ডার করতে চান?"),
    quantity: t("How many units do you need?", "কতটি নিতে চান?"),
    orderRef: t("Please share your order reference (if available).", "অর্ডার রেফারেন্স থাকলে দিন।"),
    message: t("Please describe the issue briefly.", "সমস্যাটি সংক্ষেপে লিখুন।"),
    tracking: t("Please share your phone number or order ID.", "ফোন নম্বর বা অর্ডার আইডি দিন।"),
  };
  return map[field];
}

function parseFieldByMode(text) {
  if (state.mode === "order") {
    const missing = nextMissing(state.draft, requiredOrder);
    if (missing) state.draft[missing] = text.trim();
  }
  if (state.mode === "complaint") {
    const missing = nextMissing(state.draft, requiredComplaint);
    if (missing) state.draft[missing] = text.trim();
  }
  if (state.mode === "tracking") {
    state.draft.tracking = text.trim();
  }
}

async function processFlow() {
  if (state.mode === "order") {
    const missing = nextMissing(state.draft, requiredOrder);
    if (missing) {
      return addMessage(questionFor(missing));
    }

    await postToSheet({ type: "order", ...state.draft });
    state.mode = null;
    state.draft = {};
    return addMessage(
      t(
        "Thank you. Your order request is recorded successfully. If you need help, I am here anytime.",
        "ধন্যবাদ। আপনার অর্ডার অনুরোধ সফলভাবে নেওয়া হয়েছে। আরও সাহায্য লাগলে আমি আছি।"
      )
    );
  }

  if (state.mode === "complaint") {
    const missing = nextMissing(state.draft, requiredComplaint);
    if (missing) {
      return addMessage(questionFor(missing));
    }

    await postToSheet({
      type: "complaint",
      name: state.draft.name,
      phone: state.draft.phone,
      orderRef: state.draft.orderRef,
      message: state.draft.message,
    });
    state.mode = null;
    state.draft = {};
    return addMessage(
      t(
        "I am really sorry for the trouble. Your complaint has been submitted, and our team will contact you soon.",
        "অসুবিধার জন্য দুঃখিত। আপনার অভিযোগ জমা হয়েছে, আমাদের টিম দ্রুত যোগাযোগ করবে।"
      )
    );
  }

  if (state.mode === "tracking") {
    if (!state.draft.tracking) {
      return addMessage(questionFor("tracking"));
    }
    const status = await getOrderStatus(state.draft.tracking);
    state.mode = null;
    state.draft = {};
    return addMessage(
      t(
        `Here is your latest order update: ${status.status || "Processing"}.`,
        `আপনার অর্ডারের সর্বশেষ আপডেট: ${status.status || "Processing"}।`
      )
    );
  }
}

async function handleUserInput(input) {
  state.language = detectLanguage(input);

  if (state.mode) {
    parseFieldByMode(input);
    try {
      await processFlow();
    } catch (err) {
      addMessage(
        t(
          "I could not complete this request right now. Please try again shortly.",
          "এই অনুরোধটি এখন সম্পন্ন করা যাচ্ছে না। একটু পর আবার চেষ্টা করুন।"
        )
      );
    }
    return;
  }

  if (wantsStoreInfo(input)) {
    return addMessage(
      t(
        "Hello Pets BD\nADC Empire Plaza, Level 3, Shop 312\nDhanmondi 12/A\nWebsite: www.hellopetsbd.com",
        "Hello Pets BD\nADC Empire Plaza, Level 3, Shop 312\nDhanmondi 12/A\nWebsite: www.hellopetsbd.com"
      )
    );
  }

  if (wantsWhatsapp(input)) {
    return addMessage(
      t(
        "You can also contact us directly on WhatsApp for faster assistance: https://wa.me/+8801306616661",
        "দ্রুত সহায়তার জন্য সরাসরি WhatsApp এ যোগাযোগ করতে পারেন: https://wa.me/+8801306616661"
      )
    );
  }

  if (looksLikeOrderIntent(input)) {
    state.mode = "order";
    state.draft = {};
    return addMessage(
      t(
        "Sure, I can help place your order. Let me collect a few details.",
        "অবশ্যই, আমি অর্ডার প্লেস করতে সাহায্য করছি। কিছু তথ্য লাগবে।"
      ) +
        "\n" +
        questionFor("name")
    );
  }

  if (looksLikeComplaintIntent(input)) {
    state.mode = "complaint";
    state.draft = {};
    return addMessage(
      t(
        "I am sorry you faced this issue. I will record your complaint now.",
        "আপনি সমস্যায় পড়েছেন জেনে দুঃখিত। আমি এখন অভিযোগটি রেকর্ড করছি।"
      ) +
        "\n" +
        questionFor("name")
    );
  }

  if (looksLikeTrackingIntent(input)) {
    state.mode = "tracking";
    state.draft = {};
    return addMessage(questionFor("tracking"));
  }

  if (looksLikeProductQuery(input)) {
    state.recentInterest = input;
    try {
      const products = await fetchProducts(input);
      addMessage(formatProductResponse(products));
      addMessage(relatedRecommendations(input));
      return addMessage(
        t(
          "If you need help placing the order, I can assist you anytime.",
          "অর্ডার করতে সাহায্য লাগলে আমি যেকোনো সময় পাশে আছি।"
        )
      );
    } catch {
      return addMessage(
        t(
          "I could not fetch live products right now. Please share the exact product name and I will try again.",
          "এই মুহূর্তে লাইভ প্রোডাক্ট তথ্য আনা যাচ্ছে না। নির্দিষ্ট নাম দিলে আবার চেষ্টা করবো।"
        )
      );
    }
  }

  return addMessage(
    t(
      "I am here to help with products, orders, complaints, delivery status, and WhatsApp support. How may I assist you?",
      "আমি পণ্য তথ্য, অর্ডার, অভিযোগ, ডেলিভারি স্ট্যাটাস ও WhatsApp সহায়তায় সাহায্য করতে পারি। কীভাবে সাহায্য করতে পারি?"
    )
  );
}

el.form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = el.input.value.trim();
  if (!input) return;
  addMessage(input, "user");
  el.input.value = "";
  await handleUserInput(input);
});

el.clear.addEventListener("click", () => {
  el.messages.innerHTML = "";
  state.mode = null;
  state.draft = {};
  greet();
});

function greet() {
  addMessage(
    "Hello! I am HP_Bot from Hello Pets BD. I can help with live product info, order placement, complaints, and order tracking in both English and বাংলা."
  );
}

greet();
