# LaunchFlow — Module Improvement & Usability Plan

> **Goal**: Transform LunchFlow into a frictionless, fast, intuitive, and delightful business & lunch allowance management platform by streamlining every core module.

---

## 📊 Overview of Module Improvements

```mermaid
flowchart TD
    A[LaunchFlow Platform] --> B[UX & Navigation]
    A --> C[Core Business Modules]
    A --> D[Allowance & Slip Workflow]

    B --> B1[Global Toasts & Feedbacks]
    B --> B2[Quick Action Headers]
    B --> B3[Workspace Settings]

    C --> C1[Products: Low Stock Badges & Fast Stock Edit]
    C --> C2[Customers: Quick Order History Modal]
    C --> C3[Invoices: 1-Click Order-to-Invoice & Status Countdown]
    C --> C4[Payments: Partial Payment Builder]

    D --> D1[Orders: Live Subtotal/Tax/Discount Calculator]
    D --> D2[Thermal Slip Preview & One-Click Print]
    D --> D3[Visual Order Status Stepper]
```

---

## 🎯 Module-by-Module Improvement Plan

### 1. 🛍️ Products & Inventory Module
* **Current State**: Basic list and form for products.
* **Improvements**:
  - 🔍 **Real-time Filter & Search**: Search by product name, filter by category, sort by price/stock.
  - ⚠️ **Low-Stock Warning Badges**: Automatic visual alerts when inventory drops below the configured `lowStockThreshold`.
  - ⚡ **Quick Stock Adjuster**: One-click `+` / `-` stock buttons directly on the product list table for rapid inventory updates.
  - 📁 **Category Manager Modal**: Create and assign product categories effortlessly.

### 2. 👥 Customers Module
* **Current State**: Simple list and delete functions.
* **Improvements**:
  - 🔍 **Instant Search Bar**: Filter by name, email, or phone.
  - 📑 **Customer Quick Detail Modal**: Drawer/modal showing customer profile, lifetime order history, and total spending.
  - ➕ **Streamlined Creation Form**: Pre-filled defaults and quick add trigger.

### 3. 🍔 Orders & Lunch Allowance Slips Module *(Core Focus)*
* **Current State**: Manual item selection and basic list.
* **Improvements**:
  - 🧮 **Live Order Calculator**: Real-time subtotal, tax rate, discount, and grand total computation as line items are updated.
  - 🧾 **Thermal Slip Generator**: Professional lunch allowance thermal receipt modal with print styling, tenant logo, date/time, and itemized breakdown.
  - 🔄 **Order Status Stepper**: One-click status progression (`Pending` ➔ `Confirmed` ➔ `Processing` ➔ `Completed`).

### 4. 📄 Invoices & Billing Module
* **Current State**: Invoice creation from order IDs.
* **Improvements**:
  - ⚡ **1-Click Invoice Generation**: Create invoice directly from the order card/row without copy-pasting order IDs.
  - ⏳ **Due Date Countdown Badges**: Color-coded status pills (`Due Today`, `Overdue by 3 days`, `Paid`).
  - ✉️ **Send Invoice Trigger**: Trigger background email delivery with feedback toast.

### 5. 💳 Payments Module
* **Current State**: Invoice ID input for payment creation.
* **Improvements**:
  - 💰 **Interactive Payment Modal**: Auto-populates remaining invoice balance with one-click full/partial payment options.
  - 📜 **Payment History & Invoice Link**: Direct clickable links between payments, invoices, and customers.

### 6. 📈 Dashboard & Quick Actions
* **Current State**: Overview stats and revenue chart.
* **Improvements**:
  - 🚀 **Quick Action Bar**: Shortcuts (`+ New Order`, `+ New Customer`, `+ Add Product`, `🖨️ Print Slips`).
  - 📊 **Interactive Metrics**: Date range filters (`7 Days`, `14 Days`, `30 Days`).
  - 🔔 **Actionable Alerts Banner**: Prominent banner for low stock items & overdue invoices needing attention.

---

## 🛠️ Execution Roadmap

| Milestone | Scope | Deliverables |
| :--- | :--- | :--- |
| **Milestone 1** | **Products & Customers Usability** | Quick stock adjuster, search bars, category manager modal, customer detail drawer |
| **Milestone 2** | **Order & Slip Experience** | Live calculator, thermal slip modal, status stepper, 1-click invoice creation |
| **Milestone 3** | **Dashboard & Quick Actions** | Quick action bar, actionable alerts banner, payment modal |

> [!TIP]
> All improvements maintain full tenant isolation, role-based authorization, and responsive dark/light theme compatibility.
