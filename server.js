const http = require('http');
const fs = require('fs/promises');
const path = require('path');
const superagent = require('superagent');

const args = process.argv.slice(2);
const HOST_INDEX = args.indexOf('-h');
const PORT_INDEX = args.indexOf('-p');
const CACHE_INDEX = args.indexOf('-c');

const HOST = HOST_INDEX !== -1 ? args[HOST_INDEX + 1] : '127.0.0.1';
const PORT = PORT_INDEX !== -1 ? Number(args[PORT_INDEX + 1]) : 4000;
const CACHE_DIR = CACHE_INDEX !== -1 ? args[CACHE_INDEX + 1] : './cache';

async function ensureCacheDir() {
    try {
        await fs.mkdir(CACHE_DIR, { recursive: true });
        console.log(`Сервер запущено на http://${HOST}:${PORT}`);
    } catch (err) {
        console.error('Не вдалося створити кеш директорію', err);
        process.exit(1);
    }
}

async function getCachedFile(code) {
    const filePath = path.join(CACHE_DIR, `${code}.jpg`);
    try {
        return await fs.readFile(filePath);
    } catch {
        return null;
    }
}

async function saveFileToCache(code, data) {
    const filePath = path.join(CACHE_DIR, `${code}.jpg`);
    await fs.writeFile(filePath, data);
}

async function fetchFromHttpCat(code) {
    try {
        const res = await superagent.get(`https://http.cat/${code}`).responseType('blob');
        return res.body;
    } catch {
        return null;
    }
}

const server = http.createServer(async (req, res) => {
    const code = req.url.slice(1);

    if (!code) {
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Сервер працює!');
    }

    const filePath = path.join(CACHE_DIR, `${code}.jpg`);

    switch (req.method) {
        case 'GET':
            let data = await getCachedFile(code);
            if (!data) {
                data = await fetchFromHttpCat(code);
                if (!data) {
                    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
                    return res.end('Файл не знайдено');
                }
                await saveFileToCache(code, data);
            }
            res.writeHead(200, { 'Content-Type': 'image/jpeg' });
            return res.end(data);

        case 'PUT':
            const chunks = [];
            req.on('data', chunk => chunks.push(chunk));
            req.on('end', async () => {
                const buffer = Buffer.concat(chunks);
                await saveFileToCache(code, buffer);
                res.writeHead(201, { 'Content-Type': 'text/plain; charset=utf-8' });
                res.end('Файл збережено у кеші');
            });
            break;

        case 'DELETE':
            try {
                await fs.unlink(filePath);
                res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
                res.end('Файл видалено з кешу');
            } catch {
                res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
                res.end('Файл не знайдено');
            }
            break;

        default:
            res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('Метод не дозволений');
            break;
    }
});

ensureCacheDir().then(() => server.listen(PORT, HOST));
