type SearchParams = Record<string, string | string[] | undefined>;

export type DemoRouteProps = {
  searchParams?: Promise<SearchParams>;
};

export async function isDebugMode(searchParams?: Promise<SearchParams>) {
  const params = searchParams ? await searchParams : undefined;
  const debug = params?.debug;

  if (Array.isArray(debug)) {
    return debug.includes("1") || debug.includes("true");
  }

  return debug === "1" || debug === "true";
}

export async function isRecordMode(searchParams?: Promise<SearchParams>) {
  const params = searchParams ? await searchParams : undefined;
  const record = params?.record;

  if (Array.isArray(record)) {
    return record.includes("1") || record.includes("true");
  }

  return record === "1" || record === "true";
}
