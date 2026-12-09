import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
  pgPool: Pool | undefined
  pgUrl: string | undefined
}

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    throw new Error('DATABASE_URL environment variable is not set.')
  }

  const pool =
    globalForPrisma.pgPool && globalForPrisma.pgUrl === connectionString
      ? globalForPrisma.pgPool
      : new Pool({ connectionString })

  if (process.env.NODE_ENV !== 'production') {
    globalForPrisma.pgPool = pool
    globalForPrisma.pgUrl = connectionString
  }

  const adapter = new PrismaPg(pool)
  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  })
}

export const prisma =
  globalForPrisma.prisma && globalForPrisma.pgUrl === process.env.DATABASE_URL
    ? globalForPrisma.prisma
    : createPrismaClient()

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma
}
