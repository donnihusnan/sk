import 'dotenv/config'
import fs from 'node:fs'
import path from 'node:path'
import { Pool } from 'pg'
import { createClient } from '@supabase/supabase-js'

const timestamp = new Date().toISOString().slice(0, 10)
const backupDir = path.resolve(process.cwd(), 'backups', timestamp)
const storageDir = path.join(backupDir, 'storage', 'menu-images')

fs.mkdirSync(storageDir, { recursive: true })

const dbUrl = process.env.DATABASE_URL || process.env.DIRECT_URL
if (!dbUrl) {
  throw new Error('DATABASE_URL or DIRECT_URL is required in .env')
}

const supabaseUrl = process.env.VITE_SUPABASE_URL
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!supabaseUrl || !serviceRoleKey) {
  throw new Error('VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required in .env')
}

function sqlLiteral(val: unknown): string {
  if (val === null || val === undefined) return 'NULL'
  if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE'
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : 'NULL'
  if (val instanceof Date) return `'${val.toISOString()}'::timestamptz`
  if (Array.isArray(val)) {
    // Check if it's a Postgres text[] (e.g. variants, glazes, toppings) vs JSON
    const items = val.map((v) => `'${String(v).replace(/'/g, "''")}'`).join(',')
    return `ARRAY[${items}]::text[]`
  }
  if (typeof val === 'object') {
    return `'${JSON.stringify(val).replace(/'/g, "''")}'::jsonb`
  }
  return `'${String(val).replace(/'/g, "''")}'`
}

async function backupDatabase() {
  const pool = new Pool({ connectionString: dbUrl })
  try {
    const publicTables = [
      'StoreConfig',
      'MenuCategory',
      'MenuItem',
      'Order',
      'OrderItem',
    ] as const

    const dump: Record<string, unknown[]> = {}
    const sqlLines: string[] = [
      `-- Sebungkus Kenikmatan Database Backup (${new Date().toISOString()})`,
      'BEGIN;',
      '',
    ]

    for (const table of publicTables) {
      const res = await pool.query(`SELECT * FROM public."${table}"`)
      dump[table] = res.rows
      sqlLines.push(`-- Table: public."${table}" (${res.rows.length} rows)`)

      for (const row of res.rows) {
        const cols = Object.keys(row)
        const colList = cols.map((c) => `"${c}"`).join(', ')
        const vals = cols.map((c) => {
          const v = row[c]
          if (table === 'MenuItem' && c === 'addons') {
            return `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`
          }
          return sqlLiteral(v)
        })
        sqlLines.push(
          `INSERT INTO public."${table}" (${colList}) VALUES (${vals.join(', ')}) ON CONFLICT DO NOTHING;`,
        )
      }
      sqlLines.push('')
    }

    sqlLines.push('COMMIT;')

    // Also capture auth & storage metadata in JSON for complete recovery reference
    const authUsers = await pool.query(
      'SELECT id, email, phone, created_at, updated_at, raw_app_meta_data, raw_user_meta_data FROM auth.users',
    )
    const storageBuckets = await pool.query('SELECT * FROM storage.buckets')
    const storageObjects = await pool.query(
      'SELECT id, bucket_id, name, owner, created_at, updated_at, metadata FROM storage.objects',
    )

    const fullJson = {
      exportedAt: new Date().toISOString(),
      public: dump,
      auth: { users: authUsers.rows },
      storage: { buckets: storageBuckets.rows, objects: storageObjects.rows },
    }

    fs.writeFileSync(
      path.join(backupDir, 'database.json'),
      JSON.stringify(fullJson, null, 2),
      'utf8',
    )
    fs.writeFileSync(
      path.join(backupDir, 'database.sql'),
      sqlLines.join('\n'),
      'utf8',
    )

    console.log('Database backup complete:')
    for (const table of publicTables) {
      console.log(`  - ${table}: ${dump[table].length} rows`)
    }
    console.log(`  - auth.users: ${authUsers.rows.length} rows`)
    console.log(`  - storage.objects: ${storageObjects.rows.length} rows`)

    return storageObjects.rows as Array<{
      bucket_id: string
      name: string
      metadata: { size?: number } | null
    }>
  } finally {
    await pool.end()
  }
}

async function backupStorage(
  objects: Array<{
    bucket_id: string
    name: string
    metadata: { size?: number } | null
  }>,
) {
  const supabase = createClient(supabaseUrl!, serviceRoleKey!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const menuObjects = objects.filter((o) => o.bucket_id === 'menu-images')
  let downloaded = 0
  let totalBytes = 0

  for (const obj of menuObjects) {
    const { data, error } = await supabase.storage
      .from('menu-images')
      .download(obj.name)

    if (error || !data) {
      throw new Error(`Failed to download ${obj.name}: ${error?.message}`)
    }

    const arrayBuffer = await data.arrayBuffer()
    const buf = Buffer.from(arrayBuffer)
    const targetPath = path.join(storageDir, obj.name)
    fs.mkdirSync(path.dirname(targetPath), { recursive: true })
    fs.writeFileSync(targetPath, buf)

    const expectedSize = obj.metadata?.size
    if (expectedSize !== undefined && buf.byteLength !== expectedSize) {
      throw new Error(
        `Size mismatch for ${obj.name}: got ${buf.byteLength}, expected ${expectedSize}`,
      )
    }

    downloaded++
    totalBytes += buf.byteLength
  }

  console.log(
    `Storage backup complete: ${downloaded}/${menuObjects.length} files (${(totalBytes / 1024 / 1024).toFixed(2)} MB)`,
  )
}

const objects = await backupDatabase()
await backupStorage(objects)
console.log(`All backups saved to: ${backupDir}`)
