// Processos do PM2 exclusivos deste projeto (não interfere em outros sites da VPS).
const BASE = process.env.GG_BASE || "/var/www/grave-ganhe";
module.exports = {
  apps: [
    {
      name: "grave-ganhe-web",
      cwd: `${BASE}/app`,
      script: ".output/server/index.mjs",
      node_args: `--env-file=${BASE}/.env`,
      instances: 1,
      max_memory_restart: "600M",
      out_file: `${BASE}/logs/web.log`,
      error_file: `${BASE}/logs/web-error.log`,
      time: true,
    },
    {
      name: "grave-ganhe-worker",
      cwd: `${BASE}/app`,
      script: "worker/video-worker.mjs",
      node_args: `--env-file=${BASE}/.env`,
      instances: 1,
      max_memory_restart: "1200M",
      out_file: `${BASE}/logs/worker.log`,
      error_file: `${BASE}/logs/worker-error.log`,
      time: true,
    },
  ],
};
