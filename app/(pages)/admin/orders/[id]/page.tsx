import { Suspense } from "react";
import { OrderDetail } from "@/components/admin/orders/order-detail";
import { SiteHeader } from "@/components/site-header";

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <SiteHeader title="Order details" />
      <div className="flex-1 overflow-auto">
        <Suspense fallback={null}>
          <OrderDetail orderId={id} />
        </Suspense>
      </div>
    </div>
  );
}
