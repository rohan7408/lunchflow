export * from './queues';

export function roundToCents(value: number): number {
  return Math.round(value * 100) / 100;
}

export function calculateTax(subtotal: number, rate: number): number {
  return roundToCents(subtotal * rate);
}

export function calculateTotal(subtotal: number, tax: number, discount: number): number {
  return roundToCents(subtotal + tax - discount);
}

export function formatCurrency(value: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
  }).format(value);
}

export interface PaginationQuery {
  page: number;
  limit: number;
}

export interface PaginatedResult<T> {
  data: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export function buildPagination<T>(data: T[], total: number, page: number, limit: number): PaginatedResult<T> {
  return {
    data,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}
