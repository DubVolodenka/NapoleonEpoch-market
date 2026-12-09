'use strict';
/**
 * Хранилище на локальных JSON-файлах (папка data/).
 * Чтение кэшируется по времени изменения файла, запись атомарная (tmp + rename).
 * Весь доступ к данным идёт через этот модуль, поэтому при переходе на
 * внешний бэкенд достаточно заменить реализацию read/write.
 */
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const cache = new Map(); // name -> { mtime, data }

function file(name) {
  return path.join(DATA_DIR, name + '.json');
}

/** Прочитать коллекцию. Если файла нет — вернуть пустой массив. */
function read(name) {
  const f = file(name);
  try {
    const mtime = fs.statSync(f).mtimeMs;
    const hit = cache.get(name);
    if (hit && hit.mtime === mtime) return hit.data;
    const data = JSON.parse(fs.readFileSync(f, 'utf8') || '[]');
    cache.set(name, { mtime, data });
    return data;
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
}

/** Записать коллекцию целиком. */
function write(name, data) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const f = file(name);
  const tmp = f + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, f);
  cache.set(name, { mtime: fs.statSync(f).mtimeMs, data });
}

/** Добавить запись и вернуть её (с авто-id, если не задан). */
function insert(name, item) {
  const list = read(name).slice();
  if (item.id === undefined) item.id = list.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;
  list.push(item);
  write(name, list);
  return item;
}

/** Обновить запись по предикату. */
function update(name, predicate, patch) {
  const list = read(name).slice();
  const i = list.findIndex(predicate);
  if (i < 0) return null;
  list[i] = typeof patch === 'function' ? patch(list[i]) : { ...list[i], ...patch };
  write(name, list);
  return list[i];
}

/**
 * Демо-данные: даты, которые уже прошли, переносятся на ближайший будущий год,
 * чтобы ближайшие события и мастер-классы всегда выглядели актуально.
 * При подключении реального бэкенда эту функцию можно убрать.
 */
function rollDate(iso) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const d = new Date(iso + 'T00:00:00');
  let guard = 0;
  while (d < today && guard++ < 20) d.setFullYear(d.getFullYear() + 1);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

module.exports = { read, write, insert, update, rollDate };
