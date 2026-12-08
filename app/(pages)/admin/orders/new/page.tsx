import { NewOrderPage } from "@/components/admin/orders/new-order-page";
import { SiteHeader } from "@/components/site-header";

export default function AdminNewOrderPage() {
  return (
    <div className="flex h-full flex-col overflow-hidden">
      <SiteHeader title="Create order" />
      <div className="flex-1 overflow-hidden">
        <NewOrderPage />
      </div>
    </div>
  );
}
