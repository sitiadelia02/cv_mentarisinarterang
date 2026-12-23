import indexPage from "./index.html";
import loginPage from "./login.html";
import troliPage from "./troli.html";
import riwayatPage from "./riwayat.html";
import adminPage from "./admin.html";

const server = Bun.serve({
  port: 3000,
  routes: {
    "/": indexPage,
    "/index.html": indexPage,
    "/login.html": loginPage,
    "/troli.html": troliPage,
    "/riwayat.html": riwayatPage,
    "/admin.html": adminPage,
  },
  development: {
    hmr: true,
    console: true,
  },
  fetch() {
    return new Response("Not Found", { status: 404 });
  },
});

console.log(`Server berjalan di ${server.url}`);