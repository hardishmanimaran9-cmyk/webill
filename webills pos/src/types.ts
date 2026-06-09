export interface Shop {
  id: string;
  name: string;
  ownerEmail: string;
  currency: string;
  currencySymbol: string;
  gstEnabled: boolean;
  gstNumber: string;
  gstRate: number;
  address: string;
  phone: string;
  footer: string;
}

export interface Product {
  id: string;
  shopId: string;
  sku: string;
  name: string;
  category: string;
  sellingPrice: number;
  costPrice: number;
  stock: number;
  unit: string;
  salespersonName?: string;
  lastUpdated: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  registeredAt: string;
}

export interface InvoiceItem {
  productId: string | null;
  name: string;
  quantity: number;
  sellingPrice: number;
  total: number;
}

export interface Invoice {
  id: string;
  shopId: string;
  invoiceNumber: string;
  items: InvoiceItem[];
  subtotal: number;
  gstAmount: number;
  totalAmount: number;
  paymentMode: "Cash" | "PayNow" | "Card" | "Nets";
  customerName: string;
  customerPhone: string;
  salespersonName?: string;
  timestamp: string;
  status: "PAID" | "CANCELLED";
}

export interface DeadStockRecommendation {
  productId: string;
  productName: string;
  discountPercent: number;
  reason: string;
  whatsappMessage: string;
}

