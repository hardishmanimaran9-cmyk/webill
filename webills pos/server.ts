import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(express.json({ limit: "25mb" }));

const PORT = 3000;
const DB_PATH = path.join(process.cwd(), "data", "we_bills_db.json");

// Helper to keep DB in order
function readDb() {
  try {
    if (!fs.existsSync(DB_PATH)) {
      return { shops: [], products: [], invoices: [] };
    }
    const raw = fs.readFileSync(DB_PATH, "utf-8");
    return JSON.parse(raw);
  } catch (error) {
    console.error("Error reading database:", error);
    return { shops: [], products: [], invoices: [] };
  }
}

function writeDb(data: any) {
  try {
    const dir = path.dirname(DB_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), "utf-8");
  } catch (error) {
    console.error("Error writing database:", error);
  }
}

// Lazy load Gemini AI to prevent server crash if key is not yet set
let regionalClient: GoogleGenAI | null = null;
let standardClient: GoogleGenAI | null = null;

function getStandardGeminiClient(): GoogleGenAI {
  if (!standardClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is not set. Please set it in AI Studio Secrets manager.");
    }
    standardClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        }
      }
    });
  }
  return standardClient;
}

function getRegionalGeminiClient(): GoogleGenAI {
  if (!regionalClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is not set. Please set it in AI Studio Secrets manager.");
    }
    regionalClient = new GoogleGenAI({
      apiKey,
      project: process.env.GOOGLE_CLOUD_PROJECT || undefined,
      location: "asia-southeast1",
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        }
      }
    });
  }
  return regionalClient;
}

function getGeminiClient(): GoogleGenAI {
  // Return standard client by default for robust API operations that never fail with invalid argument errors
  return getStandardGeminiClient();
}

// Helper to provide robust retry and fallback when any Gemini model is busy or unavailable (error 503)
async function generateContentWithRetryAndFallback(params: {
  model?: string;
  contents: any;
  config?: any;
}) {
  const primaryModel = params.model || "gemini-3.5-flash";
  const modelsToTry = [
    primaryModel,
    "gemini-3.1-flash-lite",
    "gemini-flash-latest"
  ];

  let lastError: any = null;

  // Attempt using the regional client first (to satisfy the user's region preference),
  // but instantly fall back to the standard client if Vertex AI throws an 'invalid argument' or context error
  const clientsToTry = [
    { client: getRegionalGeminiClient(), isStandard: false },
    { client: getStandardGeminiClient(), isStandard: true }
  ];

  for (const { client, isStandard } of clientsToTry) {
    for (let i = 0; i < modelsToTry.length; i++) {
      const activeModel = modelsToTry[i];
      try {
        console.log(`Model rotation attempt ${i + 1}/${modelsToTry.length} (Standard Client: ${isStandard}): trying ${activeModel}`);
        const response = await client.models.generateContent({
          ...params,
          model: activeModel,
        });
        console.log(`Model query processed successfully on ${activeModel} (Standard Client: ${isStandard})`);
        return response;
      } catch (err: any) {
        lastError = err;
        const errMsg = err?.message || String(err);
        console.log(`Notice: Model ${activeModel} (Standard: ${isStandard}) is unreachable. Error: ${errMsg}`);

        // If we encounter any "invalid argument", location/region, or Vertex permission errors on the regional client,
        // instantly switch to the standard Client instead of wasting time rotating model configurations that will also fail.
        if (!isStandard && (
          errMsg.includes("invalid") || 
          errMsg.includes("location") || 
          errMsg.includes("argument") || 
          errMsg.includes("Vertex") ||
          errMsg.includes("400")
        )) {
          console.log("Detected Vertex AI regional configuration incompatibility during runtime, falling back immediately to the standard API client...");
          break; // break out of the modelsToTry loop for regional, initiating fallback to the standard client
        }

        if (i < modelsToTry.length - 1) {
          // Wait briefly before attempting our next model selection
          await new Promise((resolve) => setTimeout(resolve, i === 0 ? 300 : 500));
        }
      }
    }
  }

  console.log("All model candidates and clients in selection pool are fully congested.");
  throw lastError || new Error("Selected service models are currently under heavy load.");
}

// API Health
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});

// Database State Status
app.get("/api/db/status", (req, res) => {
  const db = readDb();
  res.json({
    shopsCount: db.shops?.length || 0,
    productsCount: db.products?.length || 0,
    invoicesCount: db.invoices?.length || 0
  });
});

// Shop Login
app.post("/api/shops/login", (req, res) => {
  const { shopId } = req.body;
  const db = readDb();
  const shop = db.shops.find((s: any) => s.id === shopId) || db.shops[0];
  if (shop) {
    res.json({ success: true, shop });
  } else {
    res.status(404).json({ success: false, message: "No shops registered. Please create one." });
  }
});

// Get Active Shops list
app.get("/api/shops", (req, res) => {
  const db = readDb();
  res.json({ success: true, shops: db.shops || [] });
});

// Shop Creation (Registration)
app.post("/api/shops/register", (req, res) => {
  const { name, currency, gstEnabled, gstNumber, gstRate, address, phone, footer } = req.body;
  if (!name) {
    return res.status(400).json({ success: false, message: "Shop Name is required" });
  }
  const db = readDb();
  const id = name.toLowerCase().replace(/[^a-z0-9]/g, "-") + "-" + Math.floor(Math.random() * 1000);
  
  // Choose currency symbol
  let symbol = "S$";
  if (currency === "USD") symbol = "$";
  else if (currency === "INR") symbol = "₹";
  else if (currency === "MYR") symbol = "RM";
  else if (currency === "EUR") symbol = "€";

  const newShop = {
    id,
    name,
    ownerEmail: req.headers["x-user-email"] || "vsurya132008@gmail.com",
    currency: currency || "SGD",
    currencySymbol: symbol,
    gstEnabled: gstEnabled ?? true,
    gstNumber: gstNumber || "SG-GST-" + Math.floor(100000 + Math.random() * 900000),
    gstRate: Number(gstRate) || 9,
    address: address || "Singapore Centre",
    phone: phone || "+65 8000 0000",
    footer: footer || "Thank you for your continuous support!"
  };

  db.shops.push(newShop);
  writeDb(db);
  res.json({ success: true, shop: newShop });
});

// Get Products
app.get("/api/products", (req, res) => {
  const db = readDb();
  res.json({ success: true, products: db.products || [] });
});

// Create or update Product
app.post("/api/products", (req, res) => {
  const { id, sku, name, category, sellingPrice, costPrice, stock, unit, shopId, salespersonName } = req.body;
  if (!name || isNaN(sellingPrice)) {
    return res.status(400).json({ success: false, message: "Product Name and valid selling price are required" });
  }
  const db = readDb();
  let updatedProducts = [...(db.products || [])];

  if (id) {
    // Edit Mode
    const index = updatedProducts.findIndex((p: any) => p.id === id);
    if (index !== -1) {
      updatedProducts[index] = {
        ...updatedProducts[index],
        sku: sku || updatedProducts[index].sku,
        name,
        category: category || updatedProducts[index].category,
        sellingPrice: Number(sellingPrice),
        costPrice: Number(costPrice) || 0,
        stock: isNaN(stock) ? updatedProducts[index].stock : Number(stock),
        unit: unit || updatedProducts[index].unit,
        salespersonName: salespersonName || updatedProducts[index].salespersonName || "System",
        lastUpdated: new Date().toISOString()
      };
    }
  } else {
    // Save New
    const newProduct = {
      id: "prod-" + Date.now() + "-" + Math.floor(Math.random() * 100),
      shopId: shopId || "singapore-shoppee",
      sku: sku || "SKU-" + Math.floor(1000 + Math.random() * 9000),
      name,
      category: category || "General",
      sellingPrice: Number(sellingPrice),
      costPrice: Number(costPrice) || Math.floor(Number(sellingPrice) * 0.55 * 100) / 100, // guess cost price if blank
      stock: isNaN(stock) ? 0 : Number(stock),
      unit: unit || "Unit",
      salespersonName: salespersonName || "System",
      lastUpdated: new Date().toISOString()
    };
    updatedProducts.push(newProduct);
  }

  db.products = updatedProducts;
  writeDb(db);
  res.json({ success: true, products: db.products });
});

// Unique Feature: Automated Stock Ingestion from Scanned Supply Receipts
app.post("/api/products/ingest-scanned", (req, res) => {
  const { products: scannedProducts, salespersonName } = req.body;
  if (!Array.isArray(scannedProducts)) {
    return res.status(400).json({ success: false, message: "Invalid scanned products list" });
  }
  const db = readDb();
  db.products = db.products || [];
  
  scannedProducts.forEach((scanned: any) => {
    // Try to matches existing product by name/sku
    const existingIndex = db.products.findIndex((p: any) => 
      p.sku === scanned.sku || p.name.toLowerCase() === scanned.name.toLowerCase()
    );
    
    if (existingIndex !== -1) {
      // Extract from scan, add count directly into current inventory stock!
      const addedStock = Number(scanned.stock) || 10;
      db.products[existingIndex].stock = (db.products[existingIndex].stock || 0) + addedStock;
      
      // Update pricing with latest scanned prices if available
      if (scanned.sellingPrice) db.products[existingIndex].sellingPrice = Number(scanned.sellingPrice);
      if (scanned.costPrice) db.products[existingIndex].costPrice = Number(scanned.costPrice);
      db.products[existingIndex].lastUpdated = new Date().toISOString();
      if (salespersonName) db.products[existingIndex].salespersonName = salespersonName;
    } else {
      // Create new product
      const newProduct = {
        id: "prod-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
        shopId: scanned.shopId || "singapore-shoppee",
        sku: scanned.sku || "SKU-" + Math.floor(1000 + Math.random() * 9000),
        name: scanned.name,
        category: scanned.category || "General",
        sellingPrice: Number(scanned.sellingPrice) || 5.00,
        costPrice: Number(scanned.costPrice) || (Number(scanned.sellingPrice) * 0.6) || 3.00,
        stock: Number(scanned.stock) || 20,
        unit: scanned.unit || "Unit",
        salespersonName: salespersonName || "AI Scanner Ingest",
        lastUpdated: new Date().toISOString()
      };
      db.products.push(newProduct);
    }
  });
  
  writeDb(db);
  res.json({ success: true, products: db.products });
});

// Get Customers List
app.get("/api/customers", (req, res) => {
  const db = readDb();
  res.json({ success: true, customers: db.customers || [] });
});

// Save Customer Profile
app.post("/api/customers", (req, res) => {
  const { name, phone, email, address } = req.body;
  if (!name) {
    return res.status(400).json({ success: false, message: "Customer Name is required" });
  }
  const db = readDb();
  db.customers = db.customers || [];

  // Prevent duplicates
  const existing = db.customers.find((c: any) => c.name.toLowerCase() === name.toLowerCase());
  if (existing) {
    if (phone) existing.phone = phone;
    if (email) existing.email = email;
    if (address) existing.address = address;
  } else {
    const newCustomer = {
      id: "cust-" + Date.now(),
      name,
      phone: phone || "N/A",
      email: email || "",
      address: address || "",
      registeredAt: new Date().toISOString()
    };
    db.customers.push(newCustomer);
  }

  writeDb(db);
  res.json({ success: true, customers: db.customers });
});

// Delete Product
app.post("/api/products/delete", (req, res) => {
  const { id } = req.body;
  const db = readDb();
  db.products = db.products.filter((p: any) => p.id !== id);
  writeDb(db);
  res.json({ success: true, products: db.products });
});

// Get Invoices
app.get("/api/invoices", (req, res) => {
  const db = readDb();
  res.json({ success: true, invoices: db.invoices || [] });
});

// Save single invoice
app.post("/api/invoices", (req, res) => {
  const invoice = req.body;
  if (!invoice || !invoice.items || invoice.items.length === 0) {
    return res.status(400).json({ success: false, message: "Valid invoice with items required" });
  }
  const db = readDb();
  db.products = db.products || [];
  db.invoices = db.invoices || [];
  db.customers = db.customers || [];
  
  // Update inventory stock on server
  invoice.items.forEach((item: any) => {
    const prod = db.products.find((p: any) => p.id === item.productId);
    if (prod) {
      prod.stock = Math.max(0, prod.stock - item.quantity);
    }
  });

  // Automatically save customer if provided
  if (invoice.customerName && invoice.customerName !== "Guest Customer" && invoice.customerName !== "Guest") {
    const match = db.customers.find((c: any) => c.name.toLowerCase() === invoice.customerName.toLowerCase());
    if (!match) {
      db.customers.push({
        id: "cust-" + Date.now(),
        name: invoice.customerName,
        phone: invoice.customerPhone || "N/A",
        registeredAt: new Date().toISOString()
      });
    }
  }

  db.invoices.push(invoice);
  writeDb(db);
  res.json({ success: true, invoices: db.invoices, products: db.products, customers: db.customers });
});

// Cancel Invoice / Return item stock
app.post("/api/invoices/cancel", (req, res) => {
  const { id } = req.body;
  const db = readDb();
  const invoice = db.invoices.find((inv: any) => inv.id === id);
  
  if (invoice && invoice.status !== "CANCELLED") {
    invoice.status = "CANCELLED";
    
    // Return the stock to products
    invoice.items.forEach((item: any) => {
      const prod = db.products.find((p: any) => p.id === item.productId);
      if (prod) {
        prod.stock += item.quantity;
      }
    });
    
    writeDb(db);
    res.json({ success: true, invoices: db.invoices, products: db.products });
  } else {
    res.status(404).json({ success: false, message: "Invoice not found or already cancelled" });
  }
});

// Sync offline items queue bulk
app.post("/api/invoices/sync", (req, res) => {
  const { invoices } = req.body;
  if (!invoices || !Array.isArray(invoices)) {
    return res.status(400).json({ success: false, message: "Array of invoices required to sync" });
  }
  const db = readDb();
  let syncCount = 0;

  invoices.forEach((offlineInv: any) => {
    // Avoid duplicates if they are already synced
    const exists = db.invoices.some((inv: any) => inv.id === offlineInv.id);
    if (!exists) {
      // Deduct stock for synced items
      offlineInv.items.forEach((item: any) => {
        const prod = db.products.find((p: any) => p.id === item.productId);
        if (prod) {
          prod.stock = Math.max(0, prod.stock - item.quantity);
        }
      });
      db.invoices.push(offlineInv);
      syncCount++;
    }
  });

  if (syncCount > 0) {
    writeDb(db);
  }

  res.json({ success: true, syncedCount: syncCount, invoices: db.invoices, products: db.products });
});

// --- GOOGLE GEMINI AI ROUTES ---

// Prompt 1: Parse voice invoice command
app.post("/api/gemini/parse-voice", async (req, res) => {
  const { text } = req.body;
  if (!text) return res.status(400).json({ success: false, message: "No speech input supplied." });

  try {
    const client = getGeminiClient();
    const db = readDb();

    // Pass existing list to align voice inputs
    const catalogSummary = db.products.map((p: any) => ({
      id: p.id,
      name: p.name,
      sellingPrice: p.sellingPrice
    }));

    const response = await generateContentWithRetryAndFallback({
      model: "gemini-3.5-flash",
      contents: `You are a helper voice-to-bill bot.
Analyze this user voice transcription text: "${text}".
Map items spoken to the following active shop items catalog if possible:
${JSON.stringify(catalogSummary, null, 2)}

If the items mentioned are in the catalog, resolve 'productId' to the catalog item 'id' and 'name' to the exact catalog 'name'.
If it is a new item that doesn't exist in the catalog, resolve 'productId' to null and estimate a logical 'sellingPrice' for it based on the name.
Extrapolate quantities from text (e.g. "three kaya jams" is quantity 3. "half a dozen" is quantity 6. If no quantity is mentioned, assume 1).

Response format must be valid JSON matching the schema below. Do not include markdown codeblocks, just JSON.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  productId: { type: Type.STRING, description: "Catalog ID of the product, or blank/null if new" },
                  name: { type: Type.STRING, description: "Resolved name of the item" },
                  quantity: { type: Type.INTEGER, description: "Quantity of the items mentioned" },
                  sellingPrice: { type: Type.NUMBER, description: "Matched catalog price or computed logical retail price" }
                },
                required: ["name", "quantity", "sellingPrice"]
              }
            }
          },
          required: ["items"]
        }
      }
    });

    const body = response.text ? JSON.parse(response.text) : { items: [] };
    res.json({ success: true, items: body.items || [] });
  } catch (error: any) {
    console.error("Parse voice error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Prompt 2: Visual bill / invoice photo scanner
app.post("/api/gemini/scan-bill", async (req, res) => {
  const { imageBase64, mimeType } = req.body;
  if (!imageBase64) return res.status(400).json({ success: false, message: "No image file provided." });

  try {
    const client = getGeminiClient();
    const imagePart = {
      inlineData: {
        data: imageBase64,
        mimeType: mimeType || "image/jpeg"
      }
    };
    const textPart = {
      text: `Analyze this receipt, inventory list, or invoice snapshot. 
Extract the items, total prices, codes, or catalog records, categories, and estimates of stock counts format. 
Properly propercase item names. Generate appropriate product details suited for our stock list.
Compute an logical costPrice (usually about 50-65% of selling price) so we can run accurate P&L intelligence.
Return the output strictly in the requested JSON structure.`
    };

    const response = await generateContentWithRetryAndFallback({
      model: "gemini-3.5-flash",
      contents: { parts: [imagePart, textPart] },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            products: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  sku: { type: Type.STRING, description: "Auto SKU code from slip or unique string" },
                  name: { type: Type.STRING, description: "Clean item description" },
                  category: { type: Type.STRING, description: "One of Food & Beverage, Healthcare & Wellness, Home Goods, Apparel, or General" },
                  sellingPrice: { type: Type.NUMBER, description: "Standard selling price on receipt/invoice, or estimated retail price" },
                  costPrice: { type: Type.NUMBER, description: "Supplier cost price. If not visible calculate around 60% of retail" },
                  stock: { type: Type.INTEGER, description: "Stock count or quantity from the record. Defaylt to 20 if unclear" },
                  unit: { type: Type.STRING, description: "Unit, e.g., Jar, Pack, Bottle, Box, Unit" }
                },
                required: ["name", "sellingPrice"]
              }
            }
          },
          required: ["products"]
        }
      }
    });

    const parsed = response.text ? JSON.parse(response.text) : { products: [] };
    res.json({ success: true, products: parsed.products || [] });
  } catch (error: any) {
    console.error("Scan bill photo error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Prompt 3: Dead stock killer + Custom promotions
app.post("/api/gemini/dead-stock", async (req, res) => {
  try {
    const client = getGeminiClient();
    const db = readDb();

    const stats = {
      products: db.products,
      invoices: db.invoices
    };

    const response = await generateContentWithRetryAndFallback({
      model: "gemini-3.5-flash",
      contents: `You are the ultimate Singapore Retail Strategist Auntie/Uncle. 
Analyze these current product stocks and invoices listed. Highlight slower-moving items ("Dead Stock")—prioritizing those with higher stock and no recent sales (stock > 5) or items close to expiring/stale.
Supply a custom percentage markdown plan (e.g. 15%, 30% discount) to clear it FAST.
Generate a persuasive, ultra catch-ey WhatsApp/SMS marketing message script using sweet localized Singlish terms ("Lak", "Mah", "Uncle", "Chup", "Lobang") to entice customers.
Inventory and sales data: ${JSON.stringify(stats, null, 2)}
Return the output strictly in the requested JSON structure.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            recommendations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  productId: { type: Type.STRING },
                  productName: { type: Type.STRING },
                  discountPercent: { type: Type.INTEGER, description: "Clearance discount percentage" },
                  reason: { type: Type.STRING, description: "Why this item matches dead stock behavior" },
                  whatsappMessage: { type: Type.STRING, description: "Persuasive blast message for WhatsApp" }
                },
                required: ["productId", "productName", "discountPercent", "reason", "whatsappMessage"]
              }
            }
          },
          required: ["recommendations"]
        }
      }
    });

    const parsed = response.text ? JSON.parse(response.text) : { recommendations: [] };
    res.json({ success: true, recommendations: parsed.recommendations || [] });
  } catch (error: any) {
    console.error("Dead stock error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Prompt 4: Owner Advisor intelligence and Loss Autopsy
app.post("/api/gemini/advisor", async (req, res) => {
  try {
    const client = getGeminiClient();
    const db = readDb();

    // Summarize business details to keep prompt compact and precise
    const invoices = db.invoices || [];
    const products = db.products || [];

    const totalSales = invoices.length;
    const paidInvoices = invoices.filter((i: any) => i.status === "PAID");
    const cancelledInvoices = invoices.filter((i: any) => i.status === "CANCELLED");

    let totalRevenue = 0;
    let totalCogs = 0;
    let itemSalesMap: Record<string, number> = {};

    paidInvoices.forEach((inv: any) => {
      totalRevenue += inv.totalAmount || 0;
      inv.items.forEach((item: any) => {
        itemSalesMap[item.productId || "unknown"] = (itemSalesMap[item.productId || "unknown"] || 0) + item.quantity;
        const matchingProd = products.find((p: any) => p.id === item.productId);
        if (matchingProd) {
          totalCogs += (matchingProd.costPrice || 0) * item.quantity;
        }
      });
    });

    const netProfit = totalRevenue - totalCogs;
    const lossValue = cancelledInvoices.reduce((acc, current) => acc + (current.totalAmount || 0), 0);

    const promptText = `You are Singapore's premier retail financial strategist advisor. 
Deliver a visual "Owner Advice & Financial Autopsy" report for our shop:
Shop Details: ${JSON.stringify(db.shops?.[0] || {}, null, 2)}
Sales Summary Metrics:
- Total Transactions: ${totalSales}
- Paid Invoices: ${paidInvoices.length} (Revenue Collected: ${totalRevenue.toFixed(2)})
- Cancelled Invoices: ${cancelledInvoices.length} (Financial Loss/Autopsy: ${lossValue.toFixed(2)})
- Cost of Goods Sold (COGS): ${totalCogs.toFixed(2)}
- Net Profit Margin: ${netProfit.toFixed(2)}
- Top Selling Items metrics: ${JSON.stringify(itemSalesMap)}

Output a stellar, high-impact, professional executive summary formatted in Markdown. It must include:
1. "Financial Pulse & Loss Autopsy" (Brief critique of profit percentages and the impact of cancelled invoices)
2. "Category Demand Velocity" (Identify which categories are high in demand vs. which ones are locking down cashflow)
3. "Actionable Business Lobangs" (Exactly 3 hyper-lucrative strategies for the shop owner to implement tomorrow)

Keep the Tone highly warm, knowledgeable, strategic, and professional. Use markdown bolding extensively for readability.`;

    const response = await generateContentWithRetryAndFallback({
      model: "gemini-3.5-flash",
      contents: promptText
    });

    res.json({ success: true, adviceMarkdown: response.text || "No advice compiled." });
  } catch (error: any) {
    console.error("Advisor metrics error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});


// Serve React build resources
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`WeBills POS Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
