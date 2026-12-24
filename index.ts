import indexPage from "./index.html";
import loginPage from "./login.html";
import troliPage from "./troli.html";
import riwayatPage from "./riwayat.html";
import adminPage from "./admin.html";

const isDevelopment =
  process.env.NODE_ENV !== "production" &&
  process.execArgv.some((flag) => flag === "--hot" || flag === "--watch");

const server = Bun.serve({
  hostname: "0.0.0.0",
  port: Number(process.env.PORT) || 3000,
  routes: {
    "/": indexPage,
    "/index.html": indexPage,
    "/login.html": loginPage,
    "/troli.html": troliPage,
    "/riwayat.html": riwayatPage,
    "/admin.html": adminPage,
  },
  development: isDevelopment
    ? {
        hmr: true,
        console: true,
      }
    : false,
  fetch() {
    return new Response("Not Found", { status: 404 });
  },
});

console.log(`Server berjalan di ${server.url}`);