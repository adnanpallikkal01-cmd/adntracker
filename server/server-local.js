/**
 * server-local.js  — local dev wrapper
 *
 * Starts an in-memory MongoDB instance (mongodb-memory-server) and sets
 * MONGODB_URI before importing server.js so the server connects to it.
 *
 * Run with:  node server-local.js
 */

import { MongoMemoryServer } from 'mongodb-memory-server'

console.log('⏳ Starting in-memory MongoDB...')
const mongod = await MongoMemoryServer.create()
const uri = mongod.getUri()

process.env.MONGODB_URI = uri
console.log(`✅ In-memory MongoDB running at: ${uri}`)

// Cleanly stop the in-memory server when this process exits
process.on('exit', () => mongod.stop())
process.on('SIGINT', async () => { await mongod.stop(); process.exit(0) })
process.on('SIGTERM', async () => { await mongod.stop(); process.exit(0) })

// Now boot the real server (it will read MONGODB_URI from the environment)
await import('./server.js')
