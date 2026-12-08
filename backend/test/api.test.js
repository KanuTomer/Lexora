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
const cloudinary = { uploads: 0, destroyed: [], lastOptions: null };
require.cache[require.resolve("../src/services/cloudinary.service")] = {
  exports: {
    async uploadBuffer(buffer, folder, options = {}) {
      cloudinary.uploads += 1;
      cloudinary.lastOptions = options;
      const id = `test/${Date.now()}-${cloudinary.uploads}`;
      return { public_id: id, secure_url: `https://cdn.example.test/${id}` };
    },
    async destroyAsset(publicId) {
      cloudinary.destroyed.push(publicId);
    },
  },
};

// Email: off by default (as when Resend isn't configured); the account tests switch it
// on and read the links out of the captured messages.
const realEmail = require("../src/services/email.service");
const email = { enabled: false, sent: [] };
require.cache[require.resolve("../src/services/email.service")] = {
  exports: {
    actionEmail: realEmail.actionEmail,
    isEmailEnabled: () => email.enabled,
    async sendEmail(message) {
      if (!email.enabled) return { sent: false };
      email.sent.push(message);
      return { sent: true };
    },
  },
};

// Google sign-in: the token verifier is faked. A test credential is the JSON of the
// claims Google would return, and "invalid" fails like a forged or expired token.
const google = { enabled: true };
require.cache[require.resolve("../src/utils/googleToken")] = {
  exports: {
    isGoogleSignInEnabled: () => google.enabled,
    async verifyGoogleIdToken(idToken) {
      if (idToken === "invalid") throw new Error("Invalid token signature");
      return JSON.parse(idToken);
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
  return { Authorization: `Bearer ${jwt.sign({ userId: user.id, role: user.role, sv: user.sessionVersion ?? 0 }, process.env.JWT_SECRET)}` };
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

function upload(user, { title, subjectId, content, fileType = "notes", buffer, filename = "notes.pdf", contentType = "application/pdf" }) {
  return api
    .post("/api/files/upload")
    .set(auth(user))
    .field("title", title)
    .field("subjectId", subjectId)
    .field("fileType", fileType)
    .attach("file", buffer ?? pdf(content), { filename, contentType });
}

// The token from the last captured email whose link goes to `path`.
function tokenFromEmail(path) {
  const message = [...email.sent].reverse().find((entry) => entry.text.includes(path));
  assert.ok(message, `no email linking to ${path}`);
  return new URL(message.text.match(/https?:\/\/\S+/)[0]).searchParams.get("token");
}

const sessionCookie = (res) => (res.headers["set-cookie"] ?? []).find((cookie) => cookie.startsWith("lexora_session="));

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

describe("cookie sessions", () => {
  test("login sets an httpOnly session cookie that authenticates", async () => {
    ctx.reader = await createUser("reader", { collegeId: ctx.A.college.id, programId: ctx.A.program.id, emailVerifiedAt: new Date() });
    const login = await api.post("/api/auth/login").send({ username: ctx.reader.username, password: "password123" }).expect(200);
    const cookie = sessionCookie(login);
    assert.ok(cookie, "no session cookie");
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Lax/i);

    const me = await api.get("/api/users/me").set("Cookie", cookie.split(";")[0]).expect(200);
    assert.equal(me.body.data.id, ctx.reader.id);
    assert.equal(me.body.data.emailVerificationRequired, false);
  });

  test("logout clears the cookie", async () => {
    const res = await api.post("/api/auth/logout").expect(204);
    assert.match(sessionCookie(res) ?? "", /lexora_session=;|Expires=Thu, 01 Jan 1970/i);
  });

  test("a legacy bearer token is upgraded to a cookie on request", async () => {
    const plain = await api.get("/api/users/me").set(auth(ctx.reader)).expect(200);
    assert.equal(sessionCookie(plain), undefined);
    const upgraded = await api.get("/api/users/me").set(auth(ctx.reader)).set("X-Session-Upgrade", "1").expect(200);
    assert.ok(sessionCookie(upgraded));
  });

  test("requests without a session are 401", async () => {
    await api.get("/api/users/me").expect(401);
    await api.get("/api/users/me").set("Cookie", "lexora_session=garbage").expect(401);
  });
});

describe("email verification and password reset", () => {
  before(() => {
    email.enabled = true;
  });
  after(() => {
    email.enabled = false;
  });

  test("unverified accounts can't upload while email is on", async () => {
    ctx.newcomer = await createUser("newcomer", { collegeId: ctx.A.college.id, programId: ctx.A.program.id, uploadPrivilege: "trusted" });
    const me = await api.get("/api/users/me").set(auth(ctx.newcomer)).expect(200);
    assert.equal(me.body.data.emailVerificationRequired, true);
    assert.equal(me.body.data.emailVerifiedAt, null);
    const res = await upload(ctx.newcomer, { title: "Too early", subjectId: ctx.A.subject.id, content: "early" });
    assert.equal(res.status, 403, JSON.stringify(res.body));
  });

  test("resend emails a link that verifies the address once", async () => {
    await api.post("/api/auth/verify-email/resend").set(auth(ctx.newcomer)).expect(202);
    const token = tokenFromEmail("/verify-email");

    await api.post("/api/auth/verify-email").send({ token: "x".repeat(40) }).expect(400);
    const res = await api.post("/api/auth/verify-email").send({ token });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    await api.post("/api/auth/verify-email").send({ token }).expect(400);

    const user = await prisma.user.findUnique({ where: { id: ctx.newcomer.id } });
    assert.ok(user.emailVerifiedAt);
    await upload(ctx.newcomer, { title: "Now allowed", subjectId: ctx.A.subject.id, content: "verified" }).expect(201);
  });

  test("forgot-password answers the same for unknown addresses", async () => {
    const before = email.sent.length;
    await api.post("/api/auth/forgot-password").send({ email: `${run}_nobody@example.test` }).expect(202);
    assert.equal(email.sent.length, before);
    await api.post("/api/auth/forgot-password").send({ email: ctx.reader.email }).expect(202);
    assert.equal(email.sent.length, before + 1);
  });

  test("the reset link sets a new password once", async () => {
    const token = tokenFromEmail("/reset-password");
    const oldSession = auth(ctx.reader);
    await api.post("/api/auth/reset-password").send({ token, password: "short" }).expect(400);
    await api.post("/api/auth/reset-password").send({ token, password: "a-new-password" }).expect(200);
    await api.post("/api/auth/reset-password").send({ token, password: "another-password" }).expect(400);

    await api.post("/api/auth/login").send({ username: ctx.reader.username, password: "password123" }).expect(401);
    await api.post("/api/auth/login").send({ username: ctx.reader.username, password: "a-new-password" }).expect(200);

    // A reset signs the account out everywhere.
    await api.get("/api/users/me").set(oldSession).expect(401);
    ctx.reader = await prisma.user.findUnique({ where: { id: ctx.reader.id } });
    await api.get("/api/users/me").set(auth(ctx.reader)).expect(200);
  });
});

describe("file formats", () => {
  const zipBytes = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from(`zip ${run}`)]);
  const docxType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

  test("ZIP and DOCX uploads are stored as raw assets with their format", async () => {
    const zip = await upload(ctx.moderatorA, { title: "Lab files", subjectId: ctx.A.subject.id, buffer: zipBytes, filename: "lab.zip", contentType: "application/zip" });
    assert.equal(zip.status, 201, JSON.stringify(zip.body));
    assert.equal(zip.body.data.format, "zip");
    assert.equal(cloudinary.lastOptions.format, "zip");

    const docxBytes = Buffer.concat([zipBytes, Buffer.from("docx")]);
    const docx = await upload(ctx.moderatorA, { title: "Essay", subjectId: ctx.A.subject.id, buffer: docxBytes, filename: "essay.docx", contentType: docxType });
    assert.equal(docx.status, 201, JSON.stringify(docx.body));
    assert.equal(docx.body.data.format, "docx");
  });

  test("content that doesn't match the extension is rejected", async () => {
    const res = await upload(ctx.moderatorA, { title: "Fake zip", subjectId: ctx.A.subject.id, content: "pdf really", filename: "fake.zip", contentType: "application/zip" });
    assert.equal(res.status, 400, JSON.stringify(res.body));
  });

  test("unsupported types are rejected", async () => {
    const res = await upload(ctx.moderatorA, { title: "Program", subjectId: ctx.A.subject.id, buffer: Buffer.from("MZ binary"), filename: "setup.exe", contentType: "application/x-msdownload" });
    assert.ok([400, 415].includes(res.status), `got ${res.status}`);
  });
});

describe("ratings, comments and notifications", () => {
  before(async () => {
    const res = await upload(ctx.moderatorA, { title: "Community notes", subjectId: ctx.A.subject.id, content: `community ${run}` }).expect(201);
    ctx.sharedFile = res.body.data;
  });

  test("ratings keep running totals and one vote per user", async () => {
    const rate = (user, value) => api.put(`/api/files/${ctx.sharedFile.id}/rating`).set(auth(user)).send({ value });

    await rate(ctx.moderatorA, 5).expect(400);
    await rate(ctx.reader, 0).expect(400);
    await rate(ctx.reader, 6).expect(400);

    const first = await rate(ctx.reader, 4).expect(200);
    assert.deepEqual([first.body.data.ratingCount, first.body.data.ratingTotal, first.body.data.myRating], [1, 4, 4]);
    const changed = await rate(ctx.reader, 2).expect(200);
    assert.deepEqual([changed.body.data.ratingCount, changed.body.data.ratingTotal], [1, 2]);
    await rate(ctx.newcomer, 5).expect(200);

    const file = await api.get(`/api/files/${ctx.sharedFile.id}`).set(auth(ctx.reader)).expect(200);
    assert.equal(file.body.data.myRating, 2);
    assert.equal(file.body.data.ratingTotal, 7);

    const removed = await api.delete(`/api/files/${ctx.sharedFile.id}/rating`).set(auth(ctx.reader)).expect(200);
    assert.deepEqual([removed.body.data.ratingCount, removed.body.data.ratingTotal, removed.body.data.myRating], [1, 5, null]);
  });

  test("other colleges can't rate or comment", async () => {
    const rate = await api.put(`/api/files/${ctx.sharedFile.id}/rating`).set(auth(ctx.studentB)).send({ value: 3 });
    assert.ok([403, 404].includes(rate.status), `got ${rate.status}`);
    const comment = await api.post(`/api/files/${ctx.sharedFile.id}/comments`).set(auth(ctx.studentB)).send({ body: "hi" });
    assert.ok([403, 404].includes(comment.status), `got ${comment.status}`);
  });

  test("comments, replies and their notifications", async () => {
    const path = `/api/files/${ctx.sharedFile.id}/comments`;
    await api.post(path).set(auth(ctx.reader)).send({ body: "   " }).expect(400);
    await api.post(path).set(auth(ctx.reader)).send({ body: "x".repeat(1001) }).expect(400);

    const comment = await api.post(path).set(auth(ctx.reader)).send({ body: "Very clear, thanks" }).expect(201);
    ctx.comment = comment.body.data;
    const reply = await api.post(path).set(auth(ctx.moderatorA)).send({ body: "Glad it helped", parentId: ctx.comment.id }).expect(201);
    // Replying to a reply joins the same thread.
    const nested = await api.post(path).set(auth(ctx.reader)).send({ body: "Me too", parentId: reply.body.data.id }).expect(201);
    assert.equal(nested.body.data.parentId, ctx.comment.id);

    const list = await api.get(path).set(auth(ctx.newcomer)).expect(200);
    const thread = list.body.data.find((entry) => entry.id === ctx.comment.id);
    assert.equal(thread.replies.length, 2);

    const owner = await api.get("/api/notifications").set(auth(ctx.moderatorA)).expect(200);
    assert.ok(owner.body.data.some((entry) => entry.type === "file.comment" && entry.link === `/files/${ctx.sharedFile.id}`));
    const reader = await api.get("/api/notifications").query({ unread: "true" }).set(auth(ctx.reader)).expect(200);
    assert.ok(reader.body.data.some((entry) => entry.type === "comment.reply"));
    assert.ok(reader.body.meta.unreadCount >= 1);
  });

  test("notifications can be marked read, only by their owner", async () => {
    const list = await api.get("/api/notifications").set(auth(ctx.reader)).expect(200);
    const [first] = list.body.data;
    const stranger = await api.post(`/api/notifications/${first.id}/read`).set(auth(ctx.moderatorA));
    assert.equal(stranger.status, 404);
    await api.post(`/api/notifications/${first.id}/read`).set(auth(ctx.reader)).expect(204);
    await api.post("/api/notifications/read-all").set(auth(ctx.reader)).expect(200);
    const after = await api.get("/api/notifications").set(auth(ctx.reader)).expect(200);
    assert.equal(after.body.meta.unreadCount, 0);
  });

  test("deleting a comment keeps its place but hides the text", async () => {
    await api.delete(`/api/comments/${ctx.comment.id}`).set(auth(ctx.newcomer)).expect(403);
    await api.delete(`/api/comments/${ctx.comment.id}`).set(auth(ctx.reader)).expect(204);

    const list = await api.get(`/api/files/${ctx.sharedFile.id}/comments`).set(auth(ctx.reader)).expect(200);
    const thread = list.body.data.find((entry) => entry.id === ctx.comment.id);
    assert.equal(thread.body, null);
    assert.equal(thread.user, null);
    assert.equal(thread.replies.length, 2);
    const file = await prisma.file.findUnique({ where: { id: ctx.sharedFile.id } });
    assert.equal(file.commentsCount, 2);
  });

  test("approving an upload notifies the uploader", async () => {
    const pending = await upload(ctx.reader, { title: "Reader upload", subjectId: ctx.A.subject.id, content: `reader ${run}` }).expect(201);
    assert.equal(pending.body.data.status, "pending");
    await api.post(`/api/moderation/${pending.body.data.id}/approve`).set(auth(ctx.moderatorA)).expect(200);
    const list = await api.get("/api/notifications").set(auth(ctx.reader)).expect(200);
    assert.ok(list.body.data.some((entry) => entry.type === "file.approved"));
  });
});

describe("admin insights", () => {
  test("import preview reports changes without writing anything", async () => {
    const subjectsBefore = await prisma.subject.count({ where: { course: { collegeId: ctx.A.college.id } } });
    const res = await api
      .post("/api/admin/import/preview")
      .set(auth(ctx.admin))
      .send({
        college: { name: ctx.A.college.name, slug: ctx.A.college.slug },
        courses: [
          {
            code: `AC${run}`,
            name: "Course A",
            semesters: [
              {
                number: 1,
                subjects: [
                  { subjectCode: `AS${run}`, subjectName: "Quantum Widgets Renamed" },
                  { subjectCode: `AX${run}`, subjectName: "Brand new subject" },
                ],
              },
              { number: 2, subjects: [{ subjectCode: `AY${run}`, subjectName: "Later subject" }] },
            ],
          },
        ],
      });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const { college, courses, totals } = res.body.data;
    assert.equal(college.status, "existing");
    assert.equal(courses[0].status, "existing");
    assert.deepEqual(courses[0].semesters.map((semester) => semester.status), ["existing", "new"]);
    assert.deepEqual(courses[0].semesters[0].subjects.map((subject) => subject.status), ["renamed", "new"]);
    assert.deepEqual(totals, { new: 3, existing: 3, renamed: 1 });
    assert.equal(await prisma.subject.count({ where: { course: { collegeId: ctx.A.college.id } } }), subjectsBefore);
  });

  test("an invalid preview payload is a 400", async () => {
    await api.post("/api/admin/import/preview").set(auth(ctx.admin)).send({ courses: [] }).expect(400);
  });

  test("audit logs filter by action prefix and actor", async () => {
    const actions = await api.get("/api/admin/audit-logs/actions").set(auth(ctx.admin)).expect(200);
    assert.ok(actions.body.data.includes("admin.academic.imported"));

    const admin = await api.get("/api/admin/audit-logs").query({ action: "admin.", actorId: ctx.admin.id }).set(auth(ctx.admin)).expect(200);
    assert.ok(admin.body.data.length > 0);
    assert.ok(admin.body.data.every((entry) => entry.action.startsWith("admin.") && entry.actor?.id === ctx.admin.id));

    const automation = await api.get("/api/admin/audit-logs").query({ actorId: "automation", limit: 5 }).set(auth(ctx.admin)).expect(200);
    assert.ok(automation.body.data.every((entry) => entry.actorId === null));
    assert.ok(automation.body.meta.limit <= 5);
  });

  test("analytics summarise the last 30 days", async () => {
    const res = await api.get("/api/admin/analytics").set(auth(ctx.admin)).expect(200);
    const data = res.body.data;
    assert.equal(data.uploadsByDay.length, 30);
    assert.ok(data.uploadsByDay.at(-1).uploads >= 1);
    assert.ok(data.users.total >= 1 && data.users.activeLast7Days >= 1);
    assert.ok(data.community.ratings >= 1 && data.community.comments >= 1);
    assert.ok(Array.isArray(data.topFiles) && Array.isArray(data.topSubjects));
  });

  test("insights are admin-only", async () => {
    await api.get("/api/admin/analytics").set(auth(ctx.moderatorA)).expect(403);
    await api.get("/api/admin/audit-logs").set(auth(ctx.reader)).expect(403);
  });
});

describe("google sign-in", () => {
  // Its own client IP, so these calls don't share the auth rate limit with the rest.
  const clientIp = "203.0.113.60";
  const signIn = (claims) =>
    api
      .post("/api/auth/google")
      .set("X-Forwarded-For", clientIp)
      .send({ credential: typeof claims === "string" ? claims : JSON.stringify({ email_verified: true, ...claims }) });

  test("a new Google account is created verified, without a password", async () => {
    const res = await signIn({ sub: `${run}-g-new`, email: `${run}.new@gmail.test`, name: "Google Student", picture: "https://lh3.example.test/p.png" }).expect(201);
    assert.equal(res.body.data.isNewUser, true);
    assert.equal(res.body.data.user.username, `${run}.new`);
    assert.ok(res.body.data.user.emailVerifiedAt);
    assert.ok(sessionCookie(res), "no session cookie");

    const stored = await prisma.user.findUnique({ where: { id: res.body.data.user.id } });
    assert.equal(stored.password, null);
    assert.equal(stored.googleId, `${run}-g-new`);
    assert.equal(stored.name, "Google Student");
    assert.equal(stored.avatarUrl, "https://lh3.example.test/p.png");
    ctx.googleUser = stored;

    const again = await signIn({ sub: `${run}-g-new`, email: `${run}.new@gmail.test` }).expect(200);
    assert.equal(again.body.data.isNewUser, false);
    assert.equal(again.body.data.user.id, stored.id);
  });

  test("password login is refused for a Google-only account", async () => {
    const res = await api
      .post("/api/auth/login")
      .set("X-Forwarded-For", clientIp)
      .send({ username: ctx.googleUser.username, password: "anything123" })
      .expect(401);
    assert.match(res.body.message, /Google/);
  });

  test("a verified Google email signs into the existing account and links it", async () => {
    const existing = await createUser("linkme");
    const res = await signIn({ sub: `${run}-g-link`, email: existing.email.toUpperCase() }).expect(200);
    assert.equal(res.body.data.isNewUser, false);
    assert.equal(res.body.data.user.id, existing.id);
    const stored = await prisma.user.findUnique({ where: { id: existing.id } });
    assert.equal(stored.googleId, `${run}-g-link`);
    assert.ok(stored.emailVerifiedAt);

    // The password keeps working alongside Google.
    await api.post("/api/auth/login").set("X-Forwarded-For", clientIp).send({ username: existing.username, password: "password123" }).expect(200);
  });

  test("an email already linked to another Google account is a 409", async () => {
    await signIn({ sub: `${run}-g-other`, email: `${run}.new@gmail.test` }).expect(409);
  });

  test("a taken username gets a numeric suffix", async () => {
    const taken = await createUser("taken");
    const res = await signIn({ sub: `${run}-g-taken`, email: `${taken.username}@other.test` }).expect(201);
    assert.match(res.body.data.user.username, new RegExp(`^${taken.username}[0-9]{4}$`));
  });

  test("unverified emails, bad tokens and missing credentials are rejected", async () => {
    await signIn({ sub: `${run}-g-unverified`, email: `${run}.unverified@gmail.test`, email_verified: false }).expect(401);
    assert.equal(await prisma.user.findUnique({ where: { email: `${run}.unverified@gmail.test` } }), null);
    await signIn("invalid").expect(401);
    await api.post("/api/auth/google").set("X-Forwarded-For", clientIp).send({}).expect(400);
  });

  test("answers 503 when Google sign-in isn't configured", async () => {
    google.enabled = false;
    try {
      await signIn({ sub: `${run}-g-off`, email: `${run}.off@gmail.test` }).expect(503);
    } finally {
      google.enabled = true;
    }
  });
});

describe("downloads, avatars and sorting", () => {
  test("a download counts once per user per day", async () => {
    const download = (user) => api.post(`/api/files/${ctx.sharedFile.id}/download`).set(auth(user)).expect(200);
    const start = (await prisma.file.findUnique({ where: { id: ctx.sharedFile.id } })).downloads;
    assert.equal((await download(ctx.reader)).body.data.downloads, start + 1);
    assert.equal((await download(ctx.reader)).body.data.downloads, start + 1);
    assert.equal((await download(ctx.newcomer)).body.data.downloads, start + 2);
    assert.equal(await prisma.fileDownload.count({ where: { fileId: ctx.sharedFile.id } }), 2);
  });

  test("avatars must really be PNG, JPEG or WebP", async () => {
    const send = (buffer, filename, contentType) =>
      api.patch("/api/users/me/avatar").set(auth(ctx.reader)).attach("avatar", buffer, { filename, contentType });
    await send(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>"), "a.svg", "image/svg+xml").expect(400);
    await send(Buffer.from("not really a png"), "a.png", "image/png").expect(400);
    const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from("png body")]);
    const ok = await send(png, "a.png", "image/png");
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    const webp = Buffer.concat([Buffer.from("RIFF"), Buffer.from([1, 0, 0, 0]), Buffer.from("WEBPVP8 ")]);
    await send(webp, "a.webp", "image/webp").expect(200);
  });

  test("lists and search sort by average rating", async () => {
    const file = await prisma.file.findUnique({ where: { id: ctx.sharedFile.id } });
    assert.equal(file.ratingAverage, file.ratingTotal / file.ratingCount);
    const listed = await api.get("/api/files").query({ subjectId: ctx.A.subject.id, sort: "rating" }).set(auth(ctx.reader)).expect(200);
    assert.equal(listed.body.data[0].id, ctx.sharedFile.id);
    const searched = await api.get("/api/search").query({ q: "notes", sort: "rating" }).set(auth(ctx.reader)).expect(200);
    assert.equal(searched.body.data[0].id, ctx.sharedFile.id);
  });

  test("search filters by type, subject and semester", async () => {
    const search = (extra) => api.get("/api/search").query({ q: "widget", ...extra }).set(auth(ctx.moderatorA));
    const all = await search({}).expect(200);
    assert.ok(all.body.meta.total >= 2);
    assert.equal((await search({ fileType: "notes" }).expect(200)).body.meta.total, all.body.meta.total);
    assert.equal((await search({ fileType: "assignment" }).expect(200)).body.meta.total, 0);
    assert.equal((await search({ subjectId: ctx.A.subject.id }).expect(200)).body.meta.total, all.body.meta.total);
    assert.equal((await search({ semesterId: ctx.A.subject.semesterId }).expect(200)).body.meta.total, all.body.meta.total);
    assert.equal((await search({ semesterId: ctx.B.subject.semesterId }).expect(200)).body.meta.total, 0);
    await search({ fileType: "bogus" }).expect(400);
    const otherCollege = await search({ subjectId: ctx.B.subject.id });
    assert.ok([403, 404].includes(otherCollege.status), `got ${otherCollege.status}`);
  });

  test("admins can work the pending queue, oldest first", async () => {
    const res = await api.get("/api/moderation").query({ sort: "oldest" }).set(auth(ctx.admin)).expect(200);
    const dates = res.body.data.map((file) => new Date(file.createdAt).getTime());
    assert.deepEqual(dates, [...dates].sort((a, b) => a - b));
  });
});

describe("moderation rules", () => {
  const automation = require("../src/services/automation.service");
  const makeFile = (user, data) =>
    prisma.file.create({
      data: {
        title: `Rule file ${run}`,
        fileUrl: "https://cdn.example.test/rule",
        fileType: "notes",
        size: 10,
        subjectId: ctx.A.subject.id,
        // As a real upload does, so subject filters and the subject page see it.
        subjectCatalogId: ctx.A.subject.subjectCatalogId,
        uploadedById: user.id,
        status: "approved",
        ...data,
      },
    });

  test("old pending uploads are escalated once, never approved", async () => {
    const old = await makeFile(ctx.reader, { status: "pending", createdAt: new Date(Date.now() - 8 * 86400000) });
    const fresh = await makeFile(ctx.reader, { status: "pending" });

    await automation.escalatePendingFiles();
    const [oldAfter, freshAfter] = await Promise.all([old, fresh].map((file) => prisma.file.findUnique({ where: { id: file.id } })));
    assert.equal(oldAfter.status, "pending");
    assert.ok(oldAfter.escalatedAt);
    assert.equal(freshAfter.escalatedAt, null);

    const reminders = () => prisma.notification.count({ where: { userId: ctx.moderatorA.id, type: "moderation.escalated" } });
    assert.equal(await reminders(), 1);
    await automation.escalatePendingFiles();
    assert.equal(await reminders(), 1);
  });

  test("uploaders become trusted only after enough approved uploads", async () => {
    const steady = await createUser("steady", { collegeId: ctx.A.college.id, programId: ctx.A.program.id });
    const rejected = await createUser("rejected", { collegeId: ctx.A.college.id, programId: ctx.A.program.id });
    for (let index = 1; index < automation.TRUSTED_AFTER_APPROVED_UPLOADS; index += 1) {
      await makeFile(steady, {});
      await makeFile(rejected, {});
    }
    await makeFile(rejected, {});
    await makeFile(rejected, { status: "rejected", moderatedAt: new Date() });

    const privilege = async (user) => (await prisma.user.findUnique({ where: { id: user.id } })).uploadPrivilege;
    await automation.promoteTrustedUsers();
    assert.equal(await privilege(steady), "restricted");
    assert.equal(await privilege(rejected), "restricted");

    await makeFile(steady, {});
    await automation.promoteTrustedUsers();
    assert.equal(await privilege(steady), "trusted");
    assert.equal(await privilege(rejected), "restricted");
  });
});

describe("session revocation", () => {
  // Own rate-limit budget, like the Google tests: the suite already makes many auth calls.
  const ip = { "X-Forwarded-For": "203.0.113.80" };
  const login = (username, password = "password123") => api.post("/api/auth/login").set(ip).send({ username, password }).expect(200);
  const me = (token) => api.get("/api/users/me").set("Authorization", `Bearer ${token}`);

  test("signing out other sessions ends them and keeps this one", async () => {
    const user = await createUser("sessions", { collegeId: ctx.A.college.id, programId: ctx.A.program.id });
    const laptop = (await login(user.username)).body.data.token;
    const phone = (await login(user.username)).body.data.token;
    await me(laptop).expect(200);
    await me(phone).expect(200);

    const res = await api.post("/api/auth/sessions/sign-out-others").set(ip).set("Authorization", `Bearer ${laptop}`).expect(200);
    const fresh = res.body.data.token;
    assert.ok(sessionCookie(res), "a new session cookie is set");
    await me(fresh).expect(200);
    await me(phone).expect(401);
    await me(laptop).expect(401);
    await api.post("/api/auth/sessions/sign-out-others").expect(401);
  });

  test("tokens issued before 0.8.0 (no version) keep working until revoked", async () => {
    const user = await createUser("legacy", { collegeId: ctx.A.college.id, programId: ctx.A.program.id });
    const legacy = jwt.sign({ userId: user.id, role: user.role }, process.env.JWT_SECRET);
    await me(legacy).expect(200);
  });

  test("a password set by an admin ends the user's sessions", async () => {
    const user = await createUser("adminreset", { collegeId: ctx.A.college.id, programId: ctx.A.program.id });
    const token = (await login(user.username)).body.data.token;
    await api.patch(`/api/admin/users/${user.id}`).set(auth(ctx.admin)).send({ password: "brand-new-pass" }).expect(200);
    await me(token).expect(401);
    await me((await login(user.username, "brand-new-pass")).body.data.token).expect(200);
  });
});

describe("audit log export", () => {
  test("admins download the filtered log as CSV", async () => {
    await prisma.auditLog.create({ data: { action: `test.csv.${run}`, actorId: ctx.admin.id, targetId: "=HYPERLINK(\"x\")", metadata: { note: "a, \"quoted\" value" } } });

    const res = await api.get("/api/admin/audit-logs/export").query({ action: `test.csv.${run}` }).set(auth(ctx.admin)).expect(200);
    assert.match(res.headers["content-type"], /^text\/csv/);
    assert.match(res.headers["content-disposition"], /attachment; filename="lexora-audit-\d{4}-\d{2}-\d{2}\.csv"/);
    const lines = res.text.replace(/^﻿/, "").trim().split("\r\n");
    assert.equal(lines[0], "time_ist,time_utc,action,actor,actor_role,target_id,metadata");
    assert.equal(lines.length, 2);
    assert.ok(lines[1].includes(`,test.csv.${run},${ctx.admin.username},admin,`));
    // Formula-like values are defused, and quotes are doubled.
    assert.ok(lines[1].includes(`"'=HYPERLINK(""x"")"`));
    assert.ok(lines[1].includes(`"{""note"":""a, \\""quoted\\"" value""}"`));
  });

  test("automation entries export with the automation actor", async () => {
    const res = await api.get("/api/admin/audit-logs/export").query({ actorId: "automation" }).set(auth(ctx.admin)).expect(200);
    const rows = res.text.replace(/^﻿/, "").trim().split("\r\n").slice(1);
    assert.ok(rows.length > 0);
    assert.ok(rows.every((row) => row.split(",")[3] === "automation"));
  });

  test("only admins can export", async () => {
    await api.get("/api/admin/audit-logs/export").set(auth(ctx.moderatorA)).expect(403);
    await api.get("/api/admin/audit-logs/export").expect(401);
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
