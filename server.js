const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 8000;
const ROOT = process.cwd();

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'application/javascript',
  '.mjs': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.bin': 'application/octet-stream',
  '.appcache': 'text/cache-manifest',
  '.manifest': 'text/cache-manifest',
  '.mp4': 'video/mp4',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.pdf': 'application/pdf',
  '.zip': 'application/zip',
  '.gz': 'application/gzip',
  default: 'application/octet-stream'
};

function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_TYPES[ext] || MIME_TYPES.default;
}

function isSafe(filePath) {
  const resolvedRoot = path.resolve(ROOT);
  const resolvedFile = path.resolve(filePath);
  return resolvedFile === resolvedRoot || resolvedFile.startsWith(resolvedRoot + path.sep);
}

async function sendFile(res, filePath, stat) {
  if (!isSafe(filePath)) {
    res.writeHead(403, {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store'
    });
    res.end('403 Forbidden\n');
    return;
  }

  const mimeType = getMimeType(filePath);

  res.writeHead(200, {
    'Content-Type': mimeType,
    'Content-Length': stat.size,
    'Cache-Control': 'no-store',
    'Accept-Ranges': 'bytes'
  });

  const stream = fs.createReadStream(filePath);
  stream.pipe(res);

  stream.on('error', () => {
    if (!res.headersSent) {
      res.writeHead(500, {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store'
      });
      res.end('500 Internal Server Error\n');
    }
  });
}

async function handleRequest(req, res) {
  // Remove query string e fragment
  let urlPath = req.url.split('?')[0].split('#')[0];
  urlPath = decodeURIComponent(urlPath);

  let filePath = path.join(ROOT, urlPath);

  try {
    const stat = await fs.promises.stat(filePath);

    if (stat.isDirectory()) {
      // Se for diretório, tentar index.html dentro dele (igual ao Python http.server)
      const indexPath = path.join(filePath, 'index.html');
      try {
        const indexStat = await fs.promises.stat(indexPath);
        await sendFile(res, indexPath, indexStat);
        console.log(`200 ${req.method} ${req.url} -> ${indexPath} (index)`);
      } catch (e) {
        // Sem index.html, listar diretório? Python http.server lista, mas para PS4 é melhor 403/404
        res.writeHead(403, {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-store'
        });
        res.end('403 Forbidden\n');
        console.log(`403 ${req.method} ${req.url} -> ${filePath} (directory, no index)`);
      }
      return;
    }

    await sendFile(res, filePath, stat);
    console.log(`200 ${req.method} ${req.url} ${getMimeType(filePath)} ${stat.size} bytes`);
  } catch (e) {
    res.writeHead(404, {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store'
    });
    res.end('404 Not Found\n');
    console.log(`404 ${req.method} ${req.url} -> ${filePath}`);
  }
}

const server = http.createServer(handleRequest);

server.listen(PORT, () => {
  console.log(`Servindo HTTP em http://localhost:${PORT}/`);
  console.log(`Raiz: ${ROOT}`);
  console.log('Pressione Ctrl+C para parar.');
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Erro: a porta ${PORT} já está em uso.`);
  } else {
    console.error(err);
  }
  process.exit(1);
});
