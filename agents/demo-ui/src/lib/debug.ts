type SearchParams = Record<string, string | string[] | undefined>;

export type DemoRouteProps = {
  searchParams?: Promise<SearchParams>;
};

function getSearchValue(params: SearchParams | undefined, key: string) {
  const value = params?.[key];

  if (Array.isArray(value)) {
    return value[0];
  }

  return value;
}

function isTruthyParam(value: string | string[] | undefined) {
  if (Array.isArray(value)) {
    return value.includes("1") || value.includes("true");
  }

  return value === "1" || value === "true";
}

export async function isDebugMode(searchParams?: Promise<SearchParams>) {
  const params = searchParams ? await searchParams : undefined;
  return isTruthyParam(params?.debug);
}

export async function getRecordingOptions(searchParams?: Promise<SearchParams>) {
  const params = searchParams ? await searchParams : undefined;
  const autoplay = getSearchValue(params, "autoplay") || getSearchValue(params, "play");
  const format = getSearchValue(params, "format") || getSearchValue(params, "aspect") || getSearchValue(params, "ratio");
  const isLandscape = format === "landscape" || format === "16:9" || format === "wide";

  return {
    autoplay: autoplay === "1" || autoplay === "true",
    format: isLandscape ? ("landscape" as const) : ("portrait" as const),
    debug: isTruthyParam(params?.debug),
  };
}
