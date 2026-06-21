import { CodeFixDemo } from "@/components/code-fix-demo";
import type { DemoRouteProps } from "@/lib/debug";
import { getRecordingOptions } from "@/lib/debug";

export default async function CodeFixPage({ searchParams }: DemoRouteProps) {
  const options = await getRecordingOptions(searchParams);

  return <CodeFixDemo debug={options.debug} format={options.format} />;
}
