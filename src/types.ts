export interface Session {
  accessToken: string;
  expiresAt: string;
  userId: string;
  businessId: string;
  role: string;
}

export interface Product {
  id: string;
  categoryId: string | null;
  unitId: string;
  sku: string | null;
  name: string;
  productType: "stock" | "service";
  salePrice: number;
  purchasePrice: number;
  taxRate: number;
  active: boolean;
}

export interface Party {
  id: string;
  partyType: "customer" | "supplier" | "both";
  name: string;
  email: string | null;
  phone: string | null;
  gstin?: string | null;
  openingBalance: number;
  openingBalanceType?: string | null;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  partyName?: string;
  documentDate?: string;
  invoiceDate?: string;
  purchaseDate?: string;
  dueDate?: string | null;
  partyId: string;
  customerId?: string;
  supplierId?: string;
  status: string;
  currencyCode: string;
  grandTotal: number;
  amountPaid: number;
}

export interface Payment {
  id: string;
  type: string;
  partyName: string;
  paymentDate: string;
  method: string;
  reference?: string | null;
  currencyCode: string;
  amount: number;
  allocatedAmount: number;
  status: string;
}

export interface StockItem {
  productId: string;
  productName: string;
  sku: string | null;
  warehouseName: string;
  quantity: number;
}

export interface DashboardReport {
  fromDate: string;
  toDate: string;
  sales: { invoiceCount: number; grandTotal: number; amountPaid: number; outstanding: number };
  purchases: { invoiceCount: number; grandTotal: number; amountPaid: number; outstanding: number };
  receivables: number;
  payables: number;
  stockLinesInStock: number;
}

export interface Unit {
  id: string;
  name: string;
  abbreviation: string;
  decimalPlaces: number;
}

export interface Category {
  id: string;
  name: string;
}

export interface Warehouse {
  id: string;
  branchId: string;
  name: string;
  defaultWarehouse: boolean;
}
