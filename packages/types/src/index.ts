export enum UserRole {
  OWNER = 'OWNER',
  MANAGER = 'MANAGER',
  EMPLOYEE = 'EMPLOYEE',
  PLATFORM_ADMIN = 'PLATFORM_ADMIN',
}

export type TenantOwned = {
  id: string;
  tenantId: string;
  createdAt: Date;
  updatedAt: Date;
};

export interface User {
  id: string;
  email: string;
  name: string;
  isEmailVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrganizationMember {
  id: string;
  userId: string;
  organizationId: string;
  role: UserRole;
  status: 'PENDING' | 'ACTIVE';
  createdAt: Date;
}

export interface Product extends TenantOwned {
  name: string;
  description?: string;
  price: number;
  stock: number;
  lowStockThreshold: number;
  categoryId?: string;
}

export interface Customer extends TenantOwned {
  name: string;
  email?: string;
  phone?: string;
  address?: string;
}

export enum OrderStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

export interface Order extends TenantOwned {
  customerId: string;
  status: OrderStatus;
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
}

export enum InvoiceStatus {
  DRAFT = 'DRAFT',
  SENT = 'SENT',
  PAID = 'PAID',
  OVERDUE = 'OVERDUE',
  CANCELLED = 'CANCELLED',
}

export interface Invoice extends TenantOwned {
  number: string;
  customerId: string;
  orderId: string;
  status: InvoiceStatus;
  subtotal: number;
  tax: number;
  total: number;
  dueDate: Date;
}

export interface ApiResponse<T> {
  data: T;
  meta: {
    requestId: string;
  };
}
