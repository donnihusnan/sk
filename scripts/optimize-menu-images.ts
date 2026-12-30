import 'dotenv/config'
import fs from 'node:fs'
import path from 'node:path'
import { Pool } from 'pg'
import { createClient } from '@supabase/supabase-js'
import sharp from 'sharp'

const backupStorageDir = path.resolve(
  process.cwd(),
  'backups',
  '2026-12-30',
  'storage',
  'menu-images',
)

const dbUrl = process.env.DATABASE_URL || process.env.DIRECT_URL
const supabaseUrl = process.env.VITE_SUPABASE_URL
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!dbUrl || !supabaseUrl || !serviceRoleKey) {
  throw new Error('Missing DATABASE_URL, VITE_SUPABASE_URL, or SUPABASE_SERVICE_ROLE_KEY')
}

const BUCKET = 'menu-images'
const PREFIX = `/storage/v1/object/public/${BUCKET}/`

const pool = new Pool({ connectionString: dbUrl })
const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

async function main() {
  const { rows: menuItems } = await pool.query<{ id: string; imageUrl: string | null }>(
    `SELECT id, "imageUrl" FROM public."MenuItem" WHERE "imageUrl" LIKE $1`,
    [`%${PREFIX}%`],
  )

  const { rows: storageObjects } = await pool.query<{
    name: string
    metadata: { size?: number } | null
  }>(`SELECT name, metadata FROM storage.objects WHERE bucket_id = $1`, [BUCKET])

  const oldTotalBytes = storageObjects.reduce(
    (sum, o) => sum + Number(o.metadata?.size ?? 0),
    0,
  )

  // Map old object name -> MenuItem IDs referencing it
  const refsByFile = new Map<string, string[]>()
  for (const item of menuItems) {
    if (!item.imageUrl) continue
    const idx = item.imageUrl.indexOf(PREFIX)
    if (idx === -1) continue
    const fileName = decodeURIComponent(item.imageUrl.slice(idx + PREFIX.length).split('?')[0])
    const list = refsByFile.get(fileName) ?? []
    list.push(item.id)
    refsByFile.set(fileName, list)
  }

  console.log(`Found ${storageObjects.length} objects in ${BUCKET} (${(oldTotalBytes / 1024 / 1024).toFixed(2)} MB)`)
  console.log(`Referenced files: ${refsByFile.size}, MenuItems to update: ${menuItems.length}`)

  let newTotalBytes = 0
  const uploadedWebpNames = new Set<string>()
  const oldFilesToDelete: string[] = []

  for (const obj of storageObjects) {
    const isReferenced = refsByFile.has(obj.name)
    if (!isReferenced) {
      // Orphaned file (already backed up locally)
      oldFilesToDelete.push(obj.name)
      continue
    }

    const localPath = path.join(backupStorageDir, obj.name)
    if (!fs.existsSync(localPath)) {
      throw new Error(`Missing local backup file: ${localPath}`)
    }

    const baseName = obj.name.replace(/\.[^.]+$/, '')
    const webpName = `${baseName}.webp`

    const webpBuffer = await sharp(localPath)
      .rotate()
      .resize({ width: 800, withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer()

    const { error: uploadErr } = await supabase.storage
      .from(BUCKET)
      .upload(webpName, webpBuffer, {
        contentType: 'image/webp',
        cacheControl: '31536000',
        upsert: true,
      })

    if (uploadErr) {
      throw new Error(`Upload failed for ${webpName}: ${uploadErr.message}`)
    }

    const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(webpName)
    const itemIds = refsByFile.get(obj.name)!

    await pool.query(
      `UPDATE public."MenuItem" SET "imageUrl" = $1, "updatedAt" = NOW() WHERE id = ANY($2::text[])`,
      [pub.publicUrl, itemIds],
    )

    uploadedWebpNames.add(webpName)
    newTotalBytes += webpBuffer.byteLength

    if (obj.name !== webpName) {
      oldFilesToDelete.push(obj.name)
    }
  }

  console.log(
    `Uploaded ${uploadedWebpNames.size} WebP images (${(newTotalBytes / 1024 / 1024).toFixed(2)} MB, avg ${Math.round(newTotalBytes / Math.max(1, uploadedWebpNames.size) / 1024)} KB)`,
  )

  if (oldFilesToDelete.length > 0) {
    const { error: removeErr } = await supabase.storage
      .from(BUCKET)
      .remove(oldFilesToDelete)
    if (removeErr) {
      throw new Error(`Failed to remove old files: ${removeErr.message}`)
    }
    console.log(`Removed ${oldFilesToDelete.length} old/orphaned files from ${BUCKET}.`)
  }

  // Final verification from storage.objects
  const { rows: afterObjects } = await pool.query<{
    count: string
    total_bytes: string
  }>(
    `SELECT count(*) as count, COALESCE(sum((metadata->>'size')::bigint), 0) as total_bytes FROM storage.objects WHERE bucket_id = $1`,
    [BUCKET],
  )
  console.log(
    `Verified bucket state: ${afterObjects[0].count} files, ${(Number(afterObjects[0].total_bytes) / 1024 / 1024).toFixed(2)} MB`,
  )
}

try {
  await main()
} finally {
  await pool.end()
}
