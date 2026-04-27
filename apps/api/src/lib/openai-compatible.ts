import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { logInfo, logWarn } from "./runtime-log.js";

type OpenAiChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

type LegacyProviderConfigFile = {
  Providers?: Array<{
    name?: string;
    api_base_url?: string;
    api_key?: string;
    models?: string[];
    transformer?: {
      use?: Array<unknown>;
    };
  }>;
  Router?: {
    default?: string;
  };
};
type LegacyProviderEntry = NonNullable<LegacyProviderConfigFile["Providers"]>[number];

type SimpleProviderConfigFile = {
  openai_compatible?: {
    base_url?: string;
    api_base_url?: string;
    api_key?: string;
    api_key_env?: string;
    model?: string;
    provider_label?: string;
    max_tokens?: unknown;
  };
};

type OpenAiChatConfig = {
  apiKey?: string;
  apiBaseUrl: string;
  model: string;
  providerLabel: string;
  source: "config_json" | "env" | "ollama_env";
  maxTokensHint?: number;
  note?: string;
};

const moduleDir = path.dirname(fileURLToPath(import.meta.url));

function normalizeNonEmptyString(value: unknown) {
  if (typeof value !== "string") {
    return undefined;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function isPlaceholderLike(value?: string) {
  if (!value) {
    return true;
  }

  const normalized = value.trim().toLowerCase();
  return (
    normalized.length === 0 ||
    normalized.includes("replace_with") ||
    normalized.includes("your_real_key") ||
    normalized.includes("your-openai-compatible-host")
  );
}

function parsePositiveInteger(value: unknown) {
  const numeric =
    typeof value === "number" ? value : typeof value === "string" ? Number.parseInt(value, 10) : Number.NaN;

  return Number.isFinite(numeric) && numeric > 0 ? numeric : undefined;
}

function parseProviderMaxTokens(provider: LegacyProviderEntry) {
  const rules = provider.transformer?.use;

  if (!Array.isArray(rules)) {
    return undefined;
  }

  for (const item of rules) {
    if (!Array.isArray(item) || item[0] !== "maxtoken") {
      continue;
    }

    return parsePositiveInteger((item[1] as { max_tokens?: unknown } | undefined)?.max_tokens);
  }

  return undefined;
}

function resolveWorkspacePath(relativePath: string) {
  const searchRoots = [process.cwd(), moduleDir];

  for (const startDir of searchRoots) {
    let currentDir = startDir;

    while (true) {
      const candidate = path.resolve(currentDir, relativePath);

      if (existsSync(candidate)) {
        return candidate;
      }

      const parentDir = path.dirname(currentDir);

      if (parentDir === currentDir) {
        break;
      }

      currentDir = parentDir;
    }
  }

  return path.resolve(process.cwd(), relativePath);
}

function resolveConfiguredConfigPath() {
  const disabled = (process.env.AI_PROVIDER_CONFIG_DISABLE ?? "").trim();

  if (disabled === "1" || disabled.toLowerCase() === "true") {
    return null;
  }

  const explicitPath = process.env.AI_PROVIDER_CONFIG_PATH?.trim();

  if (explicitPath) {
    const resolvedPath = path.isAbsolute(explicitPath)
      ? explicitPath
      : resolveWorkspacePath(explicitPath);

    return existsSync(resolvedPath) ? resolvedPath : null;
  }

  const defaultPath = resolveWorkspacePath("config.json");
  return existsSync(defaultPath) ? defaultPath : null;
}

function parseRouterDefault(value: string | undefined) {
  const trimmed = value?.trim();

  if (!trimmed) {
    return null;
  }

  const separatorIndex = trimmed.indexOf(",");

  if (separatorIndex < 0) {
    return {
      providerName: trimmed,
      model: undefined
    };
  }

  return {
    providerName: trimmed.slice(0, separatorIndex).trim(),
    model: trimmed.slice(separatorIndex + 1).trim() || undefined
  };
}

function parseConfigJson(configPath: string): unknown | null {
  try {
    return JSON.parse(readFileSync(configPath, "utf8"));
  } catch {
    return null;
  }
}

function getConfigFromLegacyProviderFile(raw: unknown, configPath: string): OpenAiChatConfig | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }

  const legacy = raw as LegacyProviderConfigFile;
  const providers = Array.isArray(legacy.Providers)
    ? legacy.Providers.filter(
        (provider): provider is LegacyProviderEntry =>
          Boolean(provider?.name && provider.api_base_url && provider.api_key)
      )
    : [];

  if (providers.length === 0) {
    return null;
  }

  const routerDefault = parseRouterDefault(legacy.Router?.default);
  const provider =
    providers.find((item) => item.name?.trim() === routerDefault?.providerName) ?? providers[0];

  if (!provider?.name || !provider.api_base_url || !provider.api_key) {
    return null;
  }

  const availableModels = Array.isArray(provider.models)
    ? provider.models.map((model) => model.trim()).filter(Boolean)
    : [];
  const routerModel = routerDefault?.model?.trim();
  const model =
    routerModel && (availableModels.length === 0 || availableModels.includes(routerModel))
      ? routerModel
      : availableModels[0] || routerModel;

  if (!model) {
    return null;
  }

  return {
    apiKey: provider.api_key.trim(),
    apiBaseUrl: provider.api_base_url.trim(),
    model,
    providerLabel: `${provider.name}/${model}`,
    source: "config_json",
    maxTokensHint: parseProviderMaxTokens(provider),
    note:
      routerModel && availableModels.length > 0 && !availableModels.includes(routerModel)
        ? `Router.default 指向 ${routerModel}，当前已回退到 ${availableModels[0]}。`
        : `当前 AI 配置来自 ${path.basename(configPath)}。`
  };
}

function resolveSimpleConfigApiKey(provider: NonNullable<SimpleProviderConfigFile["openai_compatible"]>) {
  const envKeyName = normalizeNonEmptyString(provider.api_key_env);
  const envApiKey = normalizeNonEmptyString(envKeyName ? process.env[envKeyName] : undefined);
  const inlineApiKey = normalizeNonEmptyString(provider.api_key);

  if (envApiKey && !isPlaceholderLike(envApiKey)) {
    return envApiKey;
  }

  if (inlineApiKey && !isPlaceholderLike(inlineApiKey)) {
    return inlineApiKey;
  }

  return undefined;
}

function getConfigFromSimpleProviderFile(raw: unknown, configPath: string): OpenAiChatConfig | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }

  const simple = (raw as SimpleProviderConfigFile).openai_compatible;

  if (!simple) {
    return null;
  }

  const model = normalizeNonEmptyString(simple.model);
  const apiBaseUrl =
    normalizeNonEmptyString(simple.api_base_url) ||
    normalizeNonEmptyString(simple.base_url) ||
    "https://api.openai.com/v1";
  const apiKey = resolveSimpleConfigApiKey(simple);

  if (!model || !apiKey) {
    return null;
  }

  const providerLabel =
    normalizeNonEmptyString(simple.provider_label) || `config/openai_compatible/${model}`;

  return {
    apiKey,
    apiBaseUrl,
    model,
    providerLabel,
    source: "config_json",
    maxTokensHint: parsePositiveInteger(simple.max_tokens),
    note: `当前 AI 配置来自 ${path.basename(configPath)} 的 openai_compatible 段。`
  };
}

function getConfigFromProviderFile(): OpenAiChatConfig | null {
  const configPath = resolveConfiguredConfigPath();

  if (!configPath) {
    return null;
  }

  const raw = parseConfigJson(configPath);

  if (!raw) {
    return null;
  }

  return (
    getConfigFromLegacyProviderFile(raw, configPath) ??
    getConfigFromSimpleProviderFile(raw, configPath)
  );
}

function getConfigFromEnvironment(): OpenAiChatConfig | null {
  const model = normalizeNonEmptyString(process.env.OPENAI_MODEL);
  const apiKey = normalizeNonEmptyString(process.env.OPENAI_API_KEY);
  const apiBaseUrl = process.env.OPENAI_BASE_URL?.trim();

  if (!model || !apiKey || isPlaceholderLike(apiKey)) {
    return null;
  }

  return {
    apiKey,
    apiBaseUrl: apiBaseUrl || "https://api.openai.com/v1",
    model,
    providerLabel: `env/${model}`,
    source: "env",
    note: "当前 AI 配置来自 apps/api/.env.local。"
  };
}

function parseTruthyEnv(value: string | undefined, fallback: boolean) {
  if (!value) {
    return fallback;
  }

  const normalized = value.trim().toLowerCase();

  if (normalized === "1" || normalized === "true" || normalized === "yes" || normalized === "on") {
    return true;
  }

  if (normalized === "0" || normalized === "false" || normalized === "no" || normalized === "off") {
    return false;
  }

  return fallback;
}

function getConfigFromOllamaEnvironment(options?: {
  allowImplicitModel?: boolean;
}): OpenAiChatConfig | null {
  const enabled = parseTruthyEnv(process.env.OLLAMA_FALLBACK_ENABLED, true);

  if (!enabled) {
    return null;
  }

  const explicitModel = normalizeNonEmptyString(process.env.OLLAMA_MODEL);
  const implicitModel =
    options?.allowImplicitModel === true
      ? normalizeNonEmptyString(process.env.OLLAMA_IMPLICIT_MODEL) ?? "deepseek-r1:1.5b"
      : undefined;
  const model = explicitModel ?? implicitModel;

  if (!model) {
    return null;
  }

  const apiBaseUrl = normalizeNonEmptyString(process.env.OLLAMA_BASE_URL) ?? "http://127.0.0.1:11434";
  const apiKey = normalizeNonEmptyString(process.env.OLLAMA_API_KEY);

  return {
    apiKey: apiKey && !isPlaceholderLike(apiKey) ? apiKey : undefined,
    apiBaseUrl,
    model,
    providerLabel: `ollama/${model}`,
    source: "ollama_env",
    note: explicitModel
      ? "远端模型不可用时将自动回退到本地 Ollama。"
      : `远端模型不可用时将自动回退到本地 Ollama（隐式默认模型：${model}）。`
  };
}

function dedupeConfigs(configs: OpenAiChatConfig[]) {
  const seen = new Set<string>();
  const result: OpenAiChatConfig[] = [];

  for (const config of configs) {
    const key = `${config.model}::${config.apiBaseUrl}`.toLowerCase();

    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    result.push(config);
  }

  return result;
}

export function getOpenAiChatConfigCandidates() {
  const primary = getConfigFromProviderFile() ?? getConfigFromEnvironment();
  const ollamaFallback = getConfigFromOllamaEnvironment({
    allowImplicitModel: Boolean(primary)
  });

  return dedupeConfigs(
    [primary, ollamaFallback].filter((item): item is OpenAiChatConfig => Boolean(item))
  );
}

export function getOpenAiChatConfig() {
  return getOpenAiChatConfigCandidates()[0] ?? null;
}

export function buildOpenAiChatUrl(rawBaseUrl?: string) {
  const raw = (rawBaseUrl?.trim() || "https://api.openai.com/v1").replace(/\/$/, "");

  if (/\/chat\/completions$/i.test(raw)) {
    return raw;
  }

  const url = new URL(raw);
  const normalizedPath =
    !url.pathname || url.pathname === "/"
      ? "/v1"
      : url.pathname.endsWith("/v1")
        ? url.pathname
        : url.pathname.replace(/\/$/, "");

  url.pathname = `${normalizedPath}/chat/completions`;
  return url.toString();
}

function shouldRetryWithoutResponseFormat(status: number, detail: string) {
  return status === 400 && /response_format|json_object/i.test(detail);
}

function compactErrorDetail(detail: string) {
  const normalized = detail.replace(/\s+/g, " ").trim();
  return normalized.length > 240 ? `${normalized.slice(0, 240)}...` : normalized;
}

function parseRequestTimeoutMs() {
  const configured = parsePositiveInteger(process.env.AI_REQUEST_TIMEOUT_MS);
  return Math.min(configured ?? 45000, 120000);
}

function parseOllamaRequestTimeoutMs() {
  const configured = parsePositiveInteger(process.env.OLLAMA_REQUEST_TIMEOUT_MS);
  return Math.min(configured ?? 8000, 120000);
}

function buildMissingConfigMessage() {
  return "AI 配置尚未完成：请配置根目录 config.json、apps/api/.env.local（OPENAI_*），或本地 Ollama。";
}

function buildRequestHeaders(config: OpenAiChatConfig) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json"
  };

  if (config.apiKey) {
    headers.Authorization = `Bearer ${config.apiKey}`;
  }

  return headers;
}

function collectTextContent(value: unknown): string {
  if (typeof value === "string") {
    return value.trim();
  }

  if (Array.isArray(value)) {
    return value
      .map((item) => collectTextContent(item))
      .filter(Boolean)
      .join("\n")
      .trim();
  }

  if (value && typeof value === "object") {
    const candidate = value as {
      text?: unknown;
      content?: unknown;
      reasoning_content?: unknown;
      output_text?: unknown;
    };

    return (
      collectTextContent(candidate.text) ||
      collectTextContent(candidate.content) ||
      collectTextContent(candidate.reasoning_content) ||
      collectTextContent(candidate.output_text)
    );
  }

  return "";
}

function extractChatContent(payload: Record<string, unknown>): string {
  const choices = Array.isArray(payload.choices) ? payload.choices : [];
  const firstChoice = choices[0] as Record<string, unknown> | undefined;
  const message =
    firstChoice && firstChoice.message && typeof firstChoice.message === "object"
      ? (firstChoice.message as Record<string, unknown>)
      : undefined;
  const candidates: unknown[] = [
    message?.content,
    message?.reasoning_content,
    firstChoice?.text,
    payload.output_text
  ];

  for (const candidate of candidates) {
    const text = collectTextContent(candidate);

    if (text) {
      return text;
    }
  }

  return "";
}

async function requestOnceWithConfig(input: {
  config: OpenAiChatConfig;
  messages: OpenAiChatMessage[];
  temperature?: number;
  maxTokens?: number;
  responseFormat?: {
    type: "json_object";
  };
  timeoutMs: number;
}) {
  const timeoutMs =
    input.config.source === "ollama_env"
      ? Math.min(input.timeoutMs, parseOllamaRequestTimeoutMs())
      : input.timeoutMs;
  const requestedMaxTokens = parsePositiveInteger(input.maxTokens) ?? 256;
  const boundedMaxTokens = Math.min(requestedMaxTokens, input.config.maxTokensHint ?? requestedMaxTokens);
  const requestUrl = buildOpenAiChatUrl(input.config.apiBaseUrl);
  const requestPayload = {
    model: input.config.model,
    temperature: input.temperature ?? 0.4,
    max_tokens: boundedMaxTokens
  };
  const requestOnce = async (withResponseFormat: boolean) =>
    fetch(requestUrl, {
      method: "POST",
      signal: AbortSignal.timeout(timeoutMs),
      headers: buildRequestHeaders(input.config),
      body: JSON.stringify({
        ...requestPayload,
        ...(withResponseFormat && input.responseFormat
          ? {
              response_format: input.responseFormat
            }
          : {}),
        messages: input.messages
      })
    });

  let response: Response;
  let failedDetail = "";

  try {
    response = await requestOnce(true);
  } catch (error) {
    const detail = error instanceof Error ? error.message : "unknown error";

    if (detail.includes("aborted")) {
      throw new Error(`AI 请求超时（>${timeoutMs}ms）`);
    }

    throw error;
  }

  if (!response.ok && input.responseFormat) {
    failedDetail = await response.text();

    if (shouldRetryWithoutResponseFormat(response.status, failedDetail)) {
      response = await requestOnce(false);
    }
  }

  if (!response.ok) {
    const detail = failedDetail || (await response.text());
    const suffix = detail ? ` ${compactErrorDetail(detail)}` : "";
    throw new Error(`外部模型请求失败：HTTP ${response.status}.${suffix}`);
  }

  const payload = (await response.json()) as Record<string, unknown>;
  const content = extractChatContent(payload);

  if (!content) {
    throw new Error("外部模型返回为空");
  }

  return {
    config: input.config,
    content
  };
}

export async function requestOpenAiChatCompletion(input: {
  messages: OpenAiChatMessage[];
  temperature?: number;
  maxTokens?: number;
  responseFormat?: {
    type: "json_object";
  };
}) {
  const candidates = getOpenAiChatConfigCandidates();

  if (candidates.length === 0) {
    throw new Error(buildMissingConfigMessage());
  }

  const timeoutMs = parseRequestTimeoutMs();
  const providerFailures: string[] = [];

  if (candidates.length > 1) {
    logInfo("AI provider chain prepared.", {
      providers: candidates.map((item) => item.providerLabel)
    });
  }

  for (const [index, config] of candidates.entries()) {
    logInfo("AI provider request started.", {
      provider: config.providerLabel,
      source: config.source,
      model: config.model,
      attempt: index + 1,
      total: candidates.length
    });

    try {
      const result = await requestOnceWithConfig({
        ...input,
        config,
        timeoutMs
      });

      if (index > 0) {
        logWarn("AI provider fallback activated.", {
          active_provider: config.providerLabel,
          previous_failures: providerFailures
        });
      }

      return result;
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);

      providerFailures.push(`${config.providerLabel}: ${detail}`);
      logWarn("AI provider request failed.", {
        provider: config.providerLabel,
        detail,
        next_provider: candidates[index + 1]?.providerLabel
      });
    }
  }

  throw new Error(`外部模型请求失败：所有 provider 均不可用。${providerFailures.join(" | ")}`);
}

export const __openAiCompatibleTestUtils = {
  buildOpenAiChatUrl,
  getOpenAiChatConfigCandidates
};
