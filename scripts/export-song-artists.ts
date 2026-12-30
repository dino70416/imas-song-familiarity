import { writeFileSync } from 'fs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * 匯出「歌名 ↔ 歌手」比對表（CSV，UTF-8 含 BOM，Excel 可直接開）
 *
 * 用法：
 *   npm run export:song-artists                 # 輸出到 song-artists.csv
 *   npm run export:song-artists -- out/xxx.csv  # 指定輸出路徑
 *
 * 欄位：slug, 品牌, 類型, 歌名, 組合, 歌手（偶像）, CV
 * 同一欄有多個值時以「、」分隔，順序依名稱排序。
 */

function csvCell(value: string | null | undefined): string {
  const s = value ?? '';
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

async function main() {
  const outPath = process.argv[2] ?? 'song-artists.csv';

  const songs = await prisma.song.findMany({
    select: {
      slug: true,
      title: true,
      brand: true,
      musicType: true,
      units: { select: { unit: { select: { name: true } } } },
      members: { select: { member: { select: { name: true, cvName: true } } } },
    },
    orderBy: [{ brand: 'asc' }, { title: 'asc' }],
  });

  const header = ['slug', '品牌', '類型', '歌名', '組合', '歌手（偶像）', 'CV'];
  const rows = songs.map((song) => {
    const units = song.units.map((u) => u.unit.name).sort();
    const members = song.members
      .map((m) => m.member)
      .sort((a, b) => a.name.localeCompare(b.name, 'ja'));
    return [
      song.slug,
      song.brand,
      song.musicType,
      song.title,
      units.join('、'),
      members.map((m) => m.name).join('、'),
      members.map((m) => m.cvName ?? '').join('、'),
    ];
  });

  const csv = [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
  writeFileSync(outPath, '\uFEFF' + csv + '\r\n', 'utf8');
  console.log(`已匯出 ${songs.length} 首歌 → ${outPath}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
