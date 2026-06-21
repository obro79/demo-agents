import { BrowserStoryboard } from "@/components/browser-storyboard";
import type { DemoRouteProps } from "@/lib/debug";
import { isDebugMode } from "@/lib/debug";
import { browserDemos } from "@/lib/demo-data";

export default async function BrowserFailPage({ searchParams }: DemoRouteProps) {
  return <BrowserStoryboard debug={await isDebugMode(searchParams)} spec={browserDemos.fail} />;
}
