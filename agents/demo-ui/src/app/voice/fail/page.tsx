import { VoiceDemo } from "@/components/voice-demo";
import type { DemoRouteProps } from "@/lib/debug";
import { getRecordingOptions } from "@/lib/debug";
import { voiceDemos } from "@/lib/demo-data";

export default async function VoiceFailPage({ searchParams }: DemoRouteProps) {
  const options = await getRecordingOptions(searchParams);

  return <VoiceDemo debug={options.debug} format={options.format} spec={voiceDemos.fail} />;
}
