import tailwind from "@tailwindcss/vite";
export default {
  plugins: [tailwind()],
  server: {
    proxy: {
      "/docs":"http://127.0.0.1:8000",
      "/openapi.json":"http://127.0.0.1:8000",
      "/api": "http://127.0.0.1:8000",
      "/health": "http://127.0.0.1:8000",
    },
  },
};
