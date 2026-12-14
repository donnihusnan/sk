import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'
import { createClient } from '@supabase/supabase-js'

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL
if (!connectionString) {
  throw new Error('DIRECT_URL or DATABASE_URL must be set to run seed.')
}
const pool = new Pool({ connectionString })
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) })

const SAMBAL_VARIANTS = ['BBQ', 'Geprek', 'Matah', 'Chili Padi']
const PAKET_NASI_ADDONS = [
  { name: 'Ganti Nasi Daun Jeruk', price: 1000 },
  { name: 'Ganti Nasi Mercon', price: 1000 },
]
const CEMILAN_GLAZES = ['Coklat', 'Matcha', 'Tiramisu']
const CEMILAN_TOPPINGS = ['Oreo', 'Keju']

const SEED_CATALOG: Array<{
  category: string
  sortOrder: number
  items: Array<{
    name: string
    price: number
    description?: string
    variants?: string[]
    glazes?: string[]
    toppings?: string[]
    addons?: Array<{ name: string; price: number }>
  }>
}> = [
  {
    category: 'Paket Nasi',
    sortOrder: 1,
    items: [
      { name: 'Paket Nasi Ayam Banjur', price: 18000, variants: SAMBAL_VARIANTS, addons: PAKET_NASI_ADDONS },
      { name: 'Paket Nasi Ayam Goreng', price: 18000, variants: SAMBAL_VARIANTS, addons: PAKET_NASI_ADDONS },
      { name: 'Paket Nasi Ayam Serundeng', price: 18000, variants: SAMBAL_VARIANTS, addons: PAKET_NASI_ADDONS },
      { name: 'Paket Nasi Ayam Katsu', price: 15000, variants: SAMBAL_VARIANTS, addons: PAKET_NASI_ADDONS },
      { name: 'Paket Nasi Telur', price: 14000, variants: SAMBAL_VARIANTS, addons: PAKET_NASI_ADDONS },
      { name: 'Paket Nasi Ayam Crispy', price: 13000, variants: SAMBAL_VARIANTS, addons: PAKET_NASI_ADDONS },
    ],
  },
  {
    category: 'TOK',
    sortOrder: 2,
    items: [
      { name: 'TOK Ayam Banjur', price: 15000, variants: SAMBAL_VARIANTS },
      { name: 'TOK Ayam Goreng', price: 15000, variants: SAMBAL_VARIANTS },
      { name: 'TOK Ayam Serundeng', price: 15000, variants: SAMBAL_VARIANTS },
      { name: 'TOK Ayam Crispy', price: 13000, variants: SAMBAL_VARIANTS },
      { name: 'TOK Ayam Katsu', price: 10000, variants: SAMBAL_VARIANTS },
      { name: 'TOK Telur Gabul', price: 10000, variants: SAMBAL_VARIANTS },
    ],
  },
  {
    category: 'Paket Mie Geprek',
    sortOrder: 3,
    items: [
      { name: 'Mie Prek Penyet', price: 18000, variants: SAMBAL_VARIANTS },
      { name: 'Mie Prek Katsu', price: 15000, variants: SAMBAL_VARIANTS },
      { name: 'Mie Prek Chikpop', price: 13000, variants: SAMBAL_VARIANTS },
      { name: 'Mie Prek Telur', price: 10000, variants: SAMBAL_VARIANTS },
    ],
  },
  {
    category: 'Cemilan',
    sortOrder: 4,
    items: [
      { name: 'Kentang Mayo', price: 7000 },
      { name: 'Basreng Chili Oil', price: 7000 },
      { name: 'Tahu Crispy', price: 7000 },
      { name: 'Tahu Brintik', price: 7000 },
      { name: 'Pisang Keju', price: 7000 },
      { name: 'Tahu si Huha', price: 3000 },
      { name: 'Pisang Crispy', price: 7000 },
      { name: 'Cheeseroll', price: 10000, glazes: CEMILAN_GLAZES, toppings: CEMILAN_TOPPINGS },
      { name: 'Bananaroll', price: 10000, glazes: CEMILAN_GLAZES, toppings: CEMILAN_TOPPINGS },
      { name: 'Pisang Crispy Lumer', price: 10000, glazes: CEMILAN_GLAZES, toppings: CEMILAN_TOPPINGS },
    ],
  },
  {
    category: 'Add-On',
    sortOrder: 5,
    items: [
      { name: 'Telur Gabul', price: 5000 },
      { name: 'Telur Dadar', price: 5000 },
      { name: 'Telur Ceplok', price: 5000 },
      { name: 'Jukut', price: 5000 },
      { name: 'Tahu Tempe', price: 2000 },
      { name: 'Nasi Putih', price: 5000 },
      { name: 'Nasi Daun Jeruk', price: 5000 },
      { name: 'Nasi Mercon', price: 5000 },
    ],
  },
]

async function seedAdminUser() {
  const supabaseUrl = process.env.VITE_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !serviceRoleKey) {
    console.warn(
      'Skipping Supabase Auth admin seed: VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing.',
    )
    return
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const adminEmail = process.env.ADMIN_SEED_EMAIL ?? 'sebungkus.kenikmatan@admin.com'
  const adminPassword = process.env.ADMIN_SEED_PASSWORD ?? 'sibingkiskinikmitin'

  const { data: listData, error: listError } = await supabase.auth.admin.listUsers()
  if (listError) {
    throw new Error(`Failed to list Supabase users: ${listError.message}`)
  }

  const existing = listData.users.find(
    (u) => u.email?.toLowerCase() === adminEmail.toLowerCase(),
  )

  if (existing) {
    console.log(`Admin user already exists: ${adminEmail}`)
    return
  }

  const { error: createError } = await supabase.auth.admin.createUser({
    email: adminEmail,
    password: adminPassword,
    email_confirm: true,
    app_metadata: { role: 'admin' },
  })

  if (createError) {
    throw new Error(`Failed to create admin user: ${createError.message}`)
  }

  console.log(`Created default Supabase Auth admin: ${adminEmail}`)
}

async function main() {
  await prisma.storeConfig.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      storeName: 'Sebungkus Kenikmatan',
      isOpen: true,
      openTime: '10:00',
      closeTime: '21:00',
      address: 'Jl. Babakan Jeruk 1 No. 92',
      whatsappNumber: '087708703059',
    },
  })

  for (const group of SEED_CATALOG) {
    const category = await prisma.menuCategory.upsert({
      where: { name: group.category },
      update: { sortOrder: group.sortOrder },
      create: { name: group.category, sortOrder: group.sortOrder },
    })

    for (let i = 0; i < group.items.length; i++) {
      const item = group.items[i]
      const existing = await prisma.menuItem.findFirst({
        where: { categoryId: category.id, name: item.name, deletedAt: null },
      })

      if (!existing) {
        await prisma.menuItem.create({
          data: {
            categoryId: category.id,
            name: item.name,
            description: item.description ?? null,
            price: item.price,
            variants: item.variants ?? [],
            glazes: item.glazes ?? [],
            toppings: item.toppings ?? [],
            addons: item.addons ?? [],
            isAvailable: true,
            sortOrder: i + 1,
          },
        })
      }
    }
  }

  await seedAdminUser()
  console.log('Seed completed: 5 categories, 34 menu items, StoreConfig ready.')
}

main()
  .catch((err) => {
    console.error('Seed failed:', err)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
