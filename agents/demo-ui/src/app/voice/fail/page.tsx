import { VoiceDemo } from "@/components/voice-demo";
import type { DemoRouteProps } from "@/lib/debug";
import { isDebugMode, isRecordMode } from "@/lib/debug";
import { voiceDemos } from "@/lib/demo-data";

export default async function VoiceFailPage({ searchParams }: DemoRouteProps) {
  return <VoiceDemo debug={await isDebugMode(searchParams)} record={await isRecordMode(searchParams)} spec={voiceDemos.fail} />;
}
