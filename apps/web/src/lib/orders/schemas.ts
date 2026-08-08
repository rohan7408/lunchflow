import { z } from "zod";

export const orderStatuses = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "COMPLETED",
  "CANCELLED",
] as const;
export type OrderStatus = (typeof orderStatuses)[number];

export const createOrderSchema = z.object({
  customerId: z.string().uuid("Select a customer"),
  items: z
    .array(
      z.object({
        productId: z.string().uuid("Select a product"),
        quantity: z.coerce
          .number({ message: "Enter a quantity" })
          .int("Quantity must be a whole number")
          .min(1, "Quantity must be at least 1"),
      }),
    )
    .min(1, "Add at least one item"),
  discount: z.coerce
    .number({ message: "Enter a valid discount" })
    .min(0, "Discount cannot be negative")
    .optional()
    .transform((v) => (v === undefined || v === 0 ? undefined : v)),
  taxRate: z.coerce
    .number({ message: "Enter a valid tax rate" })
    .min(0, "Tax rate cannot be negative")
    .max(100, "Tax rate cannot exceed 100")
    .optional()
    .transform((v) => (v === undefined || v === 0 ? undefined : v)),
  notes: z
    .string()
    .trim()
    .max(1000, "Notes must be 1000 characters or fewer")
    .optional()
    .transform((v) => (v === "" ? undefined : v)),
});

export type CreateOrderInput = z.input<typeof createOrderSchema>;

export function statusLabel(status: OrderStatus): string {
  return status.charAt(0) + status.slice(1).toLowerCase();
}
