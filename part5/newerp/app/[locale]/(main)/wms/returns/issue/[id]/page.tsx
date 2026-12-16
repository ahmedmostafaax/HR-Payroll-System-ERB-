import { ReturnDetailsView } from "@/components/wms/ReturnDetailsView";

export default async function WmsIssueReturnDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ReturnDetailsView returnType="issue_return" returnId={id} />;
}
