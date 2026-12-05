// Integration tests: the real Express app and Prisma against a disposable Postgres
// database. Cloudinary is replaced with an in-memory fake.
//
//   TEST_DATABASE_URL=postgres://... npm test
//
// The database must already have the migrations applied (npx prisma migrate deploy).
// Rows are created with a unique suffix and left in place, so never point this at a
// database you care about.
const assert = require("node:assert/strict");
const { after, before, describe, test } = require("node:test");

if (!process.env.TEST_DATABASE_URL) {
  throw new Error("Set TEST_DATABASE_URL to a disposable database before running the tests.");
}
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.JWT_SECRET ||= "test-jwt-secret";
process.env.MAINTENANCE_TOKEN = "test-maintenance-token";
process.env.NODE_ENV = "test";

// Fake Cloudinary: records uploads and deletions instead of calling the API.
const cloudinary = { uploads: 0, destroyed: [] };
require.cache[require.resolve("../src/services/cloudinary.service")] = {
  exports: {
    async uploadBuffer() {
      cloudinary.uploads += 1;
      const id = `test/${Date.now()}-${cloudinary.uploads}`;
      return { public_id: id, secure_url: `https://cdn.example.test/${id}` };
    },
    async destroyAsset(publicId) {
      cloudinary.destroyed.push(publicId);
    },
  },
};

const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const request = require("supertest");
const app = require("../src/app");
const prisma = require("../src/prismaClient");

const run = `t${Date.now().toString(36)}`;
const api = request(app);
const pdf = (text) => Buffer.from(`%PDF-1.4\n% ${text}\n%%EOF\n`);

const ctx = {};

function auth(user) {
  return { Authorization: `Bearer ${jwt.sign({ userId: user.id, role: user.role }, process.env.JWT_SECRET)}` };
}

async function createUser(name, data) {
  return prisma.user.create({
    data: {
      username: `${run}_${name}`,
      email: `${run}_${name}@example.test`,
      password: await bcrypt.hash("password123", 4),
      name,
      ...data,
    },
  });
}

function upload(user, { title, subjectId, content, fileType = "notes" }) {
  return api
    .post("/api/files/upload")
    .set(auth(user))
    .field("title", title)
    .field("subjectId", subjectId)
    .field("fileType", fileType)
    .attach("file", pdf(content), { filename: "notes.pdf", contentType: "application/pdf" });
}

function importCollege(key) {
  return api
    .post("/api/admin/import")
    .set(auth(ctx.admin))
    .send({
      college: { name: `College ${key} ${run}`, slug: `${run}-${key.toLowerCase()}` },
      courses: [
        {
          code: `${key}C${run}`,
          name: `Course ${key}`,
          semesters: [{ number: 1, subjects: [{ subjectCode: `${key}S${run}`, subjectName: `Quantum Widgets ${key}` }] }],
        },
      ],
    });
}

async function loadCollege(key) {
  const college = await prisma.college.findUnique({ where: { slug: `${run}-${key.toLowerCase()}` } });
  const program = await prisma.program.findFirst({ where: { collegeId: college.id } });
  const subject = await prisma.subject.findFirst({ where: { course: { collegeId: college.id } } });
  return { college, program, subject };
}

before(async () => {
  ctx.admin = await createUser("admin", { role: "admin", uploadPrivilege: "trusted" });
});

after(async () => {
  await prisma.$disconnect();
});

describe("platform", () => {
  test("health check and unknown routes", async () => {
    await api.get("/health").expect(200);
    await api.get("/api/does-not-exist").expect(404);
  });

  test("malformed JSON is a 400, not a 500", async () => {
    const res = await api.post("/api/auth/login").set("Content-Type", "application/json").send("{bad json");
    assert.equal(res.status, 400);
  });

  test("a POST without a body reaches validation instead of crashing", async () => {
    const res = await api.post("/api/auth/login");
    assert.equal(res.status, 400);
  });
});

describe("academic import and tenancy", () => {
  test("admin imports two colleges", async () => {
    for (const key of ["A", "B"]) {
      const res = await importCollege(key);
      assert.equal(res.status, 201, JSON.stringify(res.body));
    }
    ctx.A = await loadCollege("A");
    ctx.B = await loadCollege("B");
    assert.ok(ctx.A.subject && ctx.B.subject);
  });

  test("re-importing is idempotent", async () => {
    await importCollege("A").expect(201);
    assert.equal(await prisma.subject.count({ where: { course: { collegeId: ctx.A.college.id } } }), 1);
  });

  test("duplicate college names map to 409", async () => {
    const res = await api
      .post("/api/admin/colleges")
      .set(auth(ctx.admin))
      .send({ name: ctx.A.college.name, slug: `${run}-dup` });
    assert.equal(res.status, 409, JSON.stringify(res.body));
  });

  test("signup, login and completing details", async () => {
    const credentials = { username: `${run}_student`, email: `${run}_student@example.test`, password: "password123" };
    const signup = await api.post("/api/auth/signup").send(credentials);
    assert.equal(signup.status, 201, JSON.stringify(signup.body));

    const login = await api.post("/api/auth/login").send({ username: credentials.username, password: credentials.password });
    assert.equal(login.status, 200, JSON.stringify(login.body));
    const token = login.body.token ?? login.body.data?.token;
    assert.ok(token);

    const details = await api
      .patch("/api/users/me/details")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Student A", collegeId: ctx.A.college.id, programId: ctx.A.program.id });
    assert.equal(details.status, 200, JSON.stringify(details.body));

    ctx.studentA = await prisma.user.findUnique({ where: { email: credentials.email } });
    assert.equal(ctx.studentA.role, "user");
    assert.equal(ctx.studentA.uploadPrivilege, "restricted");
  });

  test("users without details are blocked from academic data", async () => {
    const loner = await createUser("loner", {});
    const res = await api.get("/api/files").set(auth(loner));
    assert.equal(res.status, 403);
  });

  test("set up the other users", async () => {
    ctx.studentB = await createUser("studentB", { collegeId: ctx.B.college.id, programId: ctx.B.program.id });
    ctx.moderatorA = await createUser("modA", {
      role: "moderator",
      uploadPrivilege: "trusted",
      collegeId: ctx.A.college.id,
      programId: ctx.A.program.id,
    });
  });

  test("a student cannot upload to another college's subject", async () => {
    const res = await upload(ctx.studentA, { title: "Sneaky", subjectId: ctx.B.subject.id, content: "sneaky" });
    assert.ok([403, 404].includes(res.status), `got ${res.status}`);
  });
});

describe("uploads and moderation", () => {
  test("a restricted student's upload waits for review", async () => {
    const res = await upload(ctx.studentA, { title: "Quantum widget lecture notes", subjectId: ctx.A.subject.id, content: "one" });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.equal(res.body.data.status, "pending");
    ctx.pendingFile = res.body.data;
  });

  test("pending files are hidden from other students but visible to the uploader", async () => {
    const own = await api.get("/api/files").query({ uploadedById: ctx.studentA.id }).set(auth(ctx.studentA)).expect(200);
    assert.ok(own.body.data.some((file) => file.id === ctx.pendingFile.id));

    const other = await createUser("classmate", { collegeId: ctx.A.college.id, programId: ctx.A.program.id });
    const listed = await api.get("/api/files").query({ subjectId: ctx.A.subject.id }).set(auth(other)).expect(200);
    assert.ok(!listed.body.data.some((file) => file.id === ctx.pendingFile.id));
  });

  test("an unknown status filter is a 400", async () => {
    await api.get("/api/files").query({ status: "bogus" }).set(auth(ctx.moderatorA)).expect(400);
  });

  test("the moderator of the same college sees and approves it", async () => {
    const queue = await api.get("/api/moderation").query({ status: "pending" }).set(auth(ctx.moderatorA)).expect(200);
    assert.ok(queue.body.data.some((file) => file.id === ctx.pendingFile.id));

    const res = await api.post(`/api/moderation/${ctx.pendingFile.id}/approve`).set(auth(ctx.moderatorA));
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.status, "approved");
  });

  test("reject stores the reason", async () => {
    const created = await upload(ctx.studentA, { title: "Blurry photo", subjectId: ctx.A.subject.id, content: "two" }).expect(201);
    const res = await api
      .post(`/api/moderation/${created.body.data.id}/reject`)
      .set(auth(ctx.moderatorA))
      .send({ reason: "Unreadable scan" });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.status, "rejected");
    assert.equal(res.body.data.rejectionReason, "Unreadable scan");
  });

  test("trusted uploads are approved at once", async () => {
    const res = await upload(ctx.moderatorA, { title: "Widget formula sheet", subjectId: ctx.A.subject.id, content: "three" });
    assert.equal(res.status, 201);
    assert.equal(res.body.data.status, "approved");
  });
});

describe("deduplication and deletes", () => {
  test("identical content shares one stored asset", async () => {
    const before = cloudinary.uploads;
    const first = await upload(ctx.moderatorA, { title: "Copy one", subjectId: ctx.A.subject.id, content: "same bytes" }).expect(201);
    const second = await upload(ctx.studentA, { title: "Copy two", subjectId: ctx.A.subject.id, content: "same bytes" }).expect(201);
    assert.equal(cloudinary.uploads, before + 1);
    assert.equal(first.body.data.assetId, second.body.data.assetId);
    ctx.copies = [first.body.data, second.body.data];
  });

  test("the asset is destroyed only when its last file goes", async () => {
    const [first, second] = ctx.copies;
    await api.delete(`/api/files/${second.id}`).set(auth(ctx.studentA)).expect(204);
    assert.ok(!cloudinary.destroyed.includes(first.publicId));
    assert.ok(await prisma.fileAsset.findUnique({ where: { id: first.assetId } }));

    await api.delete(`/api/files/${first.id}`).set(auth(ctx.moderatorA)).expect(204);
    assert.ok(cloudinary.destroyed.includes(first.publicId));
    assert.equal(await prisma.fileAsset.findUnique({ where: { id: first.assetId } }), null);
  });

  test("a student cannot delete someone else's file", async () => {
    const created = await upload(ctx.moderatorA, { title: "Not yours", subjectId: ctx.A.subject.id, content: "four" }).expect(201);
    const res = await api.delete(`/api/files/${created.body.data.id}`).set(auth(ctx.studentA));
    assert.ok([403, 404].includes(res.status), `got ${res.status}`);
  });

  test("a subject that still has files cannot be deleted", async () => {
    const res = await api.delete(`/api/admin/subjects/${ctx.A.subject.id}`).set(auth(ctx.admin));
    assert.equal(res.status, 409, JSON.stringify(res.body));
  });

  test("deleting a user with files anonymizes the account", async () => {
    const res = await api.delete(`/api/admin/users/${ctx.studentA.id}`).set(auth(ctx.admin));
    assert.ok(res.status < 300, `got ${res.status} ${JSON.stringify(res.body)}`);
    const user = await prisma.user.findUnique({ where: { id: ctx.studentA.id } });
    assert.ok(user.deletedAt);
    await api.post("/api/auth/login").send({ username: `${run}_student`, password: "password123" }).expect(401);
  });
});

describe("search", () => {
  const search = (user, q, extra = {}) => api.get("/api/search").query({ q, ...extra }).set(auth(user));

  test("matches word prefixes in titles", async () => {
    const res = await search(ctx.moderatorA, "quant lect").expect(200);
    assert.deepEqual(res.body.data.map((file) => file.title), ["Quantum widget lecture notes"]);
  });

  test("matches subject names and partial subject codes", async () => {
    const byName = await search(ctx.moderatorA, "widgets").expect(200);
    assert.ok(byName.body.meta.total >= 2);
    const byCode = await search(ctx.moderatorA, `S${run}`.slice(0, 6)).expect(200);
    assert.ok(byCode.body.meta.total >= 2);
  });

  test("ranks title matches first", async () => {
    const res = await search(ctx.moderatorA, "widget").expect(200);
    assert.match(res.body.data[0].title, /widget/i);
  });

  test("never returns other colleges' or unapproved files", async () => {
    const res = await search(ctx.studentB, "quantum").expect(200);
    assert.equal(res.body.meta.total, 0);
    const blurry = await search(ctx.moderatorA, "blurry").expect(200);
    assert.equal(blurry.body.meta.total, 0);
  });

  test("tsquery syntax in the input is harmless", async () => {
    await search(ctx.moderatorA, "' & | ! :* ( )").expect(200);
    await search(ctx.moderatorA, "100%_").expect(200);
  });
});

describe("enums", () => {
  test("admin user filters reject unknown values", async () => {
    await api.get("/api/admin/users").query({ collegeId: ctx.A.college.id, role: "superuser" }).set(auth(ctx.admin)).expect(400);
    await api.get("/api/admin/users").query({ collegeId: ctx.A.college.id, uploadPrivilege: "vip" }).set(auth(ctx.admin)).expect(400);
    await api.get("/api/admin/users").query({ collegeId: ctx.A.college.id, role: "moderator" }).set(auth(ctx.admin)).expect(200);
  });

  test("role changes reject unknown roles", async () => {
    const res = await api.patch(`/api/admin/users/${ctx.studentB.id}/role`).set(auth(ctx.admin)).send({ role: "superuser" });
    assert.equal(res.status, 400);
  });
});

describe("maintenance endpoint", () => {
  test("rejects a missing or wrong token", async () => {
    await api.post("/api/internal/maintenance").expect(401);
    await api.post("/api/internal/maintenance").set("Authorization", "Bearer nope").expect(401);
  });

  test("runs, then skips while the last run is recent", async () => {
    const first = await api.post("/api/internal/maintenance").set("Authorization", "Bearer test-maintenance-token");
    assert.equal(first.status, 200, JSON.stringify(first.body));
    const second = await api.post("/api/internal/maintenance").set("Authorization", "Bearer test-maintenance-token").expect(200);
    assert.equal(second.body.data.ran, false);
  });
});
