import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import ts from "typescript";

// Execute the actual data-access modules with an isolated database/session boundary.
function load(file, dependencies) {
  const source = readFileSync(new URL(file, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const loaded = { exports: {} };
  new Function("require", "module", "exports", outputText)(name => {
    assert.ok(name in dependencies, `Unexpected dependency: ${name}`);
    return dependencies[name];
  }, loaded, loaded.exports);
  return loaded.exports;
}

function setup() {
  const trees = [{ id: "own", ownerId: "me", name: "Private" }, { id: "foreign", ownerId: "other", name: "Other" }];
  const tx = { familyTree: { findFirst: async ({ where }) => trees.find(t => t.ownerId === where.ownerId && (where.id === undefined || t.id === where.id)) ?? null } };
  const db = { ...tx, $transaction: async work => work(tx) };
  const session = { requireUser: async () => ({ id: "me" }) };
  const treesApi = load("../src/lib/family-trees.ts", {
    "@prisma/client": { Prisma: { PrismaClientKnownRequestError: class extends Error {} } },
    "next/navigation": { notFound: () => { throw Error("404"); }, redirect: path => { throw Error(path); } },
    "@/lib/prisma": { prisma: db }, "@/lib/session": session,
  });
  return { tx, db, session, treesApi };
}

test("owner access rejects foreign, missing and malformed workspace IDs before executing a query", async () => {
  const { treesApi } = setup();
  for (const id of ["foreign", "missing", "", null]) {
    await assert.rejects(treesApi.withFamilyTree(id, () => assert.fail("Foreign data accessed")));
  }
  assert.equal(await treesApi.withFamilyTree("own", (_tx, context) => context.userId), "me");
  await assert.rejects(treesApi.requireFamilyTree("foreign"), /404/);
});

test("person reads and writes remain scoped inside the owner boundary", async () => {
  const { tx, treesApi } = setup();
  const queries = [];
  tx.person = Object.fromEntries(["findMany", "findFirst", "create", "updateMany", "deleteMany"].map(method => [method, async args => { queries.push(args); return { count: 0 }; }]));
  const api = load("../src/lib/persons.ts", { "@/lib/family-trees": treesApi });
  await api.listPersons("own");
  await api.getPerson("own", "foreign-person");
  await api.updatePerson("own", "foreign-person", { surname: "Changed" });
  await api.deletePerson("own", "foreign-person");
  for (const query of queries) assert.equal(query.where.familyTreeId, "own");
  await assert.rejects(api.createPerson("foreign", {}));
});

test("relationships reject endpoints outside the private workspace", async () => {
  const { tx, treesApi } = setup();
  tx.person = { count: async ({ where }) => { assert.equal(where.familyTreeId, "own"); return 1; } };
  tx.parentChild = { create: () => assert.fail("Invalid relationship created") };
  tx.union = { create: () => assert.fail("Invalid union created") };
  const api = load("../src/lib/relationships.ts", { "@/lib/family-trees": treesApi, "@prisma/client": {} });
  await assert.rejects(api.createParentChildLink("own", "local", "foreign-person", "BIOLOGICAL"));
  await assert.rejects(api.createUnion("own", "local", "foreign-person", "PARTNERSHIP", null));
});

test("account confirmation works without ownership, only for the addressed pending link, and never grants access", async () => {
  const { tx, db, session, treesApi } = setup();
  const pending = { id: "link", familyTreeId: "foreign", personId: "foreign-person" };
  const updates = [];
  tx.personAccountLink = {
    findFirst: async ({ where }) => where.id === "link" && where.userId === "me" && where.status === "PENDING" ? pending : null,
    updateMany: async args => { updates.push(args); return { count: 1 }; },
  };
  db.personAccountLink = { findMany: async ({ where, select }) => {
    assert.deepEqual(where, { userId: "me", status: "PENDING" });
    assert.equal(select.person, undefined);
    assert.equal(select.familyTree, undefined);
    return [];
  } };
  const api = load("../src/lib/person-account-links.ts", { "@/lib/family-trees": treesApi, "@/lib/prisma": { prisma: db }, "@/lib/session": session });
  await api.listPendingAccountLinks();
  await assert.rejects(api.resolveAccountLink("someone-elses-link", true));
  assert.equal(updates.length, 0);
  await api.resolveAccountLink("link", true);
  assert.equal(updates.at(-1).data.status, "ACCEPTED");
  assert.equal(updates.at(-1).where.userId, "me");
  await assert.rejects(treesApi.withFamilyTree("foreign", () => assert.fail("Link granted data access")));
  await api.resolveAccountLink("link", false);
  assert.equal(updates.at(-1).data.status, "REJECTED");
});

test("workspace creation reuses the unique owner without changing an existing workspace", async () => {
  const { db, treesApi } = setup();
  const calls = [];
  db.familyTree.upsert = async args => { calls.push(args); return { id: "own" }; };
  assert.deepEqual(await treesApi.createFamilyTree(" Private "), { id: "own" });
  assert.deepEqual(await treesApi.createFamilyTree("Another name"), { id: "own" });
  for (const args of calls) {
    assert.deepEqual(args.where, { ownerId: "me" });
    assert.deepEqual(args.update, {});
    assert.equal(args.create.ownerId, "me");
  }
  await assert.rejects(treesApi.createFamilyTree(" "));
});
