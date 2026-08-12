"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, Search, Package, AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight } from "lucide-react";

import { TextField } from "@/components/auth/text-field";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BulkUploadModal } from "@/components/ui/bulk-upload-modal";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { getTenantContextAction } from "@/lib/auth/actions";
import {
  createProductAction,
  deleteProductAction,
  loadProductsAction,
  bulkCreateProductsAction,
  type ProductActionResult,
} from "@/lib/products/actions";
import type { Product, ProductPage } from "@/lib/products/api";

type Notice = { type: "error" | "success"; text: string } | undefined;
const ITEMS_PER_PAGE = 8;

function formatPrice(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value);
}

export default function ProductsPage() {
  const router = useRouter();
  const [pageData, setPageData] = useState<ProductPage | null | undefined>(undefined);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [notice, setNotice] = useState<Notice>();
  const [canWrite, setCanWrite] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    let active = true;
    void loadProductsAction().then((result) => {
      if (!active) return;
      if (result === null) {
        router.replace("/login");
        return;
      }
      setPageData(result);
    });
    void getTenantContextAction().then((ctx) => {
      if (!active) return;
      setCanWrite(ctx?.role === "OWNER" || ctx?.role === "MANAGER");
    });
    return () => {
      active = false;
    };
  }, [router]);

  const reload = useCallback(async () => {
    const result = await loadProductsAction();
    if (result === null) {
      router.replace("/login");
      return;
    }
    setPageData(result);
  }, [router]);

  const runMutation = async (
    action: () => Promise<ProductActionResult>,
    success: string,
  ): Promise<ProductActionResult> => {
    const result = await action();
    if (result.ok) {
      setNotice({ type: "success", text: success });
      await reload();
    } else {
      setNotice({ type: "error", text: result.error ?? "Something went wrong" });
    }
    return result;
  };

  if (pageData === undefined) {
    return (
      <main className="flex min-h-svh items-center justify-center bg-background">
        <p className="text-sm text-muted-foreground">Loading catalog...</p>
      </main>
    );
  }

  if (pageData === null) {
    return null;
  }

  const filteredProducts = pageData.data.filter((product) =>
    product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (product.description && product.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const totalPages = Math.ceil(filteredProducts.length / ITEMS_PER_PAGE) || 1;
  const paginatedProducts = filteredProducts.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-6">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight">
            Products & Menu Catalog
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
            Manage food items, prices, inventory levels, and menu offerings
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {canWrite && (
            <>
              <BulkUploadModal<{ name: string; description?: string; price: number; stock: number }>
                title="Bulk Import Products"
                templateFileName="products_import_template.csv"
                templateHeaders={["Name", "Price", "Stock", "Description"]}
                sampleRows={[
                  ["Deluxe Bento Lunch Box", "14.99", "50", "Grilled chicken with jasmine rice and sides"],
                  ["Matcha Latte", "4.50", "100", "Organic ceremonial matcha with oat milk"],
                  ["Teriyaki Bowl", "11.25", "40", "Teriyaki salmon over steamed grains"],
                ]}
                parseRow={(row, getVal) => {
                  const name = getVal(row, "Name", "name", "product");
                  const priceStr = getVal(row, "Price", "price", "unitprice");
                  const stockStr = getVal(row, "Stock", "stock", "quantity");
                  const description = getVal(row, "Description", "description", "details");

                  const price = Number(priceStr);
                  const stock = Number(stockStr);
                  if (!name || isNaN(price)) return null;
                  return {
                    name,
                    price,
                    stock: isNaN(stock) ? 0 : stock,
                    description: description || undefined,
                  };
                }}
                onImport={async (items) => {
                  const res = await bulkCreateProductsAction(items);
                  if (res.ok) await reload();
                  return res;
                }}
                buttonLabel="Bulk Upload CSV"
              />

              <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="indigo" size="sm" className="font-semibold gap-1.5 text-xs">
                    <Plus className="h-4 w-4" /> Add Product
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add New Product</DialogTitle>
                    <DialogDescription>Enter product details, pricing, and initial stock</DialogDescription>
                  </DialogHeader>
                  <CreateProductForm
                    onCreate={async (input) => {
                      const res = await runMutation(
                        () => createProductAction(input),
                        "Product added to catalog",
                      );
                      if (res.ok) setDialogOpen(false);
                      return res;
                    }}
                  />
                </DialogContent>
              </Dialog>
            </>
          )}
          <Badge variant="indigo" className="text-xs px-3 py-1 font-semibold">
            {pageData.meta.total} Total Items
          </Badge>
        </div>
      </div>

      {notice ? (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-medium transition-all ${
            notice.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/80 dark:bg-emerald-950 dark:text-emerald-300"
              : "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/80 dark:bg-rose-950 dark:text-rose-300"
          }`}
        >
          {notice.text}
        </div>
      ) : null}

      {/* Main Table Card */}
      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-5 w-5 text-indigo-500" />
              Product Catalog
            </CardTitle>
            <CardDescription>Live record of menu inventory and availability</CardDescription>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search products..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="pl-9 h-9 text-xs"
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {paginatedProducts.length === 0 ? (
            <p className="py-16 text-center text-sm text-muted-foreground">
              {searchQuery ? "No products match your search query." : "No products added yet."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead className="w-[300px] text-xs font-bold uppercase tracking-wider">Product Name & Description</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Status</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Price</TableHead>
                    <TableHead className="text-xs font-bold uppercase tracking-wider">Stock Available</TableHead>
                    {canWrite && <TableHead className="text-right text-xs font-bold uppercase tracking-wider w-[80px]">Action</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedProducts.map((product) => (
                    <ProductTableRow
                      key={product.id}
                      product={product}
                      canDelete={canWrite}
                      onDelete={(id) =>
                        runMutation(() => deleteProductAction(id), "Product removed")
                      }
                    />
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {/* Pagination Footer */}
          {filteredProducts.length > ITEMS_PER_PAGE && (
            <div className="flex items-center justify-between border-t border-border px-6 py-4">
              <span className="text-xs text-muted-foreground">
                Showing {((currentPage - 1) * ITEMS_PER_PAGE) + 1} to {Math.min(currentPage * ITEMS_PER_PAGE, filteredProducts.length)} of {filteredProducts.length} items
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="xs"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="gap-1 text-xs"
                >
                  <ChevronLeft className="h-3.5 w-3.5" /> Previous
                </Button>
                <span className="text-xs font-semibold px-2">
                  Page {currentPage} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="xs"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="gap-1 text-xs"
                >
                  Next <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function CreateProductForm({
  onCreate,
}: {
  onCreate: (input: { name: string; description?: string; price: number; stock: number }) => Promise<ProductActionResult>;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(undefined);
    const result = await onCreate({
      name,
      description,
      price: Number(price),
      stock: Number(stock),
    });
    if (!result.ok) {
      setError(result.error);
    }
    setPending(false);
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 mt-2">
      <TextField
        name="product-name"
        label="Product Name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="e.g. Deluxe Bento Lunch Box"
        required
      />
      <div className="flex gap-4">
        <div className="w-1/2">
          <TextField
            name="product-price"
            label="Price ($)"
            type="number"
            step="0.01"
            min="0.01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="12.50"
            required
          />
        </div>
        <div className="w-1/2">
          <TextField
            name="product-stock"
            label="Initial Stock"
            type="number"
            step="1"
            min="0"
            value={stock}
            onChange={(e) => setStock(e.target.value)}
            placeholder="25"
            required
          />
        </div>
      </div>
      <TextField
        name="product-description"
        label="Description"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="Optional item details or ingredients"
      />
      <Button type="submit" variant="indigo" disabled={pending} className="w-full font-semibold mt-2">
        <Plus className="h-4 w-4 mr-1" />
        {pending ? "Adding..." : "Add to Catalog"}
      </Button>
      {error ? (
        <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>
      ) : null}
    </form>
  );
}

function ProductTableRow({
  product,
  canDelete,
  onDelete,
}: {
  product: Product;
  canDelete: boolean;
  onDelete: (id: string) => Promise<ProductActionResult>;
}) {
  const [pending, setPending] = useState(false);
  const isLowStock = product.stock <= 5 && product.stock > 0;
  const isOutOfStock = product.stock === 0;

  return (
    <TableRow className="hover:bg-muted/30 transition-colors">
      <TableCell className="py-3">
        <div>
          <span className="font-heading text-sm font-bold text-foreground block">
            {product.name}
          </span>
          <p className="text-xs text-muted-foreground truncate max-w-xs mt-0.5">
            {product.description || "No description provided"}
          </p>
        </div>
      </TableCell>
      <TableCell className="py-3">
        {isOutOfStock ? (
          <Badge variant="destructive" className="text-[10px] px-2 py-0.5">
            Out of Stock
          </Badge>
        ) : isLowStock ? (
          <Badge variant="amber" className="text-[10px] px-2 py-0.5 flex items-center gap-1 w-fit">
            <AlertTriangle className="h-3 w-3" /> Low Stock
          </Badge>
        ) : (
          <Badge variant="emerald" className="text-[10px] px-2 py-0.5">
            In Stock
          </Badge>
        )}
      </TableCell>
      <TableCell className="py-3 font-heading font-extrabold text-sm text-foreground">
        {formatPrice(product.price)}
      </TableCell>
      <TableCell className="py-3 text-xs font-semibold text-muted-foreground">
        {product.stock} units
      </TableCell>
      {canDelete && (
        <TableCell className="text-right py-3">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={pending}
            onClick={() => {
              setPending(true);
              void onDelete(product.id);
              setPending(false);
            }}
            className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:text-rose-400"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </TableCell>
      )}
    </TableRow>
  );
}
