import { ChatDemo } from "@/components/chat-demo";
import type { DemoRouteProps } from "@/lib/debug";
import { getRecordingOptions } from "@/lib/debug";
import { chatDemos } from "@/lib/demo-data";

export default async function ChatPassPage({ searchParams }: DemoRouteProps) {
  const options = await getRecordingOptions(searchParams);

  return <ChatDemo autoplay={options.autoplay} debug={options.debug} spec={chatDemos.pass} />;
}
