import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  // VITE_PROXY_TARGET을 주면 운영 nginx처럼 브라우저가 접속한 주소(Host)를 BE에 그대로 넘긴다.
  // 그래야 BE가 소셜 로그인 콜백 주소를 그 접속 주소로 만든다.
  const target = env.VITE_PROXY_TARGET;
  const proxy = target
    ? { target, changeOrigin: false, xfwd: true }
    : { target: "http://localhost:8080", changeOrigin: true };

  return {
    plugins: [react()],
    server: {
      proxy: {
        "/api": proxy,
        "/oauth2": proxy,
        "/login/oauth2": proxy,
      },
    },
  };
});
