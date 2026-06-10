import { prisma } from "../src/lib/prisma";

const r = await prisma.repairRequest.findFirst({
  orderBy: { created_at: "desc" },
  select: { problem_description: true, repair_category: true, ai_issue_summary: true },
});
console.log(JSON.stringify(r, null, 2));
await prisma.$disconnect();
