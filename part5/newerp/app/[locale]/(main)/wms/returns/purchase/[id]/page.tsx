import { ReturnDetailsView } from "@/components/wms/ReturnDetailsView";

export default async function WmsPurchaseReturnDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ReturnDetailsView returnType="purchase_return" returnId={id} />;
}
