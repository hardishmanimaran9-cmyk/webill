import React, { useState, useEffect, useRef } from "react";
import { 
  DollarSign, Package, History, ShoppingCart, PieChart, Mic, MicOff, Camera, 
  RefreshCw, FileText, Check, Trash2, Plus, Minus, Search, Share2, X, 
  Sparkles, Wifi, WifiOff, Building2, AlertTriangle, FileSpreadsheet,
  Store, Send, Percent, ArrowRight, Printer, Info, CheckCircle, ListPlus, Flame, Edit2,
  Users, LogOut, ChevronRight, User
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Shop, Product, Invoice, InvoiceItem, DeadStockRecommendation, Customer } from "./types";
import { translations, languages, Language } from "./translations";

export default function App() {
  // Global Language Configuration
  const [lang, setLang] = useState<Language>("en");
  const t = translations[lang];

  // User Authentication Context
  interface UserSession {
    name: string;
    role: "Admin" | "Salesperson";
  }
  const [user, setUser] = useState<UserSession | null>(null);
  
  // Login input states
  const [loginName, setLoginName] = useState<string>("");
  const [loginRole, setLoginRole] = useState<"Admin" | "Salesperson">("Salesperson");
  const [loginError, setLoginError] = useState<string>("");

  // Common UI State
  const [activeTab, setActiveTab] = useState<"pos" | "products" | "invoices" | "customers" | "advisor" | "shop-profile">("pos");
  const [shop, setShop] = useState<Shop | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [offlineQueue, setOfflineQueue] = useState<Invoice[]>([]);
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [loading, setLoading] = useState<boolean>(true);

  // Active Cart State
  const [cart, setCart] = useState<{ product: Product; quantity: number }[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");
  const [posCustomerName, setPosCustomerName] = useState<string>("");
  const [posCustomerPhone, setPosCustomerPhone] = useState<string>("");
  const [paymentMode, setPaymentMode] = useState<"Cash" | "PayNow" | "Card" | "Nets">("PayNow");

  // Search / Filters
  const [productSearch, setProductSearch] = useState<string>("");
  const [activeCategory, setActiveCategory] = useState<string>("All");
  const [invoiceSearch, setInvoiceSearch] = useState<string>("");
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<string>("All");
  const [customerSearch, setCustomerSearch] = useState<string>("");

  // Customer Creator State (Target Tab)
  const [newCustName, setNewCustName] = useState<string>("");
  const [newCustPhone, setNewCustPhone] = useState<string>("");
  const [newCustEmail, setNewCustEmail] = useState<string>("");
  const [newCustAddress, setNewCustAddress] = useState<string>("");

  // AI Voice Invoicing
  const [voiceInputText, setVoiceInputText] = useState<string>("");
  const [isListening, setIsListening] = useState<boolean>(false);
  const [voiceLoading, setVoiceLoading] = useState<boolean>(false);
  const [voiceError, setVoiceError] = useState<string>("");
  const [micActive, setMicActive] = useState<boolean>(false);

  // Visual Bill Scanner
  const [scanLoading, setScanLoading] = useState<boolean>(false);
  const [scannedItemsModal, setScannedItemsModal] = useState<Product[] | null>(null);
  const [scannedSource, setScannedSource] = useState<"catalog" | "cart">("catalog");

  // Daily AI Advisor
  const [adviceMarkdown, setAdviceMarkdown] = useState<string>("");
  const [advisorLoading, setAdvisorLoading] = useState<boolean>(false);
  const [recommendations, setRecommendations] = useState<DeadStockRecommendation[]>([]);
  const [deadStockLoading, setDeadStockLoading] = useState<boolean>(false);

  // Individual product editor
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
  const [isSavingProduct, setIsSavingProduct] = useState<boolean>(false);

  // Print Invoice target
  const [printedInvoice, setPrintedInvoice] = useState<Invoice | null>(null);
  const [invoiceLayout, setInvoiceLayout] = useState<"classic" | "thermal" | "gst" | "minimal">("classic");
  const [activeFloatingDrawer, setActiveFloatingDrawer] = useState<"none" | "voice" | "scan">("none");

  // Shop setup registration
  const [registeringShop, setRegisteringShop] = useState<boolean>(false);
  const [newShopForm, setNewShopForm] = useState<Omit<Shop, "id" | "ownerEmail" | "currencySymbol">>({
    name: "",
    currency: "SGD",
    gstEnabled: true,
    gstNumber: "",
    gstRate: 9,
    address: "",
    phone: "",
    footer: ""
  });

  const recognitionRef = useRef<any>(null);

  // Track online status & boost strap
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      triggerOfflineSync();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    bootstrapApp();

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Offline queue loading
  useEffect(() => {
    const cachedQueue = localStorage.getItem("WeBills_offline_queue");
    if (cachedQueue) {
      setOfflineQueue(JSON.parse(cachedQueue));
    }
  }, []);

  // Fetch from servers
  const bootstrapApp = async () => {
    setLoading(true);
    try {
      // Load Shop register
      const shopRes = await fetch("/api/shops/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shopId: "singapore-shoppee" })
      });
      const shopData = await shopRes.json();
      if (shopData.success && shopData.shop) {
        setShop(shopData.shop);
      } else {
        setRegisteringShop(true);
      }

      // Load products catalog
      const prodRes = await fetch("/api/products");
      const prodData = await prodRes.json();
      if (prodData.success) {
        setProducts(prodData.products);
      }

      // Load Invoices
      const invRes = await fetch("/api/invoices");
      const invData = await invRes.json();
      if (invData.success) {
        setInvoices(invData.invoices);
      }

      // Load Customers
      const custRes = await fetch("/api/customers");
      const custData = await custRes.json();
      if (custData.success) {
        setCustomers(custData.customers);
      }

    } catch (err) {
      console.warn("Offline boot triggered.", err);
    } finally {
      setLoading(false);
    }
  };

  const triggerOfflineSync = async () => {
    if (offlineQueue.length === 0) return;
    try {
      const res = await fetch("/api/invoices/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoices: offlineQueue })
      });
      const data = await res.json();
      if (data.success) {
        setInvoices(data.invoices);
        setProducts(data.products);
        setCustomers(data.customers || customers);
        setOfflineQueue([]);
        localStorage.removeItem("WeBills_offline_queue");
      }
    } catch (e) {
      console.warn("Sync queue failed.", e);
    }
  };

  const addToOfflineQueue = (invoice: Invoice) => {
    const updated = [...offlineQueue, invoice];
    setOfflineQueue(updated);
    localStorage.setItem("WeBills_offline_queue", JSON.stringify(updated));
    setInvoices(prev => [invoice, ...prev]);
  };

  // Login handler
  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginName.trim()) {
      setLoginError("Please enter your name context to proceed.");
      return;
    }
    setUser({
      name: loginName.trim(),
      role: loginRole
    });
    setLoginError("");
    setLoginName("");
  };

  // --- CART FUNCTIONS ---
  const handleAddToCart = (product: Product) => {
    if (product.stock <= 0) {
      alert(`"${product.name}" is out of inventory stock.`);
      return;
    }
    const index = cart.findIndex(item => item.product.id === product.id);
    if (index !== -1) {
      const updated = [...cart];
      if (updated[index].quantity >= product.stock) {
        alert(`Cannot exceed current available stock of ${product.stock} items.`);
        return;
      }
      updated[index].quantity += 1;
      setCart(updated);
    } else {
      setCart([...cart, { product, quantity: 1 }]);
    }
  };

  const handleUpdateCartQuantity = (productId: string, delta: number) => {
    const matched = cart.find(item => item.product.id === productId);
    if (!matched) return;
    if (delta > 0 && matched.quantity >= matched.product.stock) {
      alert(`Cannot exceed current available stock of ${matched.product.stock} items.`);
      return;
    }

    const updated = cart.map(item => {
      if (item.product.id === productId) {
        const nextQ = item.quantity + delta;
        return { ...item, quantity: Math.max(1, nextQ) };
      }
      return item;
    });
    setCart(updated);
  };

  const handleRemoveFromCart = (productId: string) => {
    setCart(cart.filter(item => item.product.id !== productId));
  };

  const calculateCartSubtotal = () => {
    return cart.reduce((sum, item) => sum + (item.product.sellingPrice * item.quantity), 0);
  };

  const calculateCartGST = (subtotal: number) => {
    if (!shop || !shop.gstEnabled) return 0;
    return subtotal * (shop.gstRate / 100);
  };

  const handleCreateInvoice = async () => {
    if (cart.length === 0) return;
    if (!shop) return;

    const subtotal = calculateCartSubtotal();
    const gstAmount = calculateCartGST(subtotal);
    const totalAmount = subtotal + gstAmount;

    // Determine final customer context
    let finalCustomerName = "Guest Customer";
    let finalCustomerPhone = "N/A";

    if (selectedCustomerId) {
      const match = customers.find(c => c.id === selectedCustomerId);
      if (match) {
        finalCustomerName = match.name;
        finalCustomerPhone = match.phone;
      }
    } else if (posCustomerName.trim()) {
      finalCustomerName = posCustomerName.trim();
      finalCustomerPhone = posCustomerPhone.trim() || "N/A";
    }

    const invoiceItems: InvoiceItem[] = cart.map(item => ({
      productId: item.product.id,
      name: item.product.name,
      quantity: item.quantity,
      sellingPrice: item.product.sellingPrice,
      total: item.product.sellingPrice * item.quantity
    }));

    const newInvoice: Invoice = {
      id: "inv-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
      shopId: shop.id,
      invoiceNumber: `INV-2026-${String(invoices.length + offlineQueue.length + 1).padStart(3, "0")}`,
      items: invoiceItems,
      subtotal,
      gstAmount,
      totalAmount,
      paymentMode,
      customerName: finalCustomerName,
      customerPhone: finalCustomerPhone,
      salespersonName: user?.name || "System",
      timestamp: new Date().toISOString(),
      status: "PAID"
    };

    if (isOnline) {
      try {
        setLoading(true);
        const res = await fetch("/api/invoices", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(newInvoice)
        });
        const data = await res.json();
        if (data.success) {
          setInvoices(data.invoices);
          setProducts(data.products);
          setCustomers(data.customers || []);
          setPrintedInvoice(newInvoice);
          setCart([]);
          setPosCustomerName("");
          setPosCustomerPhone("");
          setSelectedCustomerId("");
        }
      } catch (err) {
        console.warn("Failed saving invoice to stream. Saving offline.", err);
        addToOfflineQueue(newInvoice);
        setPrintedInvoice(newInvoice);
        setCart([]);
        setPosCustomerName("");
        setPosCustomerPhone("");
        setSelectedCustomerId("");
      } finally {
        setLoading(false);
      }
    } else {
      addToOfflineQueue(newInvoice);
      setPrintedInvoice(newInvoice);
      setCart([]);
      setPosCustomerName("");
      setPosCustomerPhone("");
      setSelectedCustomerId("");
    }
  };

  const handleCancelInvoice = async (invoiceId: string) => {
    if (!confirm("Are you sure you want to cancel this bill? This returns stock in shop keeper ledger.")) return;
    try {
      setLoading(true);
      const res = await fetch("/api/invoices/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: invoiceId })
      });
      const data = await res.json();
      if (data.success) {
        setInvoices(data.invoices);
        setProducts(data.products);
      }
    } catch (e) {
      alert("Error canceling transaction. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustName.trim()) return;

    try {
      setLoading(true);
      const res = await fetch("/api/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newCustName.trim(),
          phone: newCustPhone.trim() || "N/A",
          email: newCustEmail.trim() || "",
          address: newCustAddress.trim() || ""
        })
      });
      const data = await res.json();
      if (data.success) {
        setCustomers(data.customers);
        setNewCustName("");
        setNewCustPhone("");
        setNewCustEmail("");
        setNewCustAddress("");
        alert("Customer profile registered successfully!");
      }
    } catch (err) {
      alert("Offline customer cached.");
    } finally {
      setLoading(false);
    }
  };

  // --- SPEECH PARSER ---
  const handleStartListening = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceError("Web Speech API is not supported on this context. Type inside our keyboard autopilot box below!");
      setMicActive(true);
      return;
    }

    try {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      recognitionRef.current.lang = lang === "zh" ? "zh-CN" : "en-SG";

      recognitionRef.current.onstart = () => {
        setIsListening(true);
        setVoiceError("");
      };

      recognitionRef.current.onresult = (event: any) => {
        const text = event.results[0][0].transcript;
        setVoiceInputText(text);
        setIsListening(false);
        processVoiceText(text);
      };

      recognitionRef.current.onerror = () => {
        setIsListening(false);
        setVoiceError("Mic permission is constrained within iframe preview. Type inside the Quick Keyboard box below to execute.");
        setMicActive(true);
      };

      recognitionRef.current.onend = () => setIsListening(false);
      recognitionRef.current.start();
    } catch (err) {
      setMicActive(true);
    }
  };

  const handleStopListening = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setIsListening(false);
  };

  const processVoiceText = async (textToParse: string) => {
    const textStr = textToParse || voiceInputText;
    if (!textStr.trim()) return;

    setVoiceLoading(true);
    setVoiceError("");
    try {
      const res = await fetch("/api/gemini/parse-voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: textStr })
      });
      const data = await res.json();
      if (data.success && data.items) {
        const parsedItems: any[] = data.items;
        
        const itemsToAppend = parsedItems.map(item => {
          let matchedProd = products.find(p => p.id === item.productId || p.name.toLowerCase().includes(item.name.toLowerCase()));
          if (!matchedProd) {
            matchedProd = {
              id: "trans-" + Date.now() + Math.random(),
              shopId: shop?.id || "singapore-shoppee",
              sku: "AI-GEN",
              name: item.name,
              category: "General",
              sellingPrice: item.sellingPrice || 5.0,
              costPrice: (item.sellingPrice || 5.0) * 0.6,
              stock: 99,
              unit: "Unit",
              lastUpdated: new Date().toISOString()
            };
          }
          return { product: matchedProd, quantity: item.quantity || 1 };
        });

        setCart(prev => {
          const newCart = [...prev];
          itemsToAppend.forEach(appendItem => {
            const index = newCart.findIndex(c => c.product.name.toLowerCase() === appendItem.product.name.toLowerCase());
            if (index !== -1) {
              newCart[index].quantity += appendItem.quantity;
            } else {
              newCart.push(appendItem);
            }
          });
          return newCart;
        });

        setVoiceInputText("");
      } else {
        setVoiceError(data.message || "Interpretation returned blank cart mapping.");
      }
    } catch (e: any) {
      setVoiceError("No Gemini key found. Try clicking catalog manually or add mockup key.");
    } finally {
      setVoiceLoading(false);
    }
  };

  // --- IMAGE RECEIPT UPLOADS AND AUTO STOCK INGESTION ---
  const handlePhotoUpload = async (event: React.ChangeEvent<HTMLInputElement>, source: "catalog" | "cart") => {
    const file = event.target.files?.[0];
    if (!file) return;

    setScannedSource(source);
    setScanLoading(true);

    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64String = (reader.result as string).split(",")[1];
      try {
        const response = await fetch("/api/gemini/scan-bill", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageBase64: base64String,
            mimeType: file.type
          })
        });
        const data = await response.json();
        if (data.success && data.products) {
          setScannedItemsModal(data.products);
        } else {
          alert(data.message || "Failed parsing items from photo.");
        }
      } catch (err: any) {
        alert("Scanner failure. Provide GEMINI_API_KEY in Settings." + err.message);
      } finally {
        setScanLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  // True stock merge ingestion!
  const handleImportScannedItemsAndAddStock = async () => {
    if (!scannedItemsModal) return;
    setLoading(true);

    try {
      const res = await fetch("/api/products/ingest-scanned", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          products: scannedItemsModal,
          salespersonName: user?.name || "System Ingest"
        })
      });
      const data = await res.json();
      if (data.success) {
        setProducts(data.products);
        alert("Stock updated! Items successfully matched, created, and count added to current ledger.");
      } else {
        alert("Server failed to ingest stock increments.");
      }
    } catch (e) {
      alert("Error synchronizing stock increments.");
    } finally {
      setScannedItemsModal(null);
      setLoading(false);
    }
  };

  // --- LIVE ADVISOR ---
  const handleLoadAdvisorAdvice = async () => {
    setAdvisorLoading(true);
    setAdviceMarkdown("");
    try {
      const res = await fetch("/api/gemini/advisor", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        setAdviceMarkdown(data.adviceMarkdown);
      } else {
        setAdviceMarkdown("Draft failed. Add sales invoice records to output live financial autopsy reports.");
      }
    } catch (e: any) {
      setAdviceMarkdown("Auntie feedback: Fill in some checkout sales or supply scans. This live system audits your current registered database!");
    } finally {
      setAdvisorLoading(false);
    }
  };

  const handleLoadDeadStockKiller = async () => {
    setDeadStockLoading(true);
    try {
      const res = await fetch("/api/gemini/dead-stock", { method: "POST" });
      const data = await res.json();
      if (data.success && data.recommendations) {
        setRecommendations(data.recommendations);
      }
    } catch (e) {
      console.warn("Could not retrieve slow stocks.");
    } finally {
      setDeadStockLoading(false);
    }
  };

  const handleApplyClearanceAutopilot = async (rec: DeadStockRecommendation) => {
    const item = products.find(p => p.id === rec.productId);
    if (!item) return;

    const discountAmount = item.sellingPrice * (rec.discountPercent / 100);
    const newPrice = Math.max(item.costPrice + 0.1, item.sellingPrice - discountAmount);

    setLoading(true);
    try {
      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...item,
          sellingPrice: Math.floor(newPrice * 100) / 100,
          salespersonName: user?.name || "Autopilot"
        })
      });
      const data = await res.json();
      if (data.success) {
        setProducts(data.products);
        setRecommendations(prev => prev.filter(r => r.productId !== rec.productId));
        alert(`Clearance Price setup compiled! ${item.name} set to ${shop?.currencySymbol} ${newPrice.toFixed(2)}.`);
      }
    } catch (e) {
      alert("Error updating price drop.");
    } finally {
      setLoading(false);
    }
  };

  const handleOpenProductEdit = (prod?: Product) => {
    if (prod) {
      setEditingProduct(prod);
    } else {
      setEditingProduct({
        sku: "SKU-" + (products.length + 101),
        name: "",
        category: "Food & Beverage",
        sellingPrice: 0.0,
        costPrice: 0.0,
        stock: 50,
        unit: "Unit",
        salespersonName: user?.name || ""
      });
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct?.name || isNaN(editingProduct.sellingPrice || 0)) return;

    setIsSavingProduct(true);
    try {
      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...editingProduct,
          salespersonName: editingProduct.salespersonName || user?.name || "System"
        })
      });
      const data = await res.json();
      if (data.success) {
        setProducts(data.products);
        setEditingProduct(null);
      }
    } catch (err) {
      alert("Offline simulation saved.");
      setEditingProduct(null);
    } finally {
      setIsSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (!confirm("Are you sure? This deletes from products item master.")) return;
    try {
      setLoading(true);
      const res = await fetch("/api/products/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id })
      });
      const data = await res.json();
      if (data.success) {
        setProducts(data.products);
      }
    } catch (e) {
      alert("Failure deleting catalog item.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterShop = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/shops/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newShopForm)
      });
      const data = await res.json();
      if (data.success) {
        setShop(data.shop);
        setRegisteringShop(false);
      }
    } catch (e) {
      setShop({
        ...newShopForm,
        id: "cached-shop",
        ownerEmail: "vsurya132008@gmail.com",
        currencySymbol: "S$"
      });
      setRegisteringShop(false);
    } finally {
      setLoading(false);
    }
  };

  // Search filter computes
  const filteredProducts = products.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(productSearch.toLowerCase()) || p.sku.toLowerCase().includes(productSearch.toLowerCase());
    const matchesCategory = activeCategory === "All" || p.category === activeCategory;
    return matchesSearch && matchesCategory;
  });

  const filteredCustomers = customers.filter(c => {
    return c.name.toLowerCase().includes(customerSearch.toLowerCase()) || c.phone.includes(customerSearch);
  });

  const categories = ["All", ...Array.from(new Set(products.map(p => p.category)))];

  const paidInvoices = invoices.filter(inv => inv.status === "PAID");
  const cancelledInvoices = invoices.filter(inv => inv.status === "CANCELLED");
  const totalCollectedRevenue = paidInvoices.reduce((sum, inv) => sum + inv.totalAmount, 0);
  const totalFinancialLoss = cancelledInvoices.reduce((sum, inv) => sum + inv.totalAmount, 0);

  let totalCogsCalculated = 0;
  paidInvoices.forEach(inv => {
    inv.items.forEach(item => {
      const orig = products.find(p => p.id === item.productId || p.name === item.name);
      if (orig) {
        totalCogsCalculated += (orig.costPrice || 0) * item.quantity;
      } else {
        totalCogsCalculated += (item.sellingPrice * 0.55) * item.quantity;
      }
    });
  });
  const netEarnings = totalCollectedRevenue - totalCogsCalculated;

  // Render Login state if not authenticated
  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-between py-12 px-4 font-sans select-none" style={{ backgroundImage: "radial-gradient(circle at top right, rgba(16, 185, 129, 0.08), transparent)" }}>
        {/* Top Language Select bar in login */}
        <div className="max-w-md mx-auto w-full flex justify-end mb-4">
          <div className="flex items-center space-x-1.5 bg-white border border-slate-200 p-1.5 rounded-full shadow-xs">
            {languages.map((l) => (
              <button
                key={l.code}
                onClick={() => setLang(l.code as Language)}
                className={`text-[11px] font-extrabold px-2.5 py-1 rounded-full transition-all ${lang === l.code ? "bg-emerald-600 text-white shadow-xs" : "text-slate-500 hover:text-slate-800"}`}
              >
                {l.label.split(" ")[0]}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 flex items-center justify-center">
          <div className="bg-white rounded-3xl p-8 max-w-sm w-full border border-slate-100 shadow-xl space-y-6">
            
            <div className="text-center space-y-2">
              <div className="inline-flex bg-emerald-50 border border-emerald-100 text-emerald-700 p-3.5 rounded-2xl">
                <Store className="w-7 h-7" />
              </div>
              <h2 className="text-xl font-black text-slate-900 tracking-tight">{t.loginTitle}</h2>
              <p className="text-xs text-slate-400 font-medium leading-relaxed">{t.loginSub}</p>
            </div>

            <form onSubmit={handleLoginSubmit} className="space-y-4 text-xs">
              <div className="space-y-1.5">
                <label className="font-bold text-slate-600 block">{t.role}</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setLoginRole("Admin")}
                    className={`py-2 px-3.5 rounded-xl font-bold transition flex items-center justify-center space-x-1.5 border ${loginRole === "Admin" ? "bg-emerald-50 border-emerald-300 text-emerald-800 font-black" : "bg-slate-50 border-slate-200 text-slate-600"}`}
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>{t.adminOwner}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLoginRole("Salesperson")}
                    className={`py-2 px-3.5 rounded-xl font-bold transition flex items-center justify-center space-x-1.5 border ${loginRole === "Salesperson" ? "bg-emerald-50 border-emerald-300 text-emerald-800 font-black" : "bg-slate-50 border-slate-200 text-slate-600"}`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>{t.salespersonRole}</span>
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-600 block">{t.salespersonRole} {t.customer}</label>
                <input
                  type="text"
                  required
                  placeholder={t.usernamePlace}
                  value={loginName}
                  onChange={(e) => setLoginName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium transition"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-600 block">Security Key (Pin)</label>
                <input
                  type="password"
                  placeholder={t.passwordPlace}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 focus:bg-white focus:border-emerald-500 focus:outline-none transition"
                />
              </div>

              {loginError && (
                <p className="text-rose-600 font-bold text-[10px] text-center">{loginError}</p>
              )}

              <button
                type="submit"
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black py-3 rounded-xl shadow-md cursor-pointer transition text-center text-xs flex items-center justify-center space-x-1.5"
              >
                <span>{t.loginBtn}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </form>

            {/* In case store needs bootstrapping first welcome */}
            <div className="pt-3 border-t border-slate-100 text-center text-[10px] text-slate-400 space-y-2">
              <p>{t.notRegistered}</p>
              <button
                onClick={() => setRegisteringShop(true)}
                className="text-emerald-600 font-bold hover:underline font-mono"
              >
                {t.quickDemoUser}
              </button>
            </div>

          </div>
        </div>

        {/* Footer */}
        <div className="text-center text-[10px] text-slate-400 font-mono">
          <span>WeBills POS Terminal v2.16 • GST Compliant SG</span>
        </div>
      </div>
    );
  }

  // --- MAIN LAYOUT PAGE ---
  return (
    <div className="min-h-screen pb-24 md:pb-6 bg-slate-50/50 font-sans relative select-none" id="main_container">
      
      {/* APP HEADER */}
      <header className="sticky top-0 z-40 bg-white border-b border-slate-100 px-4 py-3 shadow-xs" id="app_header">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          
          <div className="flex items-center space-x-3">
            <div className="bg-emerald-600 text-white rounded-xl p-2 font-black tracking-tight text-lg flex items-center justify-center shadow-xs">
              <span>WB</span>
            </div>
            <div>
              <h1 className="text-sm md:text-base font-bold tracking-tight text-slate-800">{shop ? shop.name : "WeBills POS"}</h1>
              <p className="text-[10px] text-emerald-600 font-mono flex items-center">
                <span>{user.role === "Admin" ? t.adminOwner : t.salespersonRole}: <b className="text-emerald-800">{user.name}</b></span>
                <span className="mx-1.5">•</span>
                <span>GST ({shop?.gstRate || 9}%)</span>
              </p>
            </div>
          </div>

          {/* Language Toggle and Logout operations */}
          <div className="flex items-center space-x-2">
            {/* Inline Fast Language Selector */}
            <div className="hidden sm:flex items-center bg-slate-100/80 p-0.5 border rounded-lg space-x-0.5">
              {languages.map((l) => (
                <button
                  key={l.code}
                  onClick={() => setLang(l.code as Language)}
                  className={`text-[10px] font-bold px-2 py-1 rounded transition ${lang === l.code ? "bg-white text-emerald-700 shadow-xs" : "text-slate-500 hover:text-slate-800"}`}
                >
                  {l.label.split(" ")[0]}
                </button>
              ))}
            </div>

            {/* Mobile Language Pill Selector dropdown alternative */}
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value as Language)}
              className="sm:hidden text-[10px] bg-slate-100 border border-slate-200 rounded px-1.5 py-1 text-slate-750 focus:outline-none"
            >
              {languages.map(l => (
                <option key={l.code} value={l.code}>{l.label}</option>
              ))}
            </select>

            <button
              onClick={() => setUser(null)}
              className="text-[10px] font-bold bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 border px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 transition"
              title={t.logoutBtn}
            >
              <LogOut className="w-3 h-3" />
              <span className="hidden md:inline">{t.logoutBtn}</span>
            </button>

            {isOnline ? (
              <span className="inline-flex items-center px-2 py-1 rounded-full text-[9px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-100">
                <Wifi className="w-3 h-3 mr-0.5" />
                Active
              </span>
            ) : (
              <span className="inline-flex items-center px-2 py-1 rounded-full text-[9px] font-bold bg-rose-50 text-rose-700 border border-rose-100">
                <WifiOff className="w-3 h-3 mr-0.5" />
                Offline
              </span>
            )}
          </div>

        </div>
      </header>

      {/* WORKSPACE AREA */}
      <main className="max-w-7xl mx-auto px-4 py-4" id="app_main_workspace">
        
        {loading && (
          <div className="absolute inset-0 z-50 bg-white/60 flex flex-col items-center justify-center py-20">
            <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-emerald-600 mb-2"></div>
            <p className="text-xs text-slate-500 font-medium">Communicating with cloud nodes...</p>
          </div>
        )}

        {/* Floating dock is active below. Direct space is clean */}
        <div className="h-2"></div>

        {/* APP TAB ACTIVE SECTIONS */}
        <AnimatePresence mode="wait">
          {activeTab === "pos" && (
            <motion.div 
              key="pos-screen"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.12 }}
              className="space-y-4"
              id="pos_screen_wrapper"
            >
              {/* UNIQUE HIGHLIGHTS: NEXT-GEN AI BILLING TOOLS BANNER */}
              <div className="bg-gradient-to-r from-emerald-50 to-green-100 border border-emerald-200/60 rounded-2xl p-4 md:p-5 shadow-xs flex flex-col md:flex-row items-stretch gap-4">
                
                {/* Voice-to-Invoice Unique Section */}
                <div className="flex-1 space-y-2.5">
                  <div className="flex items-center space-x-2">
                    <div className="bg-emerald-500 text-white rounded-lg p-1.5 shadow-xs">
                      <Mic className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-extrabold text-emerald-950 text-xs tracking-tight flex items-center">
                        {t.voiceInvoice}
                        <span className="ml-1.5 inline-block text-[8px] bg-emerald-100 border border-emerald-300 text-emerald-800 font-black px-1.5 py-0.5 rounded uppercase font-mono">Unique AI API</span>
                      </h3>
                      <p className="text-[10px] text-slate-500 leading-normal">{t.voiceInvoiceDesc}</p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-1.5">
                    <input 
                      type="text"
                      placeholder={t.voicePlaceholder}
                      value={voiceInputText}
                      onChange={(e) => setVoiceInputText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") processVoiceText("");
                      }}
                      className="bg-white border border-slate-200/80 rounded-xl px-2.5 py-1.5 text-[11px] text-slate-800 focus:outline-none flex-1 font-medium"
                    />
                    
                    {isListening ? (
                      <button 
                        onClick={handleStopListening}
                        className="bg-rose-600 hover:bg-rose-700 text-white font-bold p-2 rounded-xl transition duration-75 flex items-center justify-center animate-pulse"
                        title={t.stopListening}
                      >
                        <MicOff className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button 
                        onClick={handleStartListening}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold p-2 rounded-xl transition duration-150 flex items-center justify-center shadow-xs"
                        title={t.startListening}
                      >
                        <Mic className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <button
                      onClick={() => processVoiceText("")}
                      disabled={voiceLoading || !voiceInputText.trim()}
                      className="text-[10px] bg-slate-800 hover:bg-slate-950 text-white font-bold px-3 py-2 rounded-xl transition disabled:opacity-40"
                    >
                      {voiceLoading ? "Running..." : "Parse"}
                    </button>
                  </div>
                </div>

                {/* Vertical Separator */}
                <div className="hidden md:block w-[1px] bg-emerald-250"></div>

                {/* Photo Invoice Scanner Ingest Unique Section */}
                <div className="flex-1 space-y-2.5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center space-x-2">
                      <div className="bg-emerald-500 text-white rounded-lg p-1.5 shadow-xs">
                        <Camera className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="font-extrabold text-emerald-950 text-xs tracking-tight flex items-center">
                          {t.photoScan}
                          <span className="ml-1.5 inline-block text-[8px] bg-emerald-100 border border-emerald-300 text-emerald-800 font-black px-1.5 py-0.5 rounded uppercase font-mono">Stock Ingest</span>
                        </h3>
                        <p className="text-[10px] text-slate-500 leading-normal">{t.photoScanDesc}</p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <label className="bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold px-4 py-2.5 rounded-xl cursor-pointer transition flex items-center justify-center gap-1.5 shadow-2xs w-full">
                      {scanLoading ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Analyzing supply invoices...</span>
                        </>
                      ) : (
                        <>
                          <Camera className="w-3.5 h-3.5 text-emerald-600" />
                          <span>{t.uploadBill}</span>
                        </>
                      )}
                      <input 
                        type="file" 
                        accept="image/*" 
                        onChange={(e) => handlePhotoUpload(e, "catalog")} 
                        className="hidden"
                        disabled={scanLoading}
                      />
                    </label>
                  </div>
                </div>

              </div>

              {/* POS CENTRAL WORKSPACE GRID */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                
                {/* Product catalog selections */}
                <div className="lg:col-span-7 space-y-3.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white p-3 border rounded-xl shadow-2xs">
                    <h3 className="font-extrabold text-xs text-slate-800">{t.catalog} ({filteredProducts.length})</h3>
                    
                    {/* Inline product query */}
                    <div className="relative w-full sm:max-w-[200px]">
                      <Search className="absolute left-2.5 top-2 w-3.5 h-3.5 text-slate-400" />
                      <input 
                        type="text"
                        placeholder={t.searchProducts}
                        value={productSearch}
                        onChange={(e) => setProductSearch(e.target.value)}
                        className="w-full text-[11px] bg-slate-50 border rounded-lg pl-8 pr-3 py-1.5 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Category select quick chips */}
                  <div className="flex space-x-1.5 overflow-x-auto pb-1 max-w-full no-scrollbar">
                    {categories.map((cat, i) => (
                      <button
                        key={i}
                        onClick={() => setActiveCategory(cat)}
                        className={`text-[10px] font-bold px-3 py-1.5 rounded-full whitespace-nowrap transition ${activeCategory === cat ? "bg-emerald-600 text-white shadow-3xs" : "bg-white text-slate-600 hover:bg-slate-100 border"}`}
                      >
                        {cat === "All" ? t.allCategories : cat}
                      </button>
                    ))}
                  </div>

                  {/* Grid of Catalog Cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {filteredProducts.map(p => {
                      const inCartItem = cart.find(item => item.product.id === p.id);
                      return (
                        <div 
                          key={p.id} 
                          onClick={() => handleAddToCart(p)}
                          className="bg-white hover:border-emerald-300 rounded-2xl p-3.5 border border-slate-100 shadow-3xs cursor-pointer transition flex flex-col justify-between space-y-2 select-none group"
                        >
                          <div className="space-y-1">
                            <div className="flex justify-between items-start gap-1">
                              <span className="text-[8px] bg-slate-100 text-slate-500 font-mono px-1 rounded truncate">{p.sku}</span>
                              {p.stock <= 5 && (
                                <span className="text-[8px] bg-rose-50 text-rose-600 font-bold px-1 rounded animate-pulse">Low</span>
                              )}
                            </div>
                            <h4 className="font-bold text-slate-800 text-[11px] line-clamp-2 leading-tight group-hover:text-emerald-700">{p.name}</h4>
                            <p className="text-[9px] text-slate-450">{p.category}</p>
                          </div>

                          <div className="pt-2 border-t border-slate-50 flex items-center justify-between gap-1.5">
                            <div>
                              <span className="block text-[11px] font-black text-slate-900">{shop?.currencySymbol || "S$"} {p.sellingPrice.toFixed(2)}</span>
                              <span className="block text-[8px] text-slate-400 font-mono">Stock: {p.stock}</span>
                            </div>

                            {inCartItem ? (
                              <div className="bg-emerald-600 text-white font-bold h-6 w-6 rounded-full flex items-center justify-center text-[10px]">
                                {inCartItem.quantity}
                              </div>
                            ) : (
                              <div className="bg-slate-100 group-hover:bg-emerald-50 text-slate-500 group-hover:text-emerald-700 h-6 w-6 rounded-md flex items-center justify-center transition">
                                <Plus className="w-3.5 h-3.5" />
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    {filteredProducts.length === 0 && (
                      <div className="col-span-full bg-white rounded-2xl py-14 text-center border space-y-2">
                        <Package className="w-8 h-8 text-slate-300 mx-auto" />
                        <p className="text-xs text-slate-400 font-medium max-w-xs mx-auto leading-normal">{t.noProducts}</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Right hand POS Cart panel */}
                <div className="lg:col-span-5 flex flex-col space-y-3.5">
                  <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-3xs flex-1 flex flex-col justify-between">
                    
                    <div className="space-y-4">
                      <div className="flex items-center justify-between pb-3 border-b mb-1">
                        <div className="flex items-center space-x-2">
                          <ShoppingCart className="w-4 h-4 text-emerald-600" />
                          <h3 className="font-extrabold text-slate-800 text-xs">{t.cart}</h3>
                        </div>
                        <button 
                          onClick={() => setCart([])}
                          disabled={cart.length === 0}
                          className="text-[10px] text-rose-600 font-bold hover:underline disabled:opacity-40"
                        >
                          {lang === "zh" ? "清空购物车" : "Clear All"}
                        </button>
                      </div>

                      {/* Items loop */}
                      <div className="space-y-2 max-h-[180px] overflow-y-auto pr-1">
                        {cart.map(item => (
                          <div key={item.product.id} className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl text-xs">
                            <div className="flex-1 min-w-0 pr-2">
                              <h4 className="font-bold text-slate-800 truncate">{item.product.name}</h4>
                              <p className="text-[10px] text-slate-400">{shop?.currencySymbol} {item.product.sellingPrice.toFixed(2)} / {item.product.unit}</p>
                            </div>

                            <div className="flex items-center space-x-1.5">
                              <button 
                                onClick={() => handleUpdateCartQuantity(item.product.id, -1)}
                                className="bg-white border rounded hover:bg-slate-100 p-1"
                              >
                                <Minus className="w-3 h-3 text-slate-600" />
                              </button>
                              <span className="font-extrabold text-slate-800 min-w-[20px] text-center">{item.quantity}</span>
                              <button 
                                onClick={() => handleUpdateCartQuantity(item.product.id, 1)}
                                className="bg-white border rounded hover:bg-slate-100 p-1"
                              >
                                <Plus className="w-3 h-3 text-slate-600" />
                              </button>
                              <button 
                                onClick={() => handleRemoveFromCart(item.product.id)}
                                className="text-slate-400 hover:text-rose-600 p-1 ml-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}

                        {cart.length === 0 && (
                          <div className="text-center py-10 space-y-2">
                            <ShoppingCart className="w-6 h-6 text-slate-300 mx-auto" />
                            <p className="text-[11px] text-slate-400 font-medium leading-relaxed">{t.emptyCart}</p>
                          </div>
                        )}
                      </div>

                      {/* Customer Selector inside checkout POS cart segment */}
                      {cart.length > 0 && (
                        <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
                          <h4 className="font-extrabold text-slate-700 text-[10px] uppercase tracking-wider">{t.selectCustomer}</h4>
                          
                          <select
                            value={selectedCustomerId}
                            onChange={(e) => {
                              setSelectedCustomerId(e.target.value);
                              if (e.target.value === "") {
                                setPosCustomerName("");
                                setPosCustomerPhone("");
                              } else {
                                const match = customers.find(c => c.id === e.target.value);
                                if (match) {
                                  setPosCustomerName(match.name);
                                  setPosCustomerPhone(match.phone);
                                }
                              }
                            }}
                            className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 w-full text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium"
                          >
                            <option value="">-- {lang === "zh" ? "全新散客 / 手动录入" : "New Guest / Offline customer"} --</option>
                            {customers.map(c => (
                              <option key={c.id} value={c.id}>{c.name} ({c.phone})</option>
                            ))}
                          </select>

                          {/* Quick manual text overrides */}
                          <div className="grid grid-cols-2 gap-2">
                            <input 
                              type="text"
                              placeholder={t.newCustomerQuick}
                              value={posCustomerName}
                              onChange={(e) => setPosCustomerName(e.target.value)}
                              className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-[11px] text-slate-700"
                              disabled={!!selectedCustomerId}
                            />
                            <input 
                              type="text"
                              placeholder={t.newCustomerPhoneQuick}
                              value={posCustomerPhone}
                              onChange={(e) => setPosCustomerPhone(e.target.value)}
                              className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-[11px] text-slate-700"
                              disabled={!!selectedCustomerId}
                            />
                          </div>
                        </div>
                      )}

                    </div>

                    {/* Check out buttons */}
                    {cart.length > 0 && (
                      <div className="pt-3.5 border-t border-slate-150 mt-4">
                        <div className="space-y-1 text-[11px] font-semibold text-slate-600 mb-3.5">
                          <div className="flex justify-between">
                            <span>{t.subtotal}</span>
                            <span>{shop?.currencySymbol} {calculateCartSubtotal().toFixed(2)}</span>
                          </div>
                          {shop?.gstEnabled && (
                            <div className="flex justify-between">
                              <span>{t.gst} ({shop.gstRate}%)</span>
                              <span>{shop?.currencySymbol} {calculateCartGST(calculateCartSubtotal()).toFixed(2)}</span>
                            </div>
                          )}
                          <div className="flex justify-between text-slate-900 font-extrabold text-xs pt-1.5 border-t border-slate-100">
                            <span>{t.total}</span>
                            <span className="text-emerald-700">{shop?.currencySymbol} {(calculateCartSubtotal() + calculateCartGST(calculateCartSubtotal())).toFixed(2)}</span>
                          </div>
                        </div>

                        {/* Payment Selection */}
                        <div className="grid grid-cols-4 gap-1 mb-4">
                          {(["PayNow", "Cash", "Nets", "Card"] as const).map(mode => (
                            <button
                              key={mode}
                              type="button"
                              onClick={() => setPaymentMode(mode)}
                              className={`text-[10px] font-black py-2 rounded-xl transition ${paymentMode === mode ? "bg-emerald-600 text-white shadow-3xs" : "bg-slate-100 hover:bg-slate-200 text-slate-600"}`}
                            >
                              {mode === "PayNow" ? "PayNow" : mode === "Nets" ? "NETS" : mode}
                            </button>
                          ))}
                        </div>

                        <button 
                          onClick={handleCreateInvoice}
                          className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3.5 rounded-xl font-black transition flex items-center justify-center gap-1.5 text-xs shadow-md"
                        >
                          <span>{t.checkoutBtn}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                  </div>
                </div>

              </div>
            </motion.div>
          )}

          {/* ITEM MASTER CATALOG MANAGEMENT */}
          {activeTab === "products" && (
            <motion.div 
              key="products-screen"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.12 }}
              className="space-y-4"
              id="products_screen"
            >
              
              <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-sm md:text-base font-extrabold text-slate-800">{t.products}</h2>
                  <p className="text-[11px] text-slate-500">Record products, monitor barcodes, and assign salesperson responsibilities.</p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <label className="bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold px-4 py-2.5 rounded-xl cursor-pointer transition flex items-center justify-center gap-1.5 shadow-3xs">
                    <Camera className="w-4 h-4 text-emerald-600" />
                    <span>Visual Stock Scanner (AI)</span>
                    <input 
                      type="file" 
                      accept="image/*" 
                      onChange={(e) => handlePhotoUpload(e, "catalog")} 
                      className="hidden"
                    />
                  </label>

                  <button 
                    onClick={() => handleOpenProductEdit()}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition flex items-center justify-center gap-1 shadow-md"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{t.addNewItem}</span>
                  </button>
                </div>
              </div>

              {/* PRODUCTS CATALOG TABLE */}
              <div className="bg-white rounded-2xl border border-slate-100 shadow-3xs overflow-hidden">
                <div className="p-3.5 bg-slate-50 border-b border-slate-100">
                  <div className="relative max-w-xs">
                    <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                    <input 
                      type="text"
                      placeholder="Search items / SKU codes..."
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      className="w-full text-xs pl-8 pr-4 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100 uppercase text-[9px] tracking-wider">
                        <th className="px-4 py-3">{t.sku}</th>
                        <th className="px-4 py-3">{t.productName}</th>
                        <th className="px-4 py-3">{t.category}</th>
                        <th className="px-4 py-3 text-right">{t.sellingPrice}</th>
                        <th className="px-4 py-3 text-right">{t.costPrice}</th>
                        <th className="px-4 py-3 text-right">{t.stockCount}</th>
                        <th className="px-4 py-3">{t.salespersonLabel} (Created/Edited By)</th>
                        <th className="px-4 py-3 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {filteredProducts.map(p => (
                        <tr key={p.id} className="hover:bg-slate-50/50 transition">
                          <td className="px-4 py-3 font-mono text-slate-400 font-semibold">{p.sku}</td>
                          <td className="px-4 py-3 font-bold text-slate-800">{p.name}</td>
                          <td className="px-4 py-3">
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-650 font-medium text-[9px]">
                              {p.category}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-bold text-slate-900 text-right">{shop?.currencySymbol} {p.sellingPrice.toFixed(2)}</td>
                          <td className="px-4 py-3 text-slate-400 text-right">{shop?.currencySymbol} {p.costPrice.toFixed(2)}</td>
                          <td className="px-4 py-3 text-right font-bold">
                            <span className={p.stock <= 5 ? "text-rose-600" : "text-emerald-700"}>
                              {p.stock} {p.unit}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-500">
                            <span className="inline-flex items-center px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 font-semibold text-[10px] border border-emerald-100">
                              {p.salespersonName || "System Ingest"}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <div className="flex items-center justify-center space-x-1.5">
                              <button 
                                onClick={() => handleOpenProductEdit(p)}
                                className="text-slate-500 hover:text-emerald-600 p-1.5 hover:bg-emerald-50 rounded"
                                title={t.editItem}
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button 
                                onClick={() => handleDeleteProduct(p.id)}
                                className="text-slate-400 hover:text-rose-600 p-1.5 hover:bg-rose-50 rounded"
                                title={t.deleteItem}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}

                      {filteredProducts.length === 0 && (
                        <tr>
                          <td colSpan={8} className="text-center py-12 text-slate-400">
                            {t.noProducts}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

              </div>
            </motion.div>
          )}

          {/* HISTORICAL INVOICES */}
          {activeTab === "invoices" && (
            <motion.div 
              key="invoices-screen"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.12 }}
              className="space-y-4"
              id="invoices_screen"
            >
              
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-3xs">
                  <p className="text-[9px] uppercase font-bold text-slate-400 tracking-wider">{t.totalCollected}</p>
                  <h3 className="text-lg font-black text-emerald-700 mt-0.5">{shop?.currencySymbol} {totalCollectedRevenue.toFixed(2)}</h3>
                  <p className="text-[9px] text-emerald-600 mt-1">From {paidInvoices.length} Bills</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-3xs">
                  <p className="text-[9px] uppercase font-bold text-slate-400 tracking-wider">{t.cancelledInvoicesCount}</p>
                  <h3 className="text-lg font-black text-rose-600 mt-0.5">{shop?.currencySymbol} {totalFinancialLoss.toFixed(2)}</h3>
                  <p className="text-[9px] text-rose-500 mt-1">From {cancelledInvoices.length} Bills</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-3xs">
                  <p className="text-[9px] uppercase font-bold text-slate-400 tracking-wider">Estimated Profit</p>
                  <h3 className="text-lg font-black text-emerald-800 mt-0.5">{shop?.currencySymbol} {netEarnings.toFixed(2)}</h3>
                  <p className="text-[9px] text-emerald-600 mt-1">Est Margin: {totalCollectedRevenue > 0 ? ((netEarnings / totalCollectedRevenue) * 100).toFixed(0) : "0"} %</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-3xs">
                  <p className="text-[9px] uppercase font-bold text-slate-400 tracking-wider">Standalone Cache</p>
                  <h3 className="text-lg font-black text-slate-600 mt-0.5">{offlineQueue.length} Queue</h3>
                  <p className="text-[9px] text-slate-400 mt-1">Stored locally on browser</p>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-100 shadow-3xs overflow-hidden">
                <div className="p-3.5 bg-slate-50 border-b border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
                  <div className="relative w-full max-w-xs">
                    <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                    <input 
                      type="text"
                      placeholder="Search customer, mobile, serial #..."
                      value={invoiceSearch}
                      onChange={(e) => setInvoiceSearch(e.target.value)}
                      className="w-full text-xs pl-8 pr-4 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none"
                    />
                  </div>

                  <div className="flex space-x-1 w-full sm:w-auto overflow-x-auto">
                    {["All", "PAID", "CANCELLED"].map(st => (
                      <button
                        key={st}
                        onClick={() => setInvoiceStatusFilter(st)}
                        className={`text-[10px] px-3.5 py-1.5 font-bold rounded-lg whitespace-nowrap ${invoiceStatusFilter === st ? "bg-emerald-600 text-white shadow-3xs" : "bg-white hover:bg-slate-50 text-slate-600 border border-slate-200"}`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 text-slate-500 font-bold border-b border-slate-100 uppercase text-[9px] tracking-wider">
                        <th className="px-4 py-3">{t.invoiceNum}</th>
                        <th className="px-4 py-3">{t.timestamp}</th>
                        <th className="px-4 py-3">{t.customer}</th>
                        <th className="px-4 py-3 text-right">Items</th>
                        <th className="px-4 py-3">{t.paymentModeLabel}</th>
                        <th className="px-4 py-3">{t.salespersonLabel} (导购员)</th>
                        <th className="px-4 py-3 text-right">{t.total}</th>
                        <th className="px-4 py-3 text-center">{t.status}</th>
                        <th className="px-4 py-3 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {invoices
                        .filter(inv => {
                          const matchesSearch = inv.customerName.toLowerCase().includes(invoiceSearch.toLowerCase()) || 
                                                inv.customerPhone.includes(invoiceSearch) || 
                                                inv.invoiceNumber.toLowerCase().includes(invoiceSearch.toLowerCase());
                          const matchesStatus = invoiceStatusFilter === "All" || inv.status === invoiceStatusFilter;
                          return matchesSearch && matchesStatus;
                        })
                        .map(inv => (
                          <tr key={inv.id} className="hover:bg-slate-50/50 transition">
                            <td className="px-4 py-3">
                              <span className="font-extrabold text-slate-800 font-mono text-[11px] block">{inv.invoiceNumber}</span>
                            </td>
                            <td className="px-4 py-3 text-slate-500">
                              {new Date(inv.timestamp).toLocaleString("en-SG", { timeZone: "Asia/Singapore" })}
                            </td>
                            <td className="px-4 py-3">
                              <span className="font-bold text-slate-800 block">{inv.customerName}</span>
                              <span className="font-mono text-[10px] text-slate-400">{inv.customerPhone}</span>
                            </td>
                            <td className="px-4 py-3 text-right font-semibold">{inv.items.length} units</td>
                            <td className="px-4 py-3 text-slate-600 font-bold">{inv.paymentMode}</td>
                            <td className="px-4 py-3">
                              <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 font-semibold text-[10px]">
                                {inv.salespersonName || "System"}
                              </span>
                            </td>
                            <td className="px-4 py-3 font-black text-slate-900 text-right">{shop?.currencySymbol} {inv.totalAmount.toFixed(2)}</td>
                            <td className="px-4 py-3 text-center">
                              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold ${inv.status === "PAID" ? "bg-emerald-50 text-emerald-850" : "bg-rose-50 text-rose-700"}`}>
                                {inv.status === "PAID" ? "Settled" : "Cancelled"}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-center">
                              <div className="flex items-center justify-center space-x-1">
                                <button 
                                  onClick={() => setPrintedInvoice(inv)}
                                  className="p-1 text-slate-400 hover:text-emerald-600 hover:bg-slate-100 rounded"
                                  title={t.receiptTitle}
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                </button>
                                {inv.status === "PAID" && (
                                  <button 
                                    onClick={() => handleCancelInvoice(inv.id)}
                                    className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded"
                                    title={t.cancelInvoiceBtn}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}

                      {invoices.length === 0 && (
                        <tr>
                          <td colSpan={9} className="text-center py-12 text-slate-400">
                            No bills generated. Complete a POS Checkout to save database invoices!
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

              </div>
            </motion.div>
          )}

          {/* CUSTOMERS REGISTRY SECTION */}
          {activeTab === "customers" && (
            <motion.div 
              key="customers-screen"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.12 }}
              className="grid grid-cols-1 md:grid-cols-12 gap-5"
              id="customers_screen"
            >
              
              {/* Register customer sidebar */}
              <div className="md:col-span-4 bg-white rounded-2xl p-5 border border-slate-100 shadow-3xs space-y-4">
                <h3 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider">{t.saveCustBtn}</h3>
                
                <form onSubmit={handleSaveCustomer} className="space-y-3.5 text-xs">
                  <div className="space-y-1">
                    <label className="font-bold text-slate-600 block">{t.custNamePlace}</label>
                    <input 
                      type="text"
                      required
                      placeholder="e.g. Rachel Lim / John Tan"
                      value={newCustName}
                      onChange={(e) => setNewCustName(e.target.value)}
                      className="w-full bg-slate-100/50 border rounded-xl px-3 py-2 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-slate-600 block">{t.custPhonePlace}</label>
                    <input 
                      type="text"
                      placeholder="e.g. +65 8921 4455"
                      value={newCustPhone}
                      onChange={(e) => setNewCustPhone(e.target.value)}
                      className="w-full bg-slate-100/50 border rounded-xl px-3 py-2"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-slate-600 block">Email Address (Optional)</label>
                    <input 
                      type="email"
                      placeholder="username@gmail.com"
                      value={newCustEmail}
                      onChange={(e) => setNewCustEmail(e.target.value)}
                      className="w-full bg-slate-100/50 border rounded-xl px-3 py-2"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-slate-600 block">Street Address (Optional)</label>
                    <input 
                      type="text"
                      placeholder="Singapore Block 102 #05-12"
                      value={newCustAddress}
                      onChange={(e) => setNewCustAddress(e.target.value)}
                      className="w-full bg-slate-100/50 border rounded-xl px-3 py-2"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-xl shadow-xs transition"
                  >
                    {t.saveCustBtn}
                  </button>
                </form>
              </div>

              {/* Customers list active */}
              <div className="md:col-span-8 bg-white rounded-2xl border border-slate-100 shadow-3xs overflow-hidden">
                <div className="p-3.5 bg-slate-50 border-b border-slate-100 flex justify-between items-center bg-zinc-50">
                  <h3 className="font-extrabold text-xs text-slate-800">{t.customerListHeader}</h3>
                  <input 
                    type="text"
                    placeholder="Search accounts..."
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    className="bg-white border rounded-xl px-2.5 py-1 text-xs focus:outline-none placeholder-slate-400 font-medium"
                  />
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 text-slate-500 font-bold border-b border-slate-100 uppercase text-[9px]">
                        <th className="px-4 py-3">Customer Profile Name</th>
                        <th className="px-4 py-3">Phone Line</th>
                        <th className="px-4 py-3">Email Address</th>
                        <th className="px-4 py-3">Home / Office Address</th>
                        <th className="px-4 py-3 text-center">Spend Count (Bills)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {filteredCustomers.map(c => {
                        const billsCount = invoices.filter(i => i.customerName.toLowerCase() === c.name.toLowerCase()).length;
                        return (
                          <tr key={c.id} className="hover:bg-slate-50/50 transition">
                            <td className="px-4 py-3 font-bold text-slate-800">{c.name}</td>
                            <td className="px-4 py-3 font-mono text-slate-600">{c.phone || "N/A"}</td>
                            <td className="px-4 py-3 text-slate-550">{c.email || "—"}</td>
                            <td className="px-4 py-3 text-slate-400 text-[11px] truncate max-w-[150px]">{c.address || "—"}</td>
                            <td className="px-4 py-3 text-center">
                              <span className="bg-emerald-50 text-emerald-800 font-bold px-2 py-0.5 rounded-full text-[10px]">
                                {billsCount} orders
                              </span>
                            </td>
                          </tr>
                        );
                      })}

                      {filteredCustomers.length === 0 && (
                        <tr>
                          <td colSpan={5} className="text-center py-10 text-slate-400">
                            {t.custNoAcct}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

              </div>
            </motion.div>
          )}

          {/* AI ADVISOR SECTION */}
          {activeTab === "advisor" && (
            <motion.div 
              key="advisor-screen"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.12 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-5"
              id="ai_advisor_screen"
            >
              
              <div className="lg:col-span-7 flex flex-col space-y-4">
                <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-3xs space-y-4">
                  <div className="flex items-center justify-between pb-3.5 border-b mb-1">
                    <div className="flex items-center space-x-2">
                      <Sparkles className="w-5 h-5 text-emerald-600 animate-pulse" />
                      <h3 className="font-extrabold text-slate-800 text-xs tracking-tight">{t.aiAdvisorTitle}</h3>
                    </div>
                    <button 
                      onClick={handleLoadAdvisorAdvice}
                      disabled={advisorLoading}
                      className="text-[10px] bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold px-3 py-1.5 rounded-lg flex items-center gap-1 transition"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${advisorLoading ? "animate-spin" : ""}`} />
                      <span>{t.generateAdvice}</span>
                    </button>
                  </div>

                  {advisorLoading ? (
                    <div className="py-20 text-center flex flex-col items-center justify-center">
                      <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-emerald-600 mb-3 mx-auto"></div>
                      <p className="text-xs text-slate-400 font-medium">Computing active invoices, refunds, tax, and sales margin statistics...</p>
                    </div>
                  ) : (
                    <div className="prose prose-sm text-xs leading-relaxed text-slate-700 max-h-[450px] overflow-y-auto pr-1">
                      {adviceMarkdown ? (
                        <div className="space-y-4">
                          {adviceMarkdown.split("\n\n").map((chunk, idx) => {
                            if (chunk.startsWith("###")) {
                              return <h4 key={idx} className="font-extrabold text-emerald-900 border-b pb-1 mt-4 text-[11px] uppercase tracking-wider">{chunk.replace("###", "")}</h4>;
                            } else if (chunk.startsWith("##")) {
                              return <h3 key={idx} className="font-black text-slate-900 border-b pb-1.5 mt-5 text-xs">{chunk.replace("##", "")}</h3>;
                            } else if (chunk.startsWith("#")) {
                              return <h2 key={idx} className="font-black text-emerald-800 text-sm border-b-2 pb-2 mb-4 uppercase tracking-wider font-mono">{chunk.replace("#", "")}</h2>;
                            } else {
                              return <p key={idx} className="leading-relaxed whitespace-pre-line text-[11px] text-slate-650">{chunk}</p>;
                            }
                          })}
                        </div>
                      ) : (
                        <div className="text-center py-12 space-y-2">
                          <Sparkles className="w-8 h-8 text-emerald-200 mx-auto" />
                          <p className="text-slate-400 text-xs max-w-sm mx-auto leading-normal">{t.advicePlaceholder}</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Promos segment */}
              <div className="lg:col-span-5">
                <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-3xs space-y-4">
                  <div className="flex items-center justify-between pb-3 mt-1 border-b">
                    <div className="flex items-center space-x-2">
                      <Flame className="w-4 h-4 text-rose-500 animate-pulse" />
                      <h3 className="font-extrabold text-slate-800 text-xs tracking-tight">{t.deadStockHeader}</h3>
                    </div>
                    <button 
                      onClick={handleLoadDeadStockKiller}
                      disabled={deadStockLoading}
                      className="text-[10px] bg-rose-55 hover:bg-rose-100 text-rose-700 font-bold px-3 py-1.5 rounded-lg flex items-center gap-1 transition"
                    >
                      <RefreshCw className={`w-3 h-3 ${deadStockLoading ? "animate-spin" : ""}`} />
                      <span>{lang === "zh" ? "积压核查" : "Audit Stock"}</span>
                    </button>
                  </div>

                  {deadStockLoading ? (
                    <div className="py-12 text-center">
                      <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-rose-500 mx-auto mb-2"></div>
                      <p className="text-[10px] text-slate-450">Crunching low-demand products inventory levels...</p>
                    </div>
                  ) : (
                    <div className="space-y-4 max-h-[450px] overflow-y-auto pr-1">
                      {recommendations.map((rec, i) => {
                        const itemData = products.find(p => p.id === rec.productId);
                        return (
                          <div key={i} className="bg-rose-50/40 border border-rose-100 rounded-xl p-3.5 space-y-2.5 text-xs text-slate-750">
                            <div className="flex justify-between items-start gap-1">
                              <div>
                                <h4 className="font-bold text-slate-800 text-[11px]">{rec.productName}</h4>
                                <span className="text-[9px] text-rose-600 font-extrabold">Markdown recommendation: {rec.discountPercent}% OFF</span>
                              </div>
                              <span className="bg-rose-100 text-rose-700 font-black px-1.5 py-0.5 rounded text-[8px]">
                                {itemData ? `${itemData.stock} units` : "Fresh"}
                              </span>
                            </div>

                            <p className="text-[11px] text-slate-500 leading-normal">{rec.reason}</p>

                            <div className="bg-white p-2.5 rounded-lg border border-rose-200/50 font-mono text-[9px] text-slate-500 relative leading-normal">
                              {rec.whatsappMessage}
                            </div>

                            <div className="flex gap-2">
                              {/* Blast whatsapp */}
                              <a 
                                href={`https://wa.me/?text=${encodeURIComponent(rec.whatsappMessage)}`}
                                target="_blank"
                                referrerPolicy="no-referrer"
                                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-1.5 rounded-lg text-[9px] text-center flex items-center justify-center gap-1"
                              >
                                <Send className="w-3 h-3" />
                                <span>{t.whatsappBlast}</span>
                              </a>
                              {/* Auto markdown price drops */}
                              <button
                                onClick={() => handleApplyClearanceAutopilot(rec)}
                                className="flex-1 bg-slate-800 hover:bg-slate-900 text-white font-bold py-1.5 rounded-lg text-[9px]"
                              >
                                {t.applyMarkdown}
                              </button>
                            </div>
                          </div>
                        );
                      })}

                      {recommendations.length === 0 && (
                        <div className="text-center py-10 space-y-2">
                          <Flame className="w-8 h-8 text-rose-200 mx-auto" />
                          <p className="text-slate-400 text-xs leading-normal">Formulate dynamic clearances based on your live inventory. Record a bill scan first!</p>
                        </div>
                      )}
                    </div>
                  )}

                </div>
              </div>

            </motion.div>
          )}

          {/* SHOP SETTINGS PANEL */}
          {activeTab === "shop-profile" && (
            <motion.div 
              key="shop-profile-screen"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.12 }}
              className="max-w-xl mx-auto"
              id="shop_profile_screen"
            >
              <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-3xs space-y-5">
                <div>
                  <h3 className="text-sm md:text-base font-extrabold text-slate-800">{t.shopProfile}</h3>
                  <p className="text-xs text-slate-550">Maintain company headers, physical coordinate addresses, and printed slip footers.</p>
                </div>

                <form onSubmit={(e) => {
                  e.preventDefault();
                  if (!shop) return;
                  fetch("/api/shops/register", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(shop)
                  }).then(res => res.json()).then(data => {
                    if (data.success) {
                      setShop(data.shop);
                      alert("Shop parameter changes saved.");
                    }
                  });
                }} className="space-y-4 text-xs">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="font-bold text-slate-600 block">POS Name</label>
                      <input 
                        type="text"
                        required
                        value={shop?.name || ""}
                        onChange={(e) => {
                          if (shop) setShop({ ...shop, name: e.target.value });
                        }}
                        className="w-full bg-slate-50 border rounded-xl px-3 py-2 text-slate-800 font-bold"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-bold text-slate-600 block">Currency Register</label>
                      <select
                        value={shop?.currency || "SGD"}
                        onChange={(e) => {
                          if (shop) setShop({ ...shop, currency: e.target.value });
                        }}
                        className="w-full bg-slate-50 border rounded-xl px-3 py-2"
                      >
                        <option value="SGD">SGD (S$ - Singapore)</option>
                        <option value="MYR">MYR (RM - Malaysia)</option>
                        <option value="USD">USD ($ - United States)</option>
                        <option value="INR">INR (₹ - India)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-1 space-y-1">
                      <label className="font-bold text-slate-600 block">Tax Enabled (GST)</label>
                      <select
                        value={shop?.gstEnabled ? "true" : "false"}
                        onChange={(e) => {
                          if (shop) setShop({ ...shop, gstEnabled: e.target.value === "true" });
                        }}
                        className="w-full bg-slate-50 border rounded-xl px-3 py-1.5"
                      >
                        <option value="true">Active (Yes)</option>
                        <option value="false">No (GST Exempt)</option>
                      </select>
                    </div>
                    <div className="col-span-1 space-y-1">
                      <label className="font-bold text-slate-600 block">GST Rate (%)</label>
                      <input 
                        type="number"
                        value={shop?.gstRate || 9}
                        onChange={(e) => {
                          if (shop) setShop({ ...shop, gstRate: Number(e.target.value) });
                        }}
                        className="w-full bg-slate-50 border rounded-xl px-3 py-1.5"
                      />
                    </div>
                    <div className="col-span-1 space-y-1">
                      <label className="font-bold text-slate-600 block">Tax Register Code</label>
                      <input 
                        type="text"
                        value={shop?.gstNumber || ""}
                        onChange={(e) => {
                          if (shop) setShop({ ...shop, gstNumber: e.target.value });
                        }}
                        className="w-full bg-slate-50 border rounded-xl px-3 py-1.5 font-mono"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-600 block">Physical Outlet Address</label>
                    <input 
                      type="text"
                      value={shop?.address || ""}
                      onChange={(e) => {
                        if (shop) setShop({ ...shop, address: e.target.value });
                      }}
                      className="w-full bg-slate-50 border rounded-xl px-3 py-2 text-slate-850"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-600 block">Printed Invoice Bottom Notes</label>
                    <textarea 
                      value={shop?.footer || ""}
                      onChange={(e) => {
                        if (shop) setShop({ ...shop, footer: e.target.value });
                      }}
                      rows={2}
                      className="w-full bg-slate-50 border rounded-xl px-3 py-2"
                    ></textarea>
                  </div>

                  <button 
                    type="submit"
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-xl transition shadow-3xs"
                  >
                    <span>Save Configuration Specs</span>
                  </button>
                </form>

              </div>
            </motion.div>
          )}
        </AnimatePresence>

      </main>

      {/* --- RECEIPT MODAL --- */}
      {printedInvoice && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animateFadeIn">
          <div className="bg-white rounded-3xl p-5 w-full max-w-sm shadow-2xl relative border flex flex-col justify-between">
            <button 
              onClick={() => setPrintedInvoice(null)}
              className="absolute top-4 right-4 bg-slate-150 hover:bg-slate-200 text-slate-700 p-1 rounded-full z-10"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Layout Mode Preview Selector */}
            <div className="mb-3 mt-1 space-y-1 text-left">
              <span className="text-[9px] uppercase font-black text-slate-400 tracking-wider">Bill Design Layout</span>
              <div className="grid grid-cols-4 gap-1 bg-slate-100 p-0.5 rounded-lg text-[9px] font-bold text-slate-500">
                <button 
                  onClick={() => setInvoiceLayout("classic")}
                  className={`py-1 rounded transition text-center ${invoiceLayout === "classic" ? "bg-white text-emerald-800 shadow-xs" : "hover:text-slate-800"}`}
                >
                  Classic
                </button>
                <button 
                  onClick={() => setInvoiceLayout("thermal")}
                  className={`py-1 rounded transition text-center ${invoiceLayout === "thermal" ? "bg-white text-emerald-800 shadow-xs font-mono" : "hover:text-slate-800"}`}
                >
                  Thermal
                </button>
                <button 
                  onClick={() => setInvoiceLayout("gst")}
                  className={`py-1 rounded transition text-center ${invoiceLayout === "gst" ? "bg-white text-emerald-800 shadow-xs" : "hover:text-slate-800"}`}
                >
                  GST Tax
                </button>
                <button 
                  onClick={() => setInvoiceLayout("minimal")}
                  className={`py-1 rounded transition text-center ${invoiceLayout === "minimal" ? "bg-white text-emerald-800 shadow-xs" : "hover:text-slate-800"}`}
                >
                  Minimal
                </button>
              </div>
            </div>

            <div className="space-y-3.5 text-center">
              {/* --- CLASSIC LAYOUT --- */}
              {invoiceLayout === "classic" && (
                <div className="space-y-3 text-left">
                  <div className="text-center">
                    <span className="bg-emerald-50 text-emerald-800 font-extrabold text-[10px] uppercase px-3 py-1.5 rounded-full border border-emerald-150 tracking-wider inline-flex items-center">
                      <CheckCircle className="w-3.5 h-3.5 mr-1" />
                      TRANSACTION PAID
                    </span>
                  </div>

                  <div className="border-t border-b border-dashed border-slate-200 py-3 text-slate-600 space-y-1 text-xs text-center">
                    <h3 className="font-black text-slate-900 text-sm">{shop?.name || "WeBills POS"}</h3>
                    <p className="font-mono text-[9px] text-slate-400">{shop?.address}</p>
                    <p className="font-mono text-[9px] text-slate-400">GST Registration: {shop?.gstNumber || "Exempt"}</p>
                    <div className="flex justify-between font-mono text-[10px] text-slate-500 pt-2">
                      <span>BILL#: {printedInvoice.invoiceNumber}</span>
                      <span>DATE: {new Date(printedInvoice.timestamp).toLocaleDateString()}</span>
                    </div>
                  </div>

                  {/* Items list */}
                  <div className="max-h-[140px] overflow-y-auto space-y-2 text-left py-1">
                    {printedInvoice.items.map((item, key) => (
                      <div key={key} className="flex justify-between items-center text-xs text-slate-700">
                        <div className="truncate max-w-[150px]">
                          <span className="font-bold text-slate-800 block truncate">{item.name}</span>
                          <span className="text-[10px] text-slate-400">{item.quantity} x {shop?.currencySymbol || "S$"} {item.sellingPrice.toFixed(2)}</span>
                        </div>
                        <span className="font-mono text-[11px] font-bold text-slate-900">{shop?.currencySymbol} {item.total.toFixed(2)}</span>
                      </div>
                    ))}
                  </div>

                  {/* Prices summary */}
                  <div className="border-t border-dashed border-slate-200 pt-3 text-xs space-y-1">
                    <div className="flex justify-between text-slate-500">
                      <span>Subtotal</span>
                      <span>{shop?.currencySymbol} {printedInvoice.subtotal.toFixed(2)}</span>
                    </div>
                    {shop?.gstEnabled && (
                      <div className="flex justify-between text-slate-400 text-[10px]">
                        <span>GST ({shop.gstRate}%)</span>
                        <span>{shop?.currencySymbol} {printedInvoice.gstAmount.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-black text-slate-900 text-xs pt-2 border-t border-slate-200 uppercase">
                      <span>GRAND NET AMOUNT</span>
                      <span className="text-emerald-700">{shop?.currencySymbol} {printedInvoice.totalAmount.toFixed(2)}</span>
                    </div>
                  </div>

                  <div className="bg-slate-50 p-2 rounded-xl text-[9px] text-slate-400 font-mono space-y-1">
                    <div className="flex justify-between">
                      <span>MODE: {printedInvoice.paymentMode}</span>
                      <span>CLIENT: {printedInvoice.customerName || "Walk-In"}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>TEL: {printedInvoice.customerPhone || "N/A"}</span>
                      <span>AGENT: {printedInvoice.salespersonName || "System"}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* --- THERMAL 58MM LAYOUT --- */}
              {invoiceLayout === "thermal" && (
                <div className="space-y-2.5 text-left font-mono text-[10px] text-zinc-800 bg-zinc-50/50 p-2.5 rounded-xl border border-zinc-200">
                  <div className="text-center space-y-1">
                    <p className="font-black text-xs">=== {shop?.name.toUpperCase() || "WEBILLS"} ===</p>
                    <p className="text-[8px] leading-tight text-zinc-500">{shop?.address?.toUpperCase()}</p>
                    <p className="text-[8px] text-zinc-400">TEL: {shop?.phone || "N/A"}</p>
                    <p className="text-[9px]">--------------------------------</p>
                  </div>

                  <div className="space-y-0.5">
                    <p>RCIPT#: {printedInvoice.invoiceNumber}</p>
                    <p>DATE: {new Date(printedInvoice.timestamp).toLocaleString().toUpperCase()}</p>
                    <p>CUST: {printedInvoice.customerName.toUpperCase() || "WALK-IN"}</p>
                    {printedInvoice.customerPhone && <p>PHONE: {printedInvoice.customerPhone}</p>}
                    <p>OPERATOR: {(printedInvoice.salespersonName || "System").toUpperCase()}</p>
                  </div>

                  <p className="text-center text-[9px]">--------------------------------</p>

                  <div className="space-y-2">
                    {printedInvoice.items.map((item, key) => (
                      <div key={key}>
                        <div className="flex justify-between font-bold">
                          <span>{key + 1}. {item.name.toUpperCase()}</span>
                          <span>{shop?.currencySymbol} {item.total.toFixed(2)}</span>
                        </div>
                        <div className="pl-3 text-zinc-500 text-[9px]">
                          {item.quantity} QTY x {shop?.currencySymbol} {item.sellingPrice.toFixed(2)}
                        </div>
                      </div>
                    ))}
                  </div>

                  <p className="text-center text-[9px]">--------------------------------</p>

                  <div className="space-y-1 font-bold">
                    <div className="flex justify-between">
                      <span>ITEMS SUBTOTAL</span>
                      <span>{shop?.currencySymbol} {printedInvoice.subtotal.toFixed(2)}</span>
                    </div>
                    {shop?.gstEnabled && (
                      <div className="flex justify-between text-zinc-500">
                        <span>GST ({shop.gstRate}%)</span>
                        <span>{shop?.currencySymbol} {printedInvoice.gstAmount.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-xs pt-1 border-t border-dashed border-zinc-400">
                      <span>CASH TOTAL</span>
                      <span>{shop?.currencySymbol} {printedInvoice.totalAmount.toFixed(2)}</span>
                    </div>
                  </div>

                  <div className="mt-2 p-1 text-center border border-dashed border-zinc-300 text-[8px] leading-tight">
                    PAYMENT TYPE: {printedInvoice.paymentMode.toUpperCase()}<br/>
                    STATUS: PAID / SETTLED<br/>
                    NO RETURN ONCE PRINTED
                  </div>
                </div>
              )}

              {/* --- TAX INVOICE GST LAYOUT --- */}
              {invoiceLayout === "gst" && (
                <div className="space-y-3.5 text-left text-xs text-slate-700">
                  <div className="border-b-2 border-slate-900 pb-2.5">
                    <h2 className="font-extrabold text-sm tracking-tight text-slate-900 text-center uppercase">TAX INVOICE</h2>
                    <p className="text-center font-mono text-[9px] text-slate-400">GST Registration No: {shop?.gstNumber || "SG-GST-EXEMPT"}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-500">
                    <div>
                      <span className="block font-bold text-slate-800">ISSUED BY:</span>
                      <strong className="text-slate-900">{shop?.name}</strong>
                      <p className="leading-snug">{shop?.address}</p>
                      {shop?.phone && <p>Tel: {shop.phone}</p>}
                    </div>
                    <div>
                      <span className="block font-bold text-slate-800">BILLED TO:</span>
                      <strong className="text-slate-900">{printedInvoice.customerName || "Cash Account"}</strong>
                      <p>{printedInvoice.customerPhone || "Walk-in client"}</p>
                      <p className="mt-1 flex justify-between font-mono text-[9px]">
                        <span>INV-NO:</span>
                        <span>{printedInvoice.invoiceNumber}</span>
                      </p>
                    </div>
                  </div>

                  {/* Standard strict tax table */}
                  <table className="w-full text-[10px] text-left border-collapse mt-3">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-300 text-[9px] font-bold text-slate-600">
                        <th className="py-1.5 px-1">Description</th>
                        <th className="py-1.5 px-1 text-center">Qty</th>
                        <th className="py-1.5 px-1 text-right">Price</th>
                        <th className="py-1.5 px-1 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {printedInvoice.items.map((item, key) => (
                        <tr key={key}>
                          <td className="py-1.5 px-1 font-medium">{item.name}</td>
                          <td className="py-1.5 px-1 text-center font-mono">{item.quantity}</td>
                          <td className="py-1.5 px-1 text-right font-mono">{shop?.currencySymbol}{item.sellingPrice.toFixed(2)}</td>
                          <td className="py-1.5 px-1 text-right font-mono font-bold">{shop?.currencySymbol}{item.total.toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Splits detailed */}
                  <div className="border-t border-slate-300 pt-2 space-y-1 text-right text-[10px]">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Total Output (Excl GST)</span>
                      <span className="font-mono">{shop?.currencySymbol} {printedInvoice.subtotal.toFixed(2)}</span>
                    </div>
                    {shop?.gstEnabled && (
                      <div className="flex justify-between">
                        <span className="text-slate-400">GST Charged ({shop.gstRate}%)</span>
                        <span className="font-mono">{shop?.currencySymbol} {printedInvoice.gstAmount.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-extrabold text-slate-900 text-xs border-t border-slate-200 pt-1.5 uppercase">
                      <span>Total Invoice Due</span>
                      <span className="font-mono text-emerald-800">{shop?.currencySymbol} {printedInvoice.totalAmount.toFixed(2)}</span>
                    </div>
                  </div>

                  <div className="text-[9px] text-slate-400 text-center italic leading-relaxed pt-2 border-t border-dashed">
                    This is an electronically generated tax statement. Payment made by {printedInvoice.paymentMode}.
                  </div>
                </div>
              )}

              {/* --- MINIMAL LAYOUT --- */}
              {invoiceLayout === "minimal" && (
                <div className="space-y-4 py-2">
                  <div className="text-center space-y-1">
                    <h2 className="text-lg font-black tracking-tight text-slate-950">{shop?.name}</h2>
                    <span className="text-[10px] font-mono text-slate-400">#{printedInvoice.invoiceNumber} • {new Date(printedInvoice.timestamp).toLocaleDateString()}</span>
                  </div>

                  <div className="py-3 text-center border-t border-b border-slate-100">
                    <span className="text-[9px] uppercase font-black text-slate-400 block tracking-wider mb-1">Grand Value</span>
                    <h2 className="text-3xl font-black text-emerald-600 font-mono tracking-tight">
                      {shop?.currencySymbol}{printedInvoice.totalAmount.toFixed(2)}
                    </h2>
                    <p className="text-[10px] text-slate-400 mt-1 font-mono">Paid via {printedInvoice.paymentMode}</p>
                  </div>

                  <div className="text-left text-[11px] space-y-1.5 text-slate-600 px-1">
                    <p className="flex justify-between">
                      <span>Items Purchased:</span>
                      <strong className="text-slate-800">{printedInvoice.items.reduce((sum, item) => sum + item.quantity, 0)} units</strong>
                    </p>
                    <p className="flex justify-between">
                      <span>Client Account:</span>
                      <strong className="text-slate-800">{printedInvoice.customerName || "Guest"}</strong>
                    </p>
                  </div>
                </div>
              )}

              <p className="text-[10px] text-slate-400 italic text-center max-w-xs mx-auto">
                {shop?.footer || "Thank you for shopping! Pls visit again."}
              </p>
            </div>

            <div className="mt-4 flex flex-col gap-1.5">
              <div className="flex gap-2">
                <button 
                  onClick={() => window.print()}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2 rounded-xl text-xs transition flex items-center justify-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Receipt</span>
                </button>
                
                {/* WHATSAPP RECEIPT INTEGRATION */}
                <a 
                  href={`https://wa.me/${(printedInvoice.customerPhone || "").replace(/[^0-9]/g, "") || ""}?text=${encodeURIComponent(
                    `🧾 *WeBills POS Receipt -- ${shop?.name || "Invoice"}*\n` +
                    `---------------------------------------\n` +
                    `*Invoice No:* ${printedInvoice.invoiceNumber}\n` +
                    `*Date / Time:* ${new Date(printedInvoice.timestamp).toLocaleString()}\n` +
                    `*Payment Method:* ${printedInvoice.paymentMode}\n` +
                    `---------------------------------------\n` +
                    printedInvoice.items.map((item, id) => `${id + 1}. *${item.name}* x ${item.quantity} = ${shop?.currencySymbol || "S$"}${item.total.toFixed(2)}`).join("\n") +
                    `\n---------------------------------------\n` +
                    `*Subtotal:* ${shop?.currencySymbol}${printedInvoice.subtotal.toFixed(2)}\n` +
                    (shop?.gstEnabled ? `*GST (${shop.gstRate}%):* ${shop?.currencySymbol}${printedInvoice.gstAmount.toFixed(2)}\n` : "") +
                    `*Total Paid:* ${shop?.currencySymbol}${printedInvoice.totalAmount.toFixed(2)}\n` +
                    `---------------------------------------\n` +
                    `*Client:* ${printedInvoice.customerName}\n` +
                    `*Cashier:* ${printedInvoice.salespersonName || "System"}\n\n` +
                    `Thank you for shopping at *${shop?.name || "WeBills"}*! Pls visit again.`
                  )}`}
                  target="_blank"
                  rel="noreferrer referrer"
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 rounded-xl text-xs transition flex items-center justify-center gap-1.5 shadow-2xs"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send WhatsApp</span>
                </a>
              </div>

              <button 
                onClick={() => setPrintedInvoice(null)}
                className="w-full bg-slate-850 hover:bg-slate-900 text-white font-bold py-2.5 rounded-xl text-xs transition"
              >
                Close Receipt
              </button>
            </div>

          </div>
        </div>
      )}

      {/* --- CONFIRM SCIENTIFIC INGESTION LIST --- */}
      {scannedItemsModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animateFadeIn">
          <div className="bg-white rounded-3xl p-5 w-full max-w-md shadow-2xl relative border flex flex-col justify-between">
            <button 
              onClick={() => setScannedItemsModal(null)}
              className="absolute top-4 right-4 bg-slate-100 hover:bg-slate-200 text-slate-705 p-1.5 rounded-full"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="space-y-4">
              <div className="flex items-center space-x-2 pb-3.5 border-b mb-1">
                <Sparkles className="w-5 h-5 text-emerald-600 animate-pulse" />
                <h3 className="font-extrabold text-slate-800 text-sm">Automated Supply Stock Ingester</h3>
              </div>
              <p className="text-[11px] text-slate-450 leading-relaxed">Gemini parsed the uploaded invoice. It will merge item balances directly into your Item Master inventory stock or create them automatically!</p>

              <div className="max-h-[220px] overflow-y-auto space-y-2 pr-1 text-xs">
                {scannedItemsModal.map((item, id) => (
                  <div key={id} className="bg-slate-50 p-3 rounded-xl border space-y-2 block">
                    <div className="flex justify-between gap-2.5">
                      <input 
                        type="text"
                        value={item.name}
                        onChange={(e) => {
                          const updated = [...scannedItemsModal];
                          updated[id].name = e.target.value;
                          setScannedItemsModal(updated);
                        }}
                        className="font-bold text-slate-800 bg-white border rounded px-2 py-0.5 text-[11px] flex-1"
                      />
                      <input 
                        type="text"
                        value={item.category}
                        onChange={(e) => {
                          const updated = [...scannedItemsModal];
                          updated[id].category = e.target.value;
                          setScannedItemsModal(updated);
                        }}
                        className="bg-slate-150 text-slate-700 text-[9px] rounded px-2 py-0.5 border-0 w-24 text-center"
                      />
                    </div>

                    <div className="grid grid-cols-4 gap-1.5 text-[10px]">
                      <div>
                        <span className="block text-[8px] text-slate-400 uppercase font-bold">SKU</span>
                        <input 
                          type="text"
                          value={item.sku}
                          onChange={(e) => {
                            const updated = [...scannedItemsModal];
                            updated[id].sku = e.target.value;
                            setScannedItemsModal(updated);
                          }}
                          className="bg-white border rounded px-1.5 py-0.5 w-full font-mono text-[9px]"
                        />
                      </div>
                      <div>
                        <span className="block text-[8px] text-slate-400 uppercase font-bold">Sell Price</span>
                        <input 
                          type="number"
                          value={item.sellingPrice}
                          onChange={(e) => {
                            const updated = [...scannedItemsModal];
                            updated[id].sellingPrice = Number(e.target.value);
                            setScannedItemsModal(updated);
                          }}
                          className="bg-white border text-slate-900 rounded px-1.5 py-0.5 w-full font-bold text-[9px]"
                        />
                      </div>
                      <div>
                        <span className="block text-[8px] text-slate-400 uppercase font-bold">Cost Supplier</span>
                        <input 
                          type="number"
                          value={item.costPrice}
                          onChange={(e) => {
                            const updated = [...scannedItemsModal];
                            updated[id].costPrice = Number(e.target.value);
                            setScannedItemsModal(updated);
                          }}
                          className="bg-white border text-slate-500 rounded px-1.5 py-0.5 w-full text-[9px]"
                        />
                      </div>
                      <div>
                        <span className="block text-[8px] text-slate-400 uppercase font-bold">New Addition</span>
                        <input 
                          type="number"
                          value={item.stock}
                          onChange={(e) => {
                            const updated = [...scannedItemsModal];
                            updated[id].stock = Number(e.target.value);
                            setScannedItemsModal(updated);
                          }}
                          className="bg-white border rounded px-1.5 py-0.5 w-full font-bold text-emerald-700 text-[9px]"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t flex gap-2">
                <button 
                  onClick={() => setScannedItemsModal(null)}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 rounded-xl text-xs transition"
                >
                  Discard Scan
                </button>
                <button 
                  onClick={handleImportScannedItemsAndAddStock}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-xl text-xs transition shadow-md"
                >
                  {t.ingestBtn}
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* --- ADD / EDIT PRODUCT SPECS MODAL --- */}
      {editingProduct && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animateFadeIn">
          <div className="bg-white rounded-3xl p-5 w-full max-w-sm shadow-2xl border relative">
            <button 
              onClick={() => setEditingProduct(null)}
              className="absolute top-4 right-4 bg-slate-100 hover:bg-slate-200 p-1 rounded-full"
            >
              <X className="w-4 h-4 text-slate-500" />
            </button>

            <h3 className="font-extrabold text-slate-800 text-sm pb-3.5 border-b mb-4">
              {editingProduct.id ? t.editItem : t.addNewItem}
            </h3>

            <form onSubmit={handleSaveProduct} className="space-y-4 text-xs">
              
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-slate-600 block mb-1">{t.sku}</label>
                  <input 
                    type="text"
                    required
                    value={editingProduct.sku || ""}
                    onChange={(e) => setEditingProduct({ ...editingProduct, sku: e.target.value })}
                    className="w-full bg-slate-50 border rounded-xl px-3 py-2 text-slate-800 font-medium"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">{t.category}</label>
                  <select 
                    value={editingProduct.category || "General"}
                    onChange={(e) => setEditingProduct({ ...editingProduct, category: e.target.value })}
                    className="w-full bg-slate-50 border rounded-xl px-3 py-2 text-slate-800"
                  >
                    <option value="Food & Beverage">Food & Beverage</option>
                    <option value="Healthcare & Wellness">Healthcare & Wellness</option>
                    <option value="Cosmetics & Perfumes">Cosmetics & Perfumes</option>
                    <option value="General">General</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-1">{t.productName}</label>
                <input 
                  type="text"
                  required
                  placeholder="Traditional Kaya Jam..."
                  value={editingProduct.name || ""}
                  onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                  className="w-full bg-slate-50 border rounded-xl px-3 py-2 text-slate-800 font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-slate-600 block mb-1">{t.sellingPrice}</label>
                  <input 
                    type="number"
                    step="0.01"
                    required
                    value={editingProduct.sellingPrice || ""}
                    onChange={(e) => setEditingProduct({ ...editingProduct, sellingPrice: Number(e.target.value) })}
                    className="w-full bg-slate-50 border rounded-xl px-3 py-2 font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">{t.costPrice}</label>
                  <input 
                    type="number"
                    step="0.01"
                    required
                    value={editingProduct.costPrice || ""}
                    onChange={(e) => setEditingProduct({ ...editingProduct, costPrice: Number(e.target.value) })}
                    className="w-full bg-slate-50 border rounded-xl px-3 py-2 text-slate-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-slate-600 block mb-1">{t.stockCount}</label>
                  <input 
                    type="number"
                    required
                    value={editingProduct.stock ?? ""}
                    onChange={(e) => setEditingProduct({ ...editingProduct, stock: Number(e.target.value) })}
                    className="w-full bg-emerald-50 text-emerald-800 font-bold border border-emerald-200 rounded-xl px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">{t.unit}</label>
                  <input 
                    type="text"
                    required
                    placeholder="Jar/Bottle/Pack"
                    value={editingProduct.unit || ""}
                    onChange={(e) => setEditingProduct({ ...editingProduct, unit: e.target.value })}
                    className="w-full bg-slate-50 border rounded-xl px-3 py-2"
                  />
                </div>
              </div>

              {/* CRM: Salesperson Ask Field (Unique to Salesman Workflow) */}
              <div className="space-y-1 bg-emerald-50/50 p-2.5 rounded-xl border border-emerald-100">
                <label className="font-bold text-emerald-900 block mb-0.5">{t.salespersonPrompt}</label>
                <input 
                  type="text"
                  required
                  placeholder={t.enterSalesperson}
                  value={editingProduct.salespersonName || ""}
                  onChange={(e) => setEditingProduct({ ...editingProduct, salespersonName: e.target.value })}
                  className="w-full bg-white border border-emerald-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none"
                />
              </div>

              <button 
                type="submit"
                disabled={isSavingProduct}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3.5 rounded-xl shadow-md transition disabled:opacity-40"
              >
                {t.saveProduct}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* --- INITIAL WELCOME SETUP MODAL --- */}
      {registeringShop && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4 z-55 animateFadeIn">
          <div className="bg-white rounded-3xl p-6 w-full max-w-sm shadow-2xl relative border border-slate-100 space-y-4">
            
            <div className="text-center space-y-2">
              <div className="inline-flex bg-emerald-50 border border-emerald-100 text-emerald-700 p-3 rounded-2xl mb-1">
                <Store className="w-6 h-6 animate-pulse" />
              </div>
              <h3 className="font-black text-slate-900 text-base">Setup Shop / Point of Sale Register</h3>
              <p className="text-xs text-slate-400">Initialize your physical billing store specifications below to match Singapore GST metrics.</p>
            </div>

            <form onSubmit={handleRegisterShop} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-600 block mb-0.5">Shop Name</label>
                <input 
                  type="text" 
                  required
                  placeholder="e.g. Singapore Shoppee POS"
                  value={newShopForm.name}
                  onChange={(e) => setNewShopForm({ ...newShopForm, name: e.target.value })}
                  className="w-full bg-slate-50 border rounded-xl px-3 py-2 text-slate-800 font-bold"
                />
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-0.5">Shop Phone No.</label>
                <input 
                  type="text" 
                  required
                  placeholder="e.g. +65 8123 4567"
                  value={newShopForm.phone}
                  onChange={(e) => setNewShopForm({ ...newShopForm, phone: e.target.value })}
                  className="w-full bg-slate-50 border rounded-xl px-3 py-2 text-slate-800"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-slate-600 block mb-0.5">GST Rate (%)</label>
                  <input 
                    type="number" 
                    required
                    value={newShopForm.gstRate}
                    onChange={(e) => setNewShopForm({ ...newShopForm, gstRate: Number(e.target.value) })}
                    className="w-full bg-slate-50 border rounded-xl px-3 py-2 text-slate-800 font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-0.5">GST Code Number</label>
                  <input 
                    type="text" 
                    placeholder="SG-GST-12345"
                    value={newShopForm.gstNumber}
                    onChange={(e) => setNewShopForm({ ...newShopForm, gstNumber: e.target.value })}
                    className="w-full bg-slate-50 border rounded-xl px-3 py-2 text-slate-800 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-0.5">Store Street Address</label>
                <input 
                  type="text" 
                  placeholder="Orchard Road, Block 12, #02-01"
                  value={newShopForm.address}
                  onChange={(e) => setNewShopForm({ ...newShopForm, address: e.target.value })}
                  className="w-full bg-slate-50 border rounded-xl px-3 py-2 text-slate-800"
                />
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-0.5">Receipt Print Footer Notes</label>
                <textarea 
                  placeholder="Thank you for your continuous support!"
                  value={newShopForm.footer}
                  onChange={(e) => setNewShopForm({ ...newShopForm, footer: e.target.value })}
                  rows={2}
                  className="w-full bg-slate-50 border rounded-xl px-3 py-2 text-slate-800 resize-none"
                ></textarea>
              </div>

              <button 
                type="submit"
                className="w-full bg-slate-800 hover:bg-slate-900 text-white font-bold py-3 rounded-xl shadow-md text-xs transition pt-2.5 mt-2"
              >
                Assemble POS Shop Register
              </button>
            </form>
          </div>
        </div>
      )}

      {/* PERSISTENT FLOATING BOTTOM NAV & AI UTILITY DOCK */}
      <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 w-full max-w-xl px-4" id="floating_bottom_dock">
        {/* Real-time floating transcribed banner if Voice mode is active! */}
        {isListening && (
          <div className="bg-emerald-950/90 backdrop-blur-md px-4 py-2.5 rounded-2xl border border-emerald-500/30 text-white text-xs mb-3 shadow-xl flex items-center justify-between gap-3 animate-pulse">
            <div className="flex items-center gap-2 min-w-0">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <strong className="text-emerald-355 shrink-0 font-bold uppercase tracking-wide text-[9px]">WeBills Voice POS:</strong>
              <span className="truncate text-slate-100 italic">{voiceInputText || "Listening for products & names..."}</span>
            </div>
            <button 
              onClick={handleStopListening}
              className="text-[9px] bg-emerald-500/20 hover:bg-emerald-500/40 border border-emerald-500/30 font-bold px-2 py-1 rounded-lg transition"
            >
              Parse
            </button>
          </div>
        )}

        {/* The main docking bar itself */}
        <div className="bg-slate-900/95 backdrop-blur-md rounded-3xl border border-slate-800 p-2 shadow-2xl flex items-center justify-between gap-1 overflow-x-auto no-scrollbar">
          
          {/* POS Tab */}
          <button 
            onClick={() => setActiveTab("pos")}
            className={`flex flex-col items-center justify-center flex-1 py-1 px-1.5 rounded-xl transition ${activeTab === "pos" ? "bg-emerald-600 text-white" : "text-slate-400 hover:text-white"}`}
          >
            <ShoppingCart className="w-4 h-4 mb-0.5" />
            <span className="text-[9.5px] font-bold tracking-tight">{t.pos}</span>
          </button>

          {/* Item Master Tab */}
          <button 
            onClick={() => setActiveTab("products")}
            className={`flex flex-col items-center justify-center flex-1 py-1 px-1.5 rounded-xl transition ${activeTab === "products" ? "bg-emerald-600 text-white" : "text-slate-400 hover:text-white"}`}
          >
            <Package className="w-4 h-4 mb-0.5" />
            <span className="text-[9.5px] font-bold tracking-tight">{t.products}</span>
          </button>

          {/* Quick Voice Mic Trigger (Centrally placed like a prominent round action) */}
          <div className="relative -mt-4 mx-1">
            {isListening ? (
              <button 
                onClick={handleStopListening}
                className="bg-rose-600 hover:bg-rose-700 text-white p-3.5 rounded-full shadow-lg hover:shadow-rose-600/30 transition-all border border-rose-500 flex items-center justify-center z-50 transform hover:-translate-y-0.5"
                title="Stop AI Listening"
              >
                <MicOff className="w-5 h-5" />
              </button>
            ) : (
              <button 
                onClick={handleStartListening}
                className="bg-emerald-500 hover:bg-emerald-600 text-white p-3.5 rounded-full shadow-lg hover:shadow-emerald-500/30 transition-all border border-emerald-400 flex items-center justify-center z-50 transform hover:-translate-y-0.5"
                title="Start AI Voice Invoicing"
              >
                <Mic className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Photo Invoice Camera trigger (Quick trigger tool) */}
          <button 
            onClick={() => {
              // Direct click on input
              document.getElementById("floating_photoscan_input")?.click();
            }}
            className={`flex flex-col items-center justify-center py-1 px-2 rounded-xl text-amber-400 hover:text-amber-300 transition-all ${scanLoading ? "animate-spin" : ""}`}
            title="Scan Supplier Bill Image"
          >
            <Camera className="w-5.5 h-5.5 text-amber-500" />
            <span className="text-[9.5px] font-bold tracking-tight text-amber-400 uppercase">Scan</span>
            <input 
              id="floating_photoscan_input"
              type="file" 
              accept="image/*" 
              onChange={(e) => handlePhotoUpload(e, "catalog")} 
              className="hidden"
              disabled={scanLoading}
            />
          </button>

          {/* History Tab */}
          <button 
            onClick={() => setActiveTab("invoices")}
            className={`flex flex-col items-center justify-center flex-1 py-1 px-1.5 rounded-xl transition ${activeTab === "invoices" ? "bg-emerald-600 text-white" : "text-slate-400 hover:text-white"}`}
          >
            <History className="w-4 h-4 mb-0.5" />
            <span className="text-[9.5px] font-bold tracking-tight">{t.invoices}</span>
          </button>

          {/* Customers Tab */}
          <button 
            onClick={() => setActiveTab("customers")}
            className={`flex flex-col items-center justify-center flex-1 py-1 px-1.5 rounded-xl transition ${activeTab === "customers" ? "bg-emerald-600 text-white" : "text-slate-400 hover:text-white"}`}
          >
            <Users className="w-4 h-4 mb-0.5" />
            <span className="text-[9.5px] font-bold tracking-tight">{t.customersTab}</span>
          </button>

          {/* AI Advisor Tab */}
          <button 
            onClick={() => {
              setActiveTab("advisor");
              handleLoadAdvisorAdvice();
              handleLoadDeadStockKiller();
            }}
            className={`flex flex-col items-center justify-center flex-1 py-1 px-1.5 rounded-xl transition ${activeTab === "advisor" ? "bg-amber-600 text-white font-black" : "text-slate-400 hover:text-white bg-slate-950/20"}`}
          >
            <Sparkles className="w-4 h-4 mb-0.5 text-amber-400" />
            <span className="text-[9.5px] font-bold tracking-tight">{t.advisor}</span>
          </button>

          {/* Settings Tab */}
          <button 
            onClick={() => setActiveTab("shop-profile")}
            className={`flex flex-col items-center justify-center flex-1 py-1 px-1.5 rounded-xl transition ${activeTab === "shop-profile" ? "bg-emerald-600 text-white" : "text-slate-400 hover:text-white"}`}
          >
            <Store className="w-4 h-4 mb-0.5" />
            <span className="text-[9.5px] font-bold tracking-tight text-center truncate">{t.shopProfile.split(" ")[0]}</span>
          </button>

        </div>
      </div>

    </div>
  );
}
