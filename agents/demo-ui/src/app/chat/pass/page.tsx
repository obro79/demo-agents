import { ChatDemo } from "@/components/chat-demo";
import type { DemoRouteProps } from "@/lib/debug";
import { isDebugMode } from "@/lib/debug";
import { chatDemos } from "@/lib/demo-data";

export default async function ChatPassPage({ searchParams }: DemoRouteProps) {
  return <ChatDemo debug={await isDebugMode(searchParams)} spec={chatDemos.pass} />;
}
