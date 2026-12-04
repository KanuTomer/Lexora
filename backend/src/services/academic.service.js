const prisma = require("../prismaClient");

function listColleges() {
  return prisma.college.findMany({
    orderBy: { name: "asc" },
    include: {
      programs: {
        orderBy: { name: "asc" },
        include: { course: { select: { id: true, name: true, code: true, collegeId: true } } },
      },
    },
  });
}

function listPrograms(query = {}) {
  return prisma.program.findMany({
    where: { collegeId: query.collegeId },
    orderBy: { name: "asc" },
    include: { course: { select: { id: true, name: true, code: true, collegeId: true } } },
  });
}

module.exports = { listColleges, listPrograms };
