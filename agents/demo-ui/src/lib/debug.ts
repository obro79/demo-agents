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
