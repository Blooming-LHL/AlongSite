import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

const origin = 'http://127.0.0.1:1316';
const page = await readFile(new URL('photos.html', import.meta.url));
const decoder = await readFile(new URL(import.meta.resolve('heic-to')));
const limit = 12 * 1024 * 1024;

createServer(async (req, res) => {
  const fail = (status, message) => res.writeHead(status).end(message);
  if (req.headers.host !== new URL(origin).host) return fail(403, 'Forbidden');
  if (req.method === 'GET' && req.url === '/') {
    return res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'X-Frame-Options': 'DENY' }).end(page);
  }
  if (req.method === 'GET' && req.url === '/heic-to.js') {
    return res.writeHead(200, { 'Content-Type': 'text/javascript' }).end(decoder);
  }
  if (req.method !== 'POST' || req.url !== '/photos' || req.headers.origin !== origin ||
      req.headers['content-type'] !== 'application/json') return fail(403, 'Forbidden');
  const chunks = [];
  let size = 0;
  try {
    for await (const chunk of req) {
      size += chunk.length;
      if (size > limit) return fail(413, '照片过大');
      chunks.push(chunk);
    }
    const { title, jpeg } = JSON.parse(Buffer.concat(chunks).toString());
    if (typeof title !== 'string' || !title.trim() || title.length > 120 ||
        typeof jpeg !== 'string' || !jpeg.startsWith('/9j/')) return fail(400, '请检查标题和照片');
    const created = Date.now();
    const id = created + '-' + randomUUID();
    const src = 'images/life/' + id + '.jpg';
    await mkdir('static/images/life', { recursive: true });
    await mkdir('data/photos', { recursive: true });
    await writeFile('static/' + src, Buffer.from(jpeg, 'base64'));
    await writeFile('data/photos/' + id + '.json', JSON.stringify({ created, src, title: title.trim() }, null, 2) + '\n');
    res.end('已保存至本地项目。提交并推送后才会上线。');
  } catch (error) {
    console.error(error);
    fail(500, '保存失败，请检查终端输出');
  }
}).listen(1316, '127.0.0.1', () => console.log('生活相册上传入口 ' + origin));
