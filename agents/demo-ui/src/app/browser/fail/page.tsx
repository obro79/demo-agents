import { BrowserStoryboard } from "@/components/browser-storyboard";
import type { DemoRouteProps } from "@/lib/debug";
import { getRecordingOptions } from "@/lib/debug";
import { browserDemos } from "@/lib/demo-data";

export default async function BrowserFailPage({ searchParams }: DemoRouteProps) {
  const options = await getRecordingOptions(searchParams);
  return <BrowserStoryboard debug={options.debug} format={options.format} spec={browserDemos.fail} />;
}
