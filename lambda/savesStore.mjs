// Players' progress in a DynamoDB table, one row for each item.

import { PutItemCommand, QueryCommand } from "@aws-sdk/client-dynamodb";

/**
 * @typedef {object} SavesStore
 * @property {(userId: string) => Promise<Record<string, string>>} list
 * @property {(userId: string, item: string, state: string) => Promise<void>} put
 */

/** @returns {SavesStore} */
export const createSavesStore = (db, table) => ({
  async list(userId) {
    const saves = {};
    let ExclusiveStartKey;
    do {
      const page = await db.send(
        new QueryCommand({
          TableName: table,
          KeyConditionExpression: "userId = :userId",
          ExpressionAttributeValues: { ":userId": { S: userId } },
          ExclusiveStartKey,
        }),
      );
      for (const { item, state } of page.Items) saves[item.S] = state.S;
      ExclusiveStartKey = page.LastEvaluatedKey;
    } while (ExclusiveStartKey);
    return saves;
  },
  async put(userId, item, state) {
    await db.send(
      new PutItemCommand({
        TableName: table,
        Item: { userId: { S: userId }, item: { S: item }, state: { S: state } },
      }),
    );
  },
});
