const CREATE_WINDOW_MS = 10 * 60 * 1000;
const CREATE_PER_KEY = 5;
const CREATE_GLOBAL_WINDOW_MS = 60 * 1000;
const CREATE_GLOBAL_MAX = 20;

const STATUS_WINDOW_MS = 60 * 1000;
const STATUS_PER_KEY = 40;
const STATUS_GLOBAL_MAX = 300;

type StampList = number[];

const createByKey = new Map<string, StampList>();
const createGlobal: StampList = [];
const statusByKey = new Map<string, StampList>();
const statusGlobal: StampList = [];

export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim() ?? "";
  if (first.length > 0 && first.length <= 64 && /^[0-9a-fA-F:.]+$/.test(first)) {
    return first;
  }
  return "local";
}

export function allowCreate(key: string): boolean {
  return allow(key, createByKey, createGlobal, {
    windowMs: CREATE_WINDOW_MS,
    perKey: CREATE_PER_KEY,
    globalWindowMs: CREATE_GLOBAL_WINDOW_MS,
    globalMax: CREATE_GLOBAL_MAX,
  });
}

export function allowStatus(key: string): boolean {
  return allow(key, statusByKey, statusGlobal, {
    windowMs: STATUS_WINDOW_MS,
    perKey: STATUS_PER_KEY,
    globalWindowMs: STATUS_WINDOW_MS,
    globalMax: STATUS_GLOBAL_MAX,
  });
}

function allow(
  key: string,
  byKey: Map<string, StampList>,
  global: StampList,
  limits: {
    windowMs: number;
    perKey: number;
    globalWindowMs: number;
    globalMax: number;
  },
): boolean {
  const now = Date.now();
  prune(global, now, limits.globalWindowMs);
  if (global.length >= limits.globalMax) {
    return false;
  }
  const recent = (byKey.get(key) ?? []).filter((stamp) => now - stamp < limits.windowMs);
  if (recent.length >= limits.perKey) {
    byKey.set(key, recent);
    return false;
  }
  recent.push(now);
  global.push(now);
  byKey.set(key, recent);
  if (byKey.size > 2_000) {
    const oldest = byKey.keys().next().value;
    if (oldest) {
      byKey.delete(oldest);
    }
  }
  return true;
}

function prune(stamps: StampList, now: number, windowMs: number) {
  while (stamps.length > 0 && now - stamps[0] >= windowMs) {
    stamps.shift();
  }
}
