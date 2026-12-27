import assert from "node:assert/strict";
import { test } from "node:test";
import { createSavesHandler } from "../saves.mjs";
import { createSavesStore } from "../savesStore.mjs";

// Stands in for DynamoDB, giving one row a page.
function fakeDb() {
  const rows = [];
  return {
    async send({ constructor, input }) {
      if (constructor.name === "PutItemCommand") {
        const { userId, item } = input.Item;
        const at = rows.findIndex(
          (row) => row.userId.S === userId.S && row.item.S === item.S,
        );
        rows.splice(at < 0 ? rows.length : at, at < 0 ? 0 : 1, input.Item);
        return {};
      }
      const userId = input.ExpressionAttributeValues[":userId"].S;
      const mine = rows.filter((row) => row.userId.S === userId);
      const at = input.ExclusiveStartKey ?? 0;
      return {
        Items: mine.slice(at, at + 1),
        LastEvaluatedKey: at + 1 < mine.length ? at + 1 : undefined,
      };
    },
  };
}

function setup(store = createSavesStore(fakeDb(), "table")) {
  const handler = createSavesHandler({
    store,
    verify: async (token) => (token === "bad" ? null : token),
  });
  return async (method, path, token, body) => {
    const response = await handler({
      rawPath: `/api/saves${path}`,
      requestContext: { http: { method } },
      headers: token ? { "x-auth-token": token } : {},
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.statusCode, body: JSON.parse(response.body) };
  };
}

test("each player gets back only their own progress", async () => {
  const call = setup();
  await call("PUT", "/2027-01-01", "ann", { state: "old" });
  await call("PUT", "/2027-01-01", "ann", { state: "new" });
  await call("PUT", "/tutorials", "ann", { state: "[]" });
  await call("PUT", "/2027-01-01", "ben", { state: "ben's" });
  assert.deepEqual((await call("GET", "", "ann")).body.saves, {
    "2027-01-01": "new",
    tutorials: "[]",
  });
  assert.deepEqual((await call("GET", "", "ben")).body.saves, {
    "2027-01-01": "ben's",
  });
  assert.deepEqual((await call("GET", "", "new")).body.saves, {});
});

test("progress needs a login", async () => {
  const call = setup();
  assert.equal((await call("GET", "")).status, 401);
  assert.equal((await call("GET", "", "bad")).status, 401);
  assert.equal(
    (await call("PUT", "/2027-01-01", "bad", { state: "x" })).status,
    401,
  );
});

test("only known items of a sensible size are saved", async () => {
  const call = setup();
  const put = async (path, body) =>
    (await call("PUT", path, "ann", body)).status;
  assert.equal(await put("/anything", { state: "x" }), 404);
  assert.equal(await put("/2027-01-01/x", { state: "x" }), 404);
  assert.equal(await put("", { state: "x" }), 405);
  assert.equal(await put("/2027-01-01", { state: 1 }), 400);
  assert.equal(await put("/2027-01-01", null), 400);
  assert.equal(await put("/2027-01-01"), 400);
  assert.equal(await put("/2027-01-01", { state: "x".repeat(3000) }), 400);
  assert.deepEqual((await call("GET", "", "ann")).body.saves, {});
});

test("a storage failure doesn't look like having no progress", async () => {
  const fail = async () => {
    throw new Error("down");
  };
  const call = setup({ list: fail, put: fail });
  assert.equal((await call("GET", "", "ann")).status, 500);
  assert.equal(
    (await call("PUT", "/2027-01-01", "ann", { state: "x" })).status,
    500,
  );
});
