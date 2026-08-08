import { z } from "zod";

export const createProductSchema = z.object({
  name: z.string().trim().min(1, "Product name is required").max(100),
  description: z
    .string()
    .trim()
    .max(500, "Description must be 500 characters or fewer")
    .optional()
    .transform((v) => (v === "" ? undefined : v)),
  price: z.coerce
    .number({ message: "Enter a valid price" })
    .min(0.01, "Price must be at least 0.01")
    .max(9_999_999, "Price is too large"),
  stock: z.coerce
    .number({ message: "Enter a valid stock count" })
    .int("Stock must be a whole number")
    .min(0, "Stock cannot be negative"),
});

export type CreateProductInput = z.input<typeof createProductSchema>;
