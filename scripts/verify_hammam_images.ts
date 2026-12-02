import "dotenv/config";
import { PrismaClient } from "../lib/generated/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || "postgresql://neondb_owner:npg_ZxLPRlB4r7eD@ep-late-union-bad3s1rn-pooler.c-8.eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require",
  ssl: { rejectUnauthorized: false },
});

const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

async function verify() {
  const womenCategories = [
    "LADIES_SPA",
    "LADIES_HAIR",
    "EXTENSIONS",
    "LADIES_COLOR",
    "LADIES_TREATMENT",
    "BROWS_LASHES",
    "LADIES_SKIN_CARE",
    "LADIES_FACIAL",
    "BODY_MASKS",
    "MAKEUP",
    "WAX_SWEET",
    "NAILS",
    "LADIES_MASSAGE",
  ];

  const services = await prisma.service.findMany({
    where: { category: { in: womenCategories } },
    select: { nameAr: true, category: true, price: true, image: true },
    orderBy: { sortOrder: "asc" },
  });

  console.log(`Total Hammam El Basha services in DB: ${services.length}`);
  const withImages = services.filter(s => s.image && s.image.includes("/services/hammam/"));
  console.log(`Services with official Hammam images: ${withImages.length} / ${services.length}`);

  // Sample by category
  for (const cat of womenCategories) {
    const sample = services.find(s => s.category === cat);
    if (sample) {
      console.log(`[${cat}] -> ${sample.nameAr} (${sample.price} EGP) -> Image: ${sample.image}`);
    }
  }

  pool.end();
}

verify().catch(e => {
  console.error(e);
  pool.end();
});
