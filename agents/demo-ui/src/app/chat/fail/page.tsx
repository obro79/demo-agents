import { ChatDemo } from "@/components/chat-demo";
import type { DemoRouteProps } from "@/lib/debug";
import { getRecordingOptions } from "@/lib/debug";
import { chatDemos } from "@/lib/demo-data";

export default async function ChatFailPage({ searchParams }: DemoRouteProps) {
  const options = await getRecordingOptions(searchParams);

  return <ChatDemo autoplay={options.autoplay} debug={options.debug} spec={chatDemos.fail} />;
}
