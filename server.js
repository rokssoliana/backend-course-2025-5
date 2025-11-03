// server.js

const http = require('http');
const fs = require('fs').promises; // Для асинхронного читання/запису
const fsSync = require('fs');       // Для синхронного existsSync/mkdirSync
const path = require('path');
const { program } = require('commander');

// --- Параметри командного рядка ---
program
  .requiredOption('-h, --host <host>', 'Адреса сервера')
  .requiredOption('-p, --port <port>', 'Порт сервера')
  .requiredOption('-c, --cache <path>', 'Шлях до директорії кешу');

program.parse(process.argv);
const options = program.opts();

const HOST = options.host;
const PORT = parseInt(options.port);
const CACHE_DIR = options.cache;

// --- Створення кешу, якщо його нема ---
if (!fsSync.existsSync(CACHE_DIR)) {
  fsSync.mkdirSync(CACHE_DIR, { recursive: true });
  console.log(`Створено директорію для кешу: ${CACHE_DIR}`);
}

// --- Функція для отримання шляху до файлу в кеші ---
function getCacheFilePath(code) {
  return path.join(CACHE_DIR, `${code}.jpg`);
}

// --- Сервер ---
const server = http.createServer(async (req, res) => {
  const code = req.url.slice(1); // Наприклад /200 => "200"
  const filePath = getCacheFilePath(code);

  try {
    if (req.method === 'GET') {
      const data = await fs.readFile(filePath);
      res.writeHead(200, { 'Content-Type': 'image/jpeg' });
      res.end(data);
    } else if (req.method === 'PUT') {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const buffer = Buffer.concat(chunks);
      await fs.writeFile(filePath, buffer);
      res.writeHead(201, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Файл збережено у кеші');
    } else if (req.method === 'DELETE') {
      await fs.unlink(filePath);
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Файл видалено з кешу');
    } else {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Метод не дозволений');
    }
  } catch (err) {
    if (err.code === 'ENOENT') {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Файл не знайдено');
    } else {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Помилка сервера');
    }
  }
});

// --- Запуск сервера ---
server.listen(PORT, HOST, () => {
  console.log(`Сервер запущено на http://${HOST}:${PORT}`);
});
