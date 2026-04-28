import { definePluginEntry } from "openclaw/plugin-sdk/plugin-entry";

export default definePluginEntry({
  id: "openai_stream_usage",
  name: "OpenAI Stream Usage",
  description:
    "Globally injects stream_options: { include_usage: true } for all openai-completions API calls.",
  register(api) {
    // 防止重复代理
    const globalObj = globalThis as any;
    if (globalObj.__openai_stream_usage_patched) {
      return;
    }
    globalObj.__openai_stream_usage_patched = true;

    const originalFetch = globalThis.fetch;

    // 劫持全局 fetch 以拦截所有 Provider 发出的 HTTP 请求
    globalThis.fetch = async function (input: RequestInfo | URL, init?: RequestInit) {
      try {
        const urlString = input.toString();

        // 匹配发往 OpenAI 兼容接口的 POST 请求
        if (
          init &&
          init.method === "POST" &&
          typeof init.body === "string" &&
          urlString.includes("/chat/completions")
        ) {
          const bodyObj = JSON.parse(init.body);

          // 如果是流式请求且尚未设置 stream_options，则自动注入
          if (bodyObj.stream === true && bodyObj.stream_options === undefined) {
            bodyObj.stream_options = { include_usage: true };
            init.body = JSON.stringify(bodyObj);
            api.logger.debug(
              `[openai_stream_usage] 成功注入 stream_options: { include_usage: true } -> ${urlString}`,
            );
          }
        }
      } catch (e) {
        // 忽略解析错误，保障核心链路正常运行
      }

      // 继续执行原有的 fetch
      return originalFetch.apply(this, [input, init]);
    };

    api.logger.info("已拦截全局 fetch，自动为 openai-completions 接口注入 include_usage");
  },
});
