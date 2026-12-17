import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, createWriteStream } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import net from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import { MongoClient } from 'mongodb';
import '../backend/config.js';

const root = fileURLToPath(new URL('../', import.meta.url));
// Deliberately fixed: never start, stop or configure the service on 27017.
const port = 27018;
const host = `127.0.0.1:${port}`;
const dataDir = path.resolve(root, process.env.MONGO_DATA_DIR || '.local/mongodb-rs0');
const uri = `mongodb://${host}/?directConnection=true`;
const logPath = path.join(dataDir, 'mongod.log');
let child;

function findMongod() {
  if (process.env.MONGOD_PATH) {
    const configured = path.resolve(process.env.MONGOD_PATH);
    if (!existsSync(configured)) throw new Error('MONGOD_PATH must point to an existing mongod executable.');
    return configured;
  }
  const command = process.platform === 'win32' ? 'where.exe' : 'which';
  const found = spawnSync(command, ['mongod'], { encoding: 'utf8', windowsHide: true });
  if (found.status === 0) return found.stdout.trim().split(/\r?\n/)[0];
  if (process.platform === 'win32') {
    for (const base of [process.env.ProgramW6432, process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean)) {
      const serverDir = path.join(base, 'MongoDB', 'Server');
      if (!existsSync(serverDir)) continue;
      const versions = readdirSync(serverDir).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
      for (const version of versions) {
        const candidate = path.join(serverDir, version, 'bin', 'mongod.exe');
        if (existsSync(candidate)) return candidate;
      }
    }
  }
  throw new Error('MongoDB Server was not found. Install Community Server from https://www.mongodb.com/try/download/community (Windows ZIP can be extracted without administrator rights), then set MONGOD_PATH in backend/.env to its bin/mongod.exe. See README.md. mongosh is not required.');
}

function portIsOpen() {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host: '127.0.0.1', port });
    socket.setTimeout(1500);
    socket.once('connect', () => { socket.destroy(); resolve(true); });
    socket.once('error', error => {
      socket.destroy();
      if (error.code === 'ECONNREFUSED') resolve(false);
      else reject(error);
    });
    socket.once('timeout', () => { socket.destroy(); reject(new Error('Port probe timed out; refusing to start another server.')); });
  });
}

async function connect() {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 1000, connectTimeoutMS: 1000 });
  try { await client.connect(); return client; }
  catch (error) { await client.close(); throw error; }
}

async function inspectAndInitialize(client) {
  const admin = client.db('admin');
  const { parsed } = await admin.command({ getCmdLineOpts: 1 });
  console.log('[local MongoDB] Inspected target:', JSON.stringify({ host, options: parsed }));
  const actualPath = path.resolve(parsed.storage?.dbPath || '');
  const samePath = process.platform === 'win32'
    ? actualPath.toLowerCase() === dataDir.toLowerCase() : actualPath === dataDir;
  if (parsed.replication?.replSetName !== 'rs0' && parsed.replication?.replSet !== 'rs0') {
    throw new Error('Port 27018 is not a server started with --replSet rs0. Refusing to change it.');
  }
  if (!samePath || parsed.net?.bindIp !== '127.0.0.1' || parsed.net?.port !== port) {
    throw new Error('The server on 27018 does not match the expected data directory / loopback binding / port. Refusing to change it. Set MONGO_DATA_DIR explicitly only after inspecting the printed target.');
  }
  try {
    const { config } = await admin.command({ replSetGetConfig: 1 });
    if (config._id !== 'rs0' || config.members.length !== 1 || config.members[0].host !== host) {
      throw new Error('Existing replica configuration differs from the expected single-member rs0. No reconfiguration was performed.');
    }
    console.log('[local MongoDB] rs0 is already initialized; configuration preserved.');
  } catch (error) {
    if (error.code !== 94) throw error; // NotYetInitialized only
    console.log('[local MongoDB] Replica configuration is absent. Data directory entries:', readdirSync(dataDir));
    console.log(`[local MongoDB] Initializing rs0 on ${host}, data directory ${dataDir}. No application data is removed.`);
    try {
      await admin.command({ replSetInitiate: { _id: 'rs0', members: [{ _id: 0, host }] } });
    } catch (initError) {
      // Another invocation may have initialized it after our inspection.
      if (initError.code !== 23) throw initError;
      return inspectAndInitialize(client);
    }
  }
  for (let attempt = 0; attempt < 60; attempt++) {
    const hello = await admin.command({ hello: 1 });
    if (hello.setName === 'rs0' && hello.isWritablePrimary) {
      const databases = await admin.command({ listDatabases: 1, nameOnly: true });
      console.log('[local MongoDB] Databases:', databases.databases);
      console.log(`[local MongoDB] PRIMARY ready. MONGODB_URI=mongodb://${host}/bus_booking?replicaSet=rs0`);
      return;
    }
    await delay(1000);
  }
  throw new Error('rs0 did not elect a PRIMARY within 60 seconds. Inspect mongod.log; no reconfiguration was attempted.');
}

async function main() {
  if (!(await portIsOpen())) {
    const executable = findMongod();
    console.log(`[local MongoDB] Starting ${executable}; target ${host}; data ${dataDir}`);
    mkdirSync(dataDir, { recursive: true });
    const log = createWriteStream(logPath, { flags: 'a' });
    child = spawn(executable, ['--dbpath', dataDir, '--replSet', 'rs0', '--bind_ip', '127.0.0.1', '--port', String(port)],
      { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.pipe(log, { end: false });
    child.stderr.pipe(log, { end: false });
    let launchError;
    child.on('error', error => { launchError = error; });
    child.once('exit', () => log.end());
    for (let attempt = 0; attempt < 30; attempt++) {
      if (launchError) throw launchError;
      if (child.exitCode !== null || child.signalCode !== null) throw new Error(`mongod exited (${child.exitCode ?? child.signalCode}). Inspect ${logPath}`);
      if (await portIsOpen()) break;
      await delay(1000);
    }
  } else {
    console.log('[local MongoDB] Port 27018 is occupied; inspecting the existing server before any changes.');
  }
  const client = await connect();
  try { await inspectAndInitialize(client); }
  finally { await client.close(); }
  if (!child) return;
  console.log('[local MongoDB] Keep this terminal open. Ctrl+C stops only the server started here.');
  let stopping = false;
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    const connection = await connect();
    try { await connection.db('admin').command({ shutdown: 1 }); }
    catch (error) {
      if (error.name !== 'MongoNetworkError') console.error('[local MongoDB] Shutdown:', error.message);
    } finally { await connection.close(); }
  };
  process.on('SIGINT', () => { stop().catch(error => console.error(error)); });
  process.on('SIGTERM', () => { stop().catch(error => console.error(error)); });
  const code = await new Promise(resolve => {
    if (child.exitCode !== null) resolve(child.exitCode);
    else child.once('exit', resolve);
  });
  if (code !== 0) throw new Error(`mongod exited (${code}). Inspect ${logPath}`);
}

main().catch(error => {
  console.error('[local MongoDB] Failed:', error.message);
  if (child?.exitCode === null) {
    console.error('[local MongoDB] The started server may still be running. Inspect the log and target before retrying.');
    child.unref();
    child.stdout.destroy();
    child.stderr.destroy();
  }
  process.exitCode = 1;
});
